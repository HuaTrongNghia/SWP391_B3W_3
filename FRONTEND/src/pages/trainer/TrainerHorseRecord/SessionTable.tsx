import React from 'react';
import { Link } from 'react-router-dom';
import { SESSION_LABEL, TrainingSession } from '../../../api/trainerApi';
import { Badge } from '../../../components/ui/Ht';
import { LateBadge, sessionLateText } from '../../../features/session-late';

export const SessionTable: React.FC<{ sessions: TrainingSession[] }> = ({ sessions }) => (
  <>
    <div className="ht-table-scroll">
      <table className="ht-table">
        <thead><tr><th>Phiên</th><th>Ngày giờ</th><th>Nội dung</th><th>Max nhịp tim</th><th>Trạng thái</th><th>Phong độ</th><th aria-label="Thao tác" /></tr></thead>
        <tbody>
          {sessions.map((s) => {
            const max = s.readings.length ? Math.max(...s.readings.map((r) => r.hr)) : null;
            return (
              <tr key={s.id}>
                <td className="id">{s.id}</td>
                <td className="mono">{s.date.slice(0, 5)}<span className="sub">{s.time}</span></td>
                <td>{s.label}<span className="sub">{s.track}</span></td>
                <td className="mono" style={max && max >= s.thresholds.hr ? { color: 'var(--danger-ink)', fontWeight: 600 } : undefined}>{max ? `${max} bpm` : '—'}</td>
                <td><Badge tone={SESSION_LABEL[s.status][1]}>{SESSION_LABEL[s.status][0]}</Badge> <LateBadge text={sessionLateText(s)} /></td>
                <td>{s.evaluation ? <span className="ht-score-chip">{s.evaluation.score}/10</span> : '—'}</td>
                <td style={{ textAlign: 'right', paddingLeft: 0 }}>
                  <Link className="ht-btn ht-btn--secondary ht-btn--sm" data-testid={`session-detail-${s.id}`} to={`/trainer/sessions/${s.id}`} style={{ whiteSpace: 'nowrap' }}>Xem chi tiết</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    {sessions.length === 0 && <div className="ht-empty">Chưa có phiên tập.</div>}
  </>
);
