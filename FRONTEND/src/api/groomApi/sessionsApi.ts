import { DEMO_NOW, http } from '../http';
import { USE_BACKEND, be } from '../beClient';
import { invalidate } from '../hybridAdapter';
import { addAudit, type Actor } from '../managerApi';
import type { Horse, TrainingPlan, TrainingSession } from '../trainerApi';
import { hrAlert, minHrOf } from '../trainerApi/labels';
import { mockMonitoring, mockSegments } from '../../features/session-segments/mockSegments';
import { allSegmentsRecorded, isSegmented, nextSegment } from '../../features/session-segments/segments';
import { get, me, toMin } from './shared';

const EARLY_START_MINUTES = 30;
const isDate = (d: string) => /^\d{2}\/\d{2}\/\d{4}$/.test(d);
const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const hhmmOf = (minutes: number) => `${String(Math.floor(Math.max(0, minutes) / 60)).padStart(2, '0')}:${String(Math.max(0, minutes) % 60).padStart(2, '0')}`;

export const vnClock = (): { date: string; time: string } => {
  if (!USE_BACKEND) return { date: DEMO_NOW.date, time: DEMO_NOW.time };
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${pick('day')}/${pick('month')}/${pick('year')}`, time: `${pick('hour')}:${pick('minute')}` };
};

export const sessionStartWindow = (s: Pick<TrainingSession, 'date' | 'time'>, clock = vnClock()) => {
  const valid = isDate(s.date) && isTime(s.time);
  if (!valid) return { valid: false, openTime: '', sameDay: false, open: false };
  const openMin = Math.max(0, toMin(s.time) - EARLY_START_MINUTES);
  const openTime = hhmmOf(openMin);
  const sameDay = s.date === clock.date;
  return { valid: true, openTime, sameDay, open: sameDay && toMin(clock.time) >= openMin };
};

const reload = async (id: string) => {
  invalidate('trainingSessions', 'trainingPlans');
  return get<TrainingSession>(`/trainingSessions/${id}`);
};

export const sessionsApi = {
  async getMySessions(actor: Actor) {
    const g = await me(actor);
    const [sessions, plans] = await Promise.all([get<TrainingSession[]>('/trainingSessions'), get<TrainingPlan[]>('/trainingPlans')]);
    const trainerOf = (s: TrainingSession) => s.trainerName ?? plans.find((p) => p.id === s.planId)?.createdBy;
    const key = (s: TrainingSession) => s.date.split('/').reverse().join('') + s.time;
    return { groom: g, sessions: sessions.filter((s) => s.groom === g.name).map((s) => ({ ...s, trainerName: trainerOf(s) })).sort((a, b) => key(b).localeCompare(key(a))) };
  },

  async getSession(id: string, actor: Actor) {
    const g = await me(actor);
    const s = await get<TrainingSession>(`/trainingSessions/${id}`);
    if (s.groom !== g.name) throw new Error('Phiên tập này không được giao cho bạn.');
    const [horse, plan] = await Promise.all([get<Horse>(`/horses/${s.horseId}`), get<TrainingPlan>(`/trainingPlans/${s.planId}`)]);
    return { session: s, horse, plan };
  },

  async confirm(s: TrainingSession, actor: Actor) {
    if (s.status !== 'SCHEDULED' || s.confirmed) throw new Error('Chỉ xác nhận được phiên đang chờ xác nhận.');
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, { confirmed: true });
    await addAudit(actor, { action: 'CONFIRM_SESSION', label: 'Xác nhận nhận phiên tập', object: `${s.id} · ${s.horseName}`, area: 'train', from: 'PENDING', to: 'CONFIRMED' });
    return data;
  },

  async start(s: TrainingSession, actor: Actor) {
    if (s.status !== 'SCHEDULED') throw new Error('Phiên không ở trạng thái chờ bắt đầu.');
    if (USE_BACKEND) {
      await be.put(`/training-sessions/${s.id}/start`);
      return reload(s.id);
    }
    const win = sessionStartWindow(s);
    if (!win.valid) throw new Error('Phiên chưa có ngày giờ lịch hợp lệ.');
    if (!win.sameDay) throw new Error(`Phiên được lịch ngày ${s.date} — chỉ bắt đầu đúng ngày (được bắt đầu từ ${win.openTime}).`);
    if (!win.open) throw new Error(`Phiên lịch ${s.time} ngày ${s.date} — được bắt đầu từ ${win.openTime}.`);
    const horse = await get<Horse>(`/horses/${s.horseId}`);
    if (horse.trainingLocked) throw new Error(`${horse.name} đang bị khóa huấn luyện bởi BS ${horse.lock?.by} — không được bắt đầu.`);
    const plan = await get<TrainingPlan>(`/trainingPlans/${s.planId}`);
    const phase = plan.phases.find((p) => p.no === s.phaseNo) ?? plan.phases[0];
    const tracking = phase?.distanceM ? { totalDistanceM: phase.distanceM, targetSpeedKmh: phase.targetSpeedKmh ?? null, segments: mockSegments(phase.distanceM, []), monitoringStatus: 'NO_READINGS' } : {};
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, { status: 'IN_PROGRESS', startedAt: DEMO_NOW.time, ...tracking });
    await addAudit(actor, { action: 'START_SESSION', label: 'Bắt đầu phiên tập', object: `${s.id} · ${s.horseName}`, area: 'train', from: 'SCHEDULED', to: 'IN_PROGRESS' });
    return data;
  },

  async addReading(s: TrainingSession, input: { t?: string; segmentNo?: number; hr: number; speed: number }, actor: Actor) {
    if (s.status !== 'IN_PROGRESS' && s.status !== 'RESUMED') throw new Error('Chỉ nhập chỉ số khi phiên đang diễn ra.');
    const segmented = isSegmented(s);
    const segment = nextSegment(s);
    if (segmented && (!segment || segment.segmentNo !== input.segmentNo)) throw new Error('Nhập đúng đoạn tiếp theo (1–3), không lặp hoặc bỏ qua đoạn.');
    const t = segmented ? DEMO_NOW.time : input.t ?? '';
    if (!isTime(t)) throw new Error('Thời điểm đo theo dạng HH:mm.');
    if (!Number.isInteger(input.hr) || input.hr < 1 || input.hr > 300) throw new Error('Nhịp tim phải là số nguyên 1–300 bpm.');
    if (!(input.speed >= 0 && input.speed <= 100)) throw new Error('Tốc độ phải trong khoảng 0–100 km/h.');
    const last = s.readings[s.readings.length - 1];
    if (!segmented && last && toMin(t) < toMin(last.t)) throw new Error(`Thời điểm đo phải sau lần đo trước (${last.t}).`);
    if (USE_BACKEND) {
      await be.post(`/training-sessions/${s.id}/readings`, { ...(segmented ? { segmentNo: input.segmentNo } : { time: t }), heartRate: input.hr, speedKmh: input.speed });
      const session = await reload(s.id);
      return { session, paused: session.status === 'PAUSED_PENDING_TRAINER' };
    }
    const hrMin = minHrOf(s.thresholds);
    const hrIssue = hrAlert(input.hr, s.thresholds.hr, hrMin);
    const overSpeed = input.speed > s.thresholds.speed;
    const exceeded = !!hrIssue || overSpeed;
    const placed = segmented && segment ? { segmentNo: segment.segmentNo, segmentStartM: segment.fromM, segmentEndM: segment.toM } : {};
    const alertReasons = [hrIssue === 'Dưới ngưỡng' && 'HEART_RATE_LOW', hrIssue === 'Vượt ngưỡng' && 'HEART_RATE_HIGH', overSpeed && 'SPEED_HIGH'].filter((x): x is string => !!x);
    const readings = [...s.readings, { t, hr: input.hr, speed: input.speed, ...placed, exceeded, alertReasons, hrMin, hrMax: s.thresholds.hr }];
    const tracking = segmented ? { segments: mockSegments(s.totalDistanceM ?? 0, readings), monitoringStatus: mockMonitoring(exceeded, false) } : {};
    if (!hrIssue && !overSpeed) {
      const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, { readings, ...tracking });
      return { session: data, paused: false };
    }
    const reason = [hrIssue === 'Dưới ngưỡng' ? `nhịp tim ${input.hr} bpm thấp hơn ngưỡng dưới ${hrMin}` : hrIssue && `nhịp tim ${input.hr} bpm vượt ngưỡng ${s.thresholds.hr}`, overSpeed && `tốc độ ${input.speed} km/h vượt ngưỡng ${s.thresholds.speed}`].filter(Boolean).join('; ') + '.';
    const plan = await get<TrainingPlan>(`/trainingPlans/${s.planId}`);
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, {
      readings, ...tracking, status: 'PAUSED_PENDING_TRAINER', pausedAt: t, pausedReason: reason.charAt(0).toUpperCase() + reason.slice(1), recovery: [],
      alerts: [{ to: plan.createdBy, role: 'HLV trưởng', channel: 'cảnh báo trên màn hình', at: t, seen: false }, { to: s.groom, role: 'Mã phu', channel: 'thông báo', at: t, seen: true }],
    });
    await addAudit(actor, { action: 'SESSION_AUTO_PAUSED', label: 'Phiên tự tạm dừng (vượt ngưỡng)', object: `${s.id} · ${s.horseName}`, area: 'train', from: s.status, to: 'PAUSED_PENDING_TRAINER', reason });
    return { session: data, paused: true };
  },

  async addRecovery(s: TrainingSession, input: { t?: string; hr: number }, actor: Actor) {
    if (s.status !== 'PAUSED_PENDING_TRAINER') throw new Error('Chỉ đo hồi phục khi phiên đang tạm dừng.');
    const segmented = isSegmented(s);
    const t = segmented ? DEMO_NOW.time : input.t ?? '';
    if (!isTime(t)) throw new Error('Thời điểm đo theo dạng HH:mm.');
    if (!Number.isInteger(input.hr) || input.hr < 1 || input.hr > 300) throw new Error('Nhịp tim phải là số nguyên 1–300 bpm.');
    if (USE_BACKEND) {
      await be.post(`/training-sessions/${s.id}/recovery`, { ...(segmented ? {} : { time: t }), heartRate: input.hr });
      return reload(s.id);
    }
    const recoveryIssue = hrAlert(input.hr, s.thresholds.hr, minHrOf(s.thresholds));
    const recoveryReasons = recoveryIssue === 'Dưới ngưỡng' ? ['HEART_RATE_LOW'] : recoveryIssue ? ['HEART_RATE_HIGH'] : [];
    const recovery = [...(s.recovery ?? []), { t, hr: input.hr, speed: 0, exceeded: !!recoveryIssue, alertReasons: recoveryReasons, hrMin: minHrOf(s.thresholds), hrMax: s.thresholds.hr }];
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, { recovery, ...(segmented ? { monitoringStatus: mockMonitoring(!!recoveryIssue, true) } : {}) });
    await addAudit(actor, { action: 'RECOVERY_READING', label: 'Đo nhịp tim hồi phục', object: `${s.id} · ${s.horseName}`, area: 'train', to: `${input.hr} bpm lúc ${t}` });
    return data;
  },

  async complete(s: TrainingSession, actor: Actor) {
    if (s.status !== 'IN_PROGRESS' && s.status !== 'RESUMED') throw new Error('Phiên không ở trạng thái đang diễn ra.');
    if (isSegmented(s) && !allSegmentsRecorded(s)) throw new Error('Nhập đủ các đoạn đường trước khi kết thúc phiên.');
    if (!s.readings.length) throw new Error('Nhập ít nhất 1 lần đo trước khi kết thúc phiên.');
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, { status: 'COMPLETED', completedAt: DEMO_NOW.time });
    await addAudit(actor, { action: 'COMPLETE_SESSION', label: 'Hoàn thành phiên tập', object: `${s.id} · ${s.horseName}`, area: 'train', from: s.status, to: 'COMPLETED', reason: `${s.readings.length} lần đo` });
    return data;
  },
};
