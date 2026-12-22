# Decision Log

## The user and the problem, in my own words

Maya is a busy part-time real estate investor. She flips some houses, rents others, and gets about 40 listings a week. She has 10 minutes between meetings to find the three worth a closer look, so she needs quick, trustworthy numbers she can understand.

Deal Finder ranks Maya's listings separately for flipping or renting, then shows the three best opportunities with clear explanations and warnings about suspicious data. She can adjust assumptions, inspect the math, and shortlist the deals worth a closer look.

## Five decisions I made

Decisions 4 and 5 were mine from the start. Claude proposed 1 to 3 during design, and I approved them.

1. **Decision:** Rank flips and rentals separately, with no blended score. *(product)*
   **Options:** one weighted 0–100 score; one ranking per strategy; a sortable table with no ranking.
   **Why:** A good flip (big spread over price plus repairs) and a good rental (cash flow after the mortgage) are different things. On the seed data the two orders differ clearly (rank correlation 0.63). There are no outcome labels to fit weights to, so any weights would be made up. A sort by one named metric explains itself: "sorted by net profit".

2. **Decision:** Gate, then sort, then explain. Data-trust flags push a listing out of the ranking. *(product)*
   **Options:** sort by profit only; show warnings but keep the rank; demote flagged listings.
   **Why:** Sorting by raw profit puts P007 (5 beds in 1,299 sq ft) and P029 (4 beds in 872 sq ft, ARV of $409/sq ft vs a typical $124) at #2 and #3. Those are the listings most likely to waste Maya's time. Flags take them out of the top 3 but keep them visible, with the reason in plain words. Flags about ARV apply to flips only, since rental math doesn't use ARV. The 70% rule is shown but never used to rank: it overlaps with the profit calculation, and it fails P007 by $1,300 on a $287k house, which is too brittle for a hard cut.

3. **Decision:** The ranking runs in the browser on pure, tested functions, and the assumptions live in the URL. *(technical)*
   **Options:** compute on the server for every slider move; store computed scores in Postgres; compute in the browser.
   **Why:** Sliders re-rank instantly with no network request. The same tested code runs on the server pages too. Stored scores would go stale as soon as an assumption changed. A URL is shareable and survives a refresh without a settings table.

4. **Decision:** An anonymous visitor cookie for the shortlist, with no login. *(technical)*
   **Options:** one shared shortlist; real accounts; a random UUID in an httpOnly cookie.
   **Why:** Each reviewer sees only their own shortlist, with no login wall. It persists in Postgres across refreshes and redeploys. The Server Action checks the cookie and the property id, and never shows database errors to the visitor.

5. **Decision:** Vercel with Neon Postgres through the Vercel integration, deploying on every push to `main`. *(hosting)*
   **Options:** Vercel + Neon; Railway; Fly.io + Supabase.
   **Why:** One dashboard for the app and the database. The integration injects `DATABASE_URL` into every environment. Pushing to GitHub deploys, so the live URL always matches `main`. Both free tiers cover this scale.

## Assumptions

- **Seed data used unchanged.** Missing and impossible data paths are covered by unit tests instead of made-up rows.
- **Estimates are taken as given.** ARV, repairs and rent come from the listing and are labeled "est.". The sliders let Maya stress them.
- **Financing:** flips are bought all cash; rentals are 25% down at 7% over 30 years. If Maya uses hard money for flips, ROI goes up and profit goes down, so the flip math would need a financing option.
- **Tax and insurance rates are rough state-level estimates.** If they are wrong, holding costs and NOI shift. Texas matters most: 14 of 30 listings, at 1.8%.
- **No HOA.** Townhouse rental returns are probably overstated.
- **The seed rents are generous** (median 1.17% of price per month), so most rentals pass. With real rents, more would land in "Loses money", and the ranking logic would not change.
- **Thin-margin rentals still pass.** The pass rule is positive cash flow after the mortgage. On the seed data, rentals #17–19 clear it by only $19–87/mo, with DSCR 1.03–1.11, below the 1.2× lenders usually want. Failing them would put a lending rule inside a returns ranking, and they already rank last among passing rentals. Instead they carry a "Thin margin" badge, and their reason states the coverage, so Maya sees the risk and still has the option.
- **Cap rate = NOI / price.** This is the market convention. Some investors divide by price plus repairs.

## What I cut

Login and accounts, saved searches and alerts, an admin editor, AI-written deal summaries, maps, comps, charts, and notes on shortlist items. Each one either needs data the seed doesn't have (comps, maps) or adds a surface without helping Maya pick 3 faster. A smaller product whose math can be checked beats a larger one nobody can verify.

## What broke

- **Vercel wasn't connected at first.** The first push produced no deployment. GitHub showed no deployment statuses on any commit, so I linked the Vercel project to the repo. Every push since then deploys.
- **Next.js 16 rejected `export const dynamic = "force-dynamic"`** under Cache Components. Claude Code removed it and moved each database read into an async component behind `<Suspense>`, following the docs bundled with Next.
- **`router.replace` made a server round trip on every slider move.** Claude Code switched to `window.history.replaceState`, which Next.js supports; `useSearchParams` follows it. Checked with DevTools-protocol monitoring: 0 network requests per slider change.
- **The Vercel-generated `.env.local` doesn't parse with `source`**, because its values are unquoted and contain `&`. The setup commands now use `node --env-file`.
- **A code review of the core logic found real bugs:**
  - A negative repair estimate could reach #1 unflagged.
  - The ARV flag said "far above" even for low outliers.
  - Several rules were untested.

  Each fix started with a failing test.

## Changes after testing on a phone and a laptop

- **"Loses money" was hiding profitable flips.** 10 of its 14 flips make money at the listed numbers and lose only in the stress case. They now have their own group, "Profitable, but fails the stress test". "Loses money" keeps the 4 that lose at listed numbers.
- **The "Why" line repeated the headline.** It now explains the rank: the gap to the deal above, plus the safety margin the headline doesn't show (stress-case profit, or mortgage coverage).
- **Negative returns showed as "0%".** A −0.3% cash-on-cash rounded to 0. Percentages that round to zero now get one more decimal.
- **The summary line showed inputs the strategy doesn't use.** Rental shows rate, down payment and repairs. Flip shows repairs, ARV and hold time (flips are bought all cash).
- **The sliders hid the ranking.** On wide screens they now sit in a sticky panel beside the list, which re-ranks while you drag. The URL is written once, on release. On a phone the sheet is shorter and pins the live top 3 above the sliders.
- **Tap targets and contrast.** Every control is at least 44×44 px, and Pending rows use muted text (4.7:1) instead of transparency.

## Polish pass

- **A one-line summary, not a dashboard.** Maya has 10 minutes between meetings to pick 3 listings. A dashboard (charts, a second page) would cost her some of those minutes and wouldn't change which 3 she picks. One line above the top 3 answers "how does this week look?" in a glance: *30 listings · 8 pass · 14 skip · 3 need a data check · 5 pending*. The four counts always add up to the total. Each number jumps to its group and opens it. The line follows the sliders and the Flip/Rental toggle, so it doubles as feedback when an assumption changes.
- **Toasts, with Undo instead of a confirmation dialog.** Adding or removing a shortlist item shows a short toast. Removal offers Undo. I chose no "Are you sure?" dialogs: removing is one tap to reverse, so a dialog would slow down every removal to protect against a mistake that costs nothing. Toasts announce politely to screen readers, never take focus, pause while hovered or focused, and close after 5 seconds. Errors stay until dismissed.
- **Slider performance was measured, not guessed.** My rule was to add deferral only if a measurement showed jank. Claude Code scripted a 60-step drag of the mortgage-rate slider in headless Chrome, on the desktop panel and in the phone sheet, with and without a 4× CPU slowdown. Every run: frame times p50 16.7 ms, p95 16.8 ms, max 16.8 ms, zero frames over 50 ms, zero long tasks. Re-ranking 30 listings is cheap, so `useDeferredValue` and `useTransition` were not added. They would add code and a lag between the slider and the list for no measured gain.
- **Theme: navy on warm off-white**, chosen from three previews (navy, stone with terracotta, monochrome with indigo). Only theme tokens and fonts changed: navy #1E3A5F on #FAF7F2, Source Serif 4 for headings, Inter for everything else. Both fonts have true tabular figures, and every money figure uses them. Navy appears only on buttons, tabs, links and rank badges. Green, amber and red mean pass, check data and loss, nothing else. So the shortlist star moved from amber to navy (it is a button), the compare page's "best" value lost its green (it is a highlight, not a pass), and the slider fill and focus ring went neutral. Every text pair is at least 4.5:1. The inactive Flip/Rental tab was the one miss (3.99:1) and now uses the muted text token.
- **Skeleton cards while listings load**, the same shape as the real cards, so nothing jumps when data arrives.
- **Audit at 375 px and 1280 px on every page:** no emoji icons; every control shows a focus ring when reached by keyboard; all text meets 4.5:1 contrast (the group count pills were 4.35:1 and were fixed); with reduced motion on, nothing animates; no horizontal scroll and no clipped chips.

## Hosting and cost

Vercel Hobby plus Neon free tier: **$0/month**. With 1,000 users tomorrow, the first problem is product scope: the data is 30 static rows, and the shortlist cookie doesn't follow a person across devices. Next would come Neon free-tier limits, which can suspend compute and add a cold start of about a second. The app itself is a handful of light queries per page.

## If I had one more week

1. **Real data ingestion with validation.** Listings arrive weekly, and the flags would run at import time. This is the biggest gap between a demo and a tool.
2. **Comps behind the ARV.** ARV is the input that moves flip profit most, and right now it is taken on trust.
3. **Accounts, plus saved assumptions per investor.** That would let the shortlist follow Maya across her phone and laptop.
