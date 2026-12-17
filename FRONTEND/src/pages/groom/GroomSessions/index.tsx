import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { USE_BACKEND } from '../../../api/beClient';
import { groomApi, sessionStartWindow, vnClock } from '../../../api/groomApi';
import { SESSION_LABEL, type TrainingSession } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { useFetch } from '../../../hooks/useFetch';
import { PATH, toPath } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { Badge, PageHeader, Panel, Tabs } from '../../../components/ui/Ht';
import { LoadState } from '../../../components/trainer/TrainerParts';
import { LateBadge, sessionLateText } from '../../../features/session-late';
import { WeekView } from './WeekView';

type Tab = 'TODAY' | 'UPCOMING' | 'PAST';
type View = 'WEEK' | 'LIST';
const isOpen = (s: TrainingSession) => ['IN_PROGRESS', 'RESUMED', 'PAUSED_PENDING_TRAINER'].includes(s.status);
const key = (d: string) => d.split('/').reverse().join('');

export const GroomSessions: React.FC = () => {
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => groomApi.getMySessions(actor), [actor]);
  const [tab, setTab] = useState<Tab>('TODAY');
  const [view, setView] = useState<View>('WEEK');
  const [, setClockTick] = useState(0);
  useEffect(() => {
    if (!USE_BACKEND) return undefined;
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const clock = vnClock();
  const today = key(clock.date);
  const group = (s: TrainingSession): Tab => (key(s.date) === today ? 'TODAY' : key(s.date) > today ? 'UPCOMING' : 'PAST');
  const list = data.sessions.filter((s) => group(s) === tab).sort((a, b) => (tab === 'PAST' ? 0 : key(a.date).localeCompare(key(b.date)) || a.time.localeCompare(b.time)));
  const count = (t: Tab) => data.sessions.filter((s) => group(s) === t).length;
  const running = data.sessions.filter(isOpen).length;

  return (
    <div className="ht ht-page">
      <PageHeader title="Phiên tập được giao" sub={<>HLV trưởng phân công · bạn bắt đầu phiên, nhập chỉ số và theo dõi ngưỡng an toàn</>}
        actions={(
          <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {running > 0 && <Badge tone="warning">{running} phiên đang mở</Badge>}
            <span className="ht-seg" role="group" aria-label="Cách xem">
              <button type="button" aria-pressed={view === 'WEEK'} data-testid="groom-view-week" onClick={() => setView('WEEK')}>Thời khóa biểu</button>
              <button type="button" aria-pressed={view === 'LIST'} data-testid="groom-view-list" onClick={() => setView('LIST')}>Danh sách</button>
            </span>
          </span>
        )} />
      {view === 'WEEK' && <WeekView actor={actor} sessions={data.sessions} />}
      {view === 'LIST' && <>
      <Tabs<Tab> value={tab} onChange={setTab} items={[{ value: 'TODAY', label: 'Hôm nay', count: count('TODAY') }, { value: 'UPCOMING', label: 'Sắp tới', count: count('UPCOMING') }, { value: 'PAST', label: 'Đã qua', count: count('PAST') }]} />
      <Panel>
        <div style={{ overflowX: 'auto' }}>
          <table className="ht-table">
            <thead><tr><th>Mã phiên</th><th>Ngày · giờ</th><th>Ngựa</th><th>Nội dung</th><th>Đường chạy</th><th>Ngưỡng</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {list.map((s) => {
                const win = sessionStartWindow(s, clock);
                return (
                  <tr key={s.id}>
                    <td className="ht-mono">{s.id}</td>
                    <td>
                      <span className="ht-mono">{s.date}</span> · {s.time}
                      {s.status === 'SCHEDULED' && win.valid && (
                        <small data-testid={`session-window-${s.id}`} style={{ display: 'block', color: 'var(--muted)' }}>
                          Được bắt đầu từ {win.openTime}
                        </small>
                      )}
                    </td>
                    <td><b>{s.horseName}</b></td>
                    <td>{s.label}</td>
                    <td>{s.track}</td>
                    <td className="ht-mono" style={{ fontSize: 12 }}>{s.thresholds.hr} bpm · {s.thresholds.speed} km/h</td>
                    <td><Badge tone={SESSION_LABEL[s.status][1]}>{SESSION_LABEL[s.status][0]}</Badge> <LateBadge text={sessionLateText(s)} /></td>
                    <td><Link className="ht-more" to={toPath(PATH.groom.session, { id: s.id })}>{s.status === 'SCHEDULED' && win.open ? 'Bắt đầu' : isOpen(s) ? 'Tiếp tục' : 'Xem'} <Icon name="arrow" /></Link></td>
                  </tr>
                );
              })}
              {list.length === 0 && <tr><td colSpan={8} className="ht-empty">Không có phiên tập.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
      </>}
    </div>
  );
};
