import React, { useEffect, useRef, useState } from 'react';
import type { Injury } from '../../api/trainerApi';
import { Badge } from '../../components/ui/Ht';
import { HORSE_MODEL_ANIMATION, HORSE_MODEL_SOURCE, HORSE_MODEL_URL, loadModelViewer, severityTone } from './logic';

type ViewerElement = HTMLElement & { play?: () => void; pause?: () => void };

export const HorseModel3D: React.FC<{ injuries: Injury[]; horseName: string }> = ({ injuries, horseName }) => {
  const viewer = useRef<ViewerElement | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let alive = true;
    loadModelViewer().then(() => alive && setReady(true)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, []);

  const toggleRun = () => {
    const el = viewer.current;
    if (!el) return;
    if (running) el.pause?.(); else el.play?.();
    setRunning(!running);
  };

  return (
    <div className="ht-injury3d" data-testid="injury-3d">
      <div className="ht-injury3d__stage">
        {failed && <div className="ht-empty" data-testid="injury-3d-error">Không tải được mô hình 3D. Hãy dùng chế độ 2D.</div>}
        {!failed && !ready && <div className="ht-empty">Đang tải mô hình 3D…</div>}
        {ready && (
          <model-viewer ref={viewer} data-testid="injury-3d-viewer" src={HORSE_MODEL_URL} alt={`Mô hình 3D ngựa ${horseName}`}
            camera-controls interaction-prompt="none" animation-name={HORSE_MODEL_ANIMATION} camera-orbit="-90deg 80deg auto"
            shadow-intensity="1" exposure="1.1" loading="eager" />
        )}
        <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm ht-injury3d__play" data-testid="injury-3d-play" onClick={toggleRun} disabled={!ready} aria-pressed={running}>
          {running ? 'Dừng chuyển động' : 'Xem ngựa phi'}
        </button>
      </div>
      <p className="ht-injury3d__hint">Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to. Chế độ 3D chỉ để xem; chuyển sang 2D để đặt vị trí chấn thương.</p>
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
