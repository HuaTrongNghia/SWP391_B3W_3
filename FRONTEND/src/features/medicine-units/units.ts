const VIETNAMESE: Record<string, string> = {
  scoop: 'muỗng', scoops: 'muỗng', tablet: 'viên', tablets: 'viên', tab: 'viên', pill: 'viên', capsule: 'viên', capsules: 'viên',
  vial: 'lọ', vials: 'lọ', bottle: 'chai', bottles: 'chai', ampoule: 'ống', ampule: 'ống', syringe: 'ống', tube: 'tuýp', tubes: 'tuýp',
  sachet: 'gói', packet: 'gói', pack: 'gói', bag: 'túi', box: 'hộp', dose: 'liều', doses: 'liều', roll: 'cuộn', piece: 'cái', pcs: 'cái', pair: 'đôi', liter: 'lít', litre: 'lít',
};

export const unitLabel = (unit?: string | null) => VIETNAMESE[(unit ?? '').trim().toLowerCase()] ?? (unit ?? '').trim();

export const MEDICINE_UNITS = ['viên', 'lọ', 'ống', 'chai', 'gói', 'tuýp', 'liều', 'hộp', 'túi'];
export const isMedicine = (category: string) => category === 'Thuốc' || category === 'Vaccine';
export const isPackUnit = (unit: string) => MEDICINE_UNITS.includes(unitLabel(unit).toLowerCase());
