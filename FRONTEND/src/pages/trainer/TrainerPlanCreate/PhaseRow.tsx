import React from 'react';
import { TRACK_LABEL, TRACK_TYPES, type Intensity } from '../../../api/trainerApi';
import { INTENSITIES, MAX_DISTANCE_M, MAX_SPEED_KMH, PhaseDraft } from './templates';

export const PhaseRow: React.FC<{ phase: PhaseDraft; invalid: boolean; onChange: (patch: Partial<PhaseDraft>) => void }> = ({ phase: p, invalid, onChange }) => (
  <div className="ht-phase__grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
    <div className="ht-field"><label className="ht-label" htmlFor="plan-intensity">Cường độ</label><select id="plan-intensity" data-testid="plan-intensity-select" className="ht-select" value={p.intensity} onChange={(e) => onChange({ intensity: e.target.value as Intensity })}>{INTENSITIES.map((x) => <option key={x}>{x}</option>)}</select></div>
    <div className="ht-field"><label className="ht-label" htmlFor="plan-track">Loại đường tập<span className="ht-req">*</span></label><select id="plan-track" data-testid="plan-track-select" className="ht-select" value={p.trackType} aria-invalid={(invalid && !p.trackType) || undefined} onChange={(e) => onChange({ trackType: e.target.value as PhaseDraft['trackType'] })}><option value="">— Chọn đường —</option>{TRACK_TYPES.map((x) => <option key={x} value={x}>{TRACK_LABEL[x]}</option>)}</select></div>
    <div className="ht-field"><label className="ht-label" htmlFor="plan-speed">Tốc độ mục tiêu (km/h)<span className="ht-req">*</span></label><input id="plan-speed" data-testid="plan-speed-input" type="number" min={0.1} max={MAX_SPEED_KMH} step="any" className="ht-input" value={p.targetSpeedKmh || ''} aria-invalid={(invalid && !(p.targetSpeedKmh > 0 && p.targetSpeedKmh <= MAX_SPEED_KMH)) || undefined} onChange={(e) => onChange({ targetSpeedKmh: Number(e.target.value) })} /></div>
    <div className="ht-field"><label className="ht-label" htmlFor="plan-distance">Quãng đường (m)<span className="ht-req">*</span></label><input id="plan-distance" data-testid="plan-distance-input" type="number" min={1} max={MAX_DISTANCE_M} step="any" className="ht-input" value={p.distanceM || ''} aria-invalid={(invalid && !(p.distanceM > 0 && p.distanceM <= MAX_DISTANCE_M)) || undefined} onChange={(e) => onChange({ distanceM: Number(e.target.value) })} /></div>
    <div className="ht-field"><label className="ht-label" htmlFor="plan-hr">Ngưỡng bpm</label><input id="plan-hr" data-testid="plan-hr-input" type="number" min={120} max={200} className="ht-input" value={p.hrLimit || ''} onChange={(e) => onChange({ hrLimit: Number(e.target.value) })} /></div>
  </div>
);
