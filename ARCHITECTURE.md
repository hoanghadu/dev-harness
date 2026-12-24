# Architecture

    ~/.claude/rules/dev-harness-policy.md    loaded in every session (short)
    ~/dev-harness-policy/rules/planning.md   opened for Complex and Critical work
    ~/dev-harness-policy/rules/review.md     opened before a review
    ~/dev-harness-policy/scripts/            codex-evidence.sh, used around a review; install.sh, used by you
    ~/dev-harness-policy-backups/            the state before each change, private to you
    project CLAUDE.md / AGENTS.md            project facts; these win on project matters

**Why a rules file.** Claude Code loads every `.md` file in `~/.claude/rules/` at launch, in every project. A separate file leaves CLAUDE.md and AgentKit's own files untouched. An `@import` would load the long guides every time, so the policy names their paths instead.

**Why the official plugin.** Claude can call its `codex:codex-rescue` agent without a slash command, it runs Codex read-only unless asked to write, and it records each job. The plugin's `/codex:review` commands can only be started by a person. There is no second route: an answer from `codex exec` does not record which chat asked or whether it was read-only.

**How a review is tied to its request.** `request` makes a fingerprint of the code and an ID, which holds the purpose, the time, a random part, a mark for the worktree and a digest of the review scope. Both go into the prompt, and Codex must repeat them in the last line of its answer. `check` looks for that ID in the answers the plugin stored, so another job cannot stand in, and then compares purpose, chat, read-only flag, times, fingerprint, scope, files read, verdict and findings. The fingerprint is a SHA-256 over the repository and worktree paths, the commit, and the type, mode and raw bytes of every tracked and untracked file. Git filters are not run and links are not followed. Files that may hold secrets are listed but never opened; only their size, time and mode count, where the sandbox allows reading those. Each must be ruled out by name before a review can lead to `DONE`.

**What a code review has to cover.** `request` compares every file with the base commit, byte by byte, and lists what was committed, staged, edited, added, moved or deleted. Codex must name each of these files as read. A folder or another file does not count. Nothing is stored: `check` works the scope out again from the same options and compares it with the digest in the ID, so a file cannot be left out afterwards. Plans and questions have no such list.

**How findings are read.** Codex is asked for one line per finding and for the verdict and counts in the last line. They must agree. List, heading and bold markup around a finding is accepted. Any other use of a severity label or verdict is reported as unclear instead of being interpreted, and the review then cannot lead to `DONE`.

**How the installer stays safe.** The list of package files is in the script, not in the manifest. Install, disable, remove and restore share one routine: check every folder on the path, note the current content and mode of each file, save a verified backup of the files it will change, replace them one by one only if they are still as noted, and verify the result.

**How versions reach a chat.** Claude Code reads rules when a chat starts and again after `/compact`, and removes HTML comments from them. So the version is in the visible heading of the policy. The policy tells Claude to compare it with the installed `VERSION` at the start of a task and to read the new copy if they differ. Scripts only state facts; the decision to switch stays with the policy the chat already follows. A hook could announce an update, but would need a change to your settings. A plugin cannot ship an always-loaded rule without one.

**How an update stays safe.** `update` takes the release id from the published release and checks every downloaded file against it before it runs any of them. It uses plain downloads instead of Git, so Git settings and hooks play no part. The new version's own `install` then does the work, because it knows its own files.

**Independent of the app around it.** Claude Code loads the rule, and the Codex plugin starts Codex and ties it to the chat. The scripts read only the home folder, the temporary folder and `CODEX_COMPANION_SESSION_ID`, which the plugin sets when a chat starts. An offline test checks this.

**Not used.** AgentKit's `ak orchestrate` needs a job file, polling and a stored run for a single question. There is no DevHarness runtime, hook, daemon or failover.
