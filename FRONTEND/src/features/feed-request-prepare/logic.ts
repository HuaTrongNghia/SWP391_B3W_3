import type { NutritionStockRequest } from '../../api/warehouseApi/nutritionApi';

export interface PlanOption { planId: number; label: string }

export const activePlanOptions = (requests: NutritionStockRequest[]): PlanOption[] => {
  const byPlan = new Map<number, PlanOption>();
  requests.filter((r) => r.planStatus === 'ACTIVE').forEach((r) =>
    byPlan.set(r.planId, { planId: r.planId, label: `#${r.planId} · ${r.horseName ?? 'Ngựa'}${r.stallCode ? ` · ${r.stallCode}` : ''}${r.planType === 'MEDICAL' ? ' · y tế' : ''}` }));
  return [...byPlan.values()].sort((a, b) => b.planId - a.planId);
};

export const requestOfDay = (requests: NutritionStockRequest[], planId: number, date: string) =>
  requests.find((r) => r.planId === planId && r.date === date && r.status !== 'CANCELLED');

export const planIdProblem = (value: string) => (/^[1-9]\d{0,8}$/.test(value.trim()) ? '' : 'Nhập mã thực đơn là số, ví dụ 18.');
