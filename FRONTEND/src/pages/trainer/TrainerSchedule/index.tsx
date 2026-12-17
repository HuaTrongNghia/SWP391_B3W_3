import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { trainerApi, TrainingSession } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { useFetch } from '../../../hooks/useFetch';
import { Icon } from '../../../components/ui/Icon';
import { PageHeader, useToast } from '../../../components/ui/Ht';
import { LoadState } from '../../../components/trainer/TrainerParts';
import { DetailSheet, SessionDetail, WeekTimetable, mondayOf, sessionEntry, type TimetableEntry } from '../../../features/week-timetable';
import { LateSessionsBanner, useMinuteTick } from '../../../features/session-late';
import { TODAY } from './constants';
import { EvaluateQueue, PausedBanners } from './ScheduleParts';
import { AssignDialog } from './AssignDialog';
import { EvaluateDialog } from './EvaluateDialog';

const canEvaluate = (s: TrainingSession) => (s.status === 'COMPLETED' || (s.status === 'STOPPED' && !s.cancelled)) && !s.evaluation;

export const TrainerSchedule: React.FC = () => {
  const toast = useToast();
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => trainerApi.getSchedule(actor), [actor]);
  const [monday, setMonday] = useState(mondayOf(TODAY));
  const [assignAt, setAssignAt] = useState<{ date?: string; time?: string } | null>(null);
  const [evalFor, setEvalFor] = useState<TrainingSession | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const sessions = useMemo(() => data?.sessions ?? [], [data]);
  useMinuteTick();
  const entries = sessions.map((s) => sessionEntry(s, 'trainer'));

  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const opened = sessions.find((s) => `s-${s.id}` === openId) ?? null;
  const assigned = (s: TrainingSession) => {
    toast(`Đã phân công ${s.id ? `${s.id} · ` : ''}${s.horseName} cho ${s.groom} lúc ${s.time} ${s.date.slice(0, 5)}.`);
    setAssignAt(null);
    setMonday(mondayOf(s.date));
    reload();
  };
  const open = (e: TimetableEntry) => setOpenId(e.key);

  return (
    <div className="ht ht-page">
      <PageHeader title="Lịch tập" sub="Thời khóa biểu tuần theo slot giờ. Bấm vào buổi tập để xem chi tiết, bấm ô trống để phân công phiên mới."
        actions={<button type="button" className="ht-btn ht-btn--primary" data-testid="assign-session-btn" onClick={() => setAssignAt({})}><Icon name="calendar" />Phân công phiên tập</button>} />

      <PausedBanners sessions={sessions.filter((s) => s.status === 'PAUSED_PENDING_TRAINER')} />
      <LateSessionsBanner sessions={sessions} onOpen={(s) => setOpenId(`s-${s.id}`)} />
      <WeekTimetable monday={monday} today={TODAY} entries={entries} onWeek={setMonday} onOpen={open}
        onEmptySlot={(date, time) => setAssignAt({ date, time })}
        legend={<><span><i style={{ background: 'var(--primary)' }} />Buổi tập</span><span><i style={{ background: 'var(--danger)' }} />Bị trễ hoặc đang tạm dừng</span><span>Rê chuột vào ô trống rồi bấm + để phân công nhanh</span></>} />

      <div style={{ marginTop: 'var(--space-5)' }}>
        <EvaluateQueue sessions={sessions.filter((s) => s.status === 'COMPLETED' && !s.evaluation)} onEvaluate={setEvalFor} />
      </div>

      {opened && (
        <DetailSheet title={<>{opened.horseName} · <span className="ht-mono">{opened.id}</span></>} sub={`${opened.label} · ${opened.date} ${opened.time}`} icon="pulse"
          onClose={() => setOpenId(null)}
          actions={(
            <>
              {canEvaluate(opened) && (
                <button type="button" className="ht-btn ht-btn--secondary" data-testid={`evaluate-session-${opened.id}`} onClick={() => { setOpenId(null); setEvalFor(opened); }}>Đánh giá</button>
              )}
              <Link className={`ht-btn ${opened.status === 'PAUSED_PENDING_TRAINER' ? 'ht-btn--danger' : 'ht-btn--primary'}`} data-testid="tt-open-session" to={`/trainer/sessions/${opened.id}`}>
                {opened.status === 'PAUSED_PENDING_TRAINER' ? 'Xử lý ngay' : 'Mở trang phiên'}<Icon name="arrow" />
              </Link>
            </>
          )}>
          <SessionDetail session={opened} trainerName={opened.trainerName ?? data.plans.find((p) => p.id === opened.planId)?.createdBy} />
        </DetailSheet>
      )}
      {assignAt && <AssignDialog data={data} initialDate={assignAt.date} initialTime={assignAt.time} onClose={() => setAssignAt(null)} onDone={assigned} />}
      {evalFor && <EvaluateDialog session={evalFor} onClose={() => setEvalFor(null)} onDone={() => { setEvalFor(null); reload(); }} />}
    </div>
  );
};
