import { DEMO_NOW } from '../../../api/http';

const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const pad = (n: number) => String(n).padStart(2, '0');
export const toDmy = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
export const fromDmy = (s: string) => { const [d, m, y] = s.split('/').map(Number); return new Date(y, m - 1, d); };
export const dmyToIso = (s: string) => s.split('/').reverse().join('-');
export const isoToDmy = (s: string) => s.split('-').reverse().join('/');
export const dowOf = (s: string) => DOW[fromDmy(s).getDay()];

export const TODAY = DEMO_NOW.date;
export const METRICS = ['Nhịp tim (bpm)', 'Tốc độ (km/h)', 'Thời gian hồi phục'];
