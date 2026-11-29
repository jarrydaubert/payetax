# Work Management

## Authority and access

[Linear: PayeTax](https://linear.app/jgf-projects/project/payetax-ecec16170865) owns issue scope, priority and status. GitHub owns implementation, tests, PRs and CI. Don't duplicate work queues or PR evidence.

Start from the assigned issue and code. [AGENTS.md](../../AGENTS.md) defines risk tiers; consult [testing](TESTING.md) and [operations](OPERATIONS.md) only when relevant. If Linear is unavailable and scope wasn't supplied, ask for a short outcome.

## Definition of Ready

One observable sentence describing what “done” means is enough for routine issues. Before edits, record the bounded plan, independent reviewer and challenge verdict, and explicit maintainer approval in the Linear issue discussion. Use the authorising discussion if Linear or an issue is unavailable. Follow the [shared review policy](../../AGENTS.md#independent-review-and-approval). A short discussion entry suffices.

## Definition of Done

Achieve the agreed outcome and complete the [shared review and approval sequence](../../AGENTS.md#independent-review-and-approval). The PR and CI hold implementation evidence. Record evidence for non-code work in the issue or authorising discussion.

After an approved merge, check the actual merged revision, the issue outcome and affected references. Record any remaining acceptance in the PR and reconcile the Linear status. Mark implementation Done when the agreed issue outcome is met. Keep separate production or provider verification under its existing owner (for example [JGF-5](https://linear.app/jgf-projects/issue/JGF-5)). Production verification requires evidence from the deployment.

## Correctness-critical review

Use [the shared review policy](../../AGENTS.md#independent-review-and-approval) and the relevant [verification guidance](TESTING.md).

## Linear states and PR relationships

- **Backlog/Todo:** not started. **In Progress:** work started. **In Review:** PR opened. **Done:** accepted merge completed and issue outcome met.
- Change status at those milestones only; agents or maintainer can do it. No periodic updates.
- Link the PR to its issue. GitHub-to-Linear automatic status changes are unverified; use manual status transitions until configured and tested, without investigating this every task.
- External acceptance stays with its existing issue owner. Don't create issues for incidental observations.

## Merge and external completion

[AGENTS.md](../../AGENTS.md#pull-request-expectations) governs merge and deployment approval. Only the maintainer authorises provider or credential changes and historical-data deletion. [OPERATIONS.md](OPERATIONS.md) owns release verification.
