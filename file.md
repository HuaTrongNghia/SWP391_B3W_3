# Giao việc cho nhóm BE – 18/12/2026

- Code gốc để làm: nhánh `deploy-be`, commit `8183e515`.
- Số dòng ghi trong file này là số dòng ở commit đó.
- Code mẫu dùng để tham khảo, **chưa được chạy thử**. BE điều chỉnh theo code thật.

## Tổng quan

| # | Việc | Mức độ | Phụ thuộc | Người nhận | Xong |
|---|---|---|---|---|---|
| 1 | Đổi mật khẩu đã lộ trên GitHub | Khẩn cấp | Không | | ☐ |
| 2 | Trả số đo buổi tập cho Chủ ngựa | Cao | Không | | ☐ |
| 3 | API cho Bác sĩ xem phiên tập của ca khám | Cao | Không | | ☐ |
| 4 | Gộp nhánh `be-bo-sung` vào `deploy-be` | Trung bình | Toàn push nhánh trước | | ☐ |
| 5 | Đặt địa chỉ quay về của VNPay | Trung bình | Không | | ☐ |

Không việc nào cần đổi bảng trong database.

**Vì sao cần việc 2 và 3:** web đã có màn hình xem lại buổi tập (sân đua 3D, biểu đồ nhịp tim và tốc độ). HLV trưởng, Người chăm ngựa và Quản lý CLB đã có dữ liệu. Chủ ngựa và Bác sĩ thì chưa, vì BE chưa trả số đo.

---

# Việc 1. Đổi mật khẩu đã lộ trên GitHub

## Vấn đề
File `BACKEND/config/secrets.properties` có giá trị thật, đang nằm trên 3 nhánh công khai: `main`, `test-fe`, `deploy-fe`. File được đưa lên ở commit `49f046ad`.

Ai có link GitHub cũng đọc được 4 giá trị:

| Tên | Nếu bị lấy thì sao |
|---|---|
| `DB_PASSWORD` | Có thể vào database nếu kết nối được tới máy chủ |
| `JWT_SECRET` | Tự tạo được phiên đăng nhập giả, kể cả của Quản lý CLB |
| `VNPAY_TMN_CODE` | Biết mã cửa hàng VNPay |
| `VNPAY_HASH_SECRET` | Giả được chữ ký thanh toán |

## Các bước
1. **Báo Toàn trước** và chọn giờ đổi, vì server máy Toàn cũng phải cập nhật cùng lúc.
2. Tạo giá trị mới:
   - `DB_PASSWORD`: đổi trong SQL Server.
   - `JWT_SECRET`: chuỗi ngẫu nhiên, tối thiểu 32 ký tự. Tạo bằng `openssl rand -base64 48`.
   - `VNPAY_HASH_SECRET`: yêu cầu VNPay cấp lại. `VNPAY_TMN_CODE` đi kèm, dùng theo bộ mới VNPay cấp.
3. Cập nhật ở GitHub: **Settings → Secrets and variables → Actions**.
4. Chạy lại workflow deploy để container nhận giá trị mới.
5. Gỡ file khỏi từng nhánh `main`, `test-fe`, `deploy-fe`:
   ```
   git rm --cached BACKEND/config/secrets.properties
   ```
   Thêm dòng `BACKEND/config/secrets.properties` vào `.gitignore`, commit rồi push.

**Phải đổi giá trị, không chỉ xóa file.** Xóa xong thì lịch sử git vẫn còn giá trị cũ. Không cần viết lại lịch sử git và không dùng `--force`.

## Xong khi
- [ ] Mật khẩu DB cũ không đăng nhập được nữa.
- [ ] Phiên đăng nhập cũ bị từ chối, đăng nhập lại thì vào bình thường.
- [ ] 3 nhánh không còn file `secrets.properties`.
- [ ] Không gửi giá trị mới qua nhóm chat hay ghi vào file có commit.

---

# Việc 2. Trả số đo buổi tập cho Chủ ngựa

## Vấn đề
Chủ ngựa mở hồ sơ ngựa → "Kết quả buổi tập" chỉ thấy bản tóm tắt. Web báo "Buổi này chưa có số đo từng điểm để xem lại trên sân", vì API không trả danh sách lần đo.

## API cần sửa
```
GET /api/v1/owner/training/horses/{horseId}/progress
```
Giữ nguyên đường dẫn, quyền và các trường cũ. Chỉ **thêm** trường.

## File cần sửa

| File | Sửa gì |
|---|---|
| `modules/training/dto/TrainingSessionLogDTO.java` | Thêm 10 trường |
| `modules/training/service/impl/OwnerTrainingServiceImpl.java` | Nạp số đo cho mọi phiên (dòng 96–100) và gán giá trị (dòng 108–121) |
| `src/test/.../training/service/OwnerTrainingResultsTest.java` | Cập nhật và thêm test |

## Bước 1: thêm trường vào `TrainingSessionLogDTO`
Tên và kiểu phải **giống hệt `TrainingSessionDTO`**, vì FE đọc chung một kiểu.

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| `readings` | `List<SessionReadingDTO>` | Các lần đo khi đang tập |
| `recovery` | `List<SessionReadingDTO>` | Các lần đo khi hồi phục |
| `segments` | `List<SessionDistanceTracking.Segment>` | Các đoạn đường của vòng chạy |
| `totalDistanceM` | `BigDecimal` | Tổng quãng đường (m) |
| `targetSpeedKmh` | `BigDecimal` | Tốc độ mục tiêu |
| `minHeartRate` | `Integer` | Ngưỡng nhịp tim dưới |
| `maxHeartRate` | `Integer` | Ngưỡng nhịp tim trên |
| `maxSpeedKmh` | `BigDecimal` | Ngưỡng tốc độ |
| `monitoringStatus` | `String` | `NORMAL`, `EXCEEDED`, `RECOVERED`, `NO_READINGS` |
| `startedAt` | `LocalDateTime` | Giờ bắt đầu chạy |

## Bước 2: nạp số đo cho mọi phiên
Hiện dòng 99–100 chỉ nạp cho phiên mô phỏng (`simulatedSessions`), nên phiên nhập tay không có số đo. Đổi thành nạp tất cả bằng một truy vấn:

```java
List<TrainingSession> allSessions = plans.stream()
        .filter(p -> p.getSessions() != null)
        .flatMap(p -> p.getSessions().stream())
        .toList();
var readings = sessionReadingView.load(allSessions);
```
Đừng gọi `load` bên trong vòng lặp, vì sẽ tạo một truy vấn cho mỗi phiên.

## Bước 3: gán giá trị khi tạo DTO
Làm giống `TrainingPlanServiceImpl.getTrainingPlanDetail` (từ dòng 220):

```java
var sessionReadings = readings.get(s.getSessionId());
var heartRateRange = sessionReadingView.heartRateRange(s);

// thêm vào TrainingSessionLogDTO.builder()
.minHeartRate(heartRateRange.min())
.maxHeartRate(heartRateRange.max())
.maxSpeedKmh(sessionReadingView.maxSpeedKmh(s))
.totalDistanceM(s.getTotalDistanceM())
.targetSpeedKmh(s.getTargetSpeedKmh())
.segments(SessionDistanceTracking.segments(s, sessionReadings))
.monitoringStatus(sessionReadingView.monitoringStatus(s, sessionReadings))
.startedAt(s.getStartedAt())
.readings(sessionReadingView.phase(sessionReadings, SessionReading.PHASE_SESSION))
.recovery(sessionReadingView.phase(sessionReadings, SessionReading.PHASE_RECOVERY))
```
Dòng 122 (`simulated.fill(...)`) giữ lại, chỉ đổi `simulatedReadings` thành `readings`.

## Dữ liệu trả về mẫu
Một phần tử trong `data.sessions` (các trường cũ được lược bớt):

```json
{
  "sessionId": 10,
  "sessionDate": "2026-12-17T01:00:00",
  "status": "COMPLETED",
  "minHeartRate": 60,
  "maxHeartRate": 160,
  "maxSpeedKmh": 60,
  "totalDistanceM": 1600,
  "targetSpeedKmh": 25,
  "monitoringStatus": "NORMAL",
  "startedAt": "2026-12-17T01:02:00",
  "segments": [
    { "segmentNo": 1, "fromM": 0, "toM": 177.78, "recorded": true }
  ],
  "readings": [
    {
      "readingId": 101,
      "time": "01:02",
      "recordedAt": "2026-12-17T01:02:20",
      "heartRate": 141,
      "speedKmh": 22,
      "segmentNo": 1,
      "segmentStartM": 0,
      "segmentEndM": 177.78,
      "thresholdExceeded": false,
      "alertReasons": [],
      "simulated": true
    }
  ],
  "recovery": []
}
```

## Các trường hợp phải đúng

| Trường hợp | Kết quả |
|---|---|
| Phiên mô phỏng đã hoàn thành | `readings` đủ các lần đo |
| Phiên nhập tay đã hoàn thành | `readings` đủ các lần đo |
| Phiên chưa tập | `readings` và `recovery` là `[]`, không phải `null` |
| Phiên của giáo án cũ | Vẫn có số đo |
| Ngựa chưa có giáo án | Như hiện tại: `status` là `NONE`, `sessions` là `[]` |
| Xem ngựa của người khác | 403 như hiện tại |

## Test cần có
- [ ] Phiên nhập tay có số đo thì trả đủ `readings`.
- [ ] Phiên chưa tập trả danh sách rỗng.
- [ ] Lần đo hồi phục nằm ở `recovery`, không lẫn vào `readings`.
- [ ] Chủ ngựa khác bị từ chối.

**Lưu ý:** `OwnerTrainingResultsTest` đang dùng `@Mock SessionReadingView`. Mock sẽ trả `null` cho `heartRateRange(...)` và gây `NullPointerException`. Cần khai báo giá trị trả về cho mock, hoặc dùng đối tượng thật.

## Xong khi
Cùng một phiên, `readings` của Chủ ngựa giống `readings` HLV nhận từ `GET /api/v1/training-plans/{planId}`.

**FE không phải sửa.** Phiên đã kết thúc và có từ 2 lần đo thì nút "Xem quá trình tập" tự hiện.

---

# Việc 3. API cho Bác sĩ xem phiên tập của ca khám

## Vấn đề
Khi ngựa vượt ngưỡng lúc tập, ca khám được gửi cho Bác sĩ. Bác sĩ cần xem nhịp tim và tốc độ của phiên đó để chẩn đoán.

`GET /api/v1/medical/cases` **đã trả `trainingSessionId`**, phần này không phải sửa. Còn thiếu API để lấy số đo của phiên.

## API mới
```
GET /api/v1/medical/cases/{caseRef}/session
```

| Mục | Giá trị |
|---|---|
| Quyền | `Veterinarian` |
| `caseRef` | Mã ca như `C-0015`, giống API `/{caseRef}/summary` |
| Trả về | `ApiResponse<TrainingSessionDTO>` |

## File cần sửa

| File | Sửa gì |
|---|---|
| `modules/medical/controller/MedicalRecoveryController.java` | Thêm API, cạnh `/{caseRef}/summary` |
| `modules/medical/service/MedicalRecoveryService.java` | Thêm hàm lấy phiên. Đã có sẵn `findCase(ref)` ở dòng 215 |
| `modules/training/service/` | Tạo lớp dùng chung, ví dụ `TrainingSessionMapper` |
| `modules/training/service/impl/TrainingPlanServiceImpl.java` | Dùng lớp chung thay cho đoạn dòng 212–254 |

## Bước 1: tách phần tạo `TrainingSessionDTO`
Đoạn này đang nằm trong `getTrainingPlanDetail`. Chuyển nguyên sang lớp dùng chung để hai API trả cùng cấu trúc:

```java
@Component
@RequiredArgsConstructor
public class TrainingSessionMapper {
    private final SessionReadingView sessionReadingView;
    private final SessionVetLink sessionVetLink;
    private final SimulationView simulationView;

    public List<TrainingSessionDTO> toDtos(TrainingPlan plan, List<TrainingSession> sessions) {
        // chuyển nguyên đoạn đang có trong getTrainingPlanDetail sang đây
    }
}
```
Kết quả của `GET /training-plans/{planId}` phải **không đổi**, vì HLV và Quản lý CLB đang dùng.

## Bước 2: thêm hàm lấy phiên

```java
@Transactional(readOnly = true)
public TrainingSessionDTO getCaseSession(String caseRef) {
    VetCase c = findCase(caseRef);
    if (c.getTrainingDayId() == null) {
        throw new ResourceNotFoundException("Ca khám này không gắn với phiên tập.");
    }
    TrainingSession s = sessions.findById(c.getTrainingDayId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiên tập của ca khám."));
    TrainingSessionDTO dto = mapper.toDtos(s.getTrainingPlan(), List.of(s)).get(0);
    dto.setCanForceClose(false);
    return dto;
}
```

## Bước 3: thêm API

```java
@GetMapping("/{caseRef}/session")
@PreAuthorize("hasAuthority('Veterinarian')")
public ApiResponse<TrainingSessionDTO> session(@PathVariable String caseRef) {
    return ApiResponse.ok("Phiên tập của ca khám", service.getCaseSession(caseRef));
}
```

## Các trường hợp phải đúng

| Trường hợp | Mã | Kết quả |
|---|---|---|
| Ca do HLV dừng phiên | 200 | Đủ số đo |
| Ca do Người chăm ngựa dừng phiên vì HLV không phản hồi | 200 | Đủ số đo |
| Ca báo ngoài phiên tập | 404 | "Ca khám này không gắn với phiên tập." |
| Mã ca không tồn tại | 404 | "Không tìm thấy ca khám." |
| Không phải Bác sĩ | 403 | Bị từ chối |

## Test cần có
- [ ] 5 trường hợp ở bảng trên.
- [ ] Test cũ của `getTrainingPlanDetail` vẫn đạt sau khi tách lớp.

## Xong khi
Gọi bằng tài khoản Bác sĩ với ca có phiên tập thì nhận đủ `readings`.

**Báo Toàn khi xong**, vì FE phải nối thêm API này. Nếu đổi đường dẫn thì ghi rõ đường dẫn mới.

---

# Việc 4. Gộp nhánh `be-bo-sung` vào `deploy-be`

## Vấn đề
Hai chức năng đang chạy trên server máy Toàn nhưng chưa có trên `deploy-be`. Khi server chạy code từ `deploy-be`, trang "Đang truy cập" của Quản lý CLB sẽ lỗi.

| Commit | Chức năng | Số file |
|---|---|---|
| `487f9895` | `GET /api/v1/presence`: Quản lý CLB xem người và thiết bị đang truy cập | 11 |
| `fbd1eac7` | Gửi chuông `TRAINING_SESSION_ASSIGNED` cho Người chăm ngựa khi HLV phân công buổi tập | 2 |

Code viết trong `modules/presence`. File có sẵn bị sửa: `SecurityConfig.java`, `RefreshTokenRepository.java`, `TrainingPlanServiceImpl.java`, `API_BY_ROLE.md`.

## Các bước
1. Chờ Toàn báo đã push nhánh `be-bo-sung`.
2. Xem lại thay đổi, nhất là `SecurityConfig.java`:
   ```
   git fetch origin
   git diff origin/deploy-be origin/be-bo-sung
   ```
3. Gộp và chạy test:
   ```
   git switch deploy-be
   git pull --ff-only origin deploy-be
   git merge origin/be-bo-sung
   mvnw test
   ```
4. Test đạt thì push `deploy-be`. **Push nhánh này sẽ tự động deploy.**

**Thứ tự với việc 3:** cả hai đều sửa `TrainingPlanServiceImpl.java`. Nên gộp việc 4 trước rồi mới làm việc 3 để tránh xung đột.

## Xong khi
- [ ] Toàn bộ test đạt, gồm `PresenceTrackerTest` và `AssignedSessionNotificationTest`.
- [ ] Quản lý CLB gọi `GET /api/v1/presence` được 200, vai trò khác bị 403.
- [ ] HLV phân công buổi tập thì Người chăm ngựa nhận được chuông.

---

# Việc 5. Đặt địa chỉ quay về của VNPay

## Vấn đề
`application.properties` dòng 124: nếu không có `VNPAY_RETURN_URL` thì dùng `http://localhost:8080/...`. Khách thanh toán xong sẽ bị chuyển về localhost và thấy trang lỗi.

## Các bước
1. Vào GitHub: **Settings → Secrets and variables → Actions → Secrets**.
2. Kiểm tra secret `VNPAY_RETURN_URL` đã có chưa. File `deploy.yml` đã đọc sẵn tên này, không cần sửa code.
3. Nếu chưa có, hoặc không chắc giá trị đúng, đặt lại:
   ```
   https://horsetrack-swp391.vercel.app/api/v1/payments/vnpay/return
   ```
4. Chạy lại workflow deploy.

Server trên máy Toàn đã đặt rồi.

## Xong khi
- [ ] Tạo thanh toán thử bằng **môi trường test** của VNPay, trả tiền xong quay về đúng trang web.
- [ ] Hóa đơn chuyển sang trạng thái đã thanh toán.

---

# Thứ tự nên làm

1. Việc 1 và việc 5 (cùng vào GitHub Secrets, làm một lượt).
2. Việc 4.
3. Việc 2 và việc 3.

# Quy định khi bàn giao

1. Chạy `mvnw test`, toàn bộ phải đạt.
2. Mỗi việc một commit riêng, ghi rõ nội dung.
3. Không commit file chứa mật khẩu. Không dùng `--force`.
4. Không đổi tên hay xóa trường cũ trong API, vì FE đang dùng.
5. Nếu phát sinh thay đổi database, gửi kèm file SQL và nói rõ phải chạy file nào.

**Mẫu báo xong:**
```
Việc số:
Mã commit trên deploy-be:
Kết quả test (đạt / tổng):
Có thay đổi đường dẫn hoặc trường nào không:
Có file SQL cần chạy không:
```
