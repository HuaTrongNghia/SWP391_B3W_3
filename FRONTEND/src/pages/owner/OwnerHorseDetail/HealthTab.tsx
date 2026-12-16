import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Vaccination } from '../../../api/trainerApi';
import { CASE_LABEL, type Protocol, type VetCase, type VetHorse } from '../../../api/vetApi';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Callout, Panel, Timeline } from '../../../components/ui/Ht';
import { ProtocolBadge, ProtocolPath } from '../../../components/vet/VetParts';
import { InjuryMapSwitch } from '../../../features/injury-map-3d';
import { MedicalCaseSummaryDialog } from '../../../features/medical-case-summary';
import { phaseProgressOf } from '../../../features/protocol-phases/phaseState';
import { PATH, toPath } from '../../../routers/routerPath';

export const HealthTab: React.FC<{ horse: VetHorse; protocols: Protocol[]; cases: VetCase[]; vaccinations: Vaccination[] }> = ({ horse: h, protocols, cases, vaccinations }) => {
  const [sel, setSel] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const [summaryCase, setSummaryCase] = useState<string | null>(() => params.get('caseSummary'));

  const closeSummary = () => {
    setSummaryCase(null);
    if (params.has('caseSummary')) {
      const next = new URLSearchParams(params);
      next.delete('caseSummary');
      setParams(next, { replace: true });
    }
  };

  return (
    <div className="ht-cols">
      <div>
        <Panel title="Sơ đồ chấn thương" sub={h.injuries.length ? `${h.injuries.length} vị trí do Bác sĩ thú y ghi nhận` : 'Chưa ghi nhận chấn thương'}
          right={<span style={{ fontSize: 12, color: 'var(--muted)', display: 'inline-flex', gap: 6, alignItems: 'center' }}><Icon name="lock" size={12} />Chỉ xem</span>}>
          <div className="ht-panel__body"><InjuryMapSwitch injuries={h.injuries} horseName={h.name} selectedId={sel} onSelect={setSel} /></div>
        </Panel>
        <Panel title="Phác đồ điều trị" sub="Bác sĩ thú y lập và điều trị theo giai đoạn — chủ ngựa theo dõi trạng thái & chi phí">
          <div className="ht-panel__body" style={{ display: 'grid', gap: 16 }}>
            {protocols.map((p) => {
              const frozen = p.paymentGate === 'MEDICAL_FREEZE' || p.medicalFrozen;
              return (
                <div key={p.id} className="ht-report">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <b><span className="ht-mono">{p.id}</span> · {p.diagnosis}</b>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {p.caseId && p.caseId !== '—' && (
                        <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`protocol-owner-summary-${p.id}`} onClick={() => setSummaryCase(p.caseId)}>
                          <Icon name="receipt" size={13} />Tổng kết ca #{p.caseId}
                        </button>
                      )}
                      <ProtocolBadge state={p.state} delayed={p.delayed} />
                    </div>
                  </div>
                  <small style={{ color: 'var(--muted)' }}>BS {p.vet} · lập {p.createdAt} · {p.phases.length} giai đoạn: {p.phases.map((ph) => ph.name).join(' → ')}</small>
                  <div style={{ fontSize: 13 }}>{p.diagnosis}{p.phases.some((ph) => ph.goal) && <> · {p.phases.map((ph) => ph.goal).filter(Boolean).join('; ')}</>}</div>
                  {h.injuries.filter((i) => !p.caseId || i.caseId === p.caseId).map((i) => <div key={i.id ?? i.part} style={{ fontSize: 13 }}>Vị trí {i.part} · {i.severity}{i.note ? `: ${i.note}` : ''}</div>)}
                  <ProtocolPath protocol={p} />
                  {frozen && !p.emergency && (
                    <Callout tone="danger" icon="lock" testId="owner-medical-freeze">
                      Tạm ngưng điều trị: giai đoạn đang điều trị đã quá hạn thanh toán{p.awaitingPaymentInvoiceCode ? ` (HĐ ${p.awaitingPaymentInvoiceCode})` : ''}. Khóa huấn luyện tiếp tục có hiệu lực cho đến khi tất toán và xác nhận hồi phục.
                    </Callout>
                  )}
                  {!p.emergency && p.phaseBilling?.filter((billing) => billing.status === 'UNPAID').map((billing) => {
                    const phase = p.phases.find((item) => item.no === billing.phaseNo);
                    const progress = phaseProgressOf(p).find((item) => item.phaseNo === billing.phaseNo);
                    if (progress?.status === 'PENDING' && !billing.invoiceId) return null;
                    return <Callout key={billing.phaseNo} tone="danger" icon="card" testId="phase-payment-notice">
                      Giai đoạn {billing.phaseNo} · {phase?.name} đang chờ thanh toán {billing.amount.toLocaleString('vi-VN')} ₫. Bác sĩ chỉ có thể bắt đầu sau khi thanh toán và kho cấp thuốc.
                      {billing.invoiceId && <><br /><a href={toPath(PATH.owner.invoice, { id: billing.invoiceId })}>Mở hóa đơn {billing.invoiceId}</a></>}
                      {progress?.status === 'WAITING_PAYMENT' && <span> Chủ ngựa sẽ nhận được thông báo để thanh toán trước giai đoạn tiếp theo.</span>}
                    </Callout>;
                  })}
                  {p.outcome && <div style={{ fontSize: 13 }}><b>Kết quả:</b> {p.outcome}</div>}
                </div>
              );
            })}
            {protocols.length === 0 && <div className="ht-empty">Chưa có phác đồ điều trị.</div>}
          </div>
        </Panel>
      </div>
      <div>
        {h.trainingLocked && <Callout tone="danger" icon="lock" title="Đang khóa huấn luyện">BS {h.lock?.by} khóa lúc {h.lock?.at}: {h.lock?.reason}. Dự kiến đánh giá lại {h.lock?.review}.</Callout>}
        {h.medicalDiet && <Callout tone="demo" icon="heart" title="Chế độ ăn y tế">Bác sĩ đang chỉ định khẩu phần riêng{h.medicalDiet.special ? `: ${h.medicalDiet.special}` : ''}.</Callout>}
        <Panel as="h3" title="Ca khám">
          <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }}>
            {cases.map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span><span className="ht-mono">{c.id}</span> · {c.type}<br /><small style={{ color: 'var(--muted)' }}>{c.at}</small></span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Badge tone={CASE_LABEL[c.status][1]} plain>{CASE_LABEL[c.status][0]}</Badge>
                  <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`owner-case-summary-${c.id}`} onClick={() => setSummaryCase(c.id)}>
                    Tổng kết
                  </button>
                </div>
              </div>
            ))}
            {cases.length === 0 && <span style={{ color: 'var(--muted)', fontSize: 13 }}>Chưa có ca khám.</span>}
          </div>
        </Panel>
        <Panel as="h3" title="Lịch sử y tế">
          <div className="ht-panel__body">
            <Timeline items={h.medicalHistory.map((m) => ({ tone: m.tone, what: m.title, when: m.date }))} />
          </div>
        </Panel>
        <Panel as="h3" title="Tiêm phòng & tẩy giun">
          <div className="ht-panel__body" style={{ display: 'grid', gap: 8, fontSize: 13 }}>
            {vaccinations.map((v) => (
              <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{v.type}</span>
                <span className="ht-mono" style={{ color: v.status === 'DONE' ? 'var(--muted)' : undefined }}>{v.status === 'DONE' ? `xong ${v.doneAt ?? ''}` : `hạn ${v.due}`}</span>
              </div>
            ))}
            {vaccinations.length === 0 && <span style={{ color: 'var(--muted)' }}>Chưa có lịch.</span>}
          </div>
        </Panel>
      </div>
      <MedicalCaseSummaryDialog caseRef={summaryCase} onClose={closeSummary} />
    </div>
  );
};
