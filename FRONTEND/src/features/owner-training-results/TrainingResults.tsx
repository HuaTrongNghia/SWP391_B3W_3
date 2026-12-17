import React from 'react';
import { SESSION_LABEL, type TrainingSession } from '../../api/trainerApi';
import { Badge, Panel } from '../../components/ui/Ht';
import { SessionSummary } from '../heart-rate-simulation';
import { hasReplay, TrainingReplayButton } from '../training-replay';

export const TrainingResults: React.FC<{ sessions: TrainingSession[] }> = ({ sessions }) => {
  const done = sessions.filter((s) => s.evaluation || s.status === 'COMPLETED' || (s.status === 'STOPPED' && !s.cancelled));
  return (
    <Panel title="Kết quả buổi tập và nhận xét của HLV" sub="Buổi đã hoàn thành hoặc đã dừng">
      <div className="ht-panel__body" data-testid="training-results" style={{ display: 'grid', gap: 12 }}>
        {done.length === 0 && <div className="ht-empty">Chưa có buổi tập nào kết thúc.</div>}
        {done.map((s) => {
          const [label, tone] = SESSION_LABEL[s.status];
          return (
            <article key={s.id} data-testid={`training-result-${s.id}`} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 14, display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span><b>{s.label}</b> · <span className="ht-mono">{s.date} {s.time}</span></span>
                <Badge tone={tone} plain>{label}</Badge>
              </div>
              {hasReplay(s)
                ? <div><TrainingReplayButton session={s} /></div>
                : <span data-testid={`replay-missing-${s.id}`} style={{ fontSize: 13, color: 'var(--muted)' }}>Buổi này chưa có số đo từng điểm để xem lại trên sân.</span>}
              {s.simulated && <SessionSummary session={s} />}
              {s.evaluation ? (
                <dl className="ht-kv">
                  <dt>Điểm</dt><dd><b>{s.evaluation.score}/10</b></dd>
                  <dt>Nhận xét</dt><dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{s.evaluation.comment || 'HLV không ghi nhận xét'}</dd>
                  <dt>Người đánh giá</dt><dd>{s.evaluation.by}</dd>
                  <dt>Thời điểm</dt><dd className="ht-mono">{s.evaluation.at || '—'}</dd>
                </dl>
              ) : <span style={{ fontSize: 13, color: 'var(--muted)' }}>HLV chưa đánh giá buổi này.</span>}
            </article>
          );
        })}
      </div>
    </Panel>
  );
};
