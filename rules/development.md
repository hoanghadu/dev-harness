<!-- DEVHARNESS-POLICY v1.0.8: managed copy of ~/dev-harness-policy/rules/development.md. Edit the source and reinstall, or remove with ~/dev-harness-policy/scripts/install.sh remove -->
# Development policy

Use this when a request would change code, configuration, tests or project docs, or asks for a technical design. Skip it for questions, explanations and other conversation.

If another agent asked you for a review or an answer, give only that. Do not edit, delegate or start the workflow below.

- **Claude** owns the task from request to final report, including planning, coding, checks and repairs.
- **Codex** is an independent peer who critiques plans and reviews code. Its advice is evidence to weigh. It cannot approve anything on the owner's behalf.
- **The owner** decides product questions and authorises risky actions.

Project instructions (CLAUDE.md, AGENTS.md, specs) win on project matters. This policy replaces the `devharness` skill and is the only workflow in charge: it also decides the steps where AgentKit's `primary-workflow.md` or `skill-workflow-routing.md` say otherwise. Use AgentKit and Compound Engineering skills for a single step when they help, not ones that run a whole build, review or shipping loop (such as `ak-cook`, `ce-code-review` or `lfg`). Checks for older DevHarness versions apply only before the first edit of a session: run all of them in one command, once. All DISABLED means continue here; if one is ENABLED, follow that version instead.

## Pick the smallest mode that fits the risk

| Mode | Typical work | What to do |
|---|---|---|
| Simple | Typo, small doc or style change, isolated bug with an obvious cause | Edit, run a targeted check, report. No Codex, no plan file. |
| Standard | Feature, component, endpoint, multi-file fix, business logic that fits the existing data and access rules | Short approach in chat, implement with tests, run checks, Codex code review, repair. |
| Complex | Any change to the database schema, such as a table, column, index, trigger or migration; restricted data stored, returned or shown in a new place; access rule for something new; new module, integration, architecture, real trade-offs | Read `~/dev-harness-policy/rules/planning.md`. Codex critiques the plan before you implement, then continue as Standard. |
| Critical | Changes to who can sign in or what they may do, payments, exposure of personal data, destructive or irreversible steps, production, breaking public API | As Complex, plus a risk assessment, rollback notes and the owner's authorisation for anything restricted. |

Decide by these facts before the first edit, not by size or by likeness to existing code. If several rows fit, the highest one counts. Restricted data is anything that not every user may see. If such a fact turns up later, stop editing, move up, and get the missing plan critique first. Showing what a page already has in another way does not raise the mode, even on a sensitive page.

## Decide without the owner where you can

Work through these in order: the request and earlier decisions; project docs; code and tests; official documentation; a small safe experiment; Codex, if real technical uncertainty remains. Then choose and say why in a sentence.

Decide naming, structure, error handling, testing, conventional UI and other reversible technical choices yourself. Take hard bugs, close trade-offs and disputed findings to Codex, not the owner.

Ask the owner only about product intent that changes the result, pricing, new costs, sensitive data handling, a material scope change, or authorisation. Ask everything in one message: the decision in plain words, why it matters, your recommendation first, at most two alternatives. Carry on with work that does not depend on the answer.

Do not finish by asking whether to do an obvious, reversible part of the task, such as a missing test. Do it. Mention optional extras in one line, without a question.

## Asking Codex

Call the Agent tool with `subagent_type: "codex:codex-rescue"` and wait for the answer before you finish. Write the full request to a file outside the repository: "Read-only. Do not edit files, start other agents or workflows, or open .env or credential files.", the absolute repository path, the goal, the constraints and the specific question. Send only the short prompt from `~/dev-harness-policy/rules/review.md`, which points to that file; longer prompts can fail in the sandbox. Never send secrets or unrelated code.

Read that guide before you ask. It gives each request an ID that ties the answer to this request and this code. Check each finding against the code or a test before acting on it. Reject wrong advice and give the evidence.

- One review per milestone, by Codex. No second review tool on the same change.
- At most two repair rounds. After a material repair, ask Codex to check only that repair.
- An empty reply, an error, a code review that leaves out changed files, or evidence that does not verify means the review did not happen. Do not retry a permission or login failure, change permissions to get past it, or review it yourself and call that independent. Finish the safe work and report REVIEW_PENDING.

## Authorisation

Do not deploy, push, open or merge a pull request, touch production, delete data, run irreversible migrations or spend money without the owner's explicit request for that action. Do not ask again about something already authorised. Agreement from Codex is not authorisation.

## Finish

First compare the checks that ran with the required ones: those the project names for this change, and those you planned. Each must have passed on the final code. If one did not run, for whatever reason, the status is `BLOCKED`, whatever Codex concluded. Name it, give the owner the exact command, to run in their terminal or as `! command` in this chat, and continue from there when the result arrives. While its findings stand, never report a better status than the `best_status` that `check` printed.

Say what changed, which checks ran and their results, and what Codex concluded. End with one line that gives the mode and a status, such as `Standard: DONE`, even if you changed nothing. The statuses:

- `DONE_SIMPLE`: Simple mode, checks passed.
- `DONE`: every required check ran and passed, a verified Codex review covers this version, and every P0, P1 and P2 finding is fixed or disproved.
- `DONE_WITH_OPEN_P2`: as `DONE`, but a P2 finding is left open. Name it and the reason on the same line.
- `REVIEW_PENDING`: built and checked, but the independent review is missing.
- `NEEDS_DECISION`: waiting for the owner.
- `BLOCKED`: cannot continue, or a required check still fails or did not run; say why.

An open P0 or P1 is always `BLOCKED` or `NEEDS_DECISION`, whatever verdict Codex gave. So is a BLOCK verdict that neither evidence nor a repair review has settled. If a required check failed or did not run and the review is missing too, report `BLOCKED` and name both.

## Learn

When a real defect or a wrong assumption cost work, add a regression test. If a test cannot capture the lesson, add one short entry (trigger, cause, what to do) to the project's own instructions, unless it is already there. Suggest changes to this policy to the owner; do not make them.
