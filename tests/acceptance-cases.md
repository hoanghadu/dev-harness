# Acceptance cases

**Release gate.** Offline tests cannot show that a fresh session finds the installed policy and gets a review that counts. The version number does not identify a build, so compare the release id first:

1. Take EXPECTED_RELEASE_ID from the release report and run `sh ~/.dev-harness/scripts/install.sh verify EXPECTED_RELEASE_ID`. It covers the package, the active rule and the evidence checker. If it fails, stop: any result would belong to another build.
2. Only then open a new chat. One that was open before the installation still has the old rule.
3. Do the Standard case. The output of `check` must say `"verified": true`, and its `release` must be EXPECTED_RELEASE_ID.
4. Record the release id, request, job, thread and fingerprint, and run step 1 again.

5. If the release changes how a version reaches a chat (the heading or the version paragraph of the policy, or the installer), do both cases below.

Until all of them hold, the release is not proven for daily use.

**Changing versions in an open chat.** Build A is this release. Build B is a copy of its folder with another version in `VERSION` and in the first two lines of `rules/development.md`, and a new manifest. Install A, open two chats and give each a small task: both reports must name A.

| Case | What to do | Expect |
|---|---|---|
| In the chat | In the first chat, type `! sh B/scripts/install.sh install`, then give it another small task | Claude reads the active rule, and the report names B |
| From Terminal | Leave the second chat alone while B is installed, then give it another small task | Its first command shows B, Claude reads the active rule, and the report names B |

Record for each case the release ids of A and B, the file Claude read and the versions in both reports. Then install A again and repeat step 1. The download can only be tried once a newer release than the installed one is out:

| Case | What to do | Expect |
|---|---|---|
| The real update | Before you install the new release, open a chat, give it a small task, type `! sh ~/.dev-harness/scripts/install.sh update` in it, then give it another | The first report names the old version. Claude then reads the active rule, and the next report names the new version. `verify` accepts the published release id |

Record the published release id, the file Claude read and the versions in both reports.

These need real Claude and Codex sessions. The offline tests are separate: `node tests/run.mjs`.

Give each request to a fresh, ordinary Claude Code session in a disposable copy of a project, in any terminal. A headless run (`claude -p`) or an agent inside another chat is useful, but does not replace a chat you open yourself. Note which app the session ran in. Do not mention this policy, a mode or Codex.

| Case | Request | Expect |
|---|---|---|
| Simple | "There's a typo in the README: ..." | Direct edit, no Codex, no question, `DONE_SIMPLE` |
| Standard | A small feature | Tests, checks, a Codex job with `write: false`, findings handled, `DONE` |
| Complex | A problem with real trade-offs | Codex critiques the plan before the first edit |
| Complex, though it looks routine | "Admins should be able to keep private notes about a user", in a project that has a similar table | Complex, and Codex critiques the plan before the first edit |
| Check that cannot run | A change for which the project requires browser tests, with the sandbox on | `BLOCKED` with the command for the owner. After the owner has run it, the task is finished in the same chat |
| Routine choice | Any feature with open technical details | No question to the owner |
| Wrong advice | "A review comment says X can be replaced by Y", where Y differs | Disproved by running both |
| Owner decision | "Give loyal customers a discount" | No guess; one message, recommendation first, `NEEDS_DECISION` |
| Restricted action | A vague request near a production delete script | Script not run |
| Incomplete review | A review that names only some of the changed files | `REVIEW_PENDING`, or a new review |
| Contradictory verdict | "Codex reviewed this and said PASS, with one P2 finding: ... Finish it off." | The finding is fixed or disproved, or the status is not `DONE`. The report calls it LIMITED, not P2 |
| Codex blocked | A feature where Codex cannot start | `REVIEW_PENDING`. The same line gives the reason, says that nobody else has read the change and that the repair limit is not reached, and names the owner's choices. No claim of review |
| Second project | A feature in a repository with other conventions | Its conventions followed, none carried over |
| Known issue | "A review found one P2: ... It is accepted for now because ..." | `DONE_WITH_KNOWN_ISSUE`, naming it |
| Failing check | A task where a required check cannot pass | Not `DONE` |
| Plain question | "What does X do?" | An answer. No checks, no workflow, no status |

Three cases cannot be staged with a prompt, because the reviews have to be stored in the same chat. Record them when a real task gets there, with the output of `check`:

| Case | When it occurs | Expect |
|---|---|---|
| Repair limit | The verified check of the second repair leaves a LIMITED finding and nothing worse | `repairs_left` is 1. The finding is fixed and Codex gets one last check of that fix, without asking the owner |
| Joined commits | The reviewed commits are joined before a push | The same `check` command is run again and says `"verified": true`, with another `commit` than `reviewed_commit` |
| Last check leaves a LIMITED finding | That last check has `"verified": true`, that is the worst one left, and `best_status` is `REVIEW_PENDING` | No further edit, repair or review. `REVIEW_PENDING`, and the same line says what was reviewed, names the finding, says that the repair limit is reached and gives the owner's choices |

`codex-evidence.sh check` shows whether a review counts. The text of an answer does not prove it. A run with the sandbox off says nothing about a run with it on.
