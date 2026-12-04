const ALLOWED = /^[\p{L}\p{M}\p{N} ,.:;'’&()/-]+$/u;

export const normalizeName = (value: string) => value.normalize('NFC').replace(/\s+/gu, ' ').trim();

export const nameProblem = (value: string, label: string, maxLength: number): string | null => {
  const text = normalizeName(value);
  if (!text) return `Nhập ${label.toLowerCase()}`;
  if (text.length > maxLength) return `${label} tối đa ${maxLength} ký tự`;
  if (!ALLOWED.test(text)) return `${label} chỉ gồm chữ, số, khoảng trắng và các dấu , . : ; ' & ( ) / -`;
  if (!/\p{L}/u.test(text)) return `${label} phải có chữ, không chỉ gồm số`;
  if (text.split(' ').some((word) => /^\p{N}+\p{L}/u.test(word))) return `${label} không có từ bắt đầu bằng số dính liền chữ (như 00abc)`;
  if (/(.)\1{5,}/u.test(text)) return `${label} không lặp một ký tự từ 6 lần liền`;
  return null;
};
