import { REPO, code, faq, link, table } from "../layout.mjs";

export default {
  lang: "en", dir: "",
  title: "DevHarness Policy: Claude Code owns the task, Codex reviews it",
  description: "Development rules for Claude Code. Claude carries a task from request to report, Codex reviews it independently, and you decide on product and risk.",
  ui: { skip: "Skip to content", nav: "Sections", other: "Tiếng Việt", otherLang: "vi", start: "Install it", version: "Version", releases: "Releases",
    releasesIntro: "This page is rebuilt with every release, so it always describes the latest version.", releaseId: "Release id of version",
    licence: "MIT License", copy: "Copy", copied: "Copied", failed: "Select and copy" },
  nav: [["why", "Why"], ["how", "How it works"], ["compare", "Compare"], ["start", "Get started"], ["faq", "Q&amp;A"], ["releases", "Releases"]],
  headline: "Claude Code does the work. Codex checks it. You decide what matters.",
  lead: `<p>DevHarness Policy is a set of rules for Claude Code. Ask for a change in plain words. Claude picks as much process as the risk calls for, builds and tests the change, has a second AI model review it, and tells you honestly where it stands.</p>`,
  map: { caption: "Which steps a task goes through, by risk", step: "Step", modes: ["Simple", "Standard", "Complex", "Critical"], yes: "Yes", no: "No",
    steps: ["Read the request and pick the mode", "Assess the risk, plan the way back", "Codex critiques the plan", "You authorise the risky step", "Build the change", "Run the project's checks", "Codex reviews the code", "Repair, two rounds at most", "Report with one clear status"] },
  body: `
<section class="band" id="why"><h2>Why this project exists</h2>
<p>AI coding agents write code quickly. Trusting the result is the slow part. Four problems keep coming back:</p>
<div class="cols">
<div><h3>The author marks its own work</h3><p>An agent that misread the request will usually misread it again when it reviews itself. A second model, with its own view of the code, has a better chance of noticing.</p></div>
<div><h3>“Done” can mean anything</h3><p>Sometimes the tests passed. Sometimes they never ran, or the review stopped halfway. The final message can sound the same either way.</p></div>
<div><h3>One process for every task</h3><p>A typo does not need a plan. A change to who can read personal data does. Fixed workflows are too heavy for the first or too light for the second.</p></div>
<div><h3>You become the messenger</h3><p>Copying feedback between two AI tools and answering technical questions the agent could settle itself takes the time you hoped to save.</p></div>
</div>
<h3>An example from our own pilot</h3>
<p>Under version 1.0.5, a new database table for private notes was treated as routine work and reported as <code>DONE</code>, although the project's browser tests had not run. Version 1.0.6 closed both gaps: any change to the database schema now gets at least the Complex mode, and a required check that did not run makes the status <code>BLOCKED</code>.</p>
</section>

<section class="band tint" id="how"><h2>The solution: clear roles, risk-based steps, checked evidence</h2>
<div class="cols">
<div><h3>Claude owns the task</h3><p>It plans, writes, tests and repairs, and settles naming, structure and other reversible technical choices by itself.</p></div>
<div><h3>Codex is an independent critic</h3><p>It reads the actual files, read-only. Its findings are evidence to weigh. Claude checks each one before acting on it, and Codex cannot approve anything on your behalf.</p></div>
<div><h3>You own the decisions</h3><p>Product intent, new costs, sensitive data, and anything hard to undo: deploying, pushing, deleting data. Questions come in one message, with a recommendation first.</p></div>
</div>
<h3>Four modes, chosen by risk</h3>
<p>The choice depends on facts about the change, not on its size. If several rows fit, the highest one counts.</p>
${table(["Mode", "Typical work", "What is added"], [
  ["Simple", "A typo, a small style change, a bug with an obvious cause", "A targeted check. No Codex, no plan file"],
  ["Standard", "A feature, an endpoint, a fix across several files, within the existing data and access rules", "Tests and an independent code review"],
  ["Complex", "Any database schema change, restricted data in a new place, a new module or integration", "Codex critiques the plan before the first edit"],
  ["Critical", "Sign-in and permissions, payments, personal data, irreversible steps, production", "Risk assessment, a way back, and your authorisation for anything restricted"],
])}
<h3>How a review is tied to the code</h3>
<p>“Codex said it is fine” is easy to write. A small script checks whether that holds:</p>
<ol>
<li><strong>Request.</strong> The script takes a fingerprint of the code, lists every changed file and issues a one-time ID.</li>
<li><strong>Review.</strong> Codex reads the files and returns findings with a severity, a verdict, the ID and the fingerprint.</li>
<li><strong>Check.</strong> The script looks up the stored answer to exactly that request and compares the chat, the times, the read-only flag, the files read and the current code.</li>
<li><strong>Result.</strong> If the code has changed or a file was left out, the review does not count and the status cannot be <code>DONE</code>.</li>
</ol>
<h3>What the final status means</h3>
${table(["Status", "Meaning", "What you do"], [
  ["<code>DONE_SIMPLE</code>", "A Simple task, and its checks passed", "Nothing"],
  ["<code>DONE</code>", "Every required check passed, a verified review covers this version, and all serious findings are settled", "Nothing"],
  ["<code>DONE_WITH_OPEN_P2</code>", "As above, with one limited defect left open and named", "Decide whether you accept it"],
  ["<code>REVIEW_PENDING</code>", "Built and checked, but the independent review is missing", "Restore access to Codex, or review it yourself"],
  ["<code>NEEDS_DECISION</code>", "Waiting for a decision only you can make", "Answer the question"],
  ["<code>BLOCKED</code>", "Claude cannot continue, or a required check failed or did not run", "Run the command Claude names, or remove the obstacle"],
])}
</section>

<section class="band" id="compare"><h2>How it compares with similar tools</h2>
<p>These projects solve related problems, and several do far more than this one. The table shows where each puts its weight.</p>
${table(["Tool", "What it is", "How work gets reviewed", "Choose it when"], [
  ["DevHarness Policy", "One short rule file, two guides and two helper scripts for Claude Code", "Always by another model from Standard mode up, and a script checks the evidence", "You use Claude Code and Codex, and want dependable reports without learning commands"],
  [link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering"), "A plugin of 39 skills around brainstorm, plan, build, review and capturing lessons, for 14 agent hosts", "Several reviewer roles. A pass by another model is added when the change warrants it", "You want a full skill library that builds up knowledge in each project"],
  [link("https://github.com/obra/superpowers", "Superpowers"), "A complete development method made of skills, with design sign-off and strict test-first work, for many agents", "Reviews by fresh subagents, per task or for the whole branch", "You want strong test discipline and like to approve the design first"],
  [link("https://github.com/github/spec-kit", "GitHub Spec Kit"), "A toolkit of processes and templates around specifications, for many agents", "The implementation is compared with the specification until the two converge", "The specification should lead, or a team needs a shared, customisable process"],
  [link("https://github.com/Fission-AI/OpenSpec", "OpenSpec"), "Lightweight specifications kept in the repository as a proposal, design and tasks per change, for 30+ tools", "You review the plan before code is written", "You want a lasting record of what each change was meant to do"],
  [link("https://github.com/bmad-code-org/BMAD-METHOD", "BMad Method"), "An agile method with specialist agents, from idea to delivery, plus optional modules", "Verification is part of the method, and a test module can be added", "You want guidance on product, design and architecture as well as code"],
  [link("https://github.com/openai/codex-plugin-cc", "Codex plugin for Claude Code"), "OpenAI's official bridge from Claude Code to Codex", "Codex reviews when you type the command, or through an optional review gate", "You want to call Codex yourself. DevHarness is built on this plugin"],
])}
<p class="note">Based on each project's own documentation, read on 24 December 2026. They change quickly, so check their pages before you choose.</p>
<h3>Can I combine them?</h3>
<p>Specification tools such as OpenSpec go well with DevHarness, because it follows whatever the project already prescribes. Single skills from other collections are fine too. Avoid running two complete workflows at once, since they would compete over when to plan and when to review.</p>
</section>

<section class="band tint" id="different"><h2>What makes it different</h2>
<div class="cols">
<div><h3>Evidence, not assurances</h3><p>A review by a second model is available elsewhere. Here the review is also tied to one request and one exact state of the code. Change a line afterwards and the script notices.</p></div>
<div><h3>Nothing to learn</h3><p>No command, no keyword. You write what you want, and the rules apply in every new Claude Code session.</p></div>
<div><h3>Very little to maintain</h3><p>Text and two command-line helpers. No background service, no hooks, no third-party packages. Longer guides are opened only when a task needs them.</p></div>
<div><h3>Honest when something is missing</h3><p>A test that did not run or a review that failed shows up in the status instead of a footnote.</p></div>
<div><h3>Safe to try</h3><p>The installer backs up every file it changes, stops if it meets something unexpected, and can restore the earlier state exactly.</p></div>
<div><h3>Tested itself</h3><p>About 300 offline tests cover the installer and the evidence check, including damaged files, edited files and answers that belong to another review.</p></div>
</div>
<h3>What it cannot do</h3>
<ul>
<li><strong>It instructs, it does not enforce.</strong> Claude usually follows the rules, but nothing stops a session that does not. Keep permission rules, the sandbox and branch protection.</li>
<li><strong>It guards against mix-ups, not forgery.</strong> The evidence shows that Codex answered this request about this code. It cannot prove that Codex understood it.</li>
<li><strong>Review costs time and usage</strong> on both subscriptions, and there is no automatic replacement if one runs out.</li>
<li><strong>It is made for Claude Code with Codex.</strong> Other agents are not supported.</li>
</ul>
<p>All known limitations are in <code>LIMITATIONS.md</code> in the package.</p>
</section>

<section class="band" id="start"><h2>Get started</h2>
<h3>1. What you need</h3>
<ul>
<li>Access to the repository. It is private at the moment, so its owner has to invite your GitHub account</li>
<li>Claude Code, Node and Git, on macOS or Linux</li>
<li>The official Codex plugin, with Codex signed in. In Claude Code:</li>
</ul>
${code("/plugin marketplace add openai/codex-plugin-cc\n/plugin install codex@openai-codex\n/reload-plugins\n/codex:setup")}
<h3>2. Install</h3>
<p>In Terminal, not inside Claude. The sandbox stops Claude from changing its own rules, and that is intended.</p>
${code(`git clone ${REPO}.git\ncd dev-harness\nsh scripts/install.sh install`)}
<p>This adds one rule in <code>~/.claude/rules</code> and the package in <code>~/dev-harness-policy</code>. Your settings, hooks, plugins and CLAUDE.md stay as they are.</p>
<h3>3. Let Codex out of the sandbox, if you use it</h3>
<p>With Claude Code's sandbox on, Codex cannot start, and work that needs a review ends as <code>REVIEW_PENDING</code>. You can allow it per project by merging this into <code>.claude/settings.local.json</code>:</p>
${code('{\n  "sandbox": {\n    "excludedCommands": ["node *codex-companion.mjs* task *"]\n  }\n}')}
<p>The matching command then runs with your full access. Read what you accept with it in <code>docs/sandbox-compatibility.md</code> before you add the line.</p>
<h3>4. Ask for something</h3>
<p>Open a new chat, since older ones still have the old rules, and write what you want:</p>
${table(["You write", "What to expect"], [
  ["“There's a typo in the README heading.”", "A direct edit and a short report"],
  ["“Let admins filter users by sign-up date.”", "A short approach, code with tests, a Codex review, repairs, a report"],
  ["“Admins should be able to keep private notes about a user.”", "A plan that Codex critiques first, because new restricted data is stored"],
  ["“Give loyal customers a discount.”", "One message with the open product decisions, and a recommendation"],
  ["“What does this function do?”", "Just an answer, with no workflow around it"],
])}
<h3>5. Add your project's facts (optional)</h3>
<p>Copy the parts you need from <code>templates/project-guardrails.md</code> into the project's CLAUDE.md or AGENTS.md: which checks to run, what data is sensitive, what always needs your go-ahead. On project matters, these instructions win.</p>
<h3>Everyday commands</h3>
${table(["Goal", "Command"], [
  ["Check the installation", "<code>sh ~/dev-harness-policy/scripts/install.sh verify</code>"],
  ["Update, from the cloned folder", "<code>git pull &amp;&amp; sh scripts/install.sh install</code>"],
  ["Turn it off, keep the package", "<code>sh ~/dev-harness-policy/scripts/install.sh disable</code>"],
  ["List the saved states", "<code>sh ~/dev-harness-policy/scripts/install.sh backups</code>"],
  ["Remove it", "<code>sh ~/dev-harness-policy/scripts/install.sh remove</code>"],
])}
<p>In <code>~/dev-harness-policy/docs</code> you will find <code>troubleshooting.md</code> for problems and <code>rollback.md</code> for going back to an earlier state.</p>
</section>

<section class="band tint" id="faq"><h2>Questions and answers</h2>
${faq([
  ["Can I get the code, and what may I do with it?", "The repository is private, so you need an invitation from its owner. The code is under the MIT License: whoever receives a copy may use, change and share it, as long as the copyright and licence text stay with it."],
  ["Do I need both a Claude and a Codex subscription?", "You need access to both for the full workflow. Without Codex, Simple tasks work normally, and anything that needs a review ends as <code>REVIEW_PENDING</code>."],
  ["Does it slow down small tasks?", "Hardly. A Simple task gets an edit, a targeted check and a report. Plain questions get a plain answer."],
  ["Why not let Claude review its own code?", "It does check its own work. But a reviewer that shares the author's assumptions tends to miss the same things. A different model is no guarantee, only a more independent look."],
  ["What if Claude and Codex disagree?", "Claude tests the finding against the code. If it is real, it gets fixed. If it is wrong, Claude rejects it and shows the evidence. Serious findings that nobody could settle keep the status at <code>BLOCKED</code> or <code>NEEDS_DECISION</code>."],
  ["Will it push or deploy by itself?", "The rules forbid pushing, merging, deploying and deleting data unless you ask for that action. They are instructions, so protect important branches and environments as well."],
  ["Does it send my code anywhere?", "DevHarness has no server and collects nothing. Claude Code and Codex send what they read to their providers, as they always do. Claude is told never to pass secrets to Codex, and the evidence script never opens files such as <code>.env</code>."],
  ["Does it work with my editor and language?", "Yes. It works in any Claude Code session, whatever the terminal, editor or programming language."],
  ["Can I turn it off for one project?", `Yes. Add <code>{ "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness-policy.md"] }</code> to the project's <code>.claude/settings.local.json</code>.`],
  ["Can I change the rules?", "Yes. An update replaces your edited file, but saves it in the backup first and tells you. For project-specific rules, use the project's CLAUDE.md, which updates never touch."],
  ["Why does it say BLOCKED when the code looks finished?", "Usually a required check could not run, often browser tests that need a local port. Claude names the exact command. Run it yourself, and Claude continues from the result."],
])}
</section>`,
};
