import React, { useState } from 'react';
import { BODY_PARTS, INJURY_SEVERITIES, VetHorse, vetApi } from '../../../api/vetApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Callout, Panel } from '../../../components/ui/Ht';
import { InjuryMapSwitch, nearestPart, partFitsDirection, partSpot, partWithDirection, sideOf, type InjurySide, type InjurySpot } from '../../../features/injury-map-3d';

const EMPTY = { part: '', severity: 'Trung bình', note: '' };

export const InjuryPanel: React.FC<{ horse: VetHorse; onChanged: () => void }> = ({ horse, onChanged }) => {
  const actor = useActor();
  const { busy, error, setError, run } = useAction(onChanged);
  const [selected, setSelected] = useState<string | null>(null);
  const [mark, setMark] = useState(EMPTY);
  const [pending, setPending] = useState<InjurySpot | null>(null);
  const [side, setSide] = useState<InjurySide>('left');
  const [partChosen, setPartChosen] = useState(false);
  const [spotClicked, setSpotClicked] = useState(false);

  const pickPart = (part: string) => {
    setMark({ ...mark, part });
    setPartChosen(!!part);
    const spot = partSpot(part, side);
    if (!spot) return;
    setPending(spot);
    setSpotClicked(false);
    setSide(sideOf(spot.direction) ?? side);
  };
  const pickSpot = (spot: InjurySpot) => {
    const nextSide = sideOf(spot.direction) ?? side;
    setPending(spot);
    setSpotClicked(true);
    setSide(nextSide);
    if (partChosen && partFitsDirection(mark.part, spot.direction)) return;
    setPartChosen(false);
    setMark({ ...mark, part: nearestPart(spot, nextSide) });
  };
  const turnTo = (next: InjurySide) => {
    setSide(next);
    if (pending && !spotClicked && partFitsDirection(mark.part, next)) setPending(partSpot(mark.part, next));
  };
  const pickedPart = pending && mark.part ? partWithDirection(mark.part, pending.direction) : '';
  const add = async () => {
    if (!pending) { setError('Chọn bộ phận hoặc bấm lên sơ đồ để đặt vị trí.'); return; }
    if (await run(() => vetApi.addInjury(horse, { ...mark, part: pickedPart, x: pending.x, y: pending.y }, actor), `Đã đánh dấu ${pickedPart} trên sơ đồ.`)) {
      setPending(null);
      setPartChosen(false);
      setMark(EMPTY);
    }
  };

  return (
    <Panel title="Bản đồ chấn thương" sub="Xem dạng 2D hoặc 3D. Chọn bên trái hoặc bên phải, rồi chọn bộ phận hoặc bấm trực tiếp lên ngựa để đặt vị trí. Chế độ 3D đặt được ở mọi hướng. Hai chế độ luôn cùng một vị trí.">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 14 }}>
        <div className="ht-injury-tools">
          <select className="ht-select" value={mark.part} onChange={(e) => pickPart(e.target.value)} aria-label="Bộ phận">
            <option value="">— Bộ phận —</option>
            {BODY_PARTS.map((b) => <option key={b.part}>{b.part}</option>)}
          </select>
          <select className="ht-select" value={mark.severity} onChange={(e) => setMark({ ...mark, severity: e.target.value })} aria-label="Mức độ">
            {INJURY_SEVERITIES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <input className="ht-input" value={mark.note} onChange={(e) => setMark({ ...mark, note: e.target.value })} placeholder="Mô tả: sưng, đau khi chạm…" aria-label="Mô tả" />
          <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" onClick={add} disabled={busy}><Icon name="check" />Thêm</button>
        </div>
        {error && <Callout tone="danger">{error}</Callout>}
        {pickedPart && <p className="ht-injury__picked" data-testid="injury-picked">Vị trí đang chọn: <b>{pickedPart}</b></p>}
        <InjuryMapSwitch injuries={horse.injuries} horseName={horse.name} selectedId={selected} onSelect={setSelected} pending={pending}
          onPick={pickSpot} side={side} onSide={turnTo} />
      </div>
      <div className="ht-table-scroll">
        <table className="ht-table">
          <thead><tr><th>Bộ phận</th><th>Mức độ</th><th>Ngày ghi</th><th>Bác sĩ</th><th>Ghi chú</th><th /></tr></thead>
          <tbody>
            {horse.injuries.map((i) => (
              <tr key={i.id ?? i.part} className={selected === i.id ? 'is-selected' : undefined}>
                <td className="strong"><button type="button" className="ht-more" onClick={() => setSelected(i.id ?? null)}>{i.part}</button></td>
                <td><Badge tone={i.severity === 'Nặng' ? 'danger' : i.severity === 'Trung bình' ? 'warning' : 'neutral'}>{i.severity}</Badge></td>
                <td className="mono">{i.date}</td><td>{i.vet}</td><td>{i.note}{i.caseId && <span className="sub mono">#{i.caseId}</span>}</td>
                <td className="num"><button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" disabled={busy}
                  onClick={() => i.id && run(() => vetApi.removeInjury(horse, i.id as string, actor), `Đã gỡ ${i.part}.`)}>Gỡ</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {horse.injuries.length === 0 && <div className="ht-empty">Chưa có chấn thương được đánh dấu.</div>}
    </Panel>
  );
};
