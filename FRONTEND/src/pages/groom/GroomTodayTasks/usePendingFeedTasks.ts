import { useEffect, useState } from 'react';
import { USE_BACKEND } from '../../../api/beClient';
import { type CareTask, groomApi } from '../../../api/groomApi';
import type { Actor } from '../../../api/managerApi';
import { type MealType, toMealType } from '../../../features/nutrition-plan/logic';
import { nutritionApi } from '../../../features/nutrition-plan/nutritionApi';

const MEAL_SPEC: Record<MealType, { title: string; time: string; sla: string; pattern: RegExp }> = {
  MORNING: { title: 'Cho ăn sáng', time: '06:00', sla: '06:45', pattern: /sáng|morning/i },
  NOON: { title: 'Cho ăn trưa', time: '11:30', sla: '12:15', pattern: /trưa|noon/i },
  EVENING: { title: 'Cho ăn chiều', time: '17:00', sla: '17:45', pattern: /chiều|tối|evening/i },
};

const toIso = (ddmmyyyy: string) => ddmmyyyy.split('/').reverse().join('-');
const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toLocaleString('vi-VN'));

export const usePendingFeedTasks = (actor: Actor, day: string, tasks: CareTask[], enabled: boolean): CareTask[] => {
  const [pending, setPending] = useState<CareTask[]>([]);

  useEffect(() => {
    if (!USE_BACKEND || !enabled) return;
    let active = true;
    const dayIso = toIso(day);

    groomApi.getStable(actor)
      .then(async ({ groom, stalls, horses }) => {
        const stallByHorse = new Map(stalls.filter((s) => s.horseId).map((s) => [s.horseId!, s]));
        const created: CareTask[] = [];

        await Promise.all(horses.map(async (h) => {
          const numericId = Number(h.id);
          if (!Number.isFinite(numericId) || numericId <= 0) return;
          try {
            const plans = await nutritionApi.listPlans(numericId);
            const plan = plans.find((p) => p.status === 'ACTIVE' && p.startDate.slice(0, 10) <= dayIso && p.endDate.slice(0, 10) >= dayIso);
            if (!plan || !plan.details.length) return;

            const horseFeedTasks = tasks.filter((t) => t.type === 'FEED' && (t.horseId === h.id || t.horse === h.name));
            const stallInfo = stallByHorse.get(h.id);
            const medical = plan.planType === 'MEDICAL' || h.trainingLocked;

            (['MORNING', 'NOON', 'EVENING'] as MealType[]).forEach((meal) => {
              const items = plan.details.filter((d) => toMealType(d.mealType) === meal);
              if (!items.length) return;
              const spec = MEAL_SPEC[meal];
              const alreadyIssued = horseFeedTasks.some((t) => spec.pattern.test(t.title));
              if (alreadyIssued) return;

              const diet = items.map((d) => `${fmtQty(d.quantity)}${d.unit ? ` ${d.unit}` : ''} ${d.itemName ?? `#${d.inventoryItemId}`}`).join(' + ');
              created.push({
                id: `FEED-WAIT-${h.id}-${meal}`,
                date: day,
                groom: groom.name,
                zone: stallInfo?.zone ?? groom.zones[0] ?? '',
                type: 'FEED',
                title: medical ? `${spec.title} (khẩu phần y tế)` : spec.title,
                horseId: h.id,
                horse: h.name,
                stall: stallInfo?.id ?? h.stall ?? '—',
                time: spec.time,
                sla: spec.sla,
                status: 'TODO',
                doneAt: null,
                note: '',
                photo: null,
                instructions: plan.specialInstructions ? [plan.specialInstructions] : [],
                diet,
                medicalDiet: medical,
                canComplete: false,
                completionBlockedReason: 'Kho chưa cấp phát thức ăn cho bữa này — chờ Quản lý kho cấp phát tại Thực đơn dinh dưỡng.',
                supplyStatus: 'PENDING_STOCK',
              });
            });
          } catch {
            return;
          }
        }));

        if (active) setPending(created);
      })
      .catch(() => { if (active) setPending([]); });

    return () => { active = false; };
  }, [actor, day, tasks, enabled]);

  return USE_BACKEND && enabled ? pending : [];
};
