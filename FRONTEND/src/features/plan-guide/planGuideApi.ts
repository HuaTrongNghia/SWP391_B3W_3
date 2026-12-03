import { http } from '../../api/http';
import { be, beData, USE_BACKEND } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';
import { addAudit, type Actor } from '../../api/managerApi';
import { guideOf } from '../../api/trainerApi/labels';
import type { StaffGuide, TrainingPlan } from '../../api/trainerApi/types';

export const SUMMARY_MAX = 1000;
export const STEP_MAX = 300;
export const STEPS_MAX = 15;

export const toSteps = (text: string) => text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
export const isStandardType = (type: string) => !!guideOf(type);
export const currentGuide = (plan: TrainingPlan): StaffGuide => plan.staffGuide ?? guideOf(plan.type) ?? { summary: '', steps: [] };

const sameSteps = (a: string[], b?: string[]) => !!b && a.length === b.length && a.every((s, i) => s === b[i]);

export const customPart = (type: string, guide: StaffGuide) => {
  const standard = guideOf(type);
  return {
    customSummary: guide.summary.trim() === standard?.summary ? '' : guide.summary.trim(),
    customSteps: sameSteps(guide.steps, standard?.steps) ? [] : guide.steps,
  };
};

export const guideProblem = (type: string, guide: StaffGuide) => {
  if (guide.summary.trim().length > SUMMARY_MAX) return `Mô tả tối đa ${SUMMARY_MAX} ký tự.`;
  if (guide.steps.length > STEPS_MAX) return `Tối đa ${STEPS_MAX} bước.`;
  const long = guide.steps.findIndex((s) => s.length > STEP_MAX);
  if (long >= 0) return `Bước ${long + 1} dài quá ${STEP_MAX} ký tự.`;
  if (!isStandardType(type) && (!guide.summary.trim() || !guide.steps.length)) return 'Loại giáo án này cần cả mô tả và ít nhất một bước.';
  return '';
};

export const planGuideApi = {
  async update(plan: TrainingPlan, guide: StaffGuide, actor: Actor): Promise<StaffGuide> {
    const problem = guideProblem(plan.type, guide);
    if (problem) throw new Error(problem);
    const custom = customPart(plan.type, guide);
    if (USE_BACKEND) {
      const saved = await beData<StaffGuide>(be.put(`/training-plans/${plan.id}/guide`, custom));
      invalidate('trainingPlans', 'trainingSessions');
      return saved;
    }
    const standard = guideOf(plan.type);
    const saved: StaffGuide = { summary: custom.customSummary || standard?.summary || '', steps: custom.customSteps.length ? custom.customSteps : standard?.steps ?? [] };
    await http.patch(`/trainingPlans/${plan.id}`, { staffGuide: saved });
    await addAudit(actor, { action: 'UPDATE_TRAINING_PLAN_GUIDE', label: 'Sửa hướng dẫn giáo án', object: `${plan.id} · ${plan.horseName}`, area: 'train', to: saved.summary.slice(0, 120) });
    return saved;
  },
};
