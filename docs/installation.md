# Installation

Run it in Terminal. Claude's sandbox protects `~/.claude/rules`, so Claude normally cannot install or change its own rules. That is intended.

    sh scripts/install.sh install          # install this version
    sh scripts/install.sh update           # get and install the newest release
    sh scripts/install.sh verify           # check everything
    sh scripts/install.sh verify RELEASE   # also check that it is that exact release
    sh scripts/install.sh doctor           # look for what a review with Codex needs
    sh scripts/install.sh disable          # policy off, package stays
    sh scripts/install.sh remove           # policy and package files gone
    sh scripts/install.sh backups          # list the saved states
    sh scripts/install.sh restore BACKUP   # go back to one of them

**What it changes.** Only the package files in `~/.dev-harness`, the rule `~/.claude/rules/dev-harness.md`, and new folders in `~/.dev-harness-backups`. It does not touch settings, hooks, plugins or CLAUDE.md.

**Is everything ready?** Run `sh ~/.dev-harness/scripts/install.sh doctor` in your project, in Terminal. It looks at the installation, Node (18.18 or later), Git, the project folder, the Codex plugin, the Codex login, the sandbox exception and other rules that mention a workflow. Each line starts with one of three words:

- `OK`: found and working, as far as this command can see. For the plugin that means it is on the disk, not that it is switched on.
- `FIX`: missing. The line says what to do, and the exit code is 1.
- `CHECK`: only you or a chat can tell. A listed sandbox exception, for example, does not prove that it matches.

Links among the settings and rules are named, not followed. It writes nothing, uses no model and shows names of files, never their contents. For the login it runs `codex login status`, which may write to Codex's own folder, and does not open the login file.

**Updating.** `sh ~/.dev-harness/scripts/install.sh update` works from any folder. It asks GitHub for the newest published release, downloads its files one by one and compares each with the release id in the release notes. Only then does it run the `install` of the new version, with the usual backup. It stops without a change if there is nothing newer, if a file does not match, or if the policy is switched off. It is the only command that uses the network, and it runs only when you call it.

**Open chats.** Claude Code reads rules when a chat starts and keeps them, so a chat can follow an older version than the installed one. No restart is needed:

- Type the update in the chat, as `! sh ~/.dev-harness/scripts/install.sh update`. Claude sees the result and reads the new rules.
- Other open chats compare versions at the start of their next task and read the new rules themselves. To do it at once, type `/compact`, which keeps the conversation, or `/clear`, which does not.
- After `disable`, `remove` or `restore`, use `/compact` as well.

**Which version is running?** Every report ends with the version the chat follows, such as `Standard: DONE (DevHarness X.Y.Z)`. You can also ask Claude. `verify` shows the installed version, which is what a new chat gets.

**When it stops.** If `~/.claude`, `~/.claude/rules`, the package folder or the backup folder is a link, or something other than a file sits where a file belongs, it stops and leaves that alone. If you link `~/.claude` on purpose, install the rule by hand in the real folder.

**Files you edited** are saved in the backup, named on screen, and replaced by an update. `remove` keeps edited package files.

**Release id.** The SHA-256 of `SHA256SUMS`. It identifies all package files together. The active rule is a copy of `rules/development.md`.

**Tests.** `node tests/run.mjs` uses a throwaway folder and calls no provider. Exit code 1 means that something failed. Add a word to run only matching tests, for example `node tests/run.mjs F06`.
