"""Profile the clean 30-row set (properties.csv + properties.json). Usage: python3 profile_clean.py <data_dir>"""
import json, sys
import pandas as pd

d = sys.argv[1]
csv = pd.read_csv(f"{d}/properties.csv", dtype={"zip": str})
js = pd.DataFrame(json.load(open(f"{d}/properties.json")))

print("== shape  csv", csv.shape, " json", js.shape)
print("== columns match:", list(csv.columns) == list(js.columns))
# Compare values cell by cell (cast both to str-normalised floats where numeric)
mism = []
for c in csv.columns:
    for i in range(len(csv)):
        a, b = csv.at[i, c], js.at[i, c]
        try:
            same = float(a) == float(b)
        except (TypeError, ValueError):
            same = str(a) == str(b)
        if not same:
            mism.append((i, c, a, b))
print("== csv vs json cell mismatches:", len(mism), mism[:5])
print("== json python types per column:")
print({c: sorted({type(v).__name__ for v in js[c]}) for c in js.columns})

print("\n== dtypes (csv)\n", csv.dtypes.to_string())
print("\n== null counts\n", csv.isna().sum()[csv.isna().sum() > 0].to_string() or "none")
print("\n== duplicate ids:", csv.id.duplicated().sum(), " duplicate addresses:", csv.address.duplicated().sum())
fp = ["beds", "baths", "sqft", "year_built", "lot_sqft", "list_price"]
print("== duplicate attribute fingerprints:", csv.duplicated(subset=fp).sum())

num = csv.select_dtypes("number")
print("\n== numeric summary\n", num.describe().T[["min", "25%", "50%", "75%", "max"]].round(1).to_string())
print("\n== whole-dollar check (non-integers):", {c: int((csv[c] % 1 != 0).sum()) for c in ["list_price", "arv_estimate", "repair_estimate", "rent_estimate_monthly"]})
print("== categoricals")
for c in ["city", "state", "property_type", "status", "source"]:
    print(f"  {c}: {csv[c].value_counts().to_dict()}")
print("== zip lengths:", csv.zip.str.len().value_counts().to_dict())
print("== zip prefix by state:", csv.groupby("state").zip.apply(lambda s: sorted(s.str[:3].unique())).to_dict())

# Plausibility / impossible-value checks
csv["sqft_per_bed"] = csv.sqft / csv.beds
csv["price_psf"] = csv.list_price / csv.sqft
csv["arv_psf"] = csv.arv_estimate / csv.sqft
csv["repair_psf"] = csv.repair_estimate / csv.sqft
csv["rent_to_price_pct"] = 100 * csv.rent_estimate_monthly / csv.list_price
csv["arv_over_price"] = csv.arv_estimate / csv.list_price
print("\n== baths > beds:", csv[csv.baths > csv.beds][["id", "beds", "baths"]].values.tolist())
print("== sqft/bed < 300:", csv[csv.sqft_per_bed < 300][["id", "beds", "sqft", "sqft_per_bed"]].round(0).values.tolist())
print("== ARV <= price + repair (no flip spread):", csv[csv.arv_estimate <= csv.list_price + csv.repair_estimate][["id", "list_price", "repair_estimate", "arv_estimate"]].values.tolist())
print("== lot_sqft < sqft (possible for 2-story, not impossible):", int((csv.lot_sqft < csv.sqft).sum()))
print("== year_built range:", csv.year_built.min(), csv.year_built.max())
print("\n== derived ratios\n", csv[["price_psf", "arv_psf", "repair_psf", "rent_to_price_pct", "arv_over_price"]].describe().T[["min", "50%", "max"]].round(2).to_string())
print("== repair_psf vs year_built corr:", round(csv.repair_psf.corr(csv.year_built), 2),
      " repair_estimate vs list_price corr:", round(csv.repair_estimate.corr(csv.list_price), 2),
      " repair/price pct range:", (100 * csv.repair_estimate / csv.list_price).round(1).agg(["min", "median", "max"]).to_dict())
print("== rent_to_price >= 1% (the '1% rule'):", int((csv.rent_to_price_pct >= 1).sum()), "of", len(csv))
print("== days_listed by status:\n", csv.groupby("status").days_listed.agg(["count", "min", "max"]).to_string())
