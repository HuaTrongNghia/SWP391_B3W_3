import React, { useState } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { Icon } from '../../components/ui/Icon';
import { Badge, Callout, Panel } from '../../components/ui/Ht';
import { DELETION_STATUS_LABEL, horseDeletionApi, stamp, type DeletionFilter, type DeletionRequest } from './horseDeletionApi';
import { ReasonDialog } from './ReasonDialog';

const FILTERS: [DeletionFilter, string][] = [['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Bị từ chối'], ['ALL', 'Tất cả']];
const PAGE_SIZE = 10;

type Decision = { row: DeletionRequest; kind: 'approve' | 'reject' };

export const HorseDeletionRequests: React.FC<{ canDecide?: boolean; onChanged?: () => void }> = ({ canDecide, onChanged }) => {
  const [status, setStatus] = useState<DeletionFilter>('PENDING');
  const [page, setPage] = useState(0);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const { data, loading, error, reload } = useFetch(() => horseDeletionApi.list(status, page, PAGE_SIZE), [status, page]);
  const rows = data?.content ?? [];
  const pick = (value: DeletionFilter) => { setStatus(value); setPage(0); };
  const done = () => { setDeciding(null); reload(); onChanged?.(); };

  return (
    <Panel id="horse-deletion-requests" title="Yêu cầu xóa ngựa"
      sub={canDecide ? 'Duyệt thì ngựa rời danh sách vận hành, chuồng chuyển sang cần dọn. Lịch sử hóa đơn, y tế và nhật ký được giữ.' : 'Yêu cầu bạn đã gửi và kết quả xử lý của Quản lý CLB.'}
      right={(
        <select className="ht-select" data-testid="horse-deletion-filter" aria-label="Lọc trạng thái yêu cầu xóa" value={status} onChange={(e) => pick(e.target.value as DeletionFilter)}>
          {FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      )}>
      {error && <div className="ht-panel__body"><Callout tone="danger">{error}</Callout></div>}
      <div style={{ overflowX: 'auto' }}>
        <table className="ht-table" data-testid="horse-deletion-table">
          <thead><tr><th>Ngựa</th><th>Lý do của chủ ngựa</th><th>Trạng thái</th><th>Ghi chú xử lý</th>{canDecide && <th aria-label="Thao tác" />}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.requestId} data-testid={`horse-deletion-row-${r.requestId}`}>
                <td className="strong">{r.horseName}<span className="sub ht-mono">#{r.requestId} · {stamp(r.requestedAt)}</span></td>
                <td style={{ maxWidth: 320, whiteSpace: 'pre-wrap' }}>{r.reason}</td>
                <td><Badge tone={DELETION_STATUS_LABEL[r.status]?.[1] ?? 'warning'}>{DELETION_STATUS_LABEL[r.status]?.[0] ?? r.status}</Badge>{r.decidedAt && <span className="sub ht-mono">{stamp(r.decidedAt)}</span>}</td>
                <td style={{ maxWidth: 280 }}>{r.decisionNote || '—'}</td>
                {canDecide && (
                  <td className="num">
                    {r.status === 'PENDING' && (
                      <span style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="ht-btn ht-btn--primary ht-btn--sm" data-testid={`horse-deletion-approve-${r.requestId}`} onClick={() => setDeciding({ row: r, kind: 'approve' })}><Icon name="check" size={14} />Duyệt</button>
                        <button type="button" className="ht-btn ht-btn--ghost ht-btn--warn-text ht-btn--sm" data-testid={`horse-deletion-reject-${r.requestId}`} onClick={() => setDeciding({ row: r, kind: 'reject' })}>Từ chối</button>
                      </span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !error && rows.length === 0 && <div className="ht-empty" data-testid="horse-deletion-empty">Không có yêu cầu nào.</div>}
      </div>
      {data && data.totalPages > 1 && (
        <div className="ht-panel__body" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="horse-deletion-prev" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trước</button>
          <span className="ht-mono" style={{ fontSize: 13 }}>{data.number + 1}/{data.totalPages}</span>
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="horse-deletion-next" disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Sau</button>
        </div>
      )}
      {deciding && (
        <ReasonDialog testId={deciding.kind === 'approve' ? 'horse-deletion-approve-dialog' : 'horse-deletion-reject-dialog'} danger={deciding.kind === 'approve'}
          title={`${deciding.kind === 'approve' ? 'Duyệt xóa' : 'Từ chối xóa'} · ${deciding.row.horseName}`} sub={`Lý do chủ ngựa: ${deciding.row.reason}`}
          note={deciding.kind === 'approve' ? 'Hệ thống kiểm tra lại các hoạt động còn mở và hóa đơn chưa thanh toán. Nếu khu chuồng chưa có Mã phu, hãy phân công trước khi duyệt.' : undefined}
          label={deciding.kind === 'approve' ? 'Lý do chấp thuận' : 'Lý do từ chối'} confirmLabel={deciding.kind === 'approve' ? 'Duyệt xóa ngựa' : 'Từ chối yêu cầu'}
          successText={deciding.kind === 'approve' ? `Đã duyệt xóa ${deciding.row.horseName}.` : `Đã từ chối yêu cầu xóa ${deciding.row.horseName}.`}
          onSubmit={(reason) => (deciding.kind === 'approve' ? horseDeletionApi.approve(deciding.row.requestId, reason) : horseDeletionApi.reject(deciding.row.requestId, reason))}
          onClose={() => setDeciding(null)} onDone={done} />
      )}
    </Panel>
  );
};
