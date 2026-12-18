import { useEffect, useState } from 'react';
import { USE_BACKEND } from '../../../api/beClient';
import { type CareTask, groomApi } from '../../../api/groomApi';
import type { Actor } from '../../../api/managerApi';
import { MEAL_SCHEDULE, type PlannedMealStatus, plannedMeals } from '../../../features/nutrition-plan/feedSupply';
import { isCurrent, toMealType, todayIso } from '../../../features/nutrition-plan/logic';
import { nutritionApi } from '../../../features/nutrition-plan/nutritionApi';

export interface PlannedMealRow {
  key: string;
  planId: number;
  horseId: string;
  horse: string;
  stall: string;
  meal: string;
  time: string;
  diet: string;
  medical: boolean;
  status: PlannedMealStatus;
}

const toIso = (ddmmyyyy: string) => ddmmyyyy.split('/').reverse().join('-');
const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toLocaleString('vi-VN'));
const NO_ROWS: PlannedMealRow[] = [];

export const usePlannedMeals = (actor: Actor, day: string, tasks: CareTask[] | undefined): PlannedMealRow[] => {
  const [loaded, setLoaded] = useState<{ day: string; rows: PlannedMealRow[] }>({ day: '', rows: NO_ROWS });

  useEffect(() => {
    if (!USE_BACKEND || !tasks) return;
    let active = true;
    const dayIso = toIso(day);
    const now = { dayIso: todayIso(), time: new Date().toTimeString().slice(0, 5) };

    groomApi.getStable(actor)
      .then(async ({ stalls, horses }) => {
        const stallByHorse = new Map(stalls.filter((s) => s.horseId).map((s) => [s.horseId!, s.id]));
        const groups = await Promise.all(horses.map(async (h): Promise<PlannedMealRow[]> => {
          const horseId = Number(h.id);
          if (!Number.isFinite(horseId) || horseId <= 0) return [];
          const plan = (await nutritionApi.listPlans(horseId).catch(() => [])).find((p) => isCurrent(p, dayIso));
          if (!plan) return [];
          const assigned = tasks.filter((t) => t.type === 'FEED' && (t.horseId === h.id || t.horse === h.name)).map((t) => t.title);
          return plannedMeals(plan.details.map((d) => toMealType(d.mealType)), assigned, dayIso, now).map(({ meal, status }) => ({
            key: `${plan.planId}-${dayIso}-${meal}`,
            planId: plan.planId,
            horseId: h.id,
            horse: h.name,
            stall: stallByHorse.get(h.id) ?? h.stall ?? '—',
            meal: MEAL_SCHEDULE[meal].title,
            time: MEAL_SCHEDULE[meal].time,
            diet: plan.details.filter((d) => toMealType(d.mealType) === meal)
              .map((d) => `${fmtQty(d.quantity)}${d.unit ? ` ${d.unit}` : ''} ${d.itemName ?? `#${d.inventoryItemId}`}`).join(' + '),
            medical: plan.planType === 'MEDICAL',
            status,
          }));
        }));
        if (active) setLoaded({ day, rows: groups.flat().sort((a, b) => a.time.localeCompare(b.time) || a.horse.localeCompare(b.horse)) });
      })
      .catch(() => { if (active) setLoaded({ day, rows: NO_ROWS }); });

    return () => { active = false; };
  }, [actor, day, tasks]);

  return loaded.day === day ? loaded.rows : NO_ROWS;
};
