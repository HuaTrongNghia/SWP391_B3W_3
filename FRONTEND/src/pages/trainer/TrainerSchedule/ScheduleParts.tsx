import React from 'react';
import { Link } from 'react-router-dom';
import { TrainingSession, Vaccination } from '../../../api/trainerApi';
import { Icon } from '../../../components/ui/Icon';
import { Panel, Timeline } from '../../../components/ui/Ht';

export const PausedBanners: React.FC<{ sessions: TrainingSession[] }> = ({ sessions }) => (
  <>
    {sessions.map((s) => (
      <div key={s.id} className="ht-banner" role="alert">
        <Icon name="alarm" />
        <div><b>{s.id} · {s.horseName} tạm dừng lúc <span className="ht-mono">{s.pausedAt}</span> — chờ bạn quyết định.</b><p>{s.pausedReason}</p></div>
        <Link className="ht-more" to={`/trainer/sessions/${s.id}`}>Xử lý ngay <Icon name="arrow" /></Link>
      </div>
    ))}
  </>
);

export const EvaluateQueue: React.FC<{ sessions: TrainingSession[]; onEvaluate: (s: TrainingSession) => void }> = ({ sessions, onEvaluate }) => (
  <Panel as="h3" title="Chờ đánh giá phong độ" right={<span className="ht-count" style={{ margin: 0 }}>{sessions.length}</span>}>
    <ul className="ht-list">
      {sessions.map((s) => (
        <li key={s.id} className="ht-list-row">
          <div className="r1"><span className="r2">{s.horseName} · <span className="ht-mono" style={{ fontWeight: 400 }}>{s.id}</span></span><button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" onClick={() => onEvaluate(s)}>Chấm điểm</button></div>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{s.label} · <span className="ht-mono">{s.date.slice(0, 5)} {s.time}</span> · {s.groom}</span>
        </li>
      ))}
      {sessions.length === 0 && <li className="ht-empty" style={{ padding: 16 }}>Đã chấm hết.</li>}
    </ul>
  </Panel>
);

export const VaccinesSoon: React.FC<{ vaccinations: Vaccination[] }> = ({ vaccinations }) => (
  <Panel as="h3" title="Lịch tiêm 7 ngày tới" right={<span className="ht-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>tránh xếp tập nặng</span>}>
    <div className="ht-panel__body">
      <Timeline items={vaccinations.map((v) => ({ tone: v.status === 'POSTPONED' ? 'warning' : 'info', what: <><b>{v.horse}</b> · {v.type}</>, when: v.due }))} />
    </div>
  </Panel>
);
