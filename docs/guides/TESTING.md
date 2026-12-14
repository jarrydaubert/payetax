# Testing Guide

Choose the smallest check that would fail for the regression you are trying to prevent. Use
explicit expected results or behaviour, exercise the normal entry point, and make failures
actionable. Record run-specific counts and results in the PR. Track remaining work in Linear.

## Choosing The Right Test

| What could break | Where to test |
| --- | --- |
| A tax amount, policy threshold or rounding rule | Use an independent fixture for a full calculation or a targeted TypeScript rule or boundary test. |
| Validation, rendering or a state transition | Test the parser, component or store. Exercise the real submission path when the distinction between draft and submitted inputs matters. |
| An API, public route, metadata, analytics or deployment contract | Use a route, config or contract test. For results email, assert actual amounts in both HTML and plain text when the mapping is affected. Test provider responses at the mocked boundary. |
| A user journey, browser API, keyboard focus or touch interaction | Use Playwright. Exercise the action and assert its visible result. Keep accessibility checks at component and browser level and review axe findings marked incomplete. |
| Provider delivery or live monitoring | Confirm it on the approved deployment. Mocked provider responses and local events leave Brevo deliverability and live Sentry/Vercel visibility unverified. |

Keep automatic checks deterministic. Avoid presence-only checks, silent skips, optional
assertions on required outcomes and mocks whose sole assertion is that the mock was called.

## Calculation verification model

1. **Independent financial expectations.** Use a compact set of full-calculation cases derived
   from published figures or official worked examples. Keep the expectation independent of
   production constants and output. Check the relevant deductions and pay bases as well as the
   final amount when the regression could affect those components.
2. **TypeScript rules and boundaries.** Use focused tests for mechanics, thresholds, rounding,
   validation and cross-route behaviour. Derive a boundary independently when it must detect
   policy drift. Parity and invariants test relationships. For example, Welsh/rUK parity can
   detect a divergence between the two paths. Establishing either amount requires a separate
   independent expectation. Classify the assertion by its source even when a suite mixes these
   approaches.
3. **Submitted browser results.** Submit representative inputs and check the amounts, labels
   and state users see. Use browser coverage to catch wiring and presentation regressions,
   including a correct value rendered for the wrong period. Keep numerical permutations in Jest.

Keep the portfolio compact and representative. Avoid generated matrices and test-only
calculators. Scope coverage claims to the cases exercised, including year, band, income
composition and pension method. For every calculation fix, add or update an assertion that
fails for the defect and passes with the fix. Use independently derived expectations when
asserting changed financial amounts.

For each changed statutory scenario, record the source tables or sections and reproducible
working for the applicable year, region, pay basis and rounding. Use the source index and
scenario ID for PAYE. Reviewers should recompute changed expectations from the inputs and
primary sources before comparing with the fixture or engine. Distinguish published figures,
derived amounts and calculator conventions. Record unresolved evidence gaps in Linear with
the scenario ID, an owner and a next step. Keep observed engine values explicitly labelled
when an open discrepancy needs to remain reproducible.

Tax-domain baselines, test-skip baselines and advisory allowlists are shrink-only. Reduce
entries in the same PR that removes the debt. Temporary advisory renewals require explicit
maintainer approval and fresh evidence. Preserve validation and assertions when fixing failures.
Avoid blanket retries, arbitrary sleeps or relaxed expectations.

### Director Intelligence

The [Director financial references](../../src/test/directorReferenceFixtures/README.md) use
TypeScript fixtures in a separate directory from PAYE JSON. The reference Jest suite
(`src/store/__tests__/directorReferenceScenarios.test.ts`) submits cases A, B and C through the
production store and live strategy comparison. It asserts independently verified amounts
exactly and rejects unknown or missing fields and non-finite values. Negative controls
exercise these assertions on submitted results. Case C also exercises the production cash
helper with submitted figures.

The Director browser spec uses the shared inputs for A's annual strategy comparison and C's
committed-cash journey, including draft handling, reserve wiring and a zero-cash boundary.
Cases D and E are manual references for loss with prior reserves and split first accounts. The
reference guide records their product limits and owners. For case B's four rounding
discrepancies, the suite pins observed engine amounts separately and retains the corresponding
independent figures for the decision in [JGF-30](https://linear.app/jgf-projects/issue/JGF-30).

## HMRC Verification

`src/lib/__tests__/taxCalculator.verification.test.ts` runs every JSON file in
`src/test/payeVerificationFixtures/` as a PAYE suite. The loader and runner reject invalid
expectations and results. Keep each scenario's derivation in the
[PAYE fixture source index](../../src/test/payeVerificationFixtures/README.md).
`taxCalculator.hmrcVerification.test.ts` and the other TypeScript rule suites supply
additional explicit amounts, mechanics and boundary checks.

The historical PAYE JSON covers selected Scottish cases from 2023–24 through 2025–26,
including the Month 1 cutoff pairs delivered by [PR #199](https://github.com/jarrydaubert/payetax/pull/199)
and [PR #200](https://github.com/jarrydaubert/payetax/pull/200). The 2026–27 JSON portfolio covers
representative rUK and Scottish cases, including salary sacrifice and net pay. Historical
non-Scottish JSON and exhaustive year/band-edge permutations are outside the representative
acceptance in [JGF-69](https://linear.app/jgf-projects/issue/JGF-69). The TypeScript suite
includes selected historical rUK amounts and Welsh/rUK parity. Relief at source remains
deferred under [JGF-103](https://linear.app/jgf-projects/issue/JGF-103).

`e2e/calculator-critical.spec.ts` covers submitted PAYE amounts and pension methods.
`e2e/payslip-regression.spec.ts` checks period-specific amounts and rounding in the breakdown
table. Both run under `bun run test:e2e:smoke`.

## Rounding And Threshold Policy

Monthly PAYE can mask a small change to an annual threshold. When changing a threshold, pin
its boundary directly, for example with the marriage allowance or HICBC threshold pairs.
Explain differences between published annual examples and monthly-annualised estimates.

Assert exact pence where the fixture contract calls for exact amounts. For currency comparisons
using Jest's approximate matcher, use `toBeCloseTo(expected, 2)` and explain any separately
defined tolerance. Ground payroll National Insurance and the director annual earnings-period
calculation in their own published thresholds. Where the difference matters, assert it
explicitly.

## Commands

```bash
bun install --frozen-lockfile
bun run check:repo          # Lint, typechecks, contracts, drift and test hygiene
bun run test:no-coverage    # Jest without coverage thresholds
bun run test:e2e:smoke      # Selected Chromium smoke, PAYE, Director and payslip specs
bun run test:quick          # Jest without coverage plus Chromium smoke
bun run test:ci             # Jest with coverage thresholds
bun run test:e2e            # Full Playwright across desktop Chromium/WebKit and mobile Chrome/Safari
bun run test:full           # Coverage Jest plus full Playwright
bun run build:ci            # Production build for local and CI checks
bun run audit:deps          # Dependency advisory check
```

Start with the affected Jest path or Playwright spec. For meaningful code changes, record
`check:repo` and `build:ci` evidence. Use `test:full` for broad calculation, browser,
route or refactor work. Follow [AGENTS.md](../../AGENTS.md) for calculation changes and
the [frontend verification skill](../../.claude/skills/verify-frontend-change/SKILL.md) for UI
changes. Run the dependency advisory check when dependencies change.

`check:repo` checks the environment and analytics contracts. For the base-aware version
guard, use `bun run check-version --base origin/main` after fetching the target branch. See
[Operations](OPERATIONS.md#version-policy-and-tagging) for the version policy and release evidence.

`bun run harness:local` runs the repo checks, quick tests and build. Use `bun run build:release`
when testing Sentry source maps. The legacy release helpers and templates have their own owner in
[JGF-95](https://linear.app/jgf-projects/issue/JGF-95).

## CI And Repo Quality

The [Protect main ruleset](https://github.com/jarrydaubert/payetax/rules/17169482) requires
`CI` and an up-to-date branch. Confirm the active ruleset before asserting merge requirements.
CodeQL runs separately.

- The required `CI` job guards lockfiles, tracked environment files and secrets, installs
  from the frozen lockfile, and runs `check:repo`, coverage Jest, a production build, the
  financial browser step and `audit:deps`.
- The financial step runs two existing `@ci-financial` journeys against that build in desktop
  Chromium. The PAYE journey checks submitted Scottish results, recalculation and Reset.
  Director case A checks the recruiter strategy comparison. The step uses one worker, zero
  retries, requires two first-attempt passes and keeps diagnostics on failure.
- The wider advisory `E2E critical (non-blocking)` job runs `test:e2e:critical:ci` in
  Chromium, including monetary input interaction and trusted touch-pan. The pan test uses
  Chromium DevTools touch events. Shared WebKit interaction coverage exercises taps and amount
  replacement. MC-01 acceptance also needs repeated production-build WebKit/Mobile Safari
  runs, recording source identity, browser version, repeat count, workers and outcomes.
- The full Playwright suite covers broader desktop behaviour and focused mobile paths. Use it
  for changes that warrant wider browser evidence.

### Coverage Policy

Coverage thresholds are enforced by `test:ci` and defined in
[`jest.config.js`](../../jest.config.js). The calculator and period helpers have stricter
thresholds. Add assertions for named regression risks instead of optimising for a percentage.

### Skip And Todo Policy

Keep expected skip/todo debt at zero. Adding a skip or todo requires explicit approval, a
reason for E2E skips and a linked issue tag for debt. Committed focused tests (`.only`) and
commented-out assertions are prohibited. Run `bun run check:test-skips` to check the
guardrails defined in `scripts/check-test-skips.ts` and `scripts/test-debt-allowlist.ts`.

### Tax-Domain Drift Controls

- `bun run check:tax-imports` enforces the public `@/lib/tax` boundary. Its baseline records
  existing direct internals imports down to their bindings.
- `bun run check:tax-facts` reports likely copied rates, thresholds and years. It distinguishes
  baseline findings from additions and lists approved locations and exceptions, including
  verification fixtures, dated posts and marked official quotations. Current CI uses report
  mode. `bun run check:tax-facts:strict` fails on findings above baseline.
- `check:rate-freshness` verifies recency of the current policy's source check. `blog:audit`
  checks editorial and frontmatter quality. The calculation tests verify results.

Apply the [shrink-only policy](#calculation-verification-model) to the tax-domain baselines.

`bun run test:metrics` prints the test inventory and available run and coverage summaries.
`bun run clean:test` and `bun run test:e2e:clear` clear local test artifacts.

## Manual Evidence

For UI changes, follow the frontend skill. Run the app locally and interact with the affected
journey. Check relevant desktop and mobile states and the console. Attach the appropriate
before/after evidence to the PR. For changes at provider or observability boundaries, record
controlled email delivery or monitoring confirmation on the approved deployment as appropriate.

Run Lighthouse only where it answers a performance or accessibility question. Use a clean
browser context, run at least two comparable passes and compare medians. Treat
extension-influenced runs as non-comparable.

See [Operations](OPERATIONS.md) for release checks, [API and abuse controls](API_AND_ABUSE_CONTROLS.md)
for API assurance and [Sentry logging](SENTRY_LOGGING.md) for monitoring evidence.
