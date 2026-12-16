import React, { useId, useState } from 'react';
import { ALERT_REASON_LABEL, HR_TOLERANCE, minHrOf, readingIssue } from '../../api/trainerApi/labels';
import type { Reading, TrainingSession } from '../../api/trainerApi/types';
import { Badge, Panel } from '../../components/ui/Ht';
import { cursorIndex, valueAt, type LapPosition } from './chartCursor';

const W = 900, H = 300, L = 52, R = 56, T = 22, B = 30, Y_MIN = 30, WINDOW = 40;
const SPEED_COLOR = 'var(--purple)';

const smoothPath = (pts: { x: number; y: number }[]) => {
  if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const n = pts.length;
  const d = pts.slice(1).map((p, i) => (p.y - pts[i].y) / (p.x - pts[i].x));
  const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  let path = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const h = (pts[i + 1].x - pts[i].x) / 3;
    path += ` C${pts[i].x + h},${pts[i].y + m[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - m[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return path;
};

const niceStep = (span: number) => {
  const raw = span / 4;
  return [10, 15, 20, 25, 30, 40, 50, 60, 80, 100].find((s) => s >= raw) ?? 100;
};

const timeKey = (r: Reading) => (r.at != null ? Math.floor(r.at / 1000) : null);
const chronological = (a: Reading, b: Reading) => {
  const ta = timeKey(a), tb = timeKey(b);
  if (ta === null || tb === null) return 0;
  return ta - tb || (a.readingId ?? 0) - (b.readingId ?? 0);
};
const speedStep = (top: number) => [5, 10, 15, 20, 25].find((v) => v * 4 >= top) ?? 25;

const segmentText = (r: Reading) => (r.segmentNo ? `Đoạn ${r.segmentLabel || r.segmentNo} (${(r.segmentStartM ?? 0).toLocaleString('vi-VN')} – ${(r.segmentEndM ?? 0).toLocaleString('vi-VN')} m)` : '—');

const Swatch: React.FC<{ bg: string; line: string; round?: boolean; children: React.ReactNode }> = ({ bg, line, round, children }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    <i style={{ width: 10, height: 10, borderRadius: round ? '50%' : 3, background: bg, border: `1px solid ${line}` }} />{children}
  </span>
);

export const LiveHrChart: React.FC<{ session: TrainingSession; bare?: boolean; position?: LapPosition | null }> = ({ session: s, bare, position }) => {
  const gradient = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const max = s.thresholds.hr;
  const minHr = minHrOf(s.thresholds);
  const lower = Math.max(20, minHr - HR_TOLERANCE);
  const rs = (s.simulated ? s.readings : [...s.readings, ...(s.recovery ?? []).map((r) => ({ ...r, recovery: true }))].sort(chronological)).slice(position?.replaying ? 0 : -WINDOW);
  const isOver = (r: Reading) => !r.recovery && (!!r.exceeded || !!readingIssue(r, s.thresholds));
  const peak = rs.reduce((acc, r) => Math.max(acc, r.hr), max + 25);
  const yMax = Math.min(300, Math.max(max + 35, peak + 15));
  const step = niceStep(yMax - Y_MIN);
  const ticks: number[] = [];
  for (let v = Y_MIN; v <= yMax; v += step) ticks.push(v);
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(rs.length - 1, 1);
  const y = (v: number) => T + ((yMax - Math.min(Math.max(v, Y_MIN), yMax)) * (H - T - B)) / (yMax - Y_MIN);
  const pts = rs.map((r, i) => ({ x: x(i), y: y(r.hr) }));
  const line = smoothPath(pts);
  const sStep = speedStep(Math.max(s.thresholds.speed, ...rs.map((r) => r.speed), 10));
  const sMax = sStep * 4;
  const sTicks = [0, 1, 2, 3, 4].map((k) => k * sStep);
  const ys = (v: number) => T + ((sMax - Math.min(Math.max(v, 0), sMax)) * (H - T - B)) / sMax;
  const speedLine = smoothPath(rs.map((r, i) => ({ x: x(i), y: ys(r.speed) })));
  const labelEvery = Math.max(1, Math.ceil(rs.length / 10));
  const cursor = position && rs.length ? cursorIndex(rs, position) : null;
  const lastShown = cursor === null ? rs.length - 1 : Math.floor(cursor + 0.001);
  const active = hover !== null && hover <= lastShown ? rs[hover] : null;
  const cursorHr = cursor === null ? 0 : Math.round(valueAt(rs.map((r) => r.hr), cursor));
  const cursorSpeed = cursor === null ? 0 : Math.round(valueAt(rs.map((r) => r.speed), cursor));
  const cursorFlip = cursor !== null && x(cursor) > W - R - 150;

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    if (!rs.length || px < L - 10 || px > W - R + 10) { setHover(null); return; }
    setHover(Math.min(lastShown, Math.max(0, Math.round(((px - L) / (W - L - R)) * Math.max(rs.length - 1, 1)))));
  };
  const tipLeft = active && hover !== null ? (x(hover) / W) * 100 : 0;
  const tipTop = active ? Math.min(62, Math.max(30, (y(active.hr) / H) * 100)) : 0;

  const title = 'Biểu đồ nhịp tim và tốc độ thời gian thực';
  const sub = `Dải an toàn: ${lower} – ${max} bpm (Ngưỡng dưới ${minHr} bpm, dung sai ${HR_TOLERANCE} bpm)`;
  const legend = (
        <span className="ht-chart-legend" style={{ flexWrap: 'wrap' }}>
          <span data-testid="live-hr-legend-hr" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><i style={{ width: 16, height: 3, background: 'var(--info)', borderRadius: 2 }} />Nhịp tim (bpm, trục trái)</span>
          <span data-testid="live-hr-legend-speed" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><i style={{ width: 16, height: 0, borderTop: `3px dashed ${SPEED_COLOR}` }} />Tốc độ (km/h, trục phải)</span>
          <Swatch bg="var(--success-soft)" line="var(--success)">Dải an toàn</Swatch>
          <Swatch bg="var(--danger-soft)" line="var(--danger)">Vùng cảnh báo</Swatch>
          <Swatch bg="var(--success)" line="var(--success)" round>Hồi phục</Swatch>
          <Swatch bg="var(--danger)" line="var(--danger)" round>Vượt ngưỡng</Swatch>
        </span>
  );
  const content = (
      <div className={bare ? undefined : 'ht-panel__body'}>
        {!rs.length ? (
          <div className="ht-empty" data-testid="live-hr-empty" style={{ border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)', padding: 40 }}>
            Chưa có dữ liệu nhịp tim. Mã phu bấm “Bắt đầu phiên tập” để bắt đầu theo dõi.
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} data-testid="live-hr-chart"
              role="img" aria-label={`Nhịp tim và tốc độ ${rs.length} số đo gần nhất, mới nhất ${rs[rs.length - 1].hr} bpm và ${rs[rs.length - 1].speed} km/h, dải an toàn ${lower}–${max} bpm`}
              onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--info)" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="var(--info)" stopOpacity={0.02} />
                </linearGradient>
                <clipPath id={`${gradient}-run`}><rect x={0} y={0} width={cursor === null ? W : x(cursor)} height={H} /></clipPath>
              </defs>
              <rect x={L} y={y(yMax)} width={W - L - R} height={y(max) - y(yMax)} fill="var(--danger-soft)" opacity={0.75} />
              <rect x={L} y={y(max)} width={W - L - R} height={y(lower) - y(max)} fill="var(--success-soft)" opacity={0.6} />
              <rect x={L} y={y(lower)} width={W - L - R} height={y(Y_MIN) - y(lower)} fill="var(--danger-soft)" opacity={0.35} />
              {ticks.map((v) => (
                <g key={v}>
                  <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 3" />
                  <text x={L - 8} y={y(v) + 4} textAnchor="end" style={{ fill: 'var(--muted)', font: '400 11px var(--font-mono)' }}>{v}</text>
                </g>
              ))}
              {rs.map((r, i) => ((i % labelEvery === 0 && rs.length - 1 - i >= labelEvery * 0.6) || i === rs.length - 1) && (
                <g key={`x${i}`}>
                  <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--border)" strokeDasharray="3 3" />
                  <text x={x(i)} y={H - 10} textAnchor={i === 0 ? 'start' : i === rs.length - 1 ? 'end' : 'middle'} style={{ fill: 'var(--muted)', font: '400 11px var(--font-mono)' }}>{r.t}</text>
                </g>
              ))}
              <line x1={L} x2={L} y1={T} y2={H - B} stroke="var(--border-strong, var(--border))" />
              <line x1={W - R} x2={W - R} y1={T} y2={H - B} stroke={SPEED_COLOR} strokeOpacity={0.6} />
              <text x={L - 8} y={T - 8} textAnchor="end" style={{ fill: 'var(--info)', font: '600 11px var(--font-sans)' }}>bpm</text>
              <text x={W - R + 8} y={T - 8} textAnchor="start" style={{ fill: SPEED_COLOR, font: '600 11px var(--font-sans)' }}>km/h</text>
              {sTicks.map((v) => <text key={`s${v}`} x={W - R + 8} y={ys(v) + 4} textAnchor="start" style={{ fill: SPEED_COLOR, font: '400 11px var(--font-mono)' }}>{v}</text>)}
              <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="var(--border-strong, var(--border))" />
              <line x1={L} x2={W - R} y1={y(max)} y2={y(max)} stroke="var(--danger)" strokeWidth={1.5} strokeDasharray="4 4" />
              <text x={L + 6} y={y(max) - 6} textAnchor="start" style={{ fill: 'var(--danger-ink)', font: '500 11px var(--font-sans)' }}>Ngưỡng trên ({max})</text>
              <line x1={L} x2={W - R} y1={y(lower)} y2={y(lower)} stroke="var(--warning)" strokeWidth={1.5} strokeDasharray="4 4" />
              <text x={W - R - 4} y={y(lower) - 6} textAnchor="end" style={{ fill: 'var(--warning-ink)', font: '500 11px var(--font-sans)' }}>Ngưỡng dưới − {HR_TOLERANCE} ({lower})</text>
              <g clipPath={`url(#${gradient}-run)`}>
                <path d={`${line} L${x(rs.length - 1)},${y(Y_MIN)} L${x(0)},${y(Y_MIN)} Z`} fill={`url(#${gradient})`} />
                <path d={line} fill="none" stroke="var(--info)" strokeWidth={2.2} strokeLinejoin="round" />
                <path d={speedLine} fill="none" stroke={SPEED_COLOR} strokeWidth={2} strokeDasharray="6 4" strokeLinejoin="round" data-testid="live-speed-line" />
              </g>
              {active && hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--muted)" strokeOpacity={0.5} />}
              {rs.slice(0, lastShown + 1).map((r, i) => {
                const big = hover === i;
                if (r.recovery) return <circle key={`d${i}`} cx={x(i)} cy={y(r.hr)} r={big ? 6 : 4} fill="var(--success)" stroke="#fff" strokeWidth={1.5} />;
                if (isOver(r)) return <circle key={`d${i}`} cx={x(i)} cy={y(r.hr)} r={big ? 7 : 5} fill="var(--danger)" stroke="#fff" strokeWidth={2} />;
                return <circle key={`d${i}`} cx={x(i)} cy={y(r.hr)} r={big ? 5.5 : 3} fill="var(--info)" stroke="#fff" strokeWidth={1} />;
              })}
              {cursor !== null && (
                <g data-testid="live-hr-cursor" data-index={cursor.toFixed(2)} pointerEvents="none">
                  <line x1={x(cursor)} x2={x(cursor)} y1={T} y2={H - B} stroke="var(--primary)" strokeWidth={1.5} />
                  <circle cx={x(cursor)} cy={y(cursorHr)} r={6} fill={cursorHr > max ? 'var(--danger)' : 'var(--info)'} stroke="#fff" strokeWidth={2} />
                  <circle cx={x(cursor)} cy={ys(cursorSpeed)} r={4.5} fill={SPEED_COLOR} stroke="#fff" strokeWidth={1.5} />
                  <rect x={cursorFlip ? x(cursor) - 136 : x(cursor) + 8} y={H - B - 30} width={128} height={22} rx={11} fill="var(--foreground)" />
                  <text x={cursorFlip ? x(cursor) - 72 : x(cursor) + 72} y={H - B - 15} textAnchor="middle" style={{ fill: '#ffffff', font: '600 11px var(--font-sans)' }}>{cursorHr} bpm · {cursorSpeed} km/h</text>
                </g>
              )}
            </svg>
            {active && (
              <div data-testid="live-hr-tooltip" style={{
                position: 'absolute', top: `${tipTop}%`, left: `${tipLeft}%`, transform: `translate(${tipLeft > 70 ? 'calc(-100% - 14px)' : '14px'}, -50%)`,
                background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-card)', padding: '10px 12px',
                fontSize: 13, minWidth: 190, pointerEvents: 'none', display: 'grid', gap: 4, zIndex: 2,
              }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                  <b className="ht-mono">{active.t}</b>
                  {isOver(active) ? <Badge tone="danger" plain>Vượt ngưỡng</Badge> : active.recovery ? <Badge tone="success" plain>Hồi phục</Badge> : <Badge tone="info" plain>{active.simulated ? 'Mô phỏng' : 'Số đo'}</Badge>}
                </span>
                <span>Nhịp tim: <b className="ht-mono" style={isOver(active) ? { color: 'var(--danger)' } : undefined}>{active.hr} bpm</b></span>
                <span>Tốc độ: <b className="ht-mono">{active.speed} km/h</b></span>
                <span>Đoạn đường: {segmentText(active)}</span>
                {!!active.alertReasons?.length && <span style={{ color: 'var(--danger-ink)', fontWeight: 500 }}>{active.alertReasons.map((c) => ALERT_REASON_LABEL[c] ?? c).join(', ')}</span>}
              </div>
            )}
          </div>
        )}
      </div>
  );
  if (bare) {
    return (
      <section className="ht-lap__section" data-testid="live-hr-section">
        <div className="ht-lap__sechead"><div><h3>{title}</h3><p>{sub}</p></div>{legend}</div>
        {content}
      </section>
    );
  }
  return <Panel title={title} sub={sub} right={legend}>{content}</Panel>;
};
