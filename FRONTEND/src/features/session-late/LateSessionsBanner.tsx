import React from 'react';
import type { TrainingSession } from '../../api/trainerApi';
import { Icon } from '../../components/ui/Icon';
import { LATE_AFTER_MINUTES, sessionLateText } from './logic';

const SHOWN = 6;
const startKey = (s: TrainingSession) => s.date.split('/').reverse().join('') + s.time;

export const LateSessionsBanner: React.FC<{ sessions: TrainingSession[]; onOpen: (s: TrainingSession) => void }> = ({ sessions, onOpen }) => {
  const late = sessions.filter((s) => sessionLateText(s)).sort((a, b) => startKey(b).localeCompare(startKey(a)));
  if (!late.length) return null;
  return (
    <div className="ht-banner ht-banner--warning" role="status" data-testid="late-sessions">
      <Icon name="alarm" />
      <div>
        <b>{late.length} buổi tập bị trễ</b>
        <p>Quá {LATE_AFTER_MINUTES} phút kể từ giờ hẹn mà chưa hoàn thành.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', marginTop: 6 }}>
          {late.slice(0, SHOWN).map((s) => (
            <button key={s.id} type="button" className="ht-more" style={{ margin: 0 }} data-testid={`late-session-${s.id}`} onClick={() => onOpen(s)}>
              {s.horseName} · {s.time} {s.date.slice(0, 5)} · {sessionLateText(s)} <Icon name="arrow" />
            </button>
          ))}
          {late.length > SHOWN && <span style={{ fontSize: 13 }}>và {late.length - SHOWN} buổi cũ hơn</span>}
        </div>
      </div>
    </div>
  );
};
