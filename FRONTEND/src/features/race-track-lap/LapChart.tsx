import React, { useEffect, useId, useRef, useState } from 'react';
import { HR_TOLERANCE, minHrOf } from '../../api/trainerApi/labels';
import type { TrainingSession } from '../../api/trainerApi/types';
import { CHECKPOINT_COUNT, type LapPoint } from './lapData';
import { PLOT_LEFT } from './chartScale';
import { LapTip } from './LapTip';

const FONT = 12;
const DOT = 9;
const HEIGHT = 216;
const LEFT = PLOT_LEFT, RIGHT = 48, TOP = 24, BOTTOM = 42;
const TICKS = [1, 0.75, 0.5, 0.25, 0];

const smooth = (pts: { x: number; y: number }[]) => pts.map((p, i) => {
  if (!i) return `M${p.x} ${p.y}`;
  const q = pts[i - 1];
  const middle = (p.x + q.x) / 2;
  return `C${middle} ${q.y} ${middle} ${p.y} ${p.x} ${p.y}`;
}).join('');

const LapChartView: React.FC<{
  thresholds: TrainingSession['thresholds'];
  points: LapPoint[];
  passed: number;
  revealRef: React.Ref<SVGRectElement>;
  focusNo: number | null;
  showTip: boolean;
  onFocus: (no: number | null) => void;
}> = ({ thresholds, points, passed, revealRef, focusNo, showTip, onFocus }) => {
  const id = useId().replace(/:/g, '');
  const host = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => setWidth(Math.max(240, el.clientWidth)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const high = thresholds.hr;
  const low = Math.max(20, minHrOf(thresholds) - HR_TOLERANCE);
  const measured = points.filter((p) => p.start || p.reading);
  const peak = Math.max(high + 20, ...measured.map((p) => Math.max(p.hr + 10, p.speed * 2 + 10)));
  const hrMax = Math.max(200, Math.ceil(peak / 40) * 40);
  const right = width - RIGHT, bottom = HEIGHT - BOTTOM;
  const x = (no: number) => LEFT + ((right - LEFT) * no) / CHECKPOINT_COUNT;
  const y = (hr: number) => bottom - ((bottom - TOP) * hr) / hrMax;
  const ySpeed = (speed: number) => y(speed * 2);
  const gap = (right - LEFT) / CHECKPOINT_COUNT;
  const named = gap > 38;
  const step = gap > 54 ? 1 : gap > 29 ? 2 : 4;
  const shown = measured.filter((p) => p.no <= passed);
  const line = smooth(measured.map((p) => ({ x: x(p.no), y: y(p.hr) })));
  const speedLine = smooth(measured.map((p) => ({ x: x(p.no), y: ySpeed(p.speed) })));
  const end = x(measured[measured.length - 1]?.no ?? 0);
  const focused = focusNo === null ? undefined : shown.find((p) => p.no === focusNo);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const no = Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / gap);
    onFocus(shown.some((p) => p.no === no) ? no : null);
  };

  return (
    <div ref={host} className="ht-lap__plot">
      <svg width={width} height={HEIGHT} data-testid="live-hr-chart" data-points={shown.length - 1} role="img"
        aria-label={`Nhịp tim và tốc độ tại ${CHECKPOINT_COUNT} điểm cờ, đã qua ${passed} điểm, dải an toàn ${low}–${high} bpm`}
        onPointerMove={onMove} onPointerLeave={() => onFocus(null)}>
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b9d9f4" stopOpacity={0.85} /><stop offset="1" stopColor="#e4f0fb" stopOpacity={0.35} />
          </linearGradient>
          <clipPath id={`${id}-run`}><rect ref={revealRef} x={0} y={0} height={HEIGHT} width={right - LEFT} /></clipPath>
        </defs>
        <rect x={LEFT} y={TOP} width={right - LEFT} height={y(high) - TOP} fill="#fbe1e3" />
        <g clipPath={`url(#${id}-run)`}><path d={`${line}L${end} ${bottom}L${LEFT} ${bottom}Z`} fill={`url(#${id}-fill)`} /></g>
        <rect x={LEFT} y={y(low)} width={right - LEFT} height={bottom - y(low)} fill="#fbe7e6" />
        <g stroke="#c9cfd9" strokeDasharray="5 4">
          {TICKS.slice(0, -1).map((k) => <path key={k} d={`M${LEFT} ${y(hrMax * k)}H${right}`} />)}
          {points.slice(1).map((p) => <path key={p.no} d={`M${x(p.no)} ${TOP}V${bottom}`} />)}
        </g>
        <path d={`M${LEFT} ${TOP}V${bottom}H${right}V${TOP}`} fill="none" stroke="#b9bfca" />
        <path d={`M${LEFT} ${y(high)}H${right}`} stroke="#d92d4a" strokeWidth={1.6} strokeDasharray="6 4" />
        <path d={`M${LEFT} ${y(low)}H${right}`} stroke="#c9733a" strokeWidth={1.6} strokeDasharray="6 4" />
        <text x={LEFT + 8} y={y(high) - 5} fill="#c2203c">Ngưỡng trên ({high})</text>
        <text x={right - 8} y={y(low) + FONT + 3} textAnchor="end" fill="#a3521f">Ngưỡng dưới – {HR_TOLERANCE} ({low})</text>
        <g clipPath={`url(#${id}-run)`} fill="none">
          <path d={speedLine} stroke="#7446a8" strokeWidth={2} strokeDasharray="7 4" data-testid="live-speed-line" />
          <path d={line} stroke="#2f74c0" strokeWidth={2.4} />
        </g>
        {focused && <path d={`M${x(focused.no)} ${TOP}V${bottom}`} stroke="#2a3140" strokeOpacity={0.45} />}
        {shown.map((p) => (
          <g key={p.no} data-testid={`lap-point-${p.no}`} data-state={p.issue ? 'warning' : 'ok'}>
            <circle cx={x(p.no)} cy={ySpeed(p.speed)} r={DOT * 0.42} fill="#7446a8" stroke="#fff" strokeWidth={1.2} />
            <circle cx={x(p.no)} cy={y(p.hr)} r={DOT} fill={p.issue ? '#d8203c' : '#2f74c0'} stroke={p.no === focusNo ? '#12304f' : '#fff'} strokeWidth={p.no === focusNo ? 3 : 1.5} />
            <text x={x(p.no)} y={y(p.hr) + DOT * 0.42} textAnchor="middle" className="ht-lap__dotno">{p.no}</text>
          </g>
        ))}
        {TICKS.map((k) => (
          <g key={k}>
            <text x={LEFT - DOT - 5} y={y(hrMax * k) + FONT * 0.36} textAnchor="end">{hrMax * k}</text>
            <text x={right + DOT + 5} y={y(hrMax * k) + FONT * 0.36} fill="#7446a8">{(hrMax * k) / 2}</text>
          </g>
        ))}
        <text x={LEFT - DOT} y={TOP - 11} textAnchor="end" fill="#2f74c0" fontWeight={600}>bpm</text>
        <text x={right + DOT} y={TOP - 11} fill="#7446a8" fontWeight={600}>km/h</text>
        {points.map((p) => (
          <g key={p.no} textAnchor="middle">
            <text x={x(p.no)} y={bottom + 21} className="ht-lap__pointname" style={named && gap < 48 ? { fontSize: 10.5 } : undefined}>{named ? `Điểm ${p.no}` : p.no}</text>
            {(CHECKPOINT_COUNT - p.no) % step === 0 && p.no <= passed && (!p.start || step === 1) && <text x={x(p.no)} y={bottom + 37}>{p.start ? 'Xuất phát' : p.reading?.t}</text>}
          </g>
        ))}
      </svg>
      {showTip && focused && (
        <div className="ht-lap__tipwrap" data-side={x(focused.no) > width / 2 ? 'left' : 'right'} style={{ transform: `translate(${x(focused.no)}px, ${TOP}px)` }}>
          <LapTip point={focused} reached testId="live-hr-tooltip" />
        </div>
      )}
    </div>
  );
};

export const LapChart = React.memo(LapChartView);
