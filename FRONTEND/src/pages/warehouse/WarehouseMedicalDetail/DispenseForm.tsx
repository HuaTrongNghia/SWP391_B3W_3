import React, { useState } from 'react';
import type { Protocol } from '../../../api/vetApi';
import { available, byExpiry, needs, StockItem, warehouseApi } from '../../../api/warehouseApi';
import { phaseIsPaid, phaseProgressOf, PHASE_STATUS_LABEL } from '../../../features/protocol-phases/phaseState';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Busy, Callout, Panel } from '../../../components/ui/Ht';

export const DispenseForm: React.FC<{ protocol: Protocol; items: StockItem[]; onDone: () => void }> = ({ protocol: p, items, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction(onDone);
  const dispensed = new Set(p.dispensedPhases ?? []);
  const progress = phaseProgressOf(p);
  const undispensed = p.phases.filter((ph) => !dispensed.has(ph.no) && ph.items.length > 0).map((ph) => ph.no);

  const canDispensePhase = (no: number) => {
    const prevOk = p.phases.filter((ph) => ph.no < no).every((ph) => dispensed.has(ph.no) || ph.items.length === 0);
    if (!prevOk) return false;
    const paidOk = !!p.emergency || phaseIsPaid(p, no);
    if (!paidOk) return false;
    return needs(p, [no]).every((n) => {
      const it = items.find((i) => i.id === n.itemId);
      const held = p.stock?.lines.find((s) => s.itemId === n.itemId && (s.phaseNo == null || s.phaseNo === no))?.held ?? 0;
      return (it ? available(it) : 0) + held >= n.need;
    });
  };

  const initialReady = undispensed.filter(canDispensePhase);
  const [phaseNos, setPhaseNos] = useState<number[]>(initialReady.length ? [initialReady[0]] : undispensed.slice(0, 1));
  const [lines, setLines] = useState(() => needs(p, undispensed).map((n) => {
    const it = items.find((i) => i.id === n.itemId);
    const held = p.stock?.lines.find((l) => l.itemId === n.itemId && (l.phaseNo == null || l.phaseNo === n.phaseNo));
    return { itemId: n.itemId, phaseNo: n.phaseNo, name: n.name, unit: n.unit, need: n.need, qty: String(n.need), lot: held?.lot ?? byExpiry((it?.lots ?? []).filter((l) => l.qty > 0))[0]?.lot ?? '', lots: it?.lots?.filter((l) => l.qty > 0) ?? [] };
  }));
  const set = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, k) => (k === i ? { ...xWith(l, patch) } : l)));
  const xWith = <T,>(base: T, patch: Partial<T>): T => ({ ...base, ...patch });
  const visibleLines = lines.map((l, idx) => ({ l, idx })).filter(({ l }) => phaseNos.includes(l.phaseNo));

  const submit = () => run(
    () => warehouseApi.dispense(p, { phaseNos, lines: visibleLines.map(({ l }) => ({ itemId: l.itemId, phaseNo: l.phaseNo, qty: Number(l.qty), lot: l.lot })) }, actor),
    `${p.id}: đã cấp thuốc thực tế GĐ ${phaseNos.join(', ')}.`,
  );

  return (
    <Panel title="Cấp thuốc thực tế theo giai đoạn" sub="Gửi rõ danh sách giai đoạn (phaseNos). Hệ thống chỉ cấp giai đoạn đã đến lượt, đã thanh toán (trừ cấp cứu) và đủ hàng thực tế.">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 8, paddingBottom: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {undispensed.map((no) => {
            const ph = p.phases.find((x) => x.no === no);
            const st = progress.find((x) => x.phaseNo === no)?.status;
            const badge = st ? PHASE_STATUS_LABEL[st] : null;
            const paid = !!p.emergency || phaseIsPaid(p, no);
            return (
              <label key={no} className="ht-role" style={{ opacity: paid ? 1 : 0.75 }}>
                <input
                  type="checkbox"
                  data-testid={`dispense-phase-${no}`}
                  checked={phaseNos.includes(no)}
                  onChange={() => setPhaseNos((xs) => (xs.includes(no) ? xs.filter((x) => x !== no) : [...xs, no].sort((a, b) => a - b)))}
                />
                <span>
                  <b>GĐ {no} · {ph?.name}</b>{' '}
                  {badge && <Badge tone={badge[1]} plain>{badge[0]}</Badge>}
                  {!paid && <small style={{ display: 'block', color: 'var(--warning-ink)' }}>Chờ chủ ngựa thanh toán</small>}
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <div className="ht-table-scroll">
        <table className="ht-table">
          <thead><tr><th>Vật tư (GĐ)</th><th className="num">Theo giai đoạn</th><th className="num">Thực xuất</th><th>Lô</th></tr></thead>
          <tbody>
            {visibleLines.map(({ l, idx }) => (
              <tr key={`${l.phaseNo}-${l.itemId}`}>
                <td className="strong">{l.name} <span className="sub">GĐ {l.phaseNo}</span></td>
                <td className="num">{l.need} {l.unit}</td>
                <td className="num"><input className="ht-input" type="number" min={1} style={{ width: 80, height: 34, textAlign: 'right' }} value={l.qty} onChange={(e) => set(idx, { qty: e.target.value })} aria-label={`Số lượng xuất ${l.name}`} /> {l.unit}</td>
                <td>{l.lots.length ? (
                  <select className="ht-select" style={{ height: 34 }} value={l.lot} onChange={(e) => set(idx, { lot: e.target.value })} aria-label={`Lô ${l.name}`}>
                    {byExpiry(l.lots).map((x) => <option key={x.lot} value={x.lot}>{x.lot} · HSD {x.expiry} · còn {x.qty}</option>)}
                  </select>
                ) : <span style={{ color: 'var(--muted)' }}>Không quản lý lô</span>}</td>
              </tr>
            ))}
            {visibleLines.length === 0 && <tr><td colSpan={4} className="ht-empty">Chọn giai đoạn cần cấp phát.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="ht-panel__body" style={{ display: 'grid', gap: 12, paddingTop: 16 }}>
        {error && <Callout tone="danger">{error}</Callout>}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="ht-btn ht-btn--primary" data-testid="dispense-submit-btn" onClick={submit} disabled={busy || !phaseNos.length}>
            <Busy busy={busy} label="Đang cấp phát…"><Icon name="check" />Cấp thuốc GĐ {phaseNos.join(', ') || '—'}</Busy>
          </button>
        </div>
      </div>
    </Panel>
  );
};
