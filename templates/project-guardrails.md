# Project guardrails

Optional. Paste the parts you need into the project's CLAUDE.md or AGENTS.md. If a spec or README already says it, link to it. Delete empty lines.

- **Goal:** who this is for and what must work
- **Stack and architecture:** the few facts that are easy to get wrong
- **Data boundaries:** what is sensitive, and where it may not go
- **Deployment:** environments, and what always needs the owner's go-ahead
- **Conventions:** only the ones a linter does not enforce
- **Checks:** the exact commands to run before finishing
- **Product risks:** changes that must be treated as Critical here
- **Decisions already made:** decision, date, reason

## Lessons

One entry each, only if a regression test cannot hold it.

- **When** (trigger): ... **Because** (cause): ... **Do:** ... **Check:** ... (commit or test)
