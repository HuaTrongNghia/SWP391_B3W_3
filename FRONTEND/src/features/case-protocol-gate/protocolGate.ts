import type { VetCase } from '../../api/vetApi/types';

type GateCase = Pick<VetCase, 'status' | 'requiresTreatment'>;
type GateHorse = { trainingLocked?: boolean | null } | undefined;

export const MONITOR_ONLY_TEXT = 'Ngựa chỉ đang được theo dõi, chưa cần phác đồ. Khi ngựa tập lại, nếu Mã phu báo vượt ngưỡng và HLV gửi bác sĩ, hệ thống lập ca khám mới. Khám ca mới đó, kết luận “Cần điều trị” thì mới tạo được phác đồ.';

export const isMonitorOnly = (c: GateCase, horse: GateHorse) =>
  c.status === 'MONITORING' && c.requiresTreatment !== true && !horse?.trainingLocked;

export const protocolBlockReason = (c: GateCase, horse: GateHorse): string | null => {
  if (c.status === 'CLOSED') return 'Ca khám đã đóng.';
  if (c.status === 'NEW') return 'Khám & kết luận “Cần điều trị” trước khi lập phác đồ.';
  if (isMonitorOnly(c, horse)) return MONITOR_ONLY_TEXT;
  return null;
};
