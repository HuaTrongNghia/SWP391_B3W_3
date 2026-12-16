import React, { useMemo, useState } from 'react';
import type { ManagedUser } from '../../../api/managerApi';
import { Icon } from '../../../components/ui/Icon';
import { Avatar, Badge, Panel } from '../../../components/ui/Ht';
import { ROLE_LABEL } from '../../../components/layout/nav';
import { useDebounce } from '../../../hooks/useDebounce';

type Role = ManagedUser['role'];
export type UserAction = 'lock' | 'unlock' | 'assign' | 'resend' | 'service' | 'email' | 'delete';
const ROLES = Object.keys(ROLE_LABEL) as Role[];

export const UserTable: React.FC<{ users: ManagedUser[]; meId?: string; onAction: (kind: UserAction, u: ManagedUser) => void; showService?: boolean }> = ({ users, meId, onAction, showService }) => {
  const [q, setQ] = useState('');
  const query = useDebounce(q);
  const [roleF, setRoleF] = useState('');
  const [stF, setStF] = useState('');
  const list = useMemo(() => users.filter((u) =>
    (u.fullName + u.username + u.email).toLowerCase().includes(query.trim().toLowerCase()) &&
    (!roleF || u.role === roleF) && (!stF || (stF === 'PENDING' ? u.emailConfirmed === false : u.status === stF))), [users, query, roleF, stF]);

  return (
    <Panel headStyle={{ paddingBottom: 16, justifyContent: 'flex-start', flexWrap: 'wrap' }} right={<>
      <div className="ht-search-input"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, tên đăng nhập, email…" aria-label="Tìm người dùng" /></div>
      <select className="ht-select" value={roleF} onChange={(e) => setRoleF(e.target.value)} aria-label="Lọc vai trò">
        <option value="">Tất cả vai trò</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
      </select>
      <select className="ht-select" value={stF} onChange={(e) => setStF(e.target.value)} aria-label="Lọc trạng thái">
        <option value="">Mọi trạng thái</option><option value="ACTIVE">Hoạt động</option><option value="PENDING">Chờ xác nhận email</option><option value="LOCKED">Bị khóa</option>
      </select>
    </>}>
      <div className="ht-table-scroll">
        <table className="ht-table">
          <thead><tr><th>Người dùng</th><th>Tên đăng nhập</th><th>Vai trò</th><th>Trạng thái</th><th style={{ textAlign: 'right' }}>Thao tác</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', whiteSpace: 'nowrap' }}>
                    <Avatar name={u.fullName} src={u.avatarUrl} size={32} muted={u.status === 'LOCKED' && !u.avatarUrl} />
                    <span><span className="strong">{u.fullName}</span><span className="sub">{u.email}</span></span>
                  </div>
                </td>
                <td className="mono">{u.username}</td>
                <td><Badge tone="brand" plain>{ROLE_LABEL[u.role]}</Badge></td>
                <td>
                  {u.status === 'ACTIVE' && u.emailConfirmed === false
                    ? <><span data-testid={`pending-confirm-${u.username}`}><Badge tone="warning">Chờ xác nhận email</Badge></span><span className="sub">Chưa nhận việc được</span></>
                    : u.status === 'ACTIVE' ? <Badge tone="success">Hoạt động</Badge> : <><Badge tone="neutral">Bị khóa</Badge><span className="sub">{u.lockReason}</span></>}
                  {u.serviceSuspended && <span className="sub" style={{ color: 'var(--danger-ink)', fontWeight: 600 }}>Dịch vụ đình chỉ</span>}
                </td>
                <td>
                  <div data-testid={`user-actions-${u.username}`} style={{ display: 'grid', gridTemplateColumns: '104px 156px', gap: 8, justifyContent: 'end', alignItems: 'center' }}>
                    {u.id === meId ? <span style={{ gridColumn: '1 / -1', fontSize: 12, color: 'var(--muted)', textAlign: 'right' }}>Tài khoản của bạn</span> : <>
                      {u.status === 'ACTIVE'
                        ? <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" style={{ width: '100%', justifyContent: 'center' }} onClick={() => onAction('lock', u)}><Icon name="lock" />Khóa</button>
                        : <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" style={{ width: '100%', justifyContent: 'center' }} onClick={() => onAction('unlock', u)}><Icon name="unlock" />Mở khóa</button>}
                      <div style={{ display: 'flex', justifyContent: 'flex-start', flexWrap: 'wrap', gap: 6 }}>
                        {u.canResendConfirmation && <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" style={{ width: '100%', justifyContent: 'center' }} data-testid={`resend-confirm-${u.username}`} onClick={() => onAction('resend', u)}><Icon name="mail" />Gửi lại mail</button>}
                        {u.canChangeEmail && <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" style={{ width: '100%', justifyContent: 'center' }} data-testid={`change-email-${u.username}`} onClick={() => onAction('email', u)}><Icon name="at" />Sửa email</button>}
                        {u.canDelete && <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid={`delete-user-${u.username}`} style={{ width: '100%', justifyContent: 'center', color: 'var(--danger-ink)' }} onClick={() => onAction('delete', u)}><Icon name="x" />Xóa</button>}
                        {(u.role === 'Groom' || u.role === 'HeadTrainer') && u.status === 'ACTIVE' && u.emailConfirmed !== false && <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" style={{ width: '100%', justifyContent: 'center' }} data-testid={`assign-${u.username}`} onClick={() => onAction('assign', u)}><Icon name="stable" />{u.role === 'HeadTrainer' ? 'Phân công ngựa' : 'Phân khu'}</button>}
                        {showService && u.role === 'HorseOwner' && u.beId && <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" style={{ width: '100%', justifyContent: 'center' }} data-testid={`owner-service-${u.username}`} onClick={() => onAction('service', u)}><Icon name="card" />Dịch vụ</button>}
                      </div>
                    </>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length === 0 && <div className="ht-empty">Không có người dùng phù hợp.</div>}
    </Panel>
  );
};
