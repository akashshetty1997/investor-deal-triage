# AI Log

## Tools I used

- **Claude Code (Claude Opus 5.5) in VS Code:** data profiling scripts, formula research and hand checks, design doc, implementation plan, all code, and the docs.
- **Superpowers skills inside Claude Code:** a fixed process. Brainstorm, then a written design, then a plan, then test-driven execution. Claude did each task test-first and logged every deviation from the plan as a ruling.
- **Review subagents (fresh Claude contexts):**
  - One read the design doc as if it had to build from it, and reported its open questions.
  - One reviewed the return math, flags and ranking before any UI was built.
  - One reviewed the whole branch at the end. It found one real bug: after going back to a page, a shortlist star could show the wrong state.

## Three prompts that mattered

1. **Exploration, before any code.** *"Profile every file in ./data with actual scripts… map which fields each track needs… challenge my track choice… propose the scoring formulas, then check them against 2 or 3 actual rows by hand and show the math."*
   Output: [docs/exploration.md](docs/exploration.md). The scripts showed that size has almost no relation to value in this synthetic data (r ≈ 0.1), that rents are unusually generous, and that P007 and P029 would top a raw profit ranking. That finding became the data-trust gate.
2. **Design with my corrections.** After the first design I sent fixes: an anonymous cookie per visitor instead of one shared shortlist, cap rate = NOI / price, a plain-words reason for every flag, Pending in its own group, and a compare view that works on a phone. Then: *"flags that only involve ARV apply to Flip only."* The spec ([docs/superpowers/specs/](docs/superpowers/specs/)) took all of these.
3. **Execution with a review gate.** *"Use Native, with one change: after Task 3, run a code review on the return math, flags, and ranking before starting Task 4."* That review found 2 real bugs and several untested rules before any UI was built on top of the logic.

## Where the AI was wrong

- **A negative repair estimate could reach #1.** The first `rank()` checked only that estimates were numbers. The reviewer found that P010 with a repair estimate of −$200k ranked #1 with no warning, with a stress profit higher than its base profit. Fix: impossible estimates (negative repairs, zero ARV or rent) go to Check data. A failing test came first.
- **The ARV flag always said "far above".** The check was two-sided, but the text wasn't. The reviewer reproduced it with a low outlier. Fix and test: the text now says "below" when it should.
- **Wrong numbers in the spec.** The spec gave P021's cash flow as "$1,520/mo". A verification script gave $1,520.53, which rounds to $1,521. The plan's expected "Check data" order also had P029 before P007, but P007's profit is higher ($90,036 vs $85,332). Both were caught by running the numbers before writing the tests.
- **The first flag rule was too broad.** It flagged P019 for an ARV outlier under both strategies. Since rental math doesn't use ARV, I asked for ARV flags to apply to flips only.
- **Outdated framework knowledge.** The plan used `export const dynamic = "force-dynamic"` and `router.replace`.
  - Next.js 16 rejects the first under Cache Components.
  - The second caused a server round trip on every slider move.

  Both were caught by running the app, then fixed using the docs bundled in `node_modules/next/dist/docs`.
- **A miscount:** the AI said "five editable assumptions" while listing six.

## How I verified the work

- **Hand math (Claude, during exploration):** P021, P007 and P010 worked line by line in [docs/exploration.md](docs/exploration.md) §5.6. A separate reviewer re-derived the same values on its own.
- **84 Vitest tests**, written test-first by Claude. They cover the core logic: golden values, every slider, rate 0, 100% down, missing and impossible estimates, group membership for both strategies on the seed data, ties, flag text and reason text. Later tests cover the toast and Undo logic, the summary strip and slider accessibility. The Task 3 reviewer ran mutation tests and found rules no test protected. Those tests were then added.
- **My own testing:** I used the deployed app on my phone and laptop and sent back seven fixes (layout, the assumptions panel, the summary line, thin-margin rentals, negative CoC, the "Loses money" group, the "Why" line). They are listed in DECISION_LOG under "Changes after testing on a phone and a laptop".
- **Real browser checks** by Claude in headless Chrome, scripted through the DevTools protocol at a true 375px phone width. Checked:
  - the top 3 for each strategy,
  - no horizontal overflow,
  - the compare table's label column staying fixed while scrolling,
  - slider changes making 0 network requests,
  - a forged visitor cookie being handled,
  - the shortlist surviving a reload and a redeploy on the production URL.
- **A bad `DATABASE_URL`** shows "Couldn't load listings", never empty or fake data.

## What I did without AI

- I was leaning toward Track 1 and asked the AI to challenge it. It made the case for Track 3 (closest to my data-pipeline work), then recommended staying with Track 1 on scope, and I kept Track 1.
- I decided on the anonymous per-visitor shortlist, cap rate = NOI / price, Pending as its own group, flip-only ARV flags, and a compare view that works on a phone.
- I added the code-review gate after the core logic, and required test-first development for every task with logic.
- On a team, I would not let AI pick financial conventions unchecked (cap-rate denominator, selling costs, tax rates). I also would not trust its knowledge of the current framework version without running the code.

## Full history

_Add the exported Claude Code session link or transcript file path here._
