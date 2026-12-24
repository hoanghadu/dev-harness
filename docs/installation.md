# Installation

Run it in Terminal. Claude's sandbox protects `~/.claude/rules`, so Claude normally cannot install or change its own rules. That is intended.

    sh scripts/install.sh install          # install or update
    sh scripts/install.sh verify           # check everything
    sh scripts/install.sh verify RELEASE   # also check that it is that exact release
    sh scripts/install.sh disable          # policy off, package stays
    sh scripts/install.sh remove           # policy and package files gone
    sh scripts/install.sh backups          # list the saved states
    sh scripts/install.sh restore BACKUP   # go back to one of them

**What it changes.** Only the package files in `~/dev-harness-policy`, the rule `~/.claude/rules/dev-harness-policy.md`, and new folders in `~/dev-harness-policy-backups`. It does not touch settings, hooks, plugins or CLAUDE.md.

**When it stops.** If `~/.claude`, `~/.claude/rules`, the package folder or the backup folder is a link, or something other than a file sits where a file belongs, it stops and leaves that alone. If you link `~/.claude` on purpose, install the rule by hand in the real folder.

**Files you edited** are saved in the backup, named on screen, and replaced by an update. `remove` keeps edited package files.

**Release id.** The SHA-256 of `SHA256SUMS`. It identifies all package files together. The active rule is a copy of `rules/development.md`.

**Tests.** `node tests/run.mjs` uses a throwaway folder and calls no provider. Exit code 1 means that something failed. Add a word to run only matching tests, for example `node tests/run.mjs F06`.
