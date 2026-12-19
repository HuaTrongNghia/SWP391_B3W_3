export const RACE_CLOCK_HINT = 'Thời gian theo dạng m:ss:cc (phút:giây:phần trăm giây), ví dụ 1:35:78.';

export const parseRaceClock = (input: string) => {
  const match = input.trim().match(/^(\d{1,2}):([0-5]\d)[:.](\d{2})$/);
  if (!match) return null;
  const [, minutes, seconds, hundredths] = match;
  return { display: `${Number(minutes)}:${seconds}:${hundredths}`, backend: `${Number(minutes)}:${seconds}.${hundredths}` };
};

export const formatRaceClock = (seconds: unknown) => {
  if (seconds == null) return '—';
  const total = Math.round(Number(seconds) * 100);
  const minutes = Math.floor(total / 6000);
  const rest = total - minutes * 6000;
  return `${minutes}:${String(Math.floor(rest / 100)).padStart(2, '0')}:${String(rest % 100).padStart(2, '0')}`;
};
