# Exploration: New Western build challenge

Date: 2026-12-21. Scope: understand the problem and the data. No app code.

Note: `./data` and `./templates` do not exist in this folder. The files are in `~/nw-brief/data` and `~/nw-brief/templates`. All scripts below take the data directory as an argument.

Scripts (rerunnable): `scripts/explore/profile_clean.py`, `profile_messy.py`, `profile_extra.py`, `prototype_metrics.py`.

---

## 1. The three tracks

| | Track 1: Investor Marketplace | Track 2: Agent Deal Pipeline | Track 3: Messy Property Data |
|---|---|---|---|
| **User** | Maya, an investor who flips some houses and rents others | Daniel, an agent with about 30 live deals. Priya, his manager | A data or ops manager at a property company |
| **Real problem** | About 40 listings a week and 10 minutes to pick 3. Good deals get buried in a spreadsheet | Deals slip, follow-ups get missed, and Priya has no view without asking | Five sources disagree, so nobody trusts the numbers |
| **Core flow** | See ranked listings → narrow down → open one and understand "good deal or not, and why" in under a minute → shortlist (persists) | See deals by stage → move a stage, add a note, set the next step and date (persists) → "needs attention" is visible → Priya sees counts and value by stage and where deals are stuck | Import a file in the UI → report of problems before and after → dedupe by a rule you can explain → human review queue (approve, reject or edit; persists) → export |
| **"Correct logic"** | At least 2 return measures, computed correctly, with visible assumptions. Flip and rental are judged on different measures. The ranking explains itself. Tested | Stage transitions (forward, backward, terminal) and staleness rules (which can depend on the stage) are defined and tested | Validation (invalid vs suspicious), dedupe, and source-precedence rules are defined, tested, and work on data you have not seen |

Floor for every track: deployed URL, one end-to-end flow, real persistence (survives a redeploy), mobile layout, tests of the core logic, README, AI log, decision log, a 3–5 minute video.

Scoring: concept 25, AI creativity and verification 25, shipping 20, product judgment 15, code 15.

---

## 2. Data profile

### 2.1 Files

| File | Format | Rows | Columns | Notes |
|---|---|---|---|---|
| `properties.csv` | CSV, comma, header | 30 | 18 | Clean set |
| `properties.json` | JSON array of objects | 30 | 18 | Same data as the CSV. **0 cell mismatches** (checked) |
| `messy-properties.csv` | CSV, comma, header, quoted fields | 187 | 20 | Adds `record_id` and `listed_date`. The Track 3 brief says "about 200". The data README says 187, which is correct |

### 2.2 Clean set: `python3 -I scripts/explore/profile_clean.py ~/nw-brief/data`

```
== shape  csv (30, 18)  json (30, 18)
== columns match: True
== csv vs json cell mismatches: 0 []
== json python types: beds int, baths float, sqft int, list_price float, arv_estimate int,
   repair_estimate float, rent_estimate_monthly float, zip str, ...  (each column has one type)
== null counts: none
== duplicate ids: 0  duplicate addresses: 0  duplicate attribute fingerprints: 0
                             min       25%       50%       75%       max
beds                        2.0       2.2       3.0       4.0       5.0
baths                       1.0       1.5       2.0       2.5       3.0
sqft                      872.0    1734.8    2225.5    2829.0    3165.0
year_built               1955.0    1968.0    1978.0    1994.8    2014.0
list_price             94000.0  144750.0  185500.0  255750.0  428000.0
arv_estimate          141000.0  208500.0  274000.0  370500.0  520000.0
repair_estimate        11000.0   21000.0   30000.0   40500.0   70000.0
rent_estimate_monthly   1030.0    1652.5    2405.0    3385.0    3900.0
days_listed                1.0      12.2      28.0      63.8      87.0
== whole-dollar check (non-integers): all 0   (the floats are just ".0")
  city: Atlanta 7, Fort Worth 6, Houston 5, Kansas City 5, Dallas 3, Memphis 2, Indianapolis 2
  state: TX 14, GA 7, MO 5, TN 2, IN 2
  property_type: Single Family 18, Townhouse 7, Duplex 5
  status: Active 17, New 8, Pending 5
  source: County Records 10, Partner Feed 9, Agent Listing 6, Legacy System 5
== zip lengths: {5: 30}; prefixes match the state (GA 303, IN 462, MO 641, TN 381, TX 752/761/770)
== baths > beds: P001 (2/3), P018 (2/2.5), P025 (2/2.5)
== sqft/bed < 300: P007 (5 bd, 1299 sqft), P028 (5 bd, 1453), P029 (4 bd, 872 -> 218 sqft/bed)
== ARV <= price + repair (no flip spread): P010, P014
== derived ratios       min    50%    max
   price_psf          48.89  84.40 323.75
   arv_psf            60.31 123.71 409.40
   rent_to_price_pct   0.76   1.17   2.03
   arv_over_price      1.07   1.43   1.91
== repair_estimate vs list_price corr: 0.91; repair/price pct: 9.7 / 16.0 / 23.5 (min/median/max)
== rent_to_price >= 1% ('1% rule'): 24 of 30
== days_listed by status: Active 1–78, New 2–87, Pending 5–86
```

`python3 -I scripts/explore/profile_extra.py ~/nw-brief/data` (clean-set part):

```
  id  sqft  beds  arv_estimate  arv_psf
P029   872     4        357000    409.0      <- z-score 2.9, median arv_psf is 124
P019  1322     3        520000    393.0
P007  1299     5        461000    355.0
corr(rent, sqft) = 0.14   corr(rent, beds) = -0.01   corr(rent, list_price) = 0.80
corr(arv, sqft)  = 0.07   corr(arv, list_price) = 0.93   corr(list_price, sqft) = 0.10
city median rent/price %: Atlanta 1.35, Dallas 1.79, Fort Worth 1.02, Houston 1.09, ...
```

**Clean-set findings**
- Complete: no nulls, no duplicates, consistent formats. Numeric columns: int or float, all whole dollars.
- **Size is unrelated to value (verified).** Price, ARV and rent have almost no correlation with sqft or beds (r = 0.07 to 0.14). ARV and rent are roughly list price times a random factor. As a result, $/sqft comps and "beds drive rent" logic produce noise on this data. Do not build features on them.
- **Implausible rows (verified):** P029 has 4 beds in 872 sqft, and its ARV of $409/sqft is 2.9 standard deviations above the mean. P007 (5 bd / 1299 sqft) and P028 (5 bd / 1453 sqft) are tight. These are not impossible, but they should be flagged.
- **Rents are generous (verified numbers; judgment that they are unrealistic is my domain guess).** The median rent is 1.17% of price per month, and 24/30 rows pass the "1% rule". In most real US metrics, 0.6–0.9% is typical. So most deals look cash-flow positive even at a 7% mortgage rate.
- **Status vs days_listed is inconsistent (verified).** A "New" listing has been on the market for 87 days.
- Baths > beds on 3 rows. This is unusual but possible, so it is not an error.
- Repair estimates scale with price (r = 0.91), not with age or size. Real repairs depend on condition. Treat repair as an opaque estimate.

### 2.3 Messy set: `python3 -I scripts/explore/profile_messy.py ~/nw-brief/data`

```
== shape (187, 20)
== blank/missing per column   zip 12 (6.4%)  beds 20 (10.7%)  baths 21 (11.2%)  sqft 6 (3.2%)
== non-plain-numeric values
  sqft: 5 -> ['2,630 sqft', '2,282 sqft', '3,113 sqft', '1,575 sqft']
  list_price: 12 -> ['$144,000.0', '$240,000.0', '$134,000.0', ...]
== numeric summary after stripping $ , 'sqft'
  sqft        count 181  min 120   max 45000
  list_price  count 187  min 12    max 9999999
  (beds, baths, year_built, lot, arv, repair, rent, days: same ranges as the clean set)
== price outliers: 9999999 x5 (R0017,R0027,R0089,R0103,R0154), 1200 x3, 12 x2
== sqft outliers:  120 x6, 45000 x4
== city variants (27 raw spellings -> 7 real cities)
    atlanta: ['ATLANTA', 'Atlanta', 'Atlanta ', 'atlanta']    fortworth: [... 'Fort Worth '] + 'Ft Worth'
    kansascity: [...] + 'Kansas Cty'    (9 values have trailing whitespace)
  address: 19 all-caps; suffixes mixed (Dr/DR/Drive, St/ST/Street, Ln/LN/Lane, Ave/AVE/Avenue)
  source: manual entry 42, LEGACY 39, county_records 38, agent spreadsheet 37, Partner Feed 31
== zip formats: {blank: 12, 4-digit: 15, 5-digit: 155, ZIP+4 '75236-9363': 5}; 5-digit zip/state mismatch: 0
== listed_date formats  YYYY-MM-DD 53, DD-MM-YYYY 47, YYYY/MM/DD 46, M/D/YYYY 41, other 0
  DD-MM-YYYY with both parts <= 12 (ambiguous): 22 of 47;  first part > 12 (proves day-first): 25
  M/D/YYYY with second part > 12 (proves month-first): 19;  first part > 12: 0
  parsed range 2026-01-01 -> 2026-12-27;  dates after today (2026-12-21): 4
  |days_listed - (today - listed_date)| median: 123 days
== duplicates
  duplicate record_id: 0;  exact full-row duplicates: 0
  distinct id: 91;  ids in clean set P001–P030: 97 rows;  ids outside it: 90 rows
  normalised-address duplicates: 67 (120 distinct addresses)
  fingerprint (year_built, lot_sqft, arv, repair, rent, days_listed): 30 groups, sizes up to 13
  rows whose fingerprint matches a clean-set row: 187 of 187
  fingerprint groups with >1 distinct address: 29;  with >1 distinct id: 29
  dup groups whose list_price disagrees: 14
```

`profile_extra.py` (messy part, each row compared with the clean row it came from):

```
  beds: 0 differ   baths: 0 differ   (only blanks)    sqft: 10 differ (all the 120/45000 outliers)
  list_price: 19 differ: 10 outliers + 9 small drifts of ±0.9% to ±7.8%
  city (after case/whitespace/abbreviation fix): 0 differ;  state, property_type, status: 0 differ
  zip: 160 equal, 15 = clean zip with the last digit dropped, 5 = clean ZIP+4, 12 blank, 0 other mismatches
  rows whose house number + street name match the clean row: 97;  different address: 90
  rows per clean property: min 3, median 6, max 13
```

**Messy-set findings**
- **All 187 rows were generated from the 30 clean rows (verified).** Each row matches exactly one clean row on 6 fields. The clean set is the ground truth for Track 3 tests.
- **The dedupe trap (verified, and the most misleading thing in the data).** 90 rows have a different street address and a different id, yet they match a clean row on year_built, lot_sqft, ARV, repair, rent and days_listed. By address there are 120 houses. By attributes there are 30. That six-field match by chance is effectively impossible (my judgment), so these are duplicates with corrupted addresses. A human should still confirm them, and an address-only dedupe misses them.
- Source names differ from the clean set (`LEGACY` vs `Legacy System`, `county_records` vs `County Records`, plus a new source, `manual entry`).
- `listed_date` contradicts `days_listed` (median gap 123 days), and 4 dates are in the future. One of the two fields is fake. Do not use both.
- 22 dates are truly ambiguous (DD-MM vs MM-DD). Format is not consistent per source; I did not check this per source. That is a guess to verify if you pick Track 3.
- ZIP problems are all recoverable from the clean set: truncation, ZIP+4, blanks. There are no wrong-but-valid zips.

---

## 3. Fields each track needs, and data problems

| Track | Fields needed | Missing / messy / misleading |
|---|---|---|
| **1** | `list_price`, `arv_estimate`, `repair_estimate`, `rent_estimate_monthly` (math). `state` (tax rate). `city`, `property_type`, `status` (filters). `beds`, `baths`, `sqft` (display and sanity checks). `days_listed` (context) | **Missing:** property tax, insurance, HOA (7 townhouses probably have HOA dues, so rental cash flow is overstated), comps behind the ARV, condition. **Misleading:** rents are generous (median 1.17%/mo), so most rentals look good. ARV is not tied to size, so $/sqft sanity is the only check available. Raw profit puts **P007 and P029, both implausible, in the top 3** (verified in §5.4). Is duplex rent the total for both units? Not stated. "New" with 87 days on market. Clean set has no missing values, so the "incomplete data" path is never exercised unless we add rows |
| **2** | Property as deal subject, `list_price` (deal value), address | **Missing: everything that matters.** Seller, stage, stage dates, notes, next step, owner agent, activity history. All must be invented. **Misleading:** `status` (New/Active/Pending) is a *listing* status, not a pipeline stage. Mapping it directly would be wrong. `days_listed` could seed deal age |
| **3** | All 20 columns | Covered in §2.3. **Misleading:** `id` is unreliable on purpose. Address dedupe undercounts duplicates by 90 rows. `listed_date` vs `days_listed` conflict. Source names do not match the clean set. Brief says ~200 rows, actual is 187 |

---

## 4. Track choice: stay with Track 1 (I challenged it)

**Case for Track 3 instead:** it is the closest fit to your data-pipeline experience. Its seed data is the richest and was clearly built for it (§2.3). The clean set gives free ground truth for tests. And the dedupe trap is a chance to show judgment.

**Why Track 1 still wins:**
1. **Scope vs 4–6 hours.** Track 3's floor has 6 parts (import UI, report, dedupe, review queue, export, tests) plus "we may run it on data you have not seen", which is an open-ended robustness bar. Track 1's floor has 4 parts. You can make Track 1 excellent in the time; Track 3 would probably end up only adequate.
2. **Ranking is your strength.** Amazon Search ranking maps directly onto "how should deals be ranked, and how do you explain it". That is the explicit open question.
3. **Concept grasp (25 pts) is checkable in Track 1.** "We will check the math" means stated, correct, tested formulas score well. That suits careful work.
4. Track 2 is the weakest fit: you invent all the data, and none of your strengths stand out.

**Borrow Track 3's best idea for Track 1:** data-trust flags that affect the ranking. The data contains implausible rows that would otherwise top the list. This sets you apart from a plain calculator.

**Risk to watch:** most entrants will pick Track 1 and build a sortable table with cap rate. You stand apart on explanation, data trust, and sensitivity, not on more metrics.

---

## 5. Core logic for Track 1

### 5.1 Principle: two strategies, never one blended score

Flip and rental deals are good for different reasons. Their rankings in this data agree only loosely: rank correlation of flip profit vs rental cash-on-cash is 0.63, and only one listing (P021) is in both top 5s (verified). Maya picks a strategy toggle (Flip | Rent). Each card shows that strategy's headline number and its pass/fail checks.

### 5.2 Formulas

**Flip (renovate and resell), all cash**
```
buy_closing   = buy_closing_pct × price
carry         = hold_months × ((tax_rate + insurance_pct) × price / 12 + utilities_mo)
sell_costs    = sell_cost_pct × ARV
cash_in       = price + repairs + buy_closing + carry
net_profit    = ARV − sell_costs − cash_in
flip_ROI      = net_profit / cash_in
MAO (70% rule)= 0.70 × ARV − repairs          ; mao_gap = MAO − price  (≥ 0 passes)
stress_profit = 0.9·ARV·(1 − sell_cost_pct) − (price + 1.2·repairs + buy_closing + carry)
```

**Rental (buy and hold), financed**
```
gross_rent    = 12 × rent
NOI           = gross_rent × (1 − vacancy) − gross_rent × (mgmt + maint_capex) − (tax_rate + insurance_pct) × price
cap_rate      = NOI / (price + repairs)        ; "cap rate on all-in cost", see flag F1
loan          = price × (1 − down_pct)
debt_service  = 12 × loan × i / (1 − (1+i)^−n),  i = rate/12, n = years×12   (rate = 0 → loan/n×12)
cash_in       = down_pct × price + buy_closing + repairs
cash_flow     = NOI − debt_service
cash_on_cash  = cash_flow / cash_in
DSCR          = NOI / debt_service
```

### 5.3 Assumptions (defaults, all editable in the UI)

| # | Assumption | Default | Reason |
|---|---|---|---|
| A1 | Buy closing costs | 2% of price | Common buyer-side range is 2–5%. Investors often negotiate the low end |
| A2 | Selling costs | 8% of ARV | Agent commission (~5–6%) plus seller closing and concessions (~2%). Commission norms changed after the 2024 NAR settlement, so this range is the least certain |
| A3 | Flip hold time | 6 months | About 3 months of renovation plus about 3 months to sell. Typical, but varies widely |
| A4 | Flip financing | All cash | Keeps ROI comparable and simple. Hard-money loans (10–12% plus points) are common in practice. Shown as a stated limitation |
| A5 | Property tax rate | TX 1.8%, GA 0.9%, MO 1.0%, IN 0.8%, TN 0.7% | **Guess** from rough memory of effective state rates, not looked up. TX is the one that matters (14/30 rows) |
| A6 | Insurance | 0.6% of price per year | **Guess.** TX and the Gulf coast are higher |
| A7 | Utilities while vacant | $150/month | Guess. Small effect |
| A8 | Vacancy | 8% | About 1 month per year. Standard underwriting default |
| A9 | Management | 8% of gross rent | Market rate is 8–10% of *collected* rent. Applying it to gross is slightly conservative |
| A10 | Maintenance + capex | 10% of gross rent | Common 5% + 5% reserve split |
| A11 | Rental financing | 25% down, 7.0%, 30-year fixed, repairs paid in cash | Typical investor-loan terms in 2025–26. **Rate is a guess. Make it the most visible input** |
| A12 | ARV, repair and rent are estimates | Used as given, labeled "est." | Data README asks to show they are estimates and let the user change assumptions |
| A13 | HOA | $0 | Not in the data. Overstates townhouse rental returns. Disclose this |
| A14 | Duplex rent | Total for both units | Not stated. Per-unit rent would double duplex returns, so assume the conservative reading |

### 5.4 Ranking

Search-style: gate, then sort, then explain.
1. **Gates that sink a listing** below every listing that passes (it is still visible, with the reason):
   - `stress_profit < 0` (flip) or `cash_flow < 0` (rent)
   - data-trust flag: sqft/bed < 300, or ARV $/sqft more than 2.5 standard deviations from the set mean. Verified, this flags 4 rows: P007, P028 (sqft/bed), P019 (z = 2.7), P029 (both rules, z = 2.9). P019 loses money anyway, so flagging it changes no rank
   - required input missing (metric = null; never imputed)
   - status = Pending (hidden by default; it cannot be bought)
2. **Sort** passing listings by net profit (flip) or cash-on-cash (rent). Maya can switch to ROI or cap rate.
3. **Explain:** each card shows the headline number, a pass/fail row (70% rule ✓/✗ with the $ gap, stress test, data trust), and one line on why it is ranked where it is. The 70% rule is *shown but not a gate*: it already includes costs and a profit margin, so gating on both it and our profit calc would double-count. It also fails P007 by $1,300 on a $287k house, which is too brittle for a hard cut.

**No weighted score.** There are 30 rows and no outcome labels, so any weights would be made up. A sort by one named metric explains itself.

Effect on this data (from `prototype_metrics.py`, gated top 3 confirmed by a follow-up script):
- Raw flip top 3 by profit: **P021, P007, P029.** P007 and P029 are both data-flagged.
- Gated flip top 3: **P021, P023, P011.**
- Rent top 3 (P022 is Pending): **P021, P004, P024.**

### 5.5 Formula flags (where I am unsure or conventions differ)

- **F1 Cap rate denominator.** Convention is NOI / purchase price (or market value). I used price + repairs because the rent estimate assumes a repaired house. Both are defensible. Label it in the UI, or show both.
- **F2 Profit vs ROI as the flip sort.** Profit favors expensive deals (P021, P007). ROI favors cheap ones (P023 is #1 at 52%). I chose profit because Maya's limit is attention per deal, not capital. Unsure. Keep it switchable.
- **F3** The 70% rule and the detailed profit calc measure overlapping things. Never add them into one score (see §5.4).
- **F4** Rental math ignores the renovation months (no rent while repairing) and appreciation, tax benefits, and principal paydown. Cash-on-cash is pre-tax, year 1.
- **F5** Stress values (+20% repairs, −10% ARV) are my choice. The brief's example is +20% repairs. −10% ARV is a guess at typical estimate error.
- **F6** With the generous synthetic rents, 26/30 rows have positive cash flow and 22/30 have DSCR ≥ 1.2 (verified). Rental gates barely filter. That is a data artifact, not proof the formula is right.

### 5.6 Hand check against 3 real rows

Script output: `python3 -I scripts/explore/prototype_metrics.py ~/nw-brief/data P021 P007 P010`. Hand math below. Every script value matched.

**P021**: Dallas TX, price 189,000, ARV 360,000, repairs 27,000, rent 3,840. Tax 1.8%.
- buy_closing = 0.02 × 189,000 = **3,780**
- carry = 6 × ((0.018 + 0.006) × 189,000 / 12 + 150) = 6 × (378 + 150) = **3,168**
- sell = 0.08 × 360,000 = **28,800**
- cash_in = 189,000 + 27,000 + 3,780 + 3,168 = 222,948
- profit = 360,000 − 28,800 − 222,948 = **108,252** ✓; ROI = 108,252 / 222,948 = **48.6%** ✓
- MAO = 0.7 × 360,000 − 27,000 = **225,000**, gap **+36,000** ✓ (passes)
- stress = 0.9 × 360,000 × 0.92 − (189,000 + 32,400 + 3,780 + 3,168) = 298,080 − 228,348 = **69,732** ✓
- NOI = 46,080 × 0.92 − 46,080 × 0.18 − 0.024 × 189,000 = 42,393.6 − 8,294.4 − 4,536 = **29,563.20** ✓
- loan 141,750. i = 0.0058333. (1+i)^360 = 8.1165. payment = 141,750 × 0.0058333 / (1 − 1/8.1165) = **943.07/mo** → **11,316.80/yr** ✓
- cash_in = 47,250 + 3,780 + 27,000 = 78,030. cash flow = **18,246.40**. CoC = **23.4%** ✓. DSCR 2.61 ✓
- **Skeptic note:** rent is 2.03% of price per month. A 23% cash-on-cash return would be extraordinary in a real market. The math is right, but the input is suspicious. The UI should say "rent estimate is unusually high vs price".

**P007**: Fort Worth TX, price 287,000, ARV 461,000, repairs 37,000.
- carry = 6 × (0.024 × 287,000 / 12 + 150) = 6 × (574 + 150) = **4,344** ✓; buy_closing **5,740** ✓; sell **36,880** ✓
- profit = 461,000 − 36,880 − (287,000 + 37,000 + 5,740 + 4,344) = 424,120 − 334,084 = **90,036** ✓
- MAO = 322,700 − 37,000 = **285,700**, gap **−1,300** ✓ (fails the 70% rule by 0.45% of price)
- 5 beds in 1,299 sqft = 260 sqft/bed → data flag. **This shows why the gates matter:** #2 by raw profit, but the input looks wrong.

**P010**: Houston TX, price 256,000, ARV 275,000, repairs 41,000, rent 1,940.
- profit = 275,000 − 22,000 − (256,000 + 41,000 + 5,120 + 3,972) = 253,000 − 306,092 = **−53,092** ✓
- NOI = 23,280 × 0.92 − 23,280 × 0.18 − 0.024 × 256,000 = 21,417.6 − 4,190.4 − 6,144 = **11,083.20** ✓
- debt = 192,000 loan → **15,328.57/yr**; cash flow **−4,245.37** ✓; DSCR 0.72. Bad for both strategies, and correctly last.

**Bugs or doubts the hand check raised:** none in the arithmetic. One issue for the app: the amortization formula divides by zero at rate = 0. It needs a branch and a test (see §7.4).

---

## 6. Open questions and proposed decisions (for the decision log)

| # | Question | Proposed decision |
|---|---|---|
| 1 | How are deals ranked and explained? | Strategy toggle. Gate, then sort by one named metric, then a pass/fail row per card. No weighted score (§5.4) |
| 2 | Flip or rent? Maya does both | Compute both for every listing. The toggle picks the ranking. The detail page shows both |
| 3 | Financing? | Flip all cash. Rent 25% / 7% / 30-year. All editable |
| 4 | Where do edited assumptions live? | URL query string (shareable, survives refresh, no DB). Defaults in code. Single user, so there is no per-user settings table |
| 5 | Pending listings? | Hidden by default, with a toggle to show. You cannot act on them |
| 6 | Wrong or incomplete data? | Missing input → that metric shows "—" and the listing is excluded from that strategy's ranking. Never imputed. Implausible input → "check data" flag, ranked below clean listings, still visible |
| 7 | Do we change the seed data? | Use the 30 rows as given. Add 2 clearly labeled synthetic rows (one missing ARV, one missing rent) so the incomplete-data path shows in the demo. Record this in the decision log |
| 8 | Auth? | None. One shared shortlist for the demo. Known limitation: reviewers share it |
| 9 | What does she compare side by side? | Shortlist page as a compare table: price, profit, ROI, CoC, cap rate, checks. That is what she needs to pick 3 |
| 10 | What builds trust? | Every number expands to its formula and inputs. "est." labels. Sensitivity sliders (repairs ±%, ARV ±%, rate). Data flags |
| 11 | `days_listed`? | Shown, not scored. Over 60 days gets a "room to negotiate" hint. Status vs days inconsistency is noted, not fixed |
| 12 | Profit or ROI for the flip sort? | Profit by default, switchable (F2) |
| 13 | HOA / duplex rent? | HOA = $0, disclosed. Duplex rent = total for both units (A13, A14) |

---

## 7. Build plan (about 5 hours)

### 7.1 Build (the core 20%)
1. **List** (`/`): Flip | Rent toggle, ranked cards (headline number, 3 check badges, one-line reason), filters (city, max price, show Pending), mobile-first card layout.
2. **Detail** (`/p/[id]`): verdict line, cost breakdown where each line names its assumption, both strategies, stress result, data flags, shortlist button.
3. **Shortlist** (`/shortlist`): persisted in Postgres, shown as a compare table.
4. **Assumptions panel**: sliders and inputs written to the URL. Includes sensitivity (repairs +X%, ARV −X%).
5. **`lib/metrics.ts`**: pure functions. All math and ranking live here and are tested.

### 7.2 Skip
Auth, saved searches and alerts, admin editing, AI deal summaries, maps, comps, any learned ranking, per-listing overrides, charts.

### 7.3 Data model (Neon Postgres, raw SQL via `@neondatabase/serverless`, no ORM)
```sql
create table properties (
  id text primary key, address text not null, city text not null, state char(2) not null, zip text,
  property_type text not null, beds int, baths numeric(3,1), sqft int, year_built int, lot_sqft int,
  list_price int not null check (list_price > 0),
  arv_estimate int, repair_estimate int, rent_estimate_monthly int,   -- nullable: estimates may be missing
  days_listed int, status text not null, source text
);
create table shortlist (
  property_id text primary key references properties(id) on delete cascade,
  note text, added_at timestamptz not null default now()
);
```
Metrics are computed at request time (30 rows), not stored, so changing an assumption never leaves stale data. Seed with a script that reads `properties.json` and inserts with `on conflict do nothing`, so it can be rerun safely.

### 7.4 Tests (Vitest, `lib/metrics.test.ts`)
1. P021 golden values: profit 108,252; MAO gap +36,000; stress 69,732; NOI 29,563.20; debt 11,316.80 (±0.01); CoC 0.2338.
2. P007: profit > 0, 70% rule fails by 1,300, data flag sqft/bed set.
3. P010: profit −53,092, cash flow < 0, sinks in both rankings.
4. Rate = 0 → debt = loan / n × 12, no NaN.
5. 100% down → debt 0, DSCR is null or ∞ and handled, no crash.
6. Missing ARV → flip metrics null, excluded from flip ranking, rental still computed. Same for missing rent.
7. Price ≤ 0 → listing rejected as invalid (prevents division by zero).
8. Ranking: a flagged or Pending listing with a higher metric sorts below a clean one. Ties are stable by id.
9. Changing an assumption updates the numbers: sell_cost 8% → 6% raises profit by exactly 0.02 × ARV.
10. Stress: repairs +20% and ARV −10% match the hand-computed P021 value.

### 7.5 Deploy (Vercel + Neon)
1. Hour 0: `create-next-app` (TypeScript, App Router, Tailwind). Push to a public GitHub repo. Import into Vercel. Deploy an empty page first.
2. Add Neon through Vercel Storage (Marketplace). This sets `DATABASE_URL` for all environments. `vercel env pull .env.local`.
3. Run `psql "$DATABASE_URL" -f db/schema.sql`, then `node db/seed.mjs`. Commit both. Document them in the README.
4. Shortlist add/remove as a Server Action. Pages are dynamic (`force-dynamic`) so data is never cached at build time.
5. Smoke test after each deploy: shortlist an item → refresh → redeploy → still there (the floor requires this). Test on a real phone.
6. Cost: Vercel Hobby plus Neon free tier, $0/month. What breaks first at 1,000 users: the shared shortlist (no auth), not the database.

### 7.6 Timeline
| Time | Work |
|---|---|
| 0:00–0:30 | Scaffold, Neon, schema, seed, first deploy reading from the DB |
| 0:30–1:30 | `metrics.ts` test-first from the §7.4 cases |
| 1:30–2:45 | List page, toggle, ranking, filters, mobile |
| 2:45–3:30 | Detail page with traceable breakdown |
| 3:30–4:00 | Shortlist (persisted) and compare table |
| 4:00–4:30 | Assumptions and sensitivity in the URL |
| 4:30–5:30 | README, decision log, AI log, video |
