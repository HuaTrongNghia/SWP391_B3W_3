import React from 'react';
import { Link } from 'react-router-dom';
import { isOpenProtocol, phaseRequiredBy, Protocol, protoCost, Shipment, stockLines, stockShort } from '../../../api/vetApi';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Callout, money, Panel, Timeline } from '../../../components/ui/Ht';
import { ProtocolBadge } from '../../../components/vet/VetParts';
import { PHASE_STATUS_LABEL, phaseProgressOf } from '../../../features/protocol-phases/phaseState';


export const ProtocolBanners: React.FC<{ protocol: Protocol }> = ({ protocol: p }) => {
  const frozen = p.paymentGate === 'MEDICAL_FREEZE' || p.medicalFrozen;
  return (
    <>
      {p.state === 'SUPERSEDED' && (
        <div className="ht-banner ht-banner--info"><Icon name="info" /><div><b>Phác đồ này đã bị thay bằng <Link to={`/vet/protocols/${p.supersededBy}`} className="ht-mono">{p.supersededBy}</Link>.</b><p>Kho không cấp phát theo bản đã bị thay thế.</p></div></div>
      )}
      {frozen && isOpenProtocol(p) && (
        <div className="ht-banner" role="alert" data-testid="protocol-medical-freeze">
          <Icon name="lock" />
          <div>
            <b>Tạm ngưng điều trị — đã quá hạn thanh toán giai đoạn.</b>
            <p>Khoản thanh toán giai đoạn hiện tại{p.awaitingPaymentInvoiceCode ? <> (<span className="ht-mono">{p.awaitingPaymentInvoiceCode}</span>)</> : ''} đã quá hạn. Khóa huấn luyện tiếp tục có hiệu lực cho đến khi chủ ngựa tất toán và bác sĩ xác nhận hồi phục.</p>
          </div>
        </div>
      )}
      {!frozen && p.paymentGate === 'WAITING_PAYMENT' && !p.emergency && isOpenProtocol(p) && (
        <div className="ht-banner ht-banner--warning" role="status" data-testid="protocol-waiting-payment">
          <Icon name="clock" />
          <div>
            <b>Chờ thanh toán giai đoạn{p.awaitingPaymentPhaseNo ? ` ${p.awaitingPaymentPhaseNo}` : ''}{p.awaitingPaymentInvoiceCode ? <> · HĐ <span className="ht-mono">{p.awaitingPaymentInvoiceCode}</span></> : ''}.</b>
            <p>Giai đoạn đã đến lượt nhưng chủ ngựa chưa thanh toán (chưa quá hạn). Kho cấp thuốc thực tế sau khi hóa đơn giai đoạn được xác minh.</p>
          </div>
        </div>
      )}
      {(p.state === 'REQUIRES_VET_REVIEW' || (p.delayed && isOpenProtocol(p) && p.state !== 'READY_FOR_DISPENSING')) && (
        <div className="ht-banner" role="alert">
          <Icon name="truck" />
          <div>
            <b>{p.state === 'REQUIRES_VET_REVIEW' ? 'Kho trả xem xét lại — thuốc thiếu hoặc đơn nhập về trễ mốc bắt đầu.' : 'Đang chờ hàng về sau mốc cần thuốc.'}</b>
            <p>Cần thuốc từ <span className="ht-mono">{phaseRequiredBy(p, stockShort(p).map((l) => l.itemId))}</span>, hàng dự kiến về <span className="ht-mono">{p.wait?.eta ?? '—'}</span>. {p.state === 'REQUIRES_VET_REVIEW' ? 'Chọn: điều chỉnh đơn thuốc (phiên bản mới), hoặc tiếp tục chờ nếu vẫn an toàn.' : `BS đã đánh giá: ${p.wait?.note ?? ''}`}</p>
          </div>
        </div>
      )}
    </>
  );
};

export const PhaseList: React.FC<{ protocol: Protocol }> = ({ protocol }) => {
  const progress = phaseProgressOf(protocol);
  return (
    <>
      {protocol.phases.map((ph) => {
        const st = progress.find((x) => x.phaseNo === ph.no)?.status;
        const badge = st ? PHASE_STATUS_LABEL[st] : null;
        return (
          <section key={ph.no} className="ht-proto-phase">
            <div className="ht-proto-phase__head">
              <span className="ht-phase__no">{String(ph.no).padStart(2, '0')}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3>Giai đoạn {ph.no} · {ph.name}</h3>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>Bắt đầu <span className="ht-mono">{ph.startDate}</span> · {ph.days} ngày{ph.goal && ` · ${ph.goal}`}</span>
              </div>
              {badge && <Badge tone={badge[1]} plain>{badge[0]}</Badge>}
              <b className="ht-mono" style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{money(protoCost([ph]))}</b>
            </div>
            {ph.items.length > 0 && (
              <div className="ht-proto-phase__body">
                <table className="ht-proto-items">
                  <thead><tr><th>Thuốc / vật tư</th><th className="num">Số lượng</th><th className="num">Đơn giá</th><th className="num">Thành tiền</th></tr></thead>
                  <tbody>{ph.items.map((it) => <tr key={it.itemId}><td><b>{it.name}</b></td><td className="num">{it.qty} {it.unit}</td><td className="num ht-mono">{money(it.unitPrice)}</td><td className="num"><b>{money(it.qty * it.unitPrice)}</b></td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
};

const PLAN_APPROVED_STATES = ['STOCK_AVAILABLE', 'VET_CONFIRMED', 'READY_FOR_DISPENSING', 'ON_HOLD_PAYMENT', 'IN_TREATMENT', 'COMPLETED'];

export const StockPanel: React.FC<{ protocol: Protocol; shipments: Shipment[] }> = ({ protocol: p, shipments }) => {
  const planApproved = PLAN_APPROVED_STATES.includes(p.state);
  return (
    <Panel
      title={<><Icon name="box" /> Thẩm định kho & hàng thực tế</>}
      sub={p.stock ? `Cập nhật ${p.stock.at} bởi ${p.stock.by} · so với mốc cần thuốc ${p.requiredBy}` : undefined}
      right={p.stock ? (
        planApproved
          ? <Badge tone="success">Kế hoạch: Đáp ứng toàn phác đồ</Badge>
          : <Badge tone="danger">Kế hoạch: Cần bác sĩ xem xét</Badge>
      ) : undefined}
    >
      {p.stock ? (
        <>
          <div className="ht-table-scroll">
            <table className="ht-table" data-testid="protocol-stock-table">
              <thead><tr><th>Vật tư</th><th className="num">Tổng cần</th><th className="num">Có sẵn</th><th className="num">Đã giữ thực tế</th><th>Tình trạng hàng thực tế</th></tr></thead>
              <tbody>
                {stockLines(p).map((l, idx) => (
                  <tr key={`${l.itemId}-${l.phaseNo ?? idx}`}>
                    <td><span className="strong">{l.name}</span>{l.lot && <span className="sub">Lô <span className="ht-mono">{l.lot}</span> · hạn dùng {l.expiry}</span>}</td><td className="num">{l.need} {l.unit}</td>
                    <td className="num" style={{ color: l.short ? 'var(--warning-ink)' : undefined }}>{l.available}</td><td className="num">{l.held}</td>
                    <td>
                      {l.issued || l.status === 'ISSUED'
                        ? <Badge tone="success">Đã cấp thực tế</Badge>
                        : l.short > 0
                          ? <Badge tone={planApproved ? 'warning' : 'danger'}>Chờ nhập {l.short}</Badge>
                          : <Badge tone="success">Đã giữ đủ thực tế</Badge>}
                      {l.short > 0 && l.eta && <span className="sub">ngày về {l.eta.slice(0, 5)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shipments.map((s) => <div key={s.id} style={{ padding: '10px 24px', fontSize: 13, borderTop: '1px solid var(--border)' }}><Icon name="truck" size={14} /> Lô <span className="ht-mono">{s.id}</span> · {s.item} · ngày về {s.etaOld && <s>{s.etaOld}</s>} <b>{s.eta}</b> {s.status === 'DELAYED' && <Badge tone="danger" plain>Trễ</Badge>}</div>)}
        </>
      ) : <div className="ht-empty">{p.state === 'DRAFT' ? 'Chưa gửi kho.' : 'Kho đang thẩm định toàn bộ thuốc các giai đoạn — chờ phản hồi.'}</div>}
    </Panel>
  );
};

export const ProgressPanel: React.FC<{ protocol: Protocol; onAdd: () => void }> = ({ protocol: p, onAdd }) => {
  if (p.state !== 'IN_TREATMENT' && !p.progress.length && !p.outcome) return null;
  return (
    <Panel title="Theo dõi kết quả điều trị" right={p.state === 'IN_TREATMENT' && <button type="button" className="ht-more" onClick={onAdd}>Ghi tiến triển <Icon name="arrow" /></button>}>
      <div className="ht-panel__body">
        {p.outcome && <Callout tone="success" title="Kết quả" style={{ marginBottom: 12 }}>{p.outcome}</Callout>}
        {p.progress.length ? <Timeline items={p.progress.map((g) => ({ tone: 'info', what: <><b>{g.by}</b> — {g.text}</>, when: g.at }))} />
          : <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>Chưa có ghi nhận tiến triển.</p>}
      </div>
    </Panel>
  );
};

export const VersionsPanel: React.FC<{ current: string; versions: Protocol[] }> = ({ current, versions }) => {
  if (versions.length < 2) return null;
  return (
    <Panel as="h3" title="Các phiên bản">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 8 }}>
        {versions.map((v) => (
          <Link key={v.id} to={`/vet/protocols/${v.id}`} className="ht-row-between" style={{ fontSize: 13, padding: '8px 10px', background: v.id === current ? 'var(--primary-soft)' : 'var(--bg)', borderRadius: 8, color: 'inherit', textDecoration: 'none' }}>
            <span><b className="ht-mono">{v.id}</b> · v{v.version}</span><ProtocolBadge state={v.state} />
          </Link>
        ))}
      </div>
    </Panel>
  );
};

export const LogPanel: React.FC<{ protocol: Protocol }> = ({ protocol }) => (
  <Panel as="h3" title="Lịch sử phác đồ">
    <div className="ht-panel__body">
      <Timeline items={protocol.log.map((l) => ({ tone: l.tone, what: <><b>{l.who}</b> {l.text}</>, when: l.at }))} />
    </div>
  </Panel>
);
