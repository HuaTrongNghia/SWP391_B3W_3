interface Dated { id: string; startDate: string }
const dayKey = (dmy: string) => dmy.split('/').reverse().join('');

export const newestFirst = (a: Dated, b: Dated) => dayKey(b.startDate).localeCompare(dayKey(a.startDate)) || b.id.localeCompare(a.id, undefined, { numeric: true });
