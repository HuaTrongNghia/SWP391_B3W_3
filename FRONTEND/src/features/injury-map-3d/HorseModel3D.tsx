import React, { useEffect, useRef, useState } from 'react';
import { Badge } from '../../components/ui/Ht';
import type { InjuryMapProps } from '../../components/vet/InjuryMap';
import { CLICK_TOLERANCE_PX, HORSE_MODEL_AUTHOR, HORSE_MODEL_LICENSE, HORSE_MODEL_SOURCE, HORSE_MODEL_TITLE, HORSE_MODEL_URL, mapToModel, severityKey, severityTone } from './logic';
import type { InjuryScene, Marker, ScreenSpot } from './scene';

const PENDING_KEY = 'pending';
const markerKey = (id: string | undefined, part: string) => `m-${id ?? part}`;

export const HorseModel3D: React.FC<InjuryMapProps> = ({ injuries, horseName, selectedId, onSelect, pending, onPick }) => {
  const stage = useRef<HTMLDivElement | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<InjuryScene | null>(null);
  const pressAt = useRef<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [animated, setAnimated] = useState(false);
  const editable = !!onPick && !running;
  const selected = injuries.find((i) => i.id === selectedId);

  useEffect(() => {
    let alive = true;
    const placeMarkers = (spots: Record<string, ScreenSpot>) => {
      const root = stage.current;
      if (!root) return;
      root.querySelectorAll<HTMLElement>('[data-marker]').forEach((el) => {
        const spot = spots[el.dataset.marker ?? ''];
        el.style.visibility = spot ? 'visible' : 'hidden';
        if (!spot) return;
        el.style.left = `${spot.x}px`;
        el.style.top = `${spot.y}px`;
        el.dataset.front = String(spot.front);
      });
      const viewer = host.current;
      if (viewer && sceneRef.current) viewer.dataset.time = sceneRef.current.animationTime().toFixed(3);
    };
    import('./scene').then(({ createInjuryScene }) => {
      if (!alive || !host.current) return;
      sceneRef.current = createInjuryScene({
        host: host.current,
        modelUrl: HORSE_MODEL_URL,
        onReady: (info) => { if (!alive) return; setAnimated(info.animated); setReady(true); },
        onError: () => alive && setFailed(true),
        onFrame: placeMarkers,
      });
    }).catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const markers: Marker[] = injuries.map((i) => ({ key: markerKey(i.id, i.part), ...mapToModel(i.x, i.y) }));
    if (pending) markers.push({ key: PENDING_KEY, ...mapToModel(pending.x, pending.y) });
    sceneRef.current?.setMarkers(markers);
  }, [injuries, pending, ready]);

  const toggleRun = () => {
    sceneRef.current?.setRunning(!running);
    setRunning(!running);
  };

  const pick = (e: React.PointerEvent<HTMLElement>) => {
    const start = pressAt.current;
    pressAt.current = null;
    if (!editable || !start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_TOLERANCE_PX) return;
    const spot = sceneRef.current?.pick(e.clientX, e.clientY);
    if (spot) onPick?.(spot.x, spot.y);
  };

  return (
    <div className="ht-injury3d" data-testid="injury-3d">
      <div ref={stage} className={`ht-injury3d__stage${editable ? ' is-editable' : ''}`}>
        <div ref={host} className="ht-injury3d__canvas" data-testid="injury-3d-viewer" data-loaded={ready} role="img"
          aria-label={`Mô hình 3D trong suốt của ngựa ${horseName}`}
          onPointerDown={(e) => { pressAt.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={pick} />
        {failed && <div className="ht-empty ht-injury3d__status" data-testid="injury-3d-error">Không tải được mô hình 3D. Hãy dùng chế độ 2D.</div>}
        {!failed && !ready && <div className="ht-empty ht-injury3d__status">Đang tải mô hình 3D…</div>}
        {ready && !running && injuries.map((i) => (
          <button key={i.id ?? i.part} type="button" data-marker={markerKey(i.id, i.part)}
            className="ht-injury3d__dot" data-sev={severityKey(i.severity)} aria-pressed={selectedId === i.id} data-testid={`injury-3d-mark-${i.id ?? i.part}`}
            title={`${i.part} · ${i.severity}`} aria-label={`${i.part}, mức ${i.severity}`}
            onClick={() => onSelect?.(selectedId === i.id ? null : i.id ?? null)} />
        ))}
        {ready && !running && pending && (
          <span data-marker={PENDING_KEY} className="ht-injury3d__dot ht-injury3d__dot--pending" data-testid="injury-3d-pending" aria-hidden="true" />
        )}
        {animated && (
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm ht-injury3d__play" data-testid="injury-3d-play" onClick={toggleRun} aria-pressed={running}>
            {running ? 'Dừng chuyển động' : 'Xem ngựa phi'}
          </button>
        )}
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
        Mô hình 3D: <a href={HORSE_MODEL_SOURCE} target="_blank" rel="noreferrer">“{HORSE_MODEL_TITLE}”</a> · {HORSE_MODEL_AUTHOR} · {HORSE_MODEL_LICENSE}
      </small>
    </div>
  );
};
