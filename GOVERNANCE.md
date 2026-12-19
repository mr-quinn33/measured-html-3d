# Who decides

This project serves authors handing a measured scene to a reviewer who can open one offline page. The repository owner has final responsibility for scope, access, licensing decisions, moderation and release approval. A maintainer is a person explicitly delegated a scope by the owner. In the absence of a delegation, the owner reviews that scope. No backup is assumed.

## Boundaries

| Class | Review and support |
| --- | --- |
| Core | Skill, authoring API, CLI, bundled viewer, reference examples and GLB writer. Maintainer reproduces regressions and checks offline behavior. |
| Supported adapter | Requires a named volunteer, declared target versions, import fixtures and repeatable tests accepted by the owner. None appointed. |
| Experiment | Clearly marked trial with limits and an exit decision. Keep it out of the default path and compatibility promises. |
| Community contribution | External recipes and forks stay with their authors. A merged change inherits its destination's class after review. |

## Decisions

Start with [support](SUPPORT.md). A scoped maintainer reviews small changes against tests, accessibility and docs. Seek an independent review for sensitive changes. For a new dependency, compatibility change or dispute, describe alternatives, tradeoffs, migration and reversal before coding. Invite affected users to comment on a sanitized proposal. Record the owner's resolution and rationale in the review and keep lasting decisions in [the decision log](docs/decisions/README.md). Silence leaves the proposal pending.

Disclose sponsorship, paid work and other interests relevant to a decision before review. Recuse from decisions benefiting yourself. Escalate conflicts to an uninvolved maintainer or owner. When none is available, pause discretionary approval pending independent review. Contributions confer no purchase of priority or authority.

Maintainers moderate project spaces. They can hide sensitive material, lock disruptive conversations and seek owner access restrictions. Preserve minimal private evidence, explain the rule and allow an appeal to an uninvolved reviewer where available. Use platform reporting for abuse involving the owner. Do not post allegations or private evidence publicly.

## Continuity

A designated backup reproduces checks, tracks outstanding reports privately and can coordinate a hold during absence. Release and administrative rights require separate explicit grants. If a handoff is missed, ask for availability on the existing project thread without personal details. Check delegated coverage and pause affected approvals if no authorized replacement is available. On return or succession, inventory pending reviews, advisories, access and release hashes. The owner confirms a willing successor, grants minimum rights, removes obsolete access, rotates shared credentials if any and records the new scope. Inactivity alone transfers no authority.
