export const ACTION_LABEL: Record<string, string> = {
  LOGIN: 'Đăng nhập', LOGOUT: 'Đăng xuất', LOCK_ACCOUNT: 'Khóa tài khoản', UNLOCK_ACCOUNT: 'Mở khóa tài khoản', CHANGE_ROLE: 'Đổi vai trò',
  CREATE: 'Tạo mới', UPDATE: 'Cập nhật', DELETE: 'Xóa',
  CREATE_STAFF: 'Tạo tài khoản nhân viên', CONFIRM_STAFF_ACCOUNT: 'Nhân viên xác nhận tài khoản', RESEND_STAFF_CONFIRM: 'Gửi lại email xác nhận',
  CHANGE_STAFF_EMAIL: 'Đổi email nhân viên', DELETE_STAFF_ACCOUNT: 'Xóa tài khoản nhân viên', REGISTER_OWNER: 'Chủ ngựa đăng ký tài khoản',
  UPDATE_PROFILE: 'Cập nhật hồ sơ cá nhân', UPDATE_AVATAR: 'Đổi ảnh đại diện', SUSPEND_SERVICE: 'Tạm ngưng dịch vụ chủ ngựa', REACTIVATE_SERVICE: 'Mở lại dịch vụ chủ ngựa',
  REQUEST_ASSIGNMENT: 'Gửi yêu cầu phân công', ASSIGN_TRAINER: 'Phân công HLV phụ trách ngựa', UNASSIGN_TRAINER: 'Bỏ phân công HLV',
  ASSIGN_GROOM_ZONE: 'Phân khu cho Người chăm ngựa', UNASSIGN_GROOM_ZONE: 'Bỏ phân khu Người chăm ngựa',
  APPROVE_HORSE: 'Phê duyệt hồ sơ ngựa', REJECT_HORSE: 'Từ chối hồ sơ ngựa', DELETE_HORSE: 'Xóa hồ sơ ngựa',
  UPLOAD_REG_DOC: 'Tải lên giấy tờ hồ sơ', DELETE_REG_DOC: 'Xóa giấy tờ hồ sơ',
  CREATE_STALL: 'Tạo chuồng', DELETE_STALL: 'Xóa chuồng', UPDATE_STALL_FEE: 'Cập nhật phí chuồng', UPDATE_STALL_STATUS: 'Cập nhật trạng thái chuồng',
  VET_LOCK: 'Khóa huấn luyện', VET_UNLOCK: 'Mở khóa huấn luyện', UPDATE_HEALTH_STATUS: 'Cập nhật tình trạng sức khỏe', HORSE_RECOVERED: 'Ngựa đã hồi phục',
  MARK_INJURY: 'Đánh dấu chấn thương', REMOVE_INJURY: 'Bỏ đánh dấu chấn thương', MARK_EMERGENCY: 'Đánh dấu cấp cứu',
  RECORD_VACCINATION: 'Ghi nhận tiêm phòng', VACCINATION_STOCK_REQUEST: 'Yêu cầu kho cấp vắc-xin', DEWORM: 'Tẩy giun',
  ADD_PROTOCOL_ITEM: 'Thêm thuốc vào phác đồ', COMPLETE_PHASE: 'Hoàn thành giai đoạn điều trị', START_PHASE_EARLY: 'Bắt đầu sớm giai đoạn điều trị',
  FINISH_PHASE_EARLY: 'Kết thúc sớm giai đoạn điều trị', PROTOCOL_PAYMENT_HOLD: 'Tạm dừng phác đồ chờ thanh toán', PROTOCOL_PAYMENT_RESUME: 'Tiếp tục phác đồ sau thanh toán',
  ISSUE_PHASE_INVOICE: 'Phát hành hóa đơn giai đoạn điều trị', REVISE_PROTOCOL_SUPPLEMENT: 'Điều chỉnh yêu cầu thuốc bổ sung', ISSUE_SUPPLEMENT_INVOICE: 'Phát hành hóa đơn thuốc bổ sung',
  UPDATE_TRAINING_PLAN: 'Cập nhật giáo án', UPDATE_TRAINING_PLAN_GUIDE: 'Sửa hướng dẫn giáo án', CANCEL_TRAINING_PLAN: 'Hủy giáo án',
  RESUME_TRAINING_PLAN: 'Chạy lại giáo án', FORCE_CANCEL_TRAINING_PLAN: 'Hủy cưỡng chế giáo án', SET_PLAN_TRACK: 'Gán loại đường cho giáo án',
  FORCE_CLOSE_SESSION: 'Đóng cưỡng chế buổi tập', START_SESSION: 'Bắt đầu buổi tập', PAUSE_SESSION: 'Tạm dừng buổi tập', RESUME_SESSION: 'Tiếp tục buổi tập',
  STOP_SESSION: 'Dừng buổi tập', RESUME_AFTER_RECOVERY: 'Tiếp tục tập sau hồi phục', TRAINING_ALERT: 'Cảnh báo vượt ngưỡng khi tập',
  ACKNOWLEDGE_ALERT: 'HLV xác nhận cảnh báo', REPORT_TRAINING_INCIDENT: 'Báo sự cố khi tập', DEMO_TRAINER_TIMEOUT: 'Demo HLV không phản hồi',
  COMPLETE_CARE_TASK: 'Hoàn thành việc chăm sóc',
  CREATE_NUTRITION_PLAN: 'Tạo thực đơn dinh dưỡng', UPDATE_NUTRITION_PLAN: 'Cập nhật thực đơn dinh dưỡng', CANCEL_NUTRITION_PLAN: 'Hủy thực đơn dinh dưỡng',
  DELETE_NUTRITION_PLAN: 'Xóa thực đơn dinh dưỡng', ISSUE_NUTRITION_STOCK: 'Xuất kho thức ăn theo thực đơn',
  APPROVE_DIET_REQUEST: 'Duyệt đề nghị khẩu phần', REJECT_DIET_REQUEST: 'Từ chối đề nghị khẩu phần',
  CANCEL_INVOICE: 'Hủy hóa đơn', PAYMENT_VERIFIED: 'Xác nhận thanh toán', REFUND_REQUESTED: 'Tạo yêu cầu hoàn tiền', REFUND_CONFIRMED: 'Xác nhận đã hoàn tiền',
  CREATE_TOURNAMENT: 'Nhập giải đấu', UPDATE_TOURNAMENT: 'Sửa giải đấu', PUBLISH_TOURNAMENT: 'Công bố giải đấu', FINISH_TOURNAMENT: 'Kết thúc giải đấu',
  RECORD_RACE_RESULT: 'Nhập kết quả thi đấu', CREATE_RACE_PROPOSAL: 'Chủ ngựa đề xuất thi đấu', RACE_PROPOSAL: 'Đề xuất thi đấu',
  RACE_REGISTERED: 'Đăng ký thi đấu thành công', RACE_PROMOTE_FROM_WAITLIST: 'Lên suất từ hàng chờ', RACE_PAID_AFTER_CLOSE: 'Đóng lệ phí sau khi hết hạn',
  TRAINER_APPROVE_RACE: 'HLV xác nhận thi đấu', TRAINER_REJECT_RACE: 'HLV từ chối thi đấu', PRERACE_EXAM_PASS: 'Khám trước thi đấu đạt',
  OWNER_KEEP_RACE: 'Chủ ngựa giữ ngựa thi đấu', OWNER_CHANGE_RACE: 'Chủ ngựa đổi ngựa thi đấu', OWNER_CHANGE_RACE_REPLACEMENT: 'Tạo đề xuất thay ngựa',
  RACE_COMPLAINT: 'Gửi khiếu nại thi đấu', RACE_COMPLAINT_ACCEPTED: 'Chấp nhận khiếu nại thi đấu', RACE_COMPLAINT_REJECTED: 'Từ chối khiếu nại thi đấu',
  RACE_AUTO_EXPIRE: 'Tự hủy đề xuất quá hạn', RACE_AUTO_INELIGIBLE: 'Tự đóng đề xuất không đủ điều kiện', RACE_AUTO_NO_SLOT: 'Tự đóng đề xuất hết suất',
  RACE_INJURY_WITHDRAW: 'Rút khỏi giải do chấn thương', RACE_TOURNAMENT_FINISHED: 'Giải đấu đã kết thúc',
};

const WORD: Record<string, string> = {
  CREATE: 'tạo', ADD: 'thêm', UPDATE: 'cập nhật', EDIT: 'sửa', DELETE: 'xóa', REMOVE: 'bỏ', CANCEL: 'hủy', APPROVE: 'duyệt', REJECT: 'từ chối',
  CONFIRM: 'xác nhận', CONFIRMED: 'đã xác nhận', ISSUE: 'xuất', ASSIGN: 'phân công', UNASSIGN: 'bỏ phân công', START: 'bắt đầu', STOP: 'dừng',
  PAUSE: 'tạm dừng', RESUME: 'tiếp tục', FINISH: 'kết thúc', COMPLETE: 'hoàn thành', RECORD: 'ghi nhận', REQUEST: 'yêu cầu', REQUESTED: 'đã yêu cầu',
  PUBLISH: 'công bố', LOCK: 'khóa', UNLOCK: 'mở khóa', UPLOAD: 'tải lên', SET: 'đặt', MARK: 'đánh dấu', FORCE: 'cưỡng chế', AUTO: 'tự động',
  PLAN: 'kế hoạch', TRAINING: 'huấn luyện', SESSION: 'buổi tập', NUTRITION: 'dinh dưỡng', STOCK: 'kho', INVOICE: 'hóa đơn', PAYMENT: 'thanh toán',
  REFUND: 'hoàn tiền', TOURNAMENT: 'giải đấu', RACE: 'thi đấu', HORSE: 'ngựa', STALL: 'chuồng', STAFF: 'nhân viên', ACCOUNT: 'tài khoản',
  PROTOCOL: 'phác đồ', PHASE: 'giai đoạn', ITEM: 'mặt hàng', VACCINATION: 'tiêm phòng', ALERT: 'cảnh báo', TASK: 'việc', CARE: 'chăm sóc',
  DIET: 'khẩu phần', ZONE: 'khu', GROOM: 'người chăm ngựa', TRAINER: 'HLV', OWNER: 'chủ ngựa', VET: 'bác sĩ', EMAIL: 'email', DOC: 'giấy tờ',
  FEE: 'phí', STATUS: 'trạng thái', RESULT: 'kết quả', COMPLAINT: 'khiếu nại', PROFILE: 'hồ sơ', SERVICE: 'dịch vụ', INJURY: 'chấn thương',
};

export const actionLabel = (code?: string | null) => {
  const key = (code ?? '').trim().toUpperCase();
  if (!key) return '—';
  if (ACTION_LABEL[key]) return ACTION_LABEL[key];
  const text = key.split('_').filter(Boolean).map((w) => WORD[w] ?? w.toLowerCase()).join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
