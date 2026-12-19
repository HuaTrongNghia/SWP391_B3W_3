import React from 'react';
import type { Actor } from '../../api/managerApi';
import type { AlertStatus, TrainingSession } from '../../api/trainerApi/types';
import { useAction } from '../../hooks/useAction';
import { Icon } from '../../components/ui/Icon';
import { Badge, Callout, Panel } from '../../components/ui/Ht';
import { TRAINER_RESPONSE_MINUTES, countdownText, trainerDeadlineMs, unseenAlerts } from './engine';
import { simulationApi } from './simulationApi';
import { useNow } from './useLivePolling';

const STATUS: Record<AlertStatus, [string, 'danger' | 'warning' | 'neutral']> = { UNSEEN: ['Chưa xem', 'danger'], ACKNOWLEDGED: ['Đã nhận', 'warning'], RESOLVED: ['Đã xử lý', 'neutral'] };

export const TrainerAlertPanel: React.FC<{ session: TrainingSession; actor: Actor; onChange: () => void }> = ({ session: s, actor, onChange }) => {
  const act = useAction(onChange);
  const alerts = s.trainingAlerts ?? [];
  const unseen = unseenAlerts(s).length;
  const deadline = trainerDeadlineMs(s);
  const now = useNow(deadline !== null);
  if (!alerts.length) return null;
  return (
    <Panel title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>Cảnh báo nhịp tim <Badge tone="demo">MÔ PHỎNG</Badge></span>}
      sub="Mã phu gửi cảnh báo khi ngựa vượt ngưỡng liên tiếp. Xác nhận đã nhận rồi mới chọn hướng xử lý."
      right={unseen ? <Badge tone="danger">{unseen} chưa xem</Badge> : undefined}>
      <div className="ht-panel__body" data-testid="alert-panel" style={{ display: 'grid', gap: 12 }}>
        {act.error && <Callout tone="danger">{act.error}</Callout>}
        {deadline !== null && (
          <Callout tone={now >= deadline ? 'danger' : 'info'} icon="clock" testId="alert-deadline">
            {now >= deadline
              ? `Đã quá ${TRAINER_RESPONSE_MINUTES} phút — Mã phu có thể báo sự cố thẳng cho bác sĩ thú y.`
              : <>Còn <b className="ht-mono">{countdownText(deadline - now)}</b> để phản hồi trước khi Mã phu chuyển ca cho bác sĩ.</>}
          </Callout>
        )}
        <div className="ht-table-scroll">
          <table className="ht-table">
            <thead><tr><th>Lần vượt</th><th>Nhịp tim</th><th>Tốc độ</th><th>Lúc</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id} data-testid={`alert-${a.id}`}>
                  <td className="ht-mono">Lần thứ {a.count}</td>
                  <td className="ht-mono" style={{ color: 'var(--danger)', fontWeight: 700 }}>{a.hr} bpm</td>
                  <td className="ht-mono">{a.speed} km/h</td>
                  <td className="ht-mono">{a.at || '—'}</td>
                  <td><Badge tone={STATUS[a.status][1]} plain>{STATUS[a.status][0]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {unseen > 0 && s.status !== 'STOPPED' && (
          <button type="button" className="ht-btn ht-btn--primary" data-testid="alert-acknowledge" disabled={act.busy} style={{ justifySelf: 'start' }}
            onClick={() => act.run(() => simulationApi.acknowledge(s, actor), 'Đã xác nhận nhận cảnh báo.')}>
            <Icon name="check" size={16} />Đã nhận cảnh báo
          </button>
        )}
      </div>
    </Panel>
  );
};
