import React, { useEffect } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { Badge, Callout, Loading, PageHeader, Panel, StatCard } from '../../components/ui/Ht';
import { activeUsersApi } from './activeUsersApi';
import { DEVICE_TEXT, REFRESH_MS, ROLE_TEXT, ago, stamp } from './logic';

export const ActiveUsers: React.FC = () => {
  const { data, loading, error, reload } = useFetch(activeUsersApi.current);

  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) reload(); }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [reload]);

  return (
    <div className="ht ht-page">
      <PageHeader title="Đang truy cập" sub="Ai đang mở hệ thống, trên thiết bị nào. Trang tự cập nhật mỗi 15 giây."
        actions={<button type="button" className="ht-btn ht-btn--secondary" onClick={reload} disabled={loading} data-testid="active-users-refresh">Cập nhật ngay</button>} />
      {error && <Callout tone="danger" style={{ marginBottom: 16 }}><span data-testid="active-users-error">{error}</span></Callout>}
      {!data && loading && <Loading />}
      {data && (
        <>
          <div className="ht-stats" data-testid="active-users-stats">
            <StatCard icon="users" tone="brand" value={<span data-testid="active-users-online">{data.onlineUsers}</span>} label="Người đang truy cập" />
            <StatCard icon="pulse" tone="info" value={<span data-testid="active-users-devices">{data.onlineDevices}</span>} label="Thiết bị đang truy cập" />
            <StatCard icon="usercircle" tone="gold" value={<span data-testid="active-users-total">{data.totalUsers}</span>} label="Tổng số tài khoản" />
          </div>
          <Panel title="Thiết bị đang truy cập" sub={`Thiết bị có kết nối trong ${data.onlineWindowMinutes} phút gần đây. Mỗi trình duyệt tính là một thiết bị.`}>
            <div style={{ overflowX: 'auto' }}>
              <table className="ht-table" data-testid="active-devices-table">
                <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Thiết bị</th><th>Vào lúc</th><th>Kết nối gần nhất</th></tr></thead>
                <tbody>
                  {data.devices.map((d, i) => (
                    <tr key={`${d.username}-${d.connectedAt}-${i}`}>
                      <td><span className="strong">{d.fullName}</span><span className="sub">{d.username}</span></td>
                      <td>{ROLE_TEXT[d.roleName] ?? d.roleName}</td>
                      <td><span className="strong">{DEVICE_TEXT[d.deviceType] ?? DEVICE_TEXT.UNKNOWN}</span><span className="sub">{d.browser} · {d.os}</span></td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{stamp(d.connectedAt)}</td>
                      <td><Badge tone="success">{ago(d.lastSeenAt)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.devices.length === 0 && <div className="ht-empty" data-testid="active-devices-empty">Chưa có thiết bị nào đang truy cập.</div>}
          </Panel>
          <div style={{ marginTop: 24 }}>
            <Panel title="Hoạt động gần nhất của từng tài khoản" sub={`Đếm thiết bị từ ${stamp(data.trackingSince)}, lúc máy chủ khởi động.`}>
              <div style={{ overflowX: 'auto' }}>
                <table className="ht-table" data-testid="user-activity-table">
                  <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Hoạt động gần nhất</th></tr></thead>
                  <tbody>
                    {data.users.map((u) => (
                      <tr key={u.userId} data-testid={`user-activity-${u.username}`}>
                        <td><span className="strong">{u.fullName}</span><span className="sub">{u.username}</span></td>
                        <td>{ROLE_TEXT[u.roleName] ?? u.roleName}</td>
                        <td>{u.onlineDevices > 0 ? <Badge tone="success">Đang truy cập · {u.onlineDevices} thiết bị</Badge> : <Badge tone="neutral">Không truy cập</Badge>}</td>
                        <td>{ago(u.lastActiveAt)}{u.lastActiveAt && <span className="sub">{stamp(u.lastActiveAt)}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
};
