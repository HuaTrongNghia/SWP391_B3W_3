import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Protocol } from '../../../api/vetApi';
import { needs, warehouseApi } from '../../../api/warehouseApi';
import { useFetch } from '../../../hooks/useFetch';
import { PageHeader, Panel, Tabs } from '../../../components/ui/Ht';
import { LoadState } from '../../../components/trainer/TrainerParts';
import { hasSupplementShortage, needsSupplementReview, waitsSupplementDispense } from '../../../features/protocol-supplements';
import { ProtocolBadge } from '../../../components/vet/VetParts';

type Tab = 'check' | 'dispense' | 'waiting' | 'done' | 'changed';
const GROUP: Record<Tab, Protocol['state'][]> = {
  check: ['WAITING_STOCK_CHECK'],
  dispense: ['READY_FOR_DISPENSING'],
  waiting: ['STOCK_SHORTAGE', 'STOCK_AVAILABLE', 'WAITING_RESTOCK', 'REQUIRES_VET_REVIEW'],
  done: ['IN_TREATMENT', 'ON_HOLD_PAYMENT', 'COMPLETED'],
  changed: ['SUPERSEDED', 'CANCELLED'],
};
const NEXT: Partial<Record<Protocol['state'], string>> = {
  WAITING_STOCK_CHECK: 'Kiểm tồn & phản hồi bác sĩ',
  READY_FOR_DISPENSING: 'Chuẩn bị & cấp phát',
  STOCK_SHORTAGE: 'Chờ bác sĩ: đổi thuốc hoặc chờ hàng',
  STOCK_AVAILABLE: 'Đã giữ hàng — chờ bác sĩ xác nhận',
  WAITING_RESTOCK: 'Chờ hàng về — theo dõi đơn nhập',
  REQUIRES_VET_REVIEW: 'Chờ bác sĩ đánh giá lại',
  IN_TREATMENT: 'Đã cấp phát · đang điều trị',
  ON_HOLD_PAYMENT: 'Đã cấp phát · chờ thanh toán',
  COMPLETED: 'Đã cấp phát · điều trị hoàn tất',
};
const cancelReason = (p: Protocol) => p.note.match(/Hủy:s*(.+)$/)?.[1] ?? p.note;
const inTab = (p: Protocol, tab: Tab) => {
  if (needsSupplementReview(p)) return tab === 'check';
  if (waitsSupplementDispense(p)) return tab === 'dispense';
  return GROUP[tab].includes(p.state);
};
const nextStep = (p: Protocol) => {
  if (needsSupplementReview(p)) return hasSupplementShortage(p) ? 'Thuốc bổ sung đang thiếu · nhập hàng rồi duyệt lại' : 'Duyệt thuốc bổ sung';
  if (waitsSupplementDispense(p)) return 'Cấp thuốc bổ sung sau khi chủ ngựa thanh toán';
  if (p.state === 'SUPERSEDED') return `Đã thay bằng ${p.supersededBy ?? 'phiên bản mới'} — không cấp theo bản này`;
  if (p.state === 'CANCELLED') return `Bác sĩ hủy: ${cancelReason(p)}`;
  if (p.state === 'ON_HOLD_PAYMENT' && !p.emergency) {
    return `Đã cấp phát · chờ TT GĐ ${p.awaitingPaymentPhaseNo ?? '?'}${p.awaitingPaymentInvoiceCode ? ` · ${p.awaitingPaymentInvoiceCode}` : ''}`;
  }
  return NEXT[p.state];
};

export const WarehouseMedical: React.FC = () => {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch(() => warehouseApi.getRequests());
  const [tab, setTab] = useState<Tab>('check');
  const protocols = useMemo(() => data?.protocols ?? [], [data]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const list = protocols.filter((p) => inTab(p, tab)).sort((a, b) => a.requiredBy.split('/').reverse().join('').localeCompare(b.requiredBy.split('/').reverse().join('')));
  const count = (t: Tab) => protocols.filter((p) => inTab(p, t)).length;

  return (
    <div className="ht ht-page">
      <PageHeader title="Yêu cầu thuốc theo phác đồ" sub="Bác sĩ gửi từ phác đồ dự thảo. Kho kiểm tồn, giữ hàng, báo thiếu kèm ngày về và cấp phát khi bác sĩ đã xác nhận — kho không đổi thuốc." />
      <Tabs<Tab> value={tab} onChange={setTab} items={[
        { value: 'check', label: 'Chờ kiểm tồn', count: count('check') },
        { value: 'dispense', label: 'Chờ cấp phát', count: count('dispense') },
        { value: 'waiting', label: 'Chờ bác sĩ / chờ hàng', count: count('waiting') },
        { value: 'done', label: 'Đã cấp phát', count: count('done') },
        { value: 'changed', label: 'Bác sĩ đã đổi / hủy', count: count('changed') },
      ]} />
      <Panel>
        <div style={{ overflowX: 'auto' }}>
          <table className="ht-table">
            <thead><tr><th>Phác đồ</th><th>Ngựa · chẩn đoán</th><th>Thuốc / vật tư</th><th>Cần thuốc</th><th>Trạng thái</th><th>Việc của kho</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} style={{ cursor: 'pointer' }} tabIndex={0} onClick={() => navigate(`/warehouse/medical/${p.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/warehouse/medical/${p.id}`); }}>
                  <td className="id">{p.id}{p.version > 1 && <span className="sub" data-testid={`replaces-${p.id}`}>v{p.version}{p.replaces ? ` · thay ${p.replaces}` : ''}</span>}<span className="sub">BS {p.vet}</span></td>
                  <td><span className="strong">{p.horse}</span><span className="sub">{p.diagnosis}</span></td>
                  <td style={{ fontSize: 13 }}>{needs(p).map((n) => `${n.name} × ${n.need} ${n.unit}`).join(', ')}</td>
                  <td className="mono">{p.requiredBy}</td>
                  <td><ProtocolBadge state={p.state} delayed={p.delayed} /></td>
                  <td style={{ fontSize: 13, fontWeight: tab === 'check' || tab === 'dispense' ? 600 : 400 }}>{nextStep(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <div className="ht-empty">Không có yêu cầu ở mục này.</div>}
        </div>
      </Panel>
    </div>
  );
};
