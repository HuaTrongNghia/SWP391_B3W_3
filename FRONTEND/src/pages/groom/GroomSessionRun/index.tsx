import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { DEMO_NOW } from '../../../api/http';
import { USE_BACKEND } from '../../../api/beClient';
import { groomApi } from '../../../api/groomApi';
import { adjustmentText, guideOf, HR_MIN, HR_TOLERANCE, hrAlert, planTrack, SESSION_LABEL, trackLabel, type Reading } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { useFetch } from '../../../hooks/useFetch';
import { PATH } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { BackButton, Badge, Callout, PageHeader, Panel } from '../../../components/ui/Ht';
import { HorseBadges, HrChart, LoadState, StaffGuidePanel } from '../../../components/trainer/TrainerParts';
import { MonitoringBadge, SegmentReadingForm, SegmentTrack, allSegmentsRecorded, isSegmented, nextSegment, segmentRange } from '../../../features/session-segments';
import { ReadingForm } from './ReadingForm';

export const GroomSessionRun: React.FC = () => {
  const { id = '' } = useParams();
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => groomApi.getSession(id, actor), [id, actor]);
  const act = useAction(reload);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const { session: s, horse, plan } = data;
  const running = s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
  const paused = s.status === 'PAUSED_PENDING_TRAINER';
  const last = s.readings[s.readings.length - 1];
  const d = s.decision;
  const segmented = isSegmented(s);
  const segment = nextSegment(s);
  const complete = !segmented || allSegmentsRecorded(s);
  const issue = (r: Reading) => {
    const heart = hrAlert(r.hr, s.thresholds.hr);
    if (heart === 'Dưới ngưỡng') return heart;
    return (r.exceeded ?? (!!heart || r.speed > s.thresholds.speed)) ? 'Vượt ngưỡng' : '';
  };
  const low = !!last && hrAlert(last.hr, s.thresholds.hr) === 'Dưới ngưỡng';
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
            <p data-testid="session-paused-reason">{s.pausedReason} Cho ngựa đi bộ thả lỏng và đo nhịp tim hồi phục.</p>
          </div>
        </div>
      )}
      {running && low && (
        <Callout tone="danger" icon="warn" testId="session-low-hr" title="Nhịp tim thấp bất thường" style={{ marginBottom: 16 }}>
          Lần đo {last.t}: {last.hr} bpm, thấp hơn ngưỡng {HR_MIN} bpm. Cho ngựa dừng lại và bấm “Báo sự cố cho ngựa này”.
        </Callout>
      )}
      {s.status === 'STOPPED' && (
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
          <SegmentTrack session={s} />
          <Panel title="Diễn biến nhịp tim" sub={`Ngưỡng an toàn: ${HR_MIN}–${s.thresholds.hr} bpm · ${s.thresholds.speed} km/h`}
            right={last ? <span className="ht-mono" style={{ fontSize: 13 }}>Lần cuối {last.t}: <b>{last.hr}</b> bpm · {last.speed} km/h</span> : undefined}>
            <div className="ht-panel__body">
              {s.readings.length ? <HrChart readings={s.readings} recovery={s.recovery} limit={s.thresholds.hr} /> : <p style={{ margin: 0, color: 'var(--muted)' }}>Chưa có lần đo nào.</p>}
            </div>
          </Panel>

          {running && (!segmented || segment) && (
            <Panel title="Nhập chỉ số" sub={USE_BACKEND ? `Vượt ngưỡng trên → báo HLV trưởng (BR_02). Nhịp tim dưới ${HR_MIN - HR_TOLERANCE} bpm → cảnh báo để bạn báo sự cố` : 'Cao hơn hoặc thấp hơn ngưỡng → hệ thống báo HLV trưởng (BR_02)'}>
              <div className="ht-panel__body">
                {segmented && segment
                  ? <SegmentReadingForm key={segment.segmentNo} segment={segment} busy={act.busy} onSubmit={(v) => act.run(() => groomApi.addReading(s, v, actor), `Đã ghi đoạn ${v.segmentNo}.`)} />
                  : <ReadingForm busy={act.busy} onSubmit={(v) => act.run(() => groomApi.addReading(s, v, actor), 'Đã ghi chỉ số.')} />}
              </div>
            </Panel>
          )}
          {paused && (
            <Panel title="Nhịp tim hồi phục" sub="Số đo để HLV tham khảo, không tính vào ba đoạn đường">
              <div className="ht-panel__body"><ReadingForm recovery timed={!segmented} busy={act.busy} onSubmit={(v) => act.run(() => groomApi.addRecovery(s, v, actor), 'Đã lưu nhịp hồi phục.')} /></div>
            </Panel>
          )}

          <Panel title="Bảng chỉ số">
            <div style={{ overflowX: 'auto' }}>
              <table className="ht-table">
                <thead><tr><th>{segmented ? 'Đoạn đường' : 'Thời điểm'}</th><th>Nhịp tim</th><th>Tốc độ</th><th>Ghi chú</th></tr></thead>
                <tbody>
                  {s.readings.map((r, i) => (
                    <tr key={`r${i}`}>
                      <td className="ht-mono">{r.segmentNo ? <>Đoạn {r.segmentNo}<small style={{ display: 'block' }}>{segmentRange({ fromM: r.segmentStartM ?? 0, toM: r.segmentEndM ?? 0 })}</small></> : r.t}</td>
                      <td className="ht-mono" style={issue(r) ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{r.hr} bpm</td>
                      <td className="ht-mono">{r.speed} km/h</td>
                      <td>{issue(r) && <Badge tone="danger" plain>{issue(r)}</Badge>}</td>
                    </tr>
                  ))}
                  {(s.recovery ?? []).map((r, i) => (
                    <tr key={`h${i}`}><td className="ht-mono">{r.t}</td><td className="ht-mono">{r.hr} bpm</td><td>—</td><td><Badge tone={r.exceeded ? 'danger' : 'info'} plain>{r.exceeded ? 'Đo hồi phục: còn vượt ngưỡng' : 'Đo hồi phục'}</Badge></td></tr>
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
                  <button type="button" className="ht-btn ht-btn--primary" data-testid="start-session-btn" disabled={act.busy || s.date !== DEMO_NOW.date || !!horse.trainingLocked || (USE_BACKEND && !s.confirmed)}
                    onClick={() => act.run(() => groomApi.start(s, actor), `Đã bắt đầu phiên ${s.id}.`)}>
                    <Icon name="pulse" size={16} />Bắt đầu phiên
                  </button>
                  {s.date !== DEMO_NOW.date && <small style={{ color: 'var(--muted)' }}>Phiên lịch ngày {s.date} — chỉ bắt đầu đúng ngày.</small>}
                </>
              )}
              {running && (
                <button type="button" className="ht-btn ht-btn--secondary" data-testid="complete-session-btn" disabled={act.busy || !complete} onClick={() => act.run(() => groomApi.complete(s, actor), `Đã kết thúc phiên ${s.id}.`)}>
                  <Icon name="check" size={16} />Kết thúc phiên
                </button>
              )}
              {running && !complete && <small style={{ color: 'var(--muted)' }}>Nhập đủ ba đoạn đường mới kết thúc được phiên.</small>}
              <Link className="ht-btn ht-btn--ghost" to={`${PATH.groom.incidents}?horse=${horse.id}`}><Icon name="alert" size={16} />Báo sự cố cho ngựa này</Link>
              {paused && <small style={{ color: 'var(--muted)' }}>Đang chờ HLV trưởng quyết định — chỉ HLV mới có quyền cho tiếp tục.</small>}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
