import { HORSE_BREEDS } from '../../api/ownerApi/labels';
import type { EntryHistory, EntryStatus, OwnerAction, Prize, RaceEntry, RaceTournament, TournamentDraft } from './types';
import { nameProblem, normalizeName } from '../name-rules';

export const HOLD_DAYS: Partial<Record<EntryStatus, number>> = { WAITING_TRAINER: 2, OWNER_REVIEW: 2, WAITING_VET_EXAM: 3, WAITING_PAYMENT: 2 };
export const EXPIRED_STATUS: Partial<Record<EntryStatus, EntryStatus>> = { WAITING_TRAINER: 'TRAINER_EXPIRED', OWNER_REVIEW: 'OWNER_EXPIRED', WAITING_VET_EXAM: 'VET_EXPIRED', WAITING_PAYMENT: 'PAYMENT_EXPIRED' };
export const HOLDING: EntryStatus[] = ['WAITING_TRAINER', 'OWNER_REVIEW', 'WAITING_VET_EXAM', 'WAITING_PAYMENT', 'REGISTERED', 'RESULT_RECORDED'];
export const ACTIVE: EntryStatus[] = ['WAITLISTED', ...HOLDING];
export const TRAINER_CONFIRMED: EntryStatus[] = ['WAITING_VET_EXAM', 'WAITING_PAYMENT', 'REGISTERED'];
export const CANCELLABLE: EntryStatus[] = ['WAITLISTED', 'WAITING_TRAINER', 'WAITING_VET_EXAM', 'WAITING_PAYMENT'];
export const OWNER_ACTIONS: OwnerAction[] = ['KEEP', 'CHANGE', 'CANCEL'];
export const PRE_RACE_REST_DAYS = 7;

const pad = (n: number) => String(n).padStart(2, '0');
export const toIsoMinute = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const toIsoDay = (d: Date) => toIsoMinute(d).slice(0, 10);
export const parseIso = (iso: string) => {
  const [day, time = '00:00'] = iso.split('T');
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
};
export const fmtDate = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
export const fmtDateTime = (iso: string | null | undefined) => (iso ? `${fmtDate(iso)}${iso.length > 10 ? ` ${iso.slice(11, 16)}` : ''}` : '—');
export const endOfDay = (isoDay: string) => `${isoDay.slice(0, 10)}T23:59`;
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

export const stageDeadline = (status: EntryStatus, now: Date, registrationDeadline: string) => {
  const days = HOLD_DAYS[status];
  if (!days) return null;
  const byRule = toIsoMinute(addDays(now, days));
  const cap = endOfDay(registrationDeadline);
  return byRule < cap ? byRule : cap;
};

export const countdown = (deadline: string | null, now: Date) => {
  if (!deadline) return '';
  const ms = parseIso(deadline).getTime() - now.getTime();
  if (ms <= 0) return 'đã quá hạn';
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(h / 24);
  return d > 0 ? `còn ${d} ngày ${h % 24} giờ` : h > 0 ? `còn ${h} giờ` : `còn ${Math.max(1, Math.floor(ms / 60000))} phút`;
};

export const registrationOpen = (t: RaceTournament, now: Date) => t.status === 'PUBLISHED' && toIsoMinute(now) <= endOfDay(t.registrationDeadline);

export interface HorseFacts {
  id: string; name: string; breed: string; age: number; weightKg: number | null; owner: string;
  trainingLocked?: boolean; health?: string; inTreatment?: boolean; approved?: boolean;
}

export const eligibilityReasons = (h: HorseFacts, t: RaceTournament, busyDates: string[]) => {
  const reasons: string[] = [];
  if (t.minAgeYears != null && h.age < t.minAgeYears) reasons.push(`Tuổi ${h.age} nhỏ hơn tối thiểu ${t.minAgeYears}`);
  if (t.maxAgeYears != null && h.age > t.maxAgeYears) reasons.push(`Tuổi ${h.age} lớn hơn tối đa ${t.maxAgeYears}`);
  if (h.weightKg == null && (t.minWeightKg != null || t.maxWeightKg != null)) reasons.push('Chưa có cân nặng trong hồ sơ');
  if (h.weightKg != null && t.minWeightKg != null && h.weightKg < t.minWeightKg) reasons.push(`Cân nặng ${h.weightKg} kg dưới mức ${t.minWeightKg} kg`);
  if (h.weightKg != null && t.maxWeightKg != null && h.weightKg > t.maxWeightKg) reasons.push(`Cân nặng ${h.weightKg} kg vượt mức ${t.maxWeightKg} kg`);
  if (t.allowedBreeds.length > 0 && !t.allowedBreeds.includes(h.breed)) reasons.push(`Giống ${h.breed} không thuộc danh sách giải nhận`);
  if (h.trainingLocked) reasons.push('Trạng thái: Ngựa đang bị khóa y tế (VetLock)');
  if (h.health === 'INJURED' || h.health === 'QUARANTINE') reasons.push(h.health === 'INJURED' ? 'Đang chấn thương' : 'Đang cách ly');
  if (h.inTreatment) reasons.push('Đang trong phác đồ điều trị');
  if (h.approved === false) reasons.push('Hồ sơ ngựa chưa được duyệt');
  if (busyDates.includes(t.raceDate)) reasons.push('Đã đăng ký giải khác cùng ngày thi đấu');
  return reasons;
};

export const formScore = (results: { rank: number; field: number }[], evaluations: number[]) => {
  const recent = results.slice(0, 3).filter((r) => r.field > 1);
  const race = recent.length ? recent.reduce((s, r) => s + (1 - (r.rank - 1) / (r.field - 1)), 0) / recent.length : null;
  const evals = evaluations.slice(0, 5);
  const train = evals.length ? evals.reduce((s, x) => s + x, 0) / evals.length / 10 : null;
  const parts = [race, train].filter((x): x is number => x != null);
  return parts.length ? Math.round((parts.reduce((s, x) => s + x, 0) / parts.length) * 100) : 50;
};

export const holdingCount = (entries: RaceEntry[]) => entries.filter((e) => HOLDING.includes(e.status)).length;
export const waitlist = (entries: RaceEntry[]) => entries.filter((e) => e.status === 'WAITLISTED').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const withQueuePositions = (entries: RaceEntry[]) => {
  const order = new Map(waitlist(entries).map((e, i) => [e.id, i + 1]));
  return entries.map((e) => ({ ...e, queuePosition: order.get(e.id) ?? null }));
};

const log = (e: RaceEntry, at: Date, text: string, tone?: EntryHistory['tone']): EntryHistory[] => [{ at: toIsoMinute(at), who: 'Hệ thống', text, tone }, ...e.history];

export const sweepTournament = (t: RaceTournament, entries: RaceEntry[], now: Date) => {
  const nowIso = toIsoMinute(now);
  const changed = new Set<string>();
  let rows = entries.map((e) => {
    const expiredTo = EXPIRED_STATUS[e.status];
    if (expiredTo && e.stageDeadline && e.stageDeadline < nowIso) {
      changed.add(e.id);
      return { ...e, status: expiredTo, stageDeadline: null, history: log(e, now, 'quá hạn giữ chỗ · mất suất', 'danger') };
    }
    return e;
  });
  const open = nowIso <= endOfDay(t.registrationDeadline);
  if (open) {
    let free = t.slots - holdingCount(rows);
    for (const head of waitlist(rows)) {
      if (free <= 0) break;
      free -= 1;
      changed.add(head.id);
      rows = rows.map((e) => (e.id === head.id ? { ...e, status: 'WAITING_TRAINER' as EntryStatus, stageDeadline: stageDeadline('WAITING_TRAINER', now, t.registrationDeadline), history: log(e, now, 'có suất trống · chuyển sang chờ HLV xác nhận', 'success') } : e));
    }
  } else {
    rows = rows.map((e) => {
      if (e.status !== 'WAITLISTED') return e;
      changed.add(e.id);
      return { ...e, status: 'NO_SLOT' as EntryStatus, history: log(e, now, 'hết hạn đăng ký · không còn suất', 'danger') };
    });
  }
  return { rows: withQueuePositions(rows), changed };
};

export const criteriaText = (t: RaceTournament) => {
  const parts: string[] = [];
  if (t.minAgeYears != null || t.maxAgeYears != null) parts.push(`Tuổi ${t.minAgeYears ?? '…'}–${t.maxAgeYears ?? '…'}`);
  if (t.minWeightKg != null || t.maxWeightKg != null) parts.push(`Cân nặng ${t.minWeightKg ?? '…'}–${t.maxWeightKg ?? '…'} kg`);
  const everyBreed = t.allowedBreeds.length === 0 || HORSE_BREEDS.every((b) => t.allowedBreeds.includes(b));
  parts.push(everyBreed ? 'Mọi giống' : `Giống: ${t.allowedBreeds.join(', ')}`);
  return parts.join(' · ');
};

export const prizeFor = (rank: number, prizes: Prize[]) => prizes.find((p) => p.rank === rank)?.amount ?? 0;

export const MIN_DAYS_BEFORE_RACE = 5;
export const MIN_DEADLINE_GAP_DAYS = 3;
export const shiftDay = (isoDay: string, days: number) => toIsoDay(addDays(parseIso(isoDay), days));

const missing = (v: number | null) => v == null || Number.isNaN(v);

export const MIN_PRIZE_RANKS = 1;
export const DEFAULT_PRIZE_RANKS = 3;
export const MAX_PRIZE_RANKS = 5;
export const withPrizeRanks = (prizes: Prize[]): Prize[] => {
  const sorted = [...prizes].sort((a, b) => a.rank - b.rank).slice(0, MAX_PRIZE_RANKS);
  if (!sorted.length) return Array.from({ length: DEFAULT_PRIZE_RANKS }, (_, i) => ({ rank: i + 1, amount: Number.NaN }));
  return sorted.map((p) => ({ rank: p.rank, amount: p.amount }));
};
export const PRIZE_FEE_MULTIPLIER = 5;
export const MIN_SLOTS = 3;
export const MAX_SLOTS = 500;
export const DEFAULT_MIN_SLOTS = 3;
export const MAX_FEE_VND = 9999999999;
export const MAX_PRIZE_VND = 9000000000000000;
export const minPrizeFor = (entryFee: number) => (Number.isFinite(entryFee) && entryFee > 0 ? entryFee * PRIZE_FEE_MULTIPLIER : 0);
export const prizeProblem = (prizes: Prize[], entryFee: number, slots: number): string | null => {
  if (prizes.length < MIN_PRIZE_RANKS || prizes.length > MAX_PRIZE_RANKS) return `Giải thưởng có từ ${MIN_PRIZE_RANKS} đến ${MAX_PRIZE_RANKS} hạng`;
  if (prizes.some((p) => !(p.amount > 0))) return 'Nhập tiền thưởng (VND) lớn hơn 0 cho mỗi hạng';
  if (prizes.some((p) => p.amount > MAX_PRIZE_VND)) return 'Tiền thưởng quá lớn';
  if (new Set(prizes.map((p) => p.rank)).size !== prizes.length) return 'Hai khoản thưởng không được trùng hạng';
  if (Number.isInteger(slots) && prizes.length > slots) return `Số hạng thưởng không vượt số suất tối đa (${slots})`;
  const floor = minPrizeFor(entryFee);
  if (floor && prizes.some((p) => p.amount < floor)) return `Mỗi khoản thưởng ít nhất gấp ${PRIZE_FEE_MULTIPLIER} lần lệ phí (${floor.toLocaleString('vi-VN')} VND)`;
  const sorted = [...prizes].sort((a, b) => a.rank - b.rank);
  if (sorted.some((p, i) => i > 0 && p.amount >= sorted[i - 1].amount)) return 'Hạng sau phải có tiền thưởng thấp hơn hạng trước';
  return null;
};
export const MIN_WEIGHT_KG = 50;
export const MAX_WEIGHT_KG = 1500;


export const validateTournament = (d: TournamentDraft, todayIso: string, original?: Pick<TournamentDraft, 'raceDate' | 'registrationDeadline'>) => {
  const errors: Partial<Record<keyof TournamentDraft, string>> = {};
  const earliestRace = shiftDay(todayIso, MIN_DAYS_BEFORE_RACE);
  const datesUnchanged = !!original && original.raceDate === d.raceDate && original.registrationDeadline === d.registrationDeadline;
  const nameError = nameProblem(d.name, 'Tên giải', 150);
  if (nameError) errors.name = nameError;
  else if (normalizeName(d.name).length < 5) errors.name = 'Tên giải ít nhất 5 ký tự';
  const organizerError = nameProblem(d.organizer, 'Ban tổ chức', 150);
  if (organizerError) errors.organizer = organizerError;
  const locationError = nameProblem(d.location, 'Địa điểm', 100);
  if (locationError) errors.location = locationError;
  if (!d.raceDate) errors.raceDate = 'Chọn ngày thi đấu';
  else if (!datesUnchanged && d.raceDate < earliestRace) errors.raceDate = `Ngày thi đấu phải sau hôm nay ít nhất ${MIN_DAYS_BEFORE_RACE} ngày (từ ${fmtDate(earliestRace)})`;
  if (!d.registrationDeadline) errors.registrationDeadline = 'Chọn hạn đăng ký';
  else if (!datesUnchanged && d.registrationDeadline < todayIso) errors.registrationDeadline = 'Hạn đăng ký không ở quá khứ';
  else if (!datesUnchanged && d.raceDate && d.registrationDeadline > shiftDay(d.raceDate, -MIN_DEADLINE_GAP_DAYS)) errors.registrationDeadline = `Hạn đăng ký phải trước ngày thi đấu ít nhất ${MIN_DEADLINE_GAP_DAYS} ngày (chậm nhất ${fmtDate(shiftDay(d.raceDate, -MIN_DEADLINE_GAP_DAYS))})`;
  if (!(d.distanceM >= 200 && d.distanceM <= 5000)) errors.distanceM = 'Cự ly 200–5000 m';
  if (missing(d.entryFee) || d.entryFee < 0) errors.entryFee = 'Nhập lệ phí (VND), không âm';
  else if (d.entryFee > MAX_FEE_VND) errors.entryFee = 'Lệ phí tối đa 10 chữ số';
  if (!(Number.isInteger(d.minSlots) && d.minSlots >= MIN_SLOTS && d.minSlots <= MAX_SLOTS)) errors.minSlots = `Số suất tối thiểu từ ${MIN_SLOTS} đến ${MAX_SLOTS}`;
  if (!(Number.isInteger(d.slots) && d.slots >= MIN_SLOTS && d.slots <= MAX_SLOTS)) errors.slots = `Số suất tối đa từ ${MIN_SLOTS} đến ${MAX_SLOTS}`;
  else if (Number.isInteger(d.minSlots) && d.slots < d.minSlots) errors.slots = 'Số suất tối đa phải lớn hơn hoặc bằng số suất tối thiểu';
  if (missing(d.minAgeYears)) errors.minAgeYears = 'Nhập tuổi tối thiểu';
  else if (!(Number.isInteger(d.minAgeYears) && (d.minAgeYears as number) >= 1 && (d.minAgeYears as number) <= 40)) errors.minAgeYears = 'Tuổi 1–40';
  if (missing(d.maxAgeYears)) errors.maxAgeYears = 'Nhập tuổi tối đa';
  else if (!(Number.isInteger(d.maxAgeYears) && (d.maxAgeYears as number) >= 1 && (d.maxAgeYears as number) <= 40)) errors.maxAgeYears = 'Tuổi 1–40';
  else if (!missing(d.minAgeYears) && (d.minAgeYears as number) > (d.maxAgeYears as number)) errors.maxAgeYears = 'Tuổi tối đa phải ≥ tối thiểu';
  if (missing(d.minWeightKg)) errors.minWeightKg = 'Nhập cân nặng tối thiểu';
  else if (!((d.minWeightKg as number) >= MIN_WEIGHT_KG && (d.minWeightKg as number) <= MAX_WEIGHT_KG)) errors.minWeightKg = `Cân nặng ${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG} kg`;
  if (missing(d.maxWeightKg)) errors.maxWeightKg = 'Nhập cân nặng tối đa';
  else if (!((d.maxWeightKg as number) >= MIN_WEIGHT_KG && (d.maxWeightKg as number) <= MAX_WEIGHT_KG)) errors.maxWeightKg = `Cân nặng ${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG} kg`;
  else if (!missing(d.minWeightKg) && (d.minWeightKg as number) > (d.maxWeightKg as number)) errors.maxWeightKg = 'Cân nặng tối đa phải ≥ tối thiểu';
  if (d.allowedBreeds.length === 0) errors.allowedBreeds = 'Chọn ít nhất một giống được nhận';
  const prizeError = prizeProblem(d.prizes, d.entryFee, d.slots);
  if (prizeError) errors.prizes = prizeError;
  return errors;
};


export const restWindowConflict = (startIso: string, endIso: string, raceDates: string[]) =>
  raceDates.find((race) => {
    const from = toIsoDay(addDays(parseIso(race), -PRE_RACE_REST_DAYS));
    return startIso <= race && endIso >= from;
  }) ?? null;

export const isHighIntensity = (intensity: string) => ['Cao', 'HIGH'].includes(intensity);
