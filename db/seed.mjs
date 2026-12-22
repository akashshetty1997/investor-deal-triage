// Loads data/properties.json (unchanged seed) into Neon. Safe to rerun.
// Usage: node --env-file=.env.local db/seed.mjs
import { neon } from "@neondatabase/serverless";
import rows from "../data/properties.json" with { type: "json" };

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const sql = neon(process.env.DATABASE_URL);

let seeded = 0;
for (const p of rows) {
  const res = await sql`
    insert into properties (id, address, city, state, zip, property_type, beds, baths, sqft, year_built, lot_sqft,
      list_price, arv_estimate, repair_estimate, rent_estimate_monthly, days_listed, status, source)
    values (${p.id}, ${p.address}, ${p.city}, ${p.state}, ${p.zip}, ${p.property_type}, ${p.beds}, ${p.baths},
      ${p.sqft}, ${p.year_built}, ${p.lot_sqft}, ${p.list_price}, ${p.arv_estimate}, ${p.repair_estimate},
      ${p.rent_estimate_monthly}, ${p.days_listed}, ${p.status}, ${p.source})
    on conflict (id) do nothing
    returning id`;
  seeded += res.length;
}
const [{ total }] = await sql`select count(*)::int as total from properties`;
console.log(`seeded ${seeded}, total ${total}`);
