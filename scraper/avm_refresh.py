"""
AVM (market estimate) refresher for PropFight.

Fetches Zillow-style automated valuations for properties in the database and
pushes them to the site's admin endpoint (POST /api/admin/avm), which upserts
into the avm_estimates table. Designed to run alongside refresh.py on the
Mac Studio schedule.

Providers (pick with --provider, or set AVM_PROVIDER):

  rapidapi   Zillow data via a RapidAPI marketplace API (e.g. "Zillow.com"
             or "Zestimate" APIs). Requires RAPIDAPI_KEY and optionally
             RAPIDAPI_HOST / RAPIDAPI_ZESTIMATE_URL to match the API you
             subscribed to. This is the most practical way to get real
             Zestimates without a Zillow partnership.

  redfin     Redfin's public estimate endpoint (unofficial, same family as
             redfin_sold_scraper.py). Slower and best-effort: Redfin resolves
             the address first, then returns its own AVM ("Redfin Estimate").

  csv        Load estimates from a CSV file (--csv path) with columns:
             property_id,estimate[,source,estimate_date]. Useful for bulk
             imports from a purchased dataset (ATTOM, HouseCanary, CoreLogic).

Usage:
  python avm_refresh.py --provider rapidapi --batch 200
  python avm_refresh.py --provider csv --csv estimates.csv
  python avm_refresh.py --provider redfin --zip 76087

Environment:
  DATABASE_URL       Postgres (read-only use here: address list)
  PROPFIGHT_API_URL  Base URL of the deployed site (default http://localhost:3000)
  ADMIN_API_KEY      Must match the site's ADMIN_API_KEY
  RAPIDAPI_KEY       RapidAPI subscription key (rapidapi provider)
  RAPIDAPI_HOST      e.g. zillow-com1.p.rapidapi.com
  RAPIDAPI_ZESTIMATE_URL  Full endpoint URL if your API differs
"""

import argparse
import csv as csv_mod
import logging
import os
import random
import sys
import time

import psycopg2
import requests
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("avm")

DB_URL = os.environ.get("DATABASE_URL", "")
API_URL = os.environ.get("PROPFIGHT_API_URL", "http://localhost:3000").rstrip("/")
ADMIN_KEY = os.environ.get("ADMIN_API_KEY", "")

RAPIDAPI_KEY = os.environ.get("RAPIDAPI_KEY", "")
RAPIDAPI_HOST = os.environ.get("RAPIDAPI_HOST", "zillow-com1.p.rapidapi.com")
RAPIDAPI_ZESTIMATE_URL = os.environ.get(
    "RAPIDAPI_ZESTIMATE_URL", f"https://{RAPIDAPI_HOST}/zestimate"
)

UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
)


def get_properties(batch=None, zip_code=None):
    """Addresses that need a fresh estimate (oldest estimate first)."""
    conn = psycopg2.connect(DB_URL)
    cur = conn.cursor()
    q = """
        SELECT p.property_id, p.situs_address, p.situs_city, p.situs_zip
        FROM properties p
        LEFT JOIN (
            SELECT property_id, MAX(estimate_date) AS last_date
            FROM avm_estimates GROUP BY property_id
        ) a ON a.property_id = p.property_id
        WHERE p.situs_address IS NOT NULL
    """
    params = []
    if zip_code:
        q += " AND p.situs_zip = %s"
        params.append(zip_code)
    q += " ORDER BY a.last_date ASC NULLS FIRST"
    if batch:
        q += " LIMIT %s"
        params.append(batch)
    cur.execute(q, params)
    rows = cur.fetchall()
    conn.close()
    return rows


def push_estimates(estimates):
    """POST a batch of estimates to the site's admin endpoint."""
    if not estimates:
        return
    if not ADMIN_KEY:
        log.error("ADMIN_API_KEY is not set; cannot push estimates")
        sys.exit(1)
    resp = requests.post(
        f"{API_URL}/api/admin/avm",
        json={"estimates": estimates},
        headers={"x-admin-key": ADMIN_KEY},
        timeout=60,
    )
    resp.raise_for_status()
    log.info("pushed %d estimates: %s", len(estimates), resp.json())


def fetch_rapidapi(address, city, zip_code):
    """Zestimate via a RapidAPI Zillow API. Adjust params to your API's shape."""
    full_address = f"{address}, {city}, TX {zip_code}"
    resp = requests.get(
        RAPIDAPI_ZESTIMATE_URL,
        params={"address": full_address},
        headers={
            "X-RapidAPI-Key": RAPIDAPI_KEY,
            "X-RapidAPI-Host": RAPIDAPI_HOST,
        },
        timeout=30,
    )
    if resp.status_code != 200:
        log.warning("rapidapi %s for %s", resp.status_code, full_address)
        return None
    data = resp.json()
    # Common response shapes across the popular Zillow RapidAPI providers
    for key in ("zestimate", "amount", "price", "value"):
        val = data.get(key) if isinstance(data, dict) else None
        if isinstance(val, dict):
            val = val.get("value") or val.get("amount")
        if val:
            try:
                return int(float(val))
            except (TypeError, ValueError):
                continue
    return None


def fetch_redfin(session, address, city, zip_code):
    """Redfin Estimate via their unofficial autocomplete + AVM endpoints."""
    query = f"{address}, {city}, TX {zip_code}"
    r = session.get(
        "https://www.redfin.com/stingray/do/location-autocomplete",
        params={"location": query, "v": 2},
        timeout=30,
    )
    if r.status_code != 200:
        return None
    body = r.text.removeprefix("{}&&")
    try:
        import json

        payload = json.loads(body)
        rows = payload.get("payload", {}).get("sections", [{}])[0].get("rows", [])
        prop = next((row for row in rows if row.get("type") == "1"), None)
        if not prop:
            return None
        property_id = prop["id"].split("_")[-1]
        r2 = session.get(
            "https://www.redfin.com/stingray/api/home/details/avm",
            params={"propertyId": property_id, "accessLevel": 1},
            timeout=30,
        )
        if r2.status_code != 200:
            return None
        avm = json.loads(r2.text.removeprefix("{}&&"))
        value = avm.get("payload", {}).get("predictedValue")
        return int(value) if value else None
    except Exception as e:  # noqa: BLE001 - best-effort scraper
        log.debug("redfin parse failed for %s: %s", query, e)
        return None


def run_csv(path):
    estimates = []
    with open(path, newline="") as f:
        for row in csv_mod.DictReader(f):
            if not row.get("property_id") or not row.get("estimate"):
                continue
            est = {
                "property_id": row["property_id"].strip(),
                "estimate": float(row["estimate"]),
                "source": (row.get("source") or "manual").strip(),
            }
            if row.get("estimate_date"):
                est["estimate_date"] = row["estimate_date"].strip()
            estimates.append(est)
    log.info("loaded %d estimates from %s", len(estimates), path)
    for i in range(0, len(estimates), 1000):
        push_estimates(estimates[i : i + 1000])


def run_live(provider, batch, zip_code):
    props = get_properties(batch=batch, zip_code=zip_code)
    log.info("fetching %s estimates for %d properties", provider, len(props))

    session = requests.Session()
    session.headers["User-Agent"] = UA

    estimates = []
    for i, (pid, address, city, zc) in enumerate(props):
        if provider == "rapidapi":
            value = fetch_rapidapi(address, city or "Weatherford", zc or "")
            source = "zillow"
        else:
            value = fetch_redfin(session, address, city or "Weatherford", zc or "")
            source = "redfin"

        if value and value > 10000:
            estimates.append(
                {"property_id": pid, "estimate": value, "source": source}
            )
            log.info("[%d/%d] %s -> $%s", i + 1, len(props), address, f"{value:,}")
        else:
            log.info("[%d/%d] %s -> no estimate", i + 1, len(props), address)

        if len(estimates) >= 200:
            push_estimates(estimates)
            estimates = []

        # ~1 req/sec with jitter, same etiquette as the other scrapers
        time.sleep(0.8 + random.random() * 0.7)

    push_estimates(estimates)
    log.info("done")


def main():
    parser = argparse.ArgumentParser(description="Refresh AVM estimates")
    parser.add_argument(
        "--provider",
        default=os.environ.get("AVM_PROVIDER", "rapidapi"),
        choices=["rapidapi", "redfin", "csv"],
    )
    parser.add_argument("--batch", type=int, default=None)
    parser.add_argument("--zip", dest="zip_code", default=None)
    parser.add_argument("--csv", dest="csv_path", default=None)
    args = parser.parse_args()

    if args.provider == "csv":
        if not args.csv_path:
            parser.error("--csv path is required with --provider csv")
        run_csv(args.csv_path)
        return

    if args.provider == "rapidapi" and not RAPIDAPI_KEY:
        parser.error("RAPIDAPI_KEY env var is required with --provider rapidapi")

    run_live(args.provider, args.batch, args.zip_code)


if __name__ == "__main__":
    main()
