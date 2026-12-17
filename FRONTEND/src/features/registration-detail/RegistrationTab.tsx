import React from 'react';
import { ownerApi } from '../../api/ownerApi';
import { useActor } from '../../auth/AuthContext';
import { LoadState } from '../../components/trainer/TrainerParts';
import { useFetch } from '../../hooks/useFetch';
import { RegistrationRecord } from './RegistrationRecord';

export const RegistrationTab: React.FC<{ horseId: string }> = ({ horseId }) => {
  const actor = useActor();
  const { data, loading, error, reload } = useFetch(() => ownerApi.getMyRegistrations(actor), [actor]);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const reg = data.find((r) => r.horseId === horseId);
  if (!reg) return <div className="ht-empty" data-testid="registration-none">Ngựa này không có hồ sơ đăng ký trên hệ thống.</div>;
  return <div style={{ display: 'grid', gap: 24 }}><RegistrationRecord reg={reg} onChanged={reload} /></div>;
};
