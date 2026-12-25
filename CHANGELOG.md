# Changelog

## 1.3.0 (2026-12-26)

Finding out why a review does not work took guessing. When Claude asks for a review, and what each status means, stays the same:

- `install.sh doctor` looks at everything a review needs: the installation, Node, Git, the project folder, the Codex plugin, the Codex login, the sandbox exception and other rules that mention a workflow. It says what to do for each missing part, names what it cannot decide, and writes nothing.
- When a Codex job failed, `check` now gives the plugin's reason, such as a used-up limit. Before, it could say that no job carried the request. A plugin that stops, one that answers with something unexpected and a result that cannot be read are told apart. Messages are cut to one line, and what looks like a login is removed.
- A `REVIEW_PENDING` line also names the branch, so that a new chat can go on from it.

## 1.2.0 (2026-12-25)

Levels and one status now have names that say what they mean. When Claude asks for a review, and how strict each level is, stays the same:

- P0 is now DANGER, P1 is BROKEN, P2 is LIMITED and P3 is MINOR, in reports, documents and the output of `check`. Codex still writes the short codes, and the script translates them.
- The status `DONE_WITH_OPEN_P2` is now `DONE_WITH_KNOWN_ISSUE`.
- For scripts that read the output of `check`: `findings` has the new names as keys, `deferred_p2` is now `known_issue`, and `best_status` can be the new status. The option `--defer-p2` is now `--known-issue`. The old one still works.
- A commit that removes a file from Git is accepted if the removal was reviewed, also when the branch itself had added the file. A commit that keeps the file is refused. A deleted file that was restored as it had been may be committed again.
- Something staged that was left out of a review may be dropped again. Before, the review no longer counted.
- A review whose first `check` fails because the code had changed is no longer counted as a repair round.
- The offline tests now also try thousands of combinations of committed, staged and edited versions of a file.

## 1.1.0 (2026-12-25)

Less handwork around a review, and two things that depended on Claude's memory are now checked by the script. When Claude asks for a review, and what each status means, stays the same:

- `request PURPOSE --notes` writes the complete request for Codex from Claude's notes, and prints the prompt to send. Before, Claude put it together by hand each time. The request names what must not be opened first, and shows how to see one file's change without printing others. `check` removes the file once Codex has finished.
- A review still counts after the reviewed content is committed, amended or joined into one commit. Repeat the same `check` command, which now names the commit of the review with `--at`. It fails if a reviewed file is missing from the commit or differs, or if anything unreviewed came in.
- Repair rounds are counted. `request repair` needs `--after ID`, the review whose findings were repaired, and refuses a round beyond the limit unless the owner allowed it. `check` shows `round` and `repairs_left`. A review that failed or left files out is not a round.
- A `BLOCK` verdict without a single finding, because the approach is wrong, is no longer called a contradiction. The status stays `BLOCKED`.
- Reviews requested with an earlier version can still be checked.

## 1.0.12 (2026-12-25)

An update failed with only "error 403", because GitHub's hourly limit for anonymous requests was used up. The rules work as before:

- `update` now says when that limit is the reason and at what time to try again. GitHub counts everyone behind the same network address together, so this can happen without any fault of yours.

## 1.0.11 (2026-12-25)

After the review of 1.0.10. The rules work as before:

- The way back after `remove` is described correctly when the policy was already off: there is then one command to run, not two.
- The offline tests now run on Linux before every release, not only on the Mac where the package is made. One test no longer reports a false failure when it runs as root.

## 1.0.10 (2026-12-25)

Updating took a clone, a pull and a restart, and nobody could see which version a chat was following. The version was only in a comment, which Claude Code removes before Claude reads the rules:

- `install.sh update` gets the newest published release from any folder. It checks every file against the release id before it runs anything, and never switches on a policy that is off.
- No restart is needed. Claude compares its version with the installed one at the start of a task and reads the new rules if they differ. Typed in the chat with `!`, an update takes effect there at once.
- Every report ends with the version the chat follows, and Claude can name it when asked.

## 1.0.9 (2026-12-25)

After a release whose last small repair stayed unreviewed because the limit was reached, and whose report did not say so:

- If the check of the second repair round leaves a P2 but nothing worse, Claude fixes it and asks Codex for one last check. After that it stops.
- If only P3 findings are left after a check, Claude names them and does not start another round.
- A `REVIEW_PENDING` line says why: the review is missing or could not be verified, does not cover the final code, or left a finding open. It also names what the owner can choose.

## 1.0.8 (2026-12-25)

Documentation only. The rules and scripts work as in 1.0.6:

- The README no longer promises that every later change is noticed. It points to what the fingerprint leaves out.
- The README, the limitations and the sandbox guide say that Critical work stops before its risky part without Codex.
- The project is under the MIT License.

## 1.0.7 (2026-12-24)

Documentation only. The rules and scripts work as in 1.0.6:

- A website in English and Vietnamese explains the project, compares it with similar tools and answers common questions.
- The README says why the project exists, and how to install it from GitHub.

## 1.0.6 (2026-12-24)

After the pilot of 1.0.5, where a new table with private notes was treated as Standard and reported as `DONE` although the project's browser tests had not run:

- A change to the database schema, restricted data in a new place or an access rule for something new makes a task at least Complex, however small it is and however closely it copies an existing pattern. "Schema design" and "business logic in the existing design" allowed two readings.
- A required check that did not run counts as not passed, so the status is `BLOCKED`, and Claude names the command for the owner. `check` repeats this condition as `only_if` next to a `DONE` status.
- `--skip`: after a file name, a reason may mention a folder and another reason. After a folder name that stays refused, because it could mean a folder inside it, and the message says how to reword it. Naming something twice is refused. Before, the second time could leave out a neighbouring file, if a file name contained something like `=generated:`.
- The way out of a conflict in `restore` now works for every backup, also when a restore of a personalised rule is undone.

## 1.0.5 (2026-12-24)

Repairs to the review helper, its tests and one instruction. No new features:

- A repository with unresolved merge conflicts no longer gets a code or repair request with commands that cannot work. `request` stops and names the files before it reads any of them, and `check` does not accept a review while a conflict is open.
- `--skip FOLDER/` compares Git paths instead of displayed names, so it also works for a folder such as `:docs/` or one that needs quotes. Spaces at the start of a name count, a folder whose name contains something like a reason is not mistaken for the folder above it, and leaving out one end of a moved file keeps the other in the review.
- The way out of a conflict in `restore` is described correctly. Moving the edited file away was not enough.
- The offline tests make the times of a job for the request they belong to, not in advance, so they no longer fail on a slow machine. The time limits themselves are unchanged.
- The documentation says that no particular IDE or workspace app is needed. That was already true.

## 1.0.4 (2026-12-24)

Repairs the three findings of the last Codex review of 1.0.3, and nothing else:

- A severity or verdict in inline code, such as a severity line with its label in backticks, no longer disappears. It holds the review back unless it quotes the requested format.
- A staged or committed version that differs from the file on disk is requested as a separate entry, `:FILE` or `HEAD:FILE`, with the command that shows it. Reading only the file on disk does not cover it.
- A file named like the `Files read:` heading, or like such an entry, is listed in quotes, so it can be reviewed.

## 1.0.3 (2026-12-23)

After an external review of 1.0.2 and the three findings its last Codex review left open:

- A code or repair review counts only if the reviewer names every changed file. Before, any existing file or folder was enough. `request` now lists the files, and a changed file can be left out only with a reason that the reviewer sees.
- The scope is part of the request ID, so it cannot be changed after the review. A request belongs to one worktree.
- Start and completion must be valid times in a possible order. Before, any text was accepted.
- Numbered, bold and otherwise formatted findings are recognised. If the findings, the counts and the verdict contradict each other, or a severity label is used unclearly, the review cannot lead to `DONE`.
- An open P2 needs a stated reason (`--defer-p2`) for `DONE_WITH_OPEN_P2`.
- Plans and questions no longer depend on files read or on files nobody opened.
- A folder that cannot be inspected leaves its excluded files undecided instead of stopping the check. Unusual file names are quoted so that two files never share one name.
- The release gate compares the expected release id before the fresh session, and `check` names the release it belongs to.
- Request IDs have a new form. A review requested with 1.0.2 has to be requested again.

## 1.0.2 (2026-12-23)

After the first independent Codex review of 1.0.1, which ended with BLOCK:

- Codex works with Claude's sandbox on, through the owner's exception. The review guide now gives the exact short prompt, because a heredoc keeps the command inside the sandbox.
- `verify` compares file names exactly. An entry that joined two names could pass before.
- File modes count: an evidence script that lost its executable bit is reported and repaired, and `restore` notices a changed mode.
- `restore`, `install`, `disable` and `remove` only replace a file that is still as it was when they checked it.
- Backups hold only the files a command changes. `disable` no longer reads the package folder.
- A BLOCK verdict blocks even if only P2 findings come with it.
- The `codex exec` log no longer counts as evidence, because it cannot be tied to the chat that asked.
- Files that nobody read, such as `.env.example`, hold a review at `REVIEW_PENDING` until each is declared untouched with `--outside`. An edit to one cancels the review where its size and time can be read.

## 1.0.1 (2026-12-23)

- `verify` checks the manifest against a fixed list. A shortened, padded or malformed manifest no longer passes, and the release id is printed.
- The code fingerprint is complete (64 digits) and fails when Git fails. Before, a folder without a repository still got a valid-looking value.
- The installer refuses links and wrong file types anywhere on the path, and notices edits made while it runs.
- Each review has a request ID. `check` accepts only the stored answer to that request, for that purpose, in that chat, for the current code.
- A verdict that contradicts its findings no longer decides the status.
- New `disable`, `restore` and `backups`. Every change is backed up and can be undone.
- Checks for older DevHarness versions run at most once per session, in one command.
- Offline tests are part of the package: `node tests/run.mjs`.

## 1.0.0 (2026-12-23)

First version: the policy, guides for planning and review, a project template, an installer and a Codex evidence check.
