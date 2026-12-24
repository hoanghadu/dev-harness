# Planning (Complex and Critical)

## 1. Write a short brief

Keep it in chat, or in the project's plan folder if it has one. Leave out headings that do not apply.

- Objective and what the user gets
- Goals and non-goals
- Constraints and guardrails, with their source
- Assumptions still to check
- Acceptance criteria that a test or an observation can settle
- Risks, how you will verify, how to roll back
- Decisions only the owner can make

Approved requirements stand. Do not reinterpret a business decision.

## 2. Propose

Base the plan on the existing code. List alternatives only where the choice is close.

## 3. Get the critique before implementing

Run `~/dev-harness-policy/scripts/codex-evidence.sh request plan` in the repository. Send Codex the brief, the plan and the relevant file paths, with the opening and closing text it printed, and ask:

> Inspect the code yourself. Find wrong assumptions, missing requirements, security, privacy or data-consistency problems, failure modes, compatibility and performance risks, testing gaps, unnecessary complexity and simpler options. For each finding give severity P0 to P3, evidence with file:line, the failure scenario and a fix. The verdict is PASS, PASS_WITH_MINOR_NOTES, CHANGES_REQUIRED, BLOCK or INCONCLUSIVE.

Before the first edit, run the `check` command it printed and keep its result, as described in review.md. A plan review does not have to name changed files. The fingerprint covers the repository, not a plan that exists only in the chat.

## 4. Reconcile

Mark every material finding ACCEPT, MODIFY, REJECT_WITH_EVIDENCE, DEFER_WITH_REASON or NEEDS_OWNER_DECISION. In the final report, mention only those that changed the plan, were rejected or need the owner.

Go back to Codex only for a material disagreement or a materially changed plan, and send only that part. Three rounds at most, the third only with new evidence.

Stop planning once the criteria are testable, no blocking issue is open and the scope is authorised. Agreement on everything is not required, and neither are extra features.

## 5. If Codex is unavailable

- Complex: reversible work may continue, and ends as REVIEW_PENDING.
- Critical: investigate and prepare, but do not implement the risky part. Report BLOCKED or NEEDS_DECISION.
