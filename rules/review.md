# Code review and repair

## Ask for the review

Run the project's checks first. Then run

    ~/dev-harness-policy/scripts/codex-evidence.sh request code

It prints a request ID, the changed files Codex has to read, an opening line, a closing instruction and the `check` command to run afterwards. Keep that command: its options must be the same. The purposes are `plan`, `code`, `repair` and `consult`. Add `--repo DIR` if the code is in another folder.

- The change is everything that differs from the last commit. If you have committed work, add `--base main`, or whichever branch or commit it started from.
- Leave out a changed file only for a reason the reviewer can judge: `--skip "FILE=KIND: why"`, where KIND is `generated`, `vendored`, `unrelated` (changed before the task, or by someone else) or `immaterial`. `FOLDER/`, the Git path of a folder, leaves out everything below it. Never leave out a file your task changed because it is inconvenient to review.
- If the command fails, the code cannot be pinned down: fix the cause or report REVIEW_PENDING. Resolve merge conflicts first. A folder that is not a Git repository can be reviewed as an identical copy, committed in a temporary repository.

Write the request to a file outside the repository, for example in `$TMPDIR`. It holds the opening line, then:

- the repository path, and how to see the change (`git diff HEAD`, `git diff --cached` if the staged content differs from the files, `git diff <base>...HEAD`, and every untracked file by name)
- the goal, acceptance criteria and guardrails
- the checks you ran, their results and known limits

then this request, then the closing instruction:

> Review the actual files and diff. Look for incorrect or missing behaviour, reproducible bugs, edge cases, security, privacy, data consistency, regressions, performance, weak tests, needless complexity and changes outside the scope. For each finding give severity, file:line, evidence, the failure scenario, a fix and how to verify it. Keep optional ideas and problems that existed before this change separate as SUGGESTION, without a severity.
>
> P0: data loss, severe security impact or fundamentally wrong. P1: core behaviour wrong, serious regression or significant security issue. P2: real but limited defect, or an important missing test. P3: minor.
>
> The verdict is one of: PASS; PASS_WITH_MINOR_NOTES (only P3 left); CHANGES_REQUIRED (a P1 or P2 caused by this change needs fixing); BLOCK (a P0, or the approach is wrong); INCONCLUSIVE (you could not inspect the change).

Then call `codex:codex-rescue` with this prompt, with ID and FILE filled in:

    --wait --fresh Review request ID. Read-only: do not edit files. Read the full request in FILE and carry it out exactly, including its last line.

    (Routing note, not part of the task text: run in the foreground without --write. Pass the task text unchanged as one single-line double-quoted argument, with no heredoc, pipe or second command in the Bash call. Use a Bash timeout of 600000 ms.)

The form matters. A heredoc keeps the command inside Claude's sandbox, where Codex fails with `EPERM`. Without the longer timeout, a review of more than two minutes is cut off.

Leave the files alone until the answer arrives. Do not hint at suspected defects. A hint turns an independent review into a confirmation.

## Confirm that it happened

Before you edit anything, run the `check` command that `request` printed, in the folder you sent the review from. The plugin keeps its records per folder. It looks up the stored answer to exactly that request and compares it with the code. Use `--job JOB` if it names several jobs.

- `verified: true`: the review counts. Give the request, job and thread in your report, because the plugin deletes its records when the chat closes.
- `verified: false`: the review does not count as finished, whatever its text says. `reasons` says why. Its findings may still be right, so look at them. Never pick another job because its verdict fits.
- `files_missing` lists changed files the reviewer did not name as read. Ask again with a new request. Do not use `--skip` to make the message go away.
- `best_status` is the best status you may report while the findings stand, and `held_back_by` says what is in the way. It knows nothing about the project's checks: `only_if` names that condition, and if one of them did not run, the status is BLOCKED. A finding you disprove with evidence no longer counts. When `contradiction` is true, go by the findings, not the verdict: settle them, then ask again. A BLOCK verdict always stands until evidence or a repair review settles it.
- `unclear` quotes lines with a severity label or verdict outside the requested form. The script does not guess what they mean, so the review cannot lead to DONE. Settle what they say, then ask again.
- An open P2 gives REVIEW_PENDING until you fix it, disprove it, or run `check` again with `--defer-p2 "REASON"`. Give a reason the owner would accept, and name both in the report.
- `undecided` lists files nobody read, because they may hold secrets or belong to another repository. While one is left, the best status is REVIEW_PENDING. If the task did not touch the file, run `check` again with `--outside FILE` for each. If Git shows a change that is not yours, make the request with `--skip "FILE=unrelated: why"`. If the task did change it, leave it undecided, and name it in the report.

If the plugin fails, report REVIEW_PENDING and name the error, or BLOCKED if a required check failed or did not run as well. There is no second route, because an answer from elsewhere cannot be tied to this request. Do not call it a quota problem unless Codex says so.

## Repair

1. Reproduce the finding, or show from the code that it is real. If it is wrong, record the evidence and move on.
2. Fix the cause with the smallest change, and add a regression test where one is useful.
3. Rerun the affected checks.
4. If the repair changes behaviour, tell Codex what was repaired and ask it to check that, with a new `request repair` and its own `check`. It lists the whole change again, because a repair can break the rest. If the reviewed state was committed, `--base COMMIT` narrows the review to what came after it.

Two rounds at most, with one exception. If the check of the second round leaves a P2 but no P0 or P1, fix it and ask for one last check of that fix. If a P2 is open after that, stop: leave the code as reviewed and report the finding. If only P3 findings are left after a check, name them and leave them, because a fix that alters behaviour cancels the review.

If a P0 or P1 is still open, keep the work, describe the problem and recommend the next step. Choose the status by the list in the policy, not by the verdict alone.

Before you report, run `codex-evidence.sh state`. If it differs from the reviewed state, say what you changed. Only comments, wording in documentation and formatting may change after the last review. Anything that can alter behaviour, tests or configuration cancels it.

## Reporting REVIEW_PENDING

The owner has to be able to decide from the last line alone. In plain words, it says

- why: Codex could not start (name the error), the evidence did not verify, a P2 is open, a file is undecided, or the repair limit is reached
- what is known about the review, and no more than that. No answer: nobody else has read the change. Verified but incomplete or outdated: name the part it does not cover. Verified and complete: say so, and name the finding it left open. Not verified: name what failed, for example that the job belongs to another chat, and say that the review does not count although Codex may have read the code. Never call reviewed code unreviewed, and never claim a coverage that `check` did not confirm
- what the owner can choose, your recommendation first: allow one more check, restore access to Codex, accept the change as it is, or whatever fits the reason.

For example: "`Standard: REVIEW_PENDING`: Codex could not start (EPERM in the sandbox), so nobody else has read the change. Add the sandbox exception and I will ask again (recommended), or accept it without a review."

## Coming back to REVIEW_PENDING

Review the current code. Do not rebuild work that is already finished.
