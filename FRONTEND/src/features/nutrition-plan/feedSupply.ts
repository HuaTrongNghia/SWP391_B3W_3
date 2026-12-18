import { MEALS, type MealType } from './logic';

export const FEED_EXPIRE_MINUTES = 90;

export const MEAL_SCHEDULE: Record<MealType, { title: string; time: string; pattern: RegExp }> = {
  MORNING: { title: 'Bữa sáng', time: '07:00', pattern: /sáng|morning/i },
  NOON: { title: 'Bữa trưa', time: '10:45', pattern: /trưa|noon/i },
  EVENING: { title: 'Bữa chiều', time: '17:00', pattern: /chiều|tối|evening/i },
};

export interface Moment { dayIso: string; time: string }
export type PlannedMealStatus = 'WAITING' | 'EXPIRED';

const toMinutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };

export const isMealExpired = (meal: MealType, dayIso: string, now: Moment) =>
  dayIso < now.dayIso || (dayIso === now.dayIso && toMinutes(MEAL_SCHEDULE[meal].time) + FEED_EXPIRE_MINUTES < toMinutes(now.time));

export const plannedMeals = (planned: MealType[], assignedTitles: string[], dayIso: string, now: Moment) =>
  MEALS.map(([meal]) => meal)
    .filter((meal) => planned.includes(meal) && !assignedTitles.some((title) => MEAL_SCHEDULE[meal].pattern.test(title)))
    .map((meal): { meal: MealType; status: PlannedMealStatus } => ({ meal, status: isMealExpired(meal, dayIso, now) ? 'EXPIRED' : 'WAITING' }));

export type SupplyStatus = 'WAITING' | 'ISSUED' | 'ISSUED_TOMORROW' | 'WAITING_TOMORROW' | 'EXPIRED';

export const daySupplyStatus = (s: { waitingToday: boolean; issuedToday: boolean; issuedTomorrow: boolean; appliesTomorrow: boolean }): SupplyStatus => {
  if (s.waitingToday) return 'WAITING';
  if (s.issuedToday) return 'ISSUED';
  if (s.issuedTomorrow) return 'ISSUED_TOMORROW';
  return s.appliesTomorrow ? 'WAITING_TOMORROW' : 'EXPIRED';
};
