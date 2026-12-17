import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Panel } from '../../components/ui/Ht';
import { LapBoard } from './LapBoard';
import { revealTransform } from './chartScale';
import { LapChart } from './LapChart';
import { LapTip } from './LapTip';
import { buildCheckpoints, CHECKPOINT_COUNT, coveredOnLap, isRunning, LAP_SECONDS, lapComplete, lapLength, lapPoints, latestMetric, measuredByTimeOnly, metresText, type LapPoint } from './lapData';
import type { FlagPoint, FlagState, TrackScene } from './scene';
import './raceTrackLap.css';

const isReached = (p: LapPoint, shownM: number) => !!p.start || (!!p.reading && shownM + 0.5 >= p.toM);
const flagState = (p: LapPoint, shownM: number): FlagState => (!isReached(p, shownM) ? 'pending' : p.issue ? 'warning' : 'passed');
const LIVE_STEP_MS = 1700;
const TIP_HEIGHT = 170;
const WORLD_SHARE = 0.315;
const GALLOPING_HORSE_URL = '/models/galloping-horse.glb';

export interface LapControl { label: string; onStart?: () => void }
type Focus = { no: number; from: 'flag' | 'chart' };

export const RaceTrackLap: React.FC<{ session: TrainingSession; timeChart?: React.ReactNode; control?: LapControl; replayRequest?: number; title?: string }> = ({ session, timeChart, control, replayRequest = 0, title = 'Sân đua mô phỏng · 1 vòng huấn luyện' }) => {
  const checkpoints = useMemo(() => buildCheckpoints(session), [session]);
  const points = useMemo(() => lapPoints(checkpoints), [checkpoints]);
  const total = lapLength(session);
  const covered = coveredOnLap(session, checkpoints);
  const live = isRunning(session);
  const complete = lapComplete(checkpoints);

  const host = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TrackScene | null>(null);
  const flagEls = useRef<(HTMLButtonElement | null)[]>([]);
  const flagSpots = useRef<FlagPoint[]>([]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [replayM, setReplayM] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [tipAt, setTipAt] = useState<{ x: number; y: number; side: 'left' | 'right' } | null>(null);
  const [trackM, setTrackM] = useState(covered);
  const trackRef = useRef(covered);

  const stepping = trackM < covered;
  const shownM = replayM ?? trackM;
  const replaying = replayM !== null;

  useEffect(() => {
    const from = trackRef.current;
    if (covered <= from) { trackRef.current = covered; setTrackM(covered); return undefined; }
    const started = performance.now();
    let frame = 0;
    const tick = () => {
      const k = Math.min(1, (performance.now() - started) / LIVE_STEP_MS);
      const next = from + (covered - from) * k;
      trackRef.current = next;
      setTrackM(next);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [covered]);

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    let alive = true;
    let created: TrackScene | null = null;
    import('./scene').then(({ createTrackScene }) => {
      if (!alive) return;
      try {
        created = createTrackScene(el, GALLOPING_HORSE_URL, CHECKPOINT_COUNT, (spots) => {
          flagSpots.current = spots;
          spots.forEach((p, i) => {
            const b = flagEls.current[i];
            if (!b) return;
            b.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
            b.style.visibility = p.visible ? 'visible' : 'hidden';
            b.style.zIndex = String(Math.max(1, Math.round((1 - p.depth) * 5000)));
          });
        }, () => alive && setFailed(true));
        sceneRef.current = created;
        setReady(true);
      } catch {
        setFailed(true);
      }
    }).catch(() => alive && setFailed(true));
    return () => { alive = false; created?.dispose(); sceneRef.current = null; };
  }, []);

  useEffect(() => {
    const sc = sceneRef.current;
    if (!sc || !ready) return;
    sc.setProgress(total ? shownM / total : 0);
    sc.setGalloping((replaying && !held) || stepping);
    sc.setFlags(points.slice(1).map((p) => flagState(p, shownM)));
  });

  const replayFrom = useRef(0);
  const metresPerMs = total / (LAP_SECONDS * 1000);
  useEffect(() => {
    if (!replaying || held) return undefined;
    const target = complete ? total : covered;
    let frame = 0;
    const tick = () => {
      const next = Math.min(target, (performance.now() - replayFrom.current) * metresPerMs);
      if (next >= target) { setReplayM(null); return; }
      setReplayM(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [replaying, held, complete, covered, total, metresPerMs]);

  const startReplay = () => { replayFrom.current = performance.now(); setHeld(false); setReplayM(0); };
  const handledRequest = useRef(replayRequest);
  useEffect(() => {
    if (handledRequest.current === replayRequest) return;
    handledRequest.current = replayRequest;
    replayFrom.current = performance.now();
    setHeld(false);
    setReplayM(0);
    stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [replayRequest]);
  const togglePlay = () => {
    if (replayM === null) { startReplay(); return; }
    if (held) replayFrom.current = performance.now() - replayM / metresPerMs;
    setHeld(!held);
  };
  const focusFlag = (no: number) => {
    const spot = flagSpots.current[no - 1];
    const stage = host.current;
    setFocus({ no, from: 'flag' });
    setTipAt(spot && stage ? { x: spot.x, y: Math.max(8, Math.min(spot.y - 60, stage.clientWidth * WORLD_SHARE - TIP_HEIGHT)), side: spot.x > stage.clientWidth / 2 ? 'left' : 'right' } : null);
  };
  const focusChart = useCallback((no: number | null) => setFocus((now) => {
    if (no === null) return null;
    return now?.no === no && now.from === 'chart' ? now : { no, from: 'chart' };
  }), []);

  const revealRef = useRef<SVGRectElement | null>(null);
  useLayoutEffect(() => {
    revealRef.current?.setAttribute('transform', revealTransform(replaying || stepping ? shownM / total : 1));
  });

  const reached = points.filter((p) => isReached(p, shownM));
  const passed = reached.length - 1;
  const current = reached[reached.length - 1];
  const latest = replaying ? null : latestMetric(session);
  const metric = latest ?? { hr: current.hr, speed: current.speed, issue: !!current.issue };
  const finished = complete && !replaying && !stepping;
  const canReplay = !control && !failed && !live && (covered > 0 || complete);
  const galloping = replaying && !held;
  const byTime = !!timeChart && measuredByTimeOnly(session);

  return (
    <Panel title={title} sub={`Ngựa chạy ảo 1 vòng ${metresText(total)}, đo nhịp tim và tốc độ tại ${CHECKPOINT_COUNT} điểm cờ.`}
      right={(
        <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" data-testid="lap-start" disabled={control ? !control.onStart : replaying || !canReplay}
          onClick={control?.onStart ?? startReplay}>
          {control ? control.label : replaying ? (held ? 'Đang tạm dừng' : 'Đang chạy…') : live ? 'Theo dõi trực tiếp' : finished ? 'Chạy lại vòng' : 'Bắt đầu vòng chạy'}
        </button>
      )}>
      <div className="ht-panel__body ht-lap">
        <div ref={stageRef} className="ht-lap__scene" data-testid="lap-stage">
          <div className="ht-lap__view">
          <div ref={host} className="ht-lap__canvas" data-testid="lap-canvas" />
          {failed && <div className="ht-empty" data-testid="lap-error">Trình duyệt không hiển thị được sân 3D. Xem số đo ở biểu đồ bên dưới.</div>}
          {!failed && points.slice(1).map((p, i) => (
            <button key={p.no} type="button" ref={(b) => { flagEls.current[i] = b; }} className="ht-lap__flag" data-state={flagState(p, shownM)} data-focus={focus?.no === p.no || undefined}
              data-testid={`lap-flag-${p.no}`} aria-label={`${p.label}, ${metresText(p.toM)}`}
              onMouseEnter={() => focusFlag(p.no)} onMouseLeave={() => setFocus(null)} onFocus={() => focusFlag(p.no)} onBlur={() => setFocus(null)}>
              <svg viewBox="-2 -2 46 56" aria-hidden="true"><path d="M21 51 13 40.4A20 20 0 1 1 29 40.4Z" /><text x="21" y="28.5">{p.no}</text></svg>
            </button>
          ))}
          <div className="ht-lap__zoom" role="group" aria-label="Điều khiển sân đua">
            <button type="button" data-testid="lap-zoom-in" aria-label="Phóng to" disabled={!ready} onClick={() => sceneRef.current?.zoom(0.85)}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M10 2v16M2 10h16" /></svg></button>
            <button type="button" data-testid="lap-zoom-out" aria-label="Thu nhỏ" disabled={!ready} onClick={() => sceneRef.current?.zoom(1.18)}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 10h16" /></svg></button>
            {canReplay && (
              <button type="button" data-testid="lap-pause" aria-label={galloping ? 'Tạm dừng xem lại' : 'Chạy tiếp'} onClick={togglePlay}>
                <svg viewBox="0 0 20 20" fill="currentColor"><path d={galloping ? 'M5 3h3.5v14H5zM11.5 3H15v14h-3.5z' : 'M5.5 2.8v14.4L17 10z'} /></svg>
              </button>
            )}
          </div>
          </div>
        {byTime ? <div className="ht-lap__board ht-lap__board--single">{timeChart}</div> : (
          <LapBoard session={session} metric={metric} passed={passed} shownM={shownM} total={total}>
            <LapChart thresholds={session.thresholds} points={points} passed={current.no} revealRef={revealRef}
              focusNo={focus?.no ?? null} showTip={focus?.from === 'chart'} onFocus={focusChart} />
          </LapBoard>
        )}
          {focus?.from === 'flag' && tipAt && (
            <div className="ht-lap__tipwrap" data-side={tipAt.side} style={{ transform: `translate(${tipAt.x}px, ${tipAt.y}px)` }}>
              <LapTip point={points[focus.no]} reached={isReached(points[focus.no], shownM)} testId="lap-flag-tooltip" />
            </div>
          )}
        </div>
        <div className="ht-lap__legend">
          <span><i data-state="pending" />Chưa qua</span><span><i data-state="passed" />Đã qua, trong ngưỡng</span><span><i data-state="warning" />Đã qua, vượt ngưỡng</span>
          <span className="sub">Rê chuột vào số trên cờ để xem chỉ số · kéo để xoay sân</span>
        </div>
      </div>
    </Panel>
  );
};
