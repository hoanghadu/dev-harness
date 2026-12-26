import { REPO, cards, chat, code, faq, link, map, matrix, route, table } from "../layout.mjs";
import { icon, mark, severity, status, why } from "../art.mjs";

const words = ["文档未列为重点", "部分支持或按需使用", "核心功能"];

export default {
  lang: "zh-CN", dir: "zh/",
  title: "DevHarness：Claude Code 负责执行，Codex 独立审查",
  description: "为 Claude Code 制定的开发规则。Claude 从接到需求到汇报结果全程负责，Codex 独立审查，产品和风险相关的决定由你来做。",
  ui: { skip: "跳到正文", nav: "章节", other: "English", otherLang: "en", start: "安装", version: "版本", releases: "发布记录",
    releasesIntro: "每次发布都会重新生成本页，因此这里介绍的始终是最新版。", releaseId: "发布标识 · 版本",
    older: "历史版本", licence: "MIT 许可证", source: "源代码", issues: "反馈问题", downloads: "GitHub 发布记录", changelog: "完整变更日志（英文）", copy: "复制", copied: "已复制", failed: "请选中文本后复制" },
  nav: [["why", "为什么"], ["how", "解决方案"], ["report", "运作方式"], ["compare", "对比"], ["different", "特点"], ["start", "上手"], ["faq", "问答"], ["releases", "发布"]],
  headline: "Claude Code 负责执行，Codex 负责审查，关键决定由你来做。",
  lead: `<p>DevHarness 是一套适用于 Claude Code 的规则。用平常的话说出你想改什么。Claude 根据风险选用相应的流程，实现并测试变更，请另一个 AI 模型审查，最后如实汇报任务状态。</p>`,
  journey: { alt: "任务流程：你提出修改需求，Claude 实现并测试，Codex 独立审查，脚本核验证据，最后用一项明确的状态告诉你结果。", ask: "你提需求", build: "Claude 实现并测试", review: "独立审查", check: "脚本核验证据", status: "明确状态" },
  body: `
<section class="band" id="why"><h2>为什么做这个项目</h2>
<p>AI 编程 agent 写代码很快，费时间的是判断结果是否可靠。以下四个问题反复出现：</p>
${cards("pictures", [
  [why.self, `自己写，自己审`, `如果 agent 一开始就理解错了需求，自己审查时通常还会按同样的错误理解去检查。另一个模型会用自己的视角读代码，更有可能看出哪里理解错了。`],
  [why.done, `一句“做完了”说明不了什么`, `有时测试确实通过了，有时根本没跑测试，或是审查做到一半就停了。这几种情况下，最后的回复听起来可能都一样。`],
  [why.same, `所有任务都走同一套流程`, `改个错别字不用写计划，调整谁能读取个人数据就得先有计划。固定流程要么让改错别字变得太麻烦，要么不足以应对访问权限变更。`],
  [why.messenger, `你成了传话人`, `在两个 AI 工具之间来回复制反馈，还要回答 agent 本来能自己解决的技术问题，原本想省下的时间就这么花掉了。`],
])}
<aside class="story"><h3>我们自己试用时遇到的例子</h3>
<p>试用 1.0.5 版时，我们把为私密备注新建数据库表当作常规任务。项目的浏览器测试还没跑，任务就报了 <code>DONE</code>。1.0.6 版补上了这两个缺口：所有数据库结构变更至少要用 Complex 模式，只要有必跑的检查没执行，状态就是 <code>BLOCKED</code>。</p></aside>
</section>

<section class="band tint" id="how"><h2>解决方案：明确分工，按风险选流程，核验证据</h2>
${cards("roles", [
  [icon.pencil, `Claude 负责执行任务`, `Claude 负责规划、写代码、测试和修复。命名、结构等可撤销的技术决定，也由 Claude 自己做。`],
  [icon.lens, `Codex 负责独立审查`, `Codex 直接以只读方式查看文件。它指出的问题是判断时要考虑的证据。Claude 逐条核实后再处理，Codex 无权代你批准任何事项。`],
  [icon.fork, `需要拍板的事由你决定`, `产品要做什么、要不要增加开支、怎么处理敏感数据，都由你决定。部署、推送、删除数据等难以撤销的操作，也要由你决定。Claude 会在一条消息里先给出建议，再列出需要你回答的问题。`],
])}
<h3>按风险选择四种模式</h3>
<p>选哪种模式，要看改动涉及哪些内容，与改动大小无关。如果符合多行的描述，以风险最高的一行为准。</p>
${map({ caption: "不同风险的任务要走哪些步骤", step: "步骤", modes: ["Simple", "Standard", "Complex", "Critical"], yes: "是", no: "否",
    steps: ["读懂需求并选择模式", "评估风险，规划回退方案", "Codex 审查计划", "由你授权高风险操作", "实现变更", "运行项目检查", "Codex 审查代码", "在次数上限内修复并复查", "汇报并给出明确状态"] })}
${table(["模式", "典型任务", "增加哪些步骤"], [
  [`<span class="mode m0">Simple</span>`, "改错别字、小幅调整样式、修复原因明确的 bug", "做一次针对性检查。无需 Codex，也不用写计划文件"],
  [`<span class="mode m1">Standard</span>`, "在现有数据和访问规则范围内，新增功能或接口，或修复涉及多个文件的问题", "运行测试，由另一模型独立审查代码"],
  [`<span class="mode m2">Complex</span>`, "任何数据库结构变更、在新位置存放访问受限的数据、新增模块或集成", "开始修改前，由 Codex 审查计划"],
  [`<span class="mode m3">Critical</span>`, "登录和权限、支付、个人数据、不可逆操作、生产环境", "评估风险，准备回退方案，所有受限操作都须经你授权"],
])}
<h3>如何确认审查对应的是这份代码</h3>
<p>写一句“Codex 说没问题”很容易。一段小脚本会核验这句话有没有依据：</p>
${route("across", [
  [`发起请求`, `<p>脚本计算代码指纹，列出所有变更文件，分配一次性请求 ID，并生成完整的审查请求。</p>`, icon.print],
  [`审查`, `<p>Codex 读取文件，返回发现的问题及其严重级别、审查结论、ID 和代码指纹。</p>`, icon.lens],
  [`核验`, `<p>脚本找出为这次请求保存的那条回复，核对会话记录、时间、只读标记、读取过的文件和当前代码。</p>`, icon.compare],
  [`结果`, `<p>只要应审查的文件有改动或有遗漏，这次审查就不算数，状态也不能是 <code>DONE</code>。</p>`, icon.signal],
])}
<div class="verdicts" role="group" aria-label="脚本如何判定审查是否有效"><p class="yes"><span>审查范围内的文件没有变化</span><b><code>5d73f3…</code><i>=</i><code>5d73f3…</code></b><strong>审查有效</strong></p><p class="no"><span>审查范围内有文件在审查后改动</span><b><code>5d73f3…</code><i>≠</i><code>a91c04…</code></b><strong>审查无效</strong></p></div>
<h3>最终状态是什么意思</h3>
${table(["状态", "含义", "你需要做什么"], [
  [status("ok", "DONE_SIMPLE"), "任务采用 Simple 模式，检查已通过", "无需操作"],
  [status("ok", "DONE"), "所有必跑的检查都已通过，通过核验的审查覆盖当前版本，所有严重问题均已解决", "无需操作"],
  [status("part", "DONE_WITH_KNOWN_ISSUE"), "满足上述条件，同时明确说明仍有一项影响有限的缺陷", "决定是否接受"],
  [status("wait", "REVIEW_PENDING"), "变更已实现，检查也做了，但还没有审查、审查未通过核验、审查未覆盖最终代码，或仍有影响有限的缺陷待解决。状态行会说明原因，并给出本次任务所在的分支", "从 Claude 给出的选项中选一个，例如再检查一次"],
  [status("ask", "NEEDS_DECISION"), "等待只有你才能做的决定", "回答问题"],
  [status("stop", "BLOCKED"), "Claude 无法继续，或有必跑的检查失败或没运行", "运行 Claude 指明的命令，或排除障碍"],
])}
<h3>问题有多严重：从 DANGER 到 MINOR</h3>
<p>Codex 会给发现的每个问题定级。问题级别决定 Claude 能不能报任务完成。下面的例子都来自同一个需求：“让管理员能按注册日期筛选用户。”1.2.0 版之前，报告用 P0、P1、P2 和 P3 表示这四个级别，用 <code>DONE_WITH_OPEN_P2</code> 表示 <code>DONE_WITH_KNOWN_ISSUE</code>。</p>
${table(["级别", "含义", "示例", "对状态的影响"], [
  [severity(0), "危险：数据丢失、严重安全问题，或方案从根本上就错了", "打开筛选功能会删除所选日期范围之外的用户", "不能算完成：<code>BLOCKED</code> 或 <code>NEEDS_DECISION</code>"],
  [severity(1), "严重故障：主要功能出错、重要功能失效，或存在影响较大的安全问题", "列表也显示了其他公司的用户", "不能算完成：<code>BLOCKED</code> 或 <code>NEEDS_DECISION</code>"],
  [severity(2), "影响有限：有影响不大的实际缺陷，或缺少重要测试", "漏掉了最后一天注册的用户", "修复或证实问题不成立后，才能报 <code>DONE</code>。问题未解决时，最多只能报 <code>REVIEW_PENDING</code>。如果决定保留问题并说明理由，最多只能报 <code>DONE_WITH_KNOWN_ISSUE</code>"],
  [severity(3), "轻微：小问题", "两个变量的名字容易让人误解", "不影响 <code>DONE</code>"],
])}
<p>Claude 会先对照代码逐条核实审查意见。证实不成立的问题不再计入。可选的改进会标为建议，不定级。</p>
<h3>Codex 会给出什么结论</h3>
<p>每次审查最后还会给出一项结论。能不能报完成，要看问题级别和审查结论中哪个更严格。即使结论是 <code>PASS</code>，还有 BROKEN 问题就不能算完成。即使没有发现任何问题，只要结论是 <code>BLOCK</code>，也不能报 <code>DONE</code>，除非有证据或新的检查结果解除了阻塞。</p>
${table(["审查结论", "含义"], [
  ["<code>PASS</code>", "没有待修复的问题"],
  ["<code>PASS_WITH_MINOR_NOTES</code>", "只有 MINOR 问题"],
  ["<code>CHANGES_REQUIRED</code>", "变更引入了需要修复的 BROKEN 或 LIMITED 问题"],
  ["<code>BLOCK</code>", "发现 DANGER 问题，或方案本身有误"],
  ["<code>INCONCLUSIVE</code>", "Codex 无法检查这次变更，最多只能报 <code>REVIEW_PENDING</code>"],
])}
</section>

<section class="band" id="report"><h2>运作方式</h2>
<p>下面这段会话记录了 DevHarness 1.3.0 版是怎么做出来的。每次审查前，本机测试都全部通过了，但 Codex 每次还是发现了问题。</p>
${chat({ caption: "根据真实会话编辑，有删节。展开一行即可查看具体步骤。", title: "DevHarness 1.3.0", you: "你", reply: "回复…" }, [
  ["you", `做一个 <code>doctor</code> 命令，检查本机是否满足 Codex 审查的所有条件，再把分支名加到 <code>REVIEW_PENDING</code> 状态行里`],
  ["say", `<p>使用 Standard 模式：我会在现有结构内加一条命令，不涉及数据或访问权限。我也会把 Codex 中途停止时的报错写清楚，让 <code>REVIEW_PENDING</code> 状态行能说明原因。</p>`],
  ["did", `修改了 17 个文件，本机测试全部通过`, [`为 <code>doctor</code> 和报错信息编写代码和测试`, `更新了文档和网站的双语内容`, `并行跑完了整套测试`]],
  ["codex", `审查全部变更`, `CHANGES_REQUIRED · 1 BROKEN, 5 LIMITED, 2 MINOR`, `<ul><li><strong>BROKEN</strong> 新的报错隐藏了第一个 cookie，却把第二个打印出来了。</li><li><strong>LIMITED</strong> 即使 Node 版本太低，<code>doctor</code> 也会显示 OK。</li><li><strong>LIMITED</strong> <code>doctor</code> 没能读取目录，却报告说没有其他规则。</li></ul>`],
  ["say", `<p>我对照代码核实了这八个问题，全部属实。我会都修掉，包括那两个小问题。</p>`],
  ["did", `修复了 8 个问题，补了测试，测试全部通过`, [`删除同一行中 cookie 这个词之后的所有内容`, `要求 Node 18.18 或更高版本`, `有规则无法读取时显示 <code>CHECK</code>`]],
  ["codex", `第 1 轮复查修复结果`, `CHANGES_REQUIRED · 1 BROKEN, 4 LIMITED, 1 MINOR`, `<ul><li><strong>BROKEN</strong> 跨行的 cookie 仍会打印出来。</li><li><strong>LIMITED</strong> <code>doctor</code> 仍会沿链接读取，哪怕 <code>.claude</code> 目录本身就是链接。</li></ul>`],
  ["say", `<p>这次我会一起解决这类问题，避免逐个打补丁。先删掉敏感词之后的所有内容，再选要显示的行。读取文件前，先逐级检查路径。</p>`],
  ["did", `修复了 6 个问题，补了测试，测试全部通过`, [`测试跨多行的 cookie、密码和私钥`, `测试链接和无法访问的目录`]],
  ["codex", `第 2 轮复查修复结果`, `CHANGES_REQUIRED · 2 LIMITED, 2 MINOR`, `<ul><li><strong>LIMITED</strong> 如果用特殊文件替代设置文件，<code>doctor</code> 就会一直等下去。</li></ul>`],
  ["say", `<p>已经没有 BROKEN 问题了，所以规则允许我再修一轮，最后再复查一次。我重新查了一遍，也修复了 Codex 没提到的一处类似问题。</p>`],
  ["did", `修复了 4 个问题，补了测试，测试全部通过`, [`只读取普通文件和目录`, `在测试中设定超时时间，确认程序不会卡住`]],
  ["codex", `最后一次检查`, `PASS_WITH_MINOR_NOTES · 2 MINOR`, `<ul><li><strong>MINOR</strong> 两种少见的情况会导致提示信息不完整。</li></ul>`],
  ["did", `核验审查结果并提交`, [`审查与代码一致：<code>"verified": true</code>`, `创建了一次发布提交`, `提交后再次核验：<code>"verified": true</code>`]],
  ["say", `<p><strong>1.3.0 版已准备好发布。</strong> 目前还没推送，所以网站和 GitHub 仍显示 1.2.0。</p><ul><li><strong>新增：</strong><code>doctor</code> 命令；Codex 停止时说明原因；<code>REVIEW_PENDING</code> 状态行显示分支名。</li><li><strong>测试：</strong>本机跑过的测试全部通过。有一项测试需要 Linux，会在推送后运行。</li><li><strong>Codex：</strong>审查了全部 17 个文件。所有 DANGER、BROKEN 和 LIMITED 问题都已处理。</li><li><strong>待处理：</strong>还有两个 MINOR 问题。我暂时没改，因为现在改动会让审查失效。</li><li><strong>你要做的事：</strong>运行 <code>git push</code> 发布。</li></ul><p class="last">Standard: DONE (DevHarness 1.2.0)</p>`],
])}
</section>

<section class="band" id="compare"><h2>与同类工具对比</h2>
<p>这些项目解决的是相近的问题，其中有几个能做的事比 DevHarness 多得多。下表对比的是 DevHarness 看重的几个方面，其他项目各自的长处列在后面。</p>
${matrix("DevHarness 的侧重点及同类工具对比", ["工具", "容易上手：不用学命令", "设置一次，适用于所有项目", "小任务处理得快", "由另一模型审查", "能发现审查后的代码变动", "一行状态说明还缺什么"], [
  ["DevHarness", 2, 2, 2, 2, 2, 2],
  ["Compound Engineering", 0, 0, 1, 1, 1, 0],
  ["Superpowers", 2, 2, 1, 0, 0, 0],
  ["GitHub Spec Kit", 0, 0, 1, 0, 0, 1],
  ["OpenSpec", 1, 0, 0, 0, 0, 0],
  ["BMad Method", 1, 0, 2, 0, 0, 0],
  ["Codex 插件", 1, 2, 0, 2, 0, 0],
].map(([name, ...n]) => [name, ...n.map((x) => mark(x, words))]))}
<p class="legend">${mark(2, words)}${mark(1, words)}${mark(0, words)}</p>
<p class="note">横线表示我们读到的文档没有把这项能力列为重点，不代表工具做不到。</p>
<h3>详细对比</h3>
${table(["工具", "简介", "如何审查", "适用场景"], [
  ["DevHarness", "为 Claude Code 提供一份简短的规则文件、两份指南和两个辅助脚本", "从 Standard 模式起，每项任务都由另一模型审查，再由脚本核验证据", "你在用 Claude Code 和 Codex，想看到可靠的任务报告，又不想学命令"],
  [link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering"), "包含 36 项 skill 的插件，覆盖构思、规划、实现、审查和经验记录，支持 14 种 agent 运行环境", "有多种审查角色。改动需要时，还会请另一模型审查一轮", "你想要一套完整的 skill 库，帮助每个项目积累经验"],
  [link("https://github.com/obra/superpowers", "Superpowers"), "由多项 skill 组成的完整开发方法，支持多种 agent，要求先确认设计，并严格遵循先写测试的原则", "让新启动的子 agent 逐个审查任务，或审查整个分支", "你重视严格的测试流程，也希望先确认设计"],
  [link("https://github.com/github/spec-kit", "GitHub Spec Kit"), "支持多种 agent 的工具包，提供围绕规格说明展开的流程和模板", "反复对照实现和规格说明，直到两者一致", "你想以规格说明为准，或团队需要一套可定制的统一流程"],
  [link("https://github.com/Fission-AI/OpenSpec", "OpenSpec"), "轻量级规格说明工具，把每次变更的提案、设计和任务保存在仓库里，支持 30 多种工具", "写代码前由你审查计划", "你想长期保留记录，知道每次变更原本要做什么"],
  [link("https://github.com/bmad-code-org/BMAD-METHOD", "BMad Method"), "一套敏捷方法，由各领域的 agent 参与从构思到交付的全过程，还有可选模块", "流程本身包含验证环节，还可以加上测试模块", "除了写代码，你还需要产品、设计和架构方面的指导"],
  [link("https://github.com/openai/codex-plugin-cc", "Claude Code 的 Codex 插件"), "OpenAI 官方插件，用于让 Claude Code 调用 Codex", "可以输入命令请 Codex 审查，也可以按需启用审查门禁", "你想自己调用 Codex。DevHarness 就是基于这个插件构建的"],
])}
<p class="note">对比依据是 2026 年 12 月 25 日查阅的各项目自己的文档。这些工具更新很快，选用前可以再看看它们的项目页面。</p>
<h3>可以搭配使用吗？</h3>
<p>DevHarness 会遵循项目已有的规定，因此很适合搭配 OpenSpec 这类规格说明工具。也可以选用其他工具集里的个别 skill。避免同时运行两套完整流程，否则两边都会决定何时规划和审查，容易冲突。</p>
</section>

<section class="band tint" id="different"><h2>DevHarness 有什么不同</h2>
${cards("points", [
  [icon.print, `审查有证据可查`, `其他工具也能请另一模型审查。DevHarness 还会把每次审查和对应的请求、审查时的代码状态绑定起来。审查后只要改动了审查范围内的文件，脚本就能发现。原样提交，审查仍然有效。`],
  [icon.chat, `无需额外学习`, `没有命令，也没有关键词。直接说你想做什么即可。规则在每次新开的 Claude Code 会话里都会生效。`],
  [icon.light, `维护省心`, `只有文本和两个命令行辅助工具。没有后台服务、钩子或第三方包。较长的指南只在任务需要时才会打开。`],
  [icon.gap, `缺了什么，状态里直接说`, `测试没跑或审查失败，都会直接写进状态行，无需翻找附注。`],
  [icon.undo, `可以放心试用`, `安装程序会备份每个要改动的文件，遇到意外情况就停止，也能完整恢复到原来的状态。`],
  [icon.flask, `自身也经过测试`, `数千个测试用例在 macOS 和 Linux 上运行，覆盖安装和证据核验，包括文件损坏、文件改动，以及收到其他审查请求的回复等情况。`],
])}
<h3>有哪些局限</h3>
<ul class="limits">
<li><strong>规则只能指导，无法强制执行。</strong> Claude 通常会遵守规则，但如果某次会话没有遵守，也没有机制拦住它。请保留权限规则、沙箱和分支保护。</li>
<li><strong>能防止把审查结果用到别的请求上，不能防止伪造。</strong> 证据能说明 Codex 针对这份代码回答了这次请求，但无法证明 Codex 理解了代码。</li>
<li><strong>代码指纹的覆盖范围有限。</strong> Git 忽略的文件不纳入计算。子模块和嵌套仓库中的内容，以及可能包含机密的文件，都只列出来，不读取内容。</li>
<li><strong>审查需要时间，也会消耗额度</strong>，Claude 和 Codex 两边都要算上。其中一项额度用完后，流程不会自动切换到其他方案。</li>
<li><strong>适用于同时使用 Claude Code 和 Codex 的场景。</strong> 对其他 AI agent 的支持仍在开发中。</li>
</ul>
<p>${link(`${REPO}/blob/main/LIMITATIONS.md`, "全部已知限制（英文）")}</p>
</section>

<section class="band" id="start"><h2>开始使用</h2>
<ol class="route down">
<li><h3>准备工作</h3>
<ul>
<li>在 macOS 或 Linux 上准备好 Claude Code、Node 18.18 或更高版本，以及 Git</li>
<li>安装官方 Codex 插件，并登录 Codex。在 Claude Code 中运行：</li>
</ul>
${code("/plugin marketplace add openai/codex-plugin-cc\n/plugin install codex@openai-codex\n/reload-plugins\n/codex:setup")}</li>
<li><h3>安装</h3>
<p>请直接在终端里运行，不要在 Claude 会话里运行。沙箱会阻止 Claude 修改自己的规则，这是有意为之。</p>
${code(`git clone ${REPO}.git\ncd dev-harness\nsh scripts/install.sh install`)}
<p>安装程序会在 <code>~/.claude/rules</code> 中添加一份规则文件，并把软件包放到 <code>~/.dev-harness</code>。你原有的设置、钩子、插件和 CLAUDE.md 都保持原样。</p></li>
<li><h3>如果启用了沙箱，允许 Codex 在沙箱外运行</h3>
<p>启用 Claude Code 的沙箱后，Codex 无法启动。需要审查的任务最终会报 <code>REVIEW_PENDING</code>；Critical 任务会在执行高风险操作前停止，状态为 <code>BLOCKED</code> 或 <code>NEEDS_DECISION</code>。要在某个项目中放行，可以把以下配置合并到该项目的 <code>.claude/settings.local.json</code> 中：</p>
${code('{\n  "sandbox": {\n    "excludedCommands": ["node *codex-companion.mjs* task *"]\n  }\n}')}
<p>这样，匹配的命令就会以你的全部权限运行。添加这项配置前，先${link(`${REPO}/blob/main/docs/sandbox-compatibility.md`, "了解放行的影响（英文）")}。</p>
<p><strong>都准备好了吗？</strong> 在终端里进入项目目录，运行 <code>sh ~/.dev-harness/scripts/install.sh doctor</code>。它会检查 Codex 插件、登录状态、沙箱配置项和可能冲突的其他规则，缺哪一项就告诉你怎么补齐，整个过程不会做任何改动。</p></li>
<li><h3>提出需求</h3>
<p>新开一个会话，或在现有会话中输入 <code>/compact</code> 加载规则，然后写出你想做的事：</p>
${table(["你可以这样写", "Claude 会怎么做"], [
  ["“README 的标题里有个错别字。”", "直接修改，再简短汇报"],
  ["“让管理员能按注册日期筛选用户。”", "先简述做法，再写代码和测试，请 Codex 审查，再修复问题并汇报"],
  ["“管理员应该能为用户保存私密备注。”", "先写计划并交给 Codex 审查，因为这会存储新的访问受限数据"],
  ["“给忠实客户打个折。”", "用一条消息列出尚待确定的产品决策，并给出建议"],
  ["“这个函数是做什么的？”", "直接回答，无需走流程"],
])}</li>
<li><h3>补充项目规则（可选）</h3>
<p>从${link(`${REPO}/blob/main/templates/project-guardrails.md`, "项目模板")}中挑出需要的内容，复制到项目的 CLAUDE.md 或 AGENTS.md：写明要跑哪些检查、哪些数据敏感、哪些操作每次都要由你批准。涉及项目本身的事项，以这些规定为准。</p></li>
</ol>
<h3>无需重启即可更新</h3>
<p>在 Claude 会话中输入下面这条命令，记得带上感叹号：</p>
${code("! sh ~/.dev-harness/scripts/install.sh update")}
<p>这条命令会下载最新版本、检查每个文件、备份当前状态，然后安装。Claude 会看到执行结果，读取新规则，在同一个会话中继续工作。其他已打开的会话会在开始下一个任务时发现新版本。也可以在会话里输入 <code>/compact</code>，立即识别新版本。</p>
<p><strong>当前会话用的是哪个版本？</strong> 看任意一份报告的最后一行，例如 <code>Standard: DONE (DevHarness %VERSION%)</code>，也可以直接问 Claude。</p>
<h3>常用命令</h3>
${table(["要做的事", "命令"], [
  ["检查安装是否正常", "<code>sh ~/.dev-harness/scripts/install.sh verify</code>"],
  ["检查还缺哪些审查条件", "<code>sh ~/.dev-harness/scripts/install.sh doctor</code>"],
  ["更新到最新版本", "<code>sh ~/.dev-harness/scripts/install.sh update</code>"],
  ["停用，但保留软件包", "<code>sh ~/.dev-harness/scripts/install.sh disable</code>"],
  ["列出备份", "<code>sh ~/.dev-harness/scripts/install.sh backups</code>"],
  ["卸载", "<code>sh ~/.dev-harness/scripts/install.sh remove</code>"],
])}
<p>${link(`${REPO}/blob/main/docs/troubleshooting.md`, "故障排查（英文）")} · ${link(`${REPO}/blob/main/docs/rollback.md`, "回退到先前的状态（英文）")}</p>
</section>

<section class="band tint" id="faq"><h2>常见问题</h2>
${faq([
  ["这些代码可以怎么用？", "代码按 MIT 许可证开源。只要保留版权声明和许可证文本，你就可以使用、修改和分享，也可以商用。"],
  ["DevHarness 能和我在 Claude Code 里已有的 skill 一起用吗？", "可以，不用删除或修改任何东西。安装程序不会改动已有的 skill。Claude 仍会在设计界面、写文档等具体步骤中使用它们。只有会跑完整的实现、审查或发布流程的 skill，才不应与 DevHarness 用在同一项任务中，否则两套流程会冲突。这种情况下，DevHarness 规定以自己的规则为准。这些规则只是指引，Claude 偶尔也可能遵循另一套规则。"],
  ["它和 Compound Engineering 有什么区别？哪些地方做得更好？", `两者的目标不同。${link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering")} 是一套覆盖面很广的 skill 库，包含 36 项 skill，从构思到提交 PR，各个环节都有覆盖。它支持 14 种 agent 运行环境，还会记录经验，供下次任务参考。DevHarness 用一份简短的规则帮助你确认交付结果是否可靠。DevHarness 的优势有四点：</p><ul><li><strong>由另一模型审查：</strong>从 Standard 模式起，每项任务都由 Codex 审查。Compound Engineering 会在你提出要求或发现严重风险时使用另一模型。如果该模型不可用，它会改用同一运行环境里的审查 agent。这种情况下，DevHarness 会报 <code>REVIEW_PENDING</code>。</li><li><strong>证据：</strong>Compound Engineering 会记录审查过的提交和审查者。DevHarness 还有脚本对照审查记录和当前代码，连未提交的变更也会核对，所以审查后再改动代码，原审查就会失效。</li><li><strong>最终状态：</strong>用一行说明任务是否完成；如果还没完成，就告诉你缺什么、有哪些选项。</li><li><strong>上手：</strong>无需学习命令。</li></ul><p>Compound Engineering 更擅长产品构思，提供专门的审查角色，也更便于积累经验，工具选择还更多。这里对比的是截至 2026 年 12 月 25 日的文档。我们没有测过哪种工具能减少更多 bug。`],
  ["需要同时订阅 Claude 和 Codex 吗？", "要走完完整流程，你需要能使用这两项服务。没有 Codex，Simple 任务仍可照常完成。Standard 任务会做完，Complex 任务会做完可以撤销的部分，两种模式最后都报 <code>REVIEW_PENDING</code>。Critical 模式下，Claude 只做调查和准备，然后报告 <code>BLOCKED</code> 或 <code>NEEDS_DECISION</code>。"],
  ["小任务会变慢吗？", "几乎不会。Simple 任务只需修改、做一次针对性检查，再汇报。如果只是问个问题，Claude 会直接回答。"],
  ["为什么不让 Claude 自己审查代码？", "Claude 本来就会检查自己的工作。但审查者如果和作者采用相同的假设，往往会漏掉同样的问题。换个模型只是多了一个更独立的视角，也不能保证找出所有问题。"],
  ["Codex 会复查修复结果几次？", "最多两次。如果只剩 LIMITED 问题，可以再查一次。脚本会计算轮数，达到上限后就拒绝再查。接下来，Claude 会汇报还有哪些问题，由你决定是否允许再查一次。因技术原因失败的审查不计入轮数。"],
  ["提交后，原来的审查还有效吗？", "有效，前提是内容没有变化。把多个提交压成一个也一样。脚本还会检查提交中是否包含所有已审查的文件，有没有混入未经审查的内容。如果 Git 在提交时会改动文件，例如转换换行符或通过 LFS 处理文件，这种核验方式就用不了，仓库的首次提交也一样。"],
  ["Claude 和 Codex 意见不一致怎么办？", "Claude 会对照代码核实审查意见。问题属实，Claude 就修复。问题不成立，Claude 会驳回这条意见，并给出证据。如果严重问题无法定论或解决，状态就会停在 <code>BLOCKED</code> 或 <code>NEEDS_DECISION</code>。"],
  ["为什么 DevHarness 只提供规则，不强制执行？", "因为最重要的决定都需要判断：变更风险有多高、审查指出的问题是否属实、测试结果能否说明问题。脚本可以拦住一条命令，但做不了这些判断。强制拦截需要在你的设置里加钩子，还会挡住正常工作。纯文本规则则便于阅读、修改和移除。这样做的代价是 Claude 可能漏掉某条规则。因此，DevHarness 加了两道保障：用脚本核实审查是否真的覆盖当前代码，用状态说明还缺什么。需要硬性限制时，交给专门的工具：权限规则、沙箱、分支保护和必跑的 CI 检查。两类措施要搭配使用。"],
  ["它会自己推送或部署吗？", "除非你明确要求执行相应操作，否则规则禁止推送、合并、部署和删除数据。规则只是指引，重要的分支和环境还要另外加上保护。"],
  ["它会把我的代码发出去吗？", "DevHarness 没有服务器，也不收集任何信息。Claude Code 和 Codex 照常把读取到的内容发给各自的服务商。规则要求 Claude 绝不把机密交给 Codex，核验脚本也绝不会打开 <code>.env</code> 之类的文件。"],
  ["它支持我用的编辑器和编程语言吗？", "支持。无论你用什么终端、编辑器或编程语言，只要是 Claude Code 会话就能用。"],
  ["能只在某个项目里停用吗？", `可以。把 <code>{ "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness.md"] }</code> 加到项目的 <code>.claude/settings.local.json</code> 里。`],
  ["我能改规则吗？", "可以。更新会替换你改过的文件，但会先备份并通知你。项目规则请写进该项目的 CLAUDE.md，更新不会改动这个文件。"],
  ["为什么检查都通过了，却显示 REVIEW_PENDING？", "因为审查这一关还没过。可能是 Codex 没能启动、审查回复没通过证据核验、代码在审查后有改动，或最后一轮审查还留有影响有限的缺陷。Claude 会在同一行写明原因、分支和你可以选的下一步。如果 Codex 无法启动，<code>install.sh doctor</code> 会告诉你还缺什么。修复最多两轮；如果只剩影响有限的缺陷，还可以做最后一次检查。没有这个上限，两个 AI 模型可能会一直互相纠错，耗费你的时间和额度。"],
  ["为什么代码看着已经写完了，却显示 BLOCKED？", "通常是某项必跑的检查没能执行，常见的是需要本地端口的浏览器测试。Claude 会给出确切的命令。你可以自己运行，Claude 会根据结果继续。"],
])}
</section>`,
};
