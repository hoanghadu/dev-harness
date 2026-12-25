# Limitations

- **These are instructions, not enforcement.** Claude usually follows them, but nothing stops a session that does not. Permission rules, the sandbox and branch protection remain the real barriers.
- **Codex cannot run inside Claude's command sandbox.** It needs an exception that only you can make, and the excluded command then runs with your full access. Without it, work that needs a review ends as `REVIEW_PENDING`, and Critical work stops before its risky part as `BLOCKED` or `NEEDS_DECISION`. See docs/sandbox-compatibility.md.
- **`doctor` sees files, not behaviour.** It cannot tell whether the plugin is switched on in a chat or whether a sandbox exception matches, and says `CHECK` there. It looks at your own settings and those of the folder you run it in, not at settings an organisation manages.
- **The evidence check guards against mix-ups, not against forgery.** It reads the plugin's own records, which any program running as you could edit. It shows that a read-only job answered this request about this code, and that the reviewer says it read every changed file. It does not show that it did, or that it understood them.
- **Records are short-lived.** The plugin deletes them when the chat closes, so the check must run before that. Afterwards the review can no longer be verified.
- **The fingerprint leaves some things out**, and lists them: files that may hold secrets, submodule contents and nested repositories. For the first group it notices a change by size, time and mode, but inside the sandbox even that can be denied. `check` therefore stops at `REVIEW_PENDING` until each such file is declared untouched, and that declaration is Claude's word. Files ignored by Git are left out without a note.
- **Files are compared as they are on disk.** With Git LFS, line-ending conversion or a sparse checkout, untouched files can appear as changed or deleted. They then have to be reviewed or left out with a reason.
- **The script does not see the project's checks.** `best_status` rates the review only. `only_if` repeats that the project's own checks must have run, but whether they did is Claude's word.
- **Reasons are Claude's word.** This goes for `--skip`, `--outside` and `--known-issue`. The result records them, and the reviewer sees the first.
- **The script does not judge repairs.** It counts the rounds, but does not know whether the findings of an earlier review are settled, or whether work before `--base` was reviewed. The result names the base.
- **The repair limit can be walked around.** A new `request code` starts at zero, and `--owner-allows` is Claude's word. Rounds of a plan are not counted. Whether the review before a repair covered every file is only known if its `check` ran before the repair. A command that `check` refuses as mistyped leaves no result. What `check` found is lost when the system clears the temporary folder. A review that had failed can then count as a round, and one that had passed is refused if `check` runs again only after the repair.
- **Not every review survives a commit.** Where Git changes files on the way in, as with line endings or LFS, and for the first commit of a repository, the content has to be reviewed again.
- **Small files stay behind** in the temporary folder until the system clears it: the counts and verdict that each `check` found, and a request file if its `check` never runs. The request holds Claude's notes and file names, no file contents.
- **Error messages of the plugin are shortened.** `check` shows one line, drops everything after a word such as `token:` or `cookie:`, and removes what looks like a login or an address. That goes by patterns, so an unusual secret could stay, and a harmless long name can be removed.
- **Unusual wording can hold back a good review.** If Codex uses severity labels or verdicts in running text, or adds notes to its file list, the result is `REVIEW_PENDING` rather than a guess. A finding described without any label is not noticed.
- **A plan that exists only in the chat has no fingerprint.** For a plan review, the check covers the repository the plan was based on.
- **"Read-only" covers files, not reading.** Codex can read what your user account can read. The prompt tells it to leave credential files alone, but that is only an instruction.
- **The manifest is not signed.** Someone who changes a file and its manifest entry passes `verify`. Compare the printed release id with the one in the release report.
- **An open chat can lag behind.** Claude compares its version with the installed one at the start of a task, because the rules say so. Nothing forces it, and there is no notice when a new release appears.
- **`update` trusts this project's GitHub account.** It checks that the files are those of the published release, not who published it. To compare for yourself, read the release first and install from a clone.
- **Two installers at the same moment** are not locked against each other. Each change is rechecked just before it is made, which leaves a very small gap.
- **Review costs time** and usage on both subscriptions. There is no failover if one of them runs out.
- **Other workflow rules can compete**, in a project or in `~/.claude/CLAUDE.md`.

Whether this exact version was reviewed by Codex, and what was tested live, is in the release report, not here.
