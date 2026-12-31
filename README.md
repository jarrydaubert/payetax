# PayeTax

PayeTax helps people in the UK understand their pay, their tax and the money they have to work with.

## What you can do with PayeTax

**[Calculate your take-home pay](https://payetax.co.uk/#tax-calculator)**

See what reaches your bank account and what comes off your pay. Try a pay rise or a different tax code, then compare the results across pay periods. We want finding the answer to feel intuitive and enjoyable, even when the rules get complicated. [Explore the other tax tools](https://payetax.co.uk/tools).

**[Read TaxInsights](https://payetax.co.uk/blog)**

Our British publication explores tax, money and work. Why might getting paid early for Christmas matter? What happens to a pay rise between your employer's letter and your bank account? We follow the money, explain the rules and enjoy the occasional absurdity along the way.

**[Explore Director Intelligence](https://payetax.co.uk/tools/director-guide)**

Compare salary and dividends, plan this month's company cash and find out which records to check for figures and deadlines. Director Intelligence helps limited-company directors understand their finances and obligations without an accounting background.

## What to expect from an estimate

The main calculator models steady pay. Payroll timing, benefits and employer-specific deductions can make your payslip different. For pension contributions, choose **salary sacrifice** or **net pay** to match your scheme. **Relief at source** needs a separate calculation. [Check how your workplace pension works](https://www.gov.uk/workplace-pensions/managing-your-pension).

PayeTax provides estimates and general guidance. For decisions about your own circumstances, check your records and seek professional advice where needed.

## Where we're heading

We want people to understand why a figure changed, enjoy reading about the rules behind it and know what to check next. Keeping PayeTax accurate and dependable is ongoing work. We choose improvements, expansion and commercial opportunities on their merits and our ability to maintain them.

## Built with care

PayeTax is independently built and maintained, with public source code. Calculations use explicit tax policies and deterministic rules. Tests include hand-derived PAYE fixtures, checks for input and result behaviour, and browser journeys. Each layer provides different evidence; none is a promise that every payslip will match.

If you are curious about the working, start with the [testing guide](docs/guides/TESTING.md). Contributions should follow [AGENTS.md](AGENTS.md), including independent review and proportionate verification.

## How we check the figures

- **Calculation and browser checks.** Hand-derived PAYE fixtures check representative calculations against official sources. Selected browser cases check the figures shown after users submit inputs. See [HMRC verification](docs/guides/TESTING.md#hmrc-verification).
- **Independence comes from the source, not the author.** The Class 1 category B rate was once recorded as 5% in both the rate table and its hand-anchored test, so the suite passed. Re-verifying against HMRC's published employer tables corrected it to 1.85% (noted in [`taxRates.ts`](src/constants/taxRates.ts)). An expectation written from the same misreading is not independent.
- **Some errors are invisible to the obvious assertion.** Annual thresholds are applied through monthly payroll, so a small drift in a band threshold can leave income tax unchanged. Boundary pairs, such as marriage allowance at £50,270 and £50,271, guard thresholds directly. See the [rounding and threshold policy](docs/guides/TESTING.md#rounding-and-threshold-policy).
- **Fixture provenance.** The [PAYE source index](src/test/payeVerificationFixtures/README.md) records sources and working by scenario. The [fixture standard](docs/guides/TESTING.md#calculation-verification-model) describes how to review the expectations independently.

## Run it locally

PayeTax uses Next.js, React and TypeScript, with Bun for dependencies and scripts. Use the Bun version declared in `package.json`.

```bash
bun install --frozen-lockfile
bun run dev
```

Open [localhost:3000](http://localhost:3000). See the [operations guide](docs/guides/OPERATIONS.md) for environment setup, email and other service configuration, and release procedures. Keep real credentials in ignored local environment files or deployment settings.

Useful checks:

```bash
bun run check:repo
bun run test:no-coverage
bun run build:ci
```

Jest covers calculation and component behaviour; Playwright covers browser journeys. The [testing guide](docs/guides/TESTING.md) explains which checks to run for your change. Production-facing changes follow the [version and tagging policy](docs/guides/OPERATIONS.md#version-policy-and-tagging).

## Find your way around

- [PayeTax in Linear](https://linear.app/jgf-projects/project/payetax-ecec16170865) — planned work, priorities, dependencies and progress (workspace access required).
- [Work management](docs/guides/WORK_MANAGEMENT.md) — shared Ready/Done, independent review and public PR evidence.
- [System overview](docs/guides/SYSTEM_OVERVIEW.md) — architecture, calculation owners and preserved contracts.
- [Product direction](docs/business/PRODUCT_DIRECTION.md) — what PayeTax aims to help people do.
- [Documentation map](docs/README.md) — where guidance lives and how it stays useful.
- [Editorial voice](docs/blog/VOICE_AND_STYLE.md) — clear, helpful writing without losing important qualifications.
- [API and abuse controls](docs/guides/API_AND_ABUSE_CONTROLS.md) — results-email routes and operational safeguards.
