import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { USE_BACKEND } from '../../../api/beClient';
import { type CareTask, groomApi } from '../../../api/groomApi';
import { useActor } from '../../../auth/AuthContext';
import { Badge, Panel } from '../../../components/ui/Ht';
import { Icon } from '../../../components/ui/Icon';
import { MEALS, type MealType, isCurrent, toMealType } from '../../../features/nutrition-plan/logic';
import { nutritionApi } from '../../../features/nutrition-plan/nutritionApi';
import { PATH } from '../../../routers/routerPath';

interface MealRow {
  horseId: string;
  horseName: string;
  stall: string;
  planType: 'MEDICAL' | 'STANDARD' | 'NONE';
  createdBy: string;
  meals: Record<MealType, string>;
  hasFeedTask: boolean;
}

const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toLocaleString('vi-VN'));

const summarizeMeals = (lines: { mealType: string; name: string; quantity: number; unit?: string | null }[]) => {
  const out: Record<MealType, string> = { MORNING: '—', NOON: '—', EVENING: '—' };
  MEALS.forEach(([k]) => {
    const items = lines.filter((l) => toMealType(l.mealType) === k);
    if (items.length) out[k] = items.map((l) => `${fmtQty(l.quantity)}${l.unit ? ` ${l.unit}` : ''} ${l.name}`).join(' + ');
  });
  return out;
};

export const TodayFeedingSummary: React.FC<{ tasks: CareTask[]; zones: string[] }> = ({ tasks, zones }) => {
  const actor = useActor();
  const [rows, setRows] = useState<MealRow[] | null>(null);

  useEffect(() => {
    let active = true;
    groomApi.getStable(actor)
      .then(async ({ stalls, horses }) => {
        const stallByHorse = new Map(stalls.filter((s) => s.horseId).map((s) => [s.horseId!, s.id]));
        const feedHorseIds = new Set(tasks.filter((t) => t.type === 'FEED' && t.horseId).map((t) => t.horseId!));

        if (!USE_BACKEND) {
          const mockRows: MealRow[] = horses.map((h) => {
            const horseFeeds = tasks.filter((t) => t.type === 'FEED' && t.horseId === h.id);
            const morning = h.medicalDiet?.morning || horseFeeds.find((t) => /sáng/i.test(t.title))?.diet || '—';
            const noon = h.medicalDiet?.noon || horseFeeds.find((t) => /trưa/i.test(t.title))?.diet || '—';
            const afternoon = h.medicalDiet?.evening || horseFeeds.find((t) => /chiều|tối/i.test(t.title))?.diet || '—';
            const hasAny = [morning, noon, afternoon].some((x) => x !== '—');
            return {
              horseId: h.id,
              horseName: h.name,
              stall: stallByHorse.get(h.id) ?? h.stall ?? '—',
              planType: h.medicalDiet ? 'MEDICAL' : hasAny ? 'STANDARD' : 'NONE',
              createdBy: h.medicalDiet ? 'Bác sĩ thú y' : hasAny ? 'HLV phụ trách' : '—',
              meals: { MORNING: morning, NOON: noon, EVENING: afternoon },
              hasFeedTask: feedHorseIds.has(h.id),
            };
          });
          if (active) setRows(mockRows);
          return;
        }

        const beRows = await Promise.all(horses.map(async (h): Promise<MealRow> => {
          const numericId = Number(h.id);
          const stall = stallByHorse.get(h.id) ?? h.stall ?? '—';
          if (!Number.isFinite(numericId) || numericId <= 0) {
            return { horseId: h.id, horseName: h.name, stall, planType: 'NONE', createdBy: '—', meals: { MORNING: '—', NOON: '—', EVENING: '—' }, hasFeedTask: feedHorseIds.has(h.id) };
          }
          try {
            const [plans, today] = await Promise.all([
              nutritionApi.listPlans(numericId),
              nutritionApi.today(numericId).catch(() => []),
            ]);
            const current = plans.find((p) => isCurrent(p)) ?? null;
            if (!current && today.length === 0) {
              return { horseId: h.id, horseName: h.name, stall, planType: 'NONE', createdBy: '—', meals: { MORNING: '—', NOON: '—', EVENING: '—' }, hasFeedTask: feedHorseIds.has(h.id) };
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
              hasFeedTask: feedHorseIds.has(h.id),
            };
          } catch {
            return { horseId: h.id, horseName: h.name, stall, planType: 'NONE', createdBy: '—', meals: { MORNING: '—', NOON: '—', EVENING: '—' }, hasFeedTask: feedHorseIds.has(h.id) };
          }
        }));
        if (active) setRows(beRows);
      })
      .catch(() => { if (active) setRows([]); });
    return () => { active = false; };
  }, [actor, tasks]);

  if (!rows || rows.length === 0) return null;

  return (
    <div style={{ marginTop: 24 }} data-testid="today-feeding-summary">
      <Panel
        title="Khẩu phần ăn hôm nay"
        sub={`Thực đơn đang áp dụng cho các ngựa tại ${zones.join(', ')} (hiển thị kể cả khi kho chưa cấp thức ăn để tạo việc cho ăn)`}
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
                <th>Trạng thái việc cho ăn</th>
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
                    ) : r.hasFeedTask ? (
                      <Badge tone="success">Đã có việc cho ăn</Badge>
                    ) : (
                      <Badge tone="warning">Chờ kho cấp / HLV gửi việc</Badge>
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
