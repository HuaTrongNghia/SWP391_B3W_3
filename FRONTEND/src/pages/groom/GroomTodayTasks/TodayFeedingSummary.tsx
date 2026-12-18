import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { USE_BACKEND } from '../../../api/beClient';
import { type CareTask, groomApi } from '../../../api/groomApi';
import { useActor } from '../../../auth/AuthContext';
import { Badge, Panel } from '../../../components/ui/Ht';
import { Icon } from '../../../components/ui/Icon';
import { type SupplyStatus, daySupplyStatus } from '../../../features/nutrition-plan/feedSupply';
import { MEALS, type MealType, isCurrent, plusDaysIso, toMealType } from '../../../features/nutrition-plan/logic';
import { nutritionApi } from '../../../features/nutrition-plan/nutritionApi';
import { PATH } from '../../../routers/routerPath';
import type { PlannedMealRow } from './usePlannedMeals';

interface MealRow {
  horseId: string;
  horseName: string;
  stall: string;
  planType: 'MEDICAL' | 'STANDARD' | 'NONE';
  createdBy: string;
  meals: Record<MealType, string>;
  supply: SupplyStatus;
}

const SUPPLY_BADGE: Record<SupplyStatus, ['success' | 'warning' | 'neutral', string]> = {
  WAITING: ['warning', 'Chờ kho cấp thức ăn'],
  ISSUED: ['success', 'Kho đã cấp thức ăn'],
  ISSUED_TOMORROW: ['success', 'Kho đã cấp cho ngày mai'],
  WAITING_TOMORROW: ['warning', 'Chờ kho cấp cho ngày mai'],
  EXPIRED: ['neutral', 'Đã hết thời hạn thực hiện'],
};

const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toLocaleString('vi-VN'));

const summarizeMeals = (lines: { mealType: string; name: string; quantity: number; unit?: string | null }[]) => {
  const out: Record<MealType, string> = { MORNING: '—', NOON: '—', EVENING: '—' };
  MEALS.forEach(([k]) => {
    const items = lines.filter((l) => toMealType(l.mealType) === k);
    if (items.length) out[k] = items.map((l) => `${fmtQty(l.quantity)}${l.unit ? ` ${l.unit}` : ''} ${l.name}`).join(' + ');
  });
  return out;
};

export const TodayFeedingSummary: React.FC<{ tasks: CareTask[]; planned: PlannedMealRow[]; zones: string[]; onOpenDay: (iso: string) => void }> = ({ tasks, planned, zones, onOpenDay }) => {
  const actor = useActor();
  const [rows, setRows] = useState<MealRow[] | null>(null);

  useEffect(() => {
    let active = true;
    groomApi.getStable(actor)
      .then(async ({ stalls, horses }) => {
        const stallByHorse = new Map(stalls.filter((s) => s.horseId).map((s) => [s.horseId!, s.id]));
        const feedHorses = (list: CareTask[]) => new Set(list.filter((t) => t.type === 'FEED' && t.horseId).map((t) => t.horseId!));
        const issuedToday = feedHorses(tasks);
        const waitingToday = new Set(planned.filter((m) => m.status === 'WAITING').map((m) => m.horseId));

        if (!USE_BACKEND) {
          const mockRows: MealRow[] = horses.map((h) => {
            const horseFeeds = tasks.filter((t) => t.type === 'FEED' && t.horseId === h.id);
            const morning = h.medicalDiet?.morning || horseFeeds.find((t) => /sáng/i.test(t.title))?.diet || '—';
            const noon = h.medicalDiet?.noon || horseFeeds.find((t) => /trưa/i.test(t.title))?.diet || '—';
            const evening = h.medicalDiet?.evening || horseFeeds.find((t) => /chiều|tối/i.test(t.title))?.diet || '—';
            const hasAny = [morning, noon, evening].some((x) => x !== '—');
            return {
              horseId: h.id,
              horseName: h.name,
              stall: stallByHorse.get(h.id) ?? h.stall ?? '—',
              planType: h.medicalDiet ? 'MEDICAL' : hasAny ? 'STANDARD' : 'NONE',
              createdBy: h.medicalDiet ? 'Bác sĩ thú y' : hasAny ? 'HLV phụ trách' : '—',
              meals: { MORNING: morning, NOON: noon, EVENING: evening },
              supply: issuedToday.has(h.id) ? 'ISSUED' : 'WAITING',
            };
          });
          if (active) setRows(mockRows);
          return;
        }

        const tomorrow = plusDaysIso(1);
        const tomorrowTasks = await groomApi.getToday(actor, tomorrow.split('-').reverse().join('/')).then((d) => d.tasks).catch(() => [] as CareTask[]);
        const issuedTomorrow = feedHorses(tomorrowTasks);

        const beRows = await Promise.all(horses.map(async (h): Promise<MealRow> => {
          const numericId = Number(h.id);
          const stall = stallByHorse.get(h.id) ?? h.stall ?? '—';
          if (!Number.isFinite(numericId) || numericId <= 0) {
            return { horseId: h.id, horseName: h.name, stall, planType: 'NONE', createdBy: '—', meals: { MORNING: '—', NOON: '—', EVENING: '—' }, supply: 'EXPIRED' };
          }
          try {
            const [plans, today] = await Promise.all([
              nutritionApi.listPlans(numericId),
              nutritionApi.today(numericId).catch(() => []),
            ]);
            const current = plans.find((p) => isCurrent(p)) ?? null;
            if (!current && today.length === 0) {
              return { horseId: h.id, horseName: h.name, stall, planType: 'NONE', createdBy: '—', meals: { MORNING: '—', NOON: '—', EVENING: '—' }, supply: 'EXPIRED' };
            }
            const lines = today.length
              ? today.map((t) => ({ mealType: t.mealType, name: t.inventoryItemName, quantity: t.quantity, unit: current?.details.find((d) => d.inventoryItemId === t.inventoryItemId)?.unit }))
              : (current?.details ?? []).map((d) => ({ mealType: d.mealType, name: d.itemName ?? `#${d.inventoryItemId}`, quantity: d.quantity, unit: d.unit }));
            return {
              horseId: h.id,
              horseName: h.name,
              stall,
              planType: current?.planType === 'MEDICAL' || h.trainingLocked ? 'MEDICAL' : 'STANDARD',
              createdBy: current?.createdByName ?? '—',
              meals: summarizeMeals(lines),
              supply: daySupplyStatus({
                waitingToday: waitingToday.has(h.id),
                issuedToday: issuedToday.has(h.id),
                issuedTomorrow: issuedTomorrow.has(h.id),
                appliesTomorrow: plans.some((p) => isCurrent(p, tomorrow)),
              }),
            };
          } catch {
            return { horseId: h.id, horseName: h.name, stall, planType: 'NONE', createdBy: '—', meals: { MORNING: '—', NOON: '—', EVENING: '—' }, supply: 'EXPIRED' };
          }
        }));
        if (active) setRows(beRows);
      })
      .catch(() => { if (active) setRows([]); });
    return () => { active = false; };
  }, [actor, tasks, planned]);

  if (!rows || rows.length === 0) return null;

  return (
    <div style={{ marginTop: 24 }} data-testid="today-feeding-summary">
      <Panel
        title="Khẩu phần ăn hôm nay"
        sub={`Tổng hợp thực đơn đang áp dụng tại ${zones.join(', ')}`}
        right={<Link className="ht-more" to={PATH.groom.stable}>Sơ đồ chuồng <Icon name="arrow" /></Link>}
      >
        <div style={{ overflowX: 'auto' }}>
          <table className="ht-table">
            <colgroup>
              <col style={{ width: '16%' }} />
              <col style={{ width: '21%' }} />
              <col style={{ width: '21%' }} />
              <col style={{ width: '21%' }} />
              <col style={{ width: '21%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Ngựa · chuồng</th>
                <th>Sáng</th>
                <th>Trưa</th>
                <th>Chiều</th>
                <th>Trạng thái cấp phát</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.horseId} data-testid={`today-feeding-row-${r.horseId}`}>
                  <td>
                    <span className="strong">{r.horseName}</span>
                    <span className="sub mono">{r.stall}{r.createdBy !== '—' ? ` · ${r.createdBy}` : ''}</span>
                  </td>
                  <td>{r.meals.MORNING}</td>
                  <td>{r.meals.NOON}</td>
                  <td>{r.meals.EVENING}</td>
                  <td>
                    {r.planType === 'NONE' ? (
                      <Badge tone="neutral" plain>Chưa có thực đơn</Badge>
                    ) : (
                      <span data-testid={`today-feeding-supply-${r.horseId}`}><Badge tone={SUPPLY_BADGE[r.supply][0]}>{SUPPLY_BADGE[r.supply][1]}</Badge></span>
                    )}
                    {r.supply === 'ISSUED_TOMORROW' && (
                      <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`today-feeding-tomorrow-${r.horseId}`} onClick={() => onOpenDay(plusDaysIso(1))}>Xem việc ngày mai</button>
                    )}
                    {r.planType === 'MEDICAL' && <span className="sub" style={{ color: 'var(--danger-ink)' }}>Khẩu phần y tế</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
};
