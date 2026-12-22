import "server-only";
import { neon } from "@neondatabase/serverless";
import type { Property } from "./metrics";

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}

export async function getProperties(): Promise<Property[]> {
  // numeric arrives as a string from Postgres; cast so baths is a number like in the seed JSON.
  return (await sql()`
    select id, address, city, state, zip, property_type, beds, baths::float8 as baths, sqft, year_built, lot_sqft,
      list_price, arv_estimate, repair_estimate, rent_estimate_monthly, days_listed, status, source
    from properties order by id`) as Property[];
}

export async function getShortlist(vid: string | null): Promise<string[]> {
  if (!vid) return [];
  const rows = await sql()`select property_id from shortlist where visitor_id = ${vid} order by added_at, property_id`;
  return rows.map((r) => r.property_id as string);
}

export async function addShortlist(vid: string, propertyId: string): Promise<void> {
  await sql()`insert into shortlist (visitor_id, property_id) values (${vid}, ${propertyId}) on conflict do nothing`;
}

export async function removeShortlist(vid: string, propertyId: string): Promise<void> {
  await sql()`delete from shortlist where visitor_id = ${vid} and property_id = ${propertyId}`;
}
