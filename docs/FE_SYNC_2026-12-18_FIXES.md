# Xử lý lỗi ngày 18/12/2026

Nguồn là “Fix lỗi 18_12.docx”, gồm 9 yêu cầu và 10 ảnh. Tài liệu này đối chiếu mã BE hiện tại và hướng dẫn tích hợp FE.

## Danh sách xử lý

| Mục | Yêu cầu | Kết quả BE và việc FE cần làm |
| --- | --- | --- |
| 1 | Sửa trực tiếp hồ sơ bằng edit hoặc biểu tượng | FE đưa biểu tượng sửa cạnh trường được phép sửa, mở ô nhập tại chỗ và lưu bằng API hồ sơ hiện có. Ảnh 1–2 yêu cầu đổi cách trình bày. |
| 2 | Báo trễ sau 45 phút chưa hoàn thành | BE đã sửa cảnh báo cùng ngày cho buổi còn mở. FE dùng late, lateMinutes để hiển thị dấu trễ ngay trên lịch. |
| 3 | Hiện tên HLV trưởng trong giáo án | BE thêm headTrainerId và headTrainerName cho danh sách và chi tiết giáo án. FE thêm cột hoặc dòng tên HLV. |
| 4 | Bỏ bắt buộc số lô, hạn dùng, chứng từ hoặc tự điền | BE nhập kho thủ công đã hỗ trợ bỏ trống các trường này với RECEIVE. FE bỏ required tương ứng. Điều chỉnh và hủy hàng vẫn cần lý do. |
| 5 | Đơn vị thuốc dùng viên/lọ | BE đã trả unit từ danh mục và kê đơn theo unit đó. FE hiển thị đúng đơn vị. Chưa thể tự đổi dữ liệu ml/g thành viên/lọ khi chưa có quy cách đóng gói và hệ số quy đổi. |
| 6 | Thời gian gần hiện tại xếp trước | Danh sách giáo án BE mặc định sắp startDate giảm dần, sau đó planId giảm dần. FE giữ thứ tự phân trang BE và bỏ cách sắp riêng theo ID tăng dần. |
| 7 | Các chỉ số phiên phải được ghi nhận | FE bỏ checkbox cho phép bỏ qua nhịp tim, tốc độ và thời gian hồi phục. Hai API nhập số đo đã bắt buộc nhịp tim và tốc độ, thời gian hồi phục do BE tính khi có quá trình hồi phục. |
| 8 | Kho không có chuông khi bác sĩ lập phác đồ | BE đã gửi PROTOCOL_STOCK cho các tài khoản Warehouse Manager đang hoạt động sau khi lưu phác đồ và khi tạo phiên bản thay thế. FE tải lại chuông và hiển thị đầy đủ nội dung. |
| 9 | Làm nổi bật thực đơn dinh dưỡng | FE làm rõ thẻ thực đơn và nút Lên thực đơn tại hồ sơ ngựa theo ảnh 10, đồng thời giữ kiểm tra quyền lập thực đơn. |

## Cảnh báo trễ buổi tập

Mốc trễ được hiểu theo giờ buổi tập đã phân công, tương ứng ví dụ 10 giờ trong tài liệu. Sau 10:45, nếu phiên chưa kết thúc, trường late là true. lateMinutes là số phút trễ sau mốc 45 phút, làm tròn lên. Tại đúng 10:45, late là false.

Các trạng thái được xét gồm PENDING, CONFIRMED, IN_PROGRESS và PAUSED_PENDING_TRAINER. COMPLETED, CANCELLED, STOPPED và WAITING_VET không bị xét là buổi trễ cần hoàn tất.

Thông tin được trả trên lịch của nhân viên, chi tiết phiên, các phiên trong chi tiết giáo án và tổng quan hôm nay của quản lý. Các API liên quan gồm GET /api/v1/training-sessions/my-schedule, GET /api/v1/training-plans/{planId} và GET /api/v1/training-plans/manager-today. Đường thao tác phiên như start/readings cũng trả lại DTO có cờ trễ.

BE giữ trạng thái nghiệp vụ của phiên. FE hiển thị nhãn “Trễ” cạnh trạng thái, tránh đổi giá trị status gửi về BE. Khi phiên hoàn tất, cờ late trở về false, ghi chú thông báo trễ đã gửi vẫn giữ trong lịch sử.

Tác vụ kiểm tra chạy cùng chu kỳ kích hoạt giáo án, mặc định mỗi 5 phút, sau độ trễ khởi động mặc định 30 giây. Chuông gửi cho quản lý và chủ ngựa một lần cho mỗi phiên, có ghi chú “Đã báo trễ”. Email gửi quản lý nếu có địa chỉ nhận. Chuông có thể đến sau mốc trễ trong vòng một chu kỳ kiểm tra.

## Tên HLV và thứ tự giáo án

GET /api/v1/training-plans và GET /api/v1/training-plans/{planId} có thêm headTrainerId, headTrainerName, lấy từ HLV đứng tên giáo án. Nếu dữ liệu cũ thiếu liên kết, giá trị có thể null.

Thứ tự ngày bắt đầu mới nhất lên trước được chọn dựa trên bảng ngày 17–18/12 trong ảnh 7. Những giáo án có cùng ngày sắp theo planId giảm dần. Đây là thứ tự ngày giảm dần, bao gồm cả giáo án có ngày tương lai.

## Nhập kho và đơn vị thuốc

POST /api/v1/inventory/stock-movements dùng movementType=RECEIVE đã hỗ trợ lotNo, expiryDate, note để trống. lotNo được BE sinh dạng AUTO-yyMMdd-HHmmssSSS, thêm hậu tố nếu trùng trong cùng mặt hàng. expiryDate và note có thể null.

FE gửi expiryDate dạng ngày ISO yyyy-MM-dd nếu người dùng cung cấp hạn thực tế. Không tự tạo hạn dùng tùy ý. Việc không nhập hạn chỉ biểu thị chưa có thông tin, không biểu thị hàng có hạn dùng vô thời hạn.

Với movementType=ADJUST hoặc DISPOSE, lý do note vẫn bắt buộc để truy vết điều chỉnh hoặc hủy hàng.

Trước khi đổi thuốc từ ml/g sang lọ/viên, cần quy định một lọ chứa bao nhiêu ml hoặc một viên tương ứng bao nhiêu đơn vị. Phải quy đổi đồng bộ tồn kho, lô, giá, lượng đã giữ, số lượng thuốc trong phác đồ và số lượng đã sử dụng. Chỉ đổi nhãn sẽ làm sai dữ liệu.

FE dùng trường unit hiện có của danh mục, tồn kho và chi tiết phác đồ. Khi tạo thuốc mới có đơn vị viên/lọ, nhập dữ liệu theo chính đơn vị được chọn. Các vật tư và thức ăn vẫn có đơn vị phù hợp riêng.

## Chỉ số phiên tập

POST /api/v1/training-sessions/{sessionId}/readings bắt buộc heartRate và speedKmh. POST /api/v1/training-sessions/{sessionId}/recovery bắt buộc nhịp tim hồi phục. Trong mô phỏng, recoveryDurationSeconds được BE tính từ lúc bắt đầu hồi phục đến khi trở về ngưỡng an toàn. Phiên không có đợt hồi phục có thể có giá trị null.

Các checkbox trong form phân công ở ảnh 8 là cách trình bày FE, DTO phân công BE không có lựa chọn tắt các chỉ số. FE thay chúng bằng danh sách chỉ số bắt buộc hoặc chỉ dẫn tĩnh, rồi ghi nhận số đo qua API trong phiên.

## Thông báo phác đồ

Khi bác sĩ gửi phác đồ hoặc phiên bản mới, thông báo PROTOCOL_STOCK chứa mã phác đồ, bác sĩ, ngựa và chẩn đoán. Link hiện là /warehouse. FE có thể ánh xạ purpose này sang trang “Thuốc theo phác đồ” và tải lại danh sách chờ kiểm tồn.

Thông báo cho mọi Warehouse Manager đang hoạt động, với userId của từng tài khoản. Chưa có tài khoản kho hoạt động thì chưa có người nhận. Việc bác sĩ lưu không thành công sẽ không tạo thông báo của phác đồ đó.

## Triển khai

Các sửa trong tác vụ này không cần thêm cột database. Chưa push, deploy hoặc đổi dữ liệu đơn vị trên database đang chạy. File sửa cấu trúc Task_Material_Usage từ lỗi khóa tập trước đó là tác vụ database riêng, cần chạy trên đúng database nếu còn thiếu bảng.

## Kiểm thử

Maven test hoàn tất với 309 test đạt, không lỗi hoặc bỏ qua. Test mới kiểm tra mốc 45 phút của các trạng thái, không báo phiên đã kết thúc hoặc chờ bác sĩ, thông báo trễ một lần, tên HLV trong giáo án và chuông kho cho cả phác đồ mới lẫn phiên bản thay thế.
