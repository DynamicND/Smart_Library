---
version: alpha
name: Thư viện sách thông minh
description: Giao diện web tiếng Việt cho độc giả và thủ thư tại thư viện trường.
colors:
  primary: "#285744"
  on-primary: "#FFFFFF"
  primary-hover: "#204535"
  selection: "#E7F0EA"
  background: "#F5F6F5"
  surface: "#FFFFFF"
  text: "#202523"
  muted: "#535D57"
  divider: "#D6DCD8"
  input-border: "#77827B"
  warning: "#734413"
  warning-surface: "#FFF2DE"
  error: "#982D29"
  error-surface: "#FFF0EF"
typography:
  display:
    fontFamily: Be Vietnam Pro
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  heading:
    fontFamily: Be Vietnam Pro
    fontSize: 28px
    fontWeight: 650
    lineHeight: 1.25
  body:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
  identifier:
    fontFamily: IBM Plex Mono
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  control: 8px
  panel: 12px
  badge: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  section: 48px
motion:
  press:
    duration: 120ms
    timingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)"
  reveal:
    duration: 180ms
    timingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    typography: "{typography.label}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    typography: "{typography.body}"
---

# Thư viện sách thông minh

## Overview

Thiết kế ứng dụng web bằng tiếng Việt cho thư viện trường. Độc giả cần tìm sách, kiểm tra còn bản và theo dõi hạn trả. Thủ thư cần xử lý nhanh giao dịch tại quầy, kiểm tra thẻ và quản lý kho.

Không khí điềm tĩnh như phòng đọc, với nền sáng trung tính, xanh lá trầm và các đường phân cách mảnh. Danh mục ưu tiên bìa sách và khoảng thở. Quầy thủ thư ưu tiên dữ liệu, thao tác bàn phím và phản hồi ngay cạnh trường đang nhập. Hai khu vực dùng chung màu, chữ và quy tắc trạng thái.

## Colors

Dùng xanh lá trầm `primary` cho hành động chính, liên kết và viền focus. `selection` làm nền cho mục điều hướng đang chọn. Dùng nền trung tính `background` và mặt trắng `surface` để phân lớp. Dùng `text` cho nội dung chính và `muted` cho tác giả, thể loại và thông tin bổ sung. Viền nhập liệu dùng `input-border` và đường phân cách trang trí dùng `divider`.

Màu nâu hổ phách dành cho “Sắp đến hạn” và màu đỏ gạch cho “Quá hạn” hoặc lỗi. Luôn ghép màu với nhãn chữ. “Hết bản” và “Đang mượn” dùng màu trung tính. “Còn 2 bản” dùng nền xanh nhạt và chữ xanh đậm.

## Typography

Be Vietnam Pro cho toàn bộ văn bản tiếng Việt, dự phòng Noto Sans và system sans-serif. IBM Plex Mono dành cho ISBN, mã thẻ, mã vạch, ngày trả và số liệu trong bảng. Giảm tiêu đề chính từ 48 px về 32 px trên điện thoại bằng `clamp()`. Giữ mặc định 16 px cho nội dung, 14 px cho nhãn và bảng. Giới hạn đoạn mô tả dài trong khoảng 65 ký tự mỗi dòng. Chừa chiều cao cho dấu tiếng Việt và cho tiêu đề sách dài xuống dòng tự nhiên.

## Layout

- **Độc giả.** Thanh đầu trang có tên thư viện, “Danh mục”, “Sách đang mượn”, “Lịch sử” và tài khoản. Khung rộng tối đa 1280 px, khoảng lề 32 px. Trang danh mục dùng lưới 12 cột. Mở đầu lệch trái với tiêu đề “Tìm sách cho buổi đọc tiếp theo”, một ảnh sách nhỏ đặt giữa hai cụm chữ và ô tìm ngay bên dưới. Kết quả desktop dùng bộ lọc bên trái và danh sách sách bên phải. Trang chi tiết dùng bố cục bìa 4 cột, nội dung và tình trạng 8 cột.
- **Thủ thư.** Thanh bên 224 px gồm “Quầy mượn trả”, “Danh mục”, “Độc giả” và “Theo dõi lưu thông”. Bố cục desktop ưu tiên bảng rộng, thanh lọc liền hàng và nút chính ở mép phải tiêu đề. Màn quầy dùng hai cột lệch, thao tác xác nhận ở cột lớn và thông tin thẻ hoặc phiếu ở cột còn lại.
- **Điện thoại dưới 768 px.** Dồn nội dung về một cột, lề 16 px và vùng chạm tối thiểu 44 × 44 px. Đưa ảnh tiêu đề xuống dưới dòng chữ. Điều hướng desktop chuyển thành menu có nhãn. “Bộ lọc” mở bảng trượt. Bảng thủ thư chuyển thành danh sách hàng dọc giữ nhãn trường. Bấm một hàng để mở chi tiết. Không cuộn ngang toàn trang. Hộp thoại có thể cuộn nội dung bên trong.

## Elevation & Depth

Mặt trắng phẳng cho form và bảng. Dùng viền 1 px để tách các hàng. Chỉ dùng bóng trung tính nhẹ cho menu nổi, bảng lọc và hộp xác nhận. Dùng ảnh bìa theo tỷ lệ 2:3. Khi thiếu ảnh, thay bằng bìa trung tính có nhan đề và tác giả để lưới không đổi kích thước.

## Shapes

Bo 8 px cho nút, ô nhập và bộ lọc và bo 12 px cho vùng tra cứu và hộp xác nhận. Dùng nhãn dạng viên nhỏ cho trạng thái. Icon nét 1,5–2 px và luôn có tên truy cập. Các thao tác chính có cả nhãn chữ.

## Motion & Micro-interaction

Nút nhấn dịch xuống 1 px trong 120 ms. Kết quả lọc xuất hiện nhẹ qua opacity và translate trong 180 ms. Có thể lệch 24 ms cho tối đa sáu hàng đầu. Skeleton lặp nhẹ trong lúc chờ, giữ nguyên kích thước bìa, cột và hàng. Với `prefers-reduced-motion`, bỏ hiệu ứng dịch chuyển và lặp. Sau khi đóng hộp thoại, đưa focus về nút đã mở. Thông báo thành công và lỗi được đọc qua vùng trạng thái hỗ trợ trình đọc màn hình.

## Voice & Content Strategy

Dùng câu ngắn, lịch sự và nêu hành động cụ thể. Viết ngày theo `dd/mm/yyyy`. Dùng “Đến hạn 15/01/2027”, “Thẻ đã hết hạn” và “Bản sách đang được mượn”. Ghi “Tóm tắt AI” cạnh nguồn mô tả hoặc trích đoạn, “Vì bạn đã mượn sách cùng thể loại” cạnh gợi ý khi có căn cứ. Khi AI gián đoạn, hiển thị giải pháp ngay tại vùng bị ảnh hưởng. Ví dụ “Tìm theo mô tả đang gián đoạn. Bạn vẫn có thể tìm theo tên sách, tác giả hoặc ISBN.”

## Components

- **Ô tra cứu.** Hai chế độ có nhãn “Từ khóa” và “Theo mô tả”. Cùng vị trí ô nhập, nút “Tìm sách” và bộ lọc thể loại, tình trạng còn bản. Giữ nội dung gõ khi đổi chế độ. Trạng thái không có kết quả hiển thị nút “Xóa bộ lọc”.
- **Hàng sách.** Bìa, nhan đề, tác giả, thể loại, tình trạng, vị trí kệ và liên kết “Xem chi tiết”. Số bản khả dụng thể hiện bằng chữ. Độc giả kiểm tra vị trí rồi mượn tại quầy.
- **Form và xác nhận.** Nhãn trên ô, lỗi ngay dưới ô, focus rõ. Nút chính có trạng thái mặc định, hover, nhấn, đang gửi và bị vô hiệu hóa. Khi xử lý giao dịch, giữ nội dung nhập và khóa gửi lặp. Hộp xác nhận hiển thị đối tượng, thao tác và hệ quả. Lỗi từ API xuất hiện sát mục bị ảnh hưởng.
- **Bảng tác nghiệp.** Header ngắn, hàng cao tối thiểu 44 px và cột thao tác cuối hàng. Cột mã giữ kiểu chữ monospace, cột số căn phải. Có bộ lọc, phân trang và trạng thái rỗng. Với phiếu quá hạn hoặc thẻ khóa, giữ thông tin thao tác hợp lệ còn dùng được, chẳng hạn nhận trả.

## Do's and Don'ts

- Dùng một màu nhấn, nền trung tính và nhãn trạng thái rõ. Tránh đen tuyệt đối, neon, gradient chữ, viền phát sáng và emoji.
- Giữ chữ và ảnh ở các vùng riêng. Tránh tiêu đề căn giữa kiểu trang quảng cáo, hàng ba thẻ giống hệt nhau, con số trang trí và lời mời cuộn trang.
- Ưu tiên điều hướng bằng bàn phím ở quầy. Cho phép nhập mã bằng tay khi đầu đọc mã vạch không có.
- Dùng dữ liệu tiếng Việt giả lập có định dạng thật. Tránh số thẻ hoặc thông tin người dùng thật trong mẫu.

## Màn hình độc giả

| Màn hình | Thành phần và tương tác |
|---|---|
| Đăng nhập | Mã thẻ hoặc định danh đăng nhập, mật khẩu, hiện/ẩn mật khẩu, lỗi đăng nhập và nút “Đăng nhập”. Điều hướng theo vai trò tài khoản. |
| Danh mục và kết quả | Tra cứu từ khóa theo tên, tác giả hoặc ISBN. Tìm theo mô tả ví dụ “truyện tuổi thơ ở làng quê”. Bộ lọc, số kết quả, vị trí kệ, bản sẵn và trạng thái rỗng. |
| Chi tiết sách | Bìa, metadata, mô tả, vị trí kệ, số bản còn. Khối “Tóm tắt AI” kèm nguồn nếu có, giữ mô tả gốc khi thiếu nguồn hoặc dịch vụ lỗi. Hiển thị sách liên quan hoặc gợi ý còn bản. |
| Sách đang mượn và nhắc hạn | Xếp phiếu quá hạn, sắp đến hạn rồi các phiếu còn lại. Hiện ngày mượn, hạn trả và thông báo. Với gia hạn, hiển thị điều kiện hoặc hướng dẫn liên hệ quầy để thủ thư xử lý. |
| Lịch sử và cá nhân hóa | Hiện ngày trả, hạn ban đầu và trạng thái đã trả. Công tắc “Cá nhân hóa gợi ý” mặc định tắt. Khi tắt hoặc thiếu lịch sử, hiển thị danh sách phổ biến nếu có. |

## Màn hình thủ thư

| Màn hình | Thành phần và tương tác |
|---|---|
| Quầy mượn trả | Tab “Mượn sách” và “Trả sách”. Nhập/quét mã thẻ và mã vạch, kiểm tình trạng thẻ, hạn mức và bản sẵn. Xác nhận mượn với ngày phải trả. Khi trả, chọn tình trạng bản, báo trả trễ nếu có và xác nhận kết quả. |
| Danh mục và bản sao | Bảng đầu sách có tìm kiếm, lọc, thêm/sửa và ngừng lưu hành. Màn chi tiết liệt kê mã vạch, vị trí kệ, trạng thái từng bản và số bản sẵn. Hiện lý do nếu còn bản đang mượn khi yêu cầu ngừng lưu hành. |
| Độc giả và thẻ | Tìm theo mã thẻ hoặc tên. Cấp/sửa thẻ, khóa/mở thẻ và kiểm hạn. Hồ sơ hiển thị phiếu mở và lịch sử liên quan. Thẻ khóa hoặc hết hạn vẫn cho nhận trả. |
| Theo dõi lưu thông | Các bộ lọc “Đang mượn”, “Đến hạn hôm nay”, “Quá hạn” và “Đã trả”. Hàng hiển thị người mượn, sách, hạn và trạng thái. Chi tiết phiếu cho gia hạn khi hợp lệ. Khi bị chặn, giải thích ngay cạnh thao tác. |

## Luồng mẫu cho Google Stitch

Tạo bản mẫu desktop 1440 px và điện thoại 390 px. Nối các nút và liên kết thành hai luồng. Dùng cùng hệ màu, font và thành phần ở cả hai vai trò.

1. **Độc giả.** Danh mục → tìm theo mô tả → chi tiết sách → mở tóm tắt có nguồn → xem hạn trả. Tạo thêm biến thể tìm theo từ khóa khi AI gián đoạn.
2. **Thủ thư.** Quầy mượn → kiểm thẻ và bản sách → xác nhận phiếu → theo dõi lưu thông → nhận trả. Tạo thêm biến thể thẻ khóa và bản sách đã được mượn. Trong dữ liệu mẫu, mỗi thẻ giữ tối đa 3 phiếu mở, hạn mượn 14 ngày và gia hạn tối đa một lần thêm 7 ngày khi đủ điều kiện.

Trong giao diện, các chức năng AI xuất hiện ngay tại tác vụ của người đọc. React gửi yêu cầu qua API Spring Boot. FastAPI xử lý AI phía sau Spring Boot. Lỗi AI chỉ ảnh hưởng vùng tìm theo mô tả, tóm tắt hoặc gợi ý.
