# Code review and repair

## Ask for the review

Run the project's checks first. Then give the script your notes:

    ~/.dev-harness/scripts/codex-evidence.sh request code --notes <<'NOTES'
    Goal, acceptance criteria and guardrails: ...
    Checks I ran, with their results: ...
    Known limits: ...
    NOTES

It writes the complete request to a private file outside the repository: your notes, the changed files Codex has to read, how to see each change, what to look for and the form of the answer. It prints the prompt for `codex:codex-rescue` and the `check` command to run afterwards. Keep that command: its options must be the same. The purposes are `plan`, `code`, `repair` and `consult`, for a question. Add `--repo DIR` if the code is in another folder.

- The notes go to Codex as they are, so keep secrets out. Say what the change is for, not where you suspect a defect. A hint turns an independent review into a confirmation.
- The change is everything that differs from the last commit. If you have committed work, add `--base main`, or whichever branch or commit it started from.
- Leave out a changed file only for a reason the reviewer can judge: `--skip "FILE=KIND: why"`, where KIND is `generated`, `vendored`, `unrelated` (changed before the task, or by someone else) or `immaterial`. `FOLDER/`, the Git path of a folder, leaves out everything below it. Never leave out a file your task changed because it is inconvenient to review.
- If the command fails, the code cannot be pinned down: fix the cause or report REVIEW_PENDING. Resolve merge conflicts first. A folder that is not a Git repository can be reviewed as an identical copy, committed in a temporary repository.

Then call `codex:codex-rescue` with exactly the printed prompt.

The form matters. A heredoc keeps the command inside Claude's sandbox, where Codex fails with `EPERM`. Without the longer timeout, a review of more than two minutes is cut off.

Leave the files alone until the answer arrives.

## Confirm that it happened

Before you edit anything, run the `check` command that `request` printed, in the folder you sent the review from. The plugin keeps its records per folder. It looks up the stored answer to exactly that request and compares it with the code. Use `--job JOB` if it names several jobs. It also removes the request file once the job is finished.

- `verified: true`: the review counts. Give the request, job and thread in your report, because the plugin deletes its records when the chat closes.
- `verified: false`: the review does not count as finished, whatever its text says. `reasons` says why. Its findings may still be right, so look at them. Never pick another job because its verdict fits.
- `files_missing` lists changed files the reviewer did not name as read. Ask again with a new request; for a repair, name the same `--after` ID, because an incomplete review is no round. Do not use `--skip` to make the message go away.
- Codex writes P0, P1, P2 and P3. `check` prints them as DANGER, BROKEN, LIMITED and MINOR, and so do your reports. Only `unclear` quotes Codex as it wrote.
- `best_status` is the best status you may report while the findings stand, and `held_back_by` says what is in the way. It knows nothing about the project's checks: `only_if` names that condition, and if one of them did not run, the status is BLOCKED. A finding you disprove with evidence no longer counts. When `contradiction` is true, go by the findings, not the verdict: settle them, then ask again. A BLOCK verdict always stands until evidence or a repair review settles it.
- `unclear` quotes lines with a severity label or verdict outside the requested form. The script does not guess what they mean, so the review cannot lead to DONE. Settle what they say, then ask again.
- An open LIMITED finding gives REVIEW_PENDING until you fix it, disprove it, or run `check` again with `--known-issue "REASON"`. Give a reason the owner would accept, and name both in the report.
- `undecided` lists files nobody read, because they may hold secrets or belong to another repository. While one is left, the best status is REVIEW_PENDING. If the task did not touch the file, run `check` again with `--outside FILE` for each. If Git shows a change that is not yours, make the request with `--skip "FILE=unrelated: why"`. If the task did change it, leave it undecided, and name it in the report.

If the plugin fails, report REVIEW_PENDING and name the error, or BLOCKED if a required check failed or did not run as well. There is no second route, because an answer from elsewhere cannot be tied to this request. Do not call it a quota problem unless Codex says so.

## Repair

1. Reproduce the finding, or show from the code that it is real. If it is wrong, record the evidence and move on.
2. Fix the cause with the smallest change, and add a regression test where one is useful.
3. Rerun the affected checks.
4. If the repair changes behaviour, ask Codex to check it, with `request repair --after ID --notes` and its own `check`. ID is the review whose findings you repaired, and the notes name each finding and what you did about it. The request lists the whole change again, because a repair can break the rest. If the reviewed state was committed, `--base COMMIT` narrows the review to what came after it.

Two rounds at most, with one exception. If the check of the second round leaves a LIMITED finding but no DANGER or BROKEN one, fix it and ask for one last check of that fix. The script counts the rounds, `check` prints `repairs_left`, and `request` refuses one too many. A review that failed is no round: name the same ID again. Do not start over with `request code` to get around the limit; that is for new work. If the owner allows another round, add `--owner-allows "WHAT THE OWNER SAID"`. If a LIMITED finding is open after the last round, stop: leave the code as reviewed and report the finding. If only MINOR findings are left after a check, name them and leave them, because a fix that alters behaviour cancels the review.

If a DANGER or BROKEN finding is still open, keep the work, describe the problem and recommend the next step. Choose the status by the list in the policy, not by the verdict alone.

Before you report, run the same `check` command again. It also holds after you committed the reviewed content or joined several commits, as long as the content is the same: `reviewed_commit` and `commit` then name both, and `state` and `reviewed_state` differ because the commit is part of the fingerprint. A plan and the very first commit of a repository cannot be carried over. If it no longer verifies, say what you changed. Only comments, wording in documentation and formatting may change after the last review. Anything that can alter behaviour, tests or configuration cancels it.

## Reporting REVIEW_PENDING

The owner has to be able to decide from the last line alone. In plain words, it says

- why, in the words of `check` made plain: its `reasons` if the review did not verify, otherwise its `held_back_by`, with the open finding if there is one. If there was nothing to check, name the error
- whether the repair limit is reached (`repairs_left`)
- what was reviewed, and no more than `check` confirmed. Only if Codex never started has nobody else read the change. If it started but no review verified, say that the review does not count and that it is unknown what Codex read
- on which branch the work is, so that a new chat can go on from this line. In another folder than the usual one, name that as well. Without a branch (detached HEAD), name the folder and the commit
- what the owner can choose, your recommendation first: allow one more check, restore access to Codex, accept the change as it is, or whatever fits the reason.

For example: "`Standard: REVIEW_PENDING (DevHarness X.Y.Z)`: Codex could not start (EPERM in the sandbox), so nobody else has read the change on branch `user-filter`. The repair limit is not reached. Add the sandbox exception and I will ask again (recommended), or accept it without a review."

## Coming back to REVIEW_PENDING

Go to the branch, or the folder and commit, that the last line named and review the current code there. Do not rebuild work that is already finished.
