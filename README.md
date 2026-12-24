# DevHarness Policy 1.0.6

Instructions that make Claude Code own a development task from start to finish, with Codex as an independent critic and reviewer. It is text plus two small command-line helpers. Nothing runs in the background.

It works in any normal Claude Code session, in whatever terminal or editor you use. It needs no particular IDE or workspace app and does not look for one.

## Install

Needs Claude Code, Node, Git, and the official Codex plugin (`codex@openai-codex`) with Codex signed in. In Terminal, from this folder:

    sh scripts/install.sh install

It writes `~/.claude/rules/dev-harness-policy.md`, the short policy every new Claude session loads, and `~/dev-harness-policy/`, this package. The previous state is saved first. Details: [docs/installation.md](docs/installation.md).

Then open a new chat and ask for what you want. No command or keyword is needed.

## Everyday commands

| Goal | Command |
|---|---|
| Is it installed correctly? | `sh ~/dev-harness-policy/scripts/install.sh verify` |
| Turn it off | `sh ~/dev-harness-policy/scripts/install.sh disable` |
| Turn it on again | `sh ~/dev-harness-policy/scripts/install.sh install` |
| Go back to an earlier state | [docs/rollback.md](docs/rollback.md) |
| Run the offline tests | `node tests/run.mjs` |

To turn it off in one project only, add this to the project's `.claude/settings.local.json`:

    { "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness-policy.md"] }

## Codex and Claude's sandbox

With Claude Code's sandbox on, Codex needs one exception that only you can add. Without it, work that needs a review ends as `REVIEW_PENDING`. The line to add, and what it means, is in [docs/sandbox-compatibility.md](docs/sandbox-compatibility.md). Other problems: [docs/troubleshooting.md](docs/troubleshooting.md).

## Per project

Optional: copy the parts you need from `templates/project-guardrails.md` into the project's CLAUDE.md or AGENTS.md. Existing instructions there keep working.
