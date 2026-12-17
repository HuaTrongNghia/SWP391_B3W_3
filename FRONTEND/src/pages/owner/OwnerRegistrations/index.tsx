import React from 'react';
import { Link } from 'react-router-dom';
import { ownerApi } from '../../../api/ownerApi';
import { useActor } from '../../../auth/AuthContext';
import { useFetch } from '../../../hooks/useFetch';
import { PATH } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { Badge, PageHeader, Panel } from '../../../components/ui/Ht';
import { LoadState } from '../../../components/trainer/TrainerParts';
import { REGISTRATION_STATUS, registrationDetailPath, registrationSummary } from '../../../features/registration-detail';

export const OwnerRegistrations: React.FC = () => {
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => ownerApi.getMyRegistrations(actor), [actor]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  return (
    <div className="ht ht-page">
      <PageHeader title="Đăng ký ngựa mới" sub="Gửi hồ sơ ngựa và giấy tờ — Quản lý CLB kiểm tra giấy tờ rồi duyệt hoặc từ chối"
        actions={<Link className="ht-btn ht-btn--primary" to={PATH.owner.registrationCreate}><Icon name="file" size={16} />Tạo hồ sơ mới</Link>} />
      <div style={{ display: 'grid', gap: 16 }}>
        {data.map((r) => (
          <div key={r.id} data-testid={`registration-row-${r.id}`}>
            <Panel title={<>{r.horse.name} · <span className="ht-mono">{r.id}</span></>} sub={`${registrationSummary(r)} · gửi ${r.submittedAt}`} headStyle={{ flexWrap: 'wrap', paddingBottom: 'var(--space-5)' }}
              right={(
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Badge tone={REGISTRATION_STATUS[r.status][1]}>{REGISTRATION_STATUS[r.status][0]}</Badge>
                  <Link className="ht-btn ht-btn--secondary ht-btn--sm" data-testid={`registration-detail-${r.id}`} aria-label={`Xem chi tiết ${r.horse.name}`} to={registrationDetailPath(r)}>Xem chi tiết<Icon name="arrow" size={14} /></Link>
                </div>
              )} />
          </div>
        ))}
        {data.length === 0 && <div className="ht-empty">Bạn chưa gửi hồ sơ nào.</div>}
      </div>
    </div>
  );
};
