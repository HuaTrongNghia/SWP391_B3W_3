import React from 'react';
import { Link } from 'react-router-dom';
import { useActor } from '../../auth/AuthContext';
import { Badge, Callout, Dialog, money } from '../../components/ui/Ht';
import { Icon } from '../../components/ui/Icon';
import { useFetch } from '../../hooks/useFetch';
import { PATH, toPath } from '../../routers/routerPath';
import { fetchMedicalCaseSummary } from './logic';
import { CLEARANCE_LABEL, SUMMARY_INVOICE_LABEL } from './state';

export const MedicalCaseSummaryDialog: React.FC<{ caseRef: string | null; onClose: () => void }> = ({ caseRef, onClose }) => {
  const actor = useActor();
  const { data, loading, error } = useFetch(() => (caseRef ? fetchMedicalCaseSummary(caseRef) : Promise.resolve(null)), [caseRef]);
  if (!caseRef) return null;

  const clearance = data ? (CLEARANCE_LABEL[data.clearanceStatus] ?? [data.clearanceStatus, 'info' as const]) : null;

  return (
    <Dialog
      open={!!caseRef}
      onClose={onClose}
      icon="heart"
      tone="brand"
      width={760}
      testId="medical-case-summary-dialog"
      title={`Tổng kết ca y tế · ${data?.caseCode ?? caseRef}`}
      sub={data?.horseName ? `Ngựa ${data.horseName} · đối soát hồi phục lâm sàng, phác đồ và chi phí điều trị ròng` : 'Đối soát hồi phục lâm sàng, phác đồ và chi phí điều trị'}
      confirmLabel="Đóng" viewOnly
      onConfirm={onClose}
    >
      {loading && <div className="ht-empty">Đang tải tổng kết ca y tế…</div>}
      {error && <Callout tone="danger">{error}</Callout>}
      {data && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 14, background: 'var(--surface-subtle)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {clearance && <span data-testid="summary-clearance-status"><Badge tone={clearance[1]}>{clearance[0]}</Badge></span>}
              <span data-testid="summary-lock-status">
                {data.trainingLocked
                  ? <Badge tone="danger"><Icon name="lock" size={12} />Đang khóa tập</Badge>
                  : <Badge tone="success">Được phép tập luyện</Badge>}
              </span>
            </div>
            {data.clinicallyRecoveredAt && (
              <span className="ht-mono" style={{ fontSize: 12, color: 'var(--muted)' }} data-testid="summary-recovered-at">
                Xác nhận hồi phục: {data.clinicallyRecoveredAt}
              </span>
            )}
          </div>

          {data.outcome && (
            <Callout tone="success" title="Kết luận lâm sàng của bác sĩ" testId="summary-outcome">
              {data.outcome}
            </Callout>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Tổng chi phí ròng</div>
              <b className="ht-mono" style={{ fontSize: 18 }} data-testid="summary-total-billed">{money(data.totalBilled)}</b>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Đã thanh toán</div>
              <b className="ht-mono" style={{ fontSize: 18, color: 'var(--success-ink)' }} data-testid="summary-total-paid">{money(data.totalPaid)}</b>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Còn phải thu</div>
              <b className="ht-mono" style={{ fontSize: 18, color: data.totalOutstanding > 0 ? 'var(--danger-ink)' : 'var(--foreground)' }} data-testid="summary-total-outstanding">{money(data.totalOutstanding)}</b>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ht-label" style={{ margin: 0 }}>Phác đồ điều trị ({data.protocols.length})</div>
            {data.protocols.length === 0 && <div style={{ fontSize: 13, color: 'var(--muted)' }}>Ca này kết luận theo dõi, không lập phác đồ điều trị.</div>}
            {data.protocols.map((p) => (
              <div key={`${p.protocolCode}-v${p.versionNo}`} style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <b><span className="ht-mono">{p.protocolCode}</span> (v{p.versionNo}) · {p.diagnosis}</b>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {p.emergency && <Badge tone="danger" plain>Cấp cứu</Badge>}
                    <Badge tone="info" plain>{p.state}</Badge>
                    <span className="ht-mono" style={{ fontSize: 13, fontWeight: 600 }}>{money(p.totalCost)}</span>
                  </div>
                </div>
                {p.phases.map((ph) => (
                  <div key={ph.phaseNo} style={{ fontSize: 12.5, padding: '6px 10px', borderRadius: 8, background: 'var(--surface-subtle)' }}>
                    <b>GĐ {ph.phaseNo} · {ph.phaseName}</b> ({ph.startDate} · {ph.durationDays} ngày)
                    {ph.items.length > 0 && (
                      <div style={{ color: 'var(--muted)', marginTop: 2 }}>
                        {ph.items.map((it) => `${it.itemName} × ${it.quantity} ${it.unit}`).join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
                {p.stockLines.length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Kho: {p.stockLines.map((s) => `${s.itemName} (${s.status === 'ISSUED' ? 'Đã cấp' : s.qtyShort > 0 ? `Giữ ${s.qtyHeld}/${s.qtyNeeded}, chờ ${s.qtyShort}` : `Giữ ${s.qtyHeld}/${s.qtyNeeded}`})`).join(' · ')}
                  </div>
                )}
                {p.clinicalNotes.length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Ghi chú lâm sàng gần nhất: {p.clinicalNotes[0].by} ({p.clinicalNotes[0].at}) — {p.clinicalNotes[0].content}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span className="ht-label">Hóa đơn thuộc ca ({data.invoices.length})</span>
              <small style={{ color: 'var(--muted)', fontSize: 12 }}>Hóa đơn hoàn tiền không tính vào chi phí điều trị ròng</small>
            </div>
            {data.invoices.length > 0 ? (
              <div className="ht-table-scroll">
                <table className="ht-table" data-testid="summary-invoices-table">
                  <thead><tr><th>Mã HĐ</th><th>Trạng thái</th><th className="num">Số tiền</th><th /></tr></thead>
                  <tbody>
                    {data.invoices.map((inv) => {
                      const [label, tone] = SUMMARY_INVOICE_LABEL[inv.status] ?? [inv.status, 'neutral' as const];
                      const canPay = actor.role === 'HorseOwner' && (inv.status === 'UNPAID' || inv.status === 'OVERDUE');
                      return (
                        <tr key={inv.invoiceCode}>
                          <td className="ht-mono">{inv.invoiceCode}</td>
                          <td><Badge tone={tone}>{label}</Badge></td>
                          <td className="num ht-mono">{money(inv.amount)}</td>
                          <td className="num">
                            {canPay && (
                              <Link className="ht-btn ht-btn--primary ht-btn--sm" to={toPath(PATH.owner.invoice, { id: String(inv.invoiceCode) })} onClick={onClose}>
                                Thanh toán
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>Chưa phát sinh hóa đơn cho ca y tế này.</div>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
};
