import type { Protocol, Supplement } from '../../api/vetApi/types';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const SUPPLEMENT_LABEL: Record<string, [string, Tone]> = {
  PENDING_REVIEW: ['Chờ kho duyệt', 'info'],
  SHORT: ['Kho báo thiếu', 'danger'],
  HELD: ['Đã duyệt · chờ cấp', 'success'],
  ISSUED: ['Đã cấp thuốc', 'success'],
  RELEASED: ['Đã thay bằng yêu cầu khác', 'neutral'],
};

const REVIEWABLE = ['PENDING_REVIEW', 'SHORT'];

export const supplementsOf = (p: Pick<Protocol, 'supplements'>): Supplement[] => p.supplements ?? [];
export const isReviewable = (s: Supplement) => REVIEWABLE.includes(s.status);
export const needsSupplementReview = (p: Protocol) =>
  p.pendingSupplementReview ?? (p.state === 'IN_TREATMENT' && supplementsOf(p).some(isReviewable));
export const waitsSupplementDispense = (p: Protocol) =>
  !needsSupplementReview(p) && (p.pendingSupplement ?? (p.state === 'IN_TREATMENT' && supplementsOf(p).some((s) => s.status === 'HELD')));
export const hasSupplementShortage = (p: Protocol) =>
  p.supplementShortage ?? (p.state === 'IN_TREATMENT' && supplementsOf(p).some((s) => s.status === 'SHORT'));
export const supplementPhaseText = (p: Protocol, s: Supplement) => {
  if (s.phaseNo == null) return 'Chưa rõ giai đoạn';
  const name = p.phases.find((ph) => ph.no === s.phaseNo)?.name;
  return `GĐ ${s.phaseNo}${name ? ` · ${name}` : ''}`;
};
