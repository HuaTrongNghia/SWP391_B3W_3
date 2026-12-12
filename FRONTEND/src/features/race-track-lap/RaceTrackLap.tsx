import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Badge, Panel } from '../../components/ui/Ht';
import { HORSE_MODEL_URL } from '../injury-map-3d/logic';
import { buildCheckpoints, CHECKPOINT_COUNT, coveredOnLap, isRunning, LAP_SECONDS, lapComplete, lapLength, metresText, summarizeLap, type Checkpoint } from './lapData';
import type { FlagState, TrackScene } from './scene';
import './raceTrackLap.css';

type Point = { x: number; y: number; visible: boolean };

const reachedFlag = (c: Checkpoint, shownM: number) => !!c.reading && shownM + 0.5 >= c.toM;
const flagState = (c: Checkpoint, shownM: number): FlagState => (!reachedFlag(c, shownM) ? 'pending' : c.issue ? 'warning' : 'passed');
const LIVE_STEP_MS = 1700;

const FlagTip: React.FC<{ c: Checkpoint; reached: boolean }> = ({ c, reached }) => (
  <div className="ht-lap__tip" role="tooltip" data-testid="lap-flag-tooltip">
    <b>{c.label} · {metresText(c.toM)}</b>
    {reached && c.reading ? (
      <>
        <span>Nhịp tim: <strong>{c.reading.hr} bpm</strong></span>
        <span>Tốc độ: <strong>{c.reading.speed} km/h</strong></span>
        <span>Đoạn đường: {metresText(c.fromM)} – {metresText(c.toM)}</span>
        <span>Thời điểm: {c.reading.t}</span>
        <Badge tone={c.issue ? 'danger' : 'success'} plain>{c.issue || 'Trong ngưỡng'}</Badge>
      </>
    ) : <span>Ngựa chưa chạy qua điểm này.</span>}
  </div>
);

export const RaceTrackLap: React.FC<{ session: TrainingSession }> = ({ session }) => {
  const checkpoints = useMemo(() => buildCheckpoints(session), [session]);
  const total = lapLength(session);
  const covered = coveredOnLap(session, checkpoints);
  const live = isRunning(session);
  const complete = lapComplete(checkpoints);

  const host = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TrackScene | null>(null);
  const flagEls = useRef<(HTMLButtonElement | null)[]>([]);
  const points = useRef<Point[]>([]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [replayM, setReplayM] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [tipAt, setTipAt] = useState<Point | null>(null);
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
        created = createTrackScene(el, HORSE_MODEL_URL, CHECKPOINT_COUNT, (pts) => {
          points.current = pts;
          pts.forEach((p, i) => {
            const b = flagEls.current[i];
            if (!b) return;
            b.style.transform = `translate(${p.x}px, ${p.y}px)`;
            b.style.visibility = p.visible ? 'visible' : 'hidden';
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
    sc.setGalloping(replaying || stepping);
    sc.setFlags(checkpoints.map((c) => flagState(c, shownM)));
  });

  const replayFrom = useRef(0);
  useEffect(() => {
    if (!replaying) return undefined;
    const target = complete ? total : covered;
    const metresPerMs = total / (LAP_SECONDS * 1000);
    let frame = 0;
    const tick = () => {
      const next = Math.min(target, (performance.now() - replayFrom.current) * metresPerMs);
      if (next >= target) { setReplayM(null); return; }
      setReplayM(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [replaying, complete, covered, total]);

  const show = (i: number) => { setHover(i); setTipAt(points.current[i] ?? null); };
  const passed = checkpoints.filter((c) => reachedFlag(c, shownM)).length;
  const summary = summarizeLap(checkpoints);
  const finished = complete && !replaying && !stepping;

  return (
    <Panel title="Sân đua mô phỏng · 1 vòng huấn luyện" sub={`Ngựa chạy ảo 1 vòng ${metresText(total)}, đo nhịp tim và tốc độ tại ${CHECKPOINT_COUNT} điểm cờ.`}
      right={(
        <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" data-testid="lap-start" disabled={failed || replaying || live || (!covered && !complete)}
          onClick={() => { replayFrom.current = performance.now(); setReplayM(0); }}>
          {replaying ? 'Đang chạy…' : live ? 'Đang chạy trực tiếp' : finished ? 'Chạy lại vòng' : 'Bắt đầu vòng chạy'}
        </button>
      )}>
      <div className="ht-panel__body ht-lap">
        <div className="ht-lap__stage" data-testid="lap-stage">
          <div ref={host} className="ht-lap__canvas" />
          {failed && <div className="ht-empty" data-testid="lap-error">Trình duyệt không hiển thị được sân 3D. Xem số đo ở bảng bên dưới.</div>}
          {checkpoints.map((c, i) => {
            const state = flagState(c, shownM);
            return (
              <button key={c.no} type="button" ref={(b) => { flagEls.current[i] = b; }} className="ht-lap__flag" data-state={state}
                data-testid={`lap-flag-${c.no}`} aria-label={`${c.label}, ${metresText(c.toM)}`}
                onMouseEnter={() => show(i)} onMouseLeave={() => setHover(null)} onFocus={() => show(i)} onBlur={() => setHover(null)}>
                {c.no}
              </button>
            );
          })}
          {hover !== null && tipAt && (
            <div className="ht-lap__tipwrap" style={{ transform: `translate(${tipAt.x}px, ${tipAt.y}px)` }}><FlagTip c={checkpoints[hover]} reached={reachedFlag(checkpoints[hover], shownM)} /></div>
          )}
          <div className="ht-lap__zoom" role="group" aria-label="Phóng to, thu nhỏ sân">
            <button type="button" data-testid="lap-zoom-in" aria-label="Phóng to" disabled={!ready} onClick={() => sceneRef.current?.zoom(0.8)}>+</button>
            <button type="button" data-testid="lap-zoom-out" aria-label="Thu nhỏ" disabled={!ready} onClick={() => sceneRef.current?.zoom(1.25)}>−</button>
          </div>
          <div className="ht-lap__hud" data-testid="lap-progress">
            <b>{passed} / {CHECKPOINT_COUNT} điểm</b> · {metresText(Math.min(shownM, total))} / {metresText(total)}
          </div>
        </div>
        <div className="ht-lap__legend">
          <span><i data-state="pending" />Chưa qua</span><span><i data-state="passed" />Đã qua, trong ngưỡng</span><span><i data-state="warning" />Đã qua, vượt ngưỡng</span>
          <span className="sub">Mũi tên trắng trên đường chạy chỉ hướng ngựa chạy · rê chuột vào số trên cờ để xem chỉ số · kéo để xoay sân, bấm + / − để phóng to, thu nhỏ</span>
        </div>
        {finished && (
          <div className="ht-lap__summary" data-testid="lap-summary">
            <h3>Kết thúc 1 vòng huấn luyện</h3>
            <div className="ht-lap__totals">
              <span>Quãng đường<b>{metresText(summary.distanceM)}</b></span>
              <span>Nhịp tim TB / cao nhất<b>{summary.avgHr} / {summary.maxHr} bpm</b></span>
              <span>Tốc độ TB / cao nhất<b>{summary.avgSpeed} / {summary.maxSpeed} km/h</b></span>
              <span>Điểm vượt ngưỡng<b>{summary.issues} / {CHECKPOINT_COUNT}</b></span>
            </div>
            <table className="ht-table">
              <thead><tr><th>Điểm</th><th>Mốc</th><th>Nhịp tim</th><th>Tốc độ</th><th>Thời điểm</th><th>Đánh giá</th></tr></thead>
              <tbody>
                {checkpoints.map((c) => (
                  <tr key={c.no} data-testid={`lap-summary-${c.no}`}>
                    <td className="strong">{c.label}</td><td className="mono">{metresText(c.toM)}</td>
                    <td className="mono">{c.reading?.hr} bpm</td><td className="mono">{c.reading?.speed} km/h</td><td className="mono">{c.reading?.t}</td>
                    <td><Badge tone={c.issue ? 'danger' : 'success'} plain>{c.issue || 'Trong ngưỡng'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Panel>
  );
};
