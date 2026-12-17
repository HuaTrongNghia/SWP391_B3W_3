import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext';
import { Icon } from '../../../components/ui/Icon';
import { PageHeader } from '../../../components/ui/Ht';
import { PATH } from '../../../routers/routerPath';
import { AvatarCard } from './AvatarCard';
import { ProfileDetails } from './ProfileSections';

export const MyProfile: React.FC = () => {
  const { user, updateUser } = useAuth();
  if (!user) return null;

  return (
    <div className="ht ht-page">
      <PageHeader
        crumbs={<>Tài khoản <Icon name="chev" size={14} /><b>Hồ sơ cá nhân</b></>}
        title="Hồ sơ cá nhân"
        sub="Thông tin tài khoản và ảnh đại diện của bạn trong hệ thống HorseTrack."
        actions={<Link className="ht-btn ht-btn--primary" data-testid="profile-change-password" to={PATH.changePassword}><Icon name="key" size={16} />Đổi mật khẩu</Link>}
      />
      <div className="ht-profile-layout">
        <AvatarCard user={user} onUpdated={updateUser} />
        <ProfileDetails user={user} onUpdated={updateUser} />
      </div>
    </div>
  );
};
