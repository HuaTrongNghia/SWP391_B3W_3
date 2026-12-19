import React from 'react';
import type { Protocol, Supplement } from '../../api/vetApi/types';
import { Badge } from '../../components/ui/Ht';
import { SUPPLEMENT_LABEL, supplementPhaseText } from './supplementState';

interface Props { protocol: Protocol; rows: Supplement[]; action: (s: Supplement) => React.ReactNode }

export const SupplementTable: React.FC<Props> = ({ protocol, rows, action }) => (
  <div className="ht-table-scroll">
    <table className="ht-table" data-testid="supplement-table">
      <thead><tr><th>Thuốc bổ sung</th><th className="num">Số lượng</th><th>Lý do &amp; phản hồi</th><th>Trạng thái</th><th aria-label="Thao tác" /></tr></thead>
      <tbody>
        {rows.map((s) => {
          const [label, tone] = SUPPLEMENT_LABEL[s.status] ?? [s.status, 'neutral'];
          return (
            <tr key={s.holdId} data-testid={`supplement-row-${s.holdId}`}>
              <td><span className="strong">{s.name}</span><span className="sub">{supplementPhaseText(protocol, s)}</span>{s.dosage && <span className="sub">Liều: {s.dosage}</span>}</td>
              <td className="num">{s.need} {s.unit}</td>
              <td style={{ fontSize: 13 }}>{s.reason || '—'}{s.reviewNote && <span className="sub">Kho: {s.reviewNote}</span>}</td>
              <td><Badge tone={tone}>{label}</Badge></td>
              <td style={{ textAlign: 'right' }}>{action(s)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
