import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { dateKey, type Protocol } from '../../../api/vetApi';
import { aggregateStockPreview, poUnreceivedFor, ShipmentOrder, StockItem, warehouseApi } from '../../../api/warehouseApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Busy, Callout, Panel } from '../../../components/ui/Ht';

export const StockCheckForm: React.FC<{ protocol: Protocol; items: StockItem[]; openShipments: ShipmentOrder[]; onDone: () => void }> = ({ protocol: p, items, openShipments, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction(onDone);
  const lines = aggregateStockPreview(p, items);
  const short = lines.filter((l) => l.short > 0);
  const [poByItem, setPoByItem] = useState<Record<string, string>>({});

  const uncovered = short.filter((l) => {
    const poId = poByItem[l.itemId];
    if (!poId) return true;
    const ship = openShipments.find((s) => s.id === poId);
    if (!ship) return true;
    const remaining = poUnreceivedFor(ship, l.itemId);
    return remaining < l.short || dateKey(ship.eta) > dateKey(l.earliestStartDate);
  });

  const submit = () => run(
    () => warehouseApi.respondStock(p, Object.fromEntries(short.map((l) => [l.itemId, poByItem[l.itemId] || null])), actor),
    uncovered.length ? `${p.id}: đã trả bác sĩ xem xét lại.` : `${p.id}: đã duyệt kế hoạch toàn phác đồ.`,
  );

  return (
    <Panel title="Thẩm định toàn bộ thuốc phác đồ" sub={`Đối chiếu nhu cầu cộng dồn của cả ${p.phases.length} giai đoạn với tồn khả dụng và đơn nhập đang mở.`}>
      <div className="ht-table-scroll">
        <table className="ht-table" data-testid="warehouse-stock-check-table">
          <thead><tr><th>Vật tư (giai đoạn)</th><th className="num">Tổng cần</th><th className="num">Khả dụng</th><th className="num">Giữ thực tế</th><th>Đơn nhập bù thiếu</th></tr></thead>
          <tbody>
            {lines.map((l) => {
              const ships = openShipments.filter((s) => poUnreceivedFor(s, l.itemId) > 0);
              const picked = poByItem[l.itemId] ? ships.find((s) => s.id === poByItem[l.itemId]) : undefined;
              const pickedQty = picked ? poUnreceivedFor(picked, l.itemId) : 0;
              const pickedLate = picked ? dateKey(picked.eta) > dateKey(l.earliestStartDate) : false;
              return (
                <tr key={l.itemId} className={l.short ? 'is-warn' : undefined}>
                  <td>
                    <span className="strong">{l.name}</span>
                    <span className="sub">GĐ {l.phasesUsed.join(', ')} · cần từ <span className="ht-mono">{l.earliestStartDate}</span></span>
                    {l.lot && <span className="sub">Xuất trước lô <span className="ht-mono">{l.lot}</span> · hạn dùng {l.expiry}</span>}
                  </td>
                  <td className="num">{l.need} {l.unit}</td>
                  <td className="num">{l.available}</td>
                  <td className="num"><b>{l.held}</b></td>
                  <td>
                    {l.short === 0 ? <Badge tone="success">Đủ tồn thực tế</Badge> : (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <Badge tone={picked && pickedQty >= l.short && !pickedLate ? 'warning' : 'danger'}>
                          Thiếu {l.short} {l.unit}{picked && pickedQty >= l.short && !pickedLate ? ' · đơn nhập về kịp' : ''}
                        </Badge>
                        <select
                          className="ht-select"
                          data-testid={`stock-po-select-${l.itemId}`}
                          style={{ height: 34 }}
                          value={poByItem[l.itemId] ?? ''}
                          onChange={(e) => setPoByItem({ ...poByItem, [l.itemId]: e.target.value })}
                          aria-label={`Đơn nhập cho ${l.name}`}
                        >
                          <option value="">Chưa liên kết đơn nhập</option>
                          {ships.map((s) => {
                            const rem = poUnreceivedFor(s, l.itemId);
                            const late = dateKey(s.eta) > dateKey(l.earliestStartDate);
                            return (
                              <option key={s.id} value={s.id}>
                                {s.id} · còn {rem} {l.unit} · ngày về {s.eta.slice(0, 5)}{late ? ' (về trễ)' : ''}{rem < l.short ? ' (không đủ bù)' : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="ht-panel__body" style={{ display: 'grid', gap: 12, paddingTop: 16 }}>
        {short.length > 0 && (
          <Callout tone={uncovered.length ? 'demo' : 'info'} icon="truck">
            {uncovered.length
              ? <>Đơn nhập phải đủ bù phần thiếu và về chậm nhất vào ngày bắt đầu sớm nhất của thuốc. Nếu chưa có đơn phù hợp, bạn có thể <Link to={`/warehouse/shipments?for=${p.id}`}>tạo đơn nhập</Link> hoặc trả lại để bác sĩ điều chỉnh đơn.</>
              : 'Các mặt hàng thiếu đều đã có đơn nhập đủ số lượng và về kịp mốc bắt đầu — phác đồ đủ điều kiện duyệt kế hoạch.'}
          </Callout>
        )}
        {error && <Callout tone="danger">{error}</Callout>}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="ht-btn ht-btn--primary" data-testid="stock-check-submit" onClick={submit} disabled={busy}>
            <Busy busy={busy} label="Đang gửi…">
              <Icon name="send" />
              {uncovered.length ? 'Trả Bác sĩ xem xét lại (thiếu / về trễ)' : 'Đáp ứng kế hoạch — duyệt & phát hành HĐ GĐ 1'}
            </Busy>
          </button>
        </div>
      </div>
    </Panel>
  );
};
