import React, { useState } from 'react';
import { InjuryMap, type InjuryMapProps } from '../../components/vet/InjuryMap';
import { HorseModel3D } from './HorseModel3D';
import { readInjuryView, saveInjuryView, type InjuryView } from './state';
import './injuryMap3d.css';

export const InjuryMapSwitch: React.FC<InjuryMapProps> = (props) => {
  const [view, setView] = useState<InjuryView>(readInjuryView);
  const choose = (next: InjuryView) => { setView(next); saveInjuryView(next); };
  return (
    <div className="ht-injury-switch">
      <div className="ht-seg" role="group" aria-label="Chế độ xem bản đồ chấn thương" data-testid="injury-view-switch">
        <button type="button" aria-pressed={view === '2d'} data-testid="injury-view-2d" onClick={() => choose('2d')}>2D</button>
        <button type="button" aria-pressed={view === '3d'} data-testid="injury-view-3d" onClick={() => choose('3d')}>3D</button>
      </div>
      {view === '2d' ? <InjuryMap {...props} /> : <HorseModel3D injuries={props.injuries} horseName={props.horseName} />}
    </div>
  );
};
