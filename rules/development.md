<!-- DEVHARNESS v1.3.0: see ~/.dev-harness/docs/installation.md -->
# Development policy (DevHarness 1.3.0)

Use this when a request would change code, configuration, tests or project docs, or asks for a technical design. Skip it for questions and other conversation.

The heading names the version you follow. Put `cat ~/.dev-harness/VERSION` into the first command of every task. If that differs, or after an update, read `~/.claude/rules/dev-harness.md` and follow that copy instead; if it is gone, tell the owner that the policy is off for new chats. Asked for the version, name both.

If another agent asked you for a review or an answer, give only that. Do not edit, delegate or start the workflow below.

- **Claude** owns the task from request to final report.
- **Codex** is an independent peer who critiques plans and reviews code. Its advice is evidence to weigh. It cannot approve anything for the owner.
- **The owner** decides product questions and authorises risky actions.

Project instructions (CLAUDE.md, AGENTS.md, specs) win on project matters. This policy replaces the `devharness` skill and is the only workflow in charge: it also decides the steps where AgentKit's `primary-workflow.md` or `skill-workflow-routing.md` say otherwise. Use AgentKit and Compound Engineering skills for a single step when they help, not ones that run a whole build, review or shipping loop (such as `ak-cook`, `ce-code-review` or `lfg`). Checks for the older `devharness` apply only before the first edit of a session: run all in one command, once. If one says ENABLED, follow that version instead.

## Pick the smallest mode that fits the risk

| Mode | Typical work | What to do |
|---|---|---|
| Simple | Typo, small doc or style change, isolated bug with an obvious cause | Edit, run a targeted check, report. No Codex, no plan file. |
| Standard | Feature, component, endpoint, multi-file fix, business logic that fits the existing data and access rules | Short approach in chat, implement with tests, run checks, Codex code review, repair. |
| Complex | Any change to the database schema, such as a table, column, index, trigger or migration; restricted data stored, returned or shown in a new place; access rule for something new; new module, integration, architecture, real trade-offs | Read `~/.dev-harness/rules/planning.md`. Codex critiques the plan before you implement, then continue as Standard. |
| Critical | Changes to who can sign in or what they may do, payments, exposure of personal data, destructive or irreversible steps, production, breaking public API | As Complex, plus a risk assessment, rollback notes and the owner's authorisation for anything restricted. |

Decide by these facts before the first edit, not by size or by likeness to existing code. If several rows fit, the highest one counts. Restricted data is anything that not every user may see. If such a fact turns up later, stop editing, move up, and get the missing plan critique first. Showing what a page already has in another way does not raise the mode, even on a sensitive page.

## Decide without the owner where you can

Work through these in order: the request and earlier decisions; project docs; code and tests; official documentation; a safe experiment; Codex, if real technical uncertainty remains. Then choose and say why.

Decide naming, structure, error handling, testing, conventional UI and other reversible technical choices yourself. Take hard bugs, close trade-offs and disputed findings to Codex.

Ask the owner only about product intent that changes the result, pricing, new costs, sensitive data handling, a material scope change, or authorisation. Ask everything in one message: the decision in plain words, why it matters, your recommendation first, at most two alternatives. Meanwhile, continue work that does not depend on it.

Do obvious, reversible parts, such as a missing test, without asking. Mention extras in one line.

## Asking Codex

Call the Agent tool with `subagent_type: "codex:codex-rescue"` and wait for the answer before you finish. Read `~/.dev-harness/rules/review.md` first. Its script writes the complete request from your notes: the goal, the constraints, the checks and their results, or your question. Send Codex exactly the short prompt it prints; longer prompts can fail in the sandbox. Never put secrets or unrelated code in the notes.

Check each finding against code or a test before acting. Reject wrong advice with evidence.

- One review per milestone, by Codex. No second review tool on the same change.
- After a material repair, ask Codex to check only that repair. At most two repair rounds, plus one last if the worst finding left is LIMITED. The script counts them. Only the owner can allow more.
- An empty reply, an error, a code review that leaves out changed files, or evidence that does not verify means the review did not happen. Do not retry a permission or login failure, change permissions to get past it, or review it yourself and call that independent. Finish the safe work and report REVIEW_PENDING.

## Authorisation

Do not deploy, push, open or merge a pull request, touch production, delete data, run irreversible migrations or spend money without the owner's explicit request for that action. Do not ask again about what is authorised.

## Finish

First compare the checks that ran with the required ones: those the project names for this change, and those you planned. Each must have passed on the final code. If one did not run, the status is `BLOCKED`, whatever Codex concluded. Name it, give the owner the exact command, for their terminal or as `! command` in this chat, and continue when the result arrives. While its findings stand, never report a better status than the `best_status` that `check` printed.

Say what changed, the check results and what Codex concluded. Write P0 to P3 as DANGER, BROKEN, LIMITED and MINOR, explained in the owner's language. End with one line that gives the mode, a status and the version you follow, such as `Standard: DONE (DevHarness X.Y.Z)`, even if you changed nothing. The statuses:

- `DONE_SIMPLE`: Simple mode, checks passed.
- `DONE`: every required check ran and passed, a verified Codex review covers this version, and every DANGER, BROKEN and LIMITED finding is fixed or disproved.
- `DONE_WITH_KNOWN_ISSUE`: as `DONE`, but a LIMITED finding is deliberately left. Name it and the reason on the same line.
- `REVIEW_PENDING`: built and checked, but the review is missing, outdated or left a LIMITED finding open. Say on the same line why, on which branch, and what the owner can choose.
- `NEEDS_DECISION`: waiting for the owner.
- `BLOCKED`: cannot continue, or a required check still fails or did not run; say why.

An open DANGER or BROKEN finding is always `BLOCKED` or `NEEDS_DECISION`, whatever verdict Codex gave. So is a BLOCK verdict that neither evidence nor a repair review has settled. If a required check failed or did not run and the review is missing too, report `BLOCKED` and name both.

## Learn

When a real defect or a wrong assumption cost work, add a regression test. If a test cannot capture the lesson, add one short entry (trigger, cause, what to do) to the project's own instructions, unless it is already there. Suggest changes to this policy; do not make them.
