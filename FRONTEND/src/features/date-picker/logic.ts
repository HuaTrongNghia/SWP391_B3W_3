import { DEMO_NOW } from '../../api/http';

export const WEEKDAY_HEAD = ['Cn', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const MONTH_SHORT = ['Th 1', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7', 'Th 8', 'Th 9', 'Th 10', 'Th 11', 'Th 12'];

const pad = (n: number) => String(n).padStart(2, '0');
const validDay = (y: number, m: number, d: number) => {
  if (!y || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(y, m, 0).getDate();
};

export const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const appTodayIso = () => DEMO_NOW.date.split('/').reverse().join('-');
export const splitIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };

export const parseDateText = (text: string): string | null => {
  const t = text.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (iso) { const [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]; return validDay(y, m, d) ? isoOf(y, m, d) : null; }
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (dmy) { const [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])]; return validDay(y, m, d) ? isoOf(y, m, d) : null; }
  return null;
};
export const formatDate = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const { y, m, d } = splitIso(iso);
  return `${pad(d)}/${pad(m)}/${y}`;
};

export const parseMonthText = (text: string): string | null => {
  const t = text.trim();
  const iso = /^(\d{4})-(\d{1,2})$/.exec(t);
  if (iso && Number(iso[2]) >= 1 && Number(iso[2]) <= 12) return `${iso[1]}-${pad(Number(iso[2]))}`;
  const my = /^(\d{1,2})[/.-](\d{4})$/.exec(t);
  if (my && Number(my[1]) >= 1 && Number(my[1]) <= 12) return `${my[2]}-${pad(Number(my[1]))}`;
  return null;
};
export const formatMonth = (ym: string) => (/^\d{4}-\d{2}$/.test(ym) ? `${ym.slice(5, 7)}/${ym.slice(0, 4)}` : '');

export interface DayCell { iso: string; day: number; inMonth: boolean }
export const monthGrid = (year: number, month: number): DayCell[] => {
  const first = new Date(year, month - 1, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { iso: isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate()), day: d.getDate(), inMonth: d.getMonth() === month - 1 };
  });
};
export const shiftMonth = (year: number, month: number, by: number) => {
  const d = new Date(year, month - 1 + by, 1);
  return { y: d.getFullYear(), m: d.getMonth() + 1 };
};
export const outOfRange = (value: string, min?: string, max?: string) => (!!min && value < min) || (!!max && value > max);
