# PayeTax product direction

Owner: Product + Engineering

This document is the strategic compass for PayeTax. Use it before audits, backlog planning, product ideas, marketing work, SEO reviews, and agent skill runs.

Planned work, priorities and progress belong in the [PayeTax Linear project](https://linear.app/jgf-projects/project/payetax-ecec16170865). This document owns durable scope decisions and the filter for choosing work; it is not a delivery queue.

## What PayeTax is for

PayeTax helps people in the UK understand pay, tax and money. Three complementary parts serve that purpose.

- **The UK pay and tax calculator** should make understanding take-home pay accurate, intuitive and enjoyable. Show what changed, which assumptions matter and why a payslip might differ from an estimate.
- **TaxInsights** is a British publication about tax, money and work. Give readers a reason to read for pleasure as well as a practical answer when they need one.
- **Director Intelligence** helps limited-company directors without accounting expertise understand their finances, check records and recognise obligations. Give them a way to plan and verify figures as their company changes.

Keeping PayeTax accurate, accessible, private and dependable is an ongoing responsibility. Judge the product by what it does for people. Improvements, expansion, growth and commercial opportunities are deliberate choices. Consider the benefit to users and the work needed to sustain it.

## What We Are Not

PayeTax is not:

- A full personal finance app.
- Payroll software.
- Regulated tax, accounting, legal, or financial advice.
- A generic SaaS funnel with calculator branding.
- A thin programmatic SEO site.
- A chatbot-first tax assistant.
- A generic news feed or a publication driven by search volume.
- A paid product by default.

If an idea needs one of these identities to make sense, it is probably out of scope unless the product direction changes explicitly.

## Understanding pay

Help people make sense of their take-home pay and the details on their payslips.

The strongest future version helps users answer:

- What will my take-home pay be?
- Why does my payslip differ from this estimate?
- What changed when my salary, tax code, pension, student loan, or region changed?
- Which assumptions are driving the result?
- What should I check before trusting a number?

The product should feel calm, credible, fast, and precise. It should earn trust through visible assumptions, source-backed explanations, tested calculations, and honest limits.

### Payroll realities

Explain the details people encounter in real payroll situations:

- cumulative and non-cumulative PAYE
- weekly, fortnightly, four-weekly, monthly, and annual pay periods
- tax code changes and emergency tax
- pension contribution methods
- salary sacrifice
- student loan timing
- Scottish tax differences
- bonus month effects
- director salary and dividend tradeoffs
- payslip variance against calculator estimates

This does not mean building every edge case at once. It means choosing work that makes the calculator more trustworthy in real payroll situations.

## Director Intelligence

Give beginners a useful way to understand their records and obligations without entering figures.
Give experienced directors direct access to scoped estimates and comparisons. Start with the
director’s decision and the evidence needed to answer it, then choose the simplest useful
explanation or calculation.

Keep company cash, accounting profit, taxable profit, distributable reserves and personal income
distinct. Show which company or personal period an estimate covers and which records can establish an
actual balance or deadline. Use shared rules and explicit calculation. Keep accounts and tax
assistance self-service, with minimal data collection and separate approval for new capabilities.

## TaxInsights

A story can stand on its own when it answers a question or satisfies a reader's curiosity about tax, money or work. A calculator link earns its place when it helps the reader take a useful next step.

Our ambition is a publication that combines factual precision and warmth with the occasional dry observation about the absurdities of everyday systems. The [editorial voice guide](../blog/VOICE_AND_STYLE.md) governs how we write and review articles.

- Use UK terminology and spelling. Explain the consequences of a rule in everyday terms.
- Check facts against primary sources. Make assumptions, dates and limits clear.
- Give readers something beyond a restatement of official guidance.
- Choose topics for their value to readers. Avoid padding, keyword stuffing, thin variants and promotional copy.

The homepage and core calculator routes own broad calculator intent. Tool pages serve distinct use cases. TaxInsights can explore the questions behind those tools and the wider world of money and work.

## Technology Direction

The best technology choices are the ones users can feel through accuracy, speed, resilience, and clarity.

Preferred technical posture:

- deterministic calculations at the core
- tax rates and business rules from explicit sources of truth
- small, high-signal regression tests for user-visible outcomes
- fast, accessible UI
- privacy-preserving analytics and forms
- clear module boundaries where they reduce risk
- boring infrastructure where boring is safer

Useful "cool tech" is welcome when it serves the product:

- AI can explain deterministic results, compare scenarios, or turn payroll jargon into plain English.
- AI must not be the source of tax calculations or unsupported advice.
- Automation should improve verification, content quality, observability, or release confidence.
- Visual polish should make complex pay outcomes easier to understand, not merely more decorative.

## AI And Automation Boundary

AI may narrate, summarize, compare, and help users understand calculator output.

AI must not:

- invent tax rules
- override deterministic calculations
- provide personalized regulated advice
- hide uncertainty
- replace source-backed explanations where correctness matters

When AI is used, the calculation remains deterministic and the explanation remains grounded in known inputs, visible assumptions, and checked source material.

## Decision Filter For New Work

Before adding a backlog item, running a skill audit, or planning a feature, ask:

1. Does this improve accuracy, trust, clarity, usefulness, resilience, or maintainability?
2. Does it help someone understand their pay, learn about tax, money or work, or make an informed limited-company decision?
3. Is the target user and pain clear?
4. Can it be tested or verified without hand-waving?
5. Does it preserve privacy and avoid unnecessary data collection?
6. Is it focused enough to ship without becoming a broad platform project?

If the answer is weak, narrow the idea or leave it out.

## Skill And Audit Guidance

When using agent skills for audits or planning, apply this document as the filter.

Examples:

- SEO work should prioritize calculator intent, source-backed trust, crawl/indexing hygiene, and useful supporting content.
- CRO work should reduce confusion around inputs, assumptions, and results before adding persuasion layers.
- Copy work should sound precise, UK-native, and calm rather than hyped.
- Engineering work should protect calculation correctness, privacy, performance, accessibility, and maintainability.
- AI SEO work should reinforce real expertise and citations without pretending PayeTax is a broad tax authority.
- Editorial work should give readers a worthwhile answer, explanation or story, with evidence proportionate to its claims.

## Quality Bar

Better means:

- more accurate edge-case handling
- clearer assumptions
- fewer confusing flows
- faster page loads
- stronger accessibility
- cleaner route intent
- more useful source-backed explanations
- higher confidence tests
- less stale or duplicate content
- less unnecessary complexity

More is not automatically better. A smaller product that users trust beats a larger product that feels vague.

## Default Direction

When in doubt, build toward this sentence:

Help people understand UK pay, tax and money through accurate estimates, engaging explanations and evidence they can check. Start with the question the reader or director needs to answer.

## Protected product and search contracts

Trust has distinct layers: statutory correctness, explainability, independent verification and
discoverability. Passing one does not prove the others. Source-backed explanations and visible
assumptions must agree with deterministic results.

- Do not migrate or consolidate retained salary-page URLs without new matched page/query evidence.
- Protect the £70k article's answer-first, evidence-first pattern; reproduce a concrete defect
  before changing it, rather than optimising a generic SEO or word-count score.
- Preserve the Scottish calculator's distinct annual Income Tax comparison purpose unless an
  explicit product decision changes it.
- Support statutory claims with links to canonical policy, primary sources and reachable fixture
  workings.
- Do not remove retired-route redirects, mass-delete/mass-`noindex` URLs or optimise crawl
  budget without evidence tied to retained canonical pages. An indexed-URL count alone does
  not establish traffic loss, cannibalisation or a crawl crisis.
- Homepage changes with a search-protection gate require the unchanged live baseline and technical
  checks before deployment, then separate post-recrawl measurement against predeclared windows
  and investigation triggers. Missing evidence keeps the gate open; local tests prove neither
  search protection nor production delivery.
- Beginner-guide rewriting remains conditional on post-recrawl matched page/query evidence.
  Do not conflate a justified contextual-link slice with permission for another content overhaul.

Dated evidence lives in the
[search audit](../reports/search-discoverability-evidence-audit-2026-08-23.md) and
[high-value landing-page audit](../reports/high-value-organic-landing-pages-audit-2026-08-23.md).
Their metrics, causal inferences and deployment observations are historical.
