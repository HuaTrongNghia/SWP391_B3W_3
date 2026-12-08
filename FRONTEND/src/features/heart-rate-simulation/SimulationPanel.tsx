import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Actor } from '../../api/managerApi';
import type { TrainingSession } from '../../api/trainerApi/types';
import { USE_BACKEND } from '../../api/beClient';
import { useAction } from '../../hooks/useAction';
import { PATH } from '../../routers/routerPath';
import { Icon } from '../../components/ui/Icon';
import { Badge, Callout, Panel, StatCard } from '../../components/ui/Ht';
import { ALERT_EVERY, TRAINER_RESPONSE_MINUTES, alertWasSent, countdownText, groomMayStop, summarize, trainerDeadlineMs, trainingReadings, unseenAlerts } from './engine';
import { GroomStopDialog } from './GroomStopDialog';
import { simulationApi } from './simulationApi';
import { useNow } from './useLivePolling';
import { useSimulation } from './useSimulation';

const metres = (v: number) => `${Math.round(v).toLocaleString('vi-VN')} m`;

export const SimulationPanel: React.FC<{ session: TrainingSession; actor: Actor; onChange: () => void }> = ({ session: s, actor, onChange }) => {
  const sim = useSimulation(s, actor, onChange);
  const act = useAction(onChange);
  const paused = s.status === 'PAUSED_PENDING_TRAINER';
  const running = s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
  const deadline = trainerDeadlineMs(s);
  const now = useNow(deadline !== null);
  const overdue = deadline !== null && now >= deadline;
  const rs = trainingReadings(s);
  const last = rs[rs.length - 1];
  const lastAny = s.readings[s.readings.length - 1];
  const stats = summarize(s);
  const count = s.consecutiveExceedCount ?? 0;
  const recovering = s.recoveryState === 'RECOVERING';
  const recovered = s.recoveryState === 'RECOVERED';
  const sent = alertWasSent(s) || paused;
  const total = s.totalDistanceM ?? 0;
  const covered = s.distanceCoveredM ?? 0;
  const [stopping, setStopping] = useState(false);
  const stopAllowed = typeof s.canGroomStop === 'boolean' ? s.canGroomStop : USE_BACKEND ? null : groomMayStop(s, now);
  const trainerSawAlert = paused && overdue && unseenAlerts(s).length === 0;
  const endBlock = paused ? 'Phiên đang chờ HLV quyết định.' : recovering ? 'Ngựa đang hồi phục.' : !rs.length ? 'Chưa có số đo.' : '';

  return (
    <Panel title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>Theo dõi nhịp tim trực tiếp <Badge tone="demo">MÔ PHỎNG</Badge></span>}
      sub={`Số đo tự sinh mỗi 1,8 giây. Vượt ngưỡng ${ALERT_EVERY} lần liên tiếp → tự tạm dừng và báo HLV trưởng.`}
      right={<span className="ht-mono" data-testid="sim-exceed-count" style={{ fontSize: 13, color: count ? 'var(--danger)' : 'var(--muted)' }}>Vượt liên tiếp <b>{count}</b>/{ALERT_EVERY}</span>}>
      <div className="ht-panel__body" data-testid="sim-panel" style={{ display: 'grid', gap: 16 }}>
        {(sim.error || act.error) && <Callout tone="danger">{sim.error || act.error}</Callout>}

        <div className="ht-stats" style={{ marginBottom: 0 }}>
          <StatCard icon="heart" tone="danger" value={<span data-testid="sim-current-hr">{lastAny?.hr ?? '—'}</span>} unit="bpm" label="Nhịp tim hiện tại" alert={!!lastAny?.exceeded} meta={lastAny?.recovery ? 'Hồi phục' : undefined} />
          <StatCard icon="pulse" tone="info" value={rs.length ? stats.avgHeartRate : '—'} unit="bpm" label="Nhịp tim trung bình" meta={rs.length ? `Max ${stats.maxHeartRate}` : undefined} />
          <StatCard icon="trend" tone="brand" value={last?.speed ?? '—'} unit="km/h" label="Tốc độ hiện tại" meta={paused ? 'Ngựa đang đứng' : rs.length ? `TB ${stats.avgSpeed}` : undefined} />
          <StatCard icon="chart" tone="gold" value={<span data-testid="sim-distance">{metres(covered)}</span>} label={`Quãng đường / ${metres(total)}`} meta={paused ? 'Tạm dừng · ngừng đếm' : `${rs.length} số đo`} />
        </div>

        {paused && deadline !== null && (
          <Callout tone={overdue ? 'danger' : 'info'} icon="clock" testId="sim-trainer-wait" title={overdue ? 'HLV chưa phản hồi' : 'Đang chờ HLV trưởng'}>
            {!overdue
              ? <>Ngựa đứng lại chờ HLV quyết định. HLV cần xác nhận cảnh báo trong <b className="ht-mono" data-testid="sim-countdown">{countdownText(deadline - now)}</b>. Nhịp tim vẫn được đo và gửi cho HLV theo dõi.</>
              : trainerSawAlert
                ? <span data-testid="sim-trainer-acknowledged">HLV đã nhận cảnh báo, đang chờ HLV quyết định điều chỉnh giáo án hoặc gửi bác sĩ.</span>
                : stopAllowed === null
                  ? <>Đã quá {TRAINER_RESPONSE_MINUTES} phút. Bấm “Báo sự cố cho bác sĩ” — hệ thống gửi thẳng ca cho bác sĩ thú y kèm nhịp tim và tốc độ lúc vượt ngưỡng.</>
                  : <>Đã quá {TRAINER_RESPONSE_MINUTES} phút HLV chưa xác nhận cảnh báo. Bạn được dừng phiên và gửi ca cho bác sĩ thú y.</>}
          </Callout>
        )}
        {recovering && <Callout tone="info" icon="pulse" testId="sim-recovering" title="Đang hồi phục">Cho ngựa đi bộ thả lỏng. Nhịp tim về khoảng an toàn thì hệ thống ghi nhận hồi phục.</Callout>}
        {recovered && (
          <Callout tone="success" icon="check" testId="sim-recovered" title={`Đã hồi phục${s.recoveryDurationSeconds ? ` sau ${s.recoveryDurationSeconds} giây` : ''}`}>
            {sent ? 'Đã báo HLV trưởng — chờ HLV quyết định cho tập tiếp hay dừng.' : 'Chưa phải báo HLV. Bạn có thể cho ngựa tập tiếp.'}
          </Callout>
        )}
        {running && sim.distanceDone && !s.recoveryState && <Callout tone="success" icon="check" testId="sim-distance-done" title="Đã đủ quãng đường">Bấm “Kết thúc phiên” để lưu tổng hợp buổi tập.</Callout>}

        {(running || paused) && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="ht-btn ht-btn--secondary" data-testid="sim-demo-exceed" disabled={sim.exceeding || !!s.recoveryState || (running && sim.distanceDone)} onClick={sim.demoExceed}>
              <Icon name="warn" size={16} />Demo vượt ngưỡng
            </button>
            <button type="button" className="ht-btn ht-btn--secondary" data-testid="sim-demo-recovery" disabled={act.busy || !!s.recoveryState} onClick={() => act.run(sim.demoRecovery, 'Bắt đầu theo dõi hồi phục.')}>
              <Icon name="refresh" size={16} />Demo hồi phục
            </button>
            {recovered && running && !sent && (
              <button type="button" className="ht-btn ht-btn--primary" data-testid="sim-resume" disabled={act.busy} onClick={() => act.run(sim.resumeTraining, 'Ngựa tiếp tục tập.')}>
                <Icon name="pulse" size={16} />Tiếp tục tập
              </button>
            )}
            {paused && stopAllowed === true && (
              <button type="button" className="ht-btn ht-btn--danger" data-testid="sim-groom-stop" disabled={act.busy} onClick={() => setStopping(true)}>
                <Icon name="alert" size={16} />Dừng phiên & gửi bác sĩ
              </button>
            )}
            {paused && overdue && stopAllowed === null && !trainerSawAlert && (
              <Link className="ht-btn ht-btn--primary" data-testid="sim-report-vet" to={`${PATH.groom.incidents}?horse=${s.horseId}`}><Icon name="alert" size={16} />Báo sự cố cho bác sĩ</Link>
            )}
            <button type="button" className="ht-btn ht-btn--ghost" data-testid="sim-end" disabled={act.busy || !!endBlock} title={endBlock || undefined}
              onClick={() => act.run(() => simulationApi.finish(s, actor), `Đã kết thúc phiên ${s.id}.`)}>
              <Icon name="check" size={16} />Kết thúc phiên
            </button>
          </div>
        )}
        {endBlock && (running || paused) && rs.length > 0 && <small data-testid="sim-end-blocked" style={{ color: 'var(--muted)' }}>Chưa kết thúc được: {endBlock}</small>}
      </div>
      {stopping && <GroomStopDialog session={s} actor={actor} onClose={() => setStopping(false)} onDone={() => { setStopping(false); onChange(); }} onRefresh={onChange} />}
    </Panel>
  );
};
