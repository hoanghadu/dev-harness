# Troubleshooting

| Symptom | What to do |
|---|---|
| No status at the end of a task | Type `/compact` or open a new chat, then run `install.sh verify` |
| A report has no version, or an older one than you installed | That chat still follows the old rules. Type `/compact` |
| `update` says that the requests to GitHub are used up | Try again at the time it names. GitHub counts everyone on your network together. Or install from a cloned folder, as in the next line |
| `update` cannot reach GitHub or finds no usable release | Try again later, or run `git pull && sh scripts/install.sh install` in a cloned folder |
| Reviews never work, and the reason is not clear | Run `sh ~/.dev-harness/scripts/install.sh doctor` in your project, in Terminal, and do what the lines with `FIX` say |
| Always `REVIEW_PENDING`, with `EPERM` or `Operation not permitted` | The sandbox exception is missing, or the command did not match it, for example because of a heredoc. See sandbox-compatibility.md |
| Always `REVIEW_PENDING`, with a login message | Run `codex login status` in Terminal. Inside the sandbox this command fails even when you are logged in |
| `check` says no job carries the ID | `check` ran in another folder than the review was sent from, the chat was closed, or Codex never started |
| `check` says the Codex job failed, or that the plugin stopped | It adds what the plugin said, shortened and without anything that looks like a login. If Codex's usage is used up, wait until it is available again and ask for a new review |
| `check` says the code is not the code that was reviewed | Something changed after the review. Ask for a `repair` review of that change. If no file changed, repeat the check exactly as `request` printed it, with `--at` and any `--staged`, or a commit counts as a change. Also look for a partly staged file, or a sandbox that was switched on or off: inside it, the size and time of files such as `.env.example` are hidden. Undo that, or ask for a new review |
| `BLOCKED` because browser tests or a local server could not run | The sandbox does not let Claude open a local port. Leave it on, and run the command that Claude names yourself, in Terminal or as `! command` in the chat. Claude continues from the result |
| `check` is verified, but says `REVIEW_PENDING` | `held_back_by` says why: files nobody read, an open LIMITED finding without a reason, or an answer that cannot be read reliably |
| `check` says the reviewer does not list changed files | The review left out part of the change. Ask again with a new request |
| `check` says the review scope is not the one requested | Run the whole `check` command that `request` printed, with every option |
| `check` says the commit or the index does not hold exactly what was reviewed | It names the files. Something was left out of the commit, came in without a review, or was staged since. Correct that and check again |
| `request repair` needs `--after`, or says the review has a later one | Name the last review that verified. The message gives its ID |
| `request repair` says the first check found other code or other options | The review was never confirmed, so it is no round. Restore the reviewed code and run the printed `check` command again, or name the review before it with `--after` |
| `request repair` says the repair limit is reached | Claude reports what is open. If you want one more round, say so |
| `request` says nothing differs | The work is committed. Name the branch or commit it started from with `--base` |
| `request` reports unresolved merge conflicts | Finish the merge first: edit the files, mark each with `git add` or `git rm`, then ask again |
| `state` fails | It names the Git command or file. A failed fingerprint is never evidence |
| `verify` fails after an update | See "If an installation or update is interrupted" in rollback.md |
| More reviews than expected | Keep the plugin's own review gate off: `/codex:setup --disable-review-gate` |
| Two workflows compete | Look for another workflow in the project's `.claude` folder and in `~/.claude/CLAUDE.md` |
