# Đối chiếu lỗi ngày 17/12/2026

Nguồn là file “Fix lỗi 17_12.docx”, gồm ghi chú và 13 ảnh minh họa. Các sửa BE được kiểm tra trên mã nguồn tại máy.

## Bảng xử lý

| Mục | Yêu cầu | Phần xử lý |
| --- | --- | --- |
| 1 | Xóa phần lịch tiêm phòng, tẩy giun | Ảnh 1 khoanh phần giới thiệu bác sĩ ở trang công khai. FE bỏ thẻ “Lịch tiêm phòng, tẩy giun” tại phần đó. |
| 2 | Hiển thị cùng lúc các lỗi tài khoản | BE gom lỗi trùng username, email, phone khi đăng ký chủ và tạo nhân viên. FE hiển thị toàn bộ message hoặc các trường trong data. Lỗi định dạng cũng được ghép đầy đủ trong message. |
| 3 | Bỏ phần đổi mật khẩu bị lặp | FE bỏ liên kết tại khối bảo mật hồ sơ hoặc đưa form đổi mật khẩu vào khoảng trống theo ảnh 3–4. |
| 4 | Thu gọn hồ sơ đăng ký ngựa | FE mặc định hiện hàng tóm tắt. Nút “Chi tiết” mở checklist, tệp và diễn biến. |
| 5 | Phân HLV ngay sau khi cấp chuồng | Dùng API phân HLV hiện có sau khi duyệt thành công. Chi tiết bên dưới. |
| 6 | Dùng email thật cho quản lý | Cần địa chỉ email thật được xác nhận. Tài liệu chỉ có admin@horsetrack.local, chưa đủ dữ liệu để thay. |
| 7 | Chỉ để một bảng số liệu | FE gộp bảng “9 đoạn đường” và bảng chỉ số bên phải theo ảnh 8. |
| 8 | Đưa bảng mô phỏng sang bên phải | FE bố trí sân mô phỏng vào phần trống sau khi gộp các bảng. |
| 9 | Làm rõ nút kết thúc | FE đổi dòng “Kết thúc phiên” thành button, có disabled và lý do chặn. |
| 10 | Màu trạng thái hoàn thành | FE hiển thị nhãn COMPLETED màu xanh lá theo ảnh 10. |
| 11 | Bỏ mã phiên hiển thị | FE bỏ dòng số phiên 9, 10 trên lịch, giữ sessionId trong dữ liệu gọi API. |
| 12 | Demo HLV không xác nhận sau 10 phút | BE thêm API demo bên dưới. FE thêm nút cho phiên chờ HLV có cảnh báo UNSEEN. |
| 13 | Chặn kết thúc khi chưa đủ cự ly | BE chặn ở luồng execute cho phiên mô phỏng. FE khóa nút theo trạng thái và cự ly thực từ BE. |
| 14 | Ẩn Demo hồi phục khi đã chạy đủ | FE ẩn cả hai nút demo vượt ngưỡng và hồi phục khi đủ cự ly hoặc phiên đã kết thúc. |

## Hiển thị nhiều lỗi

POST /api/v1/auth/staff/create và POST /api/v1/auth/register-owner trả HTTP 400 khi có trường trùng. Ví dụ JSON trả về có các trường sau.

    {
      "success": false,
      "message": "Tên đăng nhập đã tồn tại. Email đã được sử dụng. Số điện thoại đã được sử dụng.",
      "data": {
        "username": "Tên đăng nhập đã tồn tại.",
        "email": "Email đã được sử dụng.",
        "phone": "Số điện thoại đã được sử dụng."
      }
    }

FE lấy đầy đủ message để báo đầu form hoặc đưa từng khóa data về trường tương ứng. Tránh chỉ lấy Object.values(data)[0].

Trên hai form tạo tài khoản, BE gom cả lỗi định dạng và lỗi trùng dữ liệu trong cùng phản hồi. Ví dụ mật khẩu quá ngắn, tên đăng nhập trùng và số điện thoại trùng được báo cùng lúc. Các lỗi cần truy vấn dịch vụ ngoài như khả năng nhận thư vẫn kiểm tra sau khi các trường đầu vào hợp lệ.

## Chặn kết thúc phiên

PUT /api/v1/training-sessions/{sessionId}/execute với status COMPLETED kiểm tra phiên mô phỏng đang IN_PROGRESS, đã có số đo SESSION và distanceCoveredM lớn hơn hoặc bằng totalDistanceM dương. Phiên chờ HLV hoặc đang hồi phục cũng chưa được hoàn tất.

FE khóa nút nếu chưa đạt điều kiện và hiển thị lý do. Dùng số distanceCoveredM và totalDistanceM từ BE, tránh so sánh chuỗi cự ly đã làm tròn trên giao diện. Sau hồi phục hoặc HLV điều chỉnh, vẫn cần chạy đủ cự ly.

Khi đủ cự ly, FE dừng bộ phát số đo demo và ẩn “Demo vượt ngưỡng”, “Demo hồi phục”. Khi COMPLETED, STOPPED, CANCELLED hoặc WAITING_VET cũng ẩn các nút đó. Phiên nhập tay vẫn dùng kiểm tra số đoạn hiện có.

## Demo quá hạn HLV

Đặt biến môi trường BE TRAINING_DEMO_ENABLED=true rồi khởi động lại để sử dụng. Mặc định false để tránh demo làm thay đổi hạn phản hồi trên môi trường vận hành.

PUT /api/v1/training-sessions/{sessionId}/demo-trainer-timeout không có body, sử dụng Bearer token của Groom.

Chỉ nhân viên chuồng được giao phiên được gọi trên phiên mô phỏng PAUSED_PENDING_TRAINER, còn cảnh báo UNSEEN và ngựa chưa khóa y tế. API lùi pausedAt để thời hạn phản hồi đã qua, ghi Audit Log, giữ cự ly và trạng thái cảnh báo.

Sau HTTP 200, FE tải lại lịch/chi tiết để lấy trainerDeadline, trainerOverdue và canGroomStop. Hiển thị nút gửi bác sĩ theo canGroomStop, dùng API groom-stop hiện có để nhập mức độ và mô tả. Demo không tự lập ca hay dừng phiên.

Nếu hết cảnh báo chưa xác nhận, API trả 409. Nếu demo chưa được bật, người gọi không có quyền hoặc không được giao phiên, trả 403. FE có thể ẩn nút khi môi trường chưa bật.

## Phân HLV sau khi duyệt ngựa

1. Gọi PUT /api/v1/horses/{horseId}/approve như hiện tại, có stallId và checklist.
2. Khi thành công, mở bước chọn HLV và gọi PUT /api/v1/horses/{horseId}/assign-trainer với body {"trainerId": 5}.
3. Nếu phân HLV thất bại, giữ thông báo ngựa đã được duyệt và cho chọn lại HLV. Đây là hai giao dịch riêng.
4. Trang phân quyền tiếp tục hỗ trợ thay đổi HLV. Các kiểm tra tài khoản xác nhận, tối đa 5 ngựa và giáo án mở vẫn áp dụng.

## Email quản lý

Quản lý cần hộp thư thật mà mình truy cập được để nhận OTP. Email đó phải chưa thuộc tài khoản khác. Cần địa chỉ được xác nhận trước khi cập nhật database để bảo đảm đúng người nhận mã khôi phục.

## Phạm vi và kiểm chứng

Chưa cập nhật email quản lý, chưa push hoặc deploy trong tác vụ này. Các sửa BE không cần thay đổi schema database.

Maven test offline hoàn tất thành công. Bộ kiểm thử kiểm tra cả lỗi định dạng và nhiều trường trùng trong hai form tạo tài khoản, cự ly kết thúc sau hồi phục, phiên đã kết thúc, quyền demo và trường hợp HLV đã xác nhận cảnh báo.
