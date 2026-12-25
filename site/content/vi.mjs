import { REPO, cards, chat, code, faq, link, map, matrix, route, table } from "../layout.mjs";
import { icon, mark, severity, status, why } from "../art.mjs";

const words = ["Không nêu là trọng tâm", "Một phần hoặc khi cần", "Trọng tâm"];

export default {
  lang: "vi", dir: "vi/",
  title: "DevHarness: Claude Code làm trọn việc, Codex review độc lập",
  description: "Bộ quy tắc phát triển phần mềm cho Claude Code. Claude lo công việc từ yêu cầu đến báo cáo, Codex review độc lập, còn bạn quyết định về sản phẩm và rủi ro.",
  ui: { skip: "Tới nội dung chính", nav: "Các phần", other: "English", otherLang: "en", start: "Cài đặt", version: "Phiên bản", releases: "Các phiên bản",
    releasesIntro: "Trang này được dựng lại theo từng bản phát hành, nên luôn mô tả phiên bản mới nhất.", releaseId: "Release id của bản",
    older: "Các bản trước đó", licence: "Giấy phép MIT", source: "Mã nguồn", issues: "Báo lỗi", downloads: "Các bản phát hành trên GitHub", changelog: "Nhật ký thay đổi đầy đủ (tiếng Anh)", copy: "Sao chép", copied: "Đã chép", failed: "Hãy chép tay" },
  nav: [["why", "Vì sao"], ["how", "Giải pháp"], ["report", "Cách hoạt động"], ["compare", "So sánh"], ["different", "Khác biệt"], ["start", "Bắt đầu"], ["faq", "Hỏi đáp"], ["releases", "Phiên bản"]],
  headline: "Claude Code làm việc. Codex kiểm tra. Bạn quyết định điều quan trọng.",
  lead: `<p>DevHarness là bộ quy tắc cho Claude Code. Bạn chỉ cần nói điều mình muốn bằng lời thường. Claude chọn quy trình vừa đủ với mức rủi ro, viết và kiểm thử, nhờ một mô hình AI thứ hai review, rồi báo lại trung thực kết quả đang ở đâu.</p>`,
  journey: { alt: "Đường đi của một công việc: bạn nêu yêu cầu, Claude viết và kiểm thử, Codex review độc lập, một script đối chiếu bằng chứng, và bạn nhận một trạng thái rõ ràng.", ask: "Bạn nêu yêu cầu", build: "Claude viết và kiểm thử", review: "review độc lập", check: "Script đối chiếu bằng chứng", status: "Bạn nhận một trạng thái rõ ràng" },
  body: `
<section class="band" id="why"><h2>Vì sao cần có dự án này</h2>
<p>AI viết code rất nhanh. Phần tốn thời gian là biết khi nào có thể tin kết quả. Bốn vấn đề sau cứ lặp lại:</p>
${cards("pictures", [
  [why.self, `Người viết tự chấm bài mình`, `Nếu AI hiểu sai yêu cầu, khi tự review nó thường vẫn hiểu sai như vậy. Một mô hình khác, có cách nhìn riêng về code, dễ nhận ra vấn đề hơn.`],
  [why.done, `“Xong” có thể mang nghĩa bất kỳ`, `Có lúc test đã đạt. Có lúc test chưa từng chạy, hoặc review bị dừng giữa chừng. Lời báo cáo cuối cùng nghe vẫn y như nhau.`],
  [why.same, `Một quy trình cho mọi việc`, `Sửa lỗi chính tả thì không cần kế hoạch. Thay đổi ai được xem dữ liệu cá nhân thì cần. Quy trình cứng nhắc sẽ quá nặng cho việc đầu hoặc quá nhẹ cho việc sau.`],
  [why.messenger, `Bạn trở thành người đưa tin`, `Chép phản hồi qua lại giữa hai công cụ AI và trả lời những câu hỏi kỹ thuật mà AI tự giải quyết được làm mất chính khoảng thời gian bạn muốn tiết kiệm.`],
])}
<aside class="story"><h3>Một ví dụ từ chính đợt thử nghiệm của chúng tôi</h3>
<p>Ở bản 1.0.5, việc thêm một bảng dữ liệu chứa ghi chú riêng tư bị xem là việc thông thường và được báo <code>DONE</code>, dù các test trình duyệt của dự án chưa chạy. Bản 1.0.6 bịt cả hai lỗ hổng: mọi thay đổi cấu trúc cơ sở dữ liệu giờ ít nhất phải ở chế độ Complex, và một kiểm tra bắt buộc chưa chạy sẽ khiến trạng thái là <code>BLOCKED</code>.</p></aside>
</section>

<section class="band tint" id="how"><h2>Giải pháp: vai trò rõ, bước đi theo rủi ro, bằng chứng được kiểm tra</h2>
${cards("roles", [
  [icon.pencil, `Claude chịu trách nhiệm công việc`, `Claude lên kế hoạch, viết, kiểm thử, sửa lỗi, và tự quyết định cách đặt tên, cấu trúc cùng các lựa chọn kỹ thuật có thể đảo ngược.`],
  [icon.lens, `Codex là người phản biện độc lập`, `Codex đọc trực tiếp các file ở chế độ chỉ đọc. Phát hiện của Codex là bằng chứng để cân nhắc. Claude kiểm chứng từng điểm trước khi làm theo, và Codex không thể duyệt thay bạn.`],
  [icon.fork, `Bạn giữ quyền quyết định`, `Ý đồ sản phẩm, chi phí mới, dữ liệu nhạy cảm và những việc khó đảo ngược như deploy, push, xoá dữ liệu. Câu hỏi được gom vào một tin nhắn, kèm khuyến nghị ở đầu.`],
])}
<h3>Bốn chế độ, chọn theo rủi ro</h3>
<p>Việc chọn dựa trên bản chất của thay đổi, không dựa trên độ lớn. Nếu khớp nhiều dòng, dòng cao nhất được áp dụng.</p>
${map({ caption: "Các bước một công việc đi qua, theo mức rủi ro", step: "Bước", modes: ["Simple", "Standard", "Complex", "Critical"], yes: "Có", no: "Không",
    steps: ["Đọc yêu cầu, chọn chế độ", "Đánh giá rủi ro, chuẩn bị đường lui", "Codex phản biện kế hoạch", "Bạn cho phép bước rủi ro", "Viết thay đổi", "Chạy các kiểm tra của dự án", "Codex review code", "Sửa và kiểm tra lại, có giới hạn", "Báo cáo với một trạng thái rõ ràng"] })}
${table(["Chế độ", "Công việc điển hình", "Có thêm gì"], [
  [`<span class="mode m0">Simple</span>`, "Lỗi chính tả, chỉnh giao diện nhỏ, lỗi có nguyên nhân rõ ràng", "Một kiểm tra đúng chỗ. Không cần Codex hay file kế hoạch"],
  [`<span class="mode m1">Standard</span>`, "Tính năng, endpoint, sửa lỗi qua nhiều file, trong khuôn khổ dữ liệu và quyền truy cập sẵn có", "Test và một lần review code độc lập"],
  [`<span class="mode m2">Complex</span>`, "Mọi thay đổi cấu trúc cơ sở dữ liệu, dữ liệu hạn chế xuất hiện ở nơi mới, module hoặc tích hợp mới", "Codex phản biện kế hoạch trước khi sửa dòng đầu tiên"],
  [`<span class="mode m3">Critical</span>`, "Đăng nhập và phân quyền, thanh toán, dữ liệu cá nhân, bước không thể đảo ngược, production", "Đánh giá rủi ro, đường lui, và sự cho phép của bạn với mọi việc bị hạn chế"],
])}
<h3>Review được gắn với code như thế nào</h3>
<p>Câu “Codex bảo ổn rồi” rất dễ viết ra. Một script nhỏ sẽ kiểm tra câu đó có đúng không:</p>
${route("across", [
  [`Yêu cầu`, `<p>Script lấy dấu vân tay của code, liệt kê mọi file đã thay đổi, cấp một mã dùng một lần và soạn sẵn yêu cầu hoàn chỉnh.</p>`, icon.print],
  [`Review`, `<p>Codex đọc các file rồi trả về các phát hiện kèm mức độ, kết luận, mã yêu cầu và dấu vân tay.</p>`, icon.lens],
  [`Kiểm tra`, `<p>Script tìm câu trả lời đã lưu cho đúng yêu cầu đó, rồi đối chiếu phiên chat, thời gian, chế độ chỉ đọc, các file đã đọc và code hiện tại.</p>`, icon.compare],
  [`Kết quả`, `<p>Nếu một file được theo dõi đã đổi hoặc bị bỏ sót, review không được tính và trạng thái không thể là <code>DONE</code>.</p>`, icon.signal],
])}
<div class="verdicts" role="group" aria-label="Script quyết định như thế nào"><p class="yes"><span>Các file được theo dõi vẫn y nguyên</span><b><code>5d73f3…</code><i>=</i><code>5d73f3…</code></b><strong>Review được tính</strong></p><p class="no"><span>Có file được theo dõi đã đổi sau khi review</span><b><code>5d73f3…</code><i>≠</i><code>a91c04…</code></b><strong>Review không được tính</strong></p></div>
<h3>Trạng thái cuối cùng nghĩa là gì</h3>
${table(["Trạng thái", "Ý nghĩa", "Bạn cần làm gì"], [
  [status("ok", "DONE_SIMPLE"), "Việc ở chế độ Simple, các kiểm tra đã đạt", "Không cần làm gì"],
  [status("ok", "DONE"), "Mọi kiểm tra bắt buộc đã đạt, có review được xác minh cho đúng phiên bản này, và các phát hiện nghiêm trọng đã được giải quyết", "Không cần làm gì"],
  [status("part", "DONE_WITH_KNOWN_ISSUE"), "Như trên, nhưng còn để lại một lỗi có phạm vi hạn chế và được nêu rõ", "Quyết định có chấp nhận lỗi đó không"],
  [status("wait", "REVIEW_PENDING"), "Đã viết và kiểm tra xong, nhưng thiếu review, review không xác minh được, review không bao phủ code cuối cùng, hoặc review còn để ngỏ một lỗi có phạm vi hạn chế. Dòng báo cáo nói rõ là trường hợp nào và việc đang nằm ở nhánh nào", "Chọn một trong các hướng Claude nêu ra, chẳng hạn cho kiểm tra thêm một lần"],
  [status("ask", "NEEDS_DECISION"), "Đang chờ một quyết định mà chỉ bạn đưa ra được", "Trả lời câu hỏi"],
  [status("stop", "BLOCKED"), "Claude không thể tiếp tục, hoặc một kiểm tra bắt buộc bị lỗi hay chưa chạy", "Chạy lệnh Claude nêu ra, hoặc gỡ vướng mắc"],
])}
<h3>Một phát hiện nghiêm trọng tới đâu: từ DANGER đến MINOR</h3>
<p>Codex xếp mức cho từng vấn đề tìm thấy. Mức này quyết định Claude có được báo là đã xong hay không. Các ví dụ đều thuộc cùng một yêu cầu: “Cho admin lọc người dùng theo ngày đăng ký.” Các báo cáo trước phiên bản 1.2.0 dùng P0, P1, P2 và P3 cho đúng bốn mức này, và <code>DONE_WITH_OPEN_P2</code> cho <code>DONE_WITH_KNOWN_ISSUE</code>.</p>
${table(["Mức", "Ý nghĩa", "Ví dụ", "Ảnh hưởng tới trạng thái"], [
  [severity(0), "Nguy hiểm: mất dữ liệu, lỗ hổng bảo mật nặng, hoặc hướng làm sai từ gốc", "Mở bộ lọc thì người dùng nằm ngoài khoảng ngày bị xoá", "Không bao giờ được coi là xong: <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>"],
  [severity(1), "Hỏng: chức năng chính sai, một phần quan trọng bị hỏng, hoặc có vấn đề bảo mật đáng kể", "Danh sách hiện cả người dùng của công ty khác", "Không bao giờ được coi là xong: <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>"],
  [severity(2), "Hạn chế: lỗi có thật nhưng ảnh hưởng hạn chế, hoặc thiếu một test quan trọng", "Thiếu những người đăng ký vào ngày cuối", "Phải sửa hoặc chứng minh là sai thì mới được <code>DONE</code>. Khi còn để ngỏ, tốt nhất chỉ là <code>REVIEW_PENDING</code>. Nếu chủ động để lại và nêu lý do, tốt nhất là <code>DONE_WITH_KNOWN_ISSUE</code>"],
  [severity(3), "Nhỏ: ít quan trọng", "Hai biến có tên dễ nhầm", "Không cản trở <code>DONE</code>"],
])}
<p>Claude luôn đối chiếu từng phát hiện với code trước. Phát hiện đã được chứng minh là sai thì không còn tính. Ý tưởng tuỳ chọn được ghi là gợi ý và không có mức.</p>
<h3>Kết luận của Codex</h3>
<p>Mỗi review còn kết thúc bằng một kết luận. Bên nào nghiêm khắc hơn thì tính theo bên đó. <code>PASS</code> mà còn một lỗi BROKEN thì vẫn chưa xong, còn <code>BLOCK</code> thì không được <code>DONE</code> dù không có phát hiện nào, cho tới khi có bằng chứng hoặc một lần kiểm tra mới giải quyết được.</p>
${table(["Kết luận", "Ý nghĩa"], [
  ["<code>PASS</code>", "Không còn gì phải sửa"],
  ["<code>PASS_WITH_MINOR_NOTES</code>", "Chỉ có phát hiện mức MINOR"],
  ["<code>CHANGES_REQUIRED</code>", "Thay đổi này gây ra lỗi BROKEN hoặc LIMITED cần sửa"],
  ["<code>BLOCK</code>", "Có lỗi DANGER, hoặc bản thân hướng làm đã sai"],
  ["<code>INCONCLUSIVE</code>", "Codex không xem được thay đổi, nên trạng thái tốt nhất chỉ là <code>REVIEW_PENDING</code>"],
])}
</section>

<section class="band" id="report"><h2>Cách hoạt động</h2>
<p>Đây là cuộc trò chuyện đã tạo ra phiên bản 1.3.0 của chính DevHarness. Trước mỗi lần review, mọi test trên máy đều đạt, vậy mà lần nào Codex cũng tìm ra điều cần nói.</p>
${chat({ caption: "Dựng lại từ phiên làm việc thật, đã rút gọn và biên tập. Bấm vào từng dòng để xem các bước.", title: "DevHarness 1.3.0", you: "Bạn", reply: "Trả lời…" }, [
  ["you", `Làm chức năng lệnh <code>doctor</code> kiểm tra máy đã đủ điều kiện để Codex review chưa và thêm tên nhánh vào dòng <code>REVIEW_PENDING</code>`],
  ["say", `<p>Chế độ Standard: thêm một lệnh trong cấu trúc sẵn có, không đụng dữ liệu hay quyền truy cập. Tôi cũng làm rõ thông báo lỗi khi Codex dừng giữa chừng, để dòng <code>REVIEW_PENDING</code> nêu được lý do.</p>`],
  ["did", `Đã sửa 17 file, mọi test trên máy đều đạt`, [`Viết code và test cho lệnh <code>doctor</code> và thông báo lỗi`, `Cập nhật tài liệu và trang web hai ngôn ngữ`, `Chạy toàn bộ test song song`]],
  ["codex", `review toàn bộ thay đổi`, `CHANGES_REQUIRED · 1 BROKEN, 5 LIMITED, 2 MINOR`, `<ul><li><strong>BROKEN</strong> Thông báo lỗi mới che cookie đầu tiên nhưng in ra cookie thứ hai.</li><li><strong>LIMITED</strong> <code>doctor</code> báo OK cả khi Node quá cũ.</li><li><strong>LIMITED</strong> <code>doctor</code> báo không có quy tắc nào khác, dù thực ra không đọc được thư mục.</li></ul>`],
  ["say", `<p>Cả tám phát hiện đều có cơ sở trong mã, nên tôi sửa hết, kể cả hai điểm nhỏ.</p>`],
  ["did", `Đã sửa 8 lỗi, thêm test, mọi test đều đạt`, [`Xoá mọi thứ đứng sau chữ cookie trên cùng dòng`, `Yêu cầu Node từ 18.18`, `Báo <code>CHECK</code> khi không đọc được hết các quy tắc`]],
  ["codex", `kiểm tra phần sửa, vòng 1`, `CHANGES_REQUIRED · 1 BROKEN, 4 LIMITED, 1 MINOR`, `<ul><li><strong>BROKEN</strong> Cookie kéo dài sang dòng sau vẫn bị in ra.</li><li><strong>LIMITED</strong> <code>doctor</code> vẫn đi theo liên kết nếu cả thư mục <code>.claude</code> là một liên kết.</li></ul>`],
  ["say", `<p>Lần này tôi sửa theo hướng đóng cả nhóm lỗi thay vì vá từng trường hợp: cắt bỏ toàn bộ phần sau từ khoá nhạy cảm trước khi chọn dòng, và kiểm tra từng thành phần của đường dẫn trước khi đọc.</p>`],
  ["did", `Đã sửa 6 lỗi, thêm test, mọi test đều đạt`, [`Thử cookie, mật khẩu và khoá riêng nằm trên nhiều dòng`, `Thử liên kết và thư mục bị khoá`]],
  ["codex", `kiểm tra phần sửa, vòng 2`, `CHANGES_REQUIRED · 2 LIMITED, 2 MINOR`, `<ul><li><strong>LIMITED</strong> Một file đặc biệt ở chỗ của file cài đặt làm <code>doctor</code> chờ mãi.</li></ul>`],
  ["say", `<p>Không còn lỗi BROKEN, nên quy tắc cho phép sửa và kiểm tra thêm đúng một lần cuối. Tôi rà thêm một lượt và sửa luôn một trường hợp cùng loại mà Codex chưa nêu.</p>`],
  ["did", `Đã sửa 4 lỗi, thêm test, mọi test đều đạt`, [`Chỉ đọc file và thư mục thông thường`, `Thử với giới hạn thời gian để chắc chắn không bị treo`]],
  ["codex", `kiểm tra lần cuối`, `PASS_WITH_MINOR_NOTES · 2 MINOR`, `<ul><li><strong>MINOR</strong> Hai trường hợp hiếm gặp có thông báo chưa đầy đủ.</li></ul>`],
  ["did", `Đã xác minh review và tạo commit`, [`Review khớp với code: <code>"verified": true</code>`, `Tạo một commit phát hành`, `Xác minh lại sau khi commit: <code>"verified": true</code>`]],
  ["say", `<p><strong>Bản 1.3.0 đã sẵn sàng phát hành.</strong> Chưa có gì được push, nên trang web và GitHub vẫn hiện 1.2.0.</p><ul><li><strong>Có gì mới:</strong> lệnh <code>doctor</code>, lý do khi Codex dừng, và tên nhánh trong dòng <code>REVIEW_PENDING</code>.</li><li><strong>Test:</strong> tất cả test chạy trên máy đều đạt. Một test cần Linux và sẽ chạy sau khi push.</li><li><strong>Codex:</strong> đã review đủ 17 file. Mọi lỗi DANGER, BROKEN và LIMITED đã được xử lý.</li><li><strong>Còn lại:</strong> hai lỗi MINOR. Tôi để lại vì sửa bây giờ sẽ làm review mất hiệu lực.</li><li><strong>Việc của bạn:</strong> chạy <code>git push</code> để phát hành.</li></ul><p class="last">Standard: DONE (DevHarness 1.2.0)</p>`],
])}
</section>

<section class="band" id="compare"><h2>So sánh với các công cụ tương tự</h2>
<p>Các dự án dưới đây giải quyết những vấn đề gần nhau, và nhiều dự án làm được nhiều việc hơn hẳn. Bảng này xét những điểm mà DevHarness chú trọng. Thế mạnh của các công cụ khác được mô tả ngay bên dưới.</p>
${matrix("Những điểm DevHarness chú trọng, và các công cụ khác ở cùng điểm đó", ["Công cụ", "Dễ sử dụng: không phải học lệnh", "Cài một lần cho mọi dự án", "Nhanh với việc nhỏ", "Mô hình khác review", "Phát hiện code đổi sau khi review", "Một dòng trạng thái nói rõ còn thiếu gì"], [
  ["DevHarness", 2, 2, 2, 2, 2, 2],
  ["Compound Engineering", 0, 0, 1, 1, 1, 0],
  ["Superpowers", 2, 2, 1, 0, 0, 0],
  ["GitHub Spec Kit", 0, 0, 1, 0, 0, 1],
  ["OpenSpec", 1, 0, 0, 0, 0, 0],
  ["BMad Method", 1, 0, 2, 0, 0, 0],
  ["Plugin Codex", 1, 2, 0, 2, 0, 0],
].map(([name, ...n]) => [name, ...n.map((x) => mark(x, words))]))}
<p class="legend">${mark(2, words)}${mark(1, words)}${mark(0, words)}</p>
<p class="note">Dấu gạch nghĩa là tài liệu chúng tôi đọc không nêu điều đó như một trọng tâm, không có nghĩa là không làm được.</p>
<h3>Chi tiết hơn</h3>
${table(["Công cụ", "Là gì", "Công việc được review ra sao", "Nên chọn khi"], [
  ["DevHarness", "Một file quy tắc ngắn, hai tài liệu hướng dẫn và hai script hỗ trợ cho Claude Code", "Luôn do một mô hình khác review từ chế độ Standard trở lên, và có script kiểm tra bằng chứng", "Bạn dùng Claude Code cùng Codex, muốn báo cáo đáng tin mà không phải học lệnh"],
  [link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering"), "Plugin gồm 36 skill quanh vòng lặp brainstorm, lập kế hoạch, viết, review và lưu bài học, chạy trên 14 môi trường AI", "Nhiều vai trò reviewer. Có thêm lượt review bằng mô hình khác khi thay đổi đủ quan trọng", "Bạn muốn một thư viện skill đầy đủ, tích luỹ kiến thức trong từng dự án"],
  [link("https://github.com/obra/superpowers", "Superpowers"), "Một phương pháp phát triển hoàn chỉnh dựa trên skill, có bước duyệt thiết kế và viết test trước, cho nhiều AI agent", "Các subagent mới review từng việc hoặc cả nhánh", "Bạn muốn kỷ luật test chặt chẽ và thích duyệt thiết kế trước"],
  [link("https://github.com/github/spec-kit", "GitHub Spec Kit"), "Bộ công cụ gồm quy trình và mẫu xoay quanh bản đặc tả, cho nhiều AI agent", "Đối chiếu phần đã viết với đặc tả cho tới khi khớp", "Bạn muốn đặc tả dẫn dắt, hoặc nhóm cần quy trình chung có thể tuỳ biến"],
  [link("https://github.com/Fission-AI/OpenSpec", "OpenSpec"), "Đặc tả gọn nhẹ lưu ngay trong repo, mỗi thay đổi có đề xuất, thiết kế và danh sách việc, hỗ trợ hơn 30 công cụ", "Bạn duyệt kế hoạch trước khi viết code", "Bạn muốn lưu lại lâu dài mục đích của từng thay đổi"],
  [link("https://github.com/bmad-code-org/BMAD-METHOD", "BMad Method"), "Phương pháp agile với các agent chuyên môn, từ ý tưởng tới bàn giao, kèm các module tuỳ chọn", "Kiểm chứng là một phần của phương pháp, có thể thêm module về test", "Bạn cần hướng dẫn cả về sản phẩm, thiết kế và kiến trúc"],
  [link("https://github.com/openai/codex-plugin-cc", "Plugin Codex cho Claude Code"), "Cầu nối chính thức của OpenAI từ Claude Code sang Codex", "Codex review khi bạn gõ lệnh, hoặc qua cổng review tuỳ chọn", "Bạn muốn tự gọi Codex. DevHarness được xây trên plugin này"],
])}
<p class="note">Dựa trên tài liệu của chính các dự án, đọc ngày 25/12/2026. Chúng thay đổi nhanh, nên hãy xem lại trang của họ trước khi chọn.</p>
<h3>Có dùng kết hợp được không?</h3>
<p>Các công cụ đặc tả như OpenSpec hợp với DevHarness, vì DevHarness tuân theo những gì dự án đã quy định. Dùng từng skill lẻ từ bộ khác cũng được. Nên tránh chạy hai quy trình hoàn chỉnh cùng lúc, vì chúng sẽ tranh nhau quyết định khi nào lập kế hoạch và khi nào review.</p>
</section>

<section class="band tint" id="different"><h2>Vì sao giải pháp này khác biệt</h2>
${cards("points", [
  [icon.print, `Bằng chứng thay cho lời hứa`, `Review bằng mô hình thứ hai thì nơi khác cũng có. Ở đây, mỗi review còn được gắn với đúng một yêu cầu và đúng một trạng thái của code. Nếu một file đã review bị sửa sau đó, script sẽ nhận ra. Nếu bạn commit nguyên vẹn, review vẫn được tính.`],
  [icon.chat, `Không phải học gì`, `Không lệnh, không từ khoá. Bạn viết điều mình muốn, và quy tắc có hiệu lực trong mọi phiên Claude Code mới.`],
  [icon.light, `Rất ít thứ phải bảo trì`, `Chỉ có văn bản và hai công cụ dòng lệnh nhỏ. Không dịch vụ chạy nền, không hook, không thư viện bên thứ ba. Tài liệu dài chỉ được mở khi công việc cần.`],
  [icon.gap, `Trung thực khi còn thiếu`, `Test chưa chạy hay review thất bại sẽ hiện ngay ở trạng thái, không nằm trong ghi chú cuối trang.`],
  [icon.undo, `Dùng thử an toàn`, `Trình cài đặt sao lưu mọi file nó thay đổi, dừng lại khi gặp điều bất thường và khôi phục được chính xác trạng thái cũ.`],
  [icon.flask, `Bản thân nó cũng được kiểm thử`, `Hàng ngàn bài test, chạy trên cả macOS và Linux, bao phủ trình cài đặt và phần kiểm tra bằng chứng, gồm cả file hỏng, file đã bị sửa và câu trả lời thuộc về một review khác.`],
])}
<h3>Những điều nó không làm được</h3>
<ul class="limits">
<li><strong>Đây là hướng dẫn, không phải cưỡng chế.</strong> Claude thường làm theo, nhưng không có gì chặn một phiên không làm theo. Hãy giữ quy tắc phân quyền, sandbox và bảo vệ nhánh.</li>
<li><strong>Nó chống nhầm lẫn, không chống giả mạo.</strong> Bằng chứng cho thấy Codex đã trả lời yêu cầu này về đoạn code này. Nó không chứng minh được Codex đã hiểu đúng.</li>
<li><strong>Dấu vân tay không thấy hết mọi thứ.</strong> File bị Git bỏ qua không được tính. Nội dung của submodule, của repo lồng bên trong và các file có thể chứa thông tin bí mật không được đọc, chỉ được liệt kê.</li>
<li><strong>Review tốn thời gian và hạn mức</strong> của cả hai gói thuê bao, và không có phương án tự thay thế khi một bên hết hạn mức.</li>
<li><strong>Nó dành cho Claude Code đi cùng Codex.</strong> Chức năng hỗ trợ cho các AI Agent khác đang trong giai đoạn phát triển.</li>
</ul>
<p>${link(`${REPO}/blob/main/LIMITATIONS.md`, "Toàn bộ giới hạn đã biết (tiếng Anh)")}</p>
</section>

<section class="band" id="start"><h2>Bắt đầu sử dụng</h2>
<ol class="route down">
<li><h3>Bạn cần có</h3>
<ul>
<li>Claude Code, Node từ 18.18 và Git, trên macOS hoặc Linux</li>
<li>Plugin Codex chính thức, với Codex đã đăng nhập. Trong Claude Code:</li>
</ul>
${code("/plugin marketplace add openai/codex-plugin-cc\n/plugin install codex@openai-codex\n/reload-plugins\n/codex:setup")}</li>
<li><h3>Cài đặt</h3>
<p>Chạy trong Terminal, không chạy bên trong Claude. Sandbox không cho Claude tự sửa quy tắc của chính nó, và đó là chủ ý.</p>
${code(`git clone ${REPO}.git\ncd dev-harness\nsh scripts/install.sh install`)}
<p>Lệnh này thêm một quy tắc trong <code>~/.claude/rules</code> và gói chương trình ở <code>~/.dev-harness</code>. Cài đặt, hook, plugin và CLAUDE.md của bạn được giữ nguyên.</p></li>
<li><h3>Cho Codex chạy ngoài sandbox, nếu bạn bật sandbox</h3>
<p>Khi sandbox của Claude Code đang bật, Codex không khởi động được, nên việc cần review sẽ kết thúc ở <code>REVIEW_PENDING</code>, còn việc Critical sẽ dừng trước phần rủi ro với trạng thái <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>. Bạn có thể cho phép theo từng dự án bằng cách gộp đoạn này vào <code>.claude/settings.local.json</code>:</p>
${code('{\n  "sandbox": {\n    "excludedCommands": ["node *codex-companion.mjs* task *"]\n  }\n}')}
<p>Lệnh khớp mẫu này sẽ chạy với toàn bộ quyền của bạn. Hãy ${link(`${REPO}/blob/main/docs/sandbox-compatibility.md`, "đọc kỹ điều bạn chấp nhận (tiếng Anh)")} trước khi thêm.</p>
<p><strong>Đã đủ mọi thứ chưa?</strong> Chạy <code>sh ~/.dev-harness/scripts/install.sh doctor</code> trong thư mục dự án của bạn, trong Terminal. Lệnh này tìm plugin Codex, trạng thái đăng nhập, dòng cấu hình sandbox và các quy tắc khác có thể xung đột, chỉ cách xử lý từng phần còn thiếu, và không thay đổi gì.</p></li>
<li><h3>Đưa ra yêu cầu</h3>
<p>Mở một chat mới, hoặc gõ <code>/compact</code> trong chat đang mở để nạp quy tắc, rồi viết điều bạn muốn:</p>
${table(["Bạn viết", "Điều sẽ diễn ra"], [
  ["“Tiêu đề README có lỗi chính tả.”", "Sửa trực tiếp và báo cáo ngắn"],
  ["“Cho admin lọc người dùng theo ngày đăng ký.”", "Nêu ngắn gọn cách làm, viết code kèm test, Codex review, sửa lỗi, báo cáo"],
  ["“Admin cần lưu được ghi chú riêng về một người dùng.”", "Lập kế hoạch và để Codex phản biện trước, vì có dữ liệu hạn chế mới được lưu"],
  ["“Giảm giá cho khách hàng thân thiết.”", "Một tin nhắn nêu các quyết định sản phẩm còn bỏ ngỏ, kèm khuyến nghị"],
  ["“Hàm này làm gì?”", "Chỉ có câu trả lời, không kèm quy trình nào"],
])}</li>
<li><h3>Bổ sung thông tin của dự án (tuỳ chọn)</h3>
<p>Chép những phần cần thiết từ ${link(`${REPO}/blob/main/templates/project-guardrails.md`, "mẫu dành cho dự án")} vào CLAUDE.md hoặc AGENTS.md của dự án: cần chạy kiểm tra nào, dữ liệu nào nhạy cảm, việc nào luôn cần bạn đồng ý. Với những vấn đề của dự án, các chỉ dẫn này được ưu tiên.</p></li>
</ol>
<h3>Cập nhật mà không cần khởi động lại</h3>
<p>Gõ dòng này ngay trong chat với Claude, gồm cả dấu chấm than:</p>
${code("! sh ~/.dev-harness/scripts/install.sh update")}
<p>Lệnh này tải bản phát hành mới nhất, kiểm tra từng file, lưu lại trạng thái cũ rồi cài đặt. Claude thấy kết quả, đọc quy tắc mới và làm tiếp trong cùng chat đó. Các chat khác đang mở sẽ nhận ra bản mới khi bắt đầu việc tiếp theo, hoặc ngay lập tức nếu bạn gõ <code>/compact</code>.</p>
<p><strong>Chat này đang dùng phiên bản nào?</strong> Hãy xem dòng cuối của báo cáo bất kỳ, ví dụ <code>Standard: DONE (DevHarness %VERSION%)</code>, hoặc hỏi Claude.</p>
<h3>Các lệnh thường dùng</h3>
${table(["Mục đích", "Lệnh"], [
  ["Kiểm tra bản cài đặt", "<code>sh ~/.dev-harness/scripts/install.sh verify</code>"],
  ["Xem còn thiếu gì để review được", "<code>sh ~/.dev-harness/scripts/install.sh doctor</code>"],
  ["Cập nhật lên bản mới nhất", "<code>sh ~/.dev-harness/scripts/install.sh update</code>"],
  ["Tắt nhưng giữ lại gói", "<code>sh ~/.dev-harness/scripts/install.sh disable</code>"],
  ["Xem các trạng thái đã lưu", "<code>sh ~/.dev-harness/scripts/install.sh backups</code>"],
  ["Gỡ bỏ", "<code>sh ~/.dev-harness/scripts/install.sh remove</code>"],
])}
<p>${link(`${REPO}/blob/main/docs/troubleshooting.md`, "Xử lý sự cố (tiếng Anh)")} · ${link(`${REPO}/blob/main/docs/rollback.md`, "Quay về trạng thái trước (tiếng Anh)")}</p>
</section>

<section class="band tint" id="faq"><h2>Hỏi và đáp</h2>
${faq([
  ["Tôi được làm gì với mã nguồn?", "Đây là mã nguồn mở theo giấy phép MIT. Bạn có thể dùng, sửa và chia sẻ lại, kể cả cho mục đích thương mại, miễn là giữ kèm ghi chú bản quyền và nội dung giấy phép."],
  ["DevHarness có hỗ trợ những bộ skill có sẵn của tôi trong Claude Code không?", "Có. Bạn không phải gỡ hay sửa gì. Trình cài đặt không đụng tới các skill của bạn, và Claude vẫn dùng chúng cho từng bước riêng, như thiết kế giao diện hay viết tài liệu. Chỉ những skill chạy trọn cả quy trình viết, review hay phát hành là không nên dùng cho cùng một việc, vì hai quy trình sẽ tranh nhau. Khi đó, quy tắc của DevHarness ghi rõ rằng DevHarness quyết định. Đây là chỉ dẫn, nên đôi khi Claude vẫn có thể theo nhầm bộ."],
  ["DevHarness khác gì và làm tốt hơn Compound Engineering ở điểm nào?", `Hai dự án có mục tiêu khác nhau. ${link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering")} là một thư viện rộng gồm 36 skill, đi từ ý tưởng tới pull request. Nó chạy trên 14 môi trường agent và ghi lại bài học cho những việc sau. DevHarness là một bộ quy tắc ngắn, tập trung vào kết quả đáng tin cậy. DevHarness mạnh hơn ở bốn điểm:</p><ul><li><strong>Review bằng mô hình khác:</strong> Codex review mọi việc từ chế độ Standard trở lên. Compound Engineering dùng mô hình khác khi bạn yêu cầu hoặc khi nó thấy rủi ro nghiêm trọng, và nếu không gọi được mô hình đó thì chuyển sang một người review ngay trên môi trường đang chạy. Trong trường hợp ấy, DevHarness báo <code>REVIEW_PENDING</code>.</li><li><strong>Bằng chứng:</strong> Compound Engineering ghi lại commit được review và những người review. DevHarness còn có script so review với code hiện tại, kể cả phần chưa commit, nên sửa thêm sau đó là review hết hiệu lực.</li><li><strong>Trạng thái cuối:</strong> một dòng cho biết việc đã xong chưa, nếu chưa thì thiếu gì và bạn có thể chọn gì.</li><li><strong>Công sức:</strong> không có lệnh nào phải học.</li></ul><p>Compound Engineering mạnh hơn về ý tưởng sản phẩm, đội ngũ review chuyên môn, tích luỹ kiến thức và số công cụ hỗ trợ. So sánh này dựa trên tài liệu tính đến ngày 25/12/2026. Chúng tôi chưa đo xem bên nào giúp ít lỗi hơn.`],
  ["Tôi có cần cả tài khoản Claude lẫn Codex không?", "Để dùng trọn quy trình thì cần cả hai. Nếu không có Codex, việc ở chế độ Simple vẫn chạy bình thường. Việc Standard và những phần đảo ngược được của việc Complex vẫn được làm xong và kết thúc ở <code>REVIEW_PENDING</code>. Với việc Critical, Claude chỉ tìm hiểu và chuẩn bị, rồi báo <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>."],
  ["Nó có làm chậm các việc nhỏ không?", "Hầu như không. Việc ở chế độ Simple chỉ gồm sửa, một kiểm tra đúng chỗ và báo cáo. Câu hỏi thông thường thì nhận câu trả lời thông thường."],
  ["Sao không để Claude tự review code của mình?", "Claude vẫn tự kiểm tra. Nhưng người review có cùng giả định với người viết thường bỏ sót cùng một chỗ. Một mô hình khác không phải là bảo đảm, chỉ là một góc nhìn độc lập hơn."],
  ["Codex kiểm tra lại phần sửa bao nhiêu lần?", "Tối đa hai lần, và thêm một lần nếu chỉ còn lỗi có phạm vi hạn chế (LIMITED). Script tự đếm số vòng và từ chối vòng vượt quá giới hạn. Khi đó Claude báo những gì còn để ngỏ, và bạn quyết định có cho thêm một vòng hay không. Lần review hỏng vì lý do kỹ thuật không tính là một vòng."],
  ["Sau khi tôi commit thì review còn được tính không?", "Có, nếu nội dung không đổi. Điều này cũng đúng khi gộp nhiều commit thành một. Lúc đó script còn kiểm tra rằng mọi file đã review đều nằm trong commit và không có gì chưa review lọt vào. Cách này không dùng được khi Git tự đổi nội dung file lúc commit, như ký tự xuống dòng hay LFS, và với commit đầu tiên của repo."],
  ["Nếu Claude và Codex bất đồng thì sao?", "Claude đối chiếu phát hiện đó với code. Nếu đúng thì sửa. Nếu sai thì bác bỏ và đưa ra bằng chứng. Phát hiện nghiêm trọng chưa giải quyết được sẽ giữ trạng thái ở <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>."],
  ["Vì sao DevHarness chọn hướng dẫn thay vì cưỡng chế?", "Vì những quyết định quan trọng nhất cần sự phán đoán: thay đổi này rủi ro đến đâu, phát hiện kia có đúng không, bài test có thật sự chứng minh được gì không. Script có thể chặn một lệnh, nhưng không quyết định thay được những điều đó. Chặn cứng còn dễ cản cả việc hợp lệ và phải thêm hook vào cài đặt của bạn, trong khi văn bản thì dễ đọc, dễ sửa và dễ gỡ. Cái giá là Claude có thể bỏ sót một quy tắc. Vì vậy DevHarness bổ sung hai thứ: một script kiểm tra xem review có thật sự ứng với code hiện tại không, và một trạng thái nói rõ còn thiếu gì. Những giới hạn cứng nên giao cho công cụ sinh ra để làm việc đó: quy tắc phân quyền, sandbox, bảo vệ nhánh và kiểm tra CI bắt buộc. Hãy dùng cả hai."],
  ["Nó có tự push hay deploy không?", "Quy tắc cấm push, merge, deploy và xoá dữ liệu nếu bạn không yêu cầu chính việc đó. Đây chỉ là hướng dẫn, nên bạn vẫn cần bảo vệ các nhánh và môi trường quan trọng."],
  ["Nó có gửi code của tôi đi đâu không?", "DevHarness không có máy chủ và không thu thập gì. Claude Code và Codex gửi nội dung chúng đọc tới nhà cung cấp của mình, như vẫn luôn làm. Claude được dặn không bao giờ chuyển thông tin bí mật cho Codex, và script kiểm tra bằng chứng không mở các file như <code>.env</code>."],
  ["Nó có chạy với editor và ngôn ngữ tôi dùng không?", "Có. Nó hoạt động trong mọi phiên Claude Code, bất kể terminal, editor hay ngôn ngữ lập trình."],
  ["Tắt cho riêng một dự án được không?", `Được. Thêm <code>{ "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness.md"] }</code> vào <code>.claude/settings.local.json</code> của dự án đó.`],
  ["Tôi có thể sửa quy tắc không?", "Có. Khi cập nhật, file bạn đã sửa sẽ bị thay, nhưng được sao lưu trước và có thông báo. Với quy tắc riêng của dự án, hãy dùng CLAUDE.md của dự án, nơi bản cập nhật không bao giờ đụng tới."],
  ["Vì sao báo REVIEW_PENDING khi mọi kiểm tra đã đạt?", "Vì phần review chưa ngã ngũ. Có thể Codex không khởi động được, câu trả lời của Codex không qua được bước kiểm tra bằng chứng, code đã đổi sau khi review, hoặc lần review cuối còn để ngỏ một lỗi có phạm vi hạn chế. Claude nói rõ là trường hợp nào và nêu nhánh đang làm cùng các lựa chọn của bạn ngay trên dòng đó. Nếu lý do là Codex không khởi động được, lệnh <code>install.sh doctor</code> cho biết còn thiếu gì. Giới hạn là hai vòng sửa, cộng một lần kiểm tra cuối nếu chỉ còn lỗi có phạm vi hạn chế. Không có giới hạn, hai mô hình AI có thể sửa lẫn nhau mãi và bạn là người trả chi phí."],
  ["Vì sao báo BLOCKED khi code có vẻ đã xong?", "Thường là do một kiểm tra bắt buộc không chạy được, hay gặp nhất là test trình duyệt cần mở cổng cục bộ. Claude sẽ nêu đúng lệnh cần chạy. Bạn tự chạy lệnh đó, rồi Claude làm tiếp từ kết quả."],
])}
</section>`,
};
