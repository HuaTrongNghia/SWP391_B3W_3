# Phiếu thức ăn theo ngày và các dòng chờ kho

Ảnh sự cố thể hiện công việc ngày 18/12, trong khi kho chỉ có phiếu ngày 19/12. Code BE trước khi sửa bỏ các bữa có giờ hẹn đã qua khi lập thực đơn hoặc cấp phát. FE đang tự dựng các dòng cho ăn từ thực đơn dù API công việc chưa có việc tương ứng, dẫn đến trạng thái chờ kho cho những bữa không có phiếu.

## BE đã sửa

- Bữa đã tới giờ vẫn được lập phiếu và giao việc trong thời hạn cho ăn hiện có, mặc định 90 phút. Ví dụ bữa 17:00 vẫn có thể thực hiện lúc 17:20, hết hạn sau 18:30.
- Phiếu hôm nay chỉ tính các bữa còn thời hạn. Phiếu ngày mai vẫn lấy các bữa ngày mai.
- Chỉ giao việc sau khi đã cấp phiếu đúng thực đơn và đúng ngày. Không dùng phiếu ngày mai cho hôm nay.
- BE kiểm tra bổ sung phiếu hôm nay còn thiếu mỗi 5 phút, bắt đầu sau 30 giây khởi động. Nếu còn bữa hợp lệ, tạo phiếu chờ cấp và báo kho. Không tạo phiếu mới khi đã có phiếu còn hiệu lực của ngày đó, không tự trừ tồn.
- Khi tạo phiếu, BE khóa ngựa để tránh tạo trùng khi job và người dùng thao tác cùng lúc.

## API lập bổ sung

POST /api/v1/inventory/nutrition-requests/{planId}/{date}/prepare

Chỉ Warehouse Manager được gọi. date có dạng yyyy-MM-dd, nhận hôm nay hoặc ngày mai và thực đơn đang có hiệu lực. Không có body. API trả ApiResponse.data là phiếu của ngày đó, tương tự phần tử API danh sách.

Nếu đã có phiếu, trả lại phiếu hiện có. Nếu chưa có, tạo từ các bữa còn thời hạn. Nếu không còn bữa hợp lệ, trả HTTP 400 kèm lý do. API không thực hiện cấp phát.

Sau khi lập phiếu, kho tiếp tục dùng PUT /api/v1/inventory/nutrition-requests/{planId}/{date}/issue. FE tải lại cả danh sách phiếu và công việc của Groom.

## FE cần điều chỉnh

1. Không gán mọi bữa của thực đơn thành việc TODO và PENDING_STOCK chỉ vì chưa có việc từ BE. API /care-tasks/my-tasks là nguồn các công việc thật. Các dòng dự kiến từ thực đơn cần tách khỏi công việc đã được giao.
2. Bữa đã quá thời hạn hiển thị “Đã hết thời hạn thực hiện”, tránh hiện “Chờ kho cấp” và checkbox thao tác. Bữa chưa có phiếu có thể hiện “Chưa có phiếu cấp ngày này”.
3. So khớp theo planId và ngày sử dụng yyyy-MM-dd. Ngày giờ requestedAt hoặc issuedAt là thời điểm lập/cấp phiếu, không thay thế ngày sử dụng date.
4. Ở kho, cho chọn thực đơn đang áp dụng và “Lập phiếu còn thiếu” để gọi API prepare. Kiểm tra các tab pending, issued, cancelled theo cùng ngày.
5. Sau khi kho cấp, tải lại công việc Groom thay vì chỉ đổi supplyStatus của dòng dự kiến. Dùng taskId thật từ API để xác nhận hoàn thành.

Thời hạn hiện có do app.nutrition.feed-expire-minutes điều khiển. Với bữa đã hết hạn, không lập phiếu hoặc phục hồi công việc để cho ăn bù tự động.

## Trạng thái

Bản sửa ở source local, chưa push/deploy và chưa thay đổi dữ liệu đang chạy. Sau khi triển khai, phiếu còn thiếu có thể được bổ sung tự động nếu ngày hiện tại còn bữa trong hạn. Các bữa ngày cũ không được hồi tố.

Kiểm chứng local đạt 327/327 test. Các test mới kiểm tra cửa sổ 90 phút, phiếu đúng ngày, việc tạo sau giờ ăn, chặn giao việc chưa cấp, bổ sung phiếu và không tạo lại phiếu đã có.
