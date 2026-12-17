import React from 'react';
import type { CareTask } from '../../api/groomApi/types';
import { guideOf, SESSION_LABEL, type TrainingSession } from '../../api/trainerApi';
import { Badge } from '../../components/ui/Ht';
import { LateBadge, sessionLateText } from '../session-late';
import { slotText, TASK_TYPE_LABEL } from './logic';

const metres = (v?: number | null) => (v ? `${v.toLocaleString('vi-VN')} m` : '—');

export const SessionDetail: React.FC<{ session: TrainingSession; trainerName?: string; tasks?: CareTask[]; extra?: React.ReactNode }> = ({ session: s, trainerName = s.trainerName, tasks, extra }) => {
  const guide = s.staffGuide ?? guideOf(s.planType);
  const hr = s.thresholds.hrMin ? `${s.thresholds.hrMin} – ${s.thresholds.hr} bpm` : `≤ ${s.thresholds.hr} bpm`;
  return (
    <>
      <dl data-testid="tt-session-info">
        <dt>Ngựa</dt><dd>{s.horseName}</dd>
        <dt>Mã phiên</dt><dd className="ht-mono">{s.id}</dd>
        <dt>Nội dung buổi tập</dt><dd>{s.label}{s.planType && s.planType !== s.label ? ` · ${s.planType}` : ''}</dd>
        <dt>Ngày · giờ</dt><dd><span className="ht-mono">{s.date} {s.time}</span> · {slotText(s.time)}</dd>
        <dt>Đường chạy</dt><dd>{s.track || '—'}</dd>
        <dt>HLV trưởng</dt><dd data-testid="tt-session-trainer">{trainerName || '—'}</dd>
        <dt>Mã phu thực hiện</dt><dd>{s.groom || '—'}</dd>
        <dt>Ngưỡng an toàn</dt><dd className="ht-mono">{hr} · tốc độ ≤ {s.thresholds.speed} km/h</dd>
        <dt>Quãng đường</dt><dd className="ht-mono">{metres(s.totalDistanceM)}{s.targetSpeedKmh ? ` · mục tiêu ${s.targetSpeedKmh} km/h` : ''}</dd>
        <dt>Trạng thái</dt><dd><Badge tone={SESSION_LABEL[s.status][1]}>{SESSION_LABEL[s.status][0]}</Badge> <LateBadge text={sessionLateText(s)} />{s.confirmed === false && s.status === 'SCHEDULED' ? <span className="sub"> Mã phu chưa xác nhận nhận phiên</span> : null}</dd>
        {s.evaluation && <><dt>Phong độ</dt><dd>{s.evaluation.score}/10 · {s.evaluation.comment}</dd></>}
        {s.pausedReason && <><dt>Lý do tạm dừng</dt><dd>{s.pausedReason}</dd></>}
      </dl>
      {extra}
      {guide && (
        <div data-testid="tt-session-guide">
          <h3>Hướng dẫn buổi tập</h3>
          {guide.summary && <p style={{ margin: '0 0 6px' }}>{guide.summary}</p>}
          <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        </div>
      )}
      {tasks && (
        <div data-testid="tt-session-tasks">
          <h3>Công việc được giao trong ngày cho ngựa này</h3>
          {tasks.length ? (
            <ul className="ht-tt-detail__tasks">
              {tasks.map((t) => (
                <li key={t.id}>
                  <b>{t.time} · {t.title}</b>
                  <span className="sub">{TASK_TYPE_LABEL[t.type]} · {t.status === 'DONE' ? `đã xong lúc ${t.doneAt ?? ''}` : 'chưa làm'}</span>
                </li>
              ))}
            </ul>
          ) : <p className="sub" style={{ margin: 0 }}>Không có việc chăm sóc nào khác cho ngựa này trong ngày.</p>}
        </div>
      )}
    </>
  );
};

export const TaskDetail: React.FC<{ task: CareTask; target: string }> = ({ task: t, target }) => (
  <>
    <dl data-testid="tt-task-info">
      <dt>Công việc</dt><dd>{t.title}</dd>
      <dt>Loại việc</dt><dd>{TASK_TYPE_LABEL[t.type]}</dd>
      <dt>Ngựa · chuồng</dt><dd>{target}</dd>
      <dt>Ngày · giờ hẹn</dt><dd><span className="ht-mono">{t.date} {t.time}</span> · {slotText(t.time)}</dd>
      <dt>Hạn hoàn thành</dt><dd className="ht-mono">{t.sla || '—'}</dd>
      <dt>Trạng thái</dt><dd><Badge tone={t.status === 'DONE' ? 'success' : 'neutral'}>{t.status === 'DONE' ? `Đã xong${t.doneAt ? ` lúc ${t.doneAt}` : ''}` : 'Chưa làm'}</Badge></dd>
      {t.diet && <><dt>Khẩu phần</dt><dd>{t.diet}</dd></>}
      {t.warning && <><dt>Lưu ý</dt><dd style={{ color: 'var(--danger)' }}>{t.warning}</dd></>}
      {t.note && <><dt>Ghi chú</dt><dd>{t.note}</dd></>}
    </dl>
    {t.instructions.length > 0 && (
      <div>
        <h3>Hướng dẫn</h3>
        <ol>{t.instructions.map((step) => <li key={step}>{step}</li>)}</ol>
      </div>
    )}
  </>
);
