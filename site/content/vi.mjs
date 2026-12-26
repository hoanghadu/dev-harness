import { REPO, cards, chat, code, faq, link, map, matrix, route, table } from "../layout.mjs";
import { icon, mark, severity, status, why } from "../art.mjs";

const words = ["Tài liệu không nêu đây là trọng tâm", "Một phần hoặc khi cần", "Trọng tâm"];

export default {
  lang: "vi", dir: "vi/",
  title: "DevHarness: Claude Code làm trọn yêu cầu, Codex review",
  description: "Bộ quy tắc phát triển phần mềm cho Claude Code. Claude xử lý từ lúc nhận yêu cầu đến khi báo kết quả, Codex review độc lập, còn bạn quyết định về sản phẩm và rủi ro.",
  ui: { skip: "Đến nội dung", nav: "Các mục", other: "English", otherLang: "en", start: "Cài đặt", version: "Phiên bản", releases: "Phát hành",
    releasesIntro: "Mỗi lần phát hành, hệ thống tạo lại trang này để nội dung luôn phản ánh bản mới nhất.", releaseId: "ID bản phát hành",
    older: "Bản phát hành trước", licence: "Giấy phép MIT", source: "Mã nguồn", issues: "Báo sự cố", downloads: "Bản phát hành trên GitHub", changelog: "Toàn bộ lịch sử thay đổi (tiếng Anh)", copy: "Sao chép", copied: "Đã sao chép", failed: "Chọn nội dung rồi sao chép" },
  nav: [["why", "Lý do"], ["how", "Giải pháp"], ["report", "Cách hoạt động"], ["compare", "So sánh"], ["different", "Điểm khác"], ["start", "Bắt đầu"], ["faq", "Hỏi đáp"], ["releases", "Phát hành"]],
  headline: "Claude Code làm. Codex review. Chuyện quan trọng do bạn quyết.",
  lead: `<p>DevHarness là bộ quy tắc cho Claude Code. Bạn muốn thay đổi gì thì cứ nói như bình thường. Claude chọn quy trình vừa đủ cho mức rủi ro, viết code, chạy test, nhờ một mô hình AI khác review rồi báo đúng tình trạng công việc.</p>`,
  journey: { alt: "Bạn nêu thay đổi cần làm, Claude viết code và chạy test, Codex review độc lập, script kiểm tra bằng chứng review, rồi bạn nhận kết quả qua một dòng trạng thái rõ ràng.", ask: "Bạn nêu yêu cầu", build: "Claude code, chạy test", review: "review độc lập", check: "Script kiểm tra bằng chứng", status: "Trạng thái rõ ràng" },
  body: `
<section class="band" id="why"><h2>Vì sao có DevHarness?</h2>
<p>Agent AI viết code nhanh. Cái tốn thời gian là kiểm tra xem kết quả có đáng tin không. Có bốn vấn đề hay gặp:</p>
${cards("pictures", [
  [why.self, `Tự chấm bài mình`, `Nếu đã hiểu sai yêu cầu, agent thường lặp lại cách hiểu đó khi tự review. Mô hình khác đọc code với góc nhìn riêng nên dễ nhận ra chỗ sai hơn.`],
  [why.done, `Báo xong mà chưa rõ đã làm gì`, `Có lúc test đã chạy và đều đạt. Có lúc chưa chạy test, hoặc review dừng giữa chừng. Tin nhắn cuối có thể nghe y như nhau.`],
  [why.same, `Dùng chung quy trình cho mọi yêu cầu`, `Sửa lỗi chính tả thì chẳng cần lập kế hoạch. Thay đổi ai có quyền đọc dữ liệu cá nhân thì cần. Một quy trình cố định dễ rườm rà cho việc nhỏ hoặc thiếu bước cho việc có rủi ro.`],
  [why.messenger, `Bạn phải chuyển lời qua lại`, `Bạn mất chính khoảng thời gian muốn tiết kiệm khi phải chép nhận xét qua lại giữa hai công cụ AI và trả lời cả những câu hỏi kỹ thuật agent có thể tự xử lý.`],
])}
<aside class="story"><h3>Ví dụ từ đợt dùng thử của chúng tôi</h3>
<p>Ở bản 1.0.5, DevHarness coi việc thêm bảng cơ sở dữ liệu để lưu ghi chú riêng tư là thay đổi thông thường và báo <code>DONE</code> dù chưa chạy test trình duyệt của dự án. Bản 1.0.6 sửa cả hai điểm: hễ thay đổi schema cơ sở dữ liệu thì dùng ít nhất chế độ Complex, và nếu còn bước kiểm tra bắt buộc chưa chạy thì báo <code>BLOCKED</code>.</p></aside>
</section>

<section class="band tint" id="how"><h2>Giải pháp: phân vai rõ, chọn quy trình theo rủi ro, kiểm tra bằng chứng</h2>
${cards("roles", [
  [icon.pencil, `Claude phụ trách từ đầu đến cuối`, `Claude lập kế hoạch, viết code, chạy test và sửa lỗi. Claude tự quyết chuyện đặt tên, tổ chức code và các lựa chọn kỹ thuật dễ hoàn tác khác.`],
  [icon.lens, `Codex review độc lập`, `Codex mở đúng file cần review và chỉ có quyền đọc. Claude xem nhận xét của Codex như bằng chứng để cân nhắc và kiểm tra từng nhận xét trước khi xử lý. Codex không có quyền phê duyệt thay bạn.`],
  [icon.fork, `Bạn là người quyết định`, `Bạn quyết định về mục tiêu sản phẩm, chi phí phát sinh, dữ liệu nhạy cảm và những thao tác khó hoàn tác như deploy, push hay xóa dữ liệu. Claude gom câu hỏi vào một tin nhắn và nêu phương án đề xuất trước.`],
])}
<h3>Bốn chế độ theo mức rủi ro</h3>
<p>Chọn chế độ dựa vào phần thay đổi cụ thể, bất kể sửa nhiều hay ít. Nếu thay đổi khớp nhiều dòng trong bảng, chọn chế độ cao nhất.</p>
${map({ caption: "Các bước xử lý theo mức rủi ro", step: "Bước", modes: ["Simple", "Standard", "Complex", "Critical"], yes: "Có", no: "Không",
    steps: ["Đọc yêu cầu và chọn chế độ", "Đánh giá rủi ro, lên phương án khôi phục", "Codex góp ý về kế hoạch", "Bạn cho phép thực hiện bước có rủi ro", "Viết code theo yêu cầu", "Chạy các bước kiểm tra của dự án", "Codex review code", "Sửa rồi kiểm tra lại trong giới hạn số lượt", "Báo kết quả bằng một dòng trạng thái rõ ràng"] })}
${table(["Chế độ", "Thay đổi thường gặp", "Bước bổ sung"], [
  [`<span class="mode m0">Simple</span>`, "Lỗi chính tả, chỉnh nhẹ giao diện, lỗi có nguyên nhân rõ ràng", "Kiểm tra đúng phần vừa sửa. Không cần Codex hay file kế hoạch"],
  [`<span class="mode m1">Standard</span>`, "Thêm tính năng hay endpoint, hoặc sửa lỗi ở vài file, trong phạm vi quy định hiện có về dữ liệu và quyền truy cập", "Chạy test và review code độc lập"],
  [`<span class="mode m2">Complex</span>`, "Mọi thay đổi schema cơ sở dữ liệu, đưa dữ liệu hạn chế truy cập sang nơi mới, thêm module hoặc tích hợp mới", "Codex góp ý về kế hoạch trước khi Claude sửa bất kỳ file nào"],
  [`<span class="mode m3">Critical</span>`, "Đăng nhập và quyền truy cập, thanh toán, dữ liệu cá nhân, thao tác không thể hoàn tác, môi trường production", "Đánh giá rủi ro, chuẩn bị phương án khôi phục và xin phép bạn trước mọi thao tác cần phê duyệt"],
])}
<h3>Làm sao biết Codex đã review đúng bản code?</h3>
<p>Ai cũng có thể ghi “Codex bảo ổn”. DevHarness dùng một script nhỏ để kiểm chứng:</p>
${route("across", [
  [`Gửi yêu cầu`, `<p>Script tính mã băm của code, liệt kê mọi file đã thay đổi, cấp ID dùng một lần rồi soạn yêu cầu đầy đủ.</p>`, icon.print],
  [`Review`, `<p>Codex đọc file rồi trả về danh sách vấn đề kèm mức độ của từng vấn đề, kết luận review, ID yêu cầu và mã băm.</p>`, icon.lens],
  [`Đối chiếu`, `<p>Script tìm phản hồi đã lưu của đúng yêu cầu đó, rồi đối chiếu phiên chat, các mốc thời gian, cờ chỉ đọc, danh sách file Codex đã đọc và bản code hiện tại.</p>`, icon.compare],
  [`Kết quả`, `<p>Nếu có file trong phạm vi review đã thay đổi hoặc Codex bỏ sót file, kết quả review không hợp lệ và Claude không thể báo <code>DONE</code>.</p>`, icon.signal],
])}
<div class="verdicts" role="group" aria-label="Cách script xác định kết quả review có hợp lệ hay không"><p class="yes"><span>Các file trong phạm vi review vẫn y nguyên</span><b><code>5d73f3…</code><i>=</i><code>5d73f3…</code></b><strong>Kết quả review hợp lệ</strong></p><p class="no"><span>Một file trong phạm vi review đã đổi sau khi review</span><b><code>5d73f3…</code><i>≠</i><code>a91c04…</code></b><strong>Kết quả review không hợp lệ</strong></p></div>
<h3>Trạng thái cuối có nghĩa gì?</h3>
${table(["Trạng thái", "Ý nghĩa", "Bạn cần làm gì"], [
  [status("ok", "DONE_SIMPLE"), "Thay đổi ở chế độ Simple đã qua các bước kiểm tra", "Không cần làm gì"],
  [status("ok", "DONE"), "Mọi bước kiểm tra bắt buộc đều đạt, bản code này có kết quả review đã xác minh và không còn vấn đề nghiêm trọng nào chưa giải quyết", "Không cần làm gì"],
  [status("part", "DONE_WITH_KNOWN_ISSUE"), "Đủ các điều kiện trên nhưng còn đúng một lỗi có ảnh hưởng hạn chế. Báo cáo nêu rõ lỗi đó", "Quyết định có chấp nhận lỗi đó không"],
  [status("wait", "REVIEW_PENDING"), "Đã viết code và kiểm tra, nhưng chưa có review, không xác minh được kết quả, kết quả không bao quát bản code cuối, hoặc sau review vẫn còn lỗi có ảnh hưởng hạn chế. Dòng trạng thái ghi rõ lý do và tên nhánh", "Chọn một phương án Claude nêu, chẳng hạn kiểm tra thêm một lượt"],
  [status("ask", "NEEDS_DECISION"), "Đang chờ quyết định mà chỉ bạn mới có thể đưa ra", "Trả lời câu hỏi"],
  [status("stop", "BLOCKED"), "Claude không thể tiếp tục, hoặc có bước kiểm tra bắt buộc chưa chạy hay không đạt", "Chạy lệnh Claude nêu hoặc gỡ vướng mắc"],
])}
<h3>Mức độ nghiêm trọng của vấn đề: từ DANGER đến MINOR</h3>
<p>Codex xếp mức độ cho từng vấn đề tìm thấy. Mức độ đó quyết định Claude có thể báo xong hay không. Tất cả ví dụ đều minh họa yêu cầu “Cho admin lọc người dùng theo ngày đăng ký.” Trước bản 1.2.0, báo cáo dùng P0, P1, P2 và P3 cho bốn mức tương ứng, và dùng <code>DONE_WITH_OPEN_P2</code> thay cho <code>DONE_WITH_KNOWN_ISSUE</code>.</p>
${table(["Mức độ", "Ý nghĩa", "Ví dụ", "Ảnh hưởng tới trạng thái"], [
  [severity(0), "Nguy hiểm: mất dữ liệu, lỗi bảo mật nghiêm trọng hoặc sai ngay từ cách tiếp cận", "Vừa mở bộ lọc, hệ thống đã xóa người dùng đăng ký ngoài khoảng ngày đã chọn", "Không thể báo xong: <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>"],
  [severity(1), "Hỏng: chức năng chính chạy sai, phần quan trọng không còn hoạt động hoặc có lỗi bảo mật đáng kể", "Danh sách hiện cả người dùng của công ty khác", "Không thể báo xong: <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>"],
  [severity(2), "Hạn chế: có lỗi thật nhưng ảnh hưởng hạn chế, hoặc thiếu test quan trọng", "Thiếu người dùng đăng ký vào ngày cuối của khoảng đã chọn", "Muốn báo <code>DONE</code> thì phải sửa lỗi hoặc chứng minh nhận xét sai. Khi lỗi vẫn còn, trạng thái cao nhất là <code>REVIEW_PENDING</code>. Nếu chủ động giữ lại và nêu rõ lý do, trạng thái cao nhất là <code>DONE_WITH_KNOWN_ISSUE</code>"],
  [severity(3), "Nhẹ: vấn đề nhỏ", "Hai biến có tên dễ gây nhầm", "Vẫn có thể báo <code>DONE</code>"],
])}
<p>Claude đối chiếu từng nhận xét với code trước. Nếu chứng minh được nhận xét sai, Claude loại vấn đề đó khỏi kết quả. Ý tưởng làm thêm chỉ ghi dưới dạng đề xuất và không xếp mức độ.</p>
<h3>Codex kết luận thế nào?</h3>
<p>Mỗi lượt review còn có một kết luận chung. Claude phải theo điều kiện nào chặt hơn, dù điều kiện đó đến từ kết luận hay mức độ của vấn đề. Có <code>PASS</code> mà vẫn còn vấn đề BROKEN thì chưa thể báo xong. Có <code>BLOCK</code> thì dù Codex không nêu vấn đề nào, Claude vẫn chưa thể báo <code>DONE</code> cho đến khi có bằng chứng hoặc lượt kiểm tra mới giải quyết được vướng mắc.</p>
${table(["Kết luận", "Ý nghĩa"], [
  ["<code>PASS</code>", "Không còn gì cần sửa"],
  ["<code>PASS_WITH_MINOR_NOTES</code>", "Chỉ còn vấn đề mức MINOR"],
  ["<code>CHANGES_REQUIRED</code>", "Thay đổi gây ra vấn đề BROKEN hoặc LIMITED cần sửa"],
  ["<code>BLOCK</code>", "Có vấn đề DANGER hoặc sai ngay từ cách tiếp cận"],
  ["<code>INCONCLUSIVE</code>", "Codex không kiểm tra được thay đổi, nên trạng thái cao nhất là <code>REVIEW_PENDING</code>"],
])}
</section>

<section class="band" id="report"><h2>Cách hoạt động</h2>
<p>Đây là cuộc trao đổi trong lúc làm bản 1.3.0 của chính DevHarness. Trước mỗi lượt review, toàn bộ test trên máy đều đạt, vậy mà lần nào Codex cũng có nhận xét.</p>
${chat({ caption: "Dựng lại từ phiên làm việc thật, có rút gọn và biên tập. Chọn một dòng để xem từng bước.", title: "DevHarness 1.3.0", you: "Bạn", reply: "Trả lời…" }, [
  ["you", `Làm chức năng lệnh <code>doctor</code> kiểm tra máy đã đủ điều kiện để Codex review chưa và thêm tên nhánh vào dòng <code>REVIEW_PENDING</code>`],
  ["say", `<p>Tôi chọn chế độ Standard vì chỉ thêm lệnh trong cấu trúc có sẵn, không đụng đến dữ liệu hay quyền truy cập. Tôi cũng sửa thông báo lỗi cho rõ hơn khi Codex dừng giữa chừng, để dòng <code>REVIEW_PENDING</code> ghi được lý do.</p>`],
  ["did", `Đã sửa 17 file, toàn bộ test trên máy này đều đạt`, [`Viết code và test cho <code>doctor</code> và các thông báo lỗi`, `Cập nhật tài liệu và trang web bằng hai ngôn ngữ`, `Chạy toàn bộ test song song`]],
  ["codex", `review toàn bộ thay đổi`, `CHANGES_REQUIRED · 1 BROKEN, 5 LIMITED, 2 MINOR`, `<ul><li><strong>BROKEN</strong> Thông báo lỗi mới che cookie đầu tiên nhưng vẫn in cookie thứ hai.</li><li><strong>LIMITED</strong> <code>doctor</code> vẫn báo OK khi phiên bản Node quá cũ.</li><li><strong>LIMITED</strong> <code>doctor</code> báo không có quy tắc khác dù không đọc được thư mục.</li></ul>`],
  ["say", `<p>Tôi đã đối chiếu với code. Cả tám nhận xét đều đúng, nên tôi sẽ sửa hết, kể cả hai vấn đề nhỏ.</p>`],
  ["did", `Đã xử lý 8 vấn đề, thêm test, tất cả test đều đạt`, [`Bỏ hết nội dung sau chữ cookie trên cùng dòng`, `Yêu cầu Node 18.18 trở lên`, `Báo <code>CHECK</code> nếu không đọc hết quy tắc`]],
  ["codex", `kiểm tra bản sửa, lượt 1`, `CHANGES_REQUIRED · 1 BROKEN, 4 LIMITED, 1 MINOR`, `<ul><li><strong>BROKEN</strong> Thông báo vẫn in cookie nếu nội dung cookie kéo sang dòng sau.</li><li><strong>LIMITED</strong> <code>doctor</code> vẫn đi theo liên kết nếu chính thư mục <code>.claude</code> là liên kết.</li></ul>`],
  ["say", `<p>Lần này tôi xử lý cả nhóm lỗi thay vì vá từng trường hợp. Tôi cắt toàn bộ nội dung sau từ khóa nhạy cảm rồi mới chọn dòng để hiển thị. Với đường dẫn, tôi kiểm tra từng thành phần trước khi đọc.</p>`],
  ["did", `Đã xử lý 6 vấn đề, thêm test, tất cả test đều đạt`, [`Thử với cookie, mật khẩu và khóa riêng kéo dài qua nhiều dòng`, `Thử với liên kết và thư mục không có quyền truy cập`]],
  ["codex", `kiểm tra bản sửa, lượt 2`, `CHANGES_REQUIRED · 2 LIMITED, 2 MINOR`, `<ul><li><strong>LIMITED</strong> Nếu thay file cấu hình bằng file đặc biệt, <code>doctor</code> sẽ chờ mãi.</li></ul>`],
  ["say", `<p>Đã hết vấn đề BROKEN, nên quy tắc cho phép tôi sửa thêm một lượt rồi kiểm tra lần cuối. Tôi đã rà lại và sửa luôn một trường hợp tương tự mà Codex chưa nêu.</p>`],
  ["did", `Đã xử lý 4 vấn đề, thêm test, tất cả test đều đạt`, [`Chỉ đọc file và thư mục thông thường`, `Chạy test có giới hạn thời gian để chắc chắn lệnh không bị treo`]],
  ["codex", `kiểm tra lần cuối`, `PASS_WITH_MINOR_NOTES · 2 MINOR`, `<ul><li><strong>MINOR</strong> Có hai trường hợp hiếm mà thông báo hiện thiếu nội dung.</li></ul>`],
  ["did", `Đã xác minh kết quả review và tạo commit`, [`Kết quả review khớp với code: <code>"verified": true</code>`, `Tạo một commit cho bản phát hành`, `Xác minh lại sau khi commit: <code>"verified": true</code>`]],
  ["say", `<p><strong>Bản 1.3.0 đã sẵn sàng phát hành.</strong> Tôi chưa push, nên trang web và GitHub vẫn hiện bản 1.2.0.</p><ul><li><strong>Điểm mới:</strong> lệnh <code>doctor</code>, lý do Codex dừng và tên nhánh trong dòng <code>REVIEW_PENDING</code>.</li><li><strong>Test:</strong> mọi test chạy trên máy này đều đạt. Một test cần Linux nên sẽ chạy sau khi push.</li><li><strong>Codex:</strong> đã review đủ 17 file. Tôi đã xử lý hết các vấn đề DANGER, BROKEN và LIMITED.</li><li><strong>Còn lại:</strong> hai vấn đề MINOR. Tôi giữ lại vì nếu sửa lúc này thì kết quả review sẽ mất hiệu lực.</li><li><strong>Bạn cần làm:</strong> chạy <code>git push</code> để phát hành.</li></ul><p class="last">Standard: DONE (DevHarness 1.2.0)</p>`],
])}
</section>

<section class="band" id="compare"><h2>So sánh với các công cụ tương tự</h2>
<p>Các dự án dưới đây giải quyết những vấn đề tương tự, và một số có phạm vi rộng hơn DevHarness nhiều. Bảng này so sánh những tiêu chí DevHarness ưu tiên. Phần bên dưới nêu thế mạnh của từng công cụ.</p>
${matrix("So sánh các công cụ theo những điểm DevHarness chú trọng", ["Công cụ", "Dễ dùng, không cần học lệnh", "Cài một lần cho mọi dự án", "Xử lý nhanh việc nhỏ", "Mô hình khác review", "Phát hiện code đổi sau review", "Một dòng trạng thái cho biết còn thiếu gì"], [
  ["DevHarness", 2, 2, 2, 2, 2, 2],
  ["Compound Engineering", 0, 0, 1, 1, 1, 0],
  ["Superpowers", 2, 2, 1, 0, 0, 0],
  ["GitHub Spec Kit", 0, 0, 1, 0, 0, 1],
  ["OpenSpec", 1, 0, 0, 0, 0, 0],
  ["BMad Method", 1, 0, 2, 0, 0, 0],
  ["Codex plugin", 1, 2, 0, 2, 0, 0],
].map(([name, ...n]) => [name, ...n.map((x) => mark(x, words))]))}
<p class="legend">${mark(2, words)}${mark(1, words)}${mark(0, words)}</p>
<p class="note">Dấu gạch cho biết tài liệu chúng tôi đọc không nêu đó là trọng tâm. Dấu này không cho biết công cụ có làm được hay không.</p>
<h3>Chi tiết từng công cụ</h3>
${table(["Công cụ", "Mô tả", "Cách review", "Nên chọn khi"], [
  ["DevHarness", "Một file quy tắc ngắn, hai tài liệu hướng dẫn và hai script hỗ trợ cho Claude Code", "Từ chế độ Standard trở lên, luôn có mô hình khác review và script kiểm tra bằng chứng", "Bạn dùng Claude Code và Codex, muốn báo cáo đáng tin mà không phải học lệnh"],
  [link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering"), "Plugin chạy trên 14 nền tảng agent, có 36 skill để lên ý tưởng, lập kế hoạch, viết code, review và ghi lại kinh nghiệm", "Có nhiều vai trò reviewer. Khi thay đổi cần xem xét kỹ hơn, một mô hình khác sẽ review thêm", "Bạn muốn có bộ skill đầy đủ để tích lũy kiến thức cho từng dự án"],
  [link("https://github.com/obra/superpowers", "Superpowers"), "Bộ skill cho cả quy trình phát triển, dùng được với nhiều agent, yêu cầu duyệt thiết kế và luôn viết test trước khi viết code", "Dùng subagent mới để review từng đầu việc hoặc cả nhánh", "Bạn muốn tuân thủ chặt quy trình test và muốn duyệt thiết kế trước"],
  [link("https://github.com/github/spec-kit", "GitHub Spec Kit"), "Bộ quy trình và mẫu tài liệu xoay quanh đặc tả, dùng được với nhiều agent", "Đối chiếu bản triển khai với đặc tả cho đến khi hai bên khớp nhau", "Bạn muốn triển khai theo đặc tả, hoặc nhóm cần quy trình chung có thể tùy chỉnh"],
  [link("https://github.com/Fission-AI/OpenSpec", "OpenSpec"), "Hỗ trợ 30+ công cụ. Đặc tả gọn, lưu ngay trong repo dưới dạng đề xuất, thiết kế và danh sách đầu việc cho từng thay đổi", "Bạn review kế hoạch trước khi bắt đầu viết code", "Bạn muốn lưu lại mục đích của từng thay đổi để sau này tra cứu"],
  [link("https://github.com/bmad-code-org/BMAD-METHOD", "BMad Method"), "Phương pháp agile với các agent chuyên trách, từ ý tưởng đến bàn giao, kèm module tùy chọn", "Quy trình có sẵn bước xác minh và có thể thêm module test", "Bạn cần hướng dẫn cả về sản phẩm, thiết kế và kiến trúc lẫn code"],
  [link("https://github.com/openai/codex-plugin-cc", "Codex plugin cho Claude Code"), "Plugin chính thức của OpenAI để gọi Codex từ Claude Code", "Codex review khi bạn gõ lệnh hoặc khi bạn bật bước review tùy chọn", "Bạn muốn tự gọi Codex. DevHarness xây trên plugin này"],
])}
<p class="note">So sánh dựa trên tài liệu của từng dự án mà chúng tôi đọc ngày 25 tháng 12 năm 2026. Các dự án thay đổi nhanh, nên hãy xem lại trang của từng dự án trước khi chọn.</p>
<h3>Có thể dùng chung không?</h3>
<p>Bạn có thể dùng DevHarness cùng công cụ viết đặc tả như OpenSpec vì DevHarness tuân theo quy định sẵn có của dự án. Bạn cũng có thể dùng từng skill riêng lẻ từ bộ khác. Tránh chạy hai quy trình hoàn chỉnh cùng lúc vì cả hai sẽ cùng quyết định khi nào lập kế hoạch, khi nào review.</p>
</section>

<section class="band tint" id="different"><h2>DevHarness có gì khác?</h2>
${cards("points", [
  [icon.print, `Có bằng chứng review`, `Công cụ khác cũng có thể nhờ mô hình thứ hai review. DevHarness còn gắn kết quả review với đúng yêu cầu và đúng nội dung code lúc review. Script sẽ phát hiện nếu bạn sửa file sau khi review. Nếu commit nguyên nội dung, kết quả review vẫn có hiệu lực.`],
  [icon.chat, `Dùng ngay`, `Không cần gõ lệnh hay từ khóa. Bạn chỉ cần viết yêu cầu. Quy tắc tự áp dụng mỗi khi bạn mở phiên Claude Code mới.`],
  [icon.light, `Ít thứ phải bảo trì`, `Chỉ có quy tắc dạng văn bản và hai công cụ dòng lệnh. Không có dịch vụ chạy nền, hook hay gói bên thứ ba. Claude chỉ mở hướng dẫn dài khi cần cho yêu cầu đang làm.`],
  [icon.gap, `Thiếu gì báo rõ`, `Nếu chưa chạy test hoặc review thất bại, dòng trạng thái sẽ ghi rõ để bạn khỏi phải tìm trong phần ghi chú.`],
  [icon.undo, `Yên tâm dùng thử`, `Trình cài đặt sao lưu từng file trước khi sửa, dừng nếu gặp tình huống ngoài dự kiến và có thể khôi phục chính xác trạng thái trước đó.`],
  [icon.flask, `DevHarness cũng có test`, `Hàng nghìn ca test chạy trên macOS và Linux để kiểm tra trình cài đặt và script xác minh bằng chứng review. Bộ test bao gồm cả trường hợp file hỏng, file đã sửa hoặc phản hồi thuộc lượt review khác.`],
])}
<h3>Giới hạn</h3>
<ul class="limits">
<li><strong>Quy tắc chỉ mang tính hướng dẫn.</strong> Claude thường làm theo, nhưng nếu nó bỏ qua quy tắc trong phiên làm việc thì DevHarness không chặn. Hãy giữ cấu hình quyền, sandbox và cơ chế bảo vệ nhánh.</li>
<li><strong>Phát hiện nhầm lẫn, không chống giả mạo.</strong> Bằng chứng cho thấy Codex đã trả lời đúng yêu cầu về đúng bản code này. Nó không chứng minh được Codex đã hiểu code.</li>
<li><strong>Mã băm không bao quát mọi file.</strong> Script bỏ qua file mà Git bỏ qua. Với nội dung trong submodule, repo lồng nhau và file có thể chứa thông tin bí mật, script chỉ liệt kê chứ không đọc.</li>
<li><strong>Review tốn thời gian và dùng hạn mức</strong> của cả hai gói. Nếu một gói hết hạn mức, DevHarness không tự chuyển sang công cụ khác.</li>
<li><strong>DevHarness dành cho Claude Code dùng cùng Codex.</strong> Chức năng hỗ trợ cho các AI Agent khác đang trong giai đoạn phát triển.</li>
</ul>
<p>${link(`${REPO}/blob/main/LIMITATIONS.md`, "Toàn bộ giới hạn đã biết (tiếng Anh)")}</p>
</section>

<section class="band" id="start"><h2>Bắt đầu</h2>
<ol class="route down">
<li><h3>Điều kiện cần</h3>
<ul>
<li>Claude Code, Node 18.18 trở lên và Git trên macOS hoặc Linux</li>
<li>Plugin Codex chính thức và tài khoản đã đăng nhập vào Codex. Chạy trong Claude Code:</li>
</ul>
${code("/plugin marketplace add openai/codex-plugin-cc\n/plugin install codex@openai-codex\n/reload-plugins\n/codex:setup")}</li>
<li><h3>Cài đặt</h3>
<p>Chạy lệnh trong Terminal, bên ngoài Claude. Sandbox chủ động chặn Claude tự sửa quy tắc của mình.</p>
${code(`git clone ${REPO}.git\ncd dev-harness\nsh scripts/install.sh install`)}
<p>Trình cài đặt thêm một file quy tắc vào <code>~/.claude/rules</code> và cài gói vào <code>~/.dev-harness</code>. Cấu hình, hook, plugin và CLAUDE.md của bạn vẫn giữ nguyên.</p></li>
<li><h3>Cho Codex chạy ngoài sandbox nếu đang bật sandbox</h3>
<p>Khi bạn bật sandbox của Claude Code, Codex không khởi động được. Vì vậy, yêu cầu cần review sẽ kết thúc với <code>REVIEW_PENDING</code>. Ở chế độ Critical, Claude dừng trước bước có rủi ro và báo <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>. Bạn có thể cho phép Codex chạy ngoài sandbox theo từng dự án bằng cách gộp cấu hình sau vào <code>.claude/settings.local.json</code>:</p>
${code('{\n  "sandbox": {\n    "excludedCommands": ["node *codex-companion.mjs* task *"]\n  }\n}')}
<p>Khi thêm ngoại lệ, lệnh nào khớp với cấu hình này sẽ chạy với đầy đủ quyền truy cập của bạn. Vui lòng ${link(`${REPO}/blob/main/docs/sandbox-compatibility.md`, "đọc kỹ về những gì bạn chấp nhận khi cấp quyền (tiếng Anh)")} trước khi thêm dòng này.</p>
<p><strong>Máy đã sẵn sàng chưa?</strong> Mở Terminal tại thư mục dự án và chạy <code>sh ~/.dev-harness/scripts/install.sh doctor</code>. Lệnh kiểm tra plugin Codex, trạng thái đăng nhập, ngoại lệ sandbox và những bộ quy tắc khác có thể xung đột. Nếu thiếu gì, lệnh chỉ cách xử lý từng mục và không tự thay đổi gì.</p></li>
<li><h3>Thử gửi yêu cầu</h3>
<p>Mở chat mới hoặc gõ <code>/compact</code> trong chat đang mở để nạp quy tắc, rồi viết yêu cầu:</p>
${table(["Bạn viết", "Claude sẽ làm gì"], [
  ["“Tiêu đề trong README có lỗi chính tả.”", "Sửa ngay rồi báo ngắn gọn"],
  ["“Cho admin lọc người dùng theo ngày đăng ký.”", "Nêu ngắn gọn cách làm, viết code kèm test, nhờ Codex review, sửa rồi báo kết quả"],
  ["“Cho admin lưu ghi chú riêng tư về người dùng.”", "Lập kế hoạch và nhờ Codex góp ý trước vì thay đổi này lưu thêm dữ liệu hạn chế truy cập"],
  ["“Giảm giá cho khách hàng thân thiết.”", "Gửi một tin nhắn nêu những điểm bạn còn phải quyết định về sản phẩm, kèm phương án đề xuất"],
  ["“Hàm này làm gì?”", "Trả lời thẳng, không chạy thêm quy trình"],
])}</li>
<li><h3>Bổ sung quy định riêng của dự án (tùy chọn)</h3>
<p>Chép những phần bạn cần từ ${link(`${REPO}/blob/main/templates/project-guardrails.md`, "mẫu dành cho dự án")} vào CLAUDE.md hoặc AGENTS.md của dự án. Ghi rõ cần chạy bước kiểm tra nào, dữ liệu nào nhạy cảm và lúc nào luôn phải xin phép bạn. Với vấn đề riêng của dự án, Claude ưu tiên các chỉ dẫn này.</p></li>
</ol>
<h3>Cập nhật ngay, không cần khởi động lại</h3>
<p>Gõ lệnh sau trong chat với Claude, kể cả dấu chấm than:</p>
${code("! sh ~/.dev-harness/scripts/install.sh update")}
<p>Lệnh tải bản phát hành mới nhất, kiểm tra từng file, sao lưu rồi cài đặt. Claude đọc kết quả, nạp quy tắc mới và làm tiếp trong cùng chat. Những phiên chat khác đang mở sẽ nhận ra phiên bản mới khi bắt đầu xử lý yêu cầu tiếp theo, hoặc ngay khi bạn gõ <code>/compact</code>.</p>
<p><strong>Chat này đang dùng phiên bản nào?</strong> Xem dòng cuối của một báo cáo, chẳng hạn <code>Standard: DONE (DevHarness %VERSION%)</code>, hoặc hỏi Claude.</p>
<h3>Lệnh thường dùng</h3>
${table(["Mục đích", "Lệnh"], [
  ["Kiểm tra bản cài đặt", "<code>sh ~/.dev-harness/scripts/install.sh verify</code>"],
  ["Xem còn thiếu gì để review", "<code>sh ~/.dev-harness/scripts/install.sh doctor</code>"],
  ["Cập nhật lên bản mới nhất", "<code>sh ~/.dev-harness/scripts/install.sh update</code>"],
  ["Tắt DevHarness nhưng giữ gói đã cài", "<code>sh ~/.dev-harness/scripts/install.sh disable</code>"],
  ["Liệt kê các bản sao lưu", "<code>sh ~/.dev-harness/scripts/install.sh backups</code>"],
  ["Gỡ cài đặt", "<code>sh ~/.dev-harness/scripts/install.sh remove</code>"],
])}
<p>${link(`${REPO}/blob/main/docs/troubleshooting.md`, "Xử lý sự cố (tiếng Anh)")} · ${link(`${REPO}/blob/main/docs/rollback.md`, "Khôi phục trạng thái trước đó (tiếng Anh)")}</p>
</section>

<section class="band tint" id="faq"><h2>Hỏi đáp</h2>
${faq([
  ["Tôi có thể làm gì với mã nguồn?", "DevHarness là mã nguồn mở theo giấy phép MIT. Bạn có thể dùng, sửa và chia sẻ mã nguồn, kể cả cho mục đích thương mại, miễn là giữ kèm thông báo bản quyền và nội dung giấy phép."],
  ["Dùng DevHarness cùng các skill đã cài trong Claude Code được không?", "Có. Bạn không cần gỡ hay sửa gì. Trình cài đặt không đụng đến skill của bạn. Claude vẫn dùng chúng cho từng bước riêng, như thiết kế giao diện hoặc viết tài liệu. Với cùng một yêu cầu, chỉ cần tránh kết hợp DevHarness với skill tự chạy trọn quy trình viết code, review hoặc phát hành. Nếu dùng chung, hai quy trình sẽ cùng điều phối công việc. Nếu rơi vào trường hợp đó, quy tắc yêu cầu Claude làm theo quyết định của DevHarness. Đây là hướng dẫn nên đôi lúc Claude vẫn có thể làm theo nhầm bộ quy tắc."],
  ["DevHarness khác Compound Engineering ở đâu và làm tốt hơn ở điểm nào?", `Hai công cụ có mục tiêu khác nhau. ${link("https://github.com/EveryInc/compound-engineering-plugin", "Compound Engineering")} là thư viện gồm 36 skill, từ lên ý tưởng đến tạo pull request. Plugin chạy trên 14 nền tảng agent và ghi lại kinh nghiệm cho yêu cầu sau. DevHarness có một bộ quy tắc ngắn, tập trung vào việc đưa ra kết quả đáng tin cậy. DevHarness có lợi thế ở bốn điểm:</p><ul><li><strong>Mô hình khác review:</strong> Codex review mọi yêu cầu từ chế độ Standard trở lên. Compound Engineering gọi mô hình khác khi bạn yêu cầu hoặc khi phát hiện rủi ro nghiêm trọng. Nếu mô hình đó không dùng được, Compound Engineering chuyển sang reviewer trên cùng nền tảng. Trong trường hợp này, DevHarness báo <code>REVIEW_PENDING</code>.</li><li><strong>Bằng chứng:</strong> Compound Engineering ghi lại commit đã qua review và thông tin reviewer. DevHarness còn dùng script đối chiếu kết quả review với code hiện tại, kể cả thay đổi chưa commit. Vì vậy, nếu sửa code sau đó thì kết quả review mất hiệu lực.</li><li><strong>Trạng thái cuối:</strong> một dòng cho biết đã xong chưa. Nếu chưa, dòng đó nêu phần còn thiếu và phương án cho bạn chọn.</li><li><strong>Làm quen:</strong> bạn không cần học lệnh.</li></ul><p>Compound Engineering mạnh hơn ở khâu lên ý tưởng sản phẩm, reviewer chuyên trách, tích lũy kiến thức và lựa chọn công cụ. So sánh này dựa trên tài liệu tính đến ngày 25 tháng 12 năm 2026. Chúng tôi chưa đo xem dùng công cụ nào thì ít lỗi hơn.`],
  ["Có cần cả gói Claude lẫn gói Codex không?", "Để chạy đủ quy trình, bạn cần dùng được cả hai. Không có Codex, Simple vẫn chạy bình thường. Claude làm xong yêu cầu Standard và các phần có thể hoàn tác của yêu cầu Complex, rồi báo <code>REVIEW_PENDING</code>. Với Critical, Claude chỉ tìm hiểu và chuẩn bị, sau đó báo <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>."],
  ["DevHarness có làm chậm việc nhỏ không?", "Hầu như không. Ở chế độ Simple, Claude sửa, kiểm tra đúng phần vừa sửa rồi báo kết quả. Nếu bạn chỉ hỏi thì Claude trả lời ngay."],
  ["Sao không để Claude tự review code?", "Claude vẫn tự kiểm tra phần mình làm. Nhưng khi reviewer có cùng giả định với người viết code, cả hai thường bỏ sót cùng một vấn đề. Mô hình khác chỉ cho bạn góc nhìn độc lập hơn, chứ không bảo đảm phát hiện hết lỗi."],
  ["Codex kiểm tra bản sửa mấy lần?", "Tối đa hai lượt, có thể thêm một lượt nếu chỉ còn vấn đề mức LIMITED. Script đếm số lượt sửa và chặn lượt vượt giới hạn. Claude sẽ báo phần còn vướng để bạn quyết định có cho kiểm tra thêm không. Lượt review thất bại vì lỗi kỹ thuật không tính vào số lượt sửa."],
  ["Commit xong thì kết quả review còn hiệu lực không?", "Có, nếu nội dung vẫn y nguyên. Gộp nhiều commit thành một cũng vậy. Script còn kiểm tra commit có đủ file đã qua review và không lẫn phần chưa review. Cơ chế này không áp dụng cho commit đầu tiên của repo hoặc khi Git thay đổi file lúc commit, chẳng hạn khi chuyển kiểu xuống dòng hoặc dùng LFS."],
  ["Nếu Claude và Codex bất đồng thì sao?", "Claude đối chiếu nhận xét với code. Nếu có lỗi thật, Claude sửa. Nếu nhận xét sai, Claude bác bỏ và đưa bằng chứng. Nếu vẫn chưa giải quyết được vấn đề nghiêm trọng, trạng thái phải là <code>BLOCKED</code> hoặc <code>NEEDS_DECISION</code>."],
  ["Vì sao DevHarness chỉ hướng dẫn mà không bắt buộc Claude làm theo?", "Vì các quyết định quan trọng nhất cần khả năng phán đoán: thay đổi rủi ro đến đâu, nhận xét có đúng không, test có chứng minh được gì không. Script có thể chặn lệnh nhưng không thể tự quyết những chuyện đó. Chặn cứng sẽ cản cả thao tác hợp lệ, rồi bạn còn phải thêm hook vào cấu hình. Quy tắc dạng văn bản dễ đọc, sửa và gỡ, nhưng đôi khi Claude có thể bỏ sót. Vì vậy DevHarness dùng script để xác minh kết quả review có bao quát đúng bản code hiện tại hay không. Dòng trạng thái ghi rõ phần còn thiếu. Để đặt giới hạn bắt buộc, hãy dùng đúng công cụ: cấu hình quyền, sandbox, cơ chế bảo vệ nhánh và các bước kiểm tra CI bắt buộc. Hãy dùng cả hai cách."],
  ["Claude có tự push hoặc deploy không?", "Quy tắc cấm push, merge, deploy và xóa dữ liệu trừ khi bạn yêu cầu đúng thao tác đó. Đây là chỉ dẫn cho Claude, nên bạn vẫn cần bảo vệ các nhánh và môi trường quan trọng."],
  ["DevHarness có gửi code của tôi đi đâu không?", "DevHarness không có máy chủ và không thu thập gì. Như thường lệ, Claude Code và Codex gửi nội dung đã đọc về nhà cung cấp của từng công cụ. Quy tắc yêu cầu Claude tuyệt đối không gửi thông tin bí mật cho Codex. Script xác minh bằng chứng không bao giờ mở các file như <code>.env</code>."],
  ["Có dùng được với trình soạn thảo và ngôn ngữ của tôi không?", "Có. DevHarness hoạt động trong mọi phiên Claude Code, dù bạn dùng terminal, trình soạn thảo hay ngôn ngữ lập trình nào."],
  ["Tôi có thể tắt DevHarness riêng cho một dự án không?", `Có. Thêm <code>{ "claudeMdExcludes": ["/Users/YOU/.claude/rules/dev-harness.md"] }</code> vào <code>.claude/settings.local.json</code> của dự án.`],
  ["Tôi có thể sửa quy tắc không?", "Có. Khi cập nhật, trình cài đặt báo cho bạn biết và sao lưu file bạn đã sửa trước khi thay thế. Hãy đặt quy tắc riêng của dự án trong CLAUDE.md của dự án. Trình cập nhật không bao giờ đụng đến file đó."],
  ["Vì sao vẫn báo REVIEW_PENDING dù mọi bước kiểm tra đều đạt?", "Vì kết quả review chưa đủ để báo xong. Có thể Codex không khởi động được, phản hồi không qua bước xác minh, code đã đổi sau review, hoặc lượt review cuối vẫn còn lỗi có ảnh hưởng hạn chế. Claude ghi rõ lý do, tên nhánh và các phương án cho bạn chọn trên cùng một dòng. Nếu Codex không khởi động được, <code>install.sh doctor</code> sẽ chỉ ra còn thiếu gì. Giới hạn là hai lượt sửa, thêm một lượt kiểm tra cuối nếu chỉ còn lỗi có ảnh hưởng hạn chế. Nếu không có giới hạn, hai mô hình AI có thể cứ sửa qua sửa lại và bạn phải chịu chi phí."],
  ["Vì sao báo BLOCKED dù code có vẻ đã xong?", "Thường là do một bước kiểm tra bắt buộc không chạy được. Test trình duyệt cần mở cổng cục bộ là trường hợp hay gặp. Claude nêu đúng lệnh cần chạy. Bạn tự chạy lệnh đó rồi Claude sẽ làm tiếp dựa trên kết quả."],
])}
</section>`,
};
