"""
Generic CAD appraisal-roll importer.

Most Texas appraisal districts publish certified appraisal roll exports
(CSV / delimited files) on their websites. This importer loads one of those
exports into the PropFight database — dramatically faster and more reliable
than scraping, and how new counties should be onboarded.

Because every CAD names its columns differently, you describe the file with
a small JSON mapping instead of editing code:

  {
    "county": "Tarrant",
    "cad": "TAD",
    "year": 2026,
    "delimiter": ",",
    "columns": {
      "property_id":      "Account_Num",
      "situs_address":    "Situs_Address",
      "situs_city":       "Situs_City",
      "situs_zip":        "Situs_Zip",
      "owner_name":       "Owner_Name",
      "subdivision":      "Subdivision",
      "improvement_sqft": "Living_Area",
      "year_built":       "Year_Built",
      "land_value":       "Land_Val",
      "improvement_value":"Improvement_Val",
      "total_appraised":  "Appraised_Val",
      "total_taxable":    "Taxable_Val"
    }
  }

Only property_id, situs_address, and total_appraised (or total_taxable) are
required; everything else is imported when present.

Usage:
  python cad_roll_import.py --file tarrant_roll_2026.csv --mapping tarrant.json
  python cad_roll_import.py --file roll.csv --mapping map.json --dry-run
"""

import argparse
import csv
import json
import logging
import os
import sys

import psycopg2
import psycopg2.extras
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("roll-import")

DB_URL = os.environ.get("DATABASE_URL", "")

OPTIONAL_PROPERTY_FIELDS = [
    "situs_city",
    "situs_zip",
    "owner_name",
    "subdivision",
    "improvement_sqft",
    "year_built",
    "building_class",
    "acres",
    "land_sqft",
]

VALUE_FIELDS = [
    "land_value",
    "improvement_value",
    "total_appraised",
    "market_value",
    "total_taxable",
]


def to_number(raw):
    if raw is None:
        return None
    cleaned = str(raw).replace("$", "").replace(",", "").strip()
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def to_int(raw):
    n = to_number(raw)
    return int(n) if n is not None else None


def main():
    parser = argparse.ArgumentParser(description="Import a CAD appraisal roll")
    parser.add_argument("--file", required=True, help="Roll export file (CSV)")
    parser.add_argument("--mapping", required=True, help="JSON column mapping")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--limit", type=int, default=None)
    args = parser.parse_args()

    with open(args.mapping) as f:
        mapping = json.load(f)

    county = mapping["county"]
    cad = mapping.get("cad", county.upper() + "CAD")
    year = int(mapping["year"])
    cols = mapping["columns"]
    delimiter = mapping.get("delimiter", ",")

    for required in ("property_id", "situs_address"):
        if required not in cols:
            log.error("mapping.columns must include %s", required)
            sys.exit(1)
    if "total_appraised" not in cols and "total_taxable" not in cols:
        log.error("mapping.columns needs total_appraised or total_taxable")
        sys.exit(1)

    conn = None if args.dry_run else psycopg2.connect(DB_URL)
    imported = 0
    skipped = 0

    with open(args.file, newline="", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f, delimiter=delimiter)
        cur = conn.cursor() if conn else None

        for i, row in enumerate(reader):
            if args.limit and imported >= args.limit:
                break

            property_id = (row.get(cols["property_id"]) or "").strip()
            address = (row.get(cols["situs_address"]) or "").strip()
            appraised = to_number(row.get(cols.get("total_appraised", "")))
            taxable = to_number(row.get(cols.get("total_taxable", "")))
            if not property_id or not address or not (appraised or taxable):
                skipped += 1
                continue

            props = {"county": county}
            for field in OPTIONAL_PROPERTY_FIELDS:
                if field in cols:
                    raw = row.get(cols[field])
                    if field in ("improvement_sqft", "year_built", "land_sqft"):
                        props[field] = to_int(raw)
                    elif field == "acres":
                        props[field] = to_number(raw)
                    else:
                        props[field] = (raw or "").strip() or None

            if args.dry_run:
                if imported < 5:
                    log.info("would import %s | %s | %s", property_id, address, props)
                imported += 1
                continue

            field_names = list(props.keys())
            cur.execute(
                f"""INSERT INTO properties (property_id, situs_address, cad, scraped_at,
                      {', '.join(field_names)})
                    VALUES (%s, %s, %s, NOW(), {', '.join(['%s'] * len(field_names))})
                    ON CONFLICT (property_id) DO UPDATE SET
                      situs_address = EXCLUDED.situs_address,
                      updated_at = NOW(),
                      {', '.join(f'{f} = EXCLUDED.{f}' for f in field_names)}""",
                [property_id, address, cad] + [props[f] for f in field_names],
            )

            values = {}
            for field in VALUE_FIELDS:
                if field in cols:
                    values[field] = to_number(row.get(cols[field]))
            if appraised is not None:
                values["total_appraised"] = appraised
            if taxable is not None:
                values["total_taxable"] = taxable

            value_names = [f for f, v in values.items() if v is not None]
            if value_names:
                cur.execute(
                    f"""INSERT INTO property_values (property_id, year, {', '.join(value_names)})
                        VALUES (%s, %s, {', '.join(['%s'] * len(value_names))})
                        ON CONFLICT (property_id, year) DO UPDATE SET
                          {', '.join(f'{f} = EXCLUDED.{f}' for f in value_names)}""",
                    [property_id, year] + [values[f] for f in value_names],
                )

            imported += 1
            if imported % 5000 == 0:
                conn.commit()
                log.info("%d imported...", imported)

    if conn:
        conn.commit()
        conn.close()

    log.info("done: %d imported, %d skipped%s", imported, skipped,
             " (dry run)" if args.dry_run else "")


if __name__ == "__main__":
    main()
