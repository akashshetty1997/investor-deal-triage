"""Follow-up checks. Usage: python3 profile_extra.py <data_dir>"""
import sys
import pandas as pd

d = sys.argv[1]
raw = pd.read_csv(f"{d}/messy-properties.csv", dtype=str, keep_default_na=False)
clean = pd.read_csv(f"{d}/properties.csv", dtype={"zip": str})
fpcols = ["year_built", "lot_sqft", "arv_estimate", "repair_estimate", "rent_estimate_monthly", "days_listed"]
key = lambda df: df[fpcols].astype(float).astype(str).agg("|".join, axis=1)
raw["truth"] = key(raw).map(dict(zip(key(clean), clean.id)))

print("== messy: within-group disagreement vs the clean row (rows differing, excluding blanks)")
m = raw.merge(clean.add_prefix("c_"), left_on="truth", right_on="c_id")
norm_num = lambda s: pd.to_numeric(s.astype(str).str.replace(r"[$,]|sqft", "", regex=True), errors="coerce")
for c in ["beds", "baths", "sqft", "list_price"]:
    a = norm_num(m[c]); b = m["c_" + c].astype(float)
    diff = a.notna() & (a != b)
    print(f"  {c}: {int(diff.sum())} rows differ; examples {list(zip(m.record_id[diff], a[diff], b[diff]))[:4]}")
city_eq = m.city.str.strip().str.lower().str.replace("ft ", "fort ").str.replace("cty", "city") == m.c_city.str.lower()
print("  city (after case/whitespace/abbrev fix) differs:", int((~city_eq).sum()))
print("  state differs:", int((m.state != m.c_state).sum()), " property_type differs:", int((m.property_type != m.c_property_type).sum()), " status differs:", int((m.status != m.c_status).sum()))
z = m.zip.str[:5]
print("  zip: equal", int((z == m.c_zip).sum()), " 4-digit truncation of clean", int(((m.zip.str.len() == 4) & pd.Series([a.startswith(b) for a, b in zip(m.c_zip, m.zip)])).sum()),
      " zip+4 of clean", int(((m.zip.str.len() == 10) & (z == m.c_zip)).sum()), " blank", int((m.zip == "").sum()),
      " other 5-digit mismatch", int(((m.zip.str.len() == 5) & (m.zip != m.c_zip)).sum()))
addr_same = m.address.str.lower().str.split().str[:2].str.join(" ") == m.c_address.str.lower().str.split().str[:2].str.join(" ")
print("  rows whose house number+street name match the clean row:", int(addr_same.sum()), " rows with a different address:", int((~addr_same).sum()))
print("  rows per clean property:", raw.truth.value_counts().agg(["min", "median", "max"]).to_dict())
print("  price diffs that are not outliers (within 10%):", sorted({round(x / y - 1, 3) for x, y in zip(norm_num(m.list_price), m.c_list_price) if x != y and abs(x / y - 1) < 0.1}))

print("\n== clean: is P029 a data error? (872 sqft, 4 beds)")
c = clean.assign(arv_psf=clean.arv_estimate / clean.sqft, rent_psf=clean.rent_estimate_monthly / clean.sqft)
print(c.sort_values("arv_psf", ascending=False)[["id", "sqft", "beds", "arv_estimate", "arv_psf"]].head(4).round(0).to_string(index=False))
print("  arv_psf median:", round(c.arv_psf.median()), " P029 z-score:", round((c.arv_psf[c.id == "P029"].iloc[0] - c.arv_psf.mean()) / c.arv_psf.std(), 1))
print("== clean: correlations (does the synthetic data behave like housing?)")
for a, b in [("rent_estimate_monthly", "sqft"), ("rent_estimate_monthly", "beds"), ("rent_estimate_monthly", "list_price"), ("arv_estimate", "sqft"), ("arv_estimate", "list_price"), ("list_price", "sqft")]:
    print(f"  corr({a}, {b}) = {clean[a].corr(clean[b]):.2f}")
print("== clean: city median rent/price %:", (100 * clean.rent_estimate_monthly / clean.list_price).groupby(clean.city).median().round(2).to_dict())
