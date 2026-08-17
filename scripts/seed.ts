import { Pool } from "pg";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl:
    DATABASE_URL.includes("localhost") || DATABASE_URL.includes("127.0.0.1")
      ? false
      : { rejectUnauthorized: false },
});

const SUBDIVISIONS = [
  "CLEAR CREEK TOWN HOMES",
  "YEOMANS",
  "ALEDO ESTATES",
  "WEATHERFORD HEIGHTS",
  "WILLOW PARK ESTATES",
];

const STREETS = [
  "Santa Fe Dr",
  "Fort Worth Hwy",
  "Tin Top Rd",
  "Bethel Rd",
  "Oak St",
  "Mockingbird Ln",
  "Pecan St",
  "Cedar Creek Dr",
  "Elm Ave",
  "Mesquite Trl",
];

const CITIES = ["Weatherford", "Willow Park", "Aledo", "Hudson Oaks"];

const FIRST_NAMES = [
  "Johnson", "Smith", "Williams", "Brown", "Davis", "Miller", "Wilson",
  "Moore", "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris",
  "Martin", "Thompson", "Garcia", "Martinez", "Robinson", "Clark",
];

/**
 * Demo variance profiles for the multi-county comparison. Variance is
 * (taxable - market estimate) / estimate; positive = county taxes above the
 * market estimate. These are synthetic demo numbers, not real county stats.
 */
const COUNTY_PROFILES: {
  county: string;
  count: number;
  avgVariancePct: number;
  spreadPct: number;
  city: string;
  zip: string;
  subdivision: string;
  basePpsf: number;
}[] = [
  { county: "Tarrant", count: 55, avgVariancePct: 4.6, spreadPct: 5, city: "Fort Worth", zip: "76108", subdivision: "WESTPOINT ADDITION", basePpsf: 160 },
  { county: "Johnson", count: 45, avgVariancePct: 5.4, spreadPct: 6, city: "Cleburne", zip: "76033", subdivision: "NOLAN RIVER ESTATES", basePpsf: 125 },
  { county: "Dallas", count: 55, avgVariancePct: 2.9, spreadPct: 5, city: "Grand Prairie", zip: "75052", subdivision: "WESTCHESTER PARK", basePpsf: 175 },
  { county: "Denton", count: 50, avgVariancePct: 2.1, spreadPct: 4, city: "Denton", zip: "76210", subdivision: "OAKMONT VILLAGE", basePpsf: 185 },
  { county: "Collin", count: 50, avgVariancePct: 1.2, spreadPct: 4, city: "McKinney", zip: "75071", subdivision: "STONEBRIDGE MEADOWS", basePpsf: 205 },
  { county: "Wise", count: 40, avgVariancePct: -0.6, spreadPct: 5, city: "Decatur", zip: "76234", subdivision: "SUNSET RIDGE", basePpsf: 140 },
  { county: "Travis", count: 45, avgVariancePct: -1.8, spreadPct: 6, city: "Pflugerville", zip: "78660", subdivision: "SPRINGBROOK", basePpsf: 230 },
];

// Parker's own demo profile (applied to the detailed Parker properties)
const PARKER_PROFILE = { avgVariancePct: 3.4, spreadPct: 5 };

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Roughly normal-ish random around avg with the given spread. */
function jitter(avg: number, spread: number) {
  const u = (Math.random() + Math.random() + Math.random()) / 3; // ~bell
  return avg + (u * 2 - 1) * spread * 1.7;
}

interface SeedProperty {
  property_id: string;
  owner_name: string;
  situs_address: string;
  situs_city: string;
  situs_zip: string;
  subdivision: string;
  county: string;
  improvement_sqft: number;
  year_built: number;
  building_class: string;
  acres: number;
  land_sqft: number;
  base_ppsf: number; // base price per sqft for value generation
  overappraised: boolean;
  variancePct: number; // taxable vs. market estimate variance for AVM seeding
}

const usedAddresses = new Set<string>();
const usedIds = new Set<string>();

function uniqueAddress(streets: string[]): string {
  let address: string;
  do {
    address = `${rand(100, 9999)} ${pick(streets)}`;
  } while (usedAddresses.has(address));
  usedAddresses.add(address);
  return address;
}

function uniqueId(): string {
  let id: string;
  do {
    id = `R${String(rand(1, 999999)).padStart(9, "0")}`;
  } while (usedIds.has(id));
  usedIds.add(id);
  return id;
}

function generateParkerProperties(): SeedProperty[] {
  const properties: SeedProperty[] = [];

  // Cluster size/age within each subdivision so homes are genuinely
  // comparable (like a real tract development) and the unequal-appraisal
  // analysis finds comps.
  const subdivisionProfile: Record<string, { sqft: number; year: number }> = {
    "CLEAR CREEK TOWN HOMES": { sqft: 1500, year: 2005 },
    "YEOMANS": { sqft: 1900, year: 1988 },
    "ALEDO ESTATES": { sqft: 3100, year: 2012 },
    "WEATHERFORD HEIGHTS": { sqft: 1700, year: 1979 },
    "WILLOW PARK ESTATES": { sqft: 2500, year: 2016 },
  };

  for (let i = 0; i < 80; i++) {
    const subdivision = SUBDIVISIONS[i % SUBDIVISIONS.length];
    const profile = subdivisionProfile[subdivision];
    const address = uniqueAddress(STREETS);
    const city = pick(CITIES);
    const zip = pick(["76086", "76087", "76008", "76088"]);
    const sqft = Math.round(profile.sqft * (0.88 + Math.random() * 0.24));
    const yearBuilt = profile.year + rand(0, 8);
    const acres = parseFloat((sqft * 4 / 43560 + Math.random() * 0.3).toFixed(2));
    const landSqft = Math.round(acres * 43560);
    const overappraised = i < 18; // first 18 properties are overappraised

    // Base price per sqft varies by subdivision and age
    const ageFactor = 1 + (yearBuilt - 1975) * 0.005;
    const subdivisionBase: Record<string, number> = {
      "CLEAR CREEK TOWN HOMES": 135,
      "YEOMANS": 125,
      "ALEDO ESTATES": 165,
      "WEATHERFORD HEIGHTS": 120,
      "WILLOW PARK ESTATES": 150,
    };
    let basePpsf = (subdivisionBase[subdivision] || 130) * ageFactor;
    basePpsf *= 0.9 + Math.random() * 0.2;

    if (overappraised) {
      basePpsf *= 1.25 + Math.random() * 0.25;
    }

    // Overappraised homes also carry a clearly positive market variance
    const variancePct = overappraised
      ? 8 + Math.random() * 10
      : jitter(PARKER_PROFILE.avgVariancePct, PARKER_PROFILE.spreadPct);

    properties.push({
      property_id: uniqueId(),
      owner_name: `${pick(FIRST_NAMES)}, ${pick(FIRST_NAMES).charAt(0)}`,
      situs_address: address,
      situs_city: city,
      situs_zip: zip,
      subdivision,
      county: "Parker",
      improvement_sqft: sqft,
      year_built: yearBuilt,
      building_class: "Residential",
      acres,
      land_sqft: landSqft,
      base_ppsf: Math.round(basePpsf * 100) / 100,
      overappraised,
      variancePct,
    });
  }

  return properties;
}

function generateBenchmarkCounties(): SeedProperty[] {
  const properties: SeedProperty[] = [];

  for (const profile of COUNTY_PROFILES) {
    for (let i = 0; i < profile.count; i++) {
      const address = uniqueAddress(STREETS);
      const sqft = rand(1300, 3600);
      const yearBuilt = rand(1980, 2023);
      const acres = parseFloat((sqft * 3 / 43560 + Math.random() * 0.2).toFixed(2));
      const basePpsf =
        profile.basePpsf * (1 + (yearBuilt - 1980) * 0.004) *
        (0.9 + Math.random() * 0.2);

      properties.push({
        property_id: uniqueId(),
        owner_name: `${pick(FIRST_NAMES)}, ${pick(FIRST_NAMES).charAt(0)}`,
        situs_address: address,
        situs_city: profile.city,
        situs_zip: profile.zip,
        subdivision: profile.subdivision,
        county: profile.county,
        improvement_sqft: sqft,
        year_built: yearBuilt,
        building_class: "Residential",
        acres,
        land_sqft: Math.round(acres * 43560),
        base_ppsf: Math.round(basePpsf * 100) / 100,
        overappraised: false,
        variancePct: jitter(profile.avgVariancePct, profile.spreadPct),
      });
    }
  }

  return properties;
}

async function seed() {
  const client = await pool.connect();

  try {
    // Create tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS properties (
        property_id       TEXT PRIMARY KEY,
        geo_id            TEXT,
        owner_name        TEXT,
        situs_address     TEXT,
        situs_city        TEXT,
        situs_zip         TEXT,
        legal_description TEXT,
        acres             NUMERIC,
        land_sqft         INTEGER,
        improvement_sqft  INTEGER,
        year_built        INTEGER,
        building_class    TEXT,
        subdivision       TEXT,
        county            TEXT DEFAULT 'Parker',
        cad               TEXT DEFAULT 'PARKERCAD',
        scraped_at        TIMESTAMPTZ,
        updated_at        TIMESTAMPTZ DEFAULT NOW()
      );

      ALTER TABLE properties ADD COLUMN IF NOT EXISTS county TEXT DEFAULT 'Parker';

      CREATE TABLE IF NOT EXISTS property_values (
        id                SERIAL PRIMARY KEY,
        property_id       TEXT NOT NULL REFERENCES properties(property_id),
        year              INTEGER NOT NULL,
        land_value        NUMERIC,
        improvement_value NUMERIC,
        total_appraised   NUMERIC,
        market_value      NUMERIC,
        total_taxable     NUMERIC,
        UNIQUE(property_id, year)
      );

      CREATE TABLE IF NOT EXISTS property_sales (
        id                SERIAL PRIMARY KEY,
        property_id       TEXT NOT NULL REFERENCES properties(property_id),
        grantor           TEXT,
        grantee           TEXT,
        sale_date         DATE,
        deed_vol          TEXT,
        deed_page         TEXT,
        sale_price        NUMERIC
      );

      CREATE TABLE IF NOT EXISTS property_exemptions (
        id                SERIAL PRIMARY KEY,
        property_id       TEXT NOT NULL REFERENCES properties(property_id),
        year              INTEGER,
        exemption_type    TEXT,
        exemption_amount  NUMERIC
      );

      CREATE TABLE IF NOT EXISTS avm_estimates (
        id            SERIAL PRIMARY KEY,
        property_id   TEXT NOT NULL REFERENCES properties(property_id),
        source        TEXT NOT NULL DEFAULT 'zillow',
        estimate      NUMERIC NOT NULL,
        estimate_date DATE NOT NULL DEFAULT CURRENT_DATE,
        created_at    TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(property_id, source, estimate_date)
      );

      CREATE TABLE IF NOT EXISTS users (
        id                     SERIAL PRIMARY KEY,
        email                  TEXT UNIQUE NOT NULL,
        password_hash          TEXT NOT NULL,
        name                   TEXT,
        plan                   TEXT NOT NULL DEFAULT 'free',
        stripe_customer_id     TEXT,
        stripe_subscription_id TEXT,
        subscription_status    TEXT,
        current_period_end     TIMESTAMPTZ,
        created_at             TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS saved_properties (
        id          SERIAL PRIMARY KEY,
        user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        property_id TEXT NOT NULL REFERENCES properties(property_id),
        created_at  TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, property_id)
      );

      CREATE TABLE IF NOT EXISTS purchases (
        id                SERIAL PRIMARY KEY,
        user_id           INTEGER REFERENCES users(id) ON DELETE SET NULL,
        property_id       TEXT REFERENCES properties(property_id),
        stripe_session_id TEXT UNIQUE,
        product           TEXT NOT NULL,
        amount_cents      INTEGER,
        created_at        TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Clear existing seed data (users are kept)
    await client.query("DELETE FROM saved_properties");
    await client.query("DELETE FROM purchases");
    await client.query("DELETE FROM avm_estimates");
    await client.query("DELETE FROM property_exemptions");
    await client.query("DELETE FROM property_sales");
    await client.query("DELETE FROM property_values");
    await client.query("DELETE FROM properties");

    const properties = [
      ...generateParkerProperties(),
      ...generateBenchmarkCounties(),
    ];
    console.log(`Seeding ${properties.length} properties across ${COUNTY_PROFILES.length + 1} counties...`);

    for (const p of properties) {
      await client.query(
        `INSERT INTO properties (property_id, owner_name, situs_address, situs_city, situs_zip,
           subdivision, county, improvement_sqft, year_built, building_class, acres, land_sqft, cad, scraped_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PARKERCAD', NOW())`,
        [
          p.property_id, p.owner_name, p.situs_address, p.situs_city, p.situs_zip,
          p.subdivision, p.county, p.improvement_sqft, p.year_built, p.building_class, p.acres, p.land_sqft,
        ]
      );

      // Insert values for years 2022-2026
      let latestTaxable = 0;
      for (let year = 2022; year <= 2026; year++) {
        const yearGrowth = 1 + (year - 2022) * 0.06; // ~6% annual growth
        const ppsf = p.base_ppsf * yearGrowth;
        const improvementValue = Math.round(ppsf * p.improvement_sqft);
        const landValue = Math.round(p.land_sqft * 3.5 * yearGrowth);
        const totalAppraised = improvementValue + landValue;
        const marketValue = Math.round(totalAppraised * (1 + Math.random() * 0.05));
        if (year === 2026) latestTaxable = totalAppraised;

        await client.query(
          `INSERT INTO property_values (property_id, year, land_value, improvement_value, total_appraised, market_value, total_taxable)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (property_id, year) DO UPDATE SET
             land_value = EXCLUDED.land_value,
             improvement_value = EXCLUDED.improvement_value,
             total_appraised = EXCLUDED.total_appraised,
             market_value = EXCLUDED.market_value,
             total_taxable = EXCLUDED.total_taxable`,
          [p.property_id, year, landValue, improvementValue, totalAppraised, marketValue, totalAppraised]
        );
      }

      // AVM estimate (Zillow-style) for ~88% of properties, derived from the
      // property's target variance: estimate = taxable / (1 + variance/100)
      if (Math.random() < 0.88 && latestTaxable > 0) {
        const estimate = Math.round(latestTaxable / (1 + p.variancePct / 100));
        const daysAgo = rand(3, 45);
        await client.query(
          `INSERT INTO avm_estimates (property_id, source, estimate, estimate_date)
           VALUES ($1, 'zillow', $2, CURRENT_DATE - $3::int)
           ON CONFLICT (property_id, source, estimate_date) DO UPDATE SET estimate = EXCLUDED.estimate`,
          [p.property_id, estimate, daysAgo]
        );
      }

      // Sales + exemptions only for the detailed Parker set
      if (p.county === "Parker") {
        if (Math.random() > 0.5) {
          const saleYear = rand(2015, 2024);
          const saleMonth = rand(1, 12);
          const saleDay = rand(1, 28);
          const salePrice = Math.round(p.base_ppsf * p.improvement_sqft * (0.9 + Math.random() * 0.3));

          await client.query(
            `INSERT INTO property_sales (property_id, grantor, grantee, sale_date, deed_vol, deed_page, sale_price)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              p.property_id,
              `${pick(FIRST_NAMES)}, ${pick(FIRST_NAMES).charAt(0)}`,
              p.owner_name,
              `${saleYear}-${String(saleMonth).padStart(2, "0")}-${String(saleDay).padStart(2, "0")}`,
              String(rand(1000, 9999)),
              String(rand(1, 500)),
              salePrice,
            ]
          );
        }

        if (Math.random() > 0.3) {
          await client.query(
            `INSERT INTO property_exemptions (property_id, year, exemption_type, exemption_amount)
             VALUES ($1, 2026, 'Homestead', 100000)`,
            [p.property_id]
          );
        }
      }
    }

    console.log("Seed complete!");

    // Print summary
    const countResult = await client.query("SELECT COUNT(*) FROM properties");
    console.log(`Total properties: ${countResult.rows[0].count}`);

    const countyResult = await client.query(`
      WITH latest_values AS (
        SELECT DISTINCT ON (property_id) property_id,
               COALESCE(total_taxable, total_appraised) AS taxable
        FROM property_values ORDER BY property_id, year DESC
      ),
      latest_avm AS (
        SELECT DISTINCT ON (property_id) property_id, estimate
        FROM avm_estimates ORDER BY property_id, estimate_date DESC
      )
      SELECT p.county, COUNT(*) AS homes,
             ROUND(AVG((lv.taxable::float - la.estimate::float) / la.estimate::float * 100)::numeric, 1) AS avg_variance
      FROM properties p
      JOIN latest_values lv ON lv.property_id = p.property_id
      JOIN latest_avm la ON la.property_id = p.property_id
      GROUP BY p.county ORDER BY avg_variance DESC
    `);
    console.log("\nCounty variance breakdown (taxable vs. market estimate):");
    for (const row of countyResult.rows) {
      console.log(`  ${row.county}: ${row.homes} homes, avg ${row.avg_variance}%`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
