import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { guideOf, trainerApi, trainingBlock, type TrackType, type TrainingPlan } from '../../../api/trainerApi';
import { DEMO_NOW, type ApiError } from '../../../api/http';
import { USE_BACKEND } from '../../../api/beClient';
import { useActor } from '../../../auth/AuthContext';
import { useFetch } from '../../../hooks/useFetch';
import { Icon } from '../../../components/ui/Icon';
import { BackButton, Callout, PageHeader, Panel, useToast } from '../../../components/ui/Ht';
import { HorseBadges, LoadState, StaffGuidePanel } from '../../../components/trainer/TrainerParts';
import { PhaseDraft, PlanType, TEMPLATES, TYPES, MAX_PLAN_DAYS, draftOf, phaseError, planDays, shiftIso } from './templates';
import { PhaseRow } from './PhaseRow';
import { PlanSummary } from './PlanSummary';
import { highIntensityBlock, useHorseRaces } from '../../../features/tournament-registration';

const MIN_START = USE_BACKEND ? DEMO_NOW.date.split('/').reverse().join('-') : '2026-10-05';

type PlansData = Awaited<ReturnType<typeof trainerApi.getPlans>>;

export const TrainerPlanCreate: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => trainerApi.getPlans(actor), [actor]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  if (!id) return <PlanForm data={data} />;

  const plan = data.plans.find((p) => p.id === id);
  const why = !plan ? `Không tìm thấy giáo án ${id}.` : !plan.canAdjust ? 'Chỉ điều chỉnh được giáo án chưa bắt đầu và chưa có buổi nào được Mã phu xác nhận.' : '';
  if (!plan || why) {
    return (
      <div className="ht ht-page">
        <PageHeader crumbs={<BackButton fallback="/trainer/plans" />} title="Điều chỉnh giáo án" />
        <Callout tone="danger" testId="plan-edit-blocked" style={{ marginBottom: 16 }}>{why}</Callout>
        <Link className="ht-btn ht-btn--secondary" to="/trainer/plans">Về danh sách giáo án</Link>
      </div>
    );
  }
  return <PlanForm key={plan.id} data={data} plan={plan} />;
};

const PlanForm: React.FC<{ data: PlansData; plan?: TrainingPlan }> = ({ data, plan }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const actor = useActor();
  const [params] = useSearchParams();
  const editing = !!plan;

  const [horseId, setHorseId] = useState(plan?.horseId ?? params.get('horse') ?? '');
  const [name, setName] = useState(plan?.name ?? '');
  const [type, setType] = useState<PlanType | ''>(plan ? (TYPES.find((t) => t === plan.type) ?? '') : 'Sức bền');
  const [goal, setGoal] = useState(plan?.goal ?? '');
  const [startDate, setStartDate] = useState(plan ? plan.startDate.split('/').reverse().join('-') : MIN_START);
  const [startTime, setStartTime] = useState(plan?.startTime ?? '06:00');
  const [endDate, setEndDate] = useState(plan ? (plan.endDate ?? '').split('/').reverse().join('-') : shiftIso(MIN_START, 13));
  const [endTime, setEndTime] = useState(plan?.endTime ?? '18:00');
  const [phase, setPhase] = useState<PhaseDraft>(plan ? draftOf(plan) : { ...TEMPLATES['Sức bền'] });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');

  const horses = useMemo(() => {
    if (plan) return data.horses.filter((h) => h.id === plan.horseId);
    if (!data.availableIds) return data.horses;
    const ok = new Set(data.availableIds);
    return data.horses.filter((h) => ok.has(h.id));
  }, [data, plan]);
  const horse = horses.find((h) => h.id === horseId);
  const races = useHorseRaces(horseId);
  const running = plan ? undefined : data.plans.find((p) => p.horseId === horseId && (p.status === 'PLANNED' || p.status === 'ACTIVE' || p.status === 'PAUSED'));

  const block = horse ? trainingBlock(horse) : null;
  const restBlock = highIntensityBlock(races, startDate, endDate, phase.intensity) ?? '';
  const timeOk = (t: string) => /^\d{2}:\d{2}$/.test(t);
  const errors = {
    name: name.trim().length < 5 ? 'Tên giáo án ít nhất 5 ký tự' : name.trim().length > 80 ? 'Tên giáo án tối đa 80 ký tự' : '',
    horse: !horseId ? 'Chọn ngựa' : block ?? '',
    start: !startDate ? 'Chọn ngày bắt đầu' : !timeOk(startTime) ? 'Chọn giờ bắt đầu' : editing && startDate < MIN_START ? 'Ngày bắt đầu đã qua. Chọn từ hôm nay trở đi.' : '',
    end: !endDate ? 'Chọn ngày kết thúc' : !timeOk(endTime) ? 'Chọn giờ kết thúc' : endDate < startDate ? 'Ngày kết thúc phải từ ngày bắt đầu trở đi' : endDate === startDate && endTime <= startTime ? 'Giờ kết thúc phải sau giờ bắt đầu khi cùng ngày' : startDate && planDays(startDate, endDate) > MAX_PLAN_DAYS ? 'Giáo án dài tối đa 52 tuần' : '',
    type: type ? '' : 'Chọn loại giáo án',
    goal: goal.trim().length < 5 ? 'Mục tiêu ít nhất 5 ký tự' : '',
    phase: restBlock || phaseError(phase),
  };
  const valid = !errors.name && !errors.horse && !errors.start && !errors.end && !errors.type && !errors.goal && !errors.phase;

  const applyTemplate = (t: PlanType) => { setType(t); setPhase((p) => ({ ...TEMPLATES[t], trackType: p.trackType })); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setServerError('');
    if (!valid) return;
    setBusy(true);
    try {
      const input = {
        name: name.trim(), type, goal: goal.trim(),
        startDate: startDate.split('-').reverse().join('/'), startTime,
        endDate: endDate.split('-').reverse().join('/'), endTime,
        phases: [{ ...phase, no: 1, trackType: phase.trackType as TrackType }],
      };
      if (plan) {
        await trainerApi.updatePlan(plan, input, actor);
        toast(`Đã điều chỉnh giáo án ${plan.id} “${input.name}”.`);
      } else {
        const created = await trainerApi.createPlan({ ...input, horseId }, actor);
        toast(`Đã tạo giáo án ${created.id} “${created.name}” cho ${created.horseName}.`);
      }
      navigate('/trainer/plans');
    } catch (err) {
      setServerError((err as ApiError).message ?? (plan ? 'Điều chỉnh giáo án thất bại.' : 'Tạo giáo án thất bại.'));
      window.scrollTo({ top: 0 });
    } finally {
      setBusy(false);
    }
  };
  const fieldError = (msg: string) => tried && msg && <div className="ht-error"><Icon name="alert" /><span>{msg}</span></div>;

  return (
    <form className="ht ht-page" onSubmit={submit} noValidate>
      <PageHeader
        crumbs={<BackButton fallback="/trainer/plans" />}
        title={plan ? `Điều chỉnh giáo án ${plan.id}` : 'Tạo giáo án huấn luyện'}
        sub={plan
          ? 'Sửa được khi giáo án chưa bắt đầu và chưa có buổi nào được Mã phu xác nhận. Không đổi được ngựa.'
          : 'Chọn ngày giờ bắt đầu, ngày giờ kết thúc, tốc độ mục tiêu và quãng đường. Ngựa đang bị khóa y tế không thể lập giáo án (BR_01).'}
      />
      {serverError && <Callout tone="danger" testId="plan-server-error" style={{ marginBottom: 16 }}>{serverError}</Callout>}
      {plan && plan.phases.length > 1 && <Callout tone="demo" icon="warn" style={{ marginBottom: 16 }}>Giáo án cũ này có {plan.phases.length} bộ thông số. Lưu điều chỉnh sẽ chỉ giữ bộ đầu tiên.</Callout>}

      <div className="ht-cols">
        <div>
          <Panel title="Thông tin giáo án">
            <div className="ht-panel__body">
              <div className="ht-field">
                <div className="ht-field__top">
                  <label className="ht-label" htmlFor="plan-name">Tên giáo án<span className="ht-req">*</span></label>
                </div>
                <input id="plan-name" className="ht-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Giáo án tăng sức bền cự ly dài" aria-invalid={(tried && !!errors.name) || undefined} />
                {fieldError(errors.name)}
              </div>
              <div className="ht-field">
                <label className="ht-label" htmlFor="horse">Ngựa<span className="ht-req">*</span></label>
                <select id="horse" className="ht-select" style={{ height: 44 }} value={horseId} disabled={editing} onChange={(e) => setHorseId(e.target.value)} aria-invalid={(tried && !!errors.horse) || undefined}>
                  <option value="">— Chọn ngựa —</option>
                  {horses.map((h) => <option key={h.id} value={h.id} disabled={h.trainingLocked}>{h.name} · {h.breed}{h.trainingLocked ? ' — đang khóa tập' : ''}</option>)}
                </select>
                {fieldError(errors.horse)}
              </div>
              <div className="ht-grid-2">
                <div className="ht-field">
                  <label className="ht-label" htmlFor="start">Ngày &amp; giờ bắt đầu<span className="ht-req">*</span></label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 122px', gap: 8 }}>
                    <input id="start" type="date" className="ht-input" value={startDate} min={MIN_START} onChange={(e) => setStartDate(e.target.value)} aria-invalid={(tried && !!errors.start && !startDate) || undefined} />
                    <input id="start-time" type="time" className="ht-input" data-testid="plan-start-time-input" aria-label="Giờ bắt đầu" value={startTime} onChange={(e) => setStartTime(e.target.value)} aria-invalid={(tried && !!errors.start && !timeOk(startTime)) || undefined} />
                  </div>
                  {fieldError(errors.start)}
                </div>
                <div className="ht-field">
                  <label className="ht-label" htmlFor="end">Ngày &amp; giờ kết thúc<span className="ht-req">*</span></label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 122px', gap: 8 }}>
                    <input id="end" type="date" className="ht-input" data-testid="plan-end-input" value={endDate} min={startDate || MIN_START} onChange={(e) => setEndDate(e.target.value)} aria-invalid={(tried && !!errors.end) || undefined} />
                    <input id="end-time" type="time" className="ht-input" data-testid="plan-end-time-input" aria-label="Giờ kết thúc" value={endTime} min={endDate === startDate ? startTime : undefined} onChange={(e) => setEndTime(e.target.value)} aria-invalid={(tried && !!errors.end) || undefined} />
                  </div>
                  {fieldError(errors.end)}
                </div>
              </div>
              {horse && <div style={{ margin: '-4px 0 16px' }}><HorseBadges horse={horse} /></div>}
              {restBlock && <Callout tone="danger" icon="lock" testId="plan-race-rest-block" style={{ marginBottom: 16 }}>{restBlock}</Callout>}
              {running && !block && <Callout tone="demo" icon="warn" style={{ marginBottom: 16 }}>{horse?.name} đang có giáo án <b className="ht-mono">{running.id}</b> “{running.name}”. {USE_BACKEND ? 'Hãy hoàn thành hoặc hủy giáo án đó trước khi lập giáo án mới.' : 'Lưu giáo án mới sẽ chuyển giáo án cũ sang “Đã thay thế”.'}</Callout>}

              <div className="ht-field">
                <span className="ht-label">Loại giáo án<span className="ht-req">*</span></span>
                <div className="ht-seg" role="group" aria-label="Loại giáo án">
                  {TYPES.map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => applyTemplate(t)}>{t}</button>)}
                </div>
                <span className="ht-hint">Đổi loại sẽ nạp thông số mẫu và hướng dẫn cho Mã phu — bạn vẫn sửa được thông số bên dưới.</span>
                {fieldError(errors.type)}
              </div>
              <div className="ht-field" style={{ marginBottom: 0 }}>
                <label className="ht-label" htmlFor="goal">Mục tiêu<span className="ht-req">*</span></label>
                <input id="goal" className="ht-input" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="VD: Giải đua Đại Việt 2026 · 1600 m" aria-invalid={(tried && !!errors.goal) || undefined} />
                {fieldError(errors.goal)}
              </div>
            </div>
          </Panel>

          <Panel title="Thông số tập" sub="Cường độ, loại đường tập, tốc độ mục tiêu, quãng đường và ngưỡng nhịp tim (BR_02). Nhiều ngựa dùng chung một đường được, nhưng mỗi đường chỉ một ngựa trong cùng khung giờ buổi tập (kiểm tra khi xếp buổi).">
            <div className="ht-panel__body" data-testid="plan-load" style={{ display: 'grid', gap: 12 }}>
              <PhaseRow phase={phase} invalid={tried && !!phaseError(phase)} onChange={(patch) => setPhase((p) => ({ ...p, ...patch }))} />
              {fieldError(errors.phase)}
            </div>
          </Panel>

          <StaffGuidePanel title="Xem trước hướng dẫn cho Mã phu" type={type} guide={plan?.staffGuide && plan.type === type ? plan.staffGuide : guideOf(type)} testId="plan-guide-preview" />
        </div>

        <div><PlanSummary name={name.trim()} horse={horse} type={type} startDate={startDate} startTime={startTime} endDate={endDate} endTime={endTime} phase={phase} busy={busy} disabled={tried && !valid} block={block} editing={editing} /></div>
      </div>
    </form>
  );
};
