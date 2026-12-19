# Ca cần điều trị: không xác nhận hồi phục khi chưa có phác đồ

## Quy tắc BE

- Khi khám bằng `POST /api/v1/medical/cases/action`, FE gửi `requiresTreatment: true` cho “Cần điều trị”, `false` cho “Tiếp tục theo dõi”. BE lưu kết luận riêng, không lấy chữ trong chẩn đoán để suy đoán.
- Ca đã kết luận cần điều trị phải có ít nhất một phác đồ **thuộc chính ca đó** ở trạng thái `COMPLETED` trước khi xác nhận hồi phục. Chỉ tạo phác đồ nhưng chưa điều trị xong vẫn chưa được xác nhận.
- Phác đồ chỉ `CANCELLED`/`SUPERSEDED` không được tính là đã hoàn tất điều trị. Không dùng phác đồ của ca cũ để mở cổng ca mới.
- Vẫn giữ điều kiện cũ: không còn phác đồ đang mở trên ngựa. API hồi phục là `PUT /api/v1/medical/cases/{caseRef}/recover`.
- API đóng ca trực tiếp và đổi kết luận sang “Tiếp tục theo dõi” cũng không cho bỏ qua yêu cầu hoàn tất điều trị đã ghi nhận.
- Xác nhận hồi phục vẫn độc lập với thanh toán: hoàn tất điều trị thì có thể xác nhận dù còn nợ; ngựa chỉ mở khóa sau khi đủ cả điều kiện y tế và tài chính. Ngoại lệ cấp cứu chỉ bỏ chờ tiền trước cấp thuốc, không bỏ kiểm tra trước mở khóa.
- Ca/khóa theo dõi không có kết luận cần điều trị vẫn giữ luồng hiện có; không buộc tạo phác đồ cho mọi lần khóa.

## FE cần sửa

DTO danh sách ca khám thêm `requiresTreatment` (boolean). FE cần:

1. Sau “Lưu & chuyển lập phác đồ”, lấy lại DTO; nếu `requiresTreatment=true`, ưu tiên nút “Tạo phác đồ điều trị”.
2. Đọc các phác đồ của ca qua `GET /api/v1/medical/cases/{caseRef}/summary` (`data.protocols`). Nếu chưa có phác đồ `COMPLETED`, ẩn hoặc vô hiệu hóa nút “Xác nhận hồi phục”, ghi “Cần lập và hoàn thành phác đồ điều trị trước”. Đồng thời không cho xác nhận khi còn phác đồ đang mở; BE sẽ kiểm tra lại toàn bộ điều kiện khi gửi.
3. Không chỉ kiểm tra `horse.isLocked` hay số lượng phác đồ > 0 để bật nút. Phải kiểm tra trạng thái hoàn tất, đúng `caseId` của ca.
4. Khi BE trả 409, hiển thị `message`, giữ trạng thái màn hình và tải lại dữ liệu. Không tự chuyển ca sang `CLOSED` hoặc ngựa sang đã mở khóa.
5. Không yêu cầu trả tiền xong mới bật xác nhận hồi phục nếu phác đồ đã hoàn tất. Sau xác nhận mà còn nợ, hiển thị đã hồi phục/chờ hoàn tất tài chính; vẫn khóa huấn luyện.

Không thay đổi body API hồi phục: `{ "outcome": "Kết luận hồi phục từ 5 ký tự" }`.

## Triển khai và dữ liệu cũ

Chạy `src/main/resources/db/vet_case_requires_treatment.sql` trên đúng SQL Server/database sau khi sao lưu, **trước khi deploy BE**. Script thêm cột nullable `Vet_Cases.requires_treatment`, có thể chạy lại; không tự chạy bởi ứng dụng.

Các ca cũ chưa lưu cờ được nhận diện bảo thủ: `MONITORING`, đã có bác sĩ khám, ngựa đang khóa tập. Những ca này được xem là cần điều trị; cần bác sĩ đối chiếu nếu thực tế chỉ theo dõi. Không sửa/xóa kết luận lịch sử của ca đã đóng và không tự mở lại các ca đã bị đóng sai trước bản sửa.

## Nghiệm thu

- Cần điều trị + chưa có phác đồ: xác nhận hồi phục/đóng ca trả 409, giữ nguyên khóa.
- Cần điều trị + phác đồ đang chạy hoặc chỉ có bản hủy/thay thế: vẫn chặn.
- Có phác đồ hoàn tất của ca khác: không được dùng để xác nhận ca hiện tại.
- Hoàn tất phác đồ đúng ca + còn nợ: xác nhận hồi phục được, chưa mở khóa; thanh toán đủ mới xét mở khóa.
- Không cần điều trị: giữ chức năng đóng ca theo dõi và thông báo như trước.
