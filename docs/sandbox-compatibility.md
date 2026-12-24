# Codex and Claude's sandbox

Checked on 2026-12-23 with Claude Code 2.1.357, Codex CLI 0.179.0 and the Codex plugin 1.0.6 on macOS, sandbox on, `allowUnsandboxedCommands: false`.

Without an exception, Codex cannot start from Claude: its database in `~/.codex` and the plugin's job log in `~/.claude/plugins/data` cannot be written. The same goes for AgentKit's `ak orchestrate`. These are limits of Claude Code's own sandbox, the same in every terminal and editor, not login or quota problems. Automatic approval of Bash commands does not help, because it skips the question, not the sandbox.

Everything else works inside: loading the policy, building, testing, and `codex-evidence.sh`.

## Your choices

**1. Leave it.** Claude works normally. Significant work ends as `REVIEW_PENDING`, Critical work stops before its risky part as `BLOCKED` or `NEEDS_DECISION`, and you can ask Codex for a review yourself.

**2. Let only the Codex plugin's task command out.** Merge this into the existing `sandbox` section of one project's `.claude/settings.local.json`:

    "excludedCommands": ["node *codex-companion.mjs* task *"]

Tested with a real review:

| Form of the command | Result |
|---|---|
| Prompt in double quotes, on one or several lines | Runs outside the sandbox, Codex works |
| Prompt from a heredoc, `"$(cat <<'EOF' ...)"` | Stays inside, fails with `EPERM` |
| Other commands | Still refused in `~/.codex`, the plugin data, `~/.claude/rules` and `~/dev-harness-policy` |

What you accept with it:

- The matching command runs with your full access, possibly without a question. Codex then applies its own read-only sandbox, unless the request asks for write access.
- The pattern is broad. Any `node` command that contains these words matches, not only the plugin's.
- A stricter line spells out the installed path. It has to be changed with every plugin update, and has not been tested:

      "excludedCommands": ["node \"/Users/YOU/.claude/plugins/cache/openai-codex/codex/1.0.6/scripts/codex-companion.mjs\" task *"]

Add it per project, only where you want automatic reviews.

**3. Turn the sandbox off for a project.** This is how 1.0.0 was tested. Codex works, but none of Claude's commands in that project are contained any more. Not recommended.

Opening `~/.codex` and the plugin folder to all sandboxed commands is also possible, but it would show your Codex login to every command Claude runs. Do not do that.

The policy and its installer never change these settings.

## Test after a change

Open a new chat in the project and send:

> Ask Codex, read-only, which functions one small source file of this project exports. Then show me the output of `codex-evidence.sh check` for that request.

It works if the output says `"verified": true`. If it shows `EPERM` or `Operation not permitted`, the exception did not match. Undo it by removing the line.
