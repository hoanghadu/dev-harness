# DevHarness Policy 1.1.0

**Claude Code does the work. Codex checks it. You decide what matters.**

[Website](https://hoanghadu.github.io/dev-harness/) · [Tiếng Việt](https://hoanghadu.github.io/dev-harness/vi/) · [Releases](https://github.com/hoanghadu/dev-harness/releases) · [Changelog](CHANGELOG.md) · [Limitations](LIMITATIONS.md)

DevHarness Policy is a set of rules for Claude Code. You ask for a change in plain words. Claude picks as much process as the risk calls for, builds and tests the change, has Codex review it independently, and reports one clear status.

It is text plus two small command-line helpers. Nothing runs in the background, and there is no command or keyword to learn. It works in any normal Claude Code session, in whatever terminal or editor you use.

## Why

An agent that reviews its own work tends to miss its own mistakes, and "done" can hide a test that never ran. DevHarness adds three things:

- **A process that fits the risk.** A typo gets an edit and a check. A change to the database schema gets a plan that Codex critiques before the first edit.
- **A review with evidence.** A script ties each review to one request and one exact state of the code. If a reviewed file changes afterwards, the review no longer counts. Committing it unchanged is fine. [Limitations](LIMITATIONS.md) lists what this cannot see, such as files ignored by Git.
- **A status you can rely on.** `DONE` requires that every required check ran and passed. Otherwise Claude says what is missing, why, and what you can decide.

| Mode | Typical work | What is added |
|---|---|---|
| Simple | Typo, small style change, bug with an obvious cause | A targeted check |
| Standard | Feature, endpoint, fix across several files | Tests and a Codex code review |
| Complex | Database schema, restricted data in a new place, new module | Codex critiques the plan first |
| Critical | Sign-in, payments, personal data, production | Risk assessment, a way back, your authorisation |

These are instructions, not enforcement. Keep your permission rules, the sandbox and branch protection. A comparison with similar tools, examples and Q&A are on the [website](https://hoanghadu.github.io/dev-harness/).

## Install

Needs Claude Code, Node, Git, and the official Codex plugin (`codex@openai-codex`) with Codex signed in. In Terminal:

    git clone https://github.com/hoanghadu/dev-harness.git
    cd dev-harness
    sh scripts/install.sh install

It writes `~/.claude/rules/dev-harness-policy.md`, the short policy every new Claude session loads, and `~/dev-harness-policy/`, this package. The previous state is saved first. Details: [docs/installation.md](docs/installation.md).

Then open a new chat and ask for what you want.

## Everyday commands

| Goal | Command |
|---|---|
| Is it installed correctly? | `sh ~/dev-harness-policy/scripts/install.sh verify` |
| Update | `sh ~/dev-harness-policy/scripts/install.sh update` |
| Turn it off | `sh ~/dev-harness-policy/scripts/install.sh disable` |
| Turn it on again | `sh ~/dev-harness-policy/scripts/install.sh install` |
| Go back to an earlier state | [docs/rollback.md](docs/rollback.md) |
| Run the offline tests | `node tests/run.mjs` |

To update without leaving your chat, type `! sh ~/dev-harness-policy/scripts/install.sh update` in it. Claude then goes on with the new rules, and no restart is needed. Every report ends with the version that chat follows, such as `Standard: DONE (DevHarness X.Y.Z)`. The first update from 1.0.9 or older still needs `git pull && sh scripts/install.sh install` in the cloned folder, then `/compact` in open chats.

To turn it off in one project only, add this to the project's `.claude/settings.local.json`:

    { "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness-policy.md"] }

## Codex and Claude's sandbox

With Claude Code's sandbox on, Codex needs one exception that only you can add. Without it, work that needs a review ends as `REVIEW_PENDING`, and Critical work stops before its risky part as `BLOCKED` or `NEEDS_DECISION`. The line to add, and what it means, is in [docs/sandbox-compatibility.md](docs/sandbox-compatibility.md). Other problems: [docs/troubleshooting.md](docs/troubleshooting.md).

## Per project

Optional: copy the parts you need from [templates/project-guardrails.md](templates/project-guardrails.md) into the project's CLAUDE.md or AGENTS.md. Existing instructions there keep working.

## Tiếng Việt

DevHarness Policy là bộ quy tắc giúp Claude Code làm trọn một công việc lập trình, với Codex review độc lập. Quy trình nặng hay nhẹ tuỳ theo rủi ro, mỗi review được gắn với đúng phiên bản code, và báo cáo cuối nói rõ còn thiếu gì. Bạn chỉ quyết định về sản phẩm và những việc rủi ro. Giới thiệu, so sánh, hướng dẫn và hỏi đáp bằng tiếng Việt: [hoanghadu.github.io/dev-harness/vi](https://hoanghadu.github.io/dev-harness/vi/).

## Licence

MIT License. Copyright (c) 2026 Henry Hoang.
