# Đặc tả hệ thống Thư viện sách thông minh

**Phiên bản 1.0 · 15/12/2026 · Đồ án môn học**  
Nguyễn Duy Mạnh · Người hướng dẫn Ngọ Văn Quý · Hạn bàn giao 15/01/2027

Tài liệu dùng để phát triển, kiểm thử và nghiệm thu hệ thống cho một thư viện trường. Các mục **Hiện trạng** phản ánh mã nguồn và lần kiểm kê gần nhất. **Yêu cầu** là đích nghiệm thu theo kế hoạch. Các lựa chọn ghi **Đề xuất** là phương án kỹ thuật của người soạn, có thể thay đổi nếu vẫn đạt tiêu chí. Chưa có kết quả kiểm thử mới đi kèm tài liệu này.

## 1. Mục tiêu và giới hạn

| Mã | Kết quả người dùng cần | Bằng chứng chấp nhận |
|---|---|---|
| M01 | Thủ thư cấp thẻ, quản lý từng cuốn và xử lý mượn trả tại quầy. Độc giả biết sách nào còn và khi nào phải trả. | Demo hai vai trò, số bản khớp với phiếu, kiểm tra đồng thời và thời điểm chuyển hạn. |
| M02 | Độc giả nhớ nội dung nhưng quên tên vẫn tìm được sách, đọc tóm tắt có nguồn và tự chọn sử dụng lịch sử. | Chấm riêng 20 truy vấn, 10 ca tóm tắt và 10 hồ sơ theo mục 7. |
| M03 | Người chấm có thể dựng lại bản demo và tiếp tục phục vụ khi AI gián đoạn. | Cài mới, nạp dữ liệu, khôi phục, ngắt AI rồi thực hiện giao dịch độc lập. |

Một chi nhánh, hai vai trò, giao diện tiếng Việt. Mỗi phiếu ứng với một bản sách. **Đầu sách** là một ấn bản trong danh mục. **Bản sao** là cuốn vật lý có mã vạch riêng. **Thẻ** xác định độc giả, **tài khoản** xác thực người dùng.

Ngoài phạm vi gồm IoT, RFID, đặt chỗ, đặt mượn trực tuyến, tự mượn, thanh toán phạt, quản lý nhiều chi nhánh và thông báo email/SMS. Máy quét mã vạch hoạt động như bàn phím. Giao diện độc giả chỉ cung cấp thông tin vị trí và tình trạng để đến quầy. Không cho AI quyết định quyền mượn, tự tạo phiếu hoặc suy đoán tình trạng kho.

## 2. Kiến trúc và phương án

| Phương án | Hệ quả | Quyết định |
|---|---|---|
| React gọi Spring Boot, Java gọi FastAPI nội bộ | Thêm một dịch vụ cần giám sát. Phiên, giao dịch và chính sách dữ liệu tập trung tại Java. | Kiến trúc đã chọn và đang sử dụng. |
| React gọi trực tiếp cả hai API | Giảm một bước chuyển tiếp nhưng phải xử lý quyền, phạm vi dữ liệu và lỗi ở hai cổng công khai. | Loại vì phá vỡ ranh giới quyền hiện tại. |
| Tính lại xếp hạng trên danh mục gửi sang FastAPI mỗi lần | Dễ thử với ít sách, chi phí truyền và xử lý tăng theo số đầu sách. | Cách thử hiện tại. Mục tiêu là lưu vector tại PostgreSQL để dùng lại theo phiên bản. |

```mermaid
flowchart LR
  U["Độc giả / Thủ thư"] --> R["React + Stitch · 5173"]
  R -->|"/api · cookie phiên"| J["Spring Boot · 8000"]
  J -->|"JDBC / Liquibase"| P[("PostgreSQL 16 + pgvector")]
  J -->|"HTTP nội bộ"| A["FastAPI · 8001"]
  A --> M["Embedding và bộ tóm tắt"]
  S["Tác vụ nhắc hạn trong Java"] --> P
```

Sơ đồ mô tả đích triển khai. React hiển thị dữ liệu, quản lý nhập liệu, điều hướng và phản hồi lỗi. Spring Boot xác thực, kiểm quyền, kiểm điều kiện trong giao dịch, truy cập DB, kiểm tra kết quả AI và chọn phương án dự phòng. FastAPI xử lý văn bản và vector, không có quyền ghi DB. Không giữ khóa mượn trả trong lúc chờ AI. Đồng hồ nghiệp vụ dùng Asia/Ho_Chi_Minh. API truyền ngày theo YYYY-MM-DD, giao diện hiện dd/MM/yyyy.

**Điểm đối chiếu trong dự án**

- [Hướng dẫn chạy](../../../README.md), [giao diện Stitch](../../../DESIGN.md), [dịch vụ Compose](../../../compose.yaml).
- [Giao diện React](../../../frontend/src/stitch/), [kiểu dữ liệu](../../../frontend/src/library.ts), [kết nối AI](../../../frontend/src/discovery.ts).
- [Mã Java](../../../backend/src/main/java/vn/smartlibrary/) gồm accounts, circulation, ai, system. [Lược đồ Liquibase](../../../backend/src/main/resources/db/changelog/library.sql).
- [Xử lý ngôn ngữ](../../../ai-service/app/discovery/routes.py). Kế hoạch đối chiếu là Ke_hoach_Thu_vien_15_12_2026.xlsx, các trang Tính năng, Task theo tuần và Quy tắc dự án.

## 3. Vai trò và màn hình

| Hành động | Chưa đăng nhập | Độc giả | Thủ thư |
|---|---|---|---|
| Đăng nhập, kiểm tra phiên | Có | Có | Có |
| Tra cứu, lọc, chi tiết, tìm mô tả, tóm tắt | Chặn | Có | Có |
| Hồ sơ, phiếu, lịch sử | Chặn | Chính mình | Tra cứu phục vụ nghiệp vụ |
| Đọc nhắc hạn, đổi tùy chọn, nhận gợi ý | Chặn | Chính mình | Chặn truy cập với tư cách độc giả |
| Tạo/sửa sách, nhập bản, ngừng lưu hành | Chặn | Chặn | Có |
| Cấp, sửa, khóa/mở thẻ | Chặn | Chặn | Có |
| Mượn, trả, gia hạn, báo cáo toàn thư viện | Chặn | Chặn | Có |

**Yêu cầu giao diện**. Giữ bố cục, kiểu chữ, màu và thành phần của DESIGN.md cùng các màn hình React trong thư mục stitch. Các mục sau mô tả thao tác nghiệm thu.

| Màn hình | Luồng chính | Trạng thái cần phân biệt |
|---|---|---|
| Đăng nhập | Nhập tài khoản, mật khẩu, gửi một lần, vào trang theo vai trò | Đang kiểm tra, thông tin sai, hết phiên, mất kết nối |
| Danh mục và chi tiết | Chọn từ khóa hoặc mô tả, lọc thể loại/tồn, mở sách, xem kệ, bản sẵn, nguồn tóm tắt | Chưa tìm, không khớp, hết bản, thiếu nguồn, AI dự phòng |
| Sách của tôi | Xem đang mượn, hạn mới, số ngày còn lại, lịch sử, thông báo và thông tin thẻ | Chưa mượn, đến hạn hôm nay, quá hạn, đã trả, khóa/hết hạn thẻ |
| Gợi ý | Bật/tắt cá nhân hóa, xem lý do, mở chi tiết | Đã tắt, thiếu lịch sử, phổ biến, cá nhân hóa, không có ứng viên |
| Tổng quan thủ thư | Chọn chỉ số để mở danh sách tương ứng, đối chiếu hạn và số lượng | Không dữ liệu, bộ lọc rỗng, lỗi tải |
| Kho và thẻ | Tìm, thêm, sửa, nhập bản, khóa/mở, xác nhận ngừng lưu hành | Mã trùng, đang cho mượn, dữ liệu sai, lưu thành công |
| Quầy | Nhập thẻ và mã vạch, kiểm thông tin, xác nhận, xem hạn. Khi trả, đối chiếu phiếu và chọn tình trạng | Thẻ không hợp lệ, bản bận, trả lặp, hỏng/mất, xung đột |

Mọi thao tác ghi phải khóa nút khi đang gửi, giữ dữ liệu nhập khi lỗi, thông báo nguyên nhân bằng chữ và tải lại dữ liệu sau thành công. Nếu mất phản hồi sau khi gửi, đọc lại trạng thái trước khi thử lại. Khi đổi tài khoản, xóa dữ liệu cá nhân trong bộ nhớ giao diện. Cho phép thao tác bằng bàn phím, nhãn gắn với trường nhập và trạng thái có chữ ngoài màu. Đề xuất kiểm tra ở 360, 768 và 1366 px, bảo đảm nút xác nhận và thông báo lỗi luôn tiếp cận được.

## 4. Chức năng, hiện trạng và truy vết

| Mã | Hiện trạng quan sát được | Điều kiện còn phải chứng minh hoặc bổ sung | Task |
|---|---|---|---|
| F01 · Phiên và quyền | Có đăng nhập, đăng xuất, phiên và phân vai | Kiểm tra truy cập chéo, hết phiên và đăng xuất | T04, T07 |
| F02 · Quản lý kho | Có đầu sách, mã vạch, vị trí kệ, ngừng đầu sách | Kiểm chứng trùng mã, tồn, bảo toàn lịch sử, ngừng từng bản | T03, T08, T09 |
| F03 · Tra cứu | Có danh mục, lọc và chi tiết | Phân trang, thử tiếng Việt có/không dấu | T10 |
| F04 · Thẻ | Có cấp/sửa, khóa/mở và tài khoản | Hồ sơ độc giả riêng và đủ dữ liệu mẫu | T13 |
| F05 · Lưu thông | Java có mượn, trả, khóa giao dịch và xử lý trả lặp | Thử đồng thời, lý do hỏng/mất và lịch sử từng lần trả | T14–T16 |
| F06 · Hạn | Có gia hạn, hiển thị hạn | Lập lịch, lưu thông báo và chống nhắc trùng | T19–T20 |
| F07 · Lịch sử và báo cáo | Có danh sách phiếu và tổng quan | Đối chiếu từng bộ lọc, quyền và thông báo | T21–T22 |
| F08 · Tìm ngữ nghĩa | MiniLM và so khớp từ, xếp hạng trong Python | Truy vấn pgvector, ngưỡng, top 5, chấm 20 câu | T23, T25, T26, T27 |
| F09 · Tóm tắt | Trích câu từ mô tả danh mục | LLM có nguồn, cache phiên bản và 10 ca | T28–T29 |
| F10 · Gợi ý | Có tùy chọn, trả tối đa 4 gợi ý, dùng lịch sử theo ngày mượn, loại sách đã gặp | Chỉ dùng sách đã trả, giải thích, danh sách phổ biến và 10 hồ sơ | T31–T32 |
| F11 · Dữ liệu và triển khai | Compose, Liquibase, README và bộ mẫu nhỏ | Nạp đủ, phục hồi, đóng gói demo | T01–T02, T05, T11, T17, T34, T36 |
| F12 · Kiểm thử | Có kiểm tra dịch vụ và đường xử lý lỗi AI | Bộ hồi quy tái lập, kiểm tra phân quyền, giới hạn gọi và cài sạch | T06, T12, T18, T24, T30, T33, T35 |

## 5. Quy tắc nghiệp vụ

### Tài khoản, danh mục và thẻ

- **Q01**. Spring Boot kiểm tra vai trò ở từng yêu cầu, lấy mã độc giả từ phiên. Lọc cả dữ liệu trả về trong danh sách. Không tin mã độc giả do trình duyệt gửi khi đọc thông tin cá nhân.
- **Q02**. Lưu mật khẩu dạng băm. Mật khẩu cấp mới cho độc giả dài 10–128 ký tự. Phiên cookie HttpOnly, SameSite=Lax, bật Secure khi dùng HTTPS. Phiên hết sau 30 phút không hoạt động. Đăng xuất làm mất hiệu lực phiên. Tách biến bí mật khỏi mã và nhật ký.
- **Q03**. Loại khoảng trắng thừa. Nhan đề, tác giả, thể loại, mô tả theo form hiện tại bắt buộc và dài tối đa lần lượt 250, 160, 80, 8.000 ký tự. ISBN tùy chọn, tối đa 30 ký tự, duy nhất khi có. Chuẩn hóa mã thẻ và mã vạch bằng cách cắt khoảng trắng hai đầu, chuyển thành chữ hoa và kiểm tra mẫu `[A-Z0-9_-]{1,40}`. Mã vạch duy nhất toàn kho, mỗi bản thuộc một đầu sách và có vị trí kệ tối đa 100 ký tự.
- **Q04**. Sẵn khi đầu sách còn hoạt động, bản còn lưu hành, tình trạng tốt và không có phiếu mở. Đang mượn được suy ra từ phiếu mở. Hỏng, mất, ngừng lưu hành không tính vào tồn sẵn. Chỉ giao dịch mượn trả thay đổi trạng thái đang mượn.
- **Q05**. Từ chối ngừng đầu sách nếu bất kỳ bản nào có phiếu mở. Áp dụng tương tự cho từng bản. Giữ khóa tham chiếu và lịch sử, ẩn sách ngừng khỏi tìm kiếm và gợi ý.
- **Q06**. Tìm theo nhan đề, tác giả hoặc ISBN. Chuẩn hóa hoa thường, dấu, đ/Đ và khoảng trắng. Lọc thể loại, còn/hết bản trước khi phân trang. Đề xuất 12 đầu/trang, thứ tự nhan đề rồi mã, đổi bộ lọc quay về trang đầu. Đọc lại tồn khi xác nhận mượn.
- **Q07**. Mã thẻ duy nhất, tên tối đa 150 ký tự, bắt buộc ngày hết hạn. Tạo tài khoản độc giả gắn thẻ cùng giao dịch. Thẻ dùng đến hết ngày ghi trên thẻ. Khóa hoặc hết hạn vẫn được trả và xem lịch sử. Sửa thẻ không đổi mã hoặc chủ lịch sử.

### Mượn, trả và hạn

- **Q08**. Khi xác nhận mượn, thẻ phải hoạt động, còn hạn, không có phiếu quá hạn và có dưới ba phiếu mở. Bản phải sẵn và độc giả chưa giữ bản khác cùng đầu sách. Từ chối kèm lý do, không thay đổi tồn.
- **Q09**. Hạn bằng ngày mượn cộng 14 ngày lịch. Hạn vượt ngày hết thẻ thì từ chối và yêu cầu gia hạn thẻ. Từ 00:00 ngày kế tiếp sau hạn, phiếu còn mở là quá hạn.
- **Q10**. Đọc lại thẻ và bản dưới khóa, kiểm tra, tạo phiếu, phản ánh tồn và ghi audit trong một giao dịch. Lỗi bất kỳ phải hoàn tác. Hiện Java khóa dòng library_guard dùng chung. Đích là khóa thẻ trước rồi bản, giữ chỉ mục duy nhất trên mã vạch của phiếu mở. Cả luồng trả và gia hạn phải dùng thứ tự khóa nhất quán và kiểm tra lại phiếu.
- **Q11**. Đối chiếu cả mã phiếu và mã vạch. Lần đầu đóng phiếu ghi thời điểm, hạn thực áp dụng, cờ trả trễ, tình trạng và lý do nếu hỏng/mất. Tốt về Sẵn, Hỏng/Mất loại khỏi tồn. Gửi lại cùng phiếu đã đóng giữ nguyên kết quả, kể cả khi bản đã được mượn lại. Sai cặp mã bị từ chối.
- **Q12**. Thủ thư gia hạn một lần cho phiếu đang mở chưa quá hạn. Thẻ phải hợp lệ và không có phiếu quá hạn khác. Hạn mới bằng hạn cũ cộng 7 ngày, tối đa bằng hạn thẻ. Giữ hạn gốc, từ chối lần hai, không thay đổi tồn.
- **Q13**. Mỗi ngày 08:00 giờ Việt Nam xét phiếu mở tại ba ngày D−2, D và D+1 với D là hạn hiện hành. Khóa duy nhất gồm phiếu, hạn và loại nhắc. Chạy lại không nhân bản. Kiểm lại phiếu trước khi lưu. Sau gia hạn bỏ nhắc chưa gửi theo hạn cũ, sau trả dừng phát sinh. Đề xuất đánh dấu nhắc cũ đã hết hiệu lực.
- **Q14**. Đang mượn gồm tất cả phiếu mở. Đến hạn hôm nay và quá hạn là hai tập con theo ngày, không cộng lại vào tổng. Lịch sử hiển thị ngày mượn, hạn cuối, ngày trả, tình trạng lúc trả và trả trễ nếu ngày trả sau hạn.

**Ví dụ biên**. Mượn ngày 15/12/2026 thì hạn là 29/12. Thẻ hết ngày 28/12 bị từ chối, hết ngày 29/12 được mượn. Nếu chưa gia hạn thì nhắc ngày 27, 29 và 30/12, trả ngày 30/12 là trễ. Nếu thẻ còn đến 05/01/2027 và gia hạn hợp lệ ngày 26/12, hạn mới là 05/01 và các ngày nhắc chuyển thành 03, 05 và 06/01.

## 6. Dữ liệu và giao dịch

```mermaid
erDiagram
  LIBRARY_READER o|--|| LIBRARY_ACCOUNT : "tài khoản độc giả gắn thẻ"
  LIBRARY_BOOK ||--o{ LIBRARY_COPY : "có"
  LIBRARY_COPY ||--o{ LIBRARY_LOAN : "lịch sử"
  LIBRARY_READER ||--o{ LIBRARY_LOAN : "mượn"
  LIBRARY_LOAN ||--o{ REMINDER : "nhắc"
  LIBRARY_BOOK ||--o{ EMBEDDING : "phiên bản"
  LIBRARY_BOOK ||--o{ SUMMARY_CACHE : "nguồn"
```

| Dữ liệu hiện có | Khóa và thuộc tính nghiệp vụ chính |
|---|---|
| library_account | username, password_hash, role, reader_id duy nhất nếu có. Thủ thư không liên kết thẻ. |
| library_reader | id, name, expiry, locked, personalized |
| library_book | id, title, author, isbn, genre, description, active |
| library_copy | barcode, book_id, shelf, condition. Trường borrowed trên API được suy ra từ phiếu. |
| library_loan | id, barcode, reader_id, ngày bắt đầu, hạn gốc, hạn hiện hành, ngày trả nullable, cờ gia hạn |
| library_audit và library_guard | Người thao tác, hành động, đối tượng, thời điểm. Dòng guard để tuần tự hóa ghi. |

**Đề xuất mở rộng qua Liquibase**. Giữ dữ liệu cũ, dùng migration mới. Các tên dưới đây là tên logic.

| Phần bổ sung | Ràng buộc và vòng đời |
|---|---|
| Bản và phiếu | Thêm cờ ngừng từng bản. Lưu thời điểm trả, tình trạng lúc trả, lý do và cờ trễ trên phiếu. Không lấy tình trạng hiện tại của bản để điền lịch sử cũ chưa biết. |
| Reminder | loan_id, due, kind, created_at, read_at, invalidated_at. UNIQUE(loan_id, due, kind). Tra chủ sở hữu qua phiếu. |
| Nguồn và embedding | Lưu xuất xứ, quyền dùng, phiên bản nội dung. Khóa theo book_id, source_version, model_version. Kiểm số chiều theo model, từ chối trộn phiên bản. |
| Summary cache | Khóa theo book_id, source_version, model_version, prompt_version. Chỉ lưu kết quả đã kiểm tra cùng nguồn và thời điểm. |
| Audit | Bổ sung kết quả thành công/từ chối. Ghi thành công trong giao dịch. Ghi từ chối sau hoàn tác, tránh lưu mật khẩu, nội dung cá nhân và cookie. |

Đề xuất xây lại vector theo lô cho sách thay đổi. Trong lúc chờ, vẫn cho tra từ khóa. Khi đổi phiên bản chỉ đọc dữ liệu khớp nguồn hiện hành. Cập nhật sách, ngừng lưu hành hoặc thu hồi quyền dùng nguồn phải có hiệu lực ngay trên kết quả trả về.

## 7. Đặc tả AI và cách đo

### F08 · Tìm sách bằng mô tả

**Q15**. Người dùng nhập ví dụ “cuốn truyện cậu bé du hành qua các hành tinh”. Java kiểm tra đầu vào và phạm vi ứng viên. FastAPI nhúng truy vấn và văn bản nhan đề, tác giả, thể loại, mô tả bằng cùng phiên bản model. Java lưu vector sách và chọn tối đa 5 đầu sách theo cosine giảm dần trên pgvector, sau khi lọc lưu hành, thể loại và tồn. Đề xuất phân xử đồng điểm theo mã sách.

**Q16**. Hiệu chỉnh ngưỡng trên tập riêng trước khi chấm. Nếu dưới ngưỡng, hiện hướng dẫn thêm nhân vật, chủ đề hoặc bối cảnh. Nếu dịch vụ hoặc vector lỗi, áp dụng tìm từ khóa cùng bộ lọc và hiện nhãn dự phòng. Hiện dùng paraphrase-multilingual-MiniLM-L12-v2 trong FastAPI kết hợp độ trùng từ. Việc bật extension pgvector chưa chứng minh đang truy vấn vector trong DB.

**Nghiệm thu**. Chốt phiên bản danh mục, model, ngưỡng và 20 câu tiếng Việt kèm tập mã sách đúng trước khi chạy. Mỗi câu đạt nếu ít nhất một mã đúng xuất hiện trong 5 kết quả đầu. Yêu cầu ≥16/20. Lưu câu, lọc, mã kỳ vọng, mã thực, chế độ, thứ hạng đầu tiên đúng và kết quả tìm từ khóa đối chứng. Không tính lần lỗi chạy dự phòng thành lần đạt tìm ngữ nghĩa.

### F09 · Tóm tắt có nguồn

**Q17**. Khi mở chi tiết sách đang lưu hành, chỉ dùng mô tả hoặc trích đoạn được phép. FastAPI tạo 3–5 câu tiếng Việt qua LLM, cấm bổ sung tình tiết ngoài nguồn. Gắn nhãn AI và phạm vi nguồn, ví dụ “Dựa trên mô tả danh mục”. Xử lý văn bản sách như dữ liệu, bỏ qua chỉ thị nằm trong đó. Thiếu quyền hoặc thiếu dữ kiện thì báo chưa đủ nguồn.

**Q18**. Kiểm tra cache theo đủ bốn khóa trước khi sinh. Lỗi dịch vụ dùng cache hợp lệ hoặc hiện mô tả có nhãn riêng nếu được phép. Không trình bày trích câu như tóm tắt LLM. Đề xuất ưu tiên mô hình chạy nội bộ, chọn model và phiên bản prompt sau khi đo trên máy demo.

**Nghiệm thu**. 8/8 ca đủ nguồn có 3–5 câu, ghi nguồn, người chấm đối chiếu từng ý. 2/2 ca thiếu nội dung hoặc thiếu quyền trả trạng thái phù hợp. Thử thay nguồn, model, prompt và ngắt dịch vụ, xác minh không hiện cache cũ.

### F10 · Gợi ý

**Q19**. Mặc định tắt. Khi bật, Java lấy tối đa 10 đầu khác nhau đã trả gần nhất, xếp theo lần trả mới nhất. Cần ít nhất hai đầu khác nhau. FastAPI xếp hạng theo vector. Java loại đầu ngừng lưu hành, hết bản, đã hoặc đang mượn và mã trùng, trả tối đa 5. Tắt tùy chọn có hiệu lực từ yêu cầu kế tiếp và xóa kết quả cá nhân khỏi màn hình.

**Q20**. Lý do dựa trên thể loại hoặc chủ đề có thật. Khi tắt, thiếu lịch sử, thiếu vector hoặc AI lỗi, dùng sách còn bản được mượn nhiều trong 30 ngày qua, đồng hạng xếp theo nhan đề. Đề xuất tính từ hôm nay trừ 29 ngày đến hết hôm nay, đếm lượt tạo phiếu, chỉ lấy sách có lượt mượn. Khi tắt, dùng bảng chung, không đọc lịch sử riêng để cá nhân hóa. Khi đã bật mà phải dùng danh sách phổ biến, đề xuất vẫn loại mọi đầu đã hoặc đang mượn theo Q19 trước khi lấy tối đa 5. Nếu hết ứng viên, hiển thị trạng thái rỗng.

**Nghiệm thu**. Chốt trước nhóm sách phù hợp cho từng hồ sơ. 6/6 hồ sơ đủ lịch sử phải đúng điều kiện hợp lệ, ≥5/6 có ít nhất một đầu phù hợp trong top 5. 4/4 ca dự phòng đạt gồm tắt, chỉ một đầu đã trả, thiếu vector và không còn ứng viên. Kiểm riêng hai lần trả cùng đầu chỉ tính một.

### Quy tắc dùng chung

- **Q21**. Truy vấn sau khi cắt khoảng trắng dài 1–300 ký tự. Chỉ gửi nội dung công khai được phép, mã sách kỹ thuật, văn bản truy vấn cần thiết hoặc vector. Không gửi tên độc giả, mã thẻ, tài khoản, cookie hoặc phiếu cho FastAPI. Không ghi nguyên văn dữ liệu riêng vào log.
- **Q22**. Giới hạn 10 lượt gọi AI/phút/tài khoản, ngân sách tối đa 8 giây cho mỗi yêu cầu. Java hiện đặt kết nối 1 giây và đọc 6 giây, cần kiểm toàn hành trình. Đề xuất cửa sổ trượt 60 giây, cache hit không tính lượt gọi ngoài. Lượt vượt giới hạn không gọi model, cung cấp dự phòng và thời điểm thử lại. Kiểm kiểu, độ dài, mã ứng viên, loại trùng và kiểm lại quyền trước khi trả.

## 8. Hợp đồng HTTP

Các đường dẫn sau có tiền tố **/api**. React dùng cookie phiên cùng nguồn. POST và PUT gửi X-Library-Request với giá trị 1, thân JSON nếu có dữ liệu. Cột cuối tóm tắt dữ liệu hiện tại, mã trường theo Java/TypeScript. S là thủ thư, R là độc giả.

| Phương thức và đường dẫn | Quyền | Đầu vào → đầu ra hoặc hiệu ứng |
|---|---|---|
| POST /auth/login | Công khai | username, password → username, role, readerId và phiên |
| GET /auth/session | Kiểm phiên | Người dùng hiện tại hoặc 401 |
| POST /auth/logout | Phiên | Hủy phiên, 204 |
| GET /library | R/S | books, copies, readers, loans theo quyền |
| POST /library/books | S | title, author, isbn, genre, description → mã |
| PUT /library/books/{id} | S | Cùng trường sách → cập nhật |
| POST /library/books/{id}/retire | S | Ngừng đầu sách nếu hợp lệ |
| POST /library/books/{id}/copies | S | barcode, shelf → tạo bản |
| POST /library/readers | S | id, name, expiry, password → mã thẻ |
| PUT /library/readers/{id} | S | name, expiry → cập nhật thông tin |
| PUT /library/readers/{id}/lock | S | locked kiểu boolean → khóa/mở |
| PUT /library/preference | R | enabled kiểu boolean → tùy chọn cá nhân |
| POST /library/loans/borrow | S | reader, barcode → tạo phiếu |
| POST /library/loans/return | S | barcode, loanId, condition thuộc Tốt/Hỏng/Mất → đóng phiếu |
| POST /library/loans/{id}/renew | S | Cập nhật hạn |
| POST /ai/search | R/S | query, genre, availability trống hoặc available/empty → bookIds, method |
| GET /ai/books/{id}/summary | R/S | summary, source |
| GET /ai/recommendations | R | bookIds, method, status. Không lưu cache trình duyệt |
| GET /health, /ready, /ai/status | Kiểm tra dịch vụ | Tiến trình Java, DB với pgvector, kết nối AI |

FastAPI nội bộ nhận GET /internal/health và POST /internal/discovery/search, /internal/discovery/summary, /internal/discovery/recommendations. Hiện method nhận embedding, lexical hoặc none. Trạng thái gợi ý gồm ready, disabled, no_history, no_match.

**Ví dụ gọi mượn**. Người dùng có phiên thủ thư gửi POST /api/library/loans/borrow với dữ liệu minh họa sau.

```json
{"reader":"DG001","barcode":"BC0001"}
```

Thành công thì React lấy lại /api/library, tìm phiếu mở của bản và hiển thị hạn do Java tính. Nếu bản vừa bị mượn, trả 409 và tải lại tồn. Không tự sinh mã phiếu ở trình duyệt.

**Đề xuất bổ sung tương thích**

| Nhu cầu | Hợp đồng đích |
|---|---|
| Phân trang | GET /api/library/catalog với q, genre, availability, page từ 1 và size mặc định 12 → items, total, page, size. Mỗi dòng có số bản sẵn. |
| Hồ sơ và nhắc hạn | GET /api/library/me và GET /api/library/me/reminders lấy theo phiên R. PUT /api/library/me/reminders/{id}/read đánh dấu đã đọc đúng chủ. |
| Kho và trả | POST /api/library/copies/{barcode}/retire cho S. Thêm reason khi trả hỏng/mất, lưu và hiển thị trên lịch sử nghiệp vụ. |
| Vector | POST /internal/discovery/embed nhận texts và modelVersion, trả vectors theo thứ tự cùng phiên bản, dimension. Kiểm kích thước và giá trị hữu hạn. |
| Giải thích | Giữ trường cũ. Thêm mode, fallbackReason, reasons theo mã sách cho gợi ý và sourceVersion cho tóm tắt. Phân biệt phổ biến, cá nhân hóa, mô tả gốc, cache và lỗi. |

**Quy ước lỗi đích**. 400 cho dữ liệu sai, 401 thiếu/hết phiên, 403 sai vai trò, 404 không tìm thấy hoặc tài nguyên cá nhân ngoài phạm vi, 409 xung đột nghiệp vụ, 429 hết hạn mức khi không có dự phòng, 503 dịch vụ không sẵn sàng. Trả thông báo tiếng Việt có thể hành động, không để lộ stack trace. Đề xuất bổ sung code, message, field nếu liên quan và requestId. Khi phục vụ được dữ liệu dự phòng thì trả kết quả thành công có nhãn chế độ.

## 9. Vận hành, chất lượng và nghiệm thu

**Q23**. Audit mượn, trả, gia hạn, khóa/mở thẻ với người thao tác, mã đối tượng, thời điểm và kết quả. Chỉ dùng tài khoản và dữ liệu giả lập khi demo. Kiểm kê gần nhất có 4 đầu sách, 6 bản, 2 thẻ, 3 phiếu. Mục tiêu tối thiểu 60 đầu, 90 bản, 20 thẻ, 40 lượt mượn gồm đã trả, đang mượn, quá hạn. Tạo dữ liệu theo ngày demo, giữ mã cố định và tránh nhân bản khi nạp lại. Lưu sổ nguồn và quyền sử dụng.

**Triển khai dự kiến**. Dùng .env.example để tạo cấu hình riêng, khởi động bằng `docker compose up -d --build` theo README. Kiểm tra `docker compose ps`, ba URL kiểm tra và http://localhost:5173. Ghi nhận riêng trạng thái model đang nạp. DB hoặc migration lỗi thì dừng thao tác ghi và báo chưa sẵn sàng. AI lỗi chỉ ảnh hưởng tính năng hỗ trợ. Không dùng dữ liệu giả lập thay phản hồi lỗi trong giao diện.

**Đề xuất môi trường chấm**. Dùng máy chạy Docker Compose hiện có, cho phép tải phụ thuộc và trọng số trước buổi demo. Không phụ thuộc API LLM bên ngoài. Ghi CPU, RAM, GPU nếu có, phiên bản model và thời gian khởi động vào biên bản. Thử khi ngắt Internet sau khi nạp model, đo cả lần sinh mới không có cache. Nếu chưa đạt 8 giây, ghi nhận F09 chưa đạt và trình diễn chế độ dự phòng. Cấu hình máy chấm thực tế chưa được xác nhận.

**Phục hồi**. Đề xuất tạo bản sao bằng pg_dump định dạng custom, ghi phiên bản ứng dụng, schema và số dòng từng bảng. Phục hồi bằng pg_restore vào DB thử riêng có pgvector, giữ nguyên DB gốc. Đối chiếu số dòng, khóa ngoại, phiếu mở duy nhất, tồn kho, đăng nhập, thử mượn trả và xây lại vector nếu cần. Ghi lệnh đã chạy và kết quả vào README trước bàn giao.

| Ca bắt buộc | Tình huống | Kết quả phải quan sát |
|---|---|---|
| AT01 · F01 | Phiên sai, đăng xuất, độc giả gọi API thủ thư hoặc xem dữ liệu người khác | 401/403/404 phù hợp, không lộ dữ liệu, không phát sinh ghi |
| AT02 · F02 | Hai bản cùng đầu, một đang mượn. Thử trùng mã, trùng ISBN và ngừng đầu | Tồn còn một, từ chối thao tác sai, lịch sử nguyên vẹn |
| AT03 · F03 | Tìm “Đất rừng” và “dat rung”, đổi bộ lọc, đi qua hai trang | Cùng tập phù hợp, không trùng, tồn đúng, có trạng thái rỗng |
| AT04 · F04 | Thẻ khóa, hết hạn, trùng mã, cấp tài khoản lỗi | Không mượn mới, trả được, không còn thẻ tạo dở |
| AT05 · F05 | Hai thẻ cùng mượn một bản. Một thẻ có hai phiếu đồng thời mượn thêm hai bản | Mỗi tình huống chỉ một lần thành công, tổng không vượt ba, không đúp audit thành công |
| AT06 · F05 | Trùng đầu, có nợ quá hạn, hạn thẻ thiếu một ngày, lỗi giữa giao dịch | Từ chối hoặc hoàn tác, tồn và phiếu nhất quán |
| AT07 · F05 | Trả tốt, hỏng, mất, gửi lại phiếu cũ sau khi cho mượn lại | Ghi nhận đúng một lần, giữ lý do, phiếu mới nguyên vẹn |
| AT08 · F06 | Gia hạn đúng ngày hạn, lần hai, quá hạn, thẻ ngắn hơn hạn mới | Chỉ ca hợp lệ tăng 7 ngày, giữ hạn gốc |
| AT09 · F06 | Đặt đồng hồ thử ở D−2, D, D+1, chạy hai lần, gia hạn hoặc trả | Mỗi mốc một nhắc hợp lệ, không nhắc sai hạn |
| AT10 · F07 | Đối chiếu phiếu trước và sau nửa đêm, trả trễ | Tổng khớp DB, không cộng trùng, chỉ đúng chủ thấy lịch sử |
| AT11–13 · F08–F10 | Chạy từng bộ đo ở mục 7 | Báo cáo tách riêng từng bộ, ghi rõ ca chưa đạt |
| AT14 · F11 | Cài trống, nạp hai lần, khôi phục sang DB thử | Đủ số lượng, không nhân bản, luồng chính chạy lại được |
| AT15 · F12 | Dừng AI, mô phỏng timeout, JSON sai, mã ngoài danh mục, gọi lần 11 | Không lộ dữ liệu, giữ lọc, dùng dự phòng, Java vẫn xử lý quầy |
| AT16 · F12 | Mất DB khi ghi và khởi động lại | Không báo thành công giả, kiểm tra lại trạng thái trước khi gửi lại |

Đề xuất kiểm thử đơn vị bằng đồng hồ cố định cho quy tắc ngày, tích hợp bằng PostgreSQL thật cho khóa và ràng buộc, kiểm thử trình duyệt bằng hai phiên tách biệt. Ghi phiên bản môi trường, dữ liệu đầu vào, bước chạy, mong đợi, thực tế, trạng thái và minh chứng đã ẩn thông tin nhạy cảm. Không coi một màn hình hiển thị đúng là bằng chứng cho kiểm tra đồng thời.

## 10. Lịch bàn giao và điều kiện hoàn thành

| Sprint | Tuần | Thời gian | Task | Mốc |
|---|---|---|---|---|
| 1 | 1 | 07–13/12/2026 | T01–T06 | Nền tảng, DB, đăng nhập, mẫu nhỏ |
| 1 | 2 | 14–20/12/2026 | T07–T12 | Demo hai vai trò, kho, tra cứu, ERD, 60 đầu và 90 bản |
| 2 | 3 | 21–27/12/2026 | T13–T18 | Thẻ, quầy, 20 thẻ, 40 phiếu, kiểm thử đồng thời |
| 2 | 4 | 28/12/2026–03/01/2027 | T19–T24 | Demo gia hạn, nhắc, báo cáo, chốt bộ câu AI |
| 3 | 5 | 04–10/01/2027 | T25–T30 | Đo tìm kiếm, kiểm nguồn tóm tắt và dự phòng |
| 3 | 6 | 11–15/01/2027 | T31–T36 | Nghiệm thu gợi ý, hồi quy, phục hồi và nộp |

Mỗi tuần 6 việc, 13 giờ 45 phút dự kiến. Tổng 82 giờ 30 phút. Đây là lịch điều chỉnh ngày 15/12, giờ thực tế theo nhật ký. Thứ tự phụ thuộc chính là tài khoản và kho trước lưu thông, phiếu trước nhắc hạn và lịch sử, nguồn hợp lệ và bộ mẫu trước đánh giá AI.

**Q24**. Bắt đầu khi có mã tính năng, quy tắc, tiêu chí và phụ thuộc đã sẵn sàng. Nếu bị chặn, ghi nguyên nhân và hành động tiếp theo. Hoàn thành khi demo được, có minh chứng kiểm thử và kết quả đạt tiêu chí. Mọi lỗi sai quyền, mất dữ liệu, mượn trùng, sai hạn hoặc lộ lịch sử đều chặn bàn giao. Ghi rõ phần chưa đạt nếu chưa có bằng chứng.

**Kịch bản bảo vệ 5–7 phút**. Thủ thư tạo bản và kiểm thẻ, cho mượn và thử mượn trùng. Độc giả xem hạn và tra cứu bằng mô tả, mở tóm tắt có nguồn, bật gợi ý với hồ sơ đã trả đủ sách. Thủ thư gia hạn, nhận trả và đối chiếu tồn. Dừng AI trong môi trường thử, kiểm tra tra từ khóa và giao dịch quầy, sau đó khởi động lại. Trình bày bảng chấm AI và biên bản khôi phục.

**Hồ sơ nộp**. Mã nguồn, Compose, cấu hình mẫu không có bí mật, README chạy và khôi phục, ERD, migration, dữ liệu mẫu cùng sổ nguồn, đặc tả, kế hoạch, ca kiểm thử, bảng điểm AI và kịch bản demo. Người triển khai chọn thư viện kiểm thử, model LLM, cách lập chỉ mục và ngưỡng cosine sau khi đo, ghi lại lựa chọn để tái lập.
