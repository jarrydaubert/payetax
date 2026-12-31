# AGENTS.md: PayeTax

The authoritative repository guidance for Codex, Claude Code and contributors. Keep shared rules here; `CLAUDE.md` only imports this file. Task commands and skills below must follow this contract.

## What This Is

PayeTax helps people in the UK understand pay, tax and money. Its three pillars are an accurate, intuitive and enjoyable pay and tax calculator, TaxInsights (a British publication about tax, money and work) and Director Intelligence (a guide to finances, records and obligations for limited-company directors). See [product direction](docs/business/PRODUCT_DIRECTION.md).

It is not a commercial growth site. Keep the product useful, accurate, and simple.

## Read First

1. Open the assigned issue in the [PayeTax Linear project](https://linear.app/jgf-projects/project/payetax-ecec16170865).
2. Inspect the affected code and tests, then consult only relevant guides: [work management](docs/guides/WORK_MANAGEMENT.md), [testing](docs/guides/TESTING.md), [operations](docs/guides/OPERATIONS.md), [product direction](docs/business/PRODUCT_DIRECTION.md), or [blog](docs/blog/README.md).
3. If Linear is unavailable and scope was not supplied, ask for a brief outcome. Dated reports are historical; check statutory claims against primary sources.

## Engineering Approach

Use proportionate engineering: prefer the simplest complete, maintainable solution that meets the requirements. Follow established patterns and avoid speculative abstractions, dependencies, infrastructure or unrelated refactoring.

Before editing, inspect Git state, project guidance and affected code. Work on an appropriate branch without disturbing unrelated changes. Default to one active implementation. Parallel work needs genuinely independent scope and review capacity.

Define the necessary outcome and observable acceptance. For affected functionality, establish its purpose and trace the normal entry point through to each consequential output. Identify the single authoritative owner of each rule, calculation and state transition. Trace relevant failures and state boundaries, including draft, submitted and persisted data where applicable. Consider reuse or removal before adding components. A justified no-change outcome is valid.

For bug fixes, reproduce the reported symptom before selecting a fix. If you cannot reproduce it, say so and label the change a suspected correction. Describe a fix as confirmed only after verifying it against the reproduced symptom.

Implement the change, verify the relevant behaviour with tests and direct inspection where appropriate, and update documentation only when necessary. Commit and push only when requested (including when needed to open a requested PR).

When GitHub CLI (`gh`) is available and authenticated, use it for GitHub operations where appropriate; never print authentication tokens. Report relevant PR and check links, and leave ongoing CI monitoring to the maintainer unless requested.

Tax correctness, security, privacy, user-data integrity and evidence-backed public claims take priority. Reconcile new verified risks with Linear's agreed implementation order; a historical audit severity alone does not establish a new delivery queue.

Match verification effort to risk. Ground consequential expectations independently of the implementation being tested, using primary sources, agreed contracts or invariants as appropriate. Derive financial and business-rule expectations before coding where practical. Exercise relevant boundaries and failure paths, and explore affected user journeys directly where applicable. Establish what evidence would disprove the expected behaviour.

Fix the cause of in-scope failures and preserve tests, validation and CI. Changes to safeguards require explicit maintainer approval and independent review.

## Scope Guardrails

- Keep the main calculator, tools, Director Intelligence, blog, email-results, PWA, GA4, Sentry, Brevo API email, and Upstash-backed rate limiting.
- Do not reintroduce growth page families, competitor-style SEO pages, partner lead capture, or mailing-list plumbing unless explicitly requested.
- Keep existing Vercel Web Analytics, Vercel Speed Insights and consent-based GA4; do not add analytics vendors unless explicitly requested.
- Do not reintroduce the feedback feature or external issue-tracker integrations unless explicitly requested.
- Do not invent tax behaviour, provider support, production status, usage metrics, or security controls.
- Never commit secrets, tokens, raw calculator inputs, unredacted analytics payloads or personal data — in fixtures, logs or evidence.

## Commands

```bash
bun install --frozen-lockfile
bun run check:repo
bun run test:no-coverage
bun run build:ci
bun run audit:deps
```

Use the smallest relevant check while developing, then run `bun run check:repo` and `bun run build:ci` before committing broad changes. Use `bun run build:release` only when validating release behaviour that needs Sentry source maps.

## Verification And Agent Workflows

Use existing scripts and bounded tasks with explicit stop conditions. Slash commands, loops and scheduling features depend on the client; they are not repository commands or merge permission.

- **Verification:** for any UI change, use the `verify-frontend-change` skill (`.claude/skills/verify-frontend-change/SKILL.md`). Do not report UI work done on a successful edit alone.
- **Tax correctness:** for changes to calculation logic or expected tax outputs, run `bun run test:no-coverage` (including the hand-derived independent PAYE fixtures in `src/test/payeVerificationFixtures/`) **and** `bun run test:e2e:smoke` for browser/result regression. Derive expectations independently using current primary official sources and the relevant tax year, region, pay basis and rounding. A focused development check is `bun run test:no-coverage --runTestsByPath src/lib/__tests__/taxCalculator.verification.test.ts`; it does not replace the broader checks required for a completed calculation change.
- **PR follow-up:** address in-scope findings and failing checks, then stop for maintainer review; never merge or enable auto-merge as a loop stop condition.
- **Upkeep:** when requested, run `bun run check:rate-freshness` and `bun run audit:deps`; report findings without automatically upgrading or merging dependencies.

See `.claude/commands/README.md` for the checked-in workflow inventory and client-loading notes. Use only skills actually available in the session; do not assume removed or personal installations exist.

## CI And Repo Quality

The repo follows a lean AI-assisted quality standard:

**AI-assisted code is allowed. Unverified AI-assisted code is not.**

The hard gate should stay small and deterministic:

- install from lockfile
- lint and repo checks
- typecheck
- tests where configured
- production build

Do not add visual-regression, Lighthouse, flake-audit, governance, release, or marketing-audit workflows by default.

## Environment

Use `.env.template` as the source of local env names. Never commit `.env.local`.

Production secrets belong in Vercel project settings:

- Brevo API values for email-results flows
- Upstash Redis for distributed rate limiting
- Sentry values for monitoring and source maps
- GA4 measurement id for basic analytics

If a Vercel CLI command cannot retrieve project settings, follow `docs/guides/OPERATIONS.md`; do not relink a project or change remote settings without explicit authorisation.

## Editing Rules

- Prefer existing patterns in `src/`, `scripts/`, and `docs/`.
- Edit source files, not generated output, unless the repo clearly treats the file as committed source.
- Keep docs aligned with code in the same change.
- For production-facing PRs, bump `package.json` using the [SemVer policy](docs/guides/OPERATIONS.md#version-policy-and-tagging) and state the category in the PR. Run `bun run check-version --base origin/main` after fetching `main`; cache names are independent of app versions.
- Keep evergreen docs useful and stable; put dated run evidence in PRs or `docs/reports/*`.
- The PR, diff and CI are the normal record. Do not create separate evidence reports, hashes or Linear completion narratives by default; attach specialist evidence only when it materially helps review, without exposing sensitive data.
- Verify commands before claiming they pass.
- When touching frontend UI, inspect and interact with the changed route locally as required by the verification skill; report blocked checks rather than claiming completion.
- For email, privacy, security, and tax claims, confirm the implementation before changing wording.

## Current Public Surface

- Main PAYE calculator
- Tax tools hub and tool pages
- Director Intelligence calculator
- Blog and category pages
- About, privacy, compliance, install
- API routes for sending results and operational rate-limit health

## Independent Review And Approval

Every ticket requires an independent challenge of the evidence, assumptions and plan before implementation, and independent review of the delivered work. Use a separate review context. Claude reviews Codex-led work. Use another model for Claude-led work. Resolve material objections and obtain explicit maintainer approval of the bounded plan before editing. Seek approval for material scope changes and re-review substantive fixes.

Both reviews examine purpose, rule and state authority, affected execution paths and independent evidence in proportion to risk. Use the same sequence for non-code work with evidence appropriate to the outcome. Domain guides specify what their reviews cover.

Review and verification depth follow the affected paths and behaviour:

- **Tier 1 — deeper review and verification:** executable tax/Director calculations, rates, financial outputs, user-input validation, APIs/email, security/privacy, storage, Sentry/analytics, dependencies and release/CI/deployment controls. These include `src/lib/tax/**`, `src/constants/taxRates.ts`, financial stores, `src/lib/security/**`, `src/lib/validation/**`, `src/app/api/**`, `src/lib/sentry*`, `.github/workflows/**`, `vercel.json` and related owners. Changes to published tax/financial/legal facts are also Tier 1 regardless of path.
- **Tier 2 — brief review and relevant checks:** routine docs, non-statutory copy, styling and layout. Comment-only edits in protected source files are Tier 2 only when they cannot change behaviour, config, tests or consequential factual claims. Mixed-scope work is Tier 1.

Changed financial results need independently grounded test expectations. Reuse existing verified fixtures where adequate.

## Pull Request Expectations

Open a focused PR with changes, checks and meaningful limitations. Use the existing Codex PR review bot alongside independent review and CI. Before merge, confirm the reviewed refs cover the final substantive changes, verify current checks and resolve material findings. Request bot re-review when its result is stale after substantive changes.

Stop for explicit maintainer merge approval and never enable auto-merge. Production deployment requires separate explicit maintainer approval under [Operations](docs/guides/OPERATIONS.md#normal-change-flow).
