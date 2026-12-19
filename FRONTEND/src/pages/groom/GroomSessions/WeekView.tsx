import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { groomApi, sessionStartWindow, taskTarget, vnClock, type CareTask } from '../../../api/groomApi';
import type { TrainingSession } from '../../../api/trainerApi';
import type { Actor } from '../../../api/managerApi';
import { useFetch } from '../../../hooks/useFetch';
import { PATH, toPath } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { Callout } from '../../../components/ui/Ht';
import { DetailSheet, SessionDetail, TaskDetail, WeekTimetable, isFeedTask, mondayOf, sessionEntry, taskEntry, weekDays, type TimetableEntry } from '../../../features/week-timetable';

const isOpen = (s: TrainingSession) => ['IN_PROGRESS', 'RESUMED', 'PAUSED_PENDING_TRAINER'].includes(s.status);

export const WeekView: React.FC<{ actor: Actor; sessions: TrainingSession[] }> = ({ actor, sessions }) => {
  const clock = vnClock();
  const [monday, setMonday] = useState(mondayOf(clock.date));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const week = useFetch(async () => {
    const days = await Promise.all(weekDays(monday).map((d) => groomApi.getToday(actor, d.date)));
    return days.flatMap((d) => d.tasks).filter((t) => !isFeedTask(t));
  }, [actor, monday]);
  const tasks = useMemo(() => week.data ?? [], [week.data]);
  const entries: TimetableEntry[] = [
    ...sessions.map((s) => sessionEntry(s, 'groom')),
    ...tasks.map((t) => taskEntry(t, taskTarget(t))),
  ];

  const session = sessions.find((s) => `s-${s.id}` === openKey) ?? null;
  const task = tasks.find((t) => `t-${t.id}` === openKey) ?? null;
  const tasksFor = (s: TrainingSession): CareTask[] => tasks.filter((t) => t.date === s.date && t.horseId === s.horseId).sort((a, b) => a.time.localeCompare(b.time));
  const close = () => setOpenKey(null);

  return (
    <>
      {week.error && <Callout tone="danger" style={{ marginBottom: 12 }}>Không tải được việc chăm sóc của tuần này: {week.error}</Callout>}
      <WeekTimetable title="Thời khóa biểu của tôi" monday={monday} today={clock.date} entries={entries} onWeek={setMonday} onOpen={(e) => setOpenKey(e.key)} loading={week.loading}
        legend={<><span><i style={{ background: 'var(--primary)' }} />Buổi tập ngựa</span><span><i style={{ background: '#f08c00' }} />Việc chăm sóc</span><span><i style={{ background: 'var(--danger)' }} />Cần chú ý</span><span>Bấm vào ô để xem chi tiết</span></>} />

      {session && (() => {
        const win = sessionStartWindow(session, clock);
        const label = session.status === 'SCHEDULED' && win.open ? 'Bắt đầu' : isOpen(session) ? 'Tiếp tục' : 'Xem phiên';
        return (
          <DetailSheet title={<>{session.horseName} · <span className="ht-mono">{session.id}</span></>} sub={`${session.label} · ${session.date} ${session.time}`} icon="pulse" onClose={close}
            actions={<Link className="ht-btn ht-btn--primary" data-testid="tt-open-session" to={toPath(PATH.groom.session, { id: session.id })}>{label}<Icon name="arrow" /></Link>}>
            <SessionDetail session={session} tasks={tasksFor(session)}
              extra={session.status === 'SCHEDULED' && win.valid ? <Callout tone="info" testId="tt-session-window">Được bắt đầu từ {win.openTime}{win.sameDay ? '' : ` ngày ${session.date}`}</Callout> : null} />
          </DetailSheet>
        );
      })()}
      {task && (
        <DetailSheet title={task.title} sub={`${task.date} ${task.time}`} icon="task" onClose={close}
          actions={task.date === clock.date ? <Link className="ht-btn ht-btn--primary" data-testid="tt-open-task" to={PATH.groom.home}>Mở Công việc hôm nay<Icon name="arrow" /></Link> : undefined}>
          <TaskDetail task={task} target={taskTarget(task)} />
        </DetailSheet>
      )}
    </>
  );
};
