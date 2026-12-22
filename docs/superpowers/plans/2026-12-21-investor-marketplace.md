# Investor Marketplace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployed, mobile-first web app where an investor picks Flip or Rental and sees a ranked top 3 with reasons, flagged listings with plain-words reasons, a traceable deal breakdown, and a per-visitor shortlist with a phone-friendly compare view.

**Architecture:** Next.js App Router. Server components load the 30 listings from Neon. A client component runs the same pure, tested `lib/` ranking functions in the browser, so assumption sliders re-rank instantly. Assumptions and strategy live in the URL. The shortlist goes through Server Actions, keyed by an anonymous `nw_vid` cookie.

**Tech Stack:** Next.js (latest, App Router, TypeScript), Tailwind, shadcn/ui, Vitest, `@neondatabase/serverless`, Neon Postgres, Vercel (Git integration).

**Spec:** [docs/superpowers/specs/2026-12-21-investor-marketplace-design.md](../specs/2026-12-21-investor-marketplace-design.md). Read it first. Section references (§) below point into it.

## Global Constraints

- Time budget about 5 hours. Task times are targets. If a task overruns by 50%, cut polish, not tests.
- Seed data in `data/` and `templates/` is never modified (verify: `diff -r ~/nw-brief/data data` prints nothing).
- Deploys happen only by `git push origin main` (Vercel Git integration). No Vercel CLI.
- Every commit message ends with a blank line and then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Keep the existing git author config. Never change it: Vercel matches it to the GitHub account.
- `lib/` files are pure TypeScript: no React, no Next, no DB imports except `lib/db.ts`. They import each other with **relative** paths so Vitest needs no alias config.
- Next.js 15+ APIs: `params`, `searchParams` and `cookies()` are async (`await`).
- Property field names match `data/properties.json` exactly (snake_case). Assumption keys match the URL params: `rate, down, rep, arv, sell, hold`, in human units (7 = 7%).
- Mobile first: works at 375px. Tap targets ≥ 44px. Pass/fail is shown with an icon and text. Numbers use `tabular-nums`. Never show `NaN`, `Infinity` or `undefined`. Missing numbers render as `—`.
- Env var: `DATABASE_URL` only. `.env*` is gitignored (already in `.gitignore`).

## Review Focus

1. **Junk URL params** (`?rate=abc`, `?rate=-5`, `?down=1e9`, `?s=xyz`, repeated params) → each falls back or clamps to the spec range, and the page never errors. Test: `parseAssumptions` junk/clamp cases in Task 2.
2. **Slider extremes** (rate 0, down 100, repairs +50%, ARV −20%) → every metric is finite or `null`, and the UI shows `—` for null. Tests: rate 0 and down 100 in Task 2. `money(null)`, `money(NaN)` and `pct(Infinity)` return `—` in Task 3.
3. **Forged or garbage `nw_vid` cookie, or a bogus property id sent to the Server Action** → no insert, no DB error text shown to the user, and the app keeps working. Test: `isUuid` cases in Task 7, plus the manual forged-cookie check in Task 7.
4. **Unknown listing URL** (`/p/NOPE`) → Next 404 page, not a crash. Manual check in Task 6.
5. **Database unreachable** (bad `DATABASE_URL`) → a plain "Couldn't load listings" error boundary, never empty or fake data. Manual check in Task 4.

## File Map

```
lib/assumptions.ts     Assumptions type, DEFAULTS, RANGES, FIXED, taxRateFor, parseAssumptions, toQuery
lib/metrics.ts         Property type, isValid, flip, rental
lib/format.ts          money, moneyShort, pct
lib/rank.ts            Strategy, FlipSort, Group, Flag, Ranked, flags, rank
lib/visitor.ts         VID_COOKIE, isUuid, vidCookieOptions
lib/db.ts              getProperties, getShortlist, addShortlist, removeShortlist
lib/*.test.ts          Vitest
app/actions.ts         toggleShortlist (Server Action)
app/page.tsx           ranked list (server shell)
app/p/[id]/page.tsx    deal breakdown
app/shortlist/page.tsx compare
app/error.tsx          DB error boundary
components/DealList.tsx, DealCard.tsx, AssumptionsSheet.tsx, ShortlistButton.tsx, CompareTable.tsx
components/ui/*        shadcn generated
db/schema.sql, db/seed.mjs
README.md, DECISION_LOG.md, AI_LOG.md
```

---

### Task 1: Scaffold and deploy an empty page (0:00–0:20)

**Files:**
- Create: Next.js app files at the repo root (`app/`, `package.json`, `tsconfig.json`, etc.), `vitest.config.ts`
- Modify: `.gitignore` (merge, keep existing lines)

**Interfaces:**
- Produces: `npm test` (runs `vitest run`), `npm run build`, the `@/*` alias for app code.

- [ ] **Step 1: Scaffold into scratch.** create-next-app refuses a non-empty folder.
  Run: `npx create-next-app@latest /private/tmp/claude-501/s/553226623738/scratchpad/nw-app --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes`
  Expected: "Success! Created nw-app".
- [ ] **Step 2: Copy into the repo without its `.git`, `.gitignore` or `README.md`**, then append the scaffold's `.gitignore` lines that are missing from ours.
  Run: `rsync -a --exclude .git --exclude .gitignore --exclude README.md <scratch>/nw-app/ ./`
- [ ] **Step 3: Add Vitest.** `npm i -D vitest`. Add `"test": "vitest run"` to package.json scripts. Create `vitest.config.ts` with `test: { include: ["lib/**/*.test.ts"] }`.
- [ ] **Step 4: Replace `app/page.tsx`** with a placeholder: heading "Deal Finder", line "Coming soon". Set the `app/layout.tsx` title to "Deal Finder: pick your 3".
- [ ] **Step 5: Verify.** Run `npm run build && npm test -- --passWithNoTests`. Expected: build succeeds, and vitest exits 0.
- [ ] **Step 6: Commit and push.** `git add -A && git commit -m "chore: scaffold Next.js app with Vitest" && git push origin main`
- [ ] **Step 7: Confirm the deploy.** Ask the user for the Vercel production URL. `curl -s <url> | grep -c "Deal Finder"` → ≥ 1.

---

### Task 2: Assumptions and return math, test-first (0:20–1:00)

**Files:**
- Create: `lib/assumptions.ts`, `lib/metrics.ts`
- Test: `lib/metrics.test.ts`, `lib/assumptions.test.ts`

**Interfaces:**
- Produces (exact):
  ```ts
  // lib/assumptions.ts
  export type Assumptions = { rate: number; down: number; rep: number; arv: number; sell: number; hold: number };
  export const DEFAULTS: Assumptions = { rate: 7, down: 25, rep: 0, arv: 0, sell: 8, hold: 6 };
  export const RANGES: Record<keyof Assumptions, [min: number, max: number]> =
    { rate: [0, 15], down: [0, 100], rep: [-20, 50], arv: [-20, 10], sell: [0, 15], hold: [1, 24] };
  export const FIXED = { buyClosingPct: 0.02, insurancePct: 0.006, utilitiesMo: 150, vacancy: 0.08, mgmt: 0.08,
    maintCapex: 0.10, maoPct: 0.70, years: 30, stressRepairs: 1.2, stressArv: 0.9,
    taxRates: { TX: 0.018, GA: 0.009, MO: 0.010, IN: 0.008, TN: 0.007 } as Record<string, number>, defaultTaxRate: 0.012 };
  export function taxRateFor(state: string): { rate: number; estimatedDefault: boolean };
  export function parseAssumptions(sp: URLSearchParams | Record<string, string | string[] | undefined>): Assumptions;
  export function toQuery(a: Assumptions, extra?: Record<string, string>): string; // non-default keys + extra; "" if none; no leading "?"
  // lib/metrics.ts
  export type Property = { id: string; address: string; city: string; state: string; zip: string | null; property_type: string;
    beds: number | null; baths: number | null; sqft: number | null; year_built: number | null; lot_sqft: number | null;
    list_price: number | null; arv_estimate: number | null; repair_estimate: number | null; rent_estimate_monthly: number | null;
    days_listed: number | null; status: string; source: string | null };
  export type FlipResult = { arv: number; repairs: number; buyClosing: number; carry: number; sellCosts: number; cashIn: number;
    netProfit: number; roi: number; mao: number; maoGap: number; stressProfit: number; taxRate: number };
  export type RentalResult = { repairs: number; gross: number; noi: number; capRate: number; loan: number; debtService: number;
    cashIn: number; cashFlow: number; coc: number; dscr: number | null; taxRate: number };
  export function isValid(p: Property): boolean;                          // list_price is a finite number > 0
  export function flip(p: Property, a: Assumptions): FlipResult | null;   // null if invalid, arv or repairs missing
  export function rental(p: Property, a: Assumptions): RentalResult | null; // null if invalid, rent or repairs missing
  ```
  Formulas: §5 exactly. Apply the adjustments first: `repairs = repair_estimate × (1 + rep/100)`, `arv = arv_estimate × (1 + arv/100)`. Rate 0 → `debtService = loan / 360 × 12`. `dscr = null` when `debtService === 0`. Ratios are fractions (0.4855, not 48.55).

- [ ] **Step 1: Write failing tests** in `lib/metrics.test.ts`. Load the seed with `import seed from "../data/properties.json"` and add a `byId(id)` helper. Use `toBeCloseTo(x, 2)` for money and `toBeCloseTo(x, 4)` for ratios.
  ```ts
  test("P021 flip golden values", () => { const f = flip(byId("P021"), DEFAULTS)!;
    expect(f.buyClosing).toBeCloseTo(3780, 2); expect(f.carry).toBeCloseTo(3168, 2); expect(f.sellCosts).toBeCloseTo(28800, 2);
    expect(f.netProfit).toBeCloseTo(108252, 2); expect(f.roi).toBeCloseTo(0.4855, 4); expect(f.maoGap).toBeCloseTo(36000, 2);
    expect(f.stressProfit).toBeCloseTo(69732, 2); });
  test("P021 rental golden values", () => { const r = rental(byId("P021"), DEFAULTS)!;
    expect(r.noi).toBeCloseTo(29563.2, 2); expect(r.capRate).toBeCloseTo(0.1564, 4); expect(r.debtService).toBeCloseTo(11316.80, 1);
    expect(r.cashIn).toBeCloseTo(78030, 2); expect(r.cashFlow).toBeCloseTo(18246.40, 1); expect(r.coc).toBeCloseTo(0.2338, 4);
    expect(r.dscr!).toBeCloseTo(2.61, 2); });
  test("P007 profitable but misses 70% rule", () => { const f = flip(byId("P007"), DEFAULTS)!;
    expect(f.netProfit).toBeCloseTo(90036, 2); expect(f.maoGap).toBeCloseTo(-1300, 2); expect(f.roi).toBeCloseTo(0.2695, 4); });
  test("P010 loses on both", () => { expect(flip(byId("P010"), DEFAULTS)!.netProfit).toBeCloseTo(-53092, 2);
    const r = rental(byId("P010"), DEFAULTS)!; expect(r.noi).toBeCloseTo(11083.2, 2); expect(r.cashFlow).toBeCloseTo(-4245.37, 1); });
  test("rate 0 has no NaN", () => { expect(rental(byId("P021"), { ...DEFAULTS, rate: 0 })!.debtService).toBeCloseTo(4725, 2); });
  test("100% down: no debt, dscr null", () => { const r = rental(byId("P021"), { ...DEFAULTS, down: 100 })!;
    expect(r.debtService).toBe(0); expect(r.dscr).toBeNull(); expect(r.cashIn).toBeCloseTo(219780, 2); });
  test("selling cost 8%→6% adds 0.02×ARV", () => {
    expect(flip(byId("P021"), { ...DEFAULTS, sell: 6 })!.netProfit).toBeCloseTo(108252 + 7200, 2); });
  test("repairs +20% applied to inputs", () => { const f = flip(byId("P021"), { ...DEFAULTS, rep: 20 })!;
    expect(f.repairs).toBeCloseTo(32400, 2); expect(f.netProfit).toBeCloseTo(102852, 2); expect(f.stressProfit).toBeCloseTo(63252, 2); });
  test("missing ARV → flip null, rental still computed", () => { const p = { ...byId("P021"), arv_estimate: null };
    expect(flip(p, DEFAULTS)).toBeNull(); expect(rental(p, DEFAULTS)).not.toBeNull(); });
  test("missing rent → rental null", () => { expect(rental({ ...byId("P021"), rent_estimate_monthly: null }, DEFAULTS)).toBeNull(); });
  test("price ≤ 0 or null is invalid", () => { for (const v of [0, -1, null]) { const p = { ...byId("P021"), list_price: v };
    expect(isValid(p)).toBe(false); expect(flip(p, DEFAULTS)).toBeNull(); expect(rental(p, DEFAULTS)).toBeNull(); } });
  test("unknown state uses 1.2% default", () => { expect(taxRateFor("ZZ")).toEqual({ rate: 0.012, estimatedDefault: true }); });
  ```
  And in `lib/assumptions.test.ts` (repeated param → first value):
  ```ts
  test("empty → defaults", () => expect(parseAssumptions({})).toEqual(DEFAULTS));
  test("junk falls back", () => expect(parseAssumptions({ rate: "abc", down: "", hold: ["3", "9"] })).toEqual({ ...DEFAULTS, hold: 3 }));
  test("out of range clamps", () => expect(parseAssumptions(new URLSearchParams("rate=-5&down=1e9&rep=99&arv=-50")))
    .toEqual({ ...DEFAULTS, rate: 0, down: 100, rep: 50, arv: -20 }));
  test("toQuery omits defaults", () => { expect(toQuery(DEFAULTS)).toBe("");
    expect(toQuery({ ...DEFAULTS, rate: 6.5 }, { s: "rent" })).toBe("rate=6.5&s=rent"); });
  ```
- [ ] **Step 2: Run and confirm failure.** `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement** `lib/assumptions.ts` and `lib/metrics.ts` per the Interfaces block. Enable `resolveJsonModule` in tsconfig if it isn't on.
- [ ] **Step 4: Run and confirm pass.** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git add lib tsconfig.json && git commit -m "feat: flip and rental return math with tests"`

---

### Task 3: Flags, groups, ranking and reasons, test-first (1:00–1:40)

**Files:**
- Create: `lib/format.ts`, `lib/rank.ts`
- Test: `lib/format.test.ts`, `lib/rank.test.ts`

**Interfaces:**
- Consumes: Task 2's `Property`, `Assumptions`, `flip`, `rental`, `isValid`, `FIXED`, `FlipResult`, `RentalResult`.
- Produces:
  ```ts
  // lib/format.ts — null, NaN and ±Infinity → "—"; negatives use "−" (U+2212)
  export function money(n: number | null): string;      // 108252 → "$108,252"; -4245.37 → "−$4,245"
  export function moneyShort(n: number | null): string; // 108252 → "$108k"; 69732 → "$70k"; -1300 → "−$1k"; 950 → "$950"
  export function pct(n: number | null, digits?: number): string; // 0.2338 → "23%"; pct(0.1564, 1) → "15.6%"
  // lib/rank.ts
  export type Strategy = "flip" | "rent";
  export type FlipSort = "profit" | "roi";
  export type Group = "top" | "pass" | "check" | "loses" | "pending";
  export type Flag = { kind: "property" | "arv" | "missing"; text: string };
  export type Ranked = { property: Property; flip: FlipResult | null; rental: RentalResult | null;
    flags: Flag[]; group: Group; position: number | null; reason: string }; // position: 1-based among top+pass, else null
  export const GROUP_ORDER: Group[] = ["top", "pass", "check", "loses", "pending"];
  export function flags(p: Property, all: Property[], s: Strategy): Flag[];
  export function rank(all: Property[], s: Strategy, a: Assumptions, sort?: FlipSort): Ranked[]; // invalid excluded; GROUP_ORDER, then sort, then id
  ```
  Rules (§6):
  - **Flag texts, exact:**
    - property: `${beds} beds in ${sqft.toLocaleString("en-US")} sq ft` when `sqft / beds < 300`
    - arv (flip only): `After-repair value of $${Math.round(psf)}/sq ft is far above similar listings (typical $${Math.round(median)})` when |z| > 2.5. Mean, sample std and median of `arv_estimate / sqft` are computed over valid listings that have both values.
    - missing: `Missing after-repair value` (flip), `Missing repair estimate` (both), `Missing rent estimate` (rent).
  - **Group precedence:** missing flag → `check`; else `status === "Pending"` → `pending`; else any flag → `check`; else flip `stressProfit < 0` / rent `cashFlow < 0` → `loses`; else `pass`. The first 3 passing become `top`.
  - **Sort within a group:** flip `netProfit` desc (or `roi` when sort = "roi"); rent `coc` desc. Nulls last, then id asc.
  - **Reason templates, exact:**
    - flip top/pass: `${moneyShort(netProfit)} profit, still ${moneyShort(stressProfit)} if repairs run 20% over and ARV is 10% lower`
    - rent top/pass: `${money(cashFlow/12)}/mo cash flow, ${pct(coc)} cash-on-cash, covers the mortgage ${dscr.toFixed(1)}×`. If dscr is null, the last clause is `no mortgage`
    - flip loses: `Loses ${moneyShort(-stressProfit)} if repairs run 20% over and ARV is 10% lower`
    - rent loses: `Cash flow is ${money(cashFlow/12)}/mo after the mortgage`
    - check: flag texts joined with `"; "`
    - pending: `Under contract — can't buy`

- [ ] **Step 1: Write failing tests** in `lib/format.test.ts`: each example in the format comments above, plus `money(null)`, `money(NaN)` and `pct(Infinity)` → `"—"`.
- [ ] **Step 2: Write failing tests** in `lib/rank.test.ts`, using the seed and `DEFAULTS`. `ids(r, group)` is a helper that returns the ids in a group, in order. All expected values were verified against the seed with the Python prototype.
  ```ts
  test("flip groups on seed", () => { const r = rank(seed, "flip", DEFAULTS);
    expect(ids(r, "top")).toEqual(["P021", "P023", "P011"]);
    expect(ids(r, "pass")).toEqual(["P004", "P017", "P008", "P001", "P024"]);
    expect(ids(r, "check")).toEqual(["P007", "P029", "P019"]);   // netProfit desc: 90,036 / 85,332 / −34,196
    expect(ids(r, "pending").sort()).toEqual(["P009", "P012", "P022", "P025", "P028"]);
    expect(ids(r, "loses")).toHaveLength(14); expect(r).toHaveLength(30); });
  test("flip by ROI", () => expect(ids(rank(seed, "flip", DEFAULTS, "roi"), "top")).toEqual(["P023", "P021", "P004"]));
  test("rent groups on seed", () => { const r = rank(seed, "rent", DEFAULTS);
    expect(ids(r, "top")).toEqual(["P021", "P004", "P024"]);
    expect(ids(r, "check").sort()).toEqual(["P007", "P029"]);
    expect(ids(r, "loses").sort()).toEqual(["P002", "P005", "P010", "P019"]); });
  test("ARV flag is flip-only", () => { expect(flags(byId("P019"), seed, "flip").map(f => f.kind)).toEqual(["arv"]);
    expect(flags(byId("P019"), seed, "rent")).toEqual([]); });
  test("P029 flag texts", () => {
    expect(flags(byId("P029"), seed, "flip").map(f => f.text)).toEqual(["4 beds in 872 sq ft",
      "After-repair value of $409/sq ft is far above similar listings (typical $124)"]);
    expect(flags(byId("P029"), seed, "rent").map(f => f.text)).toEqual(["4 beds in 872 sq ft"]); });
  test("P007 flag text", () => expect(flags(byId("P007"), seed, "rent")[0].text).toBe("5 beds in 1,299 sq ft"));
  test("pending beats check (P028)", () => { const p = rank(seed, "flip", DEFAULTS).find(x => x.property.id === "P028")!;
    expect(p.group).toBe("pending"); expect(p.flags).toHaveLength(1); });
  test("missing ARV → check with reason, still rentable", () => {
    const data = seed.map(p => p.id === "P021" ? { ...p, arv_estimate: null } : p);
    const f = rank(data, "flip", DEFAULTS).find(x => x.property.id === "P021")!;
    expect(f.group).toBe("check"); expect(f.reason).toBe("Missing after-repair value");
    expect(rank(data, "rent", DEFAULTS).find(x => x.property.id === "P021")!.group).toBe("top"); });
  test("invalid price excluded", () =>
    expect(rank(seed.map(p => p.id === "P021" ? { ...p, list_price: 0 } : p), "flip", DEFAULTS)).toHaveLength(29));
  test("P021 reasons", () => {
    expect(rank(seed, "flip", DEFAULTS)[0].reason).toBe("$108k profit, still $70k if repairs run 20% over and ARV is 10% lower");
    expect(rank(seed, "rent", DEFAULTS)[0].reason).toBe("$1,521/mo cash flow, 23% cash-on-cash, covers the mortgage 2.6×"); });
  test("positions", () => { const r = rank(seed, "flip", DEFAULTS);
    expect(r.slice(0, 8).map(x => x.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); expect(r[8].position).toBeNull(); });
  ```
- [ ] **Step 3: Run and confirm failure.** `npm test` → FAIL.
- [ ] **Step 4: Implement** `lib/format.ts` and `lib/rank.ts`.
- [ ] **Step 5: Run and confirm pass.** `npm test` → all pass.
- [ ] **Step 6: Commit.** `git add lib && git commit -m "feat: flags, grouping, ranking and reasons with tests"`

---

### Task 4: Neon database, seed, and listings read on the deployed page (1:40–2:00)

**Files:**
- Create: `db/schema.sql` (§8 verbatim), `db/seed.mjs`, `lib/db.ts`, `app/error.tsx`, `.env.example` (`DATABASE_URL=`)
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `Property` from `lib/metrics.ts`.
- Produces:
  ```ts
  // lib/db.ts  (import "server-only" first)
  export async function getProperties(): Promise<Property[]>;               // select …, baths::float8 as baths … order by id
  export async function getShortlist(vid: string | null): Promise<string[]>; // [] when vid null; property ids by added_at asc
  export async function addShortlist(vid: string, propertyId: string): Promise<void>;    // on conflict do nothing
  export async function removeShortlist(vid: string, propertyId: string): Promise<void>;
  ```
  Cast `baths::float8` because Postgres `numeric` arrives as a string.

- [ ] **Step 1: USER STEP.** In the Vercel dashboard: Project → Storage → Create/Connect → Neon → connect to all environments. Then open the database's `.env.local` tab and copy `DATABASE_URL` into the repo's `.env.local`. Wait for the user to confirm.
- [ ] **Step 2: Write `db/seed.mjs`.** Read `data/properties.json`, then insert each row with `neon(process.env.DATABASE_URL)` and `on conflict (id) do nothing`. Print `seeded N, total M`.
- [ ] **Step 3: Create the schema and seed.**
  Run: `set -a; source .env.local; set +a; psql "$DATABASE_URL" -f db/schema.sql && node db/seed.mjs`
  Expected: `CREATE TABLE` ×2, then `seeded 30, total 30`. Running the seed again prints `seeded 0, total 30`.
- [ ] **Step 4: Implement** `lib/db.ts`. `npm i @neondatabase/serverless server-only`.
- [ ] **Step 5: Wire up the page.** `app/page.tsx` (`export const dynamic = "force-dynamic"`) renders "{n} listings" from `getProperties()`. `app/error.tsx` ("use client") renders "Couldn't load listings. Try again." with a reset button.
- [ ] **Step 6: Verify locally.** `npm run dev` → "30 listings". Then `DATABASE_URL=postgres://x:y@localhost:1/z npm run dev` → error boundary text (Review Focus 5).
- [ ] **Step 7: Commit, push, verify.** `git add db lib app .env.example package.json package-lock.json && git commit -m "feat: Neon schema, seed and listings query" && git push origin main`. Then `curl -s <url> | grep -c "30 listings"` → ≥ 1.

---

### Task 5: Ranked list screen (2:00–2:50)

**Files:**
- Create: `components/DealList.tsx` ("use client"), `components/DealCard.tsx`
- Modify: `app/page.tsx`
- shadcn: `npx shadcn@latest init` (defaults, neutral base), then `npx shadcn@latest add tabs collapsible badge button`

**Interfaces:**
- Consumes: `rank`, `GROUP_ORDER`, `Ranked`, `Strategy`, `FlipSort` (Task 3); `parseAssumptions`, `toQuery` (Task 2); format helpers; `getProperties`.
- Produces:
  - `<DealList properties={Property[]} shortlistIds={string[]} />` reads `s`, `sort` and the assumption keys via `useSearchParams` and writes them back with `router.replace("?" + toQuery(...), { scroll: false })`.
  - `<DealCard r={Ranked} strategy={Strategy} query={string}>{children}</DealCard>` links to `/p/${id}?${query}`. `children` renders in the card footer; Task 7 passes the shortlist button there.

- [ ] **Step 1: Build `app/page.tsx`.** It fetches properties (shortlist ids `[]` until Task 7), then renders `<Suspense><DealList/></Suspense>` in a max-w-2xl mobile column with a header: app name and a link "☆ Shortlist (n)".
- [ ] **Step 2: Build `DealList`.**
  - Flip | Rental Tabs (`s`, default flip). Profit | ROI segmented control (flip only, `sort`).
  - A one-line assumptions summary (`7% rate · repairs +0% · ARV 0%`) with an "Adjust" button; Task 6 wires it up.
  - Top 3 as full cards, numbered `#1`–`#3`.
  - Then collapsible sections with counts, in `GROUP_ORDER`: "Other deals that pass", "⚠ Check data" (each row: address, city, reason), "Loses money", "Pending — can't buy" (greyed, opacity-60).
  - Empty sections are hidden.
- [ ] **Step 3: Build `DealCard`.**
  - Address, then city and state.
  - Headline: flip `moneyShort(netProfit) profit · pct(roi) ROI`; rent `money(cashFlow/12)/mo · pct(coc) CoC`.
  - Badges, flip: `✓ 70% rule +$36k` or `✗ 70% rule −$1k`, and `✓ Stress test` or `✗ Stress test`. Rent: `✓ Positive cash flow` and `DSCR 2.6×`. Badges use lucide `Check` / `X` icons plus text.
  - "Why:" + `reason`. Details link.
- [ ] **Step 4: Verify in the browser** at 375px and desktop.
  - Flip top: 754 Mesquite Dr, 1238 Ash Dr, 1264 Willow Blvd.
  - Rental top: 754 Mesquite Dr, 2765 Walnut Dr, 7250 Hickory Ct.
  - Under Flip, Check data shows "4 beds in 872 sq ft; After-repair value …".
  - `?s=xyz&rate=abc` renders the defaults (Review Focus 1).
  - `npm run build` passes.
- [ ] **Step 5: Commit and push.** `git add -A && git commit -m "feat: ranked deal list with groups and reasons" && git push origin main`

---

### Task 6: Assumptions sheet and deal breakdown page (2:50–3:40)

**Files:**
- Create: `components/AssumptionsSheet.tsx` ("use client"), `app/p/[id]/page.tsx`
- Modify: `components/DealList.tsx` (wire up Adjust)
- shadcn: `npx shadcn@latest add sheet slider`

**Interfaces:**
- Consumes: `RANGES`, `DEFAULTS`, `FIXED`, `taxRateFor`, `parseAssumptions`, `toQuery`, `rank`, `getProperties`, format helpers.
- Produces: `<AssumptionsSheet value={Assumptions} onCommit={(a: Assumptions) => void} />`, a bottom sheet on mobile and a right-side sheet on md and up.

- [ ] **Step 1: Build `AssumptionsSheet`.**
  - Six sliders, labeled with live values, using `RANGES`. Steps: rate 0.25, down 5, rep 5, arv 5, sell 0.5, hold 1.
  - Local state while dragging; `onValueCommit` → `onCommit`. A "Reset to defaults" button.
  - Below the sliders, a read-only list of the fixed assumptions from `FIXED`: closing 2%, insurance 0.6%, utilities $150/mo, vacancy 8%, management 8%, maintenance + capex 10%, state tax table.
  - Then the note: "Tax and insurance rates are rough estimates. HOA dues are not in the data (assumed $0). Duplex rent is the total for both units."
- [ ] **Step 2: Wire it into `DealList`.** `onCommit` → `router.replace` with the new query. Verify: moving the rate from 7 to 9 re-ranks with no network request in DevTools.
- [ ] **Step 3: Build `app/p/[id]/page.tsx`** (dynamic, server).
  - `await params` and `await searchParams`. Compute `rank(all, s, a, sort)` for **both** strategies over all properties, then find the id. Unknown or invalid id → `notFound()`.
  - Back link to `/?${query}`.
  - Verdict line: the active strategy's group label and reason. Flags in plain words.
  - Inputs, with "est." tags on ARV, repairs and rent. Show the adjusted values when rep or arv ≠ 0.
  - Flip section, each line as label · formula with numbers · result:
    - `Purchase price · $189,000`
    - `Repairs · est. $27,000 × (1 + 0%) · $27,000`
    - `Buy closing · 2% of $189,000 · $3,780`
    - `Holding · 6 mo × ((1.8% tax + 0.6% ins.) × $189,000 / 12 + $150) · $3,168`
    - `Selling costs · 8% of $360,000 ARV · $28,800`
    - Net profit and ROI
    - `70% rule · 0.70 × ARV − repairs = $225,000 vs price → +$36,000`
    - `Stress test (repairs +20%, ARV −10%) · $69,732`
  - Rental section, same line style: gross rent, vacancy, management + maintenance, tax + insurance, NOI, cap rate (NOI / price), loan, debt service (`25% down, 7%, 30 yr`), cash flow per year and per month, cash-on-cash, DSCR.
  - The two sections sit side by side on md and up, stacked on mobile.
  - Facts: days listed (60+ shows "room to negotiate"), beds / baths / sqft, status, source.
  - Shortlist button slot (Task 7).
- [ ] **Step 4: Verify.**
  - `/p/P021` matches the golden values.
  - `/p/P021?rep=20` shows repairs $32,400 and profit $102,852.
  - `/p/NOPE` → 404 (Review Focus 4).
  - Rate 0 and down 100 show no NaN, and DSCR shows "—" (Review Focus 2).
  - Works at 375px. `npm run build` passes.
- [ ] **Step 5: Commit and push.** `git add -A && git commit -m "feat: assumptions sheet and deal breakdown page" && git push origin main`

---

### Task 7: Per-visitor shortlist with Server Actions (3:40–4:10)

**Files:**
- Create: `lib/visitor.ts`, `lib/visitor.test.ts`, `app/actions.ts`, `components/ShortlistButton.tsx`
- Modify: `app/page.tsx`, `app/p/[id]/page.tsx`, `components/DealList.tsx` (pass the button into `DealCard`)

**Interfaces:**
- Consumes: `addShortlist`, `removeShortlist`, `getShortlist` (Task 4).
- Produces:
  ```ts
  // lib/visitor.ts
  export const VID_COOKIE = "nw_vid";
  export function isUuid(s: unknown): s is string;   // 8-4-4-4-12 hex, case-insensitive
  export const vidCookieOptions: { httpOnly: true; sameSite: "lax"; secure: boolean; maxAge: 31536000; path: "/" }; // secure = NODE_ENV === "production"
  // app/actions.ts  ("use server")
  export async function toggleShortlist(propertyId: string, on: boolean): Promise<{ ok: boolean }>;
  // components/ShortlistButton.tsx ("use client")
  export function ShortlistButton(props: { propertyId: string; initial: boolean }): JSX.Element;
  ```
  Action rules:
  - Read the cookie. If it is missing or `!isUuid` and `on` is true, mint `crypto.randomUUID()` and set the cookie with `vidCookieOptions`.
  - If it is missing or invalid and `on` is false, return `{ ok: true }` without touching the DB.
  - Reject a `propertyId` that is not a string of 1–20 characters.
  - Catch DB errors (for example, an FK violation from an unknown id) → `{ ok: false }`, logged on the server and never thrown to the client.
  - Finish with `revalidatePath("/", "layout")`.

- [ ] **Step 1: Write failing tests** in `lib/visitor.test.ts`. `isUuid(crypto.randomUUID())` is true. These are false: `isUuid("not-a-uuid")`, `isUuid("")`, `isUuid(undefined)`, `isUuid("123e4567-e89b-12d3-a456-42661417400")` (one character short) and `isUuid("'; drop table shortlist;--")`.
- [ ] **Step 2: Run `npm test` and confirm failure, implement `lib/visitor.ts`, then run `npm test` again to confirm pass.**
- [ ] **Step 3: Implement `toggleShortlist` and `ShortlistButton`.**
  - The button is a 44px star toggle with `aria-pressed` and an `aria-label` of "Add to shortlist" or "Remove from shortlist".
  - It updates optimistically with `useOptimistic` + `useTransition`. If the action returns `{ ok: false }`, it reverts and shows "Couldn't save. Try again."
- [ ] **Step 4: Wire it into the pages.**
  - Pages read `(await cookies()).get(VID_COOKIE)?.value` and call `getShortlist(isUuid(v) ? v : null)`.
  - The button goes in the DealCard slot and on the detail page. The header count updates.
- [ ] **Step 5: Verify manually.**
  - Star P021 → refresh → still starred.
  - A private window shows 0 shortlisted.
  - Set `nw_vid=garbage` in DevTools → the page loads with an empty shortlist. Starring then replaces the cookie with a UUID and works (Review Focus 3).
- [ ] **Step 6: Commit and push.** `git add -A && git commit -m "feat: per-visitor shortlist with anonymous cookie" && git push origin main`

---

### Task 8: Shortlist compare page (4:10–4:35)

**Files:**
- Create: `app/shortlist/page.tsx`, `components/CompareTable.tsx`

**Interfaces:**
- Consumes: `getProperties`, `getShortlist`, `rank` (both strategies), `parseAssumptions`, `toQuery`, `ShortlistButton`, format helpers.
- Produces: the `/shortlist` route.

- [ ] **Step 1: Build `app/shortlist/page.tsx`** (dynamic).
  - Read the cookie and the assumptions from `searchParams`.
  - Rank the full set for both strategies, then keep the shortlisted ids in `added_at` order.
  - Empty state: "No deals shortlisted yet" with a link to `/?${query}`.
  - Show a line naming the assumptions in use, with a link back to the list to change them.
- [ ] **Step 2: Build `CompareTable`.** It is transposed, per §7.
  - The wrapper is `overflow-x-auto`. The first column is `sticky left-0` with a solid background. Listing columns are `min-w-[9rem]`.
  - Rows, in order: address, price, ARV (est.), repairs (est.), rent (est.), net profit, ROI, 70% rule gap, stress profit, cap rate, cash flow/mo, cash-on-cash, DSCR, flags (text, or "None"), group (flip / rent).
  - The last row has a Details link and a remove button (`ShortlistButton`) per listing.
  - The best value in each numeric row is bold, with an `sr-only` "best" label.
- [ ] **Step 3: Verify.**
  - Shortlist 3 listings. At 375px the label column stays fixed while listings scroll sideways, and no text is squeezed.
  - Removing a listing updates the table.
  - `npm run build` passes.
- [ ] **Step 4: Commit and push.** `git add -A && git commit -m "feat: shortlist compare table" && git push origin main`

---

### Task 9: Submission docs and final production check (4:35–5:15)

**Files:**
- Create: `README.md` (from `templates/README_TEMPLATE.md`), `DECISION_LOG.md` (from `templates/DECISION_LOG.md`), `AI_LOG.md` (from `templates/AI_LOG.md`)

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write `README.md`.**
  - Pitch, live URL, track.
  - The core flow in 4 clicks.
  - **Formulas and assumptions:** copy §5's formulas and defaults table.
  - Ranking rules: copy §6's group precedence and sort order.
  - Architecture, at $0/month.
  - Running locally: `npm i`, `.env.local` with `DATABASE_URL`, the Task 4 schema and seed commands, `npm run dev`.
  - Tests: `npm test`, and what they cover.
  - Known limitations: seed rents are generous; tax and insurance are estimates; no HOA; the flip is all cash; rental math is year 1 only; there is no auth beyond an anonymous cookie, so clearing cookies loses the shortlist.
- [ ] **Step 2: Write `DECISION_LOG.md`.** Draw from exploration §6 and the spec.
  - Product: two strategies, no blended score.
  - Technical: client-side ranking with assumptions in the URL.
  - Hosting: Vercel + Neon via Git integration.
  - Also: data flags gate the ranking; cap rate = NOI / price; seed data unchanged.
  - "What broke": fill in from the actual session.
- [ ] **Step 3: Draft `AI_LOG.md` from this session.**
  - Tools, and three prompts: exploration, design, plan.
  - "Where the AI was wrong", with concrete examples:
    - The spec's "$1,520/mo" was really $1,521 after rounding; the verify script caught it.
    - The first flag rule also flagged P019, which led to the flip-only ARV rule.
    - "Five" assumptions when six were listed.
    - The exploration's cap-rate denominator, which the user overrode.
  - Verification: hand checks (exploration §5.6) and golden-value tests.
  - Leave "Full history" for the user to fill with the export link.
- [ ] **Step 4: Run the final production smoke test on the Vercel URL.**
  - Flip and Rental top 3 match Task 5's expectations.
  - `/p/P029` shows both flag reasons under Flip.
  - The shortlist survives a refresh and a redeploy (push the docs commit, then recheck).
  - A private window sees its own empty shortlist.
  - Check on a real phone.
  - `npm test` is all green, and `diff -r ~/nw-brief/data data` is empty.
- [ ] **Step 5: Commit and push.** `git add README.md DECISION_LOG.md AI_LOG.md && git commit -m "docs: README, decision log and AI log" && git push origin main`
- [ ] **Step 6: Hand off to the user.**
  - Record the video and export the AI history.
  - **Make the repo public, or share it with the graders** (it is private now).
  - Fill in start and end times.
