-- Spec §8. Estimates are nullable on purpose: missing data is flagged, never imputed.
create table if not exists properties (
  id text primary key, address text not null, city text not null, state char(2) not null, zip text,
  property_type text not null, beds int, baths numeric(3,1), sqft int, year_built int, lot_sqft int,
  list_price int, arv_estimate int, repair_estimate int, rent_estimate_monthly int,
  days_listed int, status text not null, source text
);
create table if not exists shortlist (
  visitor_id uuid not null,
  property_id text not null references properties(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (visitor_id, property_id)
);
