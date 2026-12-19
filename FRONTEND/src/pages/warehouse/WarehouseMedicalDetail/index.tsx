import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { warehouseApi, SHIPMENT_LABEL } from '../../../api/warehouseApi';
import type { Protocol } from '../../../api/vetApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { useFetch } from '../../../hooks/useFetch';
import { Icon } from '../../../components/ui/Icon';
import { BackButton, Badge, Callout, PageHeader, Panel, Timeline } from '../../../components/ui/Ht';
import { LoadState } from '../../../components/trainer/TrainerParts';
import { ProtocolBadge, ProtocolPath } from '../../../components/vet/VetParts';
import { CHANGE_LABEL, protocolChanges, stockLines } from '../../../api/vetApi';
import { StockCheckForm } from './StockCheckForm';
import { DispenseForm } from './DispenseForm';
import { DispensingHistory } from '../../../features/dispensing-history';

const WAIT_TEXT: Record<string, string> = {
  STOCK_SHORTAGE: 'Đã báo thiếu. Bác sĩ đang quyết định đổi thuốc hoặc chờ hàng — kho không tự đổi thuốc.',
  STOCK_AVAILABLE: 'Đã duyệt kế hoạch toàn phác đồ và phát hành hóa đơn GĐ 1. Khi giai đoạn đã thanh toán (hoặc phác đồ cấp cứu) và đủ hàng thực tế, kho cấp thuốc ngay mà không cần chờ bác sĩ xác nhận lại.',
  WAITING_RESTOCK: 'Bác sĩ chọn chờ hàng. Khi nhận lô hàng ở trang Đơn nhập, hệ thống tự đánh giá lại phần hàng thiếu.',
  REQUIRES_VET_REVIEW: 'Chờ bác sĩ điều chỉnh đơn thuốc (thiếu hàng hoặc đơn nhập về trễ mốc bắt đầu). Chưa được cấp phát.',
  IN_TREATMENT: 'Đang điều trị theo thứ tự giai đoạn.',
  ON_HOLD_PAYMENT: 'Chờ chủ ngựa thanh toán giai đoạn hiện tại trước khi cấp thuốc thực tế.',
  COMPLETED: 'Điều trị hoàn tất.',
};

const SupplementReview: React.FC<{ protocol: Protocol; onDone: () => void }> = ({ protocol, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction(onDone);
  return (
    <Panel title="Thuốc bổ sung" sub="Bước 1: duyệt để giữ hàng và lập hóa đơn. Bước 2: chủ ngựa thanh toán xong thì cấp thuốc.">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }}>
        {error && <Callout tone="danger">{error}</Callout>}
        <button type="button" className="ht-btn ht-btn--primary" data-testid="warehouse-review-supplement" disabled={busy}
          onClick={() => { void run(() => warehouseApi.reviewSupplements(protocol, actor), 'Đã duyệt thuốc bổ sung. Nếu thiếu, hãy lập đơn nhập.'); }}>
          Duyệt thuốc bổ sung
        </button>
        <button type="button" className="ht-btn" data-testid="warehouse-dispense-supplement" disabled={busy}
          onClick={() => { void run(() => warehouseApi.dispenseSupplement(protocol, actor), `${protocol.id}: đã cấp thuốc bổ sung.`); }}>
          Cấp thuốc bổ sung
        </button>
      </div>
    </Panel>
  );
};

export const WarehouseMedicalDetail: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useFetch(() => warehouseApi.getRequest(id), [id]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const { protocol: p, horse, items, shipments, openShipments, previous } = data;
  const changes = previous ? protocolChanges(previous, p) : [];
  const related = shipments.filter((s) => s.forRef === p.id || (p.stock?.lines ?? []).some((l) => l.shipment === s.id));

  const hasUndispensedPhases = p.phases.some((ph) => ph.items.length > 0 && !(p.dispensedPhases ?? []).includes(ph.no));
  const canShowDispense = hasUndispensedPhases && ['STOCK_AVAILABLE', 'VET_CONFIRMED', 'READY_FOR_DISPENSING', 'ON_HOLD_PAYMENT', 'IN_TREATMENT'].includes(p.state);
  const planApproved = ['STOCK_AVAILABLE', 'VET_CONFIRMED', 'READY_FOR_DISPENSING', 'ON_HOLD_PAYMENT', 'IN_TREATMENT', 'COMPLETED'].includes(p.state);

  return (
    <div className="ht ht-page">
      <PageHeader
        crumbs={<BackButton fallback="/warehouse/medical" />}
        title={<>Phác đồ <span className="ht-mono">{p.id}</span> <span className="ht-page-title__sub">/ {horse.name}</span></>}
        badge={<ProtocolBadge state={p.state} delayed={p.delayed} />}
        sub={<>{p.diagnosis} · BS {p.vet} · chuồng <b>{horse.stall}</b> · cần thuốc từ <b className="ht-mono">{p.requiredBy}</b></>}
      />
      <div style={{ marginBottom: 20 }}><ProtocolPath protocol={p} /></div>
      {p.emergency && <Callout tone="success" icon="alarm" style={{ marginBottom: 16 }}>Phác đồ cấp cứu: bỏ qua chờ thanh toán, vẫn kiểm tra đúng thứ tự giai đoạn và hàng thực tế trong kho.</Callout>}
      {(p.paymentGate === 'MEDICAL_FREEZE' || p.medicalFrozen) && !p.emergency && (
        <Callout tone="danger" icon="lock" testId="warehouse-medical-freeze" style={{ marginBottom: 16 }}>
          Tạm ngưng điều trị: giai đoạn hiện tại đã quá hạn thanh toán{p.awaitingPaymentInvoiceCode ? ` (HĐ ${p.awaitingPaymentInvoiceCode})` : ''} — tạm chặn cấp thêm thuốc cho đến khi chủ ngựa tất toán.
        </Callout>
      )}

      <div className="ht-cols">
        <div>
          {p.state === 'WAITING_STOCK_CHECK' && <StockCheckForm protocol={p} items={items} openShipments={openShipments} onDone={reload} />}
          {canShowDispense && <DispenseForm protocol={p} items={items} onDone={reload} />}
          {p.state === 'SUPERSEDED' && (
            <Callout tone="danger" icon="warn" title="Bác sĩ đã đổi phác đồ" testId="protocol-superseded">
              Bản này đã được thay bằng {p.supersededBy ? <Link to={`/warehouse/medical/${p.supersededBy}`} className="ht-mono">{p.supersededBy}</Link> : 'phiên bản mới'} — <b>không cấp phát theo bản này</b>. Hàng đã giữ cho bản này đã được trả lại kho.
            </Callout>
          )}
          {p.state === 'CANCELLED' && (
            <Callout tone="danger" icon="warn" title="Bác sĩ đã hủy phác đồ" testId="protocol-cancelled">
              {p.note.match(/Hủy:s*(.+)$/)?.[1] ?? p.note} — không cấp phát. Hàng đã giữ (nếu có) đã được trả lại kho.
            </Callout>
          )}
          {previous && (
            <Panel title={`Thay đổi so với ${previous.id} (v${previous.version})`} sub="Bác sĩ đổi phác đồ — kho kiểm tồn lại theo bản mới" >
              {changes.length ? (
                <div className="ht-table-scroll">
                  <table className="ht-table" data-testid="protocol-changes">
                    <thead><tr><th>Thuốc / vật tư</th><th className="num">Bản cũ</th><th className="num">Bản mới</th><th>Thay đổi</th></tr></thead>
                    <tbody>
                      {changes.map((c) => (
                        <tr key={c.name}>
                          <td className="strong">{c.name}</td>
                          <td className="num">{c.before ? `${c.before} ${c.unit}` : '—'}</td>
                          <td className="num">{c.after ? `${c.after} ${c.unit}` : '—'}</td>
                          <td><Badge tone={CHANGE_LABEL[c.kind][1] === 'warning' ? 'warning' : CHANGE_LABEL[c.kind][1] === 'danger' ? 'danger' : 'success'}>{CHANGE_LABEL[c.kind][0]}{c.kind === 'QTY' ? ` ${c.after > c.before ? '+' : ''}${c.after - c.before}` : ''}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <div className="ht-empty">Không đổi thuốc / số lượng (chỉ đổi giai đoạn hoặc ngày).</div>}
            </Panel>
          )}
          {WAIT_TEXT[p.state] && <Callout tone={['IN_TREATMENT', 'ON_HOLD_PAYMENT', 'COMPLETED'].includes(p.state) ? 'success' : 'info'} icon="info">
            {p.state === 'ON_HOLD_PAYMENT' && !p.emergency
              ? `Đã cấp phát — chờ chủ ngựa thanh toán giai đoạn ${p.awaitingPaymentPhaseNo ?? '?'}${p.awaitingPaymentPhaseName ? ` (${p.awaitingPaymentPhaseName})` : ''}${p.awaitingPaymentInvoiceCode ? ` · HĐ ${p.awaitingPaymentInvoiceCode}` : ''}. Chưa chuyển sang điều trị.`
              : WAIT_TEXT[p.state]}
          </Callout>}
          {p.state === 'IN_TREATMENT' && <SupplementReview protocol={p} onDone={reload} />}

          <DispensingHistory protocolBeId={(p as { beId?: number }).beId} />
          {p.stock && p.state !== 'WAITING_STOCK_CHECK' && (
            <Panel
              title="Thẩm định kế hoạch & hàng thực tế"
              sub={`${p.stock.at} · ${p.stock.by}`}
              right={planApproved ? <Badge tone="success">Kế hoạch: Đã duyệt</Badge> : <Badge tone="danger">Kế hoạch: Cần BS xem xét</Badge>}
            >
              <div className="ht-table-scroll">
                <table className="ht-table">
                  <thead><tr><th>Vật tư</th><th className="num">Tổng cần</th><th className="num">Đã giữ thực tế</th><th>Tình trạng hàng thực tế</th></tr></thead>
                  <tbody>
                    {stockLines(p).map((l, idx) => (
                      <tr key={`${l.itemId}-${l.phaseNo ?? idx}`}>
                        <td><span className="strong">{l.name}</span>{l.lot && <span className="sub">Lô <span className="ht-mono">{l.lot}</span> · hạn dùng {l.expiry}</span>}</td><td className="num">{l.need} {l.unit}</td><td className="num">{l.held}</td>
                        <td>
                          {l.issued || l.status === 'ISSUED'
                            ? <Badge tone="success">Đã cấp thực tế</Badge>
                            : l.short > 0
                              ? <Badge tone={planApproved ? 'warning' : 'danger'}>Chờ nhập {l.short}</Badge>
                              : <Badge tone="success">Đã giữ đủ thực tế</Badge>}
                          {l.short > 0 && <span className="sub">{l.eta ? `ngày về ${l.eta.slice(0, 5)}${l.shipment ? ` · ${l.shipment}` : ''}` : 'chưa có đơn nhập'}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>

        <div>
          <Panel as="h3" title="Phác đồ (chỉ xem)">
            <div className="ht-panel__body" style={{ display: 'grid', gap: 8 }}>
              {p.phases.map((ph) => (
                <div key={ph.no} style={{ fontSize: 13, padding: '8px 10px', background: 'var(--bg)', borderRadius: 8 }}>
                  <b>GĐ {ph.no} · {ph.name}</b> <span style={{ color: 'var(--muted)' }}>từ {ph.startDate.slice(0, 5)} · {ph.days} ngày</span>
                  {ph.items.map((it) => <div key={it.itemId}>{it.name} × {it.qty} {it.unit}</div>)}
                </div>
              ))}
              <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>Kho không sửa thuốc hay liều — mọi thay đổi do bác sĩ tạo phiên bản mới.</p>
            </div>
          </Panel>
          {related.length > 0 && (
            <Panel as="h3" title="Lô hàng liên quan" right={<Link className="ht-more" to="/warehouse/shipments">Đơn nhập <Icon name="arrow" /></Link>}>
              <div className="ht-panel__body" style={{ display: 'grid', gap: 8, fontSize: 13 }}>
                {related.map((s) => <div key={s.id}><b className="ht-mono">{s.id}</b> · {s.item}<div style={{ color: s.status === 'DELAYED' ? 'var(--danger-ink)' : 'var(--muted)' }}>Ngày về {s.eta} · {SHIPMENT_LABEL[s.status][0]}</div></div>)}
              </div>
            </Panel>
          )}
          <Panel as="h3" title="Lịch sử phác đồ">
            <div className="ht-panel__body"><Timeline items={p.log.map((l) => ({ tone: l.tone, what: <><b>{l.who}</b> {l.text}</>, when: l.at }))} /></div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
