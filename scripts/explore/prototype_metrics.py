"""Throwaway prototype of Track 1 formulas, to sanity-check rankings. Not app code.
Usage: python3 prototype_metrics.py <data_dir> [id ...]   (ids -> print full breakdown)"""
import sys
import pandas as pd

A = dict(  # every default is an editable assumption; see docs/exploration.md section 5
    buy_closing_pct=0.02, sell_cost_pct=0.08, hold_months=6, utilities_mo=150,
    insurance_pct=0.006, tax_pct={"TX": 0.018, "GA": 0.009, "TN": 0.007, "IN": 0.008, "MO": 0.010},
    vacancy_pct=0.08, mgmt_pct=0.08, maint_capex_pct=0.10,
    down_pct=0.25, rate=0.07, years=30, mao_pct=0.70,
)

def metrics(r):
    p, arv, rep, rent = r.list_price, r.arv_estimate, r.repair_estimate, r.rent_estimate_monthly
    tax = A["tax_pct"][r.state]
    buy_close = A["buy_closing_pct"] * p
    carry = A["hold_months"] * ((tax + A["insurance_pct"]) * p / 12 + A["utilities_mo"])
    sell = A["sell_cost_pct"] * arv
    flip_cash = p + rep + buy_close + carry              # all-cash flip
    profit = arv - sell - flip_cash
    mao = A["mao_pct"] * arv - rep
    # stress: repairs +20%, ARV -10%
    s_profit = 0.9 * arv * (1 - A["sell_cost_pct"]) - (p + 1.2 * rep + buy_close + carry)

    gross = 12 * rent
    egi = gross * (1 - A["vacancy_pct"])
    opex = gross * (A["mgmt_pct"] + A["maint_capex_pct"]) + (tax + A["insurance_pct"]) * p
    noi = egi - opex
    loan = p * (1 - A["down_pct"])
    i = A["rate"] / 12; n = A["years"] * 12
    debt = 12 * loan * i / (1 - (1 + i) ** -n)
    cash_in = p * A["down_pct"] + buy_close + rep
    cf = noi - debt
    return pd.Series(dict(
        buy_close=buy_close, carry=carry, sell=sell, profit=profit, flip_roi=profit / flip_cash,
        mao=mao, mao_gap=mao - p, stress_profit=s_profit,
        gross_yield=gross / p, noi=noi, cap_rate=noi / (p + rep), debt=debt, cash_in=cash_in,
        cash_flow=cf, coc=cf / cash_in, dscr=noi / debt, one_pct=rent / p,
    ))

d = sys.argv[1]
df = pd.read_csv(f"{d}/properties.csv", dtype={"zip": str})
m = pd.concat([df[["id", "state", "status", "list_price", "arv_estimate", "repair_estimate", "rent_estimate_monthly"]], df.apply(metrics, axis=1)], axis=1)
pd.set_option("display.width", 250)
if len(sys.argv) > 2:
    for pid in sys.argv[2:]:
        print(m[m.id == pid].T.to_string(), "\n")
    sys.exit()
fmt = {c: "{:.1%}".format for c in ["flip_roi", "gross_yield", "cap_rate", "coc", "one_pct"]}
cols = ["id", "state", "status", "profit", "flip_roi", "mao_gap", "stress_profit", "cap_rate", "cash_flow", "coc", "dscr"]
print("== FLIP ranking (by net profit)\n", m.sort_values("profit", ascending=False)[cols].to_string(index=False, formatters=fmt, float_format="{:,.0f}".format))
print("\n== RENT ranking (by cash-on-cash)\n", m.sort_values("coc", ascending=False)[cols].head(10).to_string(index=False, formatters=fmt, float_format="{:,.2f}".format))
print("\n== counts: profit>0", int((m.profit > 0).sum()), " profit>=25k", int((m.profit >= 25000).sum()), " passes 70% rule", int((m.mao_gap >= 0).sum()),
      " stress profit>0", int((m.stress_profit > 0).sum()), " cash_flow>0", int((m.cash_flow > 0).sum()), " coc>=8%", int((m.coc >= 0.08).sum()), " dscr>=1.2", int((m.dscr >= 1.2).sum()))
top_flip = set(m.sort_values("profit", ascending=False).id[:5]); top_rent = set(m.sort_values("coc", ascending=False).id[:5])
print("== top-5 overlap flip vs rent:", sorted(top_flip & top_rent), " rank corr(profit, coc):", round(m.profit.rank().corr(m.coc.rank()), 2))
print("== rank by flip_roi vs by profit top-5:", list(m.sort_values("flip_roi", ascending=False).id[:5]), list(m.sort_values("profit", ascending=False).id[:5]))
