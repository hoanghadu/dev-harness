import { REPO, code, faq, link, table } from "../layout.mjs";

export default {
  lang: "vi", dir: "vi/",
  title: "DevHarness Policy: Claude Code làm trọn việc, Codex review độc lập",
  description: "Bộ quy tắc phát triển phần mềm cho Claude Code. Claude lo công việc từ yêu cầu đến báo cáo, Codex review độc lập, còn bạn quyết định về sản phẩm và rủi ro.",
  ui: { skip: "Tới nội dung chính", nav: "Các phần", other: "English", otherLang: "en", start: "Cài đặt", version: "Phiên bản", releases: "Các phiên bản",
    releasesIntro: "Trang này được dựng lại theo từng bản phát hành, nên luôn mô tả phiên bản mới nhất.", releaseId: "Release id của bản",
    licence: "Giấy phép MIT", copy: "Sao chép", copied: "Đã chép", failed: "Hãy chép tay" },
  nav: [["why", "Vì sao"], ["how", "Cách hoạt động"], ["compare", "So sánh"], ["start", "Bắt đầu"], ["faq", "Hỏi đáp"], ["releases", "Phiên bản"]],
  headline: "Claude Code làm việc. Codex kiểm tra. Bạn quyết định điều quan trọng.",
  lead: `<p>DevHarness Policy là bộ quy tắc cho Claude Code. Bạn chỉ cần nói điều mình muốn bằng lời thường. Claude chọn quy trình vừa đủ với mức rủi ro, viết và kiểm thử, nhờ một mô hình AI thứ hai review, rồi báo lại trung thực kết quả đang ở đâu.</p>`,
  map: { caption: "Các bước một công việc đi qua, theo mức rủi ro", step: "Bước", modes: ["Simple", "Standard", "Complex", "Critical"], yes: "Có", no: "Không",
    steps: ["Đọc yêu cầu, chọn chế độ", "Đánh giá rủi ro, chuẩn bị đường lui", "Codex phản biện kế hoạch", "Bạn cho phép bước rủi ro", "Viết thay đổi", "Chạy các kiểm tra của dự án", "Codex review code", "Sửa lỗi, tối đa hai vòng", "Báo cáo với một trạng thái rõ ràng"] },
  body: `
<section class="band" id="why"><h2>Vì sao cần có dự án này</h2>
<p>AI viết code rất nhanh. Phần tốn thời gian là biết khi nào có thể tin kết quả. Bốn vấn đề sau cứ lặp lại:</p>
<div class="cols">
<div><h3>Người viết tự chấm bài mình</h3><p>Nếu AI hiểu sai yêu cầu, khi tự review nó thường vẫn hiểu sai như vậy. Một mô hình khác, có cách nhìn riêng về code, dễ nhận ra vấn đề hơn.</p></div>
<div><h3>“Xong” có thể mang nghĩa bất kỳ</h3><p>Có lúc test đã đạt. Có lúc test chưa từng chạy, hoặc review bị dừng giữa chừng. Lời báo cáo cuối cùng nghe vẫn y như nhau.</p></div>
<div><h3>Một quy trình cho mọi việc</h3><p>Sửa lỗi chính tả thì không cần kế hoạch. Thay đổi ai được xem dữ liệu cá nhân thì cần. Quy trình cứng nhắc sẽ quá nặng cho việc đầu hoặc quá nhẹ cho việc sau.</p></div>
<div><h3>Bạn trở thành người đưa tin</h3><p>Chép phản hồi qua lại giữa hai công cụ AI và trả lời những câu hỏi kỹ thuật mà AI tự giải quyết được làm mất chính khoảng thời gian bạn muốn tiết kiệm.</p></div>
</div>
<h3>Một ví dụ từ chính đợt thử nghiệm của chúng tôi</h3>
<p>Ở bản 1.0.5, việc thêm một bảng dữ liệu chứa ghi chú riêng tư bị xem là việc thông thường và được báo <code>DONE</code>, dù các test trình duyệt của dự án chưa chạy. Bản 1.0.6 bịt cả hai lỗ hổng: mọi thay đổi cấu trúc cơ sở dữ liệu giờ ít nhất phải ở chế độ Complex, và một kiểm tra bắt buộc chưa chạy sẽ khiến trạng thái là <code>BLOCKED</code>.</p>
</section>

<section class="band tint" id="how"><h2>Giải pháp: vai trò rõ, bước đi theo rủi ro, bằng chứng được kiểm tra</h2>
<div class="cols">
<div><h3>Claude chịu trách nhiệm công việc</h3><p>Claude lên kế hoạch, viết, kiểm thử, sửa lỗi, và tự quyết định cách đặt tên, cấu trúc cùng các lựa chọn kỹ thuật có thể đảo ngược.</p></div>
<div><h3>Codex là người phản biện độc lập</h3><p>Codex đọc trực tiếp các file ở chế độ chỉ đọc. Phát hiện của Codex là bằng chứng để cân nhắc. Claude kiểm chứng từng điểm trước khi làm theo, và Codex không thể duyệt thay bạn.</p></div>
<div><h3>Bạn giữ quyền quyết định</h3><p>Ý đồ sản phẩm, chi phí mới, dữ liệu nhạy cảm và những việc khó đảo ngược như deploy, push, xoá dữ liệu. Câu hỏi được gom vào một tin nhắn, kèm khuyến nghị ở đầu.</p></div>
</div>
<h3>Bốn chế độ, chọn theo rủi ro</h3>
<p>Việc chọn dựa trên bản chất của thay đổi, không dựa trên độ lớn. Nếu khớp nhiều dòng, dòng cao nhất được áp dụng.</p>
${table(["Chế độ", "Công việc điển hình", "Có thêm gì"], [
  ["Simple", "Lỗi chính tả, chỉnh giao diện nhỏ, lỗi có nguyên nhân rõ ràng", "Một kiểm tra đúng chỗ. Không cần Codex hay file kế hoạch"],
  ["Standard", "Tính năng, endpoint, sửa lỗi qua nhiều file, trong khuôn khổ dữ liệu và quyền truy cập sẵn có", "Test và một lần review code độc lập"],
  ["Complex", "Mọi thay đổi cấu trúc cơ sở dữ liệu, dữ liệu hạn chế xuất hiện ở nơi mới, module hoặc tích hợp mới", "Codex phản biện kế hoạch trước khi sửa dòng đầu tiên"],
  ["Critical", "Đăng nhập và phân quyền, thanh toán, dữ liệu cá nhân, bước không thể đảo ngược, production", "Đánh giá rủi ro, đường lui, và sự cho phép của bạn với mọi việc bị hạn chế"],
])}
<h3>Review được gắn với code như thế nào</h3>
<p>Câu “Codex bảo ổn rồi” rất dễ viết ra. Một script nhỏ sẽ kiểm tra câu đó có đúng không:</p>
<ol>
<li><strong>Yêu cầu.</strong> Script lấy dấu vân tay của code, liệt kê mọi file đã thay đổi và cấp một mã dùng một lần.</li>
<li><strong>Review.</strong> Codex đọc các file rồi trả về các phát hiện kèm mức độ, kết luận, mã yêu cầu và dấu vân tay.</li>
<li><strong>Kiểm tra.</strong> Script tìm câu trả lời đã lưu cho đúng yêu cầu đó, rồi đối chiếu phiên chat, thời gian, chế độ chỉ đọc, các file đã đọc và code hiện tại.</li>
<li><strong>Kết quả.</strong> Nếu code đã đổi hoặc có file bị bỏ sót, review không được tính và trạng thái không thể là <code>DONE</code>.</li>
</ol>
<h3>Trạng thái cuối cùng nghĩa là gì</h3>
${table(["Trạng thái", "Ý nghĩa", "Bạn cần làm gì"], [
  ["<code>DONE_SIMPLE</code>", "Việc ở chế độ Simple, các kiểm tra đã đạt", "Không cần làm gì"],
  ["<code>DONE</code>", "Mọi kiểm tra bắt buộc đã đạt, có review được xác minh cho đúng phiên bản này, và các phát hiện nghiêm trọng đã được giải quyết", "Không cần làm gì"],
  ["<code>DONE_WITH_OPEN_P2</code>", "Như trên, nhưng còn để lại một lỗi có phạm vi hạn chế và được nêu rõ", "Quyết định có chấp nhận lỗi đó không"],
  ["<code>REVIEW_PENDING</code>", "Đã viết và kiểm tra xong, nhưng thiếu review độc lập", "Khôi phục kết nối với Codex, hoặc tự review"],
  ["<code>NEEDS_DECISION</code>", "Đang chờ một quyết định mà chỉ bạn đưa ra được", "Trả lời câu hỏi"],
  ["<code>BLOCKED</code>", "Claude không thể tiếp tục, hoặc một kiểm tra bắt buộc bị lỗi hay chưa chạy", "Chạy lệnh Claude nêu ra, hoặc gỡ vướng mắc"],
])}
</section>

<section class="band" id="compare"><h2>So sánh với các công cụ tương tự</h2>
<p>Các dự án dưới đây giải quyết những vấn đề gần nhau, và nhiều dự án làm được nhiều việc hơn hẳn. Bảng này cho thấy mỗi công cụ đặt trọng tâm ở đâu.</p>
${table(["Công cụ", "Là gì", "Công việc được review ra sao", "Nên chọn khi"], [
  ["DevHarness Policy", "Một file quy tắc ngắn, hai tài liệu hướng dẫn và hai script hỗ trợ cho Claude Code", "Luôn do một mô hình khác review từ chế độ Standard trở lên, và có script kiểm tra bằng chứng", "Bạn dùng Claude Code cùng Codex, muốn báo cáo đáng tin mà không phải học lệnh"],
  [link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering"), "Plugin gồm 39 skill quanh vòng lặp brainstorm, lập kế hoạch, viết, review và lưu bài học, chạy trên 14 môi trường AI", "Nhiều vai trò reviewer. Có thêm lượt review bằng mô hình khác khi thay đổi đủ quan trọng", "Bạn muốn một thư viện skill đầy đủ, tích luỹ kiến thức trong từng dự án"],
  [link("https://github.com/obra/superpowers", "Superpowers"), "Một phương pháp phát triển hoàn chỉnh dựa trên skill, có bước duyệt thiết kế và viết test trước, cho nhiều AI agent", "Các subagent mới review từng việc hoặc cả nhánh", "Bạn muốn kỷ luật test chặt chẽ và thích duyệt thiết kế trước"],
  [link("https://github.com/github/spec-kit", "GitHub Spec Kit"), "Bộ công cụ gồm quy trình và mẫu xoay quanh bản đặc tả, cho nhiều AI agent", "Đối chiếu phần đã viết với đặc tả cho tới khi khớp", "Bạn muốn đặc tả dẫn dắt, hoặc nhóm cần quy trình chung có thể tuỳ biến"],
  [link("https://github.com/Fission-AI/OpenSpec", "OpenSpec"), "Đặc tả gọn nhẹ lưu ngay trong repo, mỗi thay đổi có đề xuất, thiết kế và danh sách việc, hỗ trợ hơn 30 công cụ", "Bạn duyệt kế hoạch trước khi viết code", "Bạn muốn lưu lại lâu dài mục đích của từng thay đổi"],
  [link("https://github.com/bmad-code-org/BMAD-METHOD", "BMad Method"), "Phương pháp agile với các agent chuyên môn, từ ý tưởng tới bàn giao, kèm các module tuỳ chọn", "Kiểm chứng là một phần của phương pháp, có thể thêm module về test", "Bạn cần hướng dẫn cả về sản phẩm, thiết kế và kiến trúc"],
  [link("https://github.com/openai/codex-plugin-cc", "Plugin Codex cho Claude Code"), "Cầu nối chính thức của OpenAI từ Claude Code sang Codex", "Codex review khi bạn gõ lệnh, hoặc qua cổng review tuỳ chọn", "Bạn muốn tự gọi Codex. DevHarness được xây trên plugin này"],
])}
<p class="note">Dựa trên tài liệu của chính các dự án, đọc ngày 24/12/2026. Chúng thay đổi nhanh, nên hãy xem lại trang của họ trước khi chọn.</p>
<h3>Có dùng kết hợp được không?</h3>
<p>Các công cụ đặc tả như OpenSpec hợp với DevHarness, vì DevHarness tuân theo những gì dự án đã quy định. Dùng từng skill lẻ từ bộ khác cũng được. Nên tránh chạy hai quy trình hoàn chỉnh cùng lúc, vì chúng sẽ tranh nhau quyết định khi nào lập kế hoạch và khi nào review.</p>
</section>

<section class="band tint" id="different"><h2>Vì sao giải pháp này khác biệt</h2>
<div class="cols">
<div><h3>Bằng chứng thay cho lời hứa</h3><p>Review bằng mô hình thứ hai thì nơi khác cũng có. Ở đây, mỗi review còn được gắn với đúng một yêu cầu và đúng một trạng thái của code. Sửa thêm một dòng sau đó là script nhận ra.</p></div>
<div><h3>Không phải học gì</h3><p>Không lệnh, không từ khoá. Bạn viết điều mình muốn, và quy tắc có hiệu lực trong mọi phiên Claude Code mới.</p></div>
<div><h3>Rất ít thứ phải bảo trì</h3><p>Chỉ có văn bản và hai công cụ dòng lệnh nhỏ. Không dịch vụ chạy nền, không hook, không thư viện bên thứ ba. Tài liệu dài chỉ được mở khi công việc cần.</p></div>
<div><h3>Trung thực khi còn thiếu</h3><p>Test chưa chạy hay review thất bại sẽ hiện ngay ở trạng thái, không nằm trong ghi chú cuối trang.</p></div>
<div><h3>Dùng thử an toàn</h3><p>Trình cài đặt sao lưu mọi file nó thay đổi, dừng lại khi gặp điều bất thường và khôi phục được chính xác trạng thái cũ.</p></div>
<div><h3>Bản thân nó cũng được kiểm thử</h3><p>Khoảng 300 test ngoại tuyến bao phủ trình cài đặt và phần kiểm tra bằng chứng, gồm cả file hỏng, file đã bị sửa và câu trả lời thuộc về một review khác.</p></div>
</div>
<h3>Những điều nó không làm được</h3>
<ul>
<li><strong>Đây là hướng dẫn, không phải cưỡng chế.</strong> Claude thường làm theo, nhưng không có gì chặn một phiên không làm theo. Hãy giữ quy tắc phân quyền, sandbox và bảo vệ nhánh.</li>
<li><strong>Nó chống nhầm lẫn, không chống giả mạo.</strong> Bằng chứng cho thấy Codex đã trả lời yêu cầu này về đoạn code này. Nó không chứng minh được Codex đã hiểu đúng.</li>
<li><strong>Review tốn thời gian và hạn mức</strong> của cả hai gói thuê bao, và không có phương án tự thay thế khi một bên hết hạn mức.</li>
<li><strong>Nó dành cho Claude Code đi cùng Codex.</strong> Các AI agent khác không được hỗ trợ.</li>
</ul>
<p>Toàn bộ giới hạn đã biết nằm trong <code>LIMITATIONS.md</code> của gói (tiếng Anh).</p>
</section>

<section class="band" id="start"><h2>Bắt đầu sử dụng</h2>
<h3>1. Bạn cần có</h3>
<ul>
<li>Quyền truy cập repo. Repo hiện ở chế độ riêng tư, nên chủ repo cần mời tài khoản GitHub của bạn</li>
<li>Claude Code, Node và Git, trên macOS hoặc Linux</li>
<li>Plugin Codex chính thức, với Codex đã đăng nhập. Trong Claude Code:</li>
</ul>
${code("/plugin marketplace add openai/codex-plugin-cc\n/plugin install codex@openai-codex\n/reload-plugins\n/codex:setup")}
<h3>2. Cài đặt</h3>
<p>Chạy trong Terminal, không chạy bên trong Claude. Sandbox không cho Claude tự sửa quy tắc của chính nó, và đó là chủ ý.</p>
${code(`git clone ${REPO}.git\ncd dev-harness\nsh scripts/install.sh install`)}
<p>Lệnh này thêm một quy tắc trong <code>~/.claude/rules</code> và gói chương trình ở <code>~/dev-harness-policy</code>. Cài đặt, hook, plugin và CLAUDE.md của bạn được giữ nguyên.</p>
<h3>3. Cho Codex chạy ngoài sandbox, nếu bạn bật sandbox</h3>
<p>Khi sandbox của Claude Code đang bật, Codex không khởi động được và việc cần review sẽ kết thúc ở <code>REVIEW_PENDING</code>. Bạn có thể cho phép theo từng dự án bằng cách gộp đoạn này vào <code>.claude/settings.local.json</code>:</p>
${code('{\n  "sandbox": {\n    "excludedCommands": ["node *codex-companion.mjs* task *"]\n  }\n}')}
<p>Lệnh khớp mẫu này sẽ chạy với toàn bộ quyền của bạn. Hãy đọc kỹ điều bạn chấp nhận trong <code>docs/sandbox-compatibility.md</code> (tiếng Anh) trước khi thêm.</p>
<h3>4. Đưa ra yêu cầu</h3>
<p>Mở một chat mới, vì các chat cũ vẫn dùng quy tắc cũ, rồi viết điều bạn muốn:</p>
${table(["Bạn viết", "Điều sẽ diễn ra"], [
  ["“Tiêu đề README có lỗi chính tả.”", "Sửa trực tiếp và báo cáo ngắn"],
  ["“Cho admin lọc người dùng theo ngày đăng ký.”", "Nêu ngắn gọn cách làm, viết code kèm test, Codex review, sửa lỗi, báo cáo"],
  ["“Admin cần lưu được ghi chú riêng về một người dùng.”", "Lập kế hoạch và để Codex phản biện trước, vì có dữ liệu hạn chế mới được lưu"],
  ["“Giảm giá cho khách hàng thân thiết.”", "Một tin nhắn nêu các quyết định sản phẩm còn bỏ ngỏ, kèm khuyến nghị"],
  ["“Hàm này làm gì?”", "Chỉ có câu trả lời, không kèm quy trình nào"],
])}
<h3>5. Bổ sung thông tin của dự án (tuỳ chọn)</h3>
<p>Chép những phần cần thiết từ <code>templates/project-guardrails.md</code> vào CLAUDE.md hoặc AGENTS.md của dự án: cần chạy kiểm tra nào, dữ liệu nào nhạy cảm, việc nào luôn cần bạn đồng ý. Với những vấn đề của dự án, các chỉ dẫn này được ưu tiên.</p>
<h3>Các lệnh thường dùng</h3>
${table(["Mục đích", "Lệnh"], [
  ["Kiểm tra bản cài đặt", "<code>sh ~/dev-harness-policy/scripts/install.sh verify</code>"],
  ["Cập nhật, chạy trong thư mục đã clone", "<code>git pull &amp;&amp; sh scripts/install.sh install</code>"],
  ["Tắt nhưng giữ lại gói", "<code>sh ~/dev-harness-policy/scripts/install.sh disable</code>"],
  ["Xem các trạng thái đã lưu", "<code>sh ~/dev-harness-policy/scripts/install.sh backups</code>"],
  ["Gỡ bỏ", "<code>sh ~/dev-harness-policy/scripts/install.sh remove</code>"],
])}
<p>Trong <code>~/dev-harness-policy/docs</code> có <code>troubleshooting.md</code> để xử lý sự cố và <code>rollback.md</code> để quay về trạng thái trước (tiếng Anh).</p>
</section>

<section class="band tint" id="faq"><h2>Hỏi và đáp</h2>
${faq([
  ["Tôi có lấy được code không, và được dùng thế nào?", "Repo ở chế độ riêng tư, nên bạn cần được chủ repo mời. Code theo giấy phép MIT: ai nhận được một bản đều có thể dùng, sửa và chia sẻ lại, miễn là giữ kèm ghi chú bản quyền và nội dung giấy phép."],
  ["Tôi có cần cả tài khoản Claude lẫn Codex không?", "Để dùng trọn quy trình thì cần cả hai. Nếu không có Codex, việc ở chế độ Simple vẫn chạy bình thường, còn việc cần review sẽ kết thúc ở <code>REVIEW_PENDING</code>."],
  ["Nó có làm chậm các việc nhỏ không?", "Hầu như không. Việc ở chế độ Simple chỉ gồm sửa, một kiểm tra đúng chỗ và báo cáo. Câu hỏi thông thường thì nhận câu trả lời thông thường."],
  ["Sao không để Claude tự review code của mình?", "Claude vẫn tự kiểm tra. Nhưng người review có cùng giả định với người viết thường bỏ sót cùng một chỗ. Một mô hình khác không phải là bảo đảm, chỉ là một góc nhìn độc lập hơn."],
  ["Nếu Claude và Codex bất đồng thì sao?", "Claude đối chiếu phát hiện đó với code. Nếu đúng thì sửa. Nếu sai thì bác bỏ và đưa ra bằng chứng. Phát hiện nghiêm trọng chưa giải quyết được sẽ giữ trạng thái ở <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>."],
  ["Nó có tự push hay deploy không?", "Quy tắc cấm push, merge, deploy và xoá dữ liệu nếu bạn không yêu cầu chính việc đó. Đây chỉ là hướng dẫn, nên bạn vẫn cần bảo vệ các nhánh và môi trường quan trọng."],
  ["Nó có gửi code của tôi đi đâu không?", "DevHarness không có máy chủ và không thu thập gì. Claude Code và Codex gửi nội dung chúng đọc tới nhà cung cấp của mình, như vẫn luôn làm. Claude được dặn không bao giờ chuyển thông tin bí mật cho Codex, và script kiểm tra bằng chứng không mở các file như <code>.env</code>."],
  ["Nó có chạy với editor và ngôn ngữ tôi dùng không?", "Có. Nó hoạt động trong mọi phiên Claude Code, bất kể terminal, editor hay ngôn ngữ lập trình."],
  ["Tắt cho riêng một dự án được không?", `Được. Thêm <code>{ "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness-policy.md"] }</code> vào <code>.claude/settings.local.json</code> của dự án đó.`],
  ["Tôi có thể sửa quy tắc không?", "Có. Khi cập nhật, file bạn đã sửa sẽ bị thay, nhưng được sao lưu trước và có thông báo. Với quy tắc riêng của dự án, hãy dùng CLAUDE.md của dự án, nơi bản cập nhật không bao giờ đụng tới."],
  ["Vì sao báo BLOCKED khi code có vẻ đã xong?", "Thường là do một kiểm tra bắt buộc không chạy được, hay gặp nhất là test trình duyệt cần mở cổng cục bộ. Claude sẽ nêu đúng lệnh cần chạy. Bạn tự chạy lệnh đó, rồi Claude làm tiếp từ kết quả."],
])}
</section>`,
};
