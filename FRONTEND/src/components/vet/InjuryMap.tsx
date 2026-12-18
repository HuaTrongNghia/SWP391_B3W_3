import React from 'react';
import PropTypes from 'prop-types';
import type { Injury } from '../../api/trainerApi';
import { directionOfPart, sideOf, type InjuryDirection, type InjurySide, type InjurySpot } from '../../features/injury-map-3d/direction';

export interface InjuryMapProps {
  injuries: Injury[];
  horseName: string;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  pending?: InjurySpot | null;
  onPick?: (spot: InjurySpot) => void;
  side?: InjurySide;
  onSide?: (side: InjurySide) => void;
}

const SIDES: [InjurySide, string][] = [['left', 'Bên trái'], ['right', 'Bên phải']];
const seenFrom = (direction: InjuryDirection, side: InjurySide) => (sideOf(direction) ?? side) === side;

const sevKey = (s: string) => (s === 'Nặng' ? 'high' : s === 'Trung bình' ? 'mid' : 'low');

export const InjuryMap: React.FC<InjuryMapProps> = ({ injuries, horseName, selectedId, onSelect, pending, onPick, side = 'left', onSide }) => {
  const shown = injuries.filter((i) => seenFrom(directionOfPart(i.part), side));
  const sel = shown.find((i) => i.id === selectedId);
  const drawnX = (x: number) => (side === 'right' ? 100 - x : x);
  const sideName = side === 'right' ? 'bên phải' : 'bên trái';
  const pick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    onPick({ x: drawnX(((e.clientX - r.left) / r.width) * 100), y: ((e.clientY - r.top) / r.height) * 100, direction: side });
  };
  return (
    <div className="ht-injury">
      <div className="ht-seg ht-injury__sides" role="group" aria-label="Bên thân ngựa đang xem">
        {SIDES.map(([value, label]) => {
          const count = injuries.filter((i) => sideOf(directionOfPart(i.part)) === value).length;
          return (
            <button key={value} type="button" aria-pressed={side === value} data-testid={`injury-side-${value}`} onClick={() => onSide?.(value)}>
              {label}{count > 0 && ` (${count})`}
            </button>
          );
        })}
      </div>
      <div className={`ht-injury__canvas${onPick ? ' is-editable' : ''}`} onClick={pick}
        role={onPick ? 'button' : undefined} aria-label={onPick ? `Bấm lên sơ đồ ${horseName} để đặt vị trí chấn thương` : undefined}>
        <img src="/horse-injury-map.svg" alt={`Sơ đồ cơ thể ngựa ${horseName}, nhìn từ ${sideName}`} style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined} draggable={false} />
        {shown.map((i) => (
          <button key={i.id ?? i.part} type="button" className="ht-injury__mark" data-sev={sevKey(i.severity)} aria-pressed={selectedId === i.id}
            style={{ left: `${drawnX(i.x)}%`, top: `${i.y}%` }} title={`${i.part} · ${i.severity}`} aria-label={`${i.part}, mức ${i.severity}`}
            onClick={(e) => { e.stopPropagation(); onSelect?.(selectedId === i.id ? null : i.id ?? null); }} />
        ))}
        {pending && seenFrom(pending.direction, side) && <span className="ht-injury__mark ht-injury__mark--pending" style={{ left: `${drawnX(pending.x)}%`, top: `${pending.y}%` }} aria-hidden="true" />}
        {sel && (
          <div className="ht-injury__pop" style={{ left: `${Math.min(drawnX(sel.x), 62)}%`, top: `${sel.y > 60 ? sel.y - 4 : sel.y + 4}%`, transform: sel.y > 60 ? 'translateY(-100%)' : undefined }}
            onClick={(e) => e.stopPropagation()}>
            <b>{sel.part}</b> · <span data-sev={sevKey(sel.severity)}>{sel.severity}</span>
            <p>{sel.note}</p>
            <small>Ghi {sel.date.slice(0, 5)} · BS {sel.vet}{sel.caseId ? ` · #${sel.caseId}` : ''}</small>
          </div>
        )}
      </div>
      <div className="ht-injury__legend" aria-hidden="true">
        <span><i data-sev="high" />Nặng</span><span><i data-sev="mid" />Trung bình</span><span><i data-sev="low" />Nhẹ</span>
        {onPick && <span><i className="pending" />Vị trí đang chọn</span>}
      </div>
    </div>
  );
};

Object.assign(InjuryMap, {
  propTypes: {
    injuries: PropTypes.arrayOf(PropTypes.shape({ part: PropTypes.string.isRequired, severity: PropTypes.string.isRequired, x: PropTypes.number.isRequired, y: PropTypes.number.isRequired })).isRequired,
    horseName: PropTypes.string.isRequired,
    selectedId: PropTypes.string,
    onSelect: PropTypes.func,
    pending: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number, direction: PropTypes.string }),
    onPick: PropTypes.func,
    side: PropTypes.oneOf(['left', 'right']),
    onSide: PropTypes.func,
  },
});
