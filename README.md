# Deal Finder

Helps a real estate investor turn 40 weekly listings into the 3 worth a closer look, for a flip or a rental, with every number explained.

**Live URL:** https://investor-deal-triage.vercel.app
**Track:** 1. Investor Marketplace
**Video walkthrough:** https://www.youtube.com/watch?v=IYxqxC0d1_g

## The problem

Maya flips some houses and rents others. About 40 listings land in her inbox each week, and she has 10 minutes between meetings to pick 3. Her spreadsheet buries the numbers, and a single score would hide them too. She needs a ranked shortlist she can trust: each pick says why it ranks where it does, and listings with suspicious data can't quietly rise to the top.

## What I built

1. **Pick a strategy.** Flip or Rental. Each has its own ranking, because a good flip and a good rental are good for different reasons.
2. **Read the top 3.** A one-line summary sits above them: *30 listings this week · 8 pass · 3 need a data check · 5 pending*. Tap a number to jump to that group. Each card shows the headline number, pass/fail checks (70% rule, stress test, cash flow, DSCR) and one sentence on why it ranks where it does: *"Most profit of 8 flips that pass, $27k ahead of #2; still $70k if repairs run 20% over and ARV is 10% lower."*
3. **See what was held back.** Below the top 3: other passing deals (rentals that barely cover the mortgage carry a **Thin margin** badge), flips that profit as listed but fail the stress test, **Check data** (each with its reason, like *"4 beds in 872 sq ft"*), deals that lose money, and Pending listings, greyed out.
4. **Open a deal.** Every cost and return line shows its formula with the real numbers, for both strategies.
5. **Adjust the assumptions.** Six sliders (rate, down payment, repairs ±, ARV ±, selling costs, hold time). On a laptop they sit in a panel beside the list, and the list re-ranks while you drag. On a phone they open in a short sheet with the live top 3 pinned above the sliders. The settings live in the URL.
6. **Shortlist and compare.** Tap the star. A toast confirms it, and removing a listing offers Undo. The shortlist is saved in Postgres per visitor (anonymous cookie, no login). The compare page puts metrics in rows with one column per deal, and the columns scroll sideways on a phone.

## Formulas and assumptions

All money is in dollars. ARV, repairs and rent are **estimates from the listing**, and the app labels them as such.

**Flip (renovate and resell), bought all cash**
```
buy_closing   = 2% × price
holding       = hold_months × ((tax_rate[state] + 0.6% insurance) × price / 12 + $150 utilities)
selling_costs = selling_cost_pct × ARV
cash_in       = price + repairs + buy_closing + holding
net_profit    = ARV − selling_costs − cash_in
ROI           = net_profit / cash_in
70% rule      = 0.70 × ARV − repairs, compared with price (shown, never used to rank)
stress_profit = profit with repairs +20% and ARV −10%
```

**Rental (buy and hold), financed, year 1, pre-tax**
```
gross         = 12 × monthly rent
NOI           = gross × (1 − 8% vacancy) − gross × (8% management + 10% maintenance/capex) − (tax_rate + 0.6%) × price
cap_rate      = NOI / price
debt_service  = standard 30-year amortization on (1 − down%) × price   (0% rate → loan / 360 per month)
cash_in       = down% × price + 2% closing + repairs
cash_flow     = NOI − debt_service
cash_on_cash  = cash_flow / cash_in
DSCR          = NOI / debt_service   (no mortgage → shown as "—")
```

| Assumption | Default | Editable |
|---|---|---|
| Mortgage rate | 7.0%, 30-year fixed | yes |
| Down payment | 25% | yes |
| Repair estimates | as listed (−20% to +50%) | yes |
| After-repair values | as listed (−20% to +10%) | yes |
| Selling costs | 8% of ARV | yes |
| Flip hold time | 6 months | yes |
| Buy closing costs | 2% of price | |
| Property tax | TX 1.8%, GA 0.9%, MO 1.0%, IN 0.8%, TN 0.7%, other states 1.2% (rough estimates) | |
| Insurance | 0.6% of price per year (rough estimate) | |
| Vacancy / management / maintenance + capex | 8% / 8% / 10% of gross rent | |
| HOA dues | $0, not in the data | |
| Duplex rent | the listed rent is the total for both units | |

## How the ranking works

Gate, then sort, then explain. There is no weighted score: with 30 listings and no outcome data, any weights would be made up.

Each listing lands in exactly one group, checked in this order:
1. **Can't score:** a required estimate is missing or impossible (negative repairs, zero ARV or rent). Shown under Check data. A listing with no valid price is excluded.
2. **Pending:** under contract, can't buy. Greyed out, with any data flags still shown.
3. **Check data:** the data looks wrong.
   - Flags about the house apply to both strategies (fewer than 300 sq ft per bedroom).
   - Flags about ARV apply to Flip only, because rental math doesn't use ARV (ARV per sq ft more than 2.5 standard deviations from the mean of all valid listings).
4. **Fails the stress test** (Flip only): profitable as listed, but stress profit < 0.
5. **Loses money:** flip net profit < 0, or rental cash flow < 0.
6. **Passing:** the first 3 are the top picks. A passing rental with DSCR below 1.2 gets a "Thin margin" badge.

Within a group, flips sort by net profit (or ROI, with the toggle) and rentals by cash-on-cash return. Ties go by listing id.

On the seed data, ranking by raw profit would put **P007 (5 beds in 1,299 sq ft)** and **P029 (4 beds in 872 sq ft, ARV of $409/sq ft vs a typical $124)** at #2 and #3. Both go to Check data instead. The flip top 3 is P021, P023, P011. The rental top 3 is P021, P004, P024.

## Key decisions

Full reasoning: [DECISION_LOG.md](DECISION_LOG.md). The top three:
1. **Two strategies, no blended score.** Ranking all 30 listings by flip profit and by rental cash-on-cash gives clearly different orders (rank correlation 0.63), so one blended number would hide which strategy a deal is good for.
2. **Data-trust flags gate the ranking.** A suspicious listing can't take a top spot unnoticed, and each flag states its reason in plain words.
3. **Ranking runs in the browser on tested pure functions.** Slider changes re-rank instantly with no server round trip. The database holds listings and shortlists, not computed scores, so nothing goes stale.

## Architecture

- **Next.js 16** (App Router, Cache Components) on **Vercel**, deployed on every push to `main`
- **Neon Postgres** through the Vercel integration, queried with `@neondatabase/serverless` (no ORM)
- **Tailwind + shadcn/ui** (Radix) for accessible tabs, sheet, slider and collapsible
- **Vitest** for the core logic

```
lib/metrics.ts      flip() and rental() return math              (pure, tested)
lib/rank.ts         flags, groups, sort, reason text             (pure, tested)
lib/breakdown.ts    formula-with-numbers lines for the deal page (pure, tested)
lib/compare.ts      compare rows and best values                 (pure, tested)
lib/assumptions.ts  defaults, ranges, URL parsing                (pure, tested)
lib/db.ts           Postgres queries
app/actions.ts      shortlist Server Action (anonymous visitor cookie)
db/schema.sql       properties + shortlist tables; db/seed.mjs loads data/properties.json unchanged
```

**Cost:** $0/month (Vercel Hobby + Neon free tier).

## Running locally

```bash
git clone https://github.com/akashshetty1997/investor-deal-triage.git
cd investor-deal-triage
npm install
cp .env.example .env.local                  # set DATABASE_URL (a Postgres connection string, e.g. from Neon)
export DATABASE_URL='postgresql://...'      # the same string, in single quotes (Neon URLs contain &)
psql "$DATABASE_URL" -f db/schema.sql
node --env-file=.env.local db/seed.mjs     # safe to rerun: "seeded 30, total 30", then "seeded 0, total 30"
npm run dev                                 # http://localhost:3000
```

## Tests

```bash
npm test
```

66 tests across the core logic:
- **Return math:** golden values for P021, P007 and P010, hand-checked in [docs/exploration.md](docs/exploration.md) §5.6. Also covers every slider's effect, a 0% rate, 100% down, and missing or impossible estimates.
- **Ranking:** the full group membership for both strategies on the seed data, group precedence, ties, nulls sorting last, flag texts, and reason texts.
- **Other:** URL parsing with junk and out-of-range values, compare-row best values, breakdown line text, and visitor-cookie validation.

## AI usage

See [AI_LOG.md](AI_LOG.md). The data profiling and formula checks are in [docs/exploration.md](docs/exploration.md). The design and the plan are in [docs/superpowers/](docs/superpowers/).

## Known limitations

- **The seed rents are generous** (median rent is 1.17% of price per month), so most rentals look cash-flow positive. The math is right, but the inputs are synthetic.
- **The tax and insurance rates are rough estimates**, not looked up per county. HOA dues are not modeled.
- **The flip assumes an all-cash purchase**, with no hard-money financing. The rental math covers year 1, pre-tax, and ignores rent lost during renovation.
- **The shortlist is tied to an anonymous cookie.** Clearing cookies or switching devices loses it, and there are no accounts.
- **An unknown listing URL shows a "not found" page but returns HTTP 200.** This happens because the page streams.
- **Two minor known gaps.** A listing with missing square footage skips the size and ARV checks. Status and state comparisons are case-sensitive. Neither occurs in the seed data.
