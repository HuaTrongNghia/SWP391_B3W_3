import { http } from '../../api/http';
import { be, beData, USE_BACKEND } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';
import { addAudit, type Actor } from '../../api/managerApi';
import type { StallRow } from '../stall-transfer/transferApi';

export const CODE_MAX = 20;
export const ZONE_MAX = 50;
export const FEE_MAX = 9999999999.99;

export interface StallDraft { code: string; zone: string; fee: string }
export interface CreatedStall { stallId: number | string; stallCode: string; barnZone: string; cleanStatus: string; monthlyBaseFee: number; capacity: number; currentHorseId: null }
export interface ZoneOption { label: string; value: string }

const HIDDEN = /[\p{Cc}\p{Cf}]/u;
const FEE = /^\d{1,10}(\.\d{1,2})?$/;

const clean = (value: string) => value.normalize('NFC').trim();
export const stallCode = (value: string) => clean(value).toUpperCase();
const same = (a: string, b: string) => clean(a).toLocaleLowerCase('vi') === clean(b).toLocaleLowerCase('vi');

export const zoneOptions = (stalls: StallRow[]): ZoneOption[] => {
  const seen = new Map<string, ZoneOption>();
  for (const s of stalls) {
    const value = s.beZone ?? s.zone;
    if (!seen.has(value.toLocaleLowerCase('vi'))) seen.set(value.toLocaleLowerCase('vi'), { label: s.zone, value });
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label, 'vi'));
};

export const resolveZone = (input: string, zones: ZoneOption[]) => {
  const text = clean(input);
  return zones.find((z) => same(z.value, text) || same(z.label, text))?.value ?? text;
};

export const stallProblem = (draft: StallDraft, stalls: StallRow[]) => {
  const code = stallCode(draft.code);
  const zone = clean(draft.zone);
  const fee = draft.fee.trim();
  if (!code) return 'Nhập mã chuồng.';
  if (code.length > CODE_MAX) return `Mã chuồng tối đa ${CODE_MAX} ký tự.`;
  if (HIDDEN.test(code)) return 'Mã chuồng không được chứa ký tự điều khiển hoặc ký tự ẩn.';
  if (stalls.some((s) => same(s.id, code))) return `Mã chuồng ${code} đã tồn tại.`;
  if (!zone) return 'Chọn hoặc nhập khu chuồng.';
  if (zone.length > ZONE_MAX) return `Tên khu tối đa ${ZONE_MAX} ký tự.`;
  if (HIDDEN.test(zone)) return 'Tên khu không được chứa ký tự điều khiển hoặc ký tự ẩn.';
  if (fee && (!FEE.test(fee) || Number(fee) > FEE_MAX)) return 'Phí lưu chuồng là số không âm, tối đa 9.999.999.999,99 ₫ và tối đa 2 chữ số thập phân.';
  return '';
};

export const stallCreateApi = {
  async create(draft: StallDraft, stalls: StallRow[], actor: Actor): Promise<CreatedStall> {
    const problem = stallProblem(draft, stalls);
    if (problem) throw new Error(problem);
    const zones = zoneOptions(stalls);
    const body = { stallCode: stallCode(draft.code), barnZone: resolveZone(draft.zone, zones), monthlyBaseFee: draft.fee.trim() ? Number(draft.fee.trim()) : null };
    if (USE_BACKEND) {
      const created = await beData<CreatedStall>(be.post('/stalls', body));
      invalidate('stalls');
      return created;
    }
    const row = { id: body.stallCode, zone: body.barnZone, horseId: null, horse: null, status: 'CLEAN', groom: 'Chưa phân công', monthlyFee: body.monthlyBaseFee ?? 0, capacity: 1 };
    await http.post('/stalls', row);
    await addAudit(actor, { action: 'CREATE_STALL', label: 'Tạo chuồng', object: `${row.id} · ${row.zone}`, area: 'reg' });
    return { stallId: row.id, stallCode: row.id, barnZone: row.zone, cleanStatus: 'CLEAN', monthlyBaseFee: row.monthlyFee, capacity: 1, currentHorseId: null };
  },

  async remove(stall: StallRow, actor: Actor): Promise<void> {
    if (stall.horseId) throw new Error('Không thể xóa vì có ngựa trong chuồng.');
    if (USE_BACKEND) {
      await beData(be.delete(`/stalls/${stall.beId ?? stall.id}`));
      invalidate('stalls');
      return;
    }
    await http.delete(`/stalls/${stall.id}`);
    await addAudit(actor, { action: 'DELETE_STALL', label: 'Xóa chuồng', object: `${stall.id} · ${stall.zone}`, area: 'reg' });
  },
};
