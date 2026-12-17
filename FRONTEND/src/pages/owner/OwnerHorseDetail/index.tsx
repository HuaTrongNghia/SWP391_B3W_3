import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ownerApi } from '../../../api/ownerApi';
import { useActor } from '../../../auth/AuthContext';
import { sessionLateText } from '../../../features/session-late';
import { useFetch } from '../../../hooks/useFetch';
import { PATH, toPath } from '../../../routers/routerPath';
import { BackButton, Badge, Callout, money, PageHeader, Panel, Tabs } from '../../../components/ui/Ht';
import { PLAN_LABEL, SESSION_LABEL } from '../../../api/trainerApi';
import { HorseBadges, LoadState } from '../../../components/trainer/TrainerParts';
import { HorsePhotoEditor } from '../../../features/horse-photo';
import { TrainingResults } from '../../../features/owner-training-results';
import { HorseStaffRows } from '../../../features/horse-staff';
import { RegistrationTab } from '../../../features/registration-detail';
import { RequestDeletionButton } from '../../../features/horse-deletion';
import { HealthTab } from './HealthTab';
import { PerformanceTab } from './PerformanceTab';

const TABS = ['INFO', 'TRAIN', 'HEALTH', 'PERF', 'COST', 'REG'];

export const OwnerHorseDetail: React.FC = () => {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const wanted = params.get('tab') ?? '';
  const tab = TABS.includes(wanted) ? wanted : 'INFO';
  const openTab = (value: string) => setParams(value === 'INFO' ? {} : { tab: value }, { replace: true });
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => ownerApi.getMyHorse(id, actor), [id, actor]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const { horse: h, plan, sessions, medicalCost } = data;
  const billedTotal = medicalCost.billed.reduce((s, l) => s + l.amount, 0);
  const estimate = medicalCost.estimate.reduce((s, p) => s + p.cost, 0);

  return (
    <div className="ht ht-page">
      <PageHeader crumbs={<BackButton fallback={PATH.owner.home} />} title={h.name}
        sub={<>{h.breed} · {h.sex === '♂' ? 'Đực' : 'Cái'} · {h.age} tuổi · chuồng {h.stall}</>}
        badge={<HorseBadges horse={h} compact />}
        actions={<RequestDeletionButton horse={h} />} />
      <Tabs.Group value={tab} onChange={openTab}>
      <Tabs.List label="Hồ sơ ngựa">
        <Tabs.Tab value="INFO">Tổng quan</Tabs.Tab>
        <Tabs.Tab value="TRAIN" count={sessions.filter((s) => s.evaluation).length || undefined}>Kết quả buổi tập</Tabs.Tab>
        <Tabs.Tab value="HEALTH" count={data.protocols.length || undefined}>Sức khỏe & điều trị</Tabs.Tab>
        <Tabs.Tab value="PERF" count={data.stats.starts || undefined}>Phong độ & thi đấu</Tabs.Tab>
        <Tabs.Tab value="COST">Chi phí y tế</Tabs.Tab>
        <Tabs.Tab value="REG">Hồ sơ đăng ký</Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="INFO">
        <div className="ht-cols">
          <div>
            <Panel title="Tình trạng huấn luyện" right={plan ? <Badge tone={h.trainingLocked ? 'danger' : PLAN_LABEL[plan.status][1]}>{h.trainingLocked ? 'Tạm khóa' : PLAN_LABEL[plan.status][0]}</Badge> : undefined}>
              <div className="ht-panel__body" style={{ display: 'grid', gap: 14 }}>
                {plan ? (
                  <>
                    <div><b>{plan.name}</b><div style={{ fontSize: 13, color: 'var(--muted)' }}>{plan.goal} · bắt đầu {plan.startDate}{plan.endDate ? ` · kết thúc ${plan.endDate}` : ''} · HLV {plan.createdBy}</div></div>
                    {plan.pausedReason && <Callout tone="demo" icon="alarm" testId="plan-delay">{plan.pausedReason}</Callout>}
                  </>
                ) : <p style={{ margin: 0, color: 'var(--muted)' }}>Chưa có giáo án đang chạy.</p>}
                {h.trainingLocked && <Callout tone="danger" icon="lock">Bác sĩ thú y tạm khóa huấn luyện — xem tab Sức khỏe.</Callout>}
              </div>
            </Panel>
            <Panel title="Lịch sử phiên tập" sub="Gồm buổi đã xong, đang tập, chưa bắt đầu và buổi của giáo án trước" right={<button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="open-training-results" onClick={() => openTab('TRAIN')}>Xem nhận xét của HLV</button>}>
              <div style={{ overflowX: 'auto' }}>
                <table className="ht-table">
                  <thead><tr><th>Ngày</th><th>Nội dung</th><th>Kết quả</th><th>HLV đánh giá</th></tr></thead>
                  <tbody>
                    {sessions.map((s) => {
                      const late = (s.pausedReason ?? '').startsWith('Trễ') || !!sessionLateText(s);
                      const [label, tone] = late ? ['Trễ — chưa hoàn thành', 'warning' as const] : (SESSION_LABEL[s.status] ?? ['Khác', 'neutral' as const]);
                      return (
                      <tr key={s.id} data-testid={late ? 'session-late' : undefined}>
                        <td className="ht-mono">{s.date}</td><td>{s.label}</td>
                        <td><Badge tone={tone} plain>{label}</Badge></td>
                        <td>{s.evaluation ? <><b>{s.evaluation.score}/10</b> · {s.evaluation.comment}</> : '—'}</td>
                      </tr>
                      );
                    })}
                    {sessions.length === 0 && <tr><td colSpan={4} className="ht-empty">Chưa có phiên tập.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
          <div>
            <Panel as="h3" title="Thông tin ngựa">
              <div className="ht-panel__body" style={{ display: 'grid', gap: 14 }}>
                <HorsePhotoEditor horse={h} onChanged={reload} />
                <dl className="ht-kv">
                  <dt>Giống</dt><dd>{h.breed}</dd><dt>Giới tính</dt><dd>{h.sex === '♂' ? 'Đực' : 'Cái'}</dd><dt>Tuổi</dt><dd>{h.age}</dd>
                  <dt>Màu lông</dt><dd data-testid="horse-color">{h.color || 'Chưa cập nhật'}</dd>
                  <dt>Chiều cao</dt><dd data-testid="owner-horse-height">{h.heightCm ? `${Number(h.heightCm).toLocaleString("vi-VN")} cm` : "—"}</dd>
                  <dt>Cân nặng</dt><dd data-testid="owner-horse-weight">{h.weightKg ? `${Number(h.weightKg).toLocaleString("vi-VN")} kg` : "—"}</dd>
                  <dt>Chuồng</dt><dd>{h.stall}</dd><dt>Chủ sở hữu</dt><dd>{h.owner}</dd>
                  <HorseStaffRows horse={h} />
                </dl>
              </div>
            </Panel>
            <Callout tone="info" title="Phạm vi xem">Bạn xem được hồ sơ, sức khỏe, phác đồ và chi phí của ngựa thuộc sở hữu của mình. Chỉ Bác sĩ thú y và HLV mới chỉnh sửa chuyên môn.</Callout>
          </div>
        </div>
      </Tabs.Panel>

      <Tabs.Panel value="TRAIN"><TrainingResults sessions={sessions} /></Tabs.Panel>
      <Tabs.Panel value="HEALTH"><HealthTab horse={h} protocols={data.protocols} cases={data.cases} vaccinations={data.vaccinations} /></Tabs.Panel>
      <Tabs.Panel value="PERF"><PerformanceTab results={data.results} stats={data.stats} proposals={data.proposals} /></Tabs.Panel>

      <Tabs.Panel value="COST">
        <div className="ht-cols">
          <Panel title="Chi phí y tế đã vào hóa đơn" sub={`Tổng ${money(billedTotal)}`}>
            <div style={{ overflowX: 'auto' }}>
              <table className="ht-table">
                <thead><tr><th>Khoản</th><th>Kỳ</th><th>Hóa đơn</th><th style={{ textAlign: 'right' }}>Số tiền</th></tr></thead>
                <tbody>
                  {medicalCost.billed.map((l) => (
                    <tr key={l.invoiceId + l.label}>
                      <td>{l.label}</td><td className="ht-mono">{l.period}</td>
                      <td><Link to={toPath(PATH.owner.invoice, { id: l.invoiceId })} className="ht-mono">{l.invoiceId}</Link> {l.paid ? <Badge tone="success" plain>Đã trả</Badge> : <Badge tone="warning" plain>Chưa trả</Badge>}</td>
                      <td className="ht-mono" style={{ textAlign: 'right' }}>{money(l.amount)}</td>
                    </tr>
                  ))}
                  {medicalCost.billed.length === 0 && <tr><td colSpan={4} className="ht-empty">Chưa có khoản y tế nào trong hóa đơn.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
          <div>
            <Panel as="h3" title="Dự tính (chưa vào hóa đơn)" sub="Phác đồ đang mở — sẽ được tính vào kỳ hóa đơn tiếp theo">
              <div className="ht-panel__body" style={{ display: 'grid', gap: 8, fontSize: 13 }}>
                {medicalCost.estimate.map((p) => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span><span className="ht-mono">{p.id}</span> · {p.diagnosis}</span><b className="ht-mono">{money(p.cost)}</b></div>)}
                {medicalCost.estimate.length === 0 ? <span style={{ color: 'var(--muted)' }}>Không có phác đồ đang mở.</span> : <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', justifyContent: 'space-between' }}><span>Tổng dự tính</span><b className="ht-mono">{money(estimate)}</b></div>}
              </div>
            </Panel>
          </div>
        </div>
      </Tabs.Panel>

      <Tabs.Panel value="REG"><RegistrationTab horseId={h.id} /></Tabs.Panel>
      </Tabs.Group>
    </div>
  );
};
