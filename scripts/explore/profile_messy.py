"""Profile messy-properties.csv. Usage: python3 profile_messy.py <data_dir>"""
import re, sys
from datetime import date
import pandas as pd

d = sys.argv[1]
raw = pd.read_csv(f"{d}/messy-properties.csv", dtype=str, keep_default_na=False)
clean = pd.read_csv(f"{d}/properties.csv", dtype={"zip": str})
print("== shape", raw.shape)
print("== columns", list(raw.columns))
blank = (raw.apply(lambda s: s.str.strip()) == "")
print("\n== blank/missing per column (count, pct)")
print(pd.DataFrame({"n": blank.sum(), "pct": (100 * blank.mean()).round(1)})[blank.sum() > 0].to_string())

NUM = ["beds", "baths", "sqft", "year_built", "lot_sqft", "list_price", "arv_estimate", "repair_estimate", "rent_estimate_monthly", "days_listed"]
print("\n== non-plain-numeric values per numeric column (examples)")
plain = re.compile(r"^\d+(\.\d+)?$")
for c in NUM:
    bad = raw[c][(raw[c] != "") & ~raw[c].str.match(plain)]
    if len(bad):
        print(f"  {c}: {len(bad)} -> {bad.unique()[:6].tolist()}")

def num(s):
    return pd.to_numeric(s.str.replace(r"[$,]|sqft", "", regex=True).str.strip(), errors="coerce")
n = raw.copy()
for c in NUM:
    n[c] = num(raw[c])
print("\n== numeric summary after stripping $ , 'sqft'")
print(n[NUM].describe().T[["count", "min", "50%", "max"]].round(1).to_string())

print("\n== price outliers (<20k or >2M):", n[(n.list_price < 20000) | (n.list_price > 2_000_000)][["record_id", "id", "list_price"]].values.tolist())
print("== sqft outliers (<400 or >8000):", n[(n.sqft < 400) | (n.sqft > 8000)][["record_id", "id", "sqft"]].values.tolist())

print("\n== text-column variants")
for c in ["city", "state", "property_type", "status", "source"]:
    print(f"  {c}: {raw[c].value_counts().to_dict()}")
canon = raw.city.str.strip().str.lower().str.replace(r"[^a-z]", "", regex=True)
print("  city groups (normalised -> raw variants):")
for k, g in raw.groupby(canon).city:
    print(f"    {k}: {sorted(g.unique())}")
print("  city with trailing/leading whitespace:", int((raw.city != raw.city.str.strip()).sum()))
print("  address case variants: all-caps", int(raw.address.str.match(r"^[^a-z]+$").sum()), " all-lower", int(raw.address.str.match(r"^[^A-Z]+$").sum()))
print("  street suffix spellings:", raw.address.str.extract(r"(\S+)$")[0].value_counts().to_dict())

print("\n== zip formats:", raw.zip.str.len().value_counts().sort_index().to_dict(), " non-digit:", raw.zip[~raw.zip.str.match(r"^\d*$")].tolist())
st_prefix = {"TX": "7", "GA": "3", "TN": "3", "IN": "4", "MO": "6"}
wrong_state = raw[(raw.zip.str.len() == 5) & (raw.zip.str[0] != raw.state.map(st_prefix))]
print("  5-digit zip whose first digit does not match state:", wrong_state[["record_id", "state", "zip"]].values.tolist())

print("\n== listed_date formats")
pats = {"YYYY-MM-DD": r"^\d{4}-\d{2}-\d{2}$", "YYYY/MM/DD": r"^\d{4}/\d{2}/\d{2}$", "M/D/YYYY": r"^\d{1,2}/\d{1,2}/\d{4}$", "DD-MM-YYYY": r"^\d{2}-\d{2}-\d{4}$"}
fmt = pd.Series("OTHER", index=raw.index)
for k, p in pats.items():
    fmt[raw.listed_date.str.match(p)] = k
print("  ", fmt.value_counts().to_dict(), " other:", raw.listed_date[fmt == "OTHER"].tolist()[:5])
dm = raw.listed_date[fmt == "DD-MM-YYYY"].str.split("-", expand=True).astype(int)
print("  DD-MM-YYYY rows where both parts <=12 (ambiguous with MM-DD):", int(((dm[0] <= 12) & (dm[1] <= 12)).sum()), "of", len(dm))
print("  DD-MM-YYYY rows where first part >12 (proves day-first):", int((dm[0] > 12).sum()))
md = raw.listed_date[fmt == "M/D/YYYY"].str.split("/", expand=True).astype(int)
print("  M/D/YYYY rows where second part >12 (proves month-first):", int((md[1] > 12).sum()), " first part >12:", int((md[0] > 12).sum()))

def parse(s):
    for f in ("%Y-%m-%d", "%Y/%m/%d", "%m/%d/%Y", "%d-%m-%Y"):
        try:
            return pd.to_datetime(s, format=f)
        except ValueError:
            pass
    return pd.NaT
n["date"] = raw.listed_date.map(parse)
today = pd.Timestamp("2026-12-21")
print("  parsed range:", n.date.min().date(), "->", n.date.max().date(), " unparsed:", int(n.date.isna().sum()))
print("  dates after today (2026-12-21):", int((n.date > today).sum()))
# days_listed should roughly equal today - listed_date if both are true
n["implied_days"] = (today - n.date).dt.days
print("  |days_listed - (today - listed_date)| median:", float((n.days_listed - n.implied_days).abs().median()))

print("\n== duplicates")
print("  duplicate record_id:", int(raw.record_id.duplicated().sum()))
print("  distinct id:", raw.id.nunique(), " ids that appear >1:", int((raw.id.value_counts() > 1).sum()))
print("  ids in P001-P030 (clean set):", int(raw.id.isin(clean.id).sum()), " ids outside:", int((~raw.id.isin(clean.id)).sum()))
addr = raw.address.str.lower().str.replace(r"\blane\b", "ln", regex=True).str.replace(r"\bstreet\b", "st", regex=True).str.replace(r"\bavenue\b", "ave", regex=True).str.replace(r"\bdrive\b", "dr", regex=True).str.replace(r"\s+", " ", regex=True).str.strip()
print("  exact full-row duplicates:", int(raw.drop(columns="record_id").duplicated().sum()))
print("  normalised-address duplicates:", int(addr.duplicated().sum()), " distinct addresses:", addr.nunique())
fpcols = ["year_built", "lot_sqft", "arv_estimate", "repair_estimate", "rent_estimate_monthly", "days_listed"]
fp = n[fpcols].astype(str).agg("|".join, axis=1)
print("  physical/estimate fingerprint (year_built,lot,arv,repair,rent,days) groups:", fp.nunique(), " largest group sizes:", fp.value_counts().head(5).tolist())
# Does every fingerprint map to one clean-set property?
cfp = clean[fpcols].astype(float).astype(str).agg("|".join, axis=1)
nfp = n[fpcols].astype(float).astype(str).agg("|".join, axis=1)
print("  rows whose fingerprint matches a clean-set row:", int(nfp.isin(cfp).sum()), "of", len(n))
grp = pd.DataFrame({"fp": nfp, "addr": addr, "id": raw.id})
multi = grp.groupby("fp").agg(addrs=("addr", "nunique"), ids=("id", "nunique"), rows=("id", "size"))
print("  fingerprint groups with >1 distinct address:", int((multi.addrs > 1).sum()), " with >1 distinct id:", int((multi.ids > 1).sum()))
print("  example group:\n", raw[nfp == multi.addrs.idxmax()][["record_id", "id", "address", "city", "zip", "list_price", "source"]].to_string(index=False))
# price disagreements within a duplicate group
pr = n.assign(fp=nfp).groupby("fp").list_price.agg(lambda s: s.dropna().nunique())
print("  dup groups whose list_price disagrees:", int((pr > 1).sum()))
