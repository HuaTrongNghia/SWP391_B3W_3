export interface Slot { no: number; from: string; to: string }

export const SLOTS: Slot[] = [
  { no: 1, from: '05:00', to: '07:00' },
  { no: 2, from: '07:00', to: '09:00' },
  { no: 3, from: '09:00', to: '11:00' },
  { no: 4, from: '13:00', to: '15:00' },
  { no: 5, from: '15:00', to: '17:00' },
  { no: 6, from: '17:00', to: '19:00' },
];
export const OUTSIDE_SLOT = 0;

const DOW_LONG = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const pad = (n: number) => String(n).padStart(2, '0');

export const toDmy = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
export const fromDmy = (s: string) => { const [d, m, y] = s.split('/').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const dmyKey = (s: string) => s.split('/').reverse().join('');

export const mondayOf = (dmy: string) => {
  const d = fromDmy(dmy);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toDmy(d);
};
export const shiftDays = (dmy: string, days: number) => {
  const d = fromDmy(dmy);
  d.setDate(d.getDate() + days);
  return toDmy(d);
};
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => {
  const date = shiftDays(monday, i);
  return { date, label: DOW_LONG[fromDmy(date).getDay()], short: date.slice(0, 5) };
});
export const weekRange = (monday: string) => `${monday.slice(0, 5)} - ${shiftDays(monday, 6).slice(0, 5)}`;

export const slotOf = (time: string) => SLOTS.find((s) => time >= s.from && time < s.to)?.no ?? OUTSIDE_SLOT;
export const slotStart = (no: number) => SLOTS.find((s) => s.no === no)?.from ?? '';

export const isFeedTask = (task: { type?: string; title?: string }) => task.type === 'FEED' || /^cho ăn/i.test((task.title ?? '').trim());

export const TASK_TYPE_LABEL: Record<'FEED' | 'CLEAN' | 'GROOM' | 'COOL' | 'OTHER', string> = { FEED: 'Cho ăn', CLEAN: 'Dọn chuồng', GROOM: 'Chải lông', COOL: 'Chườm lạnh', OTHER: 'Khác' };

export const slotText = (time: string) => {
  const no = slotOf(time);
  const slot = SLOTS.find((s) => s.no === no);
  return slot ? `Slot ${no} (${slot.from}–${slot.to})` : 'Ngoài khung giờ';
};
