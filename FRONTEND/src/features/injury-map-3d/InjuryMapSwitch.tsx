import React, { useEffect, useRef, useState } from 'react';
import { InjuryMap, type InjuryMapProps } from '../../components/vet/InjuryMap';
import { HorseModel3D } from './HorseModel3D';
import { directionOfPart, sideOf, type InjurySide } from './direction';
import { readInjuryView, saveInjuryView, type InjuryView } from './state';
import './injuryMap3d.css';

export const InjuryMapSwitch: React.FC<InjuryMapProps> = (props) => {
  const [view, setView] = useState<InjuryView>(readInjuryView);
  const [ownSide, setOwnSide] = useState<InjurySide>(() => (props.injuries[0] && sideOf(directionOfPart(props.injuries[0].part))) || 'left');
  const side = props.side ?? ownSide;
  const onSide = props.onSide ?? setOwnSide;
  const selectedPart = props.injuries.find((i) => i.id === props.selectedId)?.part;
  const turnedFor = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (turnedFor.current === props.selectedId) return;
    turnedFor.current = props.selectedId ?? undefined;
    const next = selectedPart && sideOf(directionOfPart(selectedPart));
    if (next) onSide(next);
  }, [props.selectedId, selectedPart, onSide]);
  const choose = (next: InjuryView) => { setView(next); saveInjuryView(next); };
  return (
    <div className="ht-injury-switch">
      <div className="ht-seg" role="group" aria-label="Chế độ xem bản đồ chấn thương" data-testid="injury-view-switch">
        <button type="button" aria-pressed={view === '2d'} data-testid="injury-view-2d" onClick={() => choose('2d')}>2D</button>
        <button type="button" aria-pressed={view === '3d'} data-testid="injury-view-3d" onClick={() => choose('3d')}>3D</button>
      </div>
      {view === '2d' ? <InjuryMap {...props} side={side} onSide={onSide} /> : <HorseModel3D {...props} side={side} onSide={onSide} />}
    </div>
  );
};
