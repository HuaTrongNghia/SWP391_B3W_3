import type { AppNotification } from '../../api/notificationApi';

const RESULT_PURPOSES = ['TRAINING_SESSION_COMPLETED', 'TRAINING_SESSION_EVALUATED'];

export const notificationLink = (n: Pick<AppNotification, 'purpose' | 'link'>) => {
  const link = n.link?.trim();
  if (!link || !link.startsWith('/') || link.startsWith('//')) return null;
  return RESULT_PURPOSES.includes(n.purpose) && /^\/owner\/horses\/[^/?#]+$/.test(link) ? `${link}?tab=TRAIN` : link;
};

export const notificationTime = (iso?: string | null) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  return m ? `${m[4]} ${m[3]}/${m[2]}/${m[1]}` : iso ?? '';
};
