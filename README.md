# Thư viện sách thông minh

Khung mã nguồn cho đồ án quản lý thư viện trường. React gọi REST API viết bằng Java Spring Boot. Spring Boot kết nối PostgreSQL với pgvector và gọi FastAPI qua mạng nội bộ Docker.

```text
React → Spring Boot → PostgreSQL + pgvector
                   → FastAPI (dịch vụ AI nội bộ)
```

Spring Boot xác thực tài khoản, phân quyền thủ thư và độc giả, quản lý đầu sách, bản sao, thẻ và giao dịch mượn trả. Liquibase khởi tạo bảng và pgvector trong PostgreSQL. FastAPI xếp hạng sách theo mô tả, trích tóm tắt có nguồn và gợi ý theo lịch sử mượn. React gọi Spring Boot, còn Spring Boot lấy dữ liệu thật từ PostgreSQL và chỉ gửi thông tin sách cần thiết cho FastAPI.

## Tìm sách, tóm tắt và gợi ý

- **Danh mục → Theo mô tả.** Nhập chủ đề, bối cảnh hoặc nội dung bạn nhớ. FastAPI dùng embedding MiniLM đa ngôn ngữ để so khớp với mô tả sách. Nếu mô hình chưa tải xong hoặc không tải được, FastAPI xếp theo từ khóa trong mô tả và giao diện báo chế độ dự phòng.
- **Chi tiết sách.** Khung tóm tắt chọn các câu từ mô tả đã lưu trong danh mục. Mô tả ngắn được giữ nguyên. Nguồn hiển thị ngay dưới tóm tắt.
- **Lịch sử → Cá nhân hóa gợi ý.** Khi độc giả bật, Spring Boot dùng thông tin sách từ các phiếu của chính tài khoản đó. Gợi ý chỉ gồm đầu sách còn bản có thể mượn và chưa từng mượn. FastAPI nhận nhan đề, thể loại và mô tả. Mã thẻ, tên độc giả và mã phiếu được xử lý ở Spring Boot.

FastAPI tải mô hình ở lần chạy đầu và lưu vào volume `ai_model_cache`. Giao diện chạy ngay với phương án từ khóa trong lúc chờ, kể cả khi môi trường không có kết nối đến kho mô hình. Khi FastAPI ngừng hoạt động, độc giả vẫn tra cứu theo tên, tác giả hoặc ISBN, đọc mô tả gốc và xem danh sách sách còn bản.

## Tài khoản và dữ liệu

Trước lần chạy đầu, đặt `LIBRARY_ADMIN_USERNAME` và `LIBRARY_ADMIN_PASSWORD` trong `.env`. Mật khẩu phải dài từ 10 đến 128 ký tự. Spring Boot tạo tài khoản thủ thư khi mã tài khoản chưa tồn tại. Thay đổi mật khẩu trong `.env` sau khi tài khoản đã được tạo sẽ không đặt lại mật khẩu.

Đăng nhập với tài khoản thủ thư để thêm đầu sách, bản sao và cấp thẻ. Khi cấp thẻ, đặt mật khẩu ban đầu cho độc giả. Độc giả đăng nhập bằng mã thẻ và xem được danh mục cùng phiếu của mình. Thẻ khóa hoặc hết hạn bị chặn mượn mới, nhưng thủ thư vẫn có thể nhận trả phiếu đang mở. Dữ liệu lưu trong PostgreSQL.

Phiên dùng cookie HttpOnly cùng nguồn với frontend. Khi phục vụ qua HTTPS, đặt `SESSION_COOKIE_SECURE=true` cho backend. Lời gọi thay đổi dữ liệu dùng header `X-Library-Request`; React gửi tự động qua proxy.

## Giao diện Stitch

Các thành phần React trong frontend/src/stitch chuyển trực tiếp cấu trúc HTML và lớp Tailwind từ bản xuất Stitch. Các trang độc giả dùng bản desktop và mobile tương ứng. Tailwind biên dịch trong frontend. Phông chữ và ảnh gốc được tham chiếu từ bản xuất.

Trang Tổng quan thống kê danh mục, thẻ và giao dịch từ API. Thủ thư cấp tài khoản độc giả và xử lý mượn trả tại quầy.

## Chạy thử trên Windows

Mở Docker Desktop và chạy các lệnh PowerShell sau tại thư mục chứa README.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
docker compose up --build -d
docker compose ps
```

| Địa chỉ mặc định | Công dụng |
|---|---|
| <http://localhost:5173> | Giao diện đăng nhập và các màn hình dành cho độc giả, thủ thư. |
| <http://localhost:5173/#/he-thong> | Kiểm tra API thư viện và dịch vụ AI riêng biệt. |
| <http://localhost:8000/docs> | Swagger UI của REST API Java. |
| <http://localhost:8000/api/health> | Kiểm tra tiến trình Spring Boot. |
| <http://localhost:8000/api/ready> | Kiểm tra kết nối PostgreSQL và extension pgvector. |
| <http://localhost:8000/api/ai/status> | Java gọi FastAPI. Trả HTTP 503 khi dịch vụ AI không phản hồi hoặc lỗi. |

FastAPI lắng nghe cổng 8001 trong mạng Compose. API Java gọi `http://ai-service:8001/internal/health` với thời gian chờ hữu hạn. Thử tình huống AI gián đoạn bằng `docker compose stop ai-service`. Khi đó `/api/ai/status` báo lỗi, còn `/api/ready` tiếp tục thành công nếu PostgreSQL đang hoạt động. Khởi động lại AI bằng `docker compose start ai-service`.

Liquibase chạy migration khi backend Java khởi động. Migration dùng `CREATE EXTENSION IF NOT EXISTS vector`, nên áp dụng được cả trên volume đã bật pgvector bằng khung cũ. Compose sử dụng cùng volume `library_data`. Lệnh `docker compose down` dừng các dịch vụ và giữ volume. Nếu cần đổi cổng trên máy, chỉnh `FRONTEND_PORT` hoặc `BACKEND_PORT` trong `.env`.

## Cấu trúc mã nguồn

| Đường dẫn | Phần việc |
|---|---|
| `frontend/src/` | Trang trạng thái và điểm bắt đầu cho giao diện thủ thư, độc giả |
| `backend/src/main/java/vn/smartlibrary/accounts/` | F01. Tài khoản và phân quyền |
| `backend/src/main/java/vn/smartlibrary/catalog/` | F02–F03. Đầu sách, bản sao và tra cứu từ khóa |
| `backend/src/main/java/vn/smartlibrary/readers/` | F04. Hồ sơ và thẻ độc giả |
| `backend/src/main/java/vn/smartlibrary/circulation/` | F05–F07. Mượn trả, gia hạn, nhắc hạn và lịch sử |
| `backend/src/main/java/vn/smartlibrary/ai/` | HTTP client của Java để gọi FastAPI |
| `backend/src/main/resources/db/changelog/` | Các migration Liquibase |
| `ai-service/app/discovery/` | F08–F10. Xử lý tìm theo mô tả, tóm tắt và gợi ý |

Sprint 1 bắt đầu ở `backend` với mô hình dữ liệu, đăng nhập và danh mục. Trong Sprint 3, Java kiểm tra quyền, lấy thông tin cần thiết và xác minh kết quả trước khi trả về React. Dịch vụ Python nhận phần dữ liệu cần cho xử lý AI. Thông tin đăng nhập PostgreSQL được cấu hình ở Java.

## Kiểm tra khi sửa mã

Từ `backend`, dùng JDK 21 và Maven.

```powershell
mvn.cmd verify
```

Từ `ai-service`, dùng Python 3.12.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Từ thư mục `frontend`, dùng Node.js 24.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
```

### Kiểm thử đồng thời và hoàn tác trên PostgreSQL

Chạy từ thư mục gốc với Docker, Maven và JDK 21. Nếu Docker chưa có image pgvector/pgvector:pg16, lần chạy đầu cần Internet.

```powershell
.\backend\test-postgres.ps1
```

Script tạo container PostgreSQL tạm trên cổng localhost ngẫu nhiên, dùng schema riêng cho từng ca và dừng container khi kết thúc. Không kết nối volume Compose của thư viện. Bộ PostgresCirculationIT chạy riêng với lệnh trên. Các ca kiểm tra mượn trùng, hạn mức ba phiếu, trả và gia hạn đồng thời, hoàn tác khi ghi audit hoặc cấp tài khoản thất bại.

Maven test mặc định kiểm tra nghiệp vụ trên H2 và gọi máy chủ HTTP giả lập để thử lỗi dịch vụ AI. FastAPI dùng dữ liệu kiểm soát, không tải model khi chạy unittest. Test frontend kiểm tra logic TypeScript, cần kiểm tra luồng trình duyệt và đánh giá chất lượng model riêng.

## Danh mục, hồ sơ và nhắc hạn

Độc giả tra cứu tại `#/danh-muc`, 12 đầu sách mỗi trang. Chọn tên tài khoản để mở `#/ho-so` hoặc chuông để mở `#/thong-bao`. Hộp thông báo tự cập nhật mỗi phút khi đăng nhập. Thông báo chỉ thuộc về chủ phiếu, hết hiệu lực sau khi gia hạn hoặc nhận trả.

Spring Boot phải hoạt động lúc 08:00 theo Asia/Ho_Chi_Minh để tạo nhắc trong ứng dụng. Hệ thống xét hạn sau 2 ngày, hôm nay và hôm qua. Khóa duy nhất theo phiếu, hạn và loại nhắc ngăn tạo trùng. Không gửi email hay SMS. Khi backend tắt đúng giờ chạy, tác vụ không tự chạy bù.

Thủ thư chọn Danh mục → Xem bản sao → Ngừng lưu hành cạnh mã vạch. Không thể ngừng bản đang cho mượn. Khi nhận trả hỏng hoặc mất, nhập lý do 1–500 ký tự trong hộp xác nhận. Phiếu cũ chưa có dữ liệu tình trạng hiển thị Chưa ghi nhận.

Liquibase áp dụng thay đổi 0003 khi khởi động backend. Kiểm thử API bằng mvn test, kiểm thử đồng thời bằng backend/test-postgres.ps1 và kiểm tra giao diện bằng npm test trong frontend.

## Kiểm tra tìm kiếm, tóm tắt và gợi ý

Liquibase 0004 thêm bảng vector và cache tóm tắt. FastAPI dùng MiniLM và Qwen 2.5 0.5B chạy cục bộ. Docker build lần đầu biên dịch llama-cpp-python. Lần khởi động đầu cần tải trọng số vào volume ai_model_cache. Khi model đang nạp hoặc AI bị ngắt, tra cứu từ khóa và mượn trả vẫn hoạt động.

Tìm theo mô tả dùng cosine trên pgvector với ngưỡng 0,30 và tối đa 5 kết quả. Tóm tắt AI chọn 3–5 câu nguyên văn từ mô tả đủ dài, kiểm tra nguồn trước khi lưu. Mô tả ngắn được giữ nguyên. Gợi ý cá nhân cần ít nhất hai đầu sách đã trả. Khi thiếu lịch sử hoặc tắt cá nhân hóa, hệ thống dùng lượt mượn trong 30 ngày. Giới hạn AI là 10 lượt/phút/tài khoản trong một tiến trình Java.

Chạy bộ đánh giá bằng PowerShell từ thư mục gốc với Python 3, Docker Compose và cổng 15175, 18075 còn trống.

```powershell
.\scripts\verification\run.ps1
```

Script tạo dự án Compose tạm với dữ liệu giả lập 60 đầu sách, 90 bản, 20 thẻ, 40 phiếu. Sau khi nạp model, script chấm 20 truy vấn, 10 ca tóm tắt và 10 hồ sơ gợi ý. Khi kết thúc, script dọn volume của dự án tạm. Các kết quả đo chỉ áp dụng cho bộ dữ liệu này.
