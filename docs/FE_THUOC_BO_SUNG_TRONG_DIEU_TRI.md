# Đồng bộ FE: thuốc bổ sung trong lúc điều trị

## Luồng đã sửa ở BE

1. Bác sĩ tạo yêu cầu bổ sung cho một giai đoạn đã cấp thuốc, còn trong thời gian điều trị và chưa hoàn thành. BE tạo `PENDING_REVIEW`, gửi chuông cho các tài khoản `Warehouse Manager` đang hoạt động. Chưa giữ hàng, chưa lập hóa đơn.
2. Kho xem yêu cầu, chọn duyệt hoặc báo thiếu. Duyệt là duyệt **toàn bộ các yêu cầu bổ sung đang chờ/đang thiếu của phác đồ**. BE khóa tồn kho, cộng gộp lượng cần theo từng thuốc rồi kiểm tra đủ toàn bộ trước khi giữ hàng và lập hóa đơn.
3. Nếu thiếu một thuốc: HTTP **409**, không duyệt một phần, không lập hóa đơn của đợt này. Yêu cầu vẫn giữ trạng thái cũ. Kho dùng nút “Báo thiếu cho bác sĩ” để gửi lý do.
4. Báo thiếu thành công: yêu cầu chuyển `SHORT`, bác sĩ nhận chuông kèm nội dung kho phản hồi; chưa có hóa đơn.
5. Bác sĩ có thể sửa thuốc, lượng và liều dùng của yêu cầu `PENDING_REVIEW` hoặc `SHORT`. Yêu cầu cũ chuyển `RELEASED`; yêu cầu thay thế có **holdId mới**, trở về `PENDING_REVIEW`, kho nhận chuông mới. Chỉ trừ phần bổ sung cũ khỏi dòng thuốc, giữ thuốc gốc và các giai đoạn khác.
6. Khi thực sự đủ hàng, kho duyệt lại: `HELD`, giữ đủ thuốc và lập hóa đơn bổ sung đúng giai đoạn (thuốc có đơn giá 0 không sinh hóa đơn). Chủ ngựa thanh toán rồi kho cấp: `ISSUED`. Quy tắc cấp cứu bỏ qua chờ thanh toán hiện có được giữ nguyên, nhưng vẫn phải duyệt và có đủ thuốc.

Việc nhập hàng không tự duyệt yêu cầu bổ sung đang thiếu. Không cho sửa yêu cầu đã `HELD`/`ISSUED` qua API sửa này, vì đã liên quan đến hóa đơn/cấp thuốc.

## API

Các API giữ cơ chế Bearer token hiện có và trả `ApiResponse<TreatmentProtocolDTO>`. Ví dụ bên dưới dùng prefix `/api/v1`.

| Chức năng | Role | Method và đường dẫn |
|---|---|---|
| Tạo yêu cầu bổ sung (API cũ, thêm chuông) | Veterinarian | `POST /api/v1/medical-management/protocols/{protocolId}/items` |
| Duyệt toàn bộ thuốc bổ sung chờ xử lý | Warehouse Manager | `PUT /api/v1/inventory/protocols/{protocolId}/supplements/review` |
| Báo thiếu cho bác sĩ (mới) | Warehouse Manager | `PUT /api/v1/inventory/protocols/{protocolId}/supplements/{holdId}/shortage` |
| Sửa yêu cầu chưa duyệt (mới) | Veterinarian | `PUT /api/v1/medical-management/protocols/{protocolId}/supplements/{holdId}` |
| Xem chi tiết ở kho | Warehouse Manager | `GET /api/v1/inventory/protocols/{protocolId}` |
| Cấp bổ sung sau duyệt/thanh toán | Warehouse Manager | `PUT /api/v1/inventory/protocols/{protocolId}/dispense` với body bỏ trống hoặc `{}` |

### Tạo/sửa yêu cầu

```json
{
  "phaseNo": 1,
  "itemId": 12,
  "quantity": 2,
  "dosage": "1 chai/ngày",
  "reason": "Điều chỉnh thuốc bổ sung do kho thiếu"
}
```

- `phaseNo`, `itemId`, `quantity`, `reason` bắt buộc. Số lượng 0.01–100000; lý do 5–500 ký tự; liều tối đa 100 ký tự.
- Khi sửa: gửi **toàn bộ lượng bổ sung mong muốn thay thế**, không gửi phần chênh lệch; giữ `phaseNo` của yêu cầu cũ. Có thể đổi `itemId`.
- Liều bổ sung được trả riêng trong `stockAnswer[].supplementDosage`; không lấy liều của dòng thuốc gốc làm liều bổ sung.
- Sau sửa thành công: dùng DTO mới hoặc tải lại chi tiết, thay `holdId` cũ bằng yêu cầu đang `PENDING_REVIEW`. `RELEASED` chỉ hiển thị trong lịch sử.
- Không dùng chức năng tạo phiên bản mới của toàn bộ phác đồ để sửa một yêu cầu bổ sung chưa duyệt.

### Báo thiếu

```json
{
  "note": "Kho chỉ còn 1 chai, đề nghị bác sĩ điều chỉnh thuốc hoặc số lượng."
}
```

`note` bắt buộc, sau bỏ khoảng trắng hai đầu phải dài 5–500 ký tự. API kiểm tra tồn kho thực tế; nếu đã đủ hoặc yêu cầu đã duyệt thì báo xung đột, không chuyển sai về thiếu.

### Duyệt

Không cần body. Khi HTTP 409, hiển thị `message` từ BE, giữ màn hình và cho kho báo thiếu/tải lại. Không hiển thị toast “đã duyệt”, không tự đổi trạng thái hoặc yêu cầu chủ ngựa thanh toán khi API lỗi. Chỉ xử lý thành công sau response 2xx.

BE tính **khả dụng = tồn kho − lượng đang giữ**, không dựa trên tồn kho tổng, số lượng dự kiến nhập hoặc `qtyAvailable` cũ trên màn hình.

## Các trường DTO FE cần dùng

Các trường cũ được giữ; bổ sung:

| Trường | Ý nghĩa |
|---|---|
| `pendingSupplement` | Phác đồ đang điều trị còn yêu cầu bổ sung `PENDING_REVIEW`/`SHORT`/`HELD`. Bao gồm yêu cầu chờ duyệt, không chỉ đã giữ hàng. |
| `pendingSupplementReview` | Có yêu cầu cần kho xem xét (`PENDING_REVIEW` hoặc `SHORT`). |
| `supplementShortage` | Có yêu cầu bổ sung được báo thiếu (`SHORT`). |
| `stockAnswer[].supplement` | Phân biệt yêu cầu bổ sung với thuốc gốc. |
| `stockAnswer[].holdId` | ID dùng cho API báo thiếu/sửa. Không dùng `itemId` hoặc `protocolItemId` thay thế. |
| `stockAnswer[].supplementPhaseNo` | Giai đoạn của yêu cầu; có thể null với dữ liệu cũ. |
| `stockAnswer[].canReviseSupplement` | Trạng thái cho phép đề nghị sửa; BE vẫn kiểm tra lại giai đoạn/thời gian khi submit. |
| `stockAnswer[].supplementReason` | Lý do bác sĩ yêu cầu. |
| `stockAnswer[].supplementDosage` | Liều dùng riêng của phần bổ sung. |
| `stockAnswer[].supplementReviewNote` | Phản hồi gần nhất của kho. |

Màn hình kho cần giữ các phác đồ `IN_TREATMENT` có `pendingSupplementReview=true` trong danh sách xử lý. Khi xem chi tiết, lọc `stockAnswer` theo `supplement=true` và trạng thái; không trộn với giữ hàng thuốc gốc của giai đoạn sau. Các trường số lượng/trạng thái sẵn có vẫn dùng như trước.

Màn hình bác sĩ: hiển thị thuốc bổ sung, lượng, liều, giai đoạn, lý do và phản hồi kho; thêm nút “Điều chỉnh yêu cầu” trên dòng `canReviseSupplement=true`. Khi `HELD`/`ISSUED`/`RELEASED` thì ẩn nút sửa.

Các mã `SUPPLEMENT_*` là ghi chú nội bộ BE để liên kết yêu cầu với giai đoạn, đã được loại khỏi `progressNotes` công khai; FE không cần phân tích chuỗi ghi chú.

## Chuông

| purpose | Người nhận | Nội dung |
|---|---|---|
| `PROTOCOL_SUPPLEMENT_REQUEST` | Các Warehouse Manager đang hoạt động | Yêu cầu mới hoặc yêu cầu thay thế sau bác sĩ sửa; tên thuốc, lượng, giai đoạn, lý do. |
| `PROTOCOL_SUPPLEMENT_SHORTAGE` | Bác sĩ phụ trách phác đồ | Kho báo thiếu và nội dung đề nghị điều chỉnh. |
| `PROTOCOL_SUPPLEMENT_APPROVED` | Bác sĩ phụ trách phác đồ | Kho đã giữ đủ và duyệt thuốc bổ sung. |

Link trả về hiện là `/warehouse` hoặc `/vet`. FE cần đọc/hiển thị đầy đủ `message` bằng luồng chuông hiện có, làm mới danh sách và chi tiết sau thao tác. Muốn mở thẳng tab/chi tiết từ chuông thì FE cần nối route phù hợp của mình.

## Dữ liệu cũ và triển khai

- Không cần thêm cột/bảng SQL cho bản sửa này: dùng Stock_Holds và nhật ký hệ thống hiện có.
- Yêu cầu cũ chưa lưu giai đoạn chỉ được tự xử lý nếu thuốc xác định được duy nhất một giai đoạn. Nếu cùng thuốc có ở nhiều giai đoạn, BE trả 409 và yêu cầu đối chiếu dữ liệu cũ; không tự chọn giai đoạn để tránh tính sai hóa đơn. Không xóa lịch sử hoặc cập nhật trực tiếp hold sang `HELD` để bỏ qua kiểm tra.
- Hóa đơn sai đã phát sinh từ bản cũ không tự bị xóa/hoàn tiền trong bản sửa. Cần đối chiếu riêng theo từng hóa đơn.
- Cần triển khai BE mới và FE nối các nút/trường nêu trên trước khi thử end-to-end.

## Kịch bản nghiệm thu

1. Bác sĩ thêm thuốc → kho nhận chuông, thấy `PENDING_REVIEW`; chủ ngựa chưa có hóa đơn bổ sung.
2. Kho có 1, yêu cầu 2 → duyệt trả 409; không giữ hàng, không hóa đơn. Hai yêu cầu cùng thuốc cần 2+2 mà chỉ còn 3 cũng phải bị chặn toàn bộ.
3. Kho báo thiếu → bác sĩ nhận chuông, đọc được ghi chú; sửa đổi thuốc/lượng/liều → yêu cầu cũ `RELEASED`, yêu cầu mới chờ duyệt và kho nhận chuông.
4. Nhập thêm hàng → yêu cầu thiếu vẫn chờ duyệt; không cho cấp trực tiếp để bỏ qua hóa đơn.
5. Đủ toàn bộ → duyệt thành công, giữ đủ hàng, lập hóa đơn đúng giai đoạn. Duyệt lại không lập trùng cho yêu cầu đã duyệt.
6. Chưa thanh toán → chưa cấp bổ sung (trừ cấp cứu); thanh toán xong → cấp thành công, trạng thái `ISSUED`.
7. Không sửa được yêu cầu đã duyệt/đã cấp; không sửa chéo phác đồ, không chuyển yêu cầu sang giai đoạn khác; thuốc gốc và thuốc ở giai đoạn khác giữ nguyên.
