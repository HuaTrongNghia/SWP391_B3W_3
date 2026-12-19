# KỊCH BẢN THUYẾT TRÌNH ĐỒ ÁN SWP391: HORSETRACK
**Dự án:** Hệ thống quản lý chăm sóc, huấn luyện và thi đấu cho câu lạc bộ đua ngựa (HorseTrack)  
**Lớp:** 3W_SWP391_02 | **Nhóm:** 3 | **GVHD:** Thầy Nguyễn Thế Hoàng  
**Thời lượng dự kiến:** ~15 – 20 phút (chưa tính thời gian Demo chi tiết và Q&A)

---

## BẢNG PHÂN CÔNG & THỨ TỰ TRÌNH BÀY

| Thứ tự | Thành viên | Vai trò | Phần phụ trách | Slide |
| :---: | :--- | :---: | :--- | :---: |
| **1** | **Thành viên 1** *(FE)* | Frontend | Mở đầu, Giới thiệu dự án, Kiến trúc, Công nghệ, 6 Vai trò | Slide 01 – 09 |
| **2** | **Thành viên 2** *(BE)* | Backend | **Flow 1:** Hồ sơ và đăng ký ngựa | Slide 10 |
| **3** | **Thành viên 1** *(FE)* | Frontend | **Flow 2 (2.1 & 2.2):** Lập kế hoạch, huấn luyện & Nhịp tim, cảnh báo | Slide 11 – 12 |
| **4** | **Thành viên 3** *(BE)* | Backend | **Flow 3:** Chăm sóc y tế và chấn thương | Slide 13 |
| **5** | **Thành viên 4** *(BE)* | Backend | **Flow 4:** Chăm sóc chuồng và dinh dưỡng | Slide 14 |
| **6** | **Thành viên 5** *(FE)* | Frontend | **Flow 5:** Đăng ký và báo cáo đua ngựa + Kết luận & Q&A | Slide 15 – 17 |

*(Ghi chú: Nhóm có 2 thành viên FE là **Ngô Minh Toàn, Bùi Thành Nhân** và 3 thành viên BE là **Hứa Trọng Nghĩa, Lương Gia Toàn, Nguyễn Vỹ Long**. Các bạn điền tên tương ứng vào vị trí Thành viên 1–5 trước khi tập dượt nhé!)*

---

## PHẦN 1: GIỚI THIỆU HỆ THỐNG (THÀNH VIÊN 1 – FRONTEND)

### Slide 01: Trang bìa
**[Hành động]:** Cả nhóm đứng chào hội đồng. Thành viên 1 bước lên trước, mỉm cười và bắt đầu.

> **Lời thoại:**  
> "Kính chào quý thầy cô trong hội đồng chấm đồ án môn SWP391. Em tên là **[Tên TV 1]**, đại diện cho Nhóm 3, lớp 3W_SWP391_02. Hôm nay, nhóm em rất vinh dự được trình bày về dự án **HorseTrack** – Hệ thống quản lý chăm sóc, huấn luyện và thi đấu cho câu lạc bộ đua ngựa, dưới sự hướng dẫn của thầy Nguyễn Thế Hoàng."

---

### Slide 02: Giới thiệu thành viên
**[Hành động]:** Chuyển Slide 02, đưa tay giới thiệu lần lượt các thành viên.

> **Lời thoại:**  
> "Trước hết, em xin phép giới thiệu 5 thành viên của Nhóm 3:  
> - Bạn **Hứa Trọng Nghĩa** – Trưởng nhóm, phụ trách Backend.  
> - Bạn **Lương Gia Toàn** và bạn **Nguyễn Vỹ Long** – phụ trách Backend.  
> - Bạn **Ngô Minh Toàn** và bạn **Bùi Thành Nhân** – phụ trách Frontend.  
> Toàn bộ quá trình phân tích, thiết kế và xây dựng hệ thống đều được 5 thành viên phối hợp chặt chẽ giữa hai mảng Frontend và Backend."

---

### Slide 03: Nội dung thuyết trình
**[Hành động]:** Chuyển Slide 03.

> **Lời thoại:**  
> "Bài thuyết trình hôm nay của nhóm em gồm 5 phần chính:  
> 1. Giới thiệu dự án.  
> 2. Tổng quan kiến trúc hệ thống.  
> 3. Các vai trò và chức năng nổi bật.  
> 4. 5 luồng nghiệp vụ cốt lõi kèm theo phần Demo.  
> 5. Kết luận về kết quả đạt được và hạn chế."

---

### Slide 04: Bối cảnh dự án
**[Hành động]:** Chuyển Slide 04.

> **Lời thoại:**  
> "Đi vào phần đầu tiên – Bối cảnh dự án. Tại các câu lạc bộ cưỡi ngựa và đua ngựa chuyên nghiệp, việc chăm sóc một chú ngựa đua rất phức tạp, bao gồm nhiều mảng từ huấn luyện, thú y, dinh dưỡng cho đến quản lý chuồng trại. Công việc này đòi hỏi sự phối hợp hằng ngày giữa chủ ngựa và nhiều nhóm nhân viên khác nhau. Tuy nhiên, việc quản lý bằng hồ sơ giấy truyền thống hiện nay khiến việc theo dõi lịch sử và tình trạng sức khỏe của ngựa gặp rất nhiều khó khăn."

---

### Slide 05: Vấn đề thực tế
**[Hành động]:** Chuyển Slide 05.

> **Lời thoại:**  
> "Từ bối cảnh đó, nhóm em xác định 4 vấn đề lớn cần giải quyết:  
> - **Thứ nhất, hồ sơ phân tán:** Thông tin sức khỏe, huấn luyện và chăm sóc nằm rải rác trên giấy tờ thủ công.  
> - **Thứ hai, chậm trễ vận hành:** Khó khăn trong việc phân công nhân sự, xếp lịch tập và theo dõi công việc chăm sóc hằng ngày.  
> - **Thứ ba, thiếu kiểm soát tồn kho:** Khó theo dõi kịp thời tình trạng thiếu thuốc, vật tư cũng như hạn sử dụng của các lô hàng.  
> - **Thứ tư, thiếu minh bạch với chủ ngựa:** Chủ ngựa không thể theo dõi trực tuyến tình trạng sức khỏe, phong độ của ngựa cũng như các hóa đơn, chi phí phát sinh."

---

### Slide 06: Giải pháp đề xuất
**[Hành động]:** Chuyển Slide 06.

> **Lời thoại:**  
> "Để giải quyết triệt để 4 vấn đề trên, nhóm em xây dựng ứng dụng web **HorseTrack** – một nền tảng quản lý tập trung cho câu lạc bộ đua ngựa. Hệ thống số hóa toàn bộ hồ sơ ngựa, tự động hóa quản lý công việc và lịch trình, kiểm soát chặt chẽ kho vật tư và cung cấp cổng thông tin minh bạch cho chủ ngựa. Bên cạnh đó, HorseTrack còn tích hợp cổng thanh toán **VNPay Sandbox** để xử lý hóa đơn trực tuyến và **Gmail** để gửi mã OTP cũng như thông báo tự động."

---

### Slide 07 & Slide 08: Tổng quan kiến trúc & Công nghệ
**[Hành động]:** Chuyển Slide 07, sau đó lướt nhanh sang Slide 08.

> **Lời thoại:**  
> "Về kiến trúc tổng quan, HorseTrack được thiết kế theo mô hình Client-Server chuẩn mực:  
> - Ở tầng **Giao diện (Frontend)**, tụi em sử dụng **React 18, TypeScript, Vite**, quản lý trạng thái bằng Redux Toolkit, xử lý biểu mẫu bằng Formik & Yup và triển khai trên **Vercel**. Điểm nhấn của Frontend là giao diện tối ưu riêng cho 6 vai trò và tích hợp **Three.js** để hiển thị mô hình sân đua và ngựa 3D trực quan.  
> - Ở tầng **Máy chủ (Backend)**, tụi em sử dụng **Spring Boot 3.3 với Java 21**, chia thành **14 mô-đun với 233 API**, bảo mật bằng Spring Security kết hợp **JWT** và phân quyền chặt chẽ theo từng vai trò.  
> - Ở tầng **Cơ sở dữ liệu**, toàn bộ dữ liệu được lưu trữ tập trung trên **SQL Server 2022** với **55 bảng và 96 khóa ngoại**, đảm bảo tính toàn vẹn dữ liệu cao nhất.  
> - Hệ thống giao tiếp qua HTTPS và kết nối trực tiếp với VNPay Sandbox cùng Gmail SMTP."

---

### Slide 09: Các vai trò trong CLB
**[Hành động]:** Chuyển Slide 09.

> **Lời thoại:**  
> "Hệ thống HorseTrack phân quyền rõ ràng cho **6 vai trò** tương ứng với thực tế vận hành của một câu lạc bộ:  
> 1. **Chủ ngựa:** Nộp hồ sơ đăng ký ngựa, theo dõi nhật ký chăm sóc, sức khỏe và thanh toán hóa đơn.  
> 2. **Quản lý CLB:** Điều hành chung, duyệt hồ sơ ngựa, phân công nhân sự, quản lý tài chính và ghi nhận kết quả thi đấu.  
> 3. **Huấn luyện viên trưởng (HLV trưởng):** Lập giáo án, phân công buổi tập và đánh giá phong độ ngựa.  
> 4. **Bác sĩ thú y:** Quản lý ca bệnh, thiết lập khóa y tế **VetLock** và duyệt phác đồ điều trị.  
> 5. **Nhân viên chăm sóc (Groom):** Thực hiện chăm sóc hằng ngày, dẫn ngựa tập theo lịch và báo cáo sự cố.  
> 6. **Quản lý kho:** Kiểm tra tồn kho, quản lý lô hàng, nhập hàng và xuất vật tư, thuốc men.  
>
> Sau đây, em xin mời bạn **[Tên TV 2]** – thành viên Backend – sẽ bắt đầu phần 4: Trình bày **Luồng nghiệp vụ số 1**."

**[Hành động]:** Chuyển micro cho Thành viên 2.

---

## PHẦN 2: FLOW 1 – HỒ SƠ VÀ ĐĂNG KÝ NGỰA (THÀNH VIÊN 2 – BACKEND)

### Slide 10: Luồng 1 | Hồ sơ và đăng ký ngựa
**[Hành động]:** Chuyển Slide 10.

> **Lời thoại:**  
> "Cảm ơn phần giới thiệu của bạn **[Tên TV 1]**. Kính chào thầy cô, em tên là **[Tên TV 2]**, phụ trách mảng Backend. Em xin trình bày **Luồng 1: Hồ sơ và đăng ký ngựa** – đây là bước khởi đầu để một chú ngựa chính thức gia nhập câu lạc bộ.
>
> Quy trình diễn ra qua 5 bước chính:  
> - **Bước 1:** Chủ ngựa đăng nhập và nộp hồ sơ đăng ký ngựa mới kèm theo các giấy tờ bắt buộc là **giấy tờ sở hữu** và **giấy chứng nhận sức khỏe**.  
> - **Bước 2:** Ở phía Backend, hệ thống tự động kiểm tra tính hợp lệ của dữ liệu: ví dụ cân nặng phải lớn hơn 0, chiều cao từ 120 đến 205 cm, một chủ không được đăng ký 2 con ngựa trùng tên. Đặc biệt, dịch vụ Upload File của tụi em kiểm tra **định dạng thực tế từ nội dung tệp** (chỉ chấp nhận PDF, JPG, PNG tối đa 4MB) chứ không chỉ nhìn vào đuôi file để đảm bảo an toàn.  
> - **Bước 3:** Hồ sơ hợp lệ sẽ chuyển sang trạng thái chờ duyệt. Quản lý CLB sẽ kiểm tra dựa trên **Checklist 3 mục bắt buộc**: danh tính chủ ngựa, giấy chứng nhận sức khỏe và giấy tờ sở hữu.  
> - **Bước 4:** Khi cả 3 mục đều đạt, Quản lý CLB tiến hành phê duyệt và **phân bổ một chuồng trống, ở trạng thái SẠCH** cho ngựa (mỗi chuồng chỉ chứa tối đa 1 ngựa tại một thời điểm).  
> - **Bước 5:** Hệ thống lưu thông tin, gửi thông báo cho chủ ngựa và tự động ghi nhận toàn bộ lịch sử vào **Audit Log** để truy vết.
>
> **Về xử lý ngoại lệ:**  
> - Nếu hồ sơ thiếu hoặc sai định dạng, hệ thống báo lỗi ngay lập tức để chủ ngựa chỉnh sửa.  
> - Nếu Quản lý CLB từ chối, bắt buộc phải nhập lý do tối thiểu 10 ký tự; chủ ngựa có thể chỉnh sửa và nộp lại mà vẫn giữ nguyên các tài liệu đã tải lên trước đó.  
> - Sau khi duyệt thành công, việc phân công HLV trưởng sẽ được Quản lý CLB thực hiện ở một bước riêng (mỗi HLV quản lý tối đa 5 ngựa).
>
> Tiếp theo, em xin mời bạn **[Tên TV 1]** quay trở lại để trình bày **Luồng nghiệp vụ số 2**."

**[Hành động]:** Chuyển micro lại cho Thành viên 1.

---

## PHẦN 3: FLOW 2 – HUẤN LUYỆN & CẢNH BÁO NHỊP TIM (THÀNH VIÊN 1 – FRONTEND)

### Slide 11: Luồng 2 | Lập kế hoạch và phân công huấn luyện
**[Hành động]:** Chuyển Slide 11.

> **Lời thoại:**  
> "Cảm ơn bạn **[Tên TV 2]**. Tiếp nối sau khi ngựa đã được duyệt và phân chuồng, em xin trình bày **Luồng 2: Lập kế hoạch, phân công huấn luyện và theo dõi nhịp tim**.
>
> Đầu tiên là **Luồng 2.1 – Lập kế hoạch và phân công**:  
> - **Bước 1:** Trước khi tạo giáo án, hệ thống kiểm tra điều kiện tiên quyết: ngựa phải đã được duyệt, đã có chuồng và **không bị khóa y tế (VetLock)**. Mỗi chú ngựa chỉ được có tối đa 1 giáo án đang mở.  
> - **Bước 2:** HLV trưởng lập kế hoạch huấn luyện cho ngựa mình phụ trách, thiết lập loại đường chạy, cường độ, tốc độ mục tiêu, quãng đường và đặc biệt là **ngưỡng nhịp tim an toàn** (cận dưới và cận trên).  
> - **Bước 3:** HLV trưởng xếp lịch từng buổi tập và chọn Nhân viên chăm sóc (Groom) phụ trách đúng khu chuồng của ngựa đó.  
> - **Bước 4:** Hệ thống tự động kiểm tra **trùng lịch hai chiều**: đảm bảo nhân viên không bị trùng khung giờ tập 60 phút, không trùng với lịch chăm sóc/cho ăn hằng ngày và ngựa không bị trùng lịch tiêm phòng/tẩy giun.  
> - **Bước 5:** Nhân viên chăm sóc nhận thông báo và bấm **Xác nhận buổi tập**. Kế hoạch sẽ ở trạng thái *Pending* cho đến khi có ít nhất một buổi tập được xác nhận và tới ngày bắt đầu thì mới tự động kích hoạt sang *Active*."

---

### Slide 12: Luồng 2.2 | Nhịp tim và cảnh báo
**[Hành động]:** Chuyển Slide 12.

> **Lời thoại:**  
> "Sang đến **Luồng 2.2 – Theo dõi nhịp tim và cảnh báo an toàn trong buổi tập**. Đây là phần có sự kết hợp rất chặt chẽ về mặt giao diện real-time ở Frontend:  
> - **Bước 1:** Đúng ngày tập, Nhân viên chăm sóc bấm **Bắt đầu buổi tập**.  
> - **Bước 2:** Hệ thống tiến hành mô phỏng và ghi nhận chỉ số nhịp tim, tốc độ mỗi 1.8 giây, hiển thị trực tiếp lên biểu đồ theo dõi trên màn hình.  
> - **Bước 3:** Nếu có **5 chỉ số liên tiếp vượt ngưỡng an toàn**, hệ thống sẽ **tự động tạm dừng buổi tập** (*PAUSED_PENDING_TRAINER*), đồng thời bắn cảnh báo khẩn cấp tới HLV trưởng. Lúc này ngựa đứng yên (tốc độ về 0) nhưng nhịp tim hồi phục vẫn tiếp tục được ghi nhận. (Ngược lại, nếu nhịp tim về ngưỡng an toàn trước lần thứ 5 thì bộ đếm sẽ reset và buổi tập tiếp tục bình thường).  
> - **Bước 4:** HLV trưởng phải bấm **Xác nhận đã xem cảnh báo** trước, sau đó mới đưa ra quyết định: hoặc **Điều chỉnh giáo án** (giảm cường độ/tốc độ kèm lý do) để tiếp tục tập, hoặc **Dừng buổi tập và chuyển ca khám sang Bác sĩ thú y**.  
> - **Xử lý ngoại lệ quan trọng:** Để đảm bảo an toàn tính mạng cho ngựa, nếu sau **10 phút** kể từ lúc tạm dừng mà HLV trưởng không phản hồi, giao diện sẽ mở quyền cho Nhân viên chăm sóc chủ động **Dừng buổi tập và chuyển thẳng ca cho Bác sĩ thú y**.  
> - Khi buổi tập kết thúc, HLV trưởng chấm điểm phong độ từ 1 đến 10 và Chủ ngựa có thể xem toàn bộ nhật ký tập luyện của ngựa mình.
>
> Vậy khi một ca bất thường được chuyển sang Bác sĩ thú y thì hệ thống sẽ xử lý thế nào? Em xin mời bạn **[Tên TV 3]** – thành viên Backend – trình bày tiếp **Luồng nghiệp vụ số 3**."

**[Hành động]:** Chuyển micro cho Thành viên 3.

---

## PHẦN 4: FLOW 3 – CHĂM SÓC Y TẾ VÀ CHẤN THƯƠNG (THÀNH VIÊN 3 – BACKEND)

### Slide 13: Luồng 3 | Chăm sóc y tế và chấn thương
**[Hành động]:** Chuyển Slide 13.

> **Lời thoại:**  
> "Cảm ơn bạn **[Tên TV 1]**. Kính chào quý thầy cô, em là **[Tên TV 3]**, phụ trách Backend. Em xin trình bày **Luồng 3: Chăm sóc y tế và chấn thương** – đây là luồng có nhiều ràng buộc nghiệp vụ liên kết chặt chẽ giữa Thú y, Huấn luyện, Kho và Tài chính.
>
> Khi có ca bệnh được đẩy vào hộp thư (từ buổi tập bị dừng ở Flow 2 hoặc báo cáo sự cố từ nhân viên chăm sóc):  
> - **Bước 1:** Bác sĩ thú y tiến hành khám lâm sàng, đánh giá ca bệnh và có thể đánh dấu vị trí, mức độ chấn thương trực tiếp lên **Bản đồ chấn thương 2D**.  
> - **Bước 2:** Nếu cần thiết, Bác sĩ thú y kích hoạt lệnh **Khóa huấn luyện (VetLock)** và lập phác đồ điều trị theo từng giai đoạn. Ở phía Backend, ngay khi VetLock được bật, hệ thống tự động hủy toàn bộ buổi tập chưa chạy, tạm dừng giáo án đang hoạt động, và nếu ngựa đang đăng ký giải đấu thì sẽ hủy suất và tạo yêu cầu hoàn lệ phí.  
> - **Bước 3:** Phác đồ điều trị được gửi sang **Quản lý kho** để kiểm tra tồn kho. Nếu đủ thuốc, kho sẽ tiến hành **giữ hàng (Held Stock)** để số thuốc này không bị xuất cho mục đích khác.  
> - **Bước 4:** Bác sĩ thú y xác nhận lại phác đồ và các giai đoạn điều trị dựa trên phản hồi từ kho.  
> - **Bước 5:** Hệ thống tự động **lập hóa đơn theo từng giai đoạn** và gửi cho Chủ ngựa thanh toán. Chủ ngựa thanh toán tuần tự từng giai đoạn (phải hoàn thành giai đoạn N mới thanh toán giai đoạn N+1).
>
> **Về các quyết định và ngoại lệ ở Backend:**  
> - **Trường hợp thiếu vật tư:** Kho báo thiếu và lập đơn mua hàng. Nếu ngày giao dự kiến (ETA) trễ hơn ngày cần thuốc, hệ thống tự động cảnh báo Bác sĩ để điều chỉnh phác đồ hoặc chờ hàng.  
> - **Trường hợp chưa thanh toán:** Hệ thống có job chạy tự động hằng ngày để tạm giữ phác đồ (*On Hold*) nếu quá hạn thanh toán, kho sẽ không xuất thuốc. **Ngoại lệ duy nhất** là các ca cấp cứu mức độ **CRITICAL** – vẫn lập hóa đơn nhưng **không bao giờ bị tạm giữ**, kho được phép xuất thuốc ngay để cứu ngựa.  
> - Nếu Bác sĩ hủy phác đồ đã được thanh toán, hệ thống tự động tạo giao dịch hoàn tiền cho các giai đoạn chưa dùng.  
> - Cuối cùng, khi ngựa hồi phục, chỉ Bác sĩ thú y mới có quyền đóng ca bệnh và gỡ **VetLock** để ngựa quay lại tập luyện.
>
> Tiếp theo, em xin mời bạn **[Tên TV 4]** – thành viên Backend – trình bày về **Luồng nghiệp vụ số 4**."

**[Hành động]:** Chuyển micro cho Thành viên 4.

---

## PHẦN 5: FLOW 4 – CHĂM SÓC CHUỒNG VÀ DINH DƯỠNG (THÀNH VIÊN 4 – BACKEND)

### Slide 14: Luồng 4 | Chăm sóc chuồng và dinh dưỡng
**[Hành động]:** Chuyển Slide 14.

> **Lời thoại:**  
> "Cảm ơn bạn **[Tên TV 3]**. Kính chào quý thầy cô, em là **[Tên TV 4]**, phụ trách Backend. Em xin trình bày **Luồng 4: Chăm sóc chuồng và dinh dưỡng** – đảm bảo hoạt động vận hành hằng ngày tại chuồng trại diễn ra đúng chuẩn và đúng hạn.
>
> Luồng nghiệp vụ bao gồm 5 bước:  
> - **Bước 1:** Hệ thống luôn kiểm tra trạng thái **VetLock** của ngựa để phân định thẩm quyền dinh dưỡng.  
> - **Bước 2:** Nếu ngựa khỏe mạnh, **HLV trưởng** sẽ lập thực đơn dinh dưỡng thông thường. Nhưng nếu ngựa đang bị **VetLock**, hệ thống sẽ khóa quyền của HLV và **chỉ Bác sĩ thú y** mới được lập chế độ ăn điều trị (và nhân viên chăm sóc chỉ được xem, không được tự ý sửa).  
> - **Bước 3:** Sau khi thực đơn được lưu và kho xuất thức ăn, HLV trưởng giao các công việc chăm sóc, cho ăn, dọn chuồng cho **Nhân viên chăm sóc đang hoạt động tại đúng khu chuồng** của ngựa đó.  
> - **Bước 4:** Nhân viên chăm sóc thực hiện công việc theo lịch trình hằng ngày.  
> - **Bước 5:** Nhân viên xác nhận hoàn thành công việc trên hệ thống (chỉ mở nút xác nhận từ 30 phút trước giờ hẹn) và hệ thống lưu vào nhật ký chăm sóc.
>
> **Về xử lý ngoại lệ và cơ chế tự động ở Backend:**  
> - **Yêu cầu vật tư:** Nhân viên chăm sóc có thể gửi yêu cầu cấp phát các vật tư thông thường (như mùn cưa, bàn chải), hệ thống **chặn tuyệt đối** không cho nhân viên yêu cầu thuốc hoặc vaccine. Quản lý kho sẽ duyệt xuất dựa trên tồn kho khả dụng (`Tồn khả dụng = Tồn thực tế - Hàng đang giữ`) và hệ thống tự cảnh báo khi tồn kho xuống dưới ngưỡng an toàn.  
> - **Giám sát SLA (Quá hạn công việc):** Tụi em xây dựng một **SLA Monitor chạy ngầm mỗi 5 phút**. Nếu bất kỳ công việc chăm sóc nào chưa hoàn thành sau **45 phút** kể từ giờ hẹn, hệ thống sẽ tự động đánh dấu trễ hạn và gửi cảnh báo ngay cho Quản lý CLB.  
> - Ngoài ra, khi Quản lý CLB chuyển chuồng cho ngựa, hệ thống tự động đổi chuồng cũ sang trạng thái *Cần dọn* và tạo ngay một công việc dọn chuồng cho nhân viên phụ trách khu đó.
>
> Cuối cùng, em xin mời bạn **[Tên TV 5]** – thành viên Frontend – trình bày **Luồng nghiệp vụ số 5** và phần **Kết luận** của nhóm."

**[Hành động]:** Chuyển micro cho Thành viên 5.

---

## PHẦN 6: FLOW 5 & KẾT LUẬN (THÀNH VIÊN 5 – FRONTEND)

### Slide 15: Luồng 5 | Đăng ký và báo cáo đua ngựa
**[Hành động]:** Chuyển Slide 15.

> **Lời thoại:**  
> "Cảm ơn bạn **[Tên TV 4]**. Kính chào quý thầy cô, em là **[Tên TV 5]**, phụ trách Frontend. Em xin trình bày luồng nghiệp vụ cuối cùng – **Luồng 5: Đăng ký và báo cáo đua ngựa**.
>
> Khi Quản lý CLB nhập và công bố một giải đấu bên ngoài lên hệ thống, quy trình đăng ký sẽ đi qua 5 bước chặt chẽ:  
> - **Bước 1:** Trên giao diện của Chủ ngựa, hệ thống tự động **sàng lọc điều kiện** (tuổi, cân nặng, giống, không bị VetLock, không có phác đồ đang mở, không trùng lịch giải khác) và gắn nhãn *Đủ điều kiện* hoặc *Không đủ điều kiện* kèm lý do rõ ràng. Chủ ngựa chọn đề xuất 1 chú ngựa đủ điều kiện (mỗi chủ chỉ có tối đa 1 suất đang hoạt động cho mỗi giải).  
> - **Bước 2:** Đề xuất được gửi tới **HLV trưởng**. Trong vòng **2 ngày**, HLV trưởng xác nhận ngựa sẵn sàng hoặc từ chối kèm lý do. (Đồng thời, để bảo vệ ngựa, hệ thống chặn không cho HLV xếp lịch tập cường độ cao trong vòng 7 ngày trước ngày thi đấu).  
> - **Bước 3:** Nếu HLV đồng ý, hồ sơ chuyển sang **Bác sĩ thú y** để khám lâm sàng trước đua trong vòng **3 ngày** và ghi kết quả **PASS** hoặc **FAIL**.  
> - **Bước 4:** Nếu **PASS**, hệ thống lập hóa đơn lệ phí (hoặc chuyển thẳng sang *Đã đăng ký* nếu giải miễn phí). Chủ ngựa có **2 ngày** để thanh toán qua **VNPay Sandbox**. Đặc biệt, hệ thống chỉ xác nhận đã thanh toán sau khi Backend xác minh thành công chữ ký từ VNPay IPN chứ không dựa vào trang trả về trên trình duyệt.  
> - **Bước 5:** Sau khi giải đấu diễn ra, **Quản lý CLB** nhập kết quả chính thức (thứ hạng, thời gian về đích), hệ thống tự động tính tiền thưởng theo bảng giải và cập nhật vào hồ sơ ngựa cho Chủ ngựa theo dõi.
>
> **Về xử lý ngoại lệ:**  
> - **Khi hết suất thi đấu:** Các đề xuất mới sẽ tự động xếp vào **Danh sách chờ (Waitlist)** theo thứ tự thời gian. Nếu có suất nào bị hủy hoặc quá hạn ở bất kỳ bước nào, hệ thống tự động đôn ngựa đầu tiên trong danh sách chờ lên.  
> - **Khi HLV trưởng từ chối:** Chủ ngựa có 2 ngày để chọn **Giữ ngựa** (hệ thống kiểm tra lại điều kiện), **Đổi sang ngựa khác**, **Hủy đề xuất**, hoặc gửi **Khiếu nại** lên Quản lý CLB xem xét.  
> - **Khi Bác sĩ đánh giá FAIL:** Hồ sơ đóng với trạng thái *VET_FAILED*, nhả suất cho danh sách chờ và chú ngựa đó không được đăng ký lại giải này nữa."

---

### Slide 16: Kết quả đạt được và hạn chế
**[Hành động]:** Chuyển Slide 16.

> **Lời thoại:**  
> "Để khép lại phần trình bày, em xin tổng kết những kết quả đạt được và hạn chế hiện tại của dự án HorseTrack:  
> - **Về kết quả đạt được:** Nhóm em đã xây dựng hoàn chỉnh nền tảng quản lý tập trung hồ sơ ngựa và chăm sóc; số hóa quy trình lập kế hoạch, theo dõi buổi tập và cảnh báo an toàn; chuẩn hóa quy trình y tế, quản lý chuồng trại và kho vật tư; đồng thời mang lại sự minh bạch tuyệt đối qua cổng chủ ngựa và hệ thống hóa đơn, thanh toán trực tuyến.  
> - **Về hạn chế:** Hiện tại các chỉ số nhịp tim, tốc độ trong buổi tập vẫn đang ở dạng **mô phỏng**; cổng thanh toán VNPay đang chạy ở môi trường **Sandbox** thử nghiệm; việc tích hợp trực tiếp cảm biến **IoT** thực tế và kiểm chứng triển khai tại một câu lạc bộ ngoài đời thực sẽ là mục tiêu phát triển tiếp theo của nhóm trong tương lai."

---

### Slide 17: Cảm ơn & Hỏi đáp
**[Hành động]:** Chuyển Slide 17. Cả 5 thành viên cùng bước lên đứng thành hàng ngang, cúi chào hội đồng.

> **Lời thoại:**  
> "Trên đây là toàn bộ phần thuyết trình của Nhóm 3 về hệ thống **HorseTrack**. Địa chỉ website triển khai thực tế của nhóm em là `horsetrack-swp391.vercel.app`.  
> Nhóm em xin chân thành cảm ơn quý thầy cô đã lắng nghe và rất mong nhận được những câu hỏi cũng như góp ý từ hội đồng để nhóm hoàn thiện sản phẩm tốt hơn ạ!"

---

## MẸO NHỎ KHI THUYẾT TRÌNH NHÓM
1. **Chuyển giao mượt mà:** Ở cuối mỗi phần đều đã có sẵn câu chuyển tiếp (handover) sang thành viên kế tiếp, các bạn nhớ nhìn nhau và trao micro dứt khoát.
2. **Nhấn mạnh đúng vai trò FE/BE:** Các bạn **FE (TV1, TV5)** khi nói về Flow 2 và Flow 5 có thể mở kết hợp giao diện thực tế (biểu đồ nhịp tim real-time, mô hình 3D, màn hình sàng lọc giải đấu). Các bạn **BE (TV2, TV3, TV4)** khi nói về Flow 1, 3, 4 nên nhấn mạnh vào các quy tắc nghiệp vụ (Business Rules), tính toàn vẹn dữ liệu, Audit Log và các Job chạy ngầm (SLA Monitor, VetLock, Stock Hold).
