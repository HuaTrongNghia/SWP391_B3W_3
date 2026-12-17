import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ownerApi } from '../../api/ownerApi';
import { useActor } from '../../auth/AuthContext';
import { LoadState } from '../../components/trainer/TrainerParts';
import { BackButton, Badge, Callout, PageHeader, Panel } from '../../components/ui/Ht';
import { Icon } from '../../components/ui/Icon';
import { useFetch } from '../../hooks/useFetch';
import { PATH } from '../../routers/routerPath';
import { HorsePhoto } from '../horse-photo';
import { RegistrationRecord } from './RegistrationRecord';
import { canResubmit, REGISTRATION_STATUS, registrationSummary, rejectReason } from './status';

export const OwnerRegistrationDetail: React.FC = () => {
  const { id = '' } = useParams();
  const actor = useActor();
  const { data: reg, loading, error, reload } = useFetch(() => ownerApi.getMyRegistration(id, actor), [id, actor]);
  if (!reg) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const [label, tone] = REGISTRATION_STATUS[reg.status];
  const reason = reg.status === 'Rejected' ? rejectReason(reg) : undefined;

  return (
    <div className="ht ht-page">
      <PageHeader crumbs={<BackButton fallback={PATH.owner.registrations} />} title={reg.horse.name} sub={registrationSummary(reg)} badge={<Badge tone={tone}>{label}</Badge>}
        actions={canResubmit(reg) ? <Link className="ht-btn ht-btn--primary" data-testid="registration-resubmit" to={`${PATH.owner.registrationCreate}?from=${reg.id}`}><Icon name="refresh" size={16} />Bổ sung & nộp lại</Link> : undefined} />
      <div className="ht-cols">
        <div>
          {reg.status === 'Pending' && <Callout tone="info" testId="registration-pending">Quản lý CLB đang kiểm tra hồ sơ. Sau khi được duyệt và cấp chuồng, trang này sẽ có thêm huấn luyện, sức khỏe và chi phí của ngựa.</Callout>}
          {reg.status === 'Rejected' && <Callout tone="danger" title="Lý do từ chối" testId="registration-rejected">{reason || 'Quản lý CLB không ghi lý do.'}</Callout>}
          <RegistrationRecord reg={reg} onChanged={reload} />
        </div>
        <div>
          <Panel as="h3" title="Thông tin ngựa">
            <div className="ht-panel__body" style={{ display: 'grid', gap: 14 }}>
              <HorsePhoto horse={{ id: String(reg.beId ?? reg.id), name: reg.horse.name, photoUrl: reg.horse.photoUrl, photoInitial: reg.horse.photoInitial }} size={88} />
              <dl className="ht-kv">
                <dt>Giống</dt><dd>{reg.horse.breed}</dd>
                <dt>Giới tính</dt><dd>{reg.horse.sex === '♂' ? 'Đực' : 'Cái'}</dd>
                <dt>Tuổi</dt><dd>{reg.horse.age}</dd>
                <dt>Màu lông</dt><dd>{reg.horseExtra.color}</dd>
                <dt>Chiều cao</dt><dd>{reg.horseExtra.height}</dd>
                <dt>Cân nặng</dt><dd>{reg.horseExtra.weight ? `${Number(reg.horseExtra.weight).toLocaleString('vi-VN')} kg` : '—'}</dd>
                <dt>Chuồng</dt><dd>Chưa cấp chuồng</dd>
                <dt>Chủ sở hữu</dt><dd>{reg.owner.fullName}</dd>
              </dl>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
