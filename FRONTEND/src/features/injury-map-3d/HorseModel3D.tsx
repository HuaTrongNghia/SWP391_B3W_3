import React, { useEffect, useRef, useState } from 'react';
import { Badge } from '../../components/ui/Ht';
import type { InjuryMapProps } from '../../components/vet/InjuryMap';
import { CLICK_TOLERANCE_PX, HORSE_MODEL_ANIMATION, HORSE_MODEL_SOURCE, HORSE_MODEL_URL, hotspotPosition, loadModelViewer, modelToMap, severityKey, severityTone } from './logic';

type SurfaceHit = { position: { x: number; y: number; z: number } } | null;
type ViewerElement = HTMLElement & { play?: () => void; pause?: () => void; currentTime?: number; positionAndNormalFromPoint?: (x: number, y: number) => SurfaceHit };

export const HorseModel3D: React.FC<InjuryMapProps> = ({ injuries, horseName, selectedId, onSelect, pending, onPick }) => {
  const viewer = useRef<ViewerElement | null>(null);
  const pressAt = useRef<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const editable = !!onPick && !running;
  const selected = injuries.find((i) => i.id === selectedId);

  useEffect(() => {
    let alive = true;
    loadModelViewer().then(() => alive && setReady(true)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, []);

  const toggleRun = () => {
    const el = viewer.current;
    if (!el) return;
    if (running) {
      el.pause?.();
      el.currentTime = 0;
    } else el.play?.();
    setRunning(!running);
  };

  const pick = (e: React.PointerEvent<HTMLElement>) => {
    const start = pressAt.current;
    pressAt.current = null;
    if (!editable || !start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_TOLERANCE_PX) return;
    if ((e.target as HTMLElement).closest('[data-injury-dot]')) return;
    const hit = viewer.current?.positionAndNormalFromPoint?.(e.clientX, e.clientY);
    if (!hit) return;
    const spot = modelToMap(hit.position);
    onPick?.(spot.x, spot.y);
  };

  return (
    <div className="ht-injury3d" data-testid="injury-3d">
      <div className={`ht-injury3d__stage${editable ? ' is-editable' : ''}`}>
        {failed && <div className="ht-empty" data-testid="injury-3d-error">Không tải được mô hình 3D. Hãy dùng chế độ 2D.</div>}
        {!failed && !ready && <div className="ht-empty">Đang tải mô hình 3D…</div>}
        {ready && (
          <model-viewer ref={viewer} data-testid="injury-3d-viewer" src={HORSE_MODEL_URL} alt={`Mô hình 3D ngựa ${horseName}`}
            camera-controls interaction-prompt="none" animation-name={HORSE_MODEL_ANIMATION} camera-orbit="90deg 80deg auto"
            shadow-intensity="1" exposure="1.1" loading="eager"
            onPointerDown={(e) => { pressAt.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={pick}>
            {!running && injuries.map((i) => (
              <button key={i.id ?? i.part} type="button" slot={`hotspot-${i.id ?? i.part}`} data-position={hotspotPosition(i.x, i.y)} data-injury-dot
                className="ht-injury3d__dot" data-sev={severityKey(i.severity)} aria-pressed={selectedId === i.id} data-testid={`injury-3d-mark-${i.id ?? i.part}`}
                title={`${i.part} · ${i.severity}`} aria-label={`${i.part}, mức ${i.severity}`}
                onClick={() => onSelect?.(selectedId === i.id ? null : i.id ?? null)} />
            ))}
            {!running && pending && (
              <span slot="hotspot-pending" data-position={hotspotPosition(pending.x, pending.y)} data-injury-dot className="ht-injury3d__dot ht-injury3d__dot--pending" data-testid="injury-3d-pending" aria-hidden="true" />
            )}
          </model-viewer>
        )}
        <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm ht-injury3d__play" data-testid="injury-3d-play" onClick={toggleRun} disabled={!ready} aria-pressed={running}>
          {running ? 'Dừng chuyển động' : 'Xem ngựa phi'}
        </button>
      </div>
      {selected && (
        <div className="ht-injury3d__detail" data-testid="injury-3d-detail">
          <b>{selected.part}</b> · <Badge tone={severityTone(selected.severity)} plain>{selected.severity}</Badge>
          {selected.note && <p>{selected.note}</p>}
          <small>Ghi {selected.date.slice(0, 5)} · BS {selected.vet}{selected.caseId ? ` · #${selected.caseId}` : ''}</small>
        </div>
      )}
      <p className="ht-injury3d__hint">
        {onPick
          ? running ? 'Dừng chuyển động để đặt vị trí chấn thương.' : 'Kéo để xoay, cuộn để phóng to. Bấm lên thân ngựa để đặt vị trí chấn thương; vị trí hiện cùng chỗ ở chế độ 2D.'
          : 'Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to. Bấm vào chấm màu để xem chấn thương.'}
      </p>
      {injuries.length > 0 && (
        <div className="ht-injury3d__list" data-testid="injury-3d-list">
          {injuries.map((i) => <Badge key={i.id ?? i.part} tone={severityTone(i.severity)}>{i.part} · {i.severity}</Badge>)}
        </div>
      )}
      <small className="ht-injury3d__credit" data-testid="injury-3d-credit">
        Mô hình 3D: <a href={HORSE_MODEL_SOURCE} target="_blank" rel="noreferrer">“Galloping Horse”</a> · Google Data Arts Team · CC BY
      </small>
    </div>
  );
};
