import React from 'react';
import { Badge, Panel } from '../../../components/ui/Ht';
import type { PlannedMealRow } from './usePlannedMeals';

export const PlannedMeals: React.FC<{ rows: PlannedMealRow[]; day: string }> = ({ rows, day }) => {
  if (rows.length === 0) return null;
  return (
    <div style={{ marginTop: 24 }} data-testid="planned-meals">
      <Panel title="Bữa ăn theo thực đơn chưa giao việc" sub={`Ngày ${day} · chỉ để xem. Kho cấp thức ăn xong thì bữa ăn chuyển thành công việc ở trên.`}>
        <div style={{ overflowX: 'auto' }}>
          <table className="ht-table">
            <thead><tr><th>Giờ</th><th>Ngựa · chuồng</th><th>Khẩu phần</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} data-testid={`planned-meal-${r.key}`}>
                  <td><span className="strong">{r.meal}</span><span className="sub mono">{r.time}</span></td>
                  <td><span className="strong">{r.horse}</span><span className="sub mono">{r.stall} · thực đơn #{r.planId}</span></td>
                  <td>{r.diet}{r.medical && <span className="sub" style={{ color: 'var(--danger-ink)' }}>Khẩu phần y tế</span>}</td>
                  <td>{r.status === 'EXPIRED'
                    ? <Badge tone="neutral" plain>Đã hết thời hạn thực hiện</Badge>
                    : <Badge tone="warning" plain>Kho chưa cấp cho ngày này</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
};
