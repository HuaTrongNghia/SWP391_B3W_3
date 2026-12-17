import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { isIncident, SESSION_LABEL, trainerApi } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { LateBadge, sessionLateText } from '../../../features/session-late';
import { useFetch } from '../../../hooks/useFetch';
import { Icon } from '../../../components/ui/Icon';
import { BackButton, Badge, PageHeader, Panel } from '../../../components/ui/Ht';
import { LoadState } from '../../../components/trainer/TrainerParts';
import { MonitoringBadge, SegmentTrack } from '../../../features/session-segments';
import { LiveHrChart, SessionSummary, TrainerAlertPanel, unseenAlerts, useLivePolling } from '../../../features/heart-rate-simulation';
import { MetricsPanel } from './MetricsPanel';
import { DecisionForm } from './DecisionForm';
import { DecisionRecord, SessionSide } from './SessionSide';
import { EvaluateDialog } from '../TrainerSchedule/EvaluateDialog';
import { LapMetricsPanel, RaceTrackLap } from '../../../features/race-track-lap';

export const TrainerSessionDetail: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => trainerApi.getSession(id, actor), [id, actor]);
  const [evaluating, setEvaluating] = useState(false);
  const live = !!data?.session.simulated && ['IN_PROGRESS', 'RESUMED', 'PAUSED_PENDING_TRAINER'].includes(data.session.status);
  useLivePolling(live, reload);

  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const { session: s, horse, plan, previousMax } = data;
  const phase = plan.phases.find((p) => p.no === s.phaseNo) ?? plan.phases[0];
  const peak = s.readings.length ? s.readings.reduce((m, r) => (r.hr > m.hr ? r : m), s.readings[0]) : null;
  const pending = s.status === 'PAUSED_PENDING_TRAINER';
  const incident = isIncident(s.pausedReason);
  const groomStopped = s.status === 'STOPPED' && s.stoppedBy === 'GROOM';
  const canEvaluate = (s.status === 'COMPLETED' || (s.status === 'STOPPED' && !s.cancelled)) && !s.evaluation;

  return (
    <div className="ht ht-page">
      <PageHeader
        crumbs={<BackButton fallback="/trainer/schedule" />}
        title={<>Phiên tập <span className="ht-mono">#{s.id}</span></>}
        badge={<span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}><Badge tone={SESSION_LABEL[s.status][1]}>{SESSION_LABEL[s.status][0]}</Badge><LateBadge text={sessionLateText(s)} /><MonitoringBadge status={s.monitoringStatus} /></span>}
        actions={canEvaluate ? <button type="button" className="ht-btn ht-btn--primary" data-testid="session-evaluate-btn" onClick={() => setEvaluating(true)}><Icon name="check" />Đánh giá</button> : undefined}
        sub={<><b>{s.horseName}</b> · <span className="ht-mono">{s.date} {s.time}</span> · Mã phu: <b>{s.groom}</b> · {s.label} · {s.track}</>}
      />

      {(pending || s.status === 'STOPPED') && (peak || s.pausedReason) && (
        <div className="ht-banner" role="alert" data-testid={s.status === 'STOPPED' && s.decision?.caseId && !groomStopped ? 'session-sent-vet' : undefined}>
          <Icon name="alarm" />
          <div>
            <b>{pending ? (incident ? 'MÃ PHU BÁO SỰ CỐ' : 'NGOÀI NGƯỠNG AN TOÀN') : groomStopped ? 'MÃ PHU ĐÃ DỪNG PHIÊN – HLV KHÔNG PHẢN HỒI' : 'PHIÊN TẬP ĐÃ KẾT THÚC'}</b>
            <p>
              {s.pausedReason && <span data-testid="session-paused-reason">{s.pausedReason} </span>}
              {peak && <>Nhịp tim đạt <b className="ht-mono">{peak.hr} bpm</b> / ngưỡng {s.thresholds.hr}{s.pausedAt ? ' · ' : '. '}</>}
              {s.pausedAt ? <>dừng lúc <b className="ht-mono">{s.pausedAt}</b> bởi {incident || s.simulated ? `Mã phu ${s.groom}` : 'Hệ thống'}.{' '}</> : null}
              {groomStopped ? <span data-testid="session-groom-stopped">Bạn chưa xác nhận cảnh báo sau 10 phút nên Mã phu {s.groom} đã dừng phiên và gửi ca <span className="ht-mono">{s.stopCaseCode ?? s.decision?.caseId ?? '—'}</span> cho bác sĩ. Bạn vẫn đánh giá được phiên này.</span>
                : pending ? 'Đang chờ quyết định của bạn.' : s.decision?.caseId
                ? <>Đã gửi ca <span className="ht-mono">{s.decision.caseId}</span> cho bác sĩ. Giáo án vẫn chạy; Mã phu chưa bắt đầu được buổi tập mới của ngựa cho đến khi bác sĩ đóng ca hoặc khóa huấn luyện.</>
                : `Quyết định: ${s.decision?.by ?? 'HLV'}${s.decision?.at ? ` lúc ${s.decision.at}` : ''}.`}
            </p>
          </div>
        </div>
      )}

      <div className="ht-cols">
        <div>
          {s.simulated && <TrainerAlertPanel session={s} actor={actor} onChange={reload} />}
          {pending && !unseenAlerts(s).length && <DecisionForm session={s} horse={horse} phase={phase} onDone={reload} />}
          {s.simulated && (
            <Panel title={live ? 'Theo dõi trực tiếp' : 'Kết quả buổi tập'} sub={live ? 'Tự cập nhật mỗi 2 giây' : undefined}>
              <div className="ht-panel__body"><SessionSummary session={s} live={live} /></div>
            </Panel>
          )}
          <SegmentTrack session={s} />
          <RaceTrackLap session={s} timeChart={<LiveHrChart session={s} bare />} />
          <MetricsPanel session={s} />
          {!pending && s.decision ? <DecisionRecord decision={s.decision} /> : null}
        </div>
        <div><SessionSide session={s} horse={horse} plan={plan} previousMax={previousMax} /><LapMetricsPanel session={s} /></div>
      </div>
      {evaluating && <EvaluateDialog session={s} onClose={() => setEvaluating(false)} onDone={() => { setEvaluating(false); reload(); }} />}
    </div>
  );
};
