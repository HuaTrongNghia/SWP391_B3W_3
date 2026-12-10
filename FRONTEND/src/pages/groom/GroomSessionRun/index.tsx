import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { USE_BACKEND } from '../../../api/beClient';
import { groomApi, sessionStartWindow } from '../../../api/groomApi';
import { adjustmentText, guideOf, HR_TOLERANCE, hrAlert, minHrOf, planTrack, readingIssue, SESSION_LABEL, trackLabel, type Reading } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { useFetch } from '../../../hooks/useFetch';
import { PATH } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { BackButton, Badge, Callout, PageHeader, Panel } from '../../../components/ui/Ht';
import { HorseBadges, LoadState, StaffGuidePanel } from '../../../components/trainer/TrainerParts';
import { MonitoringBadge, SegmentReadingForm, SegmentTrack, allSegmentsRecorded, isSegmented, nextSegment, readingSegmentLabel, segmentLabel, segmentRange } from '../../../features/session-segments';
import { DemoResetButton, LiveHrChart, SessionSummary, SimulationPanel, isSimulated, simulationApi } from '../../../features/heart-rate-simulation';
import { ReadingForm } from './ReadingForm';
import { RaceTrackLap } from '../../../features/race-track-lap';

export const GroomSessionRun: React.FC = () => {
  const { id = '' } = useParams();
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => groomApi.getSession(id, actor), [id, actor]);
  const act = useAction(reload);
  const [, setClockTick] = useState(0);
  useEffect(() => {
    if (!USE_BACKEND || data?.session.status !== 'SCHEDULED') return undefined;
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 15_000);
    return () => window.clearInterval(timer);
  }, [data?.session.status]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const { session: s, horse, plan } = data;
  const win = sessionStartWindow(s);
  const running = s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
  const paused = s.status === 'PAUSED_PENDING_TRAINER';
  const last = s.readings[s.readings.length - 1];
  const d = s.decision;
  const segmented = isSegmented(s);
  const simulated = isSimulated(s);
  const tableReadings = simulated ? s.readings.slice(-12) : s.readings;
  const segment = nextSegment(s);
  const complete = !segmented || allSegmentsRecorded(s);
  const minHr = minHrOf(s.thresholds);
  const issue = (r: Reading) => readingIssue(r, s.thresholds);
  const low = !!last && (last.alertReasons ? last.alertReasons.includes('HEART_RATE_LOW') : hrAlert(last.hr, s.thresholds.hr, minHr) === 'Dưới ngưỡng');
  const planType = s.planType ?? plan.type;
  const track = trackLabel(s.trackType ?? planTrack(plan)) || s.track;

  return (
    <div className="ht ht-page">
      <PageHeader crumbs={<BackButton fallback={PATH.groom.sessions} />}
        title={<>Phiên <span className="ht-mono">#{s.id}</span> · {s.horseName}</>}
        sub={<>{s.label} · <span className="ht-mono">{s.date}</span> {s.time} · {track}{plan.name ? <> · giáo án “{plan.name}”</> : null}</>}
        badge={<span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}><Badge tone={SESSION_LABEL[s.status][1]}>{SESSION_LABEL[s.status][0]}</Badge><MonitoringBadge status={s.monitoringStatus} /></span>} />

      {act.error && <Callout tone="danger" style={{ marginBottom: 16 }}>{act.error}</Callout>}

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
        <Callout tone="info" title={`HLV ${d.by} cho tiếp tục`} style={{ marginBottom: 16 }} testId="session-adjusted">
          {adjustmentText(d.adjustment) ? `Điều chỉnh: ${adjustmentText(d.adjustment)}. ` : 'Giữ nguyên thông số. '}{d.note}
        </Callout>
      )}
      {s.status === 'COMPLETED' && <Callout tone="success" title="Phiên đã hoàn thành" style={{ marginBottom: 16 }}>{s.readings.length} lần đo. HLV trưởng sẽ đánh giá phiên.</Callout>}

      <div className="ht-cols">
        <div>
          {simulated && (running || paused) && <SimulationPanel session={s} actor={actor} onChange={reload} />}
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
          <SegmentTrack session={s} />
          <RaceTrackLap session={s} />
          <LiveHrChart session={s} />

          {running && !simulated && (!segmented || segment) && (
            <Panel title="Nhập chỉ số" sub={USE_BACKEND ? `Vượt ngưỡng trên → báo HLV trưởng (BR_02). Nhịp tim dưới ${minHr - HR_TOLERANCE} bpm → cảnh báo để bạn báo sự cố` : 'Cao hơn hoặc thấp hơn ngưỡng → hệ thống báo HLV trưởng (BR_02)'}>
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

          <Panel title="Bảng chỉ số" sub={simulated ? `12 số đo gần nhất / ${s.readings.length}` : undefined}>
            <div style={{ overflowX: 'auto' }}>
              <table className="ht-table">
                <thead><tr><th>{segmented ? 'Đoạn đường' : 'Thời điểm'}</th><th>Nhịp tim</th><th>Tốc độ</th><th>Ghi chú</th></tr></thead>
                <tbody>
                  {tableReadings.map((r, i) => (
                    <tr key={`r${i}`}>
                      <td className="ht-mono">{r.segmentNo ? <>Đoạn {readingSegmentLabel(r)}<small style={{ display: 'block' }}>{segmentRange({ fromM: r.segmentStartM ?? 0, toM: r.segmentEndM ?? 0 })}</small></> : r.t}</td>
                      <td className="ht-mono" style={issue(r) ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{r.hr} bpm</td>
                      <td className="ht-mono">{r.speed} km/h</td>
                      <td>{r.recovery ? <Badge tone="info" plain>Hồi phục</Badge> : issue(r) && <Badge tone="danger" plain>{issue(r)}</Badge>}</td>
                    </tr>
                  ))}
                  {(s.recovery ?? []).map((r, i) => (
                    <tr key={`h${i}`}><td className="ht-mono">{r.t}</td><td className="ht-mono">{r.hr} bpm</td><td>—</td><td><Badge tone={issue(r) ? 'danger' : 'info'} plain>{issue(r) ? `Đo hồi phục: ${issue(r)}` : 'Đo hồi phục'}</Badge></td></tr>
                  ))}
                  {!s.readings.length && <tr><td colSpan={4} className="ht-empty">Chưa có số liệu.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div>
          <Panel as="h3" title="Ngựa" >
            <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }}>
              <b style={{ fontSize: 18 }}>{horse.name}</b>
              <HorseBadges horse={horse} compact />
              {horse.trainingLocked && <Callout tone="danger" icon="lock">Đang bị khóa huấn luyện bởi BS {horse.lock?.by} (BR_01).</Callout>}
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
                <button type="button" className="ht-btn ht-btn--secondary" data-testid="complete-session-btn" disabled={act.busy || !complete} onClick={() => act.run(() => groomApi.complete(s, actor), `Đã kết thúc phiên ${s.id}.`)}>
                  <Icon name="check" size={16} />Kết thúc phiên
                </button>
              )}
              {running && !simulated && !complete && <small style={{ color: 'var(--muted)' }}>Nhập đủ {s.segments?.length ?? 0} đoạn đường mới kết thúc được phiên.</small>}
              <Link className="ht-btn ht-btn--ghost" to={`${PATH.groom.incidents}?horse=${horse.id}`}><Icon name="alert" size={16} />Báo sự cố cho ngựa này</Link>
              {paused && <small style={{ color: 'var(--muted)' }}>Đang chờ HLV trưởng quyết định — chỉ HLV mới có quyền cho tiếp tục.</small>}
              <DemoResetButton onDone={reload} />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
