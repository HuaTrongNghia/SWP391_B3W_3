export const zoneLabel = (zone?: string | null) => {
  const name = (zone ?? '').trim().replace(/^(zone|khu)\s*/i, '');
  return name ? `Khu ${name}` : '—';
};
