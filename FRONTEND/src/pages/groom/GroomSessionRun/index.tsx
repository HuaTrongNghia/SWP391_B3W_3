import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { USE_BACKEND } from '../../../api/beClient';
import { groomApi, sessionStartWindow } from '../../../api/groomApi';
import { adjustmentText, guideOf, HR_TOLERANCE, hrAlert, minHrOf, planTrack, SESSION_LABEL, trackLabel } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { LateBadge, sessionLateText } from '../../../features/session-late';
import { useFetch } from '../../../hooks/useFetch';
import { PATH } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { BackButton, Badge, Callout, PageHeader, Panel } from '../../../components/ui/Ht';
import { HorseBadges, LoadState, StaffGuidePanel } from '../../../components/trainer/TrainerParts';
import { MonitoringBadge, SegmentReadingForm, allSegmentsRecorded, isSegmented, nextSegment, segmentLabel } from '../../../features/session-segments';
import { DemoResetButton, LiveHrChart, SessionSummary, SimulationPanel, isSimulated, runStageOf, simulationApi, useRunGate, withHeldReading, type RunStage } from '../../../features/heart-rate-simulation';
import { ReadingForm } from './ReadingForm';
import { LapMetricsPanel, RaceTrackLap } from '../../../features/race-track-lap';
import { freshDemo, makeDemoApi } from '../../../features/demo-rerun';
import type { TrainingSession } from '../../../api/trainerApi/types';

const LAP_LABEL: Record<Exclude<RunStage, 'closed'>, string> = {
  running: 'Đang chạy trực tiếp', alert: 'Đang dừng', paused: 'Chờ HLV quyết định', confirm: 'Cần xác nhận điều chỉnh', start: 'Bắt đầu vòng chạy',
};

export const GroomSessionRun: React.FC = () => {
  const { id = '' } = useParams();
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => groomApi.getSession(id, actor), [id, actor]);
  const act = useAction(reload);
  const gate = useRunGate();
  const [demo, setDemo] = useState<TrainingSession | null>(null);
  const [demoRun, setDemoRun] = useState(0);
  const demoApi = useMemo(() => makeDemoApi(setDemo), []);
  const [, setDemoTick] = useState(0);
  const keepDemo = useCallback(() => setDemoTick((n) => n + 1), []);
  const [, setClockTick] = useState(0);
  useEffect(() => {
    if (!USE_BACKEND || data?.session.status !== 'SCHEDULED') return undefined;
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 15_000);
    return () => window.clearInterval(timer);
  }, [data?.session.status]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const { session: real, horse, plan } = data;
  const s = demo ?? real;
  const realRunning = real.status === 'IN_PROGRESS' || real.status === 'RESUMED';
  const sim = demo ? demoApi : simulationApi;
  const startDemo = () => { setDemo(freshDemo(real)); setDemoRun((n) => n + 1); };
  const win = sessionStartWindow(s);
  const running = s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
  const paused = s.status === 'PAUSED_PENDING_TRAINER';
  const last = s.readings[s.readings.length - 1];
  const d = s.decision;
  const segmented = isSegmented(s);
  const simulated = isSimulated(s);
  const stage = runStageOf(s);
  const shown = withHeldReading(s);
  const lapControl = simulated && stage !== 'closed'
    ? { label: LAP_LABEL[stage], onStart: stage === 'start' ? () => gate.startLap(s) : undefined }
    : undefined;
  const segment = nextSegment(s);
  const complete = !segmented || allSegmentsRecorded(s);
  const minHr = minHrOf(s.thresholds);
  const low = !!last && (last.alertReasons ? last.alertReasons.includes('HEART_RATE_LOW') : hrAlert(last.hr, s.thresholds.hr, minHr) === 'Dưới ngưỡng');
  const planType = s.planType ?? plan.type;
  const track = trackLabel(s.trackType ?? planTrack(plan)) || s.track;

  return (
    <div className="ht ht-page">
      <PageHeader crumbs={<BackButton fallback={PATH.groom.sessions} />}
        title={<>Phiên <span className="ht-mono">#{real.id}</span> · {s.horseName}</>}
        sub={<>{s.label} · <span className="ht-mono">{s.date}</span> {s.time} · {track}{plan.name ? <> · giáo án “{plan.name}”</> : null}</>}
        badge={<span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}><Badge tone={SESSION_LABEL[s.status][1]}>{SESSION_LABEL[s.status][0]}</Badge><LateBadge text={sessionLateText(s)} /><MonitoringBadge status={s.monitoringStatus} /></span>} />

      {act.error && <Callout tone="danger" style={{ marginBottom: 16 }}>{act.error}</Callout>}
      {demo && (
        <Callout tone="demo" icon="refresh" testId="demo-rerun-note" title="Đang demo lại từ đầu" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gap: 10, justifyItems: 'start' }}>
            <span>Số đo cũ đã được ẩn, ngựa chạy lại từ 0 m. Bấm “Demo vượt ngưỡng” hoặc “Demo hồi phục” để thử. Lần demo này chỉ chạy trên trình duyệt, không ghi vào dữ liệu thật.</span>
            <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="demo-rerun-exit" onClick={() => setDemo(null)}>Thoát demo, xem phiên thật</button>
          </div>
        </Callout>
      )}

      {paused && (
        <div className="ht-banner" role="alert">
          <Icon name="alarm" />
          <div>
            <b>Đã báo HLV trưởng lúc {s.pausedAt} — chờ HLV quyết định.</b>
            <p data-testid="session-paused-reason">{s.pausedReason} {simulated ? 'Ngựa đứng lại, nhịp tim vẫn được đo và hiện trên biểu đồ.' : 'Cho ngựa đi bộ thả lỏng và đo nhịp tim hồi phục.'}</p>
          </div>
        </div>
      )}
      {running && low && (
        <Callout tone="danger" icon="warn" testId="session-low-hr" title="Nhịp tim thấp bất thường" style={{ marginBottom: 16 }}>
          Lần đo {last.t}: {last.hr} bpm, thấp hơn ngưỡng dưới {minHr} bpm. Cho ngựa dừng lại và bấm “Báo sự cố cho ngựa này”.
        </Callout>
      )}
      {s.status === 'STOPPED' && s.stoppedBy === 'GROOM' && (
        <Callout tone="danger" title="Bạn đã dừng phiên vì HLV không phản hồi" testId="session-groom-stopped" style={{ marginBottom: 16 }}>
          {d?.note ? `${d.note} ` : ''}Đã gửi ca <span className="ht-mono">{s.stopCaseCode ?? d?.caseId ?? '—'}</span> cho bác sĩ thú y và báo HLV trưởng. Đưa ngựa về chuồng, không nhập thêm chỉ số.
        </Callout>
      )}
      {s.status === 'STOPPED' && s.stoppedBy !== 'GROOM' && (
        <Callout tone="danger" title="HLV trưởng đã dừng phiên" style={{ marginBottom: 16 }}>
          {d?.note ?? 'Phiên đã dừng.'}{d?.caseId && <> Đã chuyển Bác sĩ thú y — ca <span className="ht-mono">{d.caseId}</span>. Chưa bắt đầu được buổi tập mới của ngựa cho đến khi bác sĩ xử lý ca.</>} Đưa ngựa về chuồng, không nhập thêm chỉ số.
        </Callout>
      )}
      {(s.status === 'RESUMED' || s.status === 'IN_PROGRESS') && d?.type === 'ADJUST_CONTINUE' && d.adjustment && (
        <Callout tone="info" title={stage === 'confirm' ? `HLV ${d.by} gửi điều chỉnh — chờ bạn xác nhận` : `HLV ${d.by} cho tiếp tục`} style={{ marginBottom: 16 }} testId="session-adjusted">
          {adjustmentText(d.adjustment) ? `Điều chỉnh: ${adjustmentText(d.adjustment)}. ` : 'Giữ nguyên thông số. '}{d.note}
        </Callout>
      )}
      {s.status === 'COMPLETED' && <Callout tone="success" title="Phiên đã hoàn thành" style={{ marginBottom: 16 }}>{s.readings.length} lần đo. HLV trưởng sẽ đánh giá phiên.</Callout>}

      <div className="ht-cols">
        <div>
          {simulated && (running || paused) && <SimulationPanel key={demo ? `sim-demo-${demoRun}` : 'sim-live'} session={s} actor={actor} onChange={demo ? keepDemo : reload} api={sim} onConfirmAdjustment={() => gate.confirmAdjustment(s)} />}
          {!simulated && (running || paused) && (
            <Panel
              title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>Theo dõi nhịp tim trực tiếp <Badge tone="demo">MÔ PHỎNG</Badge></span>}
              sub="Phiên này đang ở chế độ nhập thủ công. Bật mô phỏng để tự sinh số đo nhịp tim và dùng nút Demo vượt ngưỡng / Demo hồi phục."
              right={
                <button type="button" className="ht-btn ht-btn--primary" data-testid="enable-sim-btn" disabled={act.busy}
                  onClick={() => act.run(() => simulationApi.enable(s), 'Đã bật chế độ mô phỏng nhịp tim.')}>
                  <Icon name="pulse" size={16} />Bật mô phỏng & Demo
                </button>
              }
            />
          )}
          {simulated && (s.status === 'COMPLETED' || s.status === 'STOPPED') && <Panel title="Kết quả mô phỏng"><div className="ht-panel__body"><SessionSummary session={s} /></div></Panel>}
          <RaceTrackLap key={demo ? `lap-demo-${demoRun}` : 'lap-live'} session={shown} timeChart={<LiveHrChart session={shown} bare />} control={lapControl} />

          {running && !simulated && (!segmented || segment) && (
            <Panel title="Nhập chỉ số" sub={USE_BACKEND ? `Vượt ngưỡng trên → báo HLV trưởng. Nhịp tim dưới ${minHr - HR_TOLERANCE} bpm → cảnh báo để bạn báo sự cố` : 'Cao hơn hoặc thấp hơn ngưỡng → hệ thống báo HLV trưởng'}>
              <div className="ht-panel__body">
                {segmented && segment
                  ? <SegmentReadingForm key={segment.segmentNo} segment={segment} total={s.segments?.length ?? 0} busy={act.busy} onSubmit={(v) => act.run(() => groomApi.addReading(s, v, actor), `Đã ghi đoạn ${segmentLabel(segment)}.`)} />
                  : <ReadingForm busy={act.busy} onSubmit={(v) => act.run(() => groomApi.addReading(s, v, actor), 'Đã ghi chỉ số.')} />}
              </div>
            </Panel>
          )}
          {paused && !simulated && (
            <Panel title="Nhịp tim hồi phục" sub="Số đo để HLV tham khảo, không tính vào các đoạn đường">
              <div className="ht-panel__body"><ReadingForm recovery timed={!segmented} busy={act.busy} onSubmit={(v) => act.run(() => groomApi.addRecovery(s, v, actor), 'Đã lưu nhịp hồi phục.')} /></div>
            </Panel>
          )}

        </div>

        <div>
          <Panel as="h3" title="Ngựa" >
            <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }}>
              <b style={{ fontSize: 18 }}>{horse.name}</b>
              <HorseBadges horse={horse} compact />
              {horse.trainingLocked && <Callout tone="danger" icon="lock">Đang bị khóa huấn luyện bởi BS {horse.lock?.by}.</Callout>}
            </div>
          </Panel>
          <StaffGuidePanel title="Hướng dẫn buổi tập" type={planType} track={track} guide={s.staffGuide ?? plan.staffGuide ?? guideOf(planType)} testId="session-guide" />
          <Panel as="h3" title="Thao tác">
            <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }}>
              {s.status === 'SCHEDULED' && USE_BACKEND && !s.confirmed && (
                <button type="button" className="ht-btn ht-btn--primary" data-testid="confirm-session-btn" disabled={act.busy || !!horse.trainingLocked}
                  onClick={() => act.run(() => groomApi.confirm(s, actor), `Đã xác nhận nhận phiên ${s.id}.`)}>
                  <Icon name="check" size={16} />Xác nhận nhận phiên
                </button>
              )}
              {s.status === 'SCHEDULED' && (
                <>
                  <button type="button" className="ht-btn ht-btn--primary" data-testid="start-session-btn" disabled={act.busy || !win.open || !!horse.trainingLocked || (USE_BACKEND && !s.confirmed)}
                    onClick={() => act.run(() => simulationApi.start(s, actor), `Đã bắt đầu phiên ${s.id}.`)}>
                    <Icon name="pulse" size={16} />Bắt đầu phiên tập
                  </button>
                  <small data-testid="session-start-window" style={{ color: win.valid ? 'var(--muted)' : 'var(--danger)' }}>
                    {!win.valid
                      ? 'Phiên chưa có ngày giờ lịch hợp lệ.'
                      : !win.sameDay
                        ? `Được bắt đầu từ ${win.openTime} ngày ${s.date} — chỉ bắt đầu đúng ngày.`
                        : `Được bắt đầu từ ${win.openTime}`}
                  </small>
                </>
              )}
              {running && !simulated && (
                <button type="button" className="ht-btn ht-btn--primary" data-testid="complete-session-btn" disabled={act.busy || !complete} onClick={() => act.run(() => groomApi.complete(s, actor), `Đã kết thúc phiên ${s.id}.`)}>
                  <Icon name="check" size={16} />Kết thúc phiên
                </button>
              )}
              {running && !simulated && !complete && <small style={{ color: 'var(--muted)' }}>Nhập đủ {s.segments?.length ?? 0} đoạn đường mới kết thúc được phiên.</small>}
              {stage === 'alert' ? (
                <button type="button" className="ht-btn ht-btn--danger" data-testid="report-horse-btn" disabled={act.busy}
                  onClick={() => act.run(() => sim.alertTrainer(s, actor), 'Đã gửi cảnh báo cho HLV trưởng.')}>
                  <Icon name="alert" size={16} />Báo sự cố cho ngựa này
                </button>
              ) : (
                <Link className="ht-btn ht-btn--ghost" data-testid="report-horse-btn" to={`${PATH.groom.incidents}?horse=${horse.id}`}><Icon name="alert" size={16} />Báo sự cố cho ngựa này</Link>
              )}
              {stage === 'alert' && <small style={{ color: 'var(--danger)' }}>Ngựa vượt ngưỡng 5 lần liên tiếp. Bấm nút trên để gửi cảnh báo cho HLV trưởng.</small>}
              {paused && <small style={{ color: 'var(--muted)' }}>Đang chờ HLV trưởng quyết định — chỉ HLV mới có quyền cho tiếp tục.</small>}
              {real.status !== 'SCHEDULED' && (
                <button type="button" className="ht-btn ht-btn--primary" data-testid="lap-demo-again" disabled={realRunning && !demo} onClick={startDemo}>
                  <Icon name="refresh" size={16} />Demo lại từ đầu
                </button>
              )}
              {realRunning && !demo && <small style={{ color: 'var(--muted)' }}>Demo lại dùng được khi ngựa không còn chạy trực tiếp.</small>}
              <DemoResetButton onDone={reload} />
            </div>
          </Panel>
          <LapMetricsPanel session={shown} />
        </div>
      </div>
    </div>
  );
};
