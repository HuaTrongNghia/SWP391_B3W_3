<p align="center">
  <img src="FRONTEND/public/horsetrack-logo.png" alt="Logo HorseTrack" width="140">
</p>

<h1 align="center">HorseTrack</h1>

<p align="center">
  Hệ thống quản lý câu lạc bộ ngựa đua: huấn luyện, chăm sóc, y tế, kho, giải đấu và tài chính.<br>
  Đồ án môn SWP391 · Nhóm 3
</p>

<p align="center">
  <a href="https://horsetrack-swp391.vercel.app"><b>Mở web</b></a> ·
  <a href="SRS_SWP391.docx">Tài liệu SRS</a> ·
  <a href="BACKEND/API_BY_ROLE.md">Danh sách API</a> ·
  <a href="FRONTEND/README.md">Hướng dẫn Frontend</a>
</p>

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Chức năng chính](#chức-năng-chính)
- [Vai trò](#vai-trò)
- [Công nghệ](#công-nghệ)
- [Cấu trúc dự án](#cấu-trúc-dự-án)
- [Chạy trên máy](#chạy-trên-máy)
- [Kiểm thử](#kiểm-thử)
- [Nhánh và deploy](#nhánh-và-deploy)
- [Thành viên](#thành-viên)

## Giới thiệu

Nhiều câu lạc bộ ngựa đua vẫn theo dõi ngựa bằng sổ sách. Huấn luyện viên, bác sĩ, người chăm ngựa, kho và chủ ngựa khó có cùng một thông tin, nên dễ bỏ sót dấu hiệu chấn thương hoặc thiếu thuốc khi cần.

**HorseTrack** (EquineCare) gom các việc đó vào một hệ thống web. Mỗi vai trò đăng nhập vào trang riêng, chỉ thấy phần việc của mình, và việc của người này tự chuyển sang người kế tiếp. Ví dụ khi ngựa tập quá sức:

```mermaid
flowchart LR
  A[Nhịp tim vượt ngưỡng<br>phiên tập tạm dừng] --> B[Người chăm ngựa<br>báo HLV]
  B --> C{HLV quyết định}
  C -->|Điều chỉnh| D[Ngựa tập tiếp]
  C -->|Dừng phiên| E[Bác sĩ khám,<br>lập phác đồ]
  E --> F[Kho kiểm tồn,<br>cấp thuốc]
  E --> G[Chủ ngựa xem<br>và thanh toán]
```

## Chức năng chính

| Nhóm | Hệ thống làm được gì |
| --- | --- |
| **Huấn luyện** | Giáo án theo loại đường tập, phân công buổi tập trên thời khóa biểu tuần, mô phỏng nhịp tim và tốc độ theo thời gian thực, sân đua 3D với 9 điểm đo |
| **Y tế** | Ca khám, khóa và mở khóa huấn luyện, phác đồ nhiều giai đoạn, bản đồ chấn thương 2D / 3D, khám trước thi đấu |
| **Chăm sóc** | Việc theo ngày có giờ hẹn, thực đơn dinh dưỡng theo bữa, sơ đồ chuồng và chuyển chuồng |
| **Kho** | Tồn kho theo lô, giữ hàng và cấp thuốc theo phác đồ, duyệt yêu cầu vật tư, đơn nhập hàng, nhà cung cấp |
| **Giải đấu** | Kiểm tra điều kiện từng ngựa, giữ suất và hàng chờ, HLV xác nhận, bác sĩ khám, nộp lệ phí, nhập kết quả |
| **Tài chính** | Hóa đơn, phí lưu chuồng, thanh toán VNPay (sandbox), hoàn tiền, báo cáo tài chính |
| **Hệ thống** | Đăng nhập JWT, xác thực OTP qua email, thông báo trong ứng dụng, nhật ký hệ thống và nhật ký email |

Một số luật hệ thống tự kiểm tra:

- Ngựa đang bị khóa y tế thì không được tập hay thi đấu.
- Mỗi huấn luyện viên phụ trách tối đa 5 ngựa.
- Việc chăm sóc trễ quá 45 phút thì báo Quản lý CLB.
- Thuốc chỉ được cấp khi giai đoạn điều trị đã thanh toán, trừ ca cấp cứu.

> Nhịp tim và tốc độ trong phiên tập hiện là **số liệu mô phỏng**, chưa nối thiết bị đo thật.

## Vai trò

| Vai trò | Công việc chính |
| --- | --- |
| **Quản lý CLB** | Duyệt hồ sơ ngựa và cấp chuồng, quản lý người dùng, phân công nhân viên, tạo giải đấu, hóa đơn và hoàn tiền, xem báo cáo |
| **HLV trưởng** | Lập giáo án, phân công buổi tập, quyết định khi ngựa vượt ngưỡng, đánh giá phong độ, xác nhận ngựa thi đấu |
| **Bác sĩ thú y** | Nhận ca khám, khóa / mở khóa huấn luyện, lập phác đồ, khám trước thi đấu |
| **Người chăm ngựa (Groom)** | Làm việc chăm sóc hằng ngày, chạy phiên tập, báo sự cố, yêu cầu vật tư |
| **Quản lý kho** | Quản lý tồn kho, cấp thuốc và thức ăn, duyệt yêu cầu vật tư, nhập hàng |
| **Chủ ngựa** | Đăng ký ngựa, theo dõi tập luyện và điều trị, đề xuất ngựa thi đấu, thanh toán hóa đơn |

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 5, React Router, Redux Toolkit, Axios, Formik + Yup, Bootstrap 5, Three.js |
| **Backend** | Java 21, Spring Boot 3.3 (Web, Data JPA, Security, Validation, Mail), JWT, Swagger UI, Maven |
| **Database** | Microsoft SQL Server |
| **Kiểm thử** | Playwright, ESLint, Prettier |
| **Dịch vụ ngoài** | VNPay sandbox, Gmail SMTP, Vercel |

```mermaid
flowchart LR
  U[Trình duyệt] --> V[Frontend React<br>trên Vercel]
  V -->|/api| S[Backend Spring Boot<br>cổng 8080]
  S --> D[(SQL Server<br>EquineCareDB)]
  S --> P[VNPay sandbox]
  S --> M[Gmail SMTP]
```

## Cấu trúc dự án

```
SWP391_B3W_3/
├── BACKEND/                     API REST (Spring Boot)
│   ├── src/main/java/com/horsetrack/equinecare/
│   │   ├── config/              Bảo mật JWT, CORS, Swagger
│   │   ├── common/              Response chung, enum, xử lý lỗi, kiểm tra dữ liệu
│   │   └── modules/             Mỗi nghiệp vụ một thư mục
│   │       ├── auth/            Đăng nhập, tài khoản, người dùng
│   │       ├── assignment/      Phân công nhân viên
│   │       ├── horse/           Hồ sơ ngựa, giấy tờ, ảnh
│   │       ├── training/        Giáo án, phiên tập, nhịp tim
│   │       ├── care/            Việc chăm sóc hằng ngày
│   │       ├── medical/         Ca khám, phác đồ, khám trước thi đấu
│   │       ├── nutrition/       Thực đơn, cấp thức ăn, chuồng
│   │       ├── inventory/       Kho, cấp phát, đơn nhập hàng
│   │       ├── tournament/      Giải đấu, đề xuất thi đấu
│   │       ├── finance/         Hóa đơn, VNPay, hoàn tiền, báo cáo
│   │       ├── notification/    Thông báo, nhật ký email
│   │       ├── presence/        Người đang truy cập
│   │       └── audit/           Nhật ký hệ thống
│   ├── API_BY_ROLE.md           Danh sách API theo vai trò
│   ├── Dockerfile
│   └── pom.xml
├── DATABASE/
│   └── Database_Supabase.txt    Script tạo bảng SQL Server
├── FRONTEND/                    Giao diện web (React)
│   ├── src/
│   │   ├── api/                 Gọi API, chuyển đổi dữ liệu, dữ liệu mẫu
│   │   ├── auth/                Phiên đăng nhập, phân quyền
│   │   ├── components/          Khung trang, menu, thành phần dùng chung
│   │   ├── features/            Từng tính năng độc lập
│   │   ├── pages/               Màn hình theo vai trò
│   │   ├── routers/             Đường dẫn và chặn truy cập
│   │   ├── hooks/ store/ utils/ Hàm dùng chung, Redux, tiện ích
│   │   └── styles/              CSS
│   ├── public/                  Ảnh, video, mô hình 3D
│   ├── scenarios/               Kịch bản kiểm thử Playwright
│   ├── scenarios-live/          Kiểm thử với backend thật (chỉ đọc)
│   ├── db.json                  Dữ liệu mẫu, chạy không cần backend
│   └── feature-map.md           Bản đồ màn hình và tính năng
├── SRS_SWP391.docx              Đặc tả yêu cầu phần mềm
└── README.md
```

## Chạy trên máy

### Xem nhanh, chỉ cần Frontend

Cần Node.js 20 trở lên. Web dùng dữ liệu mẫu trong `db.json`, không cần backend hay database.

```bash
git clone https://github.com/HuaTrongNghia/SWP391_B3W_3.git
cd SWP391_B3W_3/FRONTEND
npm install
npm run dev
```

Mở http://localhost:5173. Tài khoản mẫu nằm trong mục `users` của `FRONTEND/db.json`.

### Chạy đủ Backend và Database

Cần JDK 21 và SQL Server.

1. **Database:** tạo database tên `EquineCareDB`, rồi chạy script `DATABASE/Database_Supabase.txt`. Script chỉ tạo bảng, không có dữ liệu. Các file cập nhật bảng nằm ở `src/main/resources/db/` trên nhánh `deploy-be`; đọc ghi chú đầu mỗi file trước khi chạy.

2. **Backend:** lấy code từ nhánh `deploy-be`, vì nhánh này có đủ file cấu hình để chạy. Trên nhánh đó, code backend nằm ngay ở thư mục gốc.

   ```bash
   git clone -b deploy-be https://github.com/HuaTrongNghia/SWP391_B3W_3.git horsetrack-be
   cd horsetrack-be
   ```

   Sao chép `config/secrets.example.properties` thành `config/secrets.properties` rồi điền:

   | Khóa | Ý nghĩa |
   | --- | --- |
   | `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Kết nối SQL Server trên máy bạn |
   | `JWT_SECRET` | Chuỗi bí mật ít nhất 32 ký tự |
   | `MAIL_USERNAME`, `MAIL_PASSWORD` | Không bắt buộc. Bỏ trống thì mã OTP in ra cửa sổ chạy backend |
   | `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` | Không bắt buộc. Cần khi thử thanh toán VNPay sandbox |

   Chạy trên Windows:

   ```powershell
   .\mvnw.cmd spring-boot:run
   ```

   API chạy ở http://localhost:8080, xem và thử API tại http://localhost:8080/swagger-ui.html.

3. **Frontend nối backend ở máy:** trong thư mục `FRONTEND`, chạy `npm run dev:be`.

> Không đưa `config/secrets.properties` lên Git.

## Kiểm thử

Trong thư mục `FRONTEND`:

```bash
npx playwright install chromium
npm run check
```

Lệnh đầu chỉ cần chạy một lần. `npm run check` chạy lần lượt lint, kiểm tra kiểu dữ liệu và các kịch bản Playwright cho cả 6 vai trò.

## Nhánh và deploy

| Nhánh | Dùng cho |
| --- | --- |
| `main` | Bản tổng hợp của nhóm: Backend, Database, Frontend và tài liệu |
| `test-fe` | Code Frontend đang làm và kiểm thử |
| `deploy-fe` | Frontend đã kiểm thử. Vercel tự dựng và cập nhật web từ nhánh này |
| `test-be` | Code Backend để kiểm thử |
| `deploy-be` | Backend dùng để triển khai lên server |

Quy trình Frontend: làm trên `test-fe` → chạy `npm run check` → đưa sang `deploy-fe` và `main`.

## Thành viên

Nhóm 3, theo tài liệu SRS:

- Hứa Trọng Nghĩa
- Ngô Minh Toàn
- Ngô Gia Cát
- Lương Gia Toàn
- Nguyễn Vỹ Long

## Ghi nhận

Mô hình 3D trong bản đồ chấn thương: [“Horse” – Poly by Google](https://poly.pizza/m/f0_m8hH9BI9), giấy phép CC-BY 3.0.
