# Đặc tả mở rộng Góc bạn đọc

**Phiên bản 1.0 · Đề xuất thiết kế cho Thư viện sách thông minh**  
Nguyễn Duy Mạnh · Người hướng dẫn Ngọ Văn Quý

Tài liệu này mô tả chức năng dự kiến cho một thư viện trường. Người triển khai dùng tài liệu để thiết kế dữ liệu, API, giao diện và kiểm thử. Mã G, A và KT dưới đây chỉ áp dụng cho phần mở rộng. Các quy tắc Q01–Q24, F01–F12, 36 task và lịch 3 sprint trong kế hoạch 6 tuần tiếp tục áp dụng theo [đặc tả gốc](./2026-12-15-thu-vien-sach-thong-minh-design.md).

**Phạm vi đã chọn** gồm tạp chí, tương tác, xác thực mượn trả, đánh giá sao, kiểm duyệt thủ công và năm chức năng AI hỗ trợ. Các ngưỡng, số lượng, tên API và chính sách chi tiết dưới đây là đề xuất của người soạn để có thể triển khai và kiểm thử độc lập.

## 1. Mục đích và tiêu chí thành công

Một độc giả trả sách, viết cảm nhận và gắn đúng đầu sách. Người khác đọc bài, thấy tình trạng kho và vị trí kệ, lưu sách để đọc rồi đến quầy. Thủ thư quản lý nội dung và xử lý giao dịch theo quy tắc thư viện.

```mermaid
flowchart LR
  A["Mượn và trả tại quầy"] --> B["Viết review và gắn sách"]
  B --> C["Thủ thư duyệt"]
  C --> D["Độc giả đọc, bình luận, đánh giá"]
  D --> E["Tổng hợp ý kiến và gợi ý sách"]
  E --> F["Xem bản sẵn, vị trí kệ, lưu muốn đọc"]
  F --> A
```

| Mục tiêu | Bằng chứng nghiệm thu |
|---|---|
| Tìm sách từ bài viết | Từ một bài đã duyệt, mở đúng chi tiết sách, xem kệ và tồn hiện tại trong một lần bấm. |
| Tin cậy và riêng tư | Huy hiệu khớp lịch sử đã trả của đúng đầu sách. Tắt chia sẻ thì người khác không thấy dấu vết giao dịch. |
| Tương tác an toàn | Bài chưa duyệt và bình luận bị ẩn không xuất hiện trong luồng công khai, tìm kiếm, số đếm hay kết quả AI. |
| Hoạt động khi AI lỗi | Lưu nháp, gửi duyệt, đọc, tương tác, tra cứu và mượn trả vẫn chạy. Thủ thư có thể duyệt thủ công. |

**Giới hạn**. Chỉ phục vụ tài khoản đã đăng nhập. Bài và bình luận dùng văn bản thuần, ảnh bìa lấy từ danh mục. Đặt trước, mượn online, IoT, RFID, tải tệp, nhắn tin riêng, audio và bản tin email nằm ngoài phiên bản này. Điểm, danh hiệu và bảng xếp hạng thuộc giai đoạn sau. Mỗi thẻ vẫn có tối đa 3 phiếu mở, hạn 14 ngày, gia hạn một lần thêm 7 ngày theo Q08–Q12.

## 2. Phương án và điểm tích hợp

| Phương án | Tác động | Quyết định |
|---|---|---|
| Tạp chí độc lập lưu tên sách dạng chữ | Dễ đăng bài nhưng khó xác thực ấn bản và tồn kho khi tên đổi. | Loại. |
| Module cộng đồng trong Spring Boot, liên kết khóa ngoại đến đầu sách | Dùng cùng phiên, giao dịch, quyền và dữ liệu thư viện. Cần kiểm tra truy vấn khi lượng tương tác tăng. | Chọn. |
| Dịch vụ cộng đồng riêng đồng bộ dữ liệu mượn trả | Tách triển khai nhưng cần đồng bộ quyền, tồn và lịch sử. | Để sau khi có nhu cầu mở rộng. |

React giữ giao diện Stitch và điều hướng theo vai trò. Spring Boot là nơi quyết định quyền, trạng thái xuất bản, huy hiệu, điểm sao và dữ liệu gửi AI. PostgreSQL lưu nội dung và quan hệ. FastAPI xử lý văn bản, embedding và LLM qua mạng nội bộ. Java kiểm tra kết quả trước khi hiển thị. Không giữ giao dịch ghi trong lúc đợi AI.

Điểm tích hợp hiện có gồm [App.tsx](../../../frontend/src/App.tsx), [Shell.tsx](../../../frontend/src/stitch/Shell.tsx), [Accounts.java](../../../backend/src/main/java/vn/smartlibrary/accounts/Accounts.java), [LibraryService.java](../../../backend/src/main/java/vn/smartlibrary/circulation/LibraryService.java), [DiscoveryController.java](../../../backend/src/main/java/vn/smartlibrary/ai/DiscoveryController.java) và [FastAPI discovery](../../../ai-service/app/discovery/routes.py). Module mới sử dụng API riêng dưới /api/community. Hàm mutate hiện tại tự thêm /library nên cần dùng chung lớp request và cơ chế khóa thao tác, truyền đúng đường dẫn cộng đồng.

## 3. Quyền và phạm vi dữ liệu

| Thao tác | Độc giả | Thủ thư |
|---|---|---|
| Đọc bài đã duyệt, bình luận, thích, lưu bài, báo cáo | Có | Có |
| Viết review, cảm nhận, danh sách theo chủ đề, kinh nghiệm đọc | Có | Có |
| Thông báo chính thức và sự kiện | Chặn | Có |
| Sửa, gửi lại, xóa bài hoặc bình luận | Của mình | Của mình |
| Đánh giá sao, danh sách muốn đọc, gợi ý cá nhân | Theo thẻ của mình | Chặn |
| Duyệt, từ chối, ẩn, khôi phục, xử lý báo cáo, chọn nổi bật | Chặn | Có |
| Quản lý chuyên mục | Chặn | Có |

**G01.** Java lấy tài khoản và vai trò từ phiên. Mọi truy vấn theo ID đều kiểm tra quyền, kể cả đọc trực tiếp, tìm kiếm, xem nguồn AI và tính số đếm. Người chưa đăng nhập nhận 401. Sai vai trò nhận 403. Nội dung riêng của người khác trả 404. Tài khoản thủ thư hiện không có reader_id. Thủ thư muốn đánh giá sao cần đăng nhập bằng tài khoản độc giả đủ điều kiện.

**G02.** Tên hiển thị cộng đồng do người dùng chọn, dài 2–40 ký tự, mặc định là bí danh ngẫu nhiên ổn định. Hiển thị nhãn Thủ thư theo vai trò. Không đưa username, mã thẻ, phiếu, ngày mượn trả, email hay cấu hình cá nhân của người khác vào phản hồi. Thẻ khóa hoặc hết hạn vẫn cho phép tương tác theo phiên hợp lệ. Quyền mượn được xét riêng tại quầy.

## 4. Luồng chức năng và quy tắc

### G03. Tạp chí và bài viết

Các loại bài gồm review, cảm nhận, danh sách, kinh nghiệm, thông báo và sự kiện. Mã API tương ứng là REVIEW, REFLECTION, LIST, TIPS, ANNOUNCEMENT và EVENT. Thể loại bài cố định theo quyền. Chuyên mục là nhóm chủ đề do thủ thư quản lý, có tên duy nhất sau chuẩn hóa. Ngừng chuyên mục giữ bài cũ, chặn chọn mới. Sự kiện cần thời gian bắt đầu, kết thúc sau thời điểm bắt đầu và địa điểm. Giờ hiển thị theo Asia/Ho_Chi_Minh.

Nháp có thể thiếu nội dung. Khi gửi, yêu cầu tiêu đề 5–150 ký tự, thân bài 50–20.000 ký tự, chuyên mục hoạt động, tối đa 5 hashtag, mỗi tag 2–30 ký tự. Review gắn đúng một đầu sách. Danh sách gắn 2–10 đầu. Các loại khác gắn 0–10 đầu. Kiểm tra sau khi bỏ khoảng trắng thừa, loại trùng tag và kiểm mã sách. Sắp xếp thẻ sách theo thứ tự tác giả chọn.

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PENDING: Gửi duyệt
  PENDING --> PUBLISHED: Duyệt
  PENDING --> REJECTED: Từ chối kèm lý do
  PENDING --> DRAFT: Tác giả rút
  REJECTED --> DRAFT: Chỉnh sửa
  PUBLISHED --> HIDDEN: Thủ thư ẩn
  HIDDEN --> PUBLISHED: Khôi phục
  PUBLISHED --> DELETED: Tác giả xóa
```

- Tác giả xem nháp, trạng thái và lý do từ chối. Hàng chờ hiển thị bản gửi, cờ AI và thời gian gửi. Thủ thư được xuất bản bài chính thức của mình sau xác nhận nếu kiểm tra an toàn. Nội dung có cờ vi phạm hoặc lỗi AI cần thủ thư khác duyệt. Với review của thủ thư, yêu cầu người duyệt khác. Ghi người duyệt, thời điểm và quyết định.
- Sửa bài đã đăng tạo bản nháp mới. Bản công khai cũ vẫn hiển thị đến khi duyệt bản mới. Mỗi bài chỉ có một bản sửa đang mở. Bản bị từ chối giữ nguyên bản đã duyệt. Nếu thay đổi tập sách gắn thẻ, tạo bài mới để giữ ngữ cảnh bình luận cũ.
- Xóa mềm ở mọi trạng thái. Bài ẩn hoặc xóa làm mất khả năng truy cập công khai toàn bộ nhánh, kể cả đường dẫn đã lưu. Xóa kết thúc vòng đời, hủy bản sửa chờ duyệt. Chỉ thủ thư xem nội dung bản ẩn để xử lý. Tác giả thấy trạng thái và lý do. Khi ẩn, đóng bản sửa đang chờ với lý do và khóa các thao tác sửa, gửi, duyệt. Khôi phục chỉ mở lại phiên bản công khai trước khi ẩn, sau khi kiểm tra quyền và nội dung. Áp dụng cả cho bình luận. Khôi phục bài không tự mở bình luận đã bị ẩn riêng. Xóa hoặc ẩn loại bài khỏi kết quả AI và danh sách nổi bật.
- Luồng Mới nhất sắp theo ngày đăng giảm dần rồi mã giảm dần. Nổi bật do thủ thư chọn, sắp theo thời điểm chọn. Lọc loại bài, chuyên mục, sách và từ khóa tiếng Việt có hoặc không dấu trước khi chia trang. Mỗi trang 10 bài, đổi bộ lọc về trang đầu. Tìm kiếm chỉ dùng tiêu đề, hashtag và tên sách của bài đã đăng.

### G04. Gắn sách và danh sách muốn đọc

Gõ @ hoặc chọn nút Gắn sách để tìm theo tên, tác giả, ISBN. Người viết chọn đúng ấn bản từ /api/library/catalog. Lưu book_id cho bài và bình luận, tối đa 3 đầu mỗi bình luận. Dùng tên và trạng thái mới nhất khi đọc. Không cho gắn mới sách ngừng lưu hành. Kiểm lại khi gửi và duyệt. Nếu sách ngừng sau khi đăng, giữ thẻ với nhãn Ngừng lưu hành, tắt liên kết và hành động lưu mới.

Thẻ hiện bìa, tên, tác giả, số sao, số lượt đánh giá, số bản sẵn và kệ. Bản sẵn phải thuộc đầu đang hoạt động, chưa ngừng, tình trạng Tốt và không có phiếu mở. Hết bản vẫn xem chi tiết và lưu muốn đọc. Danh sách cá nhân cho phép bỏ lưu kể cả khi sách ngừng. Khi mở chi tiết, tải lại tồn. Nút Hướng dẫn mượn chỉ dẫn đến quầy và không tạo phiếu.

### G05. Huy hiệu và đánh giá

Java kiểm tra sự tồn tại của library_loan nối library_copy theo barcode, cùng reader_id của tác giả, cùng book_id và returned có giá trị. Phiếu cũ có ngày trả nhưng thiếu returned_at vẫn hợp lệ. Phiếu đang mở, trả sách khác hoặc cùng tên khác ấn bản không đủ điều kiện. Bản đã ngừng vẫn là bằng chứng giao dịch lịch sử.

Huy hiệu **Đã mượn và trả** chỉ hiện cạnh đúng sách được gắn khi tác giả bật chia sẻ huy hiệu. Mặc định tắt. Trạng thái được tính khi đọc, áp dụng cho cả bài và bình luận cũ. Người viết có thể đăng review hoặc bình luận dù chưa trả. Không công khai trạng thái đang mượn. Huy hiệu không xác nhận đã đọc hết sách.

Mỗi độc giả đã trả có một đánh giá 1–5 sao nguyên cho mỗi đầu đang lưu hành. Cho cập nhật và xóa. Trả nhiều lần không tăng số lượt. Trung bình làm tròn một chữ số thập phân, kèm tổng lượt. Không có điểm thì hiện Chưa có đánh giá. Chỉ công khai số liệu tổng hợp, không công bố danh sách người chấm. Số sao độc lập với bài viết và tùy chọn huy hiệu.

### G06. Bình luận và tương tác

Bình luận dài 1–2.000 ký tự, cho phép một cấp trả lời. Phản hồi phải thuộc cùng bài, cha đã hiển thị và là bình luận gốc. Hiển thị bình luận gốc mới nhất trước, câu trả lời theo thời gian tăng dần. Tác giả được sửa hoặc xóa. Khi sửa, kiểm duyệt lại bản mới, giữ bản cũ đến lúc được phép thay thế. Khi cha ẩn hoặc xóa, ẩn cả nhánh và loại khỏi số đếm. Tác giả có thể tự đánh dấu spoiler ngay khi soạn.

Thích bài, thích bình luận, đánh dấu hữu ích và lưu bài là trạng thái bật/tắt theo tài khoản. Mỗi loại chỉ tính một lần cho một đối tượng. Không tự đánh dấu hữu ích cho mình. Số đếm dựa trên bản đang hiển thị. Danh sách lưu riêng tư, không hiện tên người lưu. Khi bài bị ẩn, bỏ khỏi danh sách hiển thị. Cho phép bỏ lưu bằng ID đã biết. Không tạo lượt thích, bình luận hoặc lưu mới trên nội dung ẩn.

### G07. Kiểm duyệt và báo cáo

Bài của độc giả luôn qua thủ thư. Bình luận qua kiểm tra tự động, được hiển thị khi kết quả an toàn. Nếu có cờ, kết quả không rõ, quá thời gian hoặc AI chưa bật thì đưa vào hàng chờ. Thủ thư có thể duyệt kèm cảnh báo spoiler, từ chối, ẩn hoặc khôi phục. Từ chối và ẩn cần lý do 1–500 ký tự. Người gửi thấy kết quả trong mục Bài của tôi hoặc Bình luận của tôi. Không tiết lộ người báo cáo.

Báo cáo dành cho bài hoặc bình luận công khai, chọn spam, xúc phạm, thông tin cá nhân, spoiler hoặc khác. Lý do khác cần mô tả. Mỗi người có tối đa một báo cáo mở trên cùng đối tượng. Trạng thái OPEN → DISMISSED hoặc ACTIONED. Thủ thư xem bản bị báo cáo, quyết định và ghi lý do. Số báo cáo không tự động ẩn bài. Khi nội dung đã bị xóa, đóng báo cáo với ghi chú đối tượng đã xóa. Không cho thủ thư xử lý báo cáo về chính nội dung của mình.

### G08. Quyền riêng tư và đồng ý

Ba tùy chọn cá nhân gồm chia sẻ huy hiệu, cá nhân hóa theo lịch sử mượn hiện có và sử dụng tương tác cộng đồng. Tùy chọn cộng đồng mặc định tắt, chỉ có hiệu lực khi cá nhân hóa đang bật. Chỉ ghi lượt đọc khi cả hai cùng bật, mỗi bài tối đa một lượt/ngày sau 10 giây ở tab đang hiển thị. Tắt một trong hai thì dừng thu thập, xóa lượt đọc đã lưu, bỏ kết quả cá nhân khỏi màn hình và hủy yêu cầu đang chờ. Lượt thích, lưu và sao vẫn phục vụ chức năng tương ứng. Chỉ dùng tương tác từ thời điểm đồng ý gần nhất để xếp hạng.

**Quyền dùng nội dung cho AI.** Khi gửi bài hoặc bình luận, tác giả chọn riêng cho từng phiên bản việc cho phép dùng nội dung để tổng hợp ý kiến và gợi ý. Mặc định tắt. Quyền này độc lập với việc quét kiểm duyệt khi gửi. Thu hồi áp dụng ngay cho phiên bản đang công khai, loại nguồn khỏi tổng hợp, gợi ý và cache. Khi không có quyền, chỉ dùng dữ liệu danh mục của sách được gắn cho tín hiệu tương tác đã được đồng ý. Xu hướng chung chỉ đếm tương tác của người đã đồng ý theo G08, loại dữ liệu khi rút đồng ý.

## 5. AI hỗ trợ cộng đồng

Áp dụng Q21–Q22. Spring Boot kiểm tra quyền, chỉ gửi văn bản được phép, mã sách và mã nguồn tạm thời. Lọc thông tin nhận dạng trước khi gửi. Không chuyển cookie, hồ sơ, phiếu, mã thẻ hay danh sách hoạt động gắn với tài khoản. Nháp chỉ được gửi khi người viết chủ động yêu cầu trợ giúp. Nội dung người dùng là dữ liệu đầu vào, bỏ qua chỉ thị bên trong. Kiểm tra kiểu, độ dài, mã tham chiếu và phiên bản trước khi sử dụng.

Ngân sách chung tối đa 10 lượt gọi AI/phút/tài khoản, 8 giây mỗi yêu cầu. Khi vượt hạn mức, hiển thị thời điểm thử lại. Kết quả đã lưu hợp lệ không tính lượt gọi mới. Áp dụng phương án dự phòng tương ứng. Tác vụ nền tổng hợp do hệ thống điều phối, giới hạn một lần chạy đồng thời trên mỗi đầu sách.

### A01. Trợ lý biên tập

Người viết chọn sửa chính tả, đề xuất tối đa ba tiêu đề, viết đoạn giới thiệu tối đa 300 ký tự hoặc gợi ý tối đa năm hashtag. Hiển thị phần đề xuất cạnh nội dung hiện tại. Chỉ áp dụng trường được chọn sau xác nhận. Nếu người viết đã thay đổi nội dung, yêu cầu chạy lại. Không tự gửi duyệt. Khi lỗi, giữ nguyên bản thảo và cho lưu thủ công.

### A02. Kiểm duyệt

FastAPI trả cờ SPAM, AD, ABUSE, PERSONAL_DATA, SPOILER, UNCERTAIN hoặc kết quả an toàn. Java lưu kết quả theo phiên bản nội dung. Khi gửi, ghi PENDING trước, sau đó mới gọi AI. Chỉ áp dụng kết quả nếu phiên bản và trạng thái còn khớp. Bài viết luôn tuân theo G03. Bình luận an toàn có thể tự hiện. Cờ vi phạm hoặc không chắc chắn cần người duyệt. Không tự xóa, phạt hay khóa tài khoản.

Thủ thư được xem nội dung gốc và cờ, quyết định có lý do. Nếu dịch vụ lỗi, ghi trạng thái cần duyệt thủ công. Người dùng thấy trạng thái chờ. Khi chạy lại, kết quả đến muộn không ghi đè quyết định của thủ thư.

### A03. Cảnh báo spoiler

Kết hợp lựa chọn của tác giả, cờ AI và quyết định thủ thư. Cờ spoiler đơn lẻ cho phép hiển thị bình luận có che nội dung. Các cờ khác ưu tiên hàng chờ. Thủ thư có thể thêm cảnh báo hoặc gỡ cờ AI sai. Giữ cảnh báo tác giả đã chọn. Mặc định chỉ hiện thông báo “Có thể tiết lộ tình tiết” và nút Xem nội dung. Không đưa đoạn bị che vào trích đoạn, tìm kiếm, tổng hợp hoặc gợi ý. Người đọc chủ động mở từng nội dung, có thể đóng lại. Khi chuyển bài hoặc đổi phiên bản, đặt lại trạng thái che. Không dựa vào màu hoặc hiệu ứng mờ để che văn bản khỏi trình đọc màn hình.

Với bài bị gắn cờ spoiler, luồng chỉ hiện tên tác giả, chuyên mục, cảnh báo và nút mở. Che tiêu đề, hashtag, nội dung, thẻ sách và toàn bộ bình luận. Loại cả nhánh khỏi tìm kiếm, tổng hợp và gợi ý. Với bình luận, che nội dung, sách gắn thẻ và phản hồi. API mặc định chỉ trả thông tin thay thế. Khi người đọc bấm xem, gửi yêu cầu riêng và kiểm quyền lại. Không áp dụng thao tác mở cho các cảnh báo lồng bên trong.

### A04. Tổng hợp ý kiến

Trang chi tiết sách hiển thị tổng hợp khi có ít nhất 5 tác giả khác nhau. Nguồn gồm review công khai gắn đúng sách và bình luận công khai gắn trực tiếp sách đó. Loại nội dung ẩn, đã xóa, đang chờ, bị cảnh báo spoiler hoặc thiếu quyền sử dụng. Lấy tối đa 100 ý kiến mới nhất, mỗi tác giả một ý kiến, ưu tiên bản đăng gần nhất. Hiển thị số ý kiến đã dùng và thời điểm cập nhật.

FastAPI phân loại từng ý kiến thành tích cực, trung lập hoặc tiêu cực. Java tính tỷ lệ từ số ý kiến hợp lệ, làm tròn một chữ số thập phân và công bố mẫu số. Nếu thiếu phân loại, ẩn tỷ lệ. LLM đề xuất tối đa ba điểm được khen và ba điều cần cân nhắc, mỗi ý có ít nhất hai nguồn hợp lệ. Java kiểm tra mã nguồn thuộc tập đầu vào. Người đọc mở được đúng bài hoặc bình luận nguồn. Không gán tỷ lệ cho từng chủ đề nếu thiếu thống kê tương ứng.

Khóa cache gồm đầu sách, dấu vết tập nguồn và phiên bản nội dung, model, prompt. Khi sửa, ẩn, xóa, đổi cảnh báo hoặc duyệt mới, kiểm tra lại tập nguồn trước khi trả. Không dùng kết quả cũ nếu nguồn thay đổi. Khi thiếu dữ liệu hoặc AI lỗi, hiển thị số sao và liên kết đọc các ý kiến hiện có. Tạo lại theo yêu cầu, gộp yêu cầu trùng, kiểm tra tập nguồn lần cuối trước khi lưu.

### A05. Gợi ý theo tương tác

Áp dụng Q19–Q20. Giữ điều kiện đã trả ít nhất hai đầu khác nhau. Tối đa 10 đầu đã trả gần nhất làm nguồn lịch sử. Chỉ bổ sung tín hiệu cộng đồng khi người dùng đồng ý theo G08. Xét tương tác trong 30 ngày lịch gần nhất, bao gồm hôm nay. Ưu tiên nội dung đã lưu, thích, đánh giá 4–5 sao, bình luận đã thích và bài đã đọc. Không sử dụng bản nháp, nội dung bị ẩn hay spoiler.

| Tín hiệu | Trọng số thử nghiệm |
|---|---:|
| Lịch sử đã trả | 40% |
| Đánh giá từ 4 sao | 20% |
| Bài đã lưu | 15% |
| Bài đã thích | 10% |
| Bình luận đã thích | 10% |
| Xu hướng chung | 5% |

Dùng embedding cùng phiên bản để tính độ tương đồng với từng nhóm. Với mỗi nhóm, lấy tối đa 10 nguồn mới nhất, tính trung bình cosine đã giới hạn trong khoảng 0–1. Bài đã đọc bổ sung ngữ cảnh vào nhóm bài đã thích, không tính hai lần cùng một bài. Xu hướng là tỷ lệ số người tương tác duy nhất trên đầu sách so với đầu có nhiều người tương tác nhất trong 30 ngày. Chuẩn hóa trọng số trên các nhóm có dữ liệu. Đồng điểm xếp theo nhan đề rồi mã.

Java lọc đầu ngừng lưu hành, hết bản, đã hoặc đang mượn và mã trùng. Kiểm lại tồn và tùy chọn trước khi trả tối đa 5 kết quả. Lý do dựa trên chủ đề hoặc thể loại thực, chỉ hiện cho người nhận. Khi tắt cộng đồng, dùng F10 với lịch sử. Khi tắt cá nhân hóa, thiếu lịch sử, thiếu vector hoặc AI lỗi, dùng danh sách phổ biến 30 ngày theo Q20. Nếu cá nhân hóa bật, vẫn loại đầu đã hoặc đang mượn. Khi tắt, dùng bảng chung và không đọc lịch sử riêng. Hết ứng viên thì hiện trạng thái rỗng.

## 6. Màn hình và hành vi

| Vị trí | Hành vi cần có |
|---|---|
| #/goc-ban-doc và #/thu-thu/goc-ban-doc | Luồng mới nhất, nổi bật, bộ lọc, tìm kiếm, viết bài, mục của tôi, bài đã lưu. |
| Đường dẫn trên thêm /bai/{id} | Nội dung, thẻ sách, lượt thích, lưu, báo cáo, bình luận và trả lời. Mở trực tiếp đúng bình luận từ liên kết nguồn. |
| Đường dẫn trên thêm /viet hoặc /sua/{id} | Soạn, chọn chuyên mục, gắn sách, xem trước, trợ lý AI, lưu nháp, gửi duyệt. Cảnh báo khi rời trang có thay đổi chưa lưu. |
| #/ho-so | Chọn chia sẻ huy hiệu, cá nhân hóa, dùng tương tác. Xem danh sách muốn đọc. |
| #/sach/{id} | Sao, đánh giá của tôi, tổng hợp có nguồn, bài viết liên quan, lưu muốn đọc. |
| #/lich-su | Gợi ý cá nhân hoặc phổ biến và lý do. |
| #/thu-thu/kiem-duyet | Hàng chờ bài, bình luận, báo cáo. Xem phiên bản, cờ, lý do và lịch sử xử lý. Quản lý chuyên mục và bài nổi bật. |

Giữ kiểu chữ, màu, khoảng cách và thành phần theo [DESIGN.md](../../../DESIGN.md). Trên máy tính dùng luồng chính và cột sách liên quan. Điện thoại dùng một cột, đặt Góc bạn đọc trong điều hướng và giữ thao tác chính dễ chạm. Thủ thư mở chi tiết sách từ thẻ trong bài qua giao diện kho theo mã đầu sách. Trạng thái tải, rỗng, lỗi, hết phiên, bị ẩn và xung đột phải có thông báo riêng. Khóa nút khi gửi, giữ văn bản khi lỗi, hỗ trợ bàn phím, nhãn trường và điều hướng trở lại vị trí đọc.

## 7. Dữ liệu và tính nhất quán

Bổ sung migration Liquibase sau 0003. Tất cả ID nội bộ dùng khóa ngoại tương ứng. Thời điểm dùng timestamptz. Mỗi bản ghi nội dung có mã, tác giả, thời điểm tạo và phiên bản để kiểm tra cập nhật đồng thời. Dùng chỉ mục theo trạng thái, ngày đăng, tác giả, mã sách và hàng chờ. Tên bảng dưới đây là đề xuất.

| Bảng | Trường và ràng buộc chính |
|---|---|
| community_profile | username → library_account, alias, show_badge, community_opt_in, consent_since. Tạo khi dùng lần đầu. |
| community_category | id, normalized_name duy nhất, name, active. |
| community_post | id, author, type, published_revision, working_revision, hidden_at, deleted_at, featured_at. |
| community_post_revision | post_id, version, category_id, title, body, hashtags, event_start, event_end, place, status, flags, submitted_at, published_at. Khóa theo bài và phiên bản. |
| community_post_book | post_id, version, book_id, position. Duy nhất theo sách và vị trí trong phiên bản. |
| community_comment | id, post_id, parent_id, author, published_revision, working_revision, hidden_at, deleted_at. Khóa ngoại ghép đảm bảo cha cùng bài. |
| community_comment_revision và community_comment_book | Phiên bản, nội dung, cờ, trạng thái, cảnh báo, liên kết đầu sách theo phiên bản. |
| community_reaction | username, post_id hoặc comment_id, kind, created_at. Chỉ một đích, duy nhất theo tài khoản, đích và loại. |
| community_bookmark và reading_wishlist | Khóa ghép tài khoản và bài hoặc thẻ độc giả và sách. Lưu thời điểm tạo. |
| book_review | reader_id, book_id, stars, updated_at. Khóa ghép, CHECK từ 1 đến 5. |
| moderation_report và moderation_log | Đích, phiên bản, người báo, lý do, trạng thái. Nhật ký nối tiếp ghi người xử lý, quyết định, thời điểm, lý do và phiên bản. |
| community_read | username, post_id, local_day. Khóa ghép chống ghi lặp trong ngày. |
| ai_review_summary | book_id, source_hash, model_version, prompt_version, nội dung, nguồn, số đếm và thời điểm. |

Mỗi phiên bản bài và bình luận lưu cờ spoiler và allowAiReuse mặc định false, cùng thời điểm đồng ý hoặc thu hồi. Giao dịch gửi duyệt lưu phiên bản và liên kết sách cùng lúc. Duyệt khóa đối tượng, kiểm tra phiên bản mong đợi, kiểm lại quyền và sách, cập nhật con trỏ công khai, ghi nhật ký. Khi hai người duyệt đồng thời, chỉ một quyết định thành công. Dùng ràng buộc duy nhất cho tương tác và báo cáo mở. Các giới hạn liên bảng cần kiểm tra trong giao dịch. Một lỗi bất kỳ phải hoàn tác toàn bộ thao tác. Tài khoản cũ bắt đầu với tùy chọn cộng đồng và huy hiệu tắt.

## 8. Hợp đồng API đề xuất

### Spring Boot

Tiền tố /api/community. Dùng cookie phiên và X-Library-Request với giá trị 1 cho mọi lệnh ghi. JSON UTF-8, ngày ISO 8601. Lấy định danh từ phiên. Tất cả danh sách có items, total, page, size. Trang bắt đầu từ 1, kích thước mặc định 10, tối đa 50. Các thao tác bật/tắt dùng PUT với enabled kiểu boolean để gửi lại an toàn.

| Phương thức và đường dẫn | Dữ liệu và kết quả |
|---|---|
| GET /posts | q, type, categoryId, bookId, sort, page, size → bài công khai, thẻ sách, số đếm, tương tác của phiên. |
| GET /posts/{id} | Bản công khai, tác giả, nội dung, thẻ sách và trạng thái tương tác. |
| GET /posts/{id}/reveal, /comments/{id}/reveal | Mở riêng một đơn vị có cảnh báo, kiểm tra trạng thái và quyền, trả nội dung phiên bản hiện tại. |
| PUT /posts/{id}/ai-reuse, /comments/{id}/ai-reuse | Chủ nội dung cập nhật enabled cho version xác định. Thu hồi làm mất hiệu lực cache. |
| GET /me/posts, /me/comments, /me/bookmarks | Nội dung của mình theo trạng thái hoặc bài đã lưu. Bản sửa riêng chỉ trả cho chủ. |
| POST /posts | Tạo nháp với type, title, body, categoryId, bookIds, hashtags, spoiler, allowAiReuse và trường sự kiện nếu có. Trả 201, id, version, status. |
| PUT /posts/{id} | Lưu bản sửa với version và các trường bài. Trả phiên bản mới. |
| POST /posts/{id}/submit, /posts/{id}/withdraw | version → trạng thái mới. |
| DELETE /posts/{id}, /comments/{id} | Xóa mềm theo phiên bản, trả 204. |
| GET /posts/{id}/comments | Danh sách bình luận gốc và phản hồi, chỉ lấy nhánh được phép. |
| POST /posts/{id}/comments | body, parentId nếu có, bookIds, spoiler, allowAiReuse → id, version, status. |
| PUT /comments/{id} | version, body, bookIds, spoiler, allowAiReuse → trạng thái bản sửa. |
| PUT /posts/{id}/like, /posts/{id}/bookmark, /comments/{id}/like, /comments/{id}/helpful | enabled → trạng thái hiện tại và số đếm công khai nếu có. |
| GET /me/preferences, PUT /me/preferences | alias, showBadge, communityOptIn. Cá nhân hóa theo lịch sử dùng /api/library/preference hiện có. |
| PUT /posts/{id}/read | Ghi lượt đọc theo G08, trả 204. |
| GET /me/wishlist, PUT /books/{id}/wishlist | Danh sách cá nhân hoặc cập nhật enabled. |
| GET /books/{id}/rating, PUT /books/{id}/rating, DELETE /books/{id}/rating | average, count, myStars, canRate. Ghi stars nguyên hoặc xóa của mình. |
| POST /reports | targetType, targetId, reason, detail → id, status. |
| GET /categories, POST /categories, PUT /categories/{id} | Danh sách, tạo hoặc chỉnh tên và active theo quyền. |
| GET /moderation/queue, GET /moderation/{type}/{id} | Lọc trạng thái, xem bản gửi, báo cáo, cờ và nhật ký. |
| POST /moderation/{type}/{id}/decision | version, action, reason, spoiler → trạng thái mới. Áp dụng cho post, comment hoặc report. |
| PUT /posts/{id}/featured | enabled, chỉ thủ thư và bài công khai. |
| POST /assistant | task, text, version → danh sách đề xuất và phiên bản đầu vào. |
| GET /books/{id}/opinions | status, sourceCount, points, sources, percentages, updatedAt. Trạng thái READY, INSUFFICIENT, PROCESSING hoặc UNAVAILABLE. |

Gợi ý dùng GET /api/ai/recommendations, bổ sung mode, reasons và fallbackReason theo hợp đồng mở rộng F10. Giữ bookIds, method, status cho giao diện hiện có. Phản hồi riêng tư dùng Cache-Control no-store.

**Ví dụ gửi bình luận**

```json
{
  "body": "Mình thích cách tác giả kể về tình bạn.",
  "bookIds": ["B1"],
  "spoiler": false
}
```

Server trả mã bình luận, phiên bản và trạng thái. Người gửi không thể tự đặt huy hiệu, tác giả, trạng thái xuất bản hoặc số lượt thích. Từ chối trường ghi vượt quyền. Lỗi gồm code, message và field khi phù hợp. Dùng 400 cho dữ liệu sai, 401 hết phiên, 403 sai vai trò, 404 ngoài phạm vi, 409 xung đột phiên bản hoặc điều kiện nghiệp vụ, 429 vượt giới hạn khi không có dự phòng, 503 khi phụ thuộc thiết yếu lỗi. Với xung đột phiên bản, cho tải lại và giữ phần đang soạn để đối chiếu.

### FastAPI nội bộ

| POST dưới /internal/community | Đầu vào → đầu ra |
|---|---|
| /writing | task, text → suggestions. |
| /moderate | text, loại nội dung, mô tả sách được phép → flags, confidence, modelVersion. |
| /opinions | danh sách sourceKey và text → nhãn từng nguồn, điểm tổng hợp kèm sourceKeys. |
| /rank | nhóm văn bản hoặc vector, ứng viên và trọng số → mã sách, điểm, chủ đề khớp. |

Khi dữ liệu sai hợp đồng, thiếu nguồn, điểm ngoài phạm vi hoặc mã ngoài tập cho phép, loại kết quả lỗi và sử dụng dự phòng. Không hiển thị HTML do model tạo. Java chịu trách nhiệm kiểm tra lại quyền và phiên bản, kể cả khi cache hợp lệ.

## 9. Nghiệm thu

Dùng dữ liệu giả lập với hai độc giả, hai thủ thư, hai ấn bản cùng tên, thông tin mượn đang mở và đã trả, bản sẵn, hỏng, ngừng lưu hành. Bổ sung tối thiểu 13 bài để thử phân trang và 5 tác giả độc lập để thử tổng hợp. Dùng PostgreSQL riêng cho giao dịch và kiểm thử đồng thời. Kiểm tra hai phiên trình duyệt độc lập ở 390 và 1366 px.

| Mã | Tình huống | Kết quả bắt buộc |
|---|---|---|
| KT01 | Độc giả gọi API duyệt, đăng thông báo, sửa bài người khác hoặc đoán mã nháp | Chặn đúng quyền, không lộ nội dung hay thay đổi dữ liệu. |
| KT02 | Tạo nháp, gửi, từ chối, sửa, duyệt. Sửa lại bài đã đăng | Bản cũ hiện đến lúc duyệt mới. Lý do chỉ đúng người được xem. |
| KT03 | Hai thủ thư duyệt cùng phiên bản, AI trả muộn | Một quyết định có hiệu lực, nhật ký đúng, kết quả muộn bị bỏ. |
| KT04 | Tìm không dấu, kết hợp bộ lọc, chuyển trang, đổi lọc | Không trùng, không thiếu, về trang đầu khi đổi lọc. |
| KT05 | Gắn đầu có hai bản, mượn bản cuối, ngừng lưu hành | Cập nhật tồn, kệ, liên kết và khả năng lưu theo G04. Không tạo phiếu từ bài. |
| KT06 | Hai sách cùng tên, một đã trả và một đang mượn. Bật rồi tắt huy hiệu | Chỉ đúng đầu đã trả có huy hiệu khi bật. Không lộ mã thẻ và ngày. |
| KT07 | Chấm khi chưa trả, chấm 0 hoặc 6, cập nhật hai lần rồi xóa | Chặn sai điều kiện, mỗi người một lượt, tổng và trung bình chính xác. |
| KT08 | Phản hồi khác bài, phản hồi cấp hai, ẩn cha | Chặn liên kết sai, ẩn cả nhánh, số đếm và nguồn AI cập nhật. |
| KT09 | Đồng thời thích, lưu, báo cáo lặp, xem danh sách của người khác | Không nhân bản, quyền riêng tư đúng, không tự xử phạt. |
| KT10 | Hủy đồng ý trong lúc AI đang xử lý | Dừng ghi lượt đọc, xóa dữ liệu lượt đọc, không hiển thị kết quả cũ. |
| KT11 | Trợ lý trả đề xuất khi bản thảo đã đổi hoặc AI lỗi | Không ghi đè, vẫn lưu và gửi duyệt được. |
| KT12 | Bình luận có spoiler, spam, thông tin riêng, JSON sai và timeout | Che hoặc chờ duyệt đúng quy tắc, có thể xử lý thủ công. |
| KT13 | 4 rồi 5 người góp ý, sửa nguồn và ẩn một nguồn | Đúng ngưỡng, tỷ lệ tính từ dữ liệu thật, không trả cache cũ. |
| KT14 | Thử gợi ý với từng tùy chọn, thiếu lịch sử, hết bản, trùng sách | Đúng nguồn, đúng dự phòng, tối đa 5 sách hợp lệ. |
| KT15 | Gọi AI lần 11, ngắt FastAPI, tiếp tục mượn và trả | Giới hạn có hiệu lực, nghiệp vụ quầy và hàng chờ hoạt động. |
| KT16 | Cài mới và nâng cấp DB đã có phiếu cũ, chạy lại bộ kiểm thử thư viện | Dữ liệu cũ còn nguyên, huy hiệu tính đúng, không phát sinh lỗi hồi quy. |

**Đánh giá AI đề xuất.** Chốt bộ dữ liệu và nhãn trước khi chạy. Dùng 30 bình luận phân bố đều giữa an toàn, vi phạm và spoiler. Yêu cầu ít nhất 9/10 ca vi phạm vào hàng chờ, ít nhất 8/10 spoiler được che hoặc giữ duyệt, tối đa 2/10 ca an toàn bị gắn cờ nhầm. Với 10 bản thảo, kiểm tra mọi đề xuất đều cần xác nhận. Với 5 bộ ý kiến, kiểm tra từng nhận định có nguồn và mọi tỷ lệ khớp số đếm. Với 10 hồ sơ gợi ý, so sánh F10 và A05 trên cùng tập sách, đo số hồ sơ có ít nhất một kết quả phù hợp trong top 5. Yêu cầu A05 đạt ít nhất 8/10 và không giảm so với F10. Bổ sung ca thu hồi quyền dùng nội dung, spoiler trong tiêu đề và ẩn bài khi có bản sửa chờ duyệt vào KT13, KT12 và KT02. Ghi riêng các ca dự phòng và kết quả không đạt.

## 10. Thứ tự triển khai độc lập

| Đợt | Phạm vi | Điều kiện kết thúc |
|---|---|---|
| 1 | Bài, thẻ sách, huy hiệu, sao, bình luận, tương tác | Tác giả lưu nháp và gửi. Thủ thư có thể duyệt thủ công tối thiểu. Đọc được bài và đi đến sách. |
| 2 | Kiểm duyệt, báo cáo, hàng chờ, chuyên mục | Quản lý đủ vòng đời, truy vết được quyết định và quyền. |
| 3 | A01–A05, đồng ý sử dụng dữ liệu, đánh giá chất lượng | Đạt bộ đo, kiểm tra dự phòng và hồi quy. |
| Sau phạm vi này | Điểm, danh hiệu, bảng xếp hạng tự nguyện, audio | Cần đặc tả riêng và quyết định về dữ liệu, quyền lợi. |

Các đợt phụ thuộc vào nhau và không gắn ngày hay phân bổ lại task của 3 sprint. Ưu tiên hoàn thiện F08–F10 trước khi bật AI cộng đồng. Người triển khai chọn model, thư viện, cách lập chỉ mục và ngưỡng tin cậy sau khi đánh giá trên máy demo. Bàn giao kèm migration, dữ liệu giả lập, kết quả KT01–KT16, bảng đo AI và hướng dẫn chạy lại 86 test hiện có.

**Kịch bản trình diễn**. Độc giả A trả sách, bật chia sẻ huy hiệu, viết review và gửi. Thủ thư duyệt. Độc giả B mở bài, xem huy hiệu ở đúng đầu sách, lưu muốn đọc và xem kệ. B bình luận có cảnh báo spoiler rồi chủ động mở nội dung. Từ chi tiết sách, B xem ý kiến có nguồn và gợi ý còn bản. Thủ thư lập phiếu tại quầy, kiểm tra tồn thay đổi. Ngắt AI và thử gửi thêm một bình luận để chứng minh hàng chờ vẫn hoạt động.
