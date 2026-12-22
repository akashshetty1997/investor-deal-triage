# Design: Investor Marketplace (Track 1)

Date: 2026-12-21. Status: approved direction, written for planning.
Background, data profile, and formula derivations: [docs/exploration.md](../../exploration.md). This document **supersedes** exploration.md wherever they differ. Differences: cap rate denominator (§5), no extra seed rows (§4), shortlist per visitor (§8).

## 1. Intent

Maya is a real estate investor who flips some houses and rents others. About 40 listings a week, 10 minutes to pick 3 worth a closer look. Success: she opens the app on her phone, picks Flip or Rental, and within 30 seconds knows her top 3 and why. Every number traces to a visible assumption. Listings with suspicious data cannot reach the top 3 unnoticed.

This is a hiring challenge submission (New Western, intern role). Graders check the math, the stated assumptions, persistence across redeploys, mobile layout, and tests of the core logic.

## 2. Goals, non-goals, anti-goals

**Goals**
- Flip | Rental toggle → ranked **top 3** with a one-line plain reason each.
- Deal breakdown page: every cost and return line shows its formula input.
- "Check data" group: each listing says why, in plain words ("4 beds in 872 sq ft").
- Per-visitor shortlist that persists in Postgres, with a compare view that works on a phone.
- Editable assumptions (sensitivity) that re-rank instantly.
- Ranking and return math as pure functions, built test-first.

**Non-goals (cut):** login or accounts, saved searches or alerts, admin editing, AI summaries, maps, comps, charts, notes on shortlist items, a learned or weighted score, per-listing overrides, a rental sort toggle, dark mode.

**Anti-goals (failure even if it works)**
- One opaque blended score.
- A suspicious listing ranked in the top 3 with no warning.
- Numbers that cannot be traced to an input and an assumption.
- A squeezed, unreadable table on a phone.
- Changing the seed data.

## 3. Constraints

- About 5 hours total. Plan of 8–10 tasks. Ranking logic first, test-first. An empty page is deployed early.
- Next.js (App Router, TypeScript), Neon Postgres, Vercel.
- Repo `akashshetty1997/investor-deal-triage` on GitHub. Vercel is connected to it and deploys on push to `main`. **No Vercel CLI.** Env vars come from the Vercel dashboard (Neon integration).
- The local folder `/Users/akash/Desktop/Western` has the same files as the repo but is not a git clone yet.
- Seed data unchanged: copy `~/nw-brief/data/*` into the repo's `data/` byte for byte. Same for `~/nw-brief/templates/*` into `templates/`.

## 4. Approaches

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Server loads rows from Neon. The browser runs the same pure ranking functions. Assumptions live in the URL. Shortlist changes go through Server Actions | Slider changes are instant. One tested module used everywhere | **Chosen** |
| B | All math on the server, re-render on each assumption change | Every slider move is a network round trip, so it is laggy on a phone in a parking lot | Rejected |
| C | Precompute scores into the database | Stale the moment an assumption changes. Extra write path | Rejected |

The missing-data path (missing ARV or rent) is covered by unit tests only, because the seed data stays unchanged. exploration.md decision #7 (add synthetic rows) is dropped.

## 5. Return math (decided)

All money values are in dollars. Inputs per listing: `price`, `arv`, `repairs`, `rent` (monthly), `state`. The repair and ARV adjustments (§7) are applied to the inputs before anything below.

**Flip, all cash**
```
buy_closing   = buy_closing_pct × price
carry         = hold_months × ((tax_rate[state] + insurance_pct) × price / 12 + utilities_mo)
sell_costs    = sell_cost_pct × arv
cash_in       = price + repairs + buy_closing + carry
net_profit    = arv − sell_costs − cash_in
roi           = net_profit / cash_in
mao           = 0.70 × arv − repairs ;  mao_gap = mao − price   (70% rule: shown, never gates)
stress_profit = 0.9·arv·(1 − sell_cost_pct) − (price + 1.2·repairs + buy_closing + carry)
```

**Rental, financed**
```
gross        = 12 × rent
noi          = gross·(1 − vacancy) − gross·(mgmt + maint_capex) − (tax_rate[state] + insurance_pct)·price
cap_rate     = noi / price                                   ← decided: NOI / price
loan         = price × (1 − down_pct)
debt_service = 12 × loan × i / (1 − (1+i)^−n), i = rate/12, n = 360;  rate = 0 → loan / n × 12
cash_in      = down_pct × price + buy_closing + repairs
cash_flow    = noi − debt_service
coc          = cash_flow / cash_in
dscr         = debt_service > 0 ? noi / debt_service : null
```

**Default assumptions.** The six marked ✎ can be edited in the UI. All are shown on the breakdown page.

| Key | Default | Editable |
|---|---|---|
| buy_closing_pct | 2% | |
| sell_cost_pct | 8% | ✎ |
| hold_months | 6 | ✎ |
| tax_rate | TX 1.8%, GA 0.9%, MO 1.0%, IN 0.8%, TN 0.7%. **Unknown state → 1.2% and a note** | |
| insurance_pct | 0.6% of price per year | |
| utilities_mo | $150 | |
| vacancy / mgmt / maint_capex | 8% / 8% / 10% of gross rent | |
| down_pct | 25% | ✎ |
| rate | 7.0%, 30-year fixed | ✎ |
| repair_adj | +0% (range −20% to +50%) | ✎ |
| arv_adj | 0% (range −20% to +10%) | ✎ |
| HOA | $0, disclosed as not in the data | |
| Duplex rent | Total for both units, disclosed | |

Tax and insurance rates are rough estimates. The UI labels them as estimates. ARV, repairs and rent are shown with an "est." tag.

**Golden values (defaults, unadjusted).** These come from exploration §5.6 and were checked by hand.
- P021: profit 108,252; roi 0.4855; mao_gap +36,000; stress 69,732; noi 29,563.20; cap_rate 0.1564; debt_service 11,316.80; cash_flow 18,246.40; coc 0.2338; dscr 2.61.
- P007: profit 90,036; mao_gap −1,300.
- P010: profit −53,092; noi 11,083.20; cash_flow −4,245.37.

## 6. Ranking and groups (decided)

Each listing goes into **exactly one** group for the active strategy. Groups are checked in this order:

1. **Can't score.** Price missing or ≤ 0 → excluded from the app entirely (invalid). A required estimate is missing or impossible (flip: arv or repairs; rental: rent or repairs) → shown under Check data with the reason "Missing after-repair value", or for impossible values "Repair estimate is negative" / "After-repair value is zero or negative" / "Rent estimate is zero or negative". Zero repairs is allowed (turnkey). Added after the Task 3 code review.
2. **Pending** (`status = Pending`): its own greyed group at the bottom, labeled "Under contract — can't buy". Its flags and numbers are still shown.
3. **Check data:** any data flag that applies to the active strategy (below). Each shows its plain-words reason(s).
4. **Loses money:** flip `stress_profit < 0`; rental `cash_flow < 0`. The reason says which, for example "Loses $23k if repairs run 20% over and ARV is 10% lower".
5. **Passing:** everything else. **Top 3** = the first 3 passing listings. The rest go under "Other deals that pass".

Data flags come in two kinds. **Property flags** (about the house itself) apply to both strategies. **ARV flags** apply to Flip only, because rental math does not use ARV:
- Property flag: `sqft / beds < 300` → "{beds} beds in {sqft} sq ft"
- ARV flag (Flip only): ARV $/sqft more than 2.5 standard deviations from the mean of the loaded listings → "After-repair value of ${x}/sq ft is far above similar listings (typical ${median})". The text says "below" for a low outlier. Use sample std, the same as the exploration script. The mean and std are computed only over valid listings that have both ARV and sqft (builder's call: invalid rows must not skew the baseline).
- On the seed data, Flip flags P007, P019, P028, P029. Rental flags P007, P028, P029 (P019's only flag is about ARV, so under Rental it falls to Loses money: cash flow −$3,310/yr). P028 is Pending, so it shows in Pending with its flag reason in both strategies.

**Sort within each group:** flip by `net_profit` desc (toggle to `roi`); rental by `coc` desc. Ties break by id ascending. Null metrics sort last.

**Reason line for top-3 and passing cards.** Built from a deterministic template, no AI:
- Flip: "$108k profit, still $70k if repairs run 20% over and ARV is 10% lower" (plus "passes 70% rule by $36k" or "misses 70% rule by $1k" as a badge).
- Rental: "$1,521/mo cash flow, 23% cash-on-cash, covers the mortgage 2.6×".

Expected on the seed data: flip top 3 = P021, P023, P011; rental top 3 = P021, P004, P024.

## 7. Screens

All screens are mobile-first, tested at 375px wide. Tap targets are at least 44px. Pass/fail is shown with an icon **and** text, never color alone. Numbers use tabular figures.

**`/` Ranked list.** URL state: `?s=flip|rent&sort=profit|roi&rate=7&down=25&rep=0&arv=0&sell=8&hold=6`. A missing or invalid param falls back to the default.
```
[ Flip | Rental ]                 ☆ Shortlist (2)
Assumptions ▸  7% rate · repairs +0% · ARV 0%     (opens a sheet with sliders)
Sort: Profit | ROI   (flip only)
#1 754 Mesquite Dr, Dallas TX
   $108k profit · 49% ROI
   ✓ 70% rule +$36k   ✓ Stress test
   Why: highest profit that survives +20% repairs / −10% ARV
   [Details]  [☆]
#2 …   #3 …
Other deals that pass (n) ▸
⚠ Check data (n) ▸   each row: address · reason in plain words
Loses money (n) ▸
Pending — can't buy (n) ▸   greyed
```

**`/p/[id]` Deal breakdown.** Keeps the query string, so assumptions carry over.
- Verdict line for the active strategy and its group.
- Flip and rental sections side by side on desktop, stacked on mobile. Each line reads like "Selling costs · 8% of $360,000 ARV · $28,800".
- Stress test result. Data flags in plain words. "est." tags on estimates. Shortlist toggle.

**`/shortlist` Compare.** One layout for all screen widths: a transposed table (metrics as rows, one column per shortlisted listing) inside a container that scrolls sideways. The metric label column is sticky, and each listing column is at least 9rem wide. Rows: address, price, ARV, repairs, rent, net profit, ROI, 70% rule gap, stress profit, cap rate, cash flow/mo, cash-on-cash, DSCR, flags, group. Each column has remove and details actions. Empty state links back to `/`. Uses the current URL assumptions.

## 8. Persistence and identity (decided)

- Anonymous visitor ID in a cookie `nw_vid`: a random UUID, `httpOnly`, `SameSite=Lax`, `Secure` in production, `Max-Age` 1 year, path `/`. **No login.**
- It is created in the shortlist Server Action on the first add. Server components can only read cookies. No cookie means an empty shortlist.
- Each visitor sees only their own shortlist. Server Actions validate that the cookie is a UUID and that the property id exists.

```sql
create table properties (
  id text primary key, address text not null, city text not null, state char(2) not null, zip text,
  property_type text not null, beds int, baths numeric(3,1), sqft int, year_built int, lot_sqft int,
  list_price int, arv_estimate int, repair_estimate int, rent_estimate_monthly int,  -- nullable on purpose
  days_listed int, status text not null, source text
);
create table shortlist (
  visitor_id uuid not null,
  property_id text not null references properties(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (visitor_id, property_id)
);
```

- `db/schema.sql` plus `db/seed.mjs`, which reads `data/properties.json` and inserts with `on conflict (id) do nothing`, so reruns are safe. Run once against Neon from the laptop with `DATABASE_URL` copied from the Vercel dashboard into `.env.local`.
- DB access: `@neondatabase/serverless` `neon()` tagged template. No ORM. Pages that read the DB or cookies are dynamic (`export const dynamic = "force-dynamic"`).

## 9. Code layout

```
lib/assumptions.ts   defaults, URL parse/serialize (clamped, fallbacks)
lib/metrics.ts       flip(), rental(), pure
lib/rank.ts          flags(), group(), rank(), reason(), pure
lib/*.test.ts        Vitest
lib/db.ts            neon client, getProperties(), getShortlist(vid)
app/actions.ts       addToShortlist / removeFromShortlist (Server Actions)
app/page.tsx, app/p/[id]/page.tsx, app/shortlist/page.tsx
components/…         client components (list, assumptions sheet, cards, compare table)
db/schema.sql, db/seed.mjs, data/ (unchanged seed), templates/
```

## 10. Tests (core logic, Vitest)

1. P021, P007, P010 golden values (§5), to ±0.01.
2. Rate 0 → debt service = loan / 360 × 12, no NaN. 100% down → debt 0, dscr null, no crash.
3. Missing ARV → flip metrics null and listing in Check data with "Missing after-repair value". Rental still computed. Same for missing rent.
4. Price ≤ 0 or null → excluded as invalid.
5. Flags: P029 gets both reasons under Flip and only the sqft/bed reason under Rental. P019 is flagged under Flip only. P007 gets the sqft/bed reason. Unflagged rows get none.
6. Group precedence: Pending beats Check data (P028). Check data beats Loses money. Ties sort by id. Null metrics sort last.
7. Seed top 3: flip P021, P023, P011; flip by ROI starts with P023; rental P021, P004, P024.
8. Assumptions: sell_cost 8% → 6% raises profit by exactly 0.02 × ARV. repair_adj +20% matches a hand value. URL parse clamps out-of-range values and falls back on junk.
9. Reason templates render the expected text for P021 (flip and rental).

## 11. Deploy

1. Make the local folder a clone of the repo. Add `data/`, `templates/`, and a Next.js app. Push to `main`, and Vercel deploys an empty page (this happens early).
2. In the Vercel dashboard (user step, about 3 minutes): Storage → add Neon → connect it to the project. This sets `DATABASE_URL`. Copy it into `.env.local` (gitignored).
3. Run `psql "$DATABASE_URL" -f db/schema.sql && node db/seed.mjs` once.
4. Smoke test on each deploy: shortlist an item → refresh → push a trivial commit → still there. A second browser (or private window) sees an empty shortlist. Check on a real phone.
5. Cost: Vercel Hobby plus Neon free tier, $0/month.

## 12. Left to the builder

- Visual design within §7's constraints (palette, type, spacing, card style). Aim for clean and data-dense with one accent color. shadcn/ui for Tabs, Slider, Sheet, Collapsible.
- Exact reason-line wording, as long as it is deterministic and tested.
- Number formatting (for example $108k vs $108,252): short on cards, full on the breakdown.
- Loading and error states (DB down → a plain error message, never fake data).

## 13. Submission items outside the app (planned as the last task)

README (from template), DECISION_LOG, AI_LOG, video. **The repo is currently private.** It must be made public or shared with the graders before submitting.
