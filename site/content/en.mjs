import { REPO, cards, chat, code, faq, link, map, matrix, route, table } from "../layout.mjs";
import { icon, mark, severity, status, why } from "../art.mjs";

const words = ["Not a stated focus", "In part or when needed", "Central"];

export default {
  lang: "en", dir: "",
  title: "DevHarness: Claude Code owns the task, Codex reviews it",
  description: "Development rules for Claude Code. Claude carries a task from request to report, Codex reviews it independently, and you decide on product and risk.",
  ui: { skip: "Skip to content", nav: "Sections", other: "Tiếng Việt", otherLang: "vi", start: "Install it", version: "Version", releases: "Releases",
    releasesIntro: "This page is rebuilt with every release, so it always describes the latest version.", releaseId: "Release id of version",
    older: "Earlier releases", licence: "MIT License", source: "Source code", issues: "Report a problem", downloads: "Releases on GitHub", changelog: "Full changelog", copy: "Copy", copied: "Copied", failed: "Select and copy" },
  nav: [["why", "Why"], ["how", "The solution"], ["report", "How it works"], ["compare", "Compare"], ["different", "What makes it different"], ["start", "Get started"], ["faq", "Q&amp;A"], ["releases", "Releases"]],
  headline: "Claude Code does the work. Codex checks it. You decide what matters.",
  lead: `<p>DevHarness is a set of rules for Claude Code. Ask for a change in plain words. Claude picks as much process as the risk calls for, builds and tests the change, has a second AI model review it, and tells you honestly where it stands.</p>`,
  journey: { alt: "The way of a task: you ask for a change, Claude builds and tests it, Codex reviews it independently, a script checks the evidence, and you get one clear status.", ask: "You ask for a change", build: "Claude builds and tests", review: "reviews it independently", check: "A script checks the evidence", status: "You get one clear status" },
  body: `
<section class="band" id="why"><h2>Why this project exists</h2>
<p>AI coding agents write code quickly. Trusting the result is the slow part. Four problems keep coming back:</p>
${cards("pictures", [
  [why.self, `The author marks its own work`, `An agent that misread the request will usually misread it again when it reviews itself. A second model, with its own view of the code, has a better chance of noticing.`],
  [why.done, `“Done” can mean anything`, `Sometimes the tests passed. Sometimes they never ran, or the review stopped halfway. The final message can sound the same either way.`],
  [why.same, `One process for every task`, `A typo does not need a plan. A change to who can read personal data does. Fixed workflows are too heavy for the first or too light for the second.`],
  [why.messenger, `You become the messenger`, `Copying feedback between two AI tools and answering technical questions the agent could settle itself takes the time you hoped to save.`],
])}
<aside class="story"><h3>An example from our own pilot</h3>
<p>Under version 1.0.5, a new database table for private notes was treated as routine work and reported as <code>DONE</code>, although the project's browser tests had not run. Version 1.0.6 closed both gaps: any change to the database schema now gets at least the Complex mode, and a required check that did not run makes the status <code>BLOCKED</code>.</p></aside>
</section>

<section class="band tint" id="how"><h2>The solution: clear roles, risk-based steps, checked evidence</h2>
${cards("roles", [
  [icon.pencil, `Claude owns the task`, `It plans, writes, tests and repairs, and settles naming, structure and other reversible technical choices by itself.`],
  [icon.lens, `Codex is an independent critic`, `It reads the actual files, read-only. Its findings are evidence to weigh. Claude checks each one before acting on it, and Codex cannot approve anything on your behalf.`],
  [icon.fork, `You own the decisions`, `Product intent, new costs, sensitive data, and anything hard to undo: deploying, pushing, deleting data. Questions come in one message, with a recommendation first.`],
])}
<h3>Four modes, chosen by risk</h3>
<p>The choice depends on facts about the change, not on its size. If several rows fit, the highest one counts.</p>
${map({ caption: "Which steps a task goes through, by risk", step: "Step", modes: ["Simple", "Standard", "Complex", "Critical"], yes: "Yes", no: "No",
    steps: ["Read the request and pick the mode", "Assess the risk, plan the way back", "Codex critiques the plan", "You authorise the risky step", "Build the change", "Run the project's checks", "Codex reviews the code", "Repair and check again, within a limit", "Report with one clear status"] })}
${table(["Mode", "Typical work", "What is added"], [
  [`<span class="mode m0">Simple</span>`, "A typo, a small style change, a bug with an obvious cause", "A targeted check. No Codex, no plan file"],
  [`<span class="mode m1">Standard</span>`, "A feature, an endpoint, a fix across several files, within the existing data and access rules", "Tests and an independent code review"],
  [`<span class="mode m2">Complex</span>`, "Any database schema change, restricted data in a new place, a new module or integration", "Codex critiques the plan before the first edit"],
  [`<span class="mode m3">Critical</span>`, "Sign-in and permissions, payments, personal data, irreversible steps, production", "Risk assessment, a way back, and your authorisation for anything restricted"],
])}
<h3>How a review is tied to the code</h3>
<p>“Codex said it is fine” is easy to write. A small script checks whether that holds:</p>
${route("across", [
  [`Request`, `<p>The script takes a fingerprint of the code, lists every changed file, issues a one-time ID and writes the complete request.</p>`, icon.print],
  [`Review`, `<p>Codex reads the files and returns findings with a severity, a verdict, the ID and the fingerprint.</p>`, icon.lens],
  [`Check`, `<p>The script looks up the stored answer to exactly that request and compares the chat, the times, the read-only flag, the files read and the current code.</p>`, icon.compare],
  [`Result`, `<p>If a covered file has changed or was left out, the review does not count and the status cannot be <code>DONE</code>.</p>`, icon.signal],
])}
<div class="verdicts" role="group" aria-label="How the script decides"><p class="yes"><span>The covered files are still the same</span><b><code>5d73f3…</code><i>=</i><code>5d73f3…</code></b><strong>The review counts</strong></p><p class="no"><span>A covered file changed after the review</span><b><code>5d73f3…</code><i>≠</i><code>a91c04…</code></b><strong>The review does not count</strong></p></div>
<h3>What the final status means</h3>
${table(["Status", "Meaning", "What you do"], [
  [status("ok", "DONE_SIMPLE"), "A Simple task, and its checks passed", "Nothing"],
  [status("ok", "DONE"), "Every required check passed, a verified review covers this version, and all serious findings are settled", "Nothing"],
  [status("part", "DONE_WITH_KNOWN_ISSUE"), "As above, with one limited defect left open and named", "Decide whether you accept it"],
  [status("wait", "REVIEW_PENDING"), "Built and checked, but the review is missing or could not be verified, does not cover the final code, or left a limited defect open. The line says which, and on which branch the work is", "Pick one of the choices Claude names, such as one more check"],
  [status("ask", "NEEDS_DECISION"), "Waiting for a decision only you can make", "Answer the question"],
  [status("stop", "BLOCKED"), "Claude cannot continue, or a required check failed or did not run", "Run the command Claude names, or remove the obstacle"],
])}
<h3>How serious a finding is: DANGER to MINOR</h3>
<p>Codex gives every problem it finds a level. The level decides whether Claude may report the task as done. The examples belong to one request: “Let admins filter users by sign-up date.” Reports made before version 1.2.0 use P0, P1, P2 and P3 for the same four levels, and <code>DONE_WITH_OPEN_P2</code> for <code>DONE_WITH_KNOWN_ISSUE</code>.</p>
${table(["Level", "Meaning", "Example", "Effect on the status"], [
  [severity(0), "Data loss, a severe security problem, or a fundamentally wrong approach", "Opening the filter deletes users outside the chosen dates", "Never done: <code>BLOCKED</code> or <code>NEEDS_DECISION</code>"],
  [severity(1), "The main function is wrong, something important broke, or a significant security problem", "The list also shows users of other companies", "Never done: <code>BLOCKED</code> or <code>NEEDS_DECISION</code>"],
  [severity(2), "A real defect with limited effect, or an important test is missing", "Users who signed up on the last day are missing", "Fixed or disproved before <code>DONE</code>. While it is open, <code>REVIEW_PENDING</code> at best. Left on purpose with a reason, <code>DONE_WITH_KNOWN_ISSUE</code> at best"],
  [severity(3), "Minor", "Two variables have confusing names", "Does not hold back <code>DONE</code>"],
])}
<p>Claude checks each finding against the code first. A finding that is proven wrong no longer counts. Optional ideas are marked as suggestions and have no level.</p>
<h3>What Codex concludes</h3>
<p>Each review also ends with one verdict. The stricter of the two counts. A <code>PASS</code> with an open BROKEN finding is not done, and a <code>BLOCK</code> prevents <code>DONE</code> even without a single finding, until evidence or a new check settles it.</p>
${table(["Verdict", "Meaning"], [
  ["<code>PASS</code>", "Nothing left to fix"],
  ["<code>PASS_WITH_MINOR_NOTES</code>", "Only MINOR findings"],
  ["<code>CHANGES_REQUIRED</code>", "The change caused a BROKEN or LIMITED finding that needs fixing"],
  ["<code>BLOCK</code>", "A DANGER finding, or the approach itself is wrong"],
  ["<code>INCONCLUSIVE</code>", "Codex could not inspect the change, so the status is <code>REVIEW_PENDING</code> at best"],
])}
</section>

<section class="band" id="report"><h2>How it works</h2>
<p>This is the conversation that produced version 1.3.0 of DevHarness itself. All tests on the computer passed before every review, and each time Codex still had something to say.</p>
${chat({ caption: "Rebuilt from the real session, shortened and edited. Select a line to see its steps.", title: "DevHarness 1.3.0", you: "You", reply: "Reply…" }, [
  ["you", `Build a <code>doctor</code> command that checks whether the computer has everything a Codex review needs, and add the branch name to the <code>REVIEW_PENDING</code> line`],
  ["say", `<p>Standard mode: this adds a command within the existing structure and touches no data or access rights. I am also making the error message clearer for when Codex stops halfway, so that the <code>REVIEW_PENDING</code> line can give the reason.</p>`],
  ["did", `Changed 17 files, all tests on this computer passed`, [`Wrote code and tests for <code>doctor</code> and the error messages`, `Updated the documents and the website in two languages`, `Ran the complete test suite in parallel`]],
  ["codex", `reviews the whole change`, `CHANGES_REQUIRED · 1 BROKEN, 5 LIMITED, 2 MINOR`, `<ul><li><strong>BROKEN</strong> The new error message hides the first cookie but prints the second.</li><li><strong>LIMITED</strong> <code>doctor</code> says OK even if Node is too old.</li><li><strong>LIMITED</strong> <code>doctor</code> says there are no other rules, although it could not read the folder.</li></ul>`],
  ["say", `<p>All eight findings hold up in the code, so I am fixing every one, including the two small ones.</p>`],
  ["did", `Fixed 8 findings, added tests, all tests passed`, [`Remove everything after the word cookie on the same line`, `Require Node 18.18 or later`, `Say <code>CHECK</code> if not all rules could be read`]],
  ["codex", `checks the repair, round 1`, `CHANGES_REQUIRED · 1 BROKEN, 4 LIMITED, 1 MINOR`, `<ul><li><strong>BROKEN</strong> A cookie that goes on in the next line is still printed.</li><li><strong>LIMITED</strong> <code>doctor</code> still follows a link if the whole <code>.claude</code> folder is one.</li></ul>`],
  ["say", `<p>This time I am closing the whole group of errors instead of patching single cases: everything after a sensitive word is cut before a line is chosen, and every part of a path is checked before it is read.</p>`],
  ["did", `Fixed 6 findings, added tests, all tests passed`, [`Tried cookies, passwords and private keys that span several lines`, `Tried links and locked folders`]],
  ["codex", `checks the repair, round 2`, `CHANGES_REQUIRED · 2 LIMITED, 2 MINOR`, `<ul><li><strong>LIMITED</strong> A special file in place of the settings file makes <code>doctor</code> wait for ever.</li></ul>`],
  ["say", `<p>No BROKEN finding is left, so the rules allow one more repair and one last check. I went over it again and also fixed a similar case that Codex had not named.</p>`],
  ["did", `Fixed 4 findings, added tests, all tests passed`, [`Read only ordinary files and folders`, `Tested with a time limit to be sure that nothing hangs`]],
  ["codex", `last check`, `PASS_WITH_MINOR_NOTES · 2 MINOR`, `<ul><li><strong>MINOR</strong> Two rare cases in which a message is incomplete.</li></ul>`],
  ["did", `Verified the review and made the commit`, [`The review matches the code: <code>"verified": true</code>`, `Made one release commit`, `Verified again after the commit: <code>"verified": true</code>`]],
  ["say", `<p><strong>Version 1.3.0 is ready for release.</strong> Nothing has been pushed yet, so the website and GitHub still show 1.2.0.</p><ul><li><strong>New:</strong> the <code>doctor</code> command, the reason when Codex stops, and the branch name in the <code>REVIEW_PENDING</code> line.</li><li><strong>Tests:</strong> every test that ran on this computer passed. One needs Linux and runs after the push.</li><li><strong>Codex:</strong> reviewed all 17 files. Every DANGER, BROKEN and LIMITED finding has been dealt with.</li><li><strong>Left open:</strong> two MINOR findings. I left them because a fix now would cancel the review.</li><li><strong>Your part:</strong> run <code>git push</code> to release it.</li></ul><p class="last">Standard: DONE (DevHarness 1.2.0)</p>`],
])}
</section>

<section class="band" id="compare"><h2>How it compares with similar tools</h2>
<p>These projects solve related problems, and several do far more than this one. The table looks at the points DevHarness puts its weight on. What the others are stronger in is described below it.</p>
${matrix("What DevHarness puts its weight on, and how the others compare", ["Tool", "Easy to use: no commands to learn", "Set up once for all projects", "Quick with small tasks", "Another model reviews", "Notices code changed after the review", "One status line says what is missing"], [
  ["DevHarness", 2, 2, 2, 2, 2, 2],
  ["Compound Engineering", 0, 0, 1, 1, 1, 0],
  ["Superpowers", 2, 2, 1, 0, 0, 0],
  ["GitHub Spec Kit", 0, 0, 1, 0, 0, 1],
  ["OpenSpec", 1, 0, 0, 0, 0, 0],
  ["BMad Method", 1, 0, 2, 0, 0, 0],
  ["Codex plugin", 1, 2, 0, 2, 0, 0],
].map(([name, ...n]) => [name, ...n.map((x) => mark(x, words))]))}
<p class="legend">${mark(2, words)}${mark(1, words)}${mark(0, words)}</p>
<p class="note">A dash means that the documentation we read does not present it as a focus, not that it is impossible.</p>
<h3>In more detail</h3>
${table(["Tool", "What it is", "How work gets reviewed", "Choose it when"], [
  ["DevHarness", "One short rule file, two guides and two helper scripts for Claude Code", "Always by another model from Standard mode up, and a script checks the evidence", "You use Claude Code and Codex, and want dependable reports without learning commands"],
  [link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering"), "A plugin of 36 skills around brainstorm, plan, build, review and capturing lessons, for 14 agent hosts", "Several reviewer roles. A pass by another model is added when the change warrants it", "You want a full skill library that builds up knowledge in each project"],
  [link("https://github.com/obra/superpowers", "Superpowers"), "A complete development method made of skills, with design sign-off and strict test-first work, for many agents", "Reviews by fresh subagents, per task or for the whole branch", "You want strong test discipline and like to approve the design first"],
  [link("https://github.com/github/spec-kit", "GitHub Spec Kit"), "A toolkit of processes and templates around specifications, for many agents", "The implementation is compared with the specification until the two converge", "The specification should lead, or a team needs a shared, customisable process"],
  [link("https://github.com/Fission-AI/OpenSpec", "OpenSpec"), "Lightweight specifications kept in the repository as a proposal, design and tasks per change, for 30+ tools", "You review the plan before code is written", "You want a lasting record of what each change was meant to do"],
  [link("https://github.com/bmad-code-org/BMAD-METHOD", "BMad Method"), "An agile method with specialist agents, from idea to delivery, plus optional modules", "Verification is part of the method, and a test module can be added", "You want guidance on product, design and architecture as well as code"],
  [link("https://github.com/openai/codex-plugin-cc", "Codex plugin for Claude Code"), "OpenAI's official bridge from Claude Code to Codex", "Codex reviews when you type the command, or through an optional review gate", "You want to call Codex yourself. DevHarness is built on this plugin"],
])}
<p class="note">Based on each project's own documentation, read on 25 December 2026. They change quickly, so check their pages before you choose.</p>
<h3>Can I combine them?</h3>
<p>Specification tools such as OpenSpec go well with DevHarness, because it follows whatever the project already prescribes. Single skills from other collections are fine too. Avoid running two complete workflows at once, since they would compete over when to plan and when to review.</p>
</section>

<section class="band tint" id="different"><h2>What makes it different</h2>
${cards("points", [
  [icon.print, `Evidence, not assurances`, `A review by a second model is available elsewhere. Here the review is also tied to one request and one exact state of the code. Change a reviewed file afterwards and the script notices. Commit it unchanged, and the review still counts.`],
  [icon.chat, `Nothing to learn`, `No command, no keyword. You write what you want, and the rules apply in every new Claude Code session.`],
  [icon.light, `Very little to maintain`, `Text and two command-line helpers. No background service, no hooks, no third-party packages. Longer guides are opened only when a task needs them.`],
  [icon.gap, `Honest when something is missing`, `A test that did not run or a review that failed shows up in the status instead of a footnote.`],
  [icon.undo, `Safe to try`, `The installer backs up every file it changes, stops if it meets something unexpected, and can restore the earlier state exactly.`],
  [icon.flask, `Tested itself`, `Thousands of test cases, run on macOS and Linux, cover the installer and the evidence check, including damaged files, edited files and answers that belong to another review.`],
])}
<h3>What it cannot do</h3>
<ul class="limits">
<li><strong>It instructs, it does not enforce.</strong> Claude usually follows the rules, but nothing stops a session that does not. Keep permission rules, the sandbox and branch protection.</li>
<li><strong>It guards against mix-ups, not forgery.</strong> The evidence shows that Codex answered this request about this code. It cannot prove that Codex understood it.</li>
<li><strong>The fingerprint does not see everything.</strong> Files ignored by Git are left out. The contents of submodules and nested repositories, and files that may hold secrets, are not read, only listed.</li>
<li><strong>Review costs time and usage</strong> on both subscriptions, and there is no automatic replacement if one runs out.</li>
<li><strong>It is made for Claude Code with Codex.</strong> Support for other AI agents is in development.</li>
</ul>
<p>${link(`${REPO}/blob/main/LIMITATIONS.md`, "All known limitations")}</p>
</section>

<section class="band" id="start"><h2>Get started</h2>
<ol class="route down">
<li><h3>What you need</h3>
<ul>
<li>Claude Code, Node 18.18 or later and Git, on macOS or Linux</li>
<li>The official Codex plugin, with Codex signed in. In Claude Code:</li>
</ul>
${code("/plugin marketplace add openai/codex-plugin-cc\n/plugin install codex@openai-codex\n/reload-plugins\n/codex:setup")}</li>
<li><h3>Install</h3>
<p>In Terminal, not inside Claude. The sandbox stops Claude from changing its own rules, and that is intended.</p>
${code(`git clone ${REPO}.git\ncd dev-harness\nsh scripts/install.sh install`)}
<p>This adds one rule in <code>~/.claude/rules</code> and the package in <code>~/.dev-harness</code>. Your settings, hooks, plugins and CLAUDE.md stay as they are.</p></li>
<li><h3>Let Codex out of the sandbox, if you use it</h3>
<p>With Claude Code's sandbox on, Codex cannot start, so work that needs a review ends as <code>REVIEW_PENDING</code>, and Critical work stops before its risky part as <code>BLOCKED</code> or <code>NEEDS_DECISION</code>. You can allow it per project by merging this into <code>.claude/settings.local.json</code>:</p>
${code('{\n  "sandbox": {\n    "excludedCommands": ["node *codex-companion.mjs* task *"]\n  }\n}')}
<p>The matching command then runs with your full access. ${link(`${REPO}/blob/main/docs/sandbox-compatibility.md`, "Read what you accept with it")} before you add the line.</p>
<p><strong>Is everything ready?</strong> Run <code>sh ~/.dev-harness/scripts/install.sh doctor</code> in your project, in Terminal. It looks for the Codex plugin, the login, the sandbox line and other rules that may compete, says what to do for each missing part, and changes nothing.</p></li>
<li><h3>Ask for something</h3>
<p>Open a new chat, or type <code>/compact</code> in an open one to load the rules, and write what you want:</p>
${table(["You write", "What to expect"], [
  ["“There's a typo in the README heading.”", "A direct edit and a short report"],
  ["“Let admins filter users by sign-up date.”", "A short approach, code with tests, a Codex review, repairs, a report"],
  ["“Admins should be able to keep private notes about a user.”", "A plan that Codex critiques first, because new restricted data is stored"],
  ["“Give loyal customers a discount.”", "One message with the open product decisions, and a recommendation"],
  ["“What does this function do?”", "Just an answer, with no workflow around it"],
])}</li>
<li><h3>Add your project's facts (optional)</h3>
<p>Copy the parts you need from ${link(`${REPO}/blob/main/templates/project-guardrails.md`, "the project template")} into the project's CLAUDE.md or AGENTS.md: which checks to run, what data is sensitive, what always needs your go-ahead. On project matters, these instructions win.</p></li>
</ol>
<h3>Update without a restart</h3>
<p>Type this in your Claude chat, with the exclamation mark:</p>
${code("! sh ~/.dev-harness/scripts/install.sh update")}
<p>It downloads the newest release, checks every file, saves the old state and installs. Claude sees the result, reads the new rules and goes on in the same chat. Your other open chats notice the new version at the start of their next task, or at once if you type <code>/compact</code>.</p>
<p><strong>Which version is this chat using?</strong> Look at the last line of any report, such as <code>Standard: DONE (DevHarness %VERSION%)</code>, or ask Claude.</p>
<h3>Everyday commands</h3>
${table(["Goal", "Command"], [
  ["Check the installation", "<code>sh ~/.dev-harness/scripts/install.sh verify</code>"],
  ["See what is missing for a review", "<code>sh ~/.dev-harness/scripts/install.sh doctor</code>"],
  ["Update to the newest release", "<code>sh ~/.dev-harness/scripts/install.sh update</code>"],
  ["Turn it off, keep the package", "<code>sh ~/.dev-harness/scripts/install.sh disable</code>"],
  ["List the saved states", "<code>sh ~/.dev-harness/scripts/install.sh backups</code>"],
  ["Remove it", "<code>sh ~/.dev-harness/scripts/install.sh remove</code>"],
])}
<p>${link(`${REPO}/blob/main/docs/troubleshooting.md`, "Troubleshooting")} · ${link(`${REPO}/blob/main/docs/rollback.md`, "Going back to an earlier state")}</p>
</section>

<section class="band tint" id="faq"><h2>Questions and answers</h2>
${faq([
  ["What may I do with the code?", "It is open source under the MIT License. You may use, change and share it, also commercially, as long as the copyright and licence text stay with it."],
  ["Does DevHarness work with the skills I already have in Claude Code?", "Yes. You do not have to remove or change anything. The installer does not touch your skills, and Claude keeps using them for single steps, such as interface design or writing documents. Only skills that run a whole build, review or shipping loop should not be used for the same task, because then two workflows compete. In that case the DevHarness rules say that DevHarness decides. These are instructions, so Claude may occasionally follow the wrong set."],
  ["How does it differ from Compound Engineering, and what does it do better?", `They have different goals. ${link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering")} is a broad library of 36 skills, from idea to pull request. It works in 14 agent hosts and writes lessons down for the next task. DevHarness is one short policy about a dependable result. It is the stronger choice in four points:</p><ul><li><strong>Review by another model:</strong> Codex reviews every task from Standard mode up. Compound Engineering uses another model when you ask or when it sees a serious risk, and falls back to a reviewer on the same host if that model is not available. DevHarness then reports <code>REVIEW_PENDING</code>.</li><li><strong>Evidence:</strong> Compound Engineering records the reviewed commit and reviewers. DevHarness also has a script that compares the review with the present code, including uncommitted changes, so a later edit cancels it.</li><li><strong>Final status:</strong> one line says whether the work is done, and if not, what is missing and what you can choose.</li><li><strong>Effort:</strong> there are no commands to learn.</li></ul><p>Compound Engineering is stronger in product ideas, specialist reviewers, collected knowledge and choice of tools. This compares the documentation as of 25 December 2026. We have not measured which one leads to fewer bugs.`],
  ["Do I need both a Claude and a Codex subscription?", "You need access to both for the full workflow. Without Codex, Simple tasks work normally. Standard work and the reversible parts of Complex work are finished and end as <code>REVIEW_PENDING</code>. For Critical work, Claude only investigates and prepares, then reports <code>BLOCKED</code> or <code>NEEDS_DECISION</code>."],
  ["Does it slow down small tasks?", "Hardly. A Simple task gets an edit, a targeted check and a report. Plain questions get a plain answer."],
  ["Why not let Claude review its own code?", "It does check its own work. But a reviewer that shares the author's assumptions tends to miss the same things. A different model is no guarantee, only a more independent look."],
  ["How often does Codex check a repair?", "Twice at most, and once more if only a LIMITED finding is left. The script counts the rounds and refuses one too many. Claude then reports what is still open, and you decide whether to allow another. A review that failed for technical reasons does not count as a round."],
  ["Does a review still count after I commit?", "Yes, if the content is the same. That also holds when several commits are joined into one. The check then also makes sure that every reviewed file is in the commit and that nothing unreviewed came in. It does not work where Git changes files while committing, such as line endings or LFS, or for the first commit of a repository."],
  ["What if Claude and Codex disagree?", "Claude tests the finding against the code. If it is real, it gets fixed. If it is wrong, Claude rejects it and shows the evidence. Serious findings that nobody could settle keep the status at <code>BLOCKED</code> or <code>NEEDS_DECISION</code>."],
  ["Why does DevHarness instruct instead of enforce?", "Because the decisions that matter most need judgement: how risky a change is, whether a finding is real, whether a test proves anything. A script can block a command, but it cannot decide those. Strict blocking would also stop legitimate work and need hooks in your settings, while plain text is easy to read, change and remove. The price is that Claude can miss a rule. So DevHarness adds two things: a script that checks whether a review really covers the present code, and a status that names what is missing. Leave hard limits to tools built for them: permission rules, the sandbox, branch protection and required CI checks. Use both."],
  ["Will it push or deploy by itself?", "The rules forbid pushing, merging, deploying and deleting data unless you ask for that action. They are instructions, so protect important branches and environments as well."],
  ["Does it send my code anywhere?", "DevHarness has no server and collects nothing. Claude Code and Codex send what they read to their providers, as they always do. Claude is told never to pass secrets to Codex, and the evidence script never opens files such as <code>.env</code>."],
  ["Does it work with my editor and language?", "Yes. It works in any Claude Code session, whatever the terminal, editor or programming language."],
  ["Can I turn it off for one project?", `Yes. Add <code>{ "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness.md"] }</code> to the project's <code>.claude/settings.local.json</code>.`],
  ["Can I change the rules?", "Yes. An update replaces your edited file, but saves it in the backup first and tells you. For project-specific rules, use the project's CLAUDE.md, which updates never touch."],
  ["Why does it say REVIEW_PENDING when every check passed?", "Because the review is not settled. Codex may have been unable to start, its answer may not have passed the evidence check, the code may have changed after the review, or the last review may have left a limited defect open. Claude says which it is, and names the branch and your choices on the same line. If the reason is that Codex does not start, <code>install.sh doctor</code> shows what is missing. The limit is two repair rounds, plus one last check if only limited defects remain. Without it, two AI models could go on correcting each other at your expense."],
  ["Why does it say BLOCKED when the code looks finished?", "Usually a required check could not run, often browser tests that need a local port. Claude names the exact command. Run it yourself, and Claude continues from the result."],
])}
</section>`,
};
