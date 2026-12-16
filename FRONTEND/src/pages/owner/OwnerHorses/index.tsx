import React from 'react';
import { Link } from 'react-router-dom';
import { ownerApi } from '../../../api/ownerApi';
import { useActor } from '../../../auth/AuthContext';
import { useFetch } from '../../../hooks/useFetch';
import { HorsePhoto } from '../../../features/horse-photo';
import { PATH, toPath } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Callout, money, PageHeader } from '../../../components/ui/Ht';
import { HorseBadges, LoadState } from '../../../components/trainer/TrainerParts';
import { ProtocolBadge } from '../../../components/vet/VetParts';
import { HorseStaffRows } from '../../../features/horse-staff';
import { RACE_FLOW_V2 } from '../../../features/tournament-registration';
import type { ProposalStatus } from '../../../api/trainerApi';
import { HorseDeletionRequests } from '../../../features/horse-deletion';

const OWNER_TODO: Partial<Record<ProposalStatus, string>> = {
  WAITING_OWNER: 'chờ bạn đồng ý tham gia', OWNER_REVIEW: 'HLV từ chối, chờ bạn quyết định', WAITING_PAYMENT: 'đã đạt khám, chờ nộp lệ phí',
};

export const OwnerHorses: React.FC = () => {
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => ownerApi.getMyHorses(actor), [actor]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const late = data.openInvoices.filter((x) => x.due.group === 'OVERDUE' || x.due.group === 'SUSPENDED');
  const suspended = data.openInvoices.find((x) => x.due.group === 'SUSPENDED');

  return (
    <div className="ht ht-page">
      <PageHeader title="Ngựa của tôi" sub={`${data.horses.length} ngựa thuộc sở hữu của ${actor.name}`} />

      {suspended && (
        <div className="ht-banner" role="alert">
          <Icon name="lock" />
          <div><b>Dịch vụ đang bị đình chỉ — hóa đơn <span className="ht-mono">{suspended.invoice.id}</span> quá hạn {suspended.due.overdueDays} ngày.</b>
            <p>Thanh toán đủ nợ, phí phạt và phí kích hoạt lại; Quản lý CLB xác nhận rồi mới mở lại dịch vụ.</p></div>
          <Link className="ht-more" to={toPath(PATH.owner.invoice, { id: suspended.invoice.id })}>Xem hóa đơn <Icon name="arrow" /></Link>
        </div>
      )}
      {data.racesToAct.length > 0 && (
        <Callout tone="info" icon="trend" testId="owner-races-to-act" title={`${data.racesToAct.length} đề xuất thi đấu chờ bạn xử lý`} style={{ marginBottom: 16 }}>
          {data.racesToAct.map((p) => `${p.horseName}: ${OWNER_TODO[p.status] ?? 'chờ bạn trả lời'}`).join(' · ')}. <Link to={RACE_FLOW_V2 ? PATH.owner.raceEntries : PATH.owner.races}>Xem và xử lý →</Link>
        </Callout>
      )}
      {!suspended && late.length > 0 && (
        <Callout tone="danger" icon="alarm" title={`${late.length} hóa đơn quá hạn`} style={{ marginBottom: 16 }}>
          Tổng phải trả {money(late.reduce((s, x) => s + x.due.total, 0))}. Quá 10 ngày áp dụng phí phạt; đạt 25 ngày có thể bị đình chỉ dịch vụ. <Link to={PATH.owner.invoices}>Thanh toán →</Link>
        </Callout>
      )}

      <div className="ht-owner-horses">
        {data.horses.map(({ horse: h, plan, protocol, stats }) => (
          <Link key={h.id} className="ht-horse-card" to={toPath(PATH.owner.horse, { id: h.id })}>
            <div className="ht-horse-card__head">
              <HorsePhoto horse={h} className="ht-horse-card__avatar" />
              <div><b>{h.name}</b><small>{h.breed} · {h.sex === '♂' ? 'Đực' : 'Cái'} · {h.age} tuổi · chuồng {h.stall}</small></div>
            </div>
            <HorseBadges horse={h} compact />
            <dl className="ht-kv">
              <HorseStaffRows horse={h} />
              <dt>Huấn luyện</dt><dd>{h.trainingLocked ? <Badge tone="danger" plain>Tạm khóa bởi bác sĩ</Badge> : plan ? <>{plan.name}{plan.status === 'PAUSED' && <> <Badge tone="warning" plain>Tạm dừng</Badge></>}</> : 'Chưa có giáo án'}</dd>
              <dt>Điều trị</dt><dd>{protocol ? <ProtocolBadge state={protocol.state} /> : 'Không có'}</dd>
              <dt>Thành tích</dt><dd>{stats.starts ? <>{stats.starts} lần đua · {stats.wins} thắng · {stats.top3} top 3</> : 'Chưa thi đấu'}</dd>
            </dl>
            <span className="ht-more">Xem hồ sơ <Icon name="arrow" /></span>
          </Link>
        ))}
        {data.horses.length === 0 && <div className="ht-empty">Bạn chưa có ngựa nào được duyệt.</div>}
      </div>
      <div style={{ marginTop: 16 }}><HorseDeletionRequests onChanged={reload} /></div>
    </div>
  );
};
