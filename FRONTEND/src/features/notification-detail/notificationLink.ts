import type { AppNotification } from '../../api/notificationApi';

const RESULT_PURPOSES = ['TRAINING_SESSION_COMPLETED', 'TRAINING_SESSION_EVALUATED'];
const MEDICAL_OWNER_PURPOSES = ['MEDICAL_CASE_SUMMARY', 'MEDICAL_CASE_CONCLUDED', 'MEDICAL_RECOVERED_AWAITING_CLEARANCE'];
export const MEDICAL_REFRESH_PURPOSES = [
  'MEDICAL_CASE_SUMMARY',
  'MEDICAL_CLEARED',
  'MEDICAL_CASE_CONCLUDED',
  'MEDICAL_RECOVERED_AWAITING_CLEARANCE',
  'PROTOCOL_STOCK',
  'PROTOCOL_SUPPLEMENT_REQUEST',
  'PROTOCOL_SUPPLEMENT_SHORTAGE',
  'PROTOCOL_SUPPLEMENT_APPROVED',
];

const HORSE_DELETION_LINK: Record<string, string> = {
  HORSE_DELETION_REQUESTED: '/manager#horse-deletion-requests',
  HORSE_DELETION_APPROVED: '/owner#horse-deletion-requests',
  HORSE_DELETION_REJECTED: '/owner#horse-deletion-requests',
};

export const notificationLink = (n: Pick<AppNotification, 'purpose' | 'link' | 'title'>) => {
  const link = n.link?.trim() || HORSE_DELETION_LINK[n.purpose];
  if (!link || !link.startsWith('/') || link.startsWith('//')) return null;
  if (RESULT_PURPOSES.includes(n.purpose) && /^\/owner\/horses\/[^/?#]+$/.test(link)) return `${link}?tab=TRAIN`;
  if (MEDICAL_OWNER_PURPOSES.includes(n.purpose) && /^\/owner\/horses\/[^/?#]+$/.test(link)) return `${link}?tab=HEALTH`;
  if (n.purpose === 'PROTOCOL_STOCK' && link === '/warehouse') return '/warehouse/medical';
  if (n.purpose.startsWith('PROTOCOL_SUPPLEMENT_') && ['/warehouse', '/vet'].includes(link)) {
    const list = link === '/warehouse' ? '/warehouse/medical' : '/vet/protocols';
    const code = n.title.match(/PD-\d+/)?.[0];
    return code ? `${list}/${code}` : list;
  }
  return link;
};

export const notificationTime = (iso?: string | null) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  return m ? `${m[4]} ${m[3]}/${m[2]}/${m[1]}` : iso ?? '';
};
