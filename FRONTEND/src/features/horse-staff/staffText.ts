export interface HorseStaffInfo { trainerName?: string | null; groomNames?: string[] | null }

const NONE = 'Chưa có';

export const trainerText = (horse: HorseStaffInfo) => horse.trainerName?.trim() || NONE;
export const groomsText = (horse: HorseStaffInfo) => (horse.groomNames ?? []).filter(Boolean).join(', ') || NONE;
