import { isOpenProtocol } from '../../api/vetApi/labels';
import type { Protocol, VetCase } from '../../api/vetApi/types';

type GateHorse = { trainingLocked?: boolean | null } | undefined;

export const protocolsOfCase = (c: Pick<VetCase, 'id' | 'beId'>, protocols: Protocol[]) =>
  protocols.filter((p) => p.caseId === c.id || (!!c.beId && p.caseId === String(c.beId)));

export const needsTreatment = (c: VetCase, horse: GateHorse) =>
  c.requiresTreatment ?? (c.status === 'MONITORING' && !!horse?.trainingLocked);

export const recoveryBlockReason = (c: VetCase, horse: GateHorse, protocols: Protocol[]): string | null => {
  const own = protocolsOfCase(c, protocols);
  const required = needsTreatment(c, horse) && !own.some((p) => p.state === 'COMPLETED');
  const open = own.find(isOpenProtocol) ?? protocols.find((p) => p.horseId === c.horseId && isOpenProtocol(p));
  if (open) return `${required ? 'Cần hoàn thành' : 'Hoàn tất hoặc hủy'} phác đồ ${open.id} trước khi xác nhận hồi phục.`;
  return required ? 'Cần lập và hoàn thành phác đồ điều trị trước khi xác nhận hồi phục.' : null;
};
