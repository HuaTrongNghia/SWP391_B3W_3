import React, { useState } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { Badge, Panel } from '../../components/ui/Ht';
import { careHistoryApi } from './careHistoryApi';

export const CareHistoryPanel: React.FC<{ horseId: string }> = ({ horseId }) => {
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useFetch(() => careHistoryApi.page(horseId, page), [horseId, page]);
  return (
    <Panel as="h3" title="Lịch sử chăm sóc" sub="Việc đã làm hoặc đã bỏ qua của ngựa, kể cả khi ở chuồng cũ">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }} data-testid="care-history">
        {error && <span style={{ color: 'var(--danger-ink)', fontSize: 13 }}>{error} <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="care-history-retry" onClick={reload}>Thử lại</button></span>}
        {!error && loading && !data && <span style={{ fontSize: 13 }}>Đang tải…</span>}
        {data?.items.length === 0 && <span style={{ fontSize: 13, color: 'var(--muted)' }}>Chưa có việc nào.</span>}
        {data?.items.map((t) => (
          <div key={t.id} style={{ display: 'grid', gap: 2, fontSize: 13, borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{t.title}</b><Badge tone={t.status === 'DONE' ? 'success' : 'neutral'} plain>{t.status === 'DONE' ? 'Đã làm' : 'Bỏ qua'}</Badge></span>
            <span style={{ color: 'var(--muted)' }}><span className="ht-mono">{t.date} {t.time}</span> · {t.groom} · chuồng {t.stall}{t.completedAt && <> · xong <span className="ht-mono">{t.completedAt}</span></>}</span>
            {t.detail.map((line) => <span key={line} style={{ whiteSpace: 'pre-wrap' }}>{line}</span>)}
          </div>
        ))}
        {data && data.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid="care-history-prev" disabled={page === 0} onClick={() => setPage(page - 1)}>Mới hơn</button>
            <span style={{ fontSize: 13 }}>Trang {page + 1}/{data.totalPages}</span>
            <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid="care-history-next" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Cũ hơn</button>
          </div>
        )}
      </div>
    </Panel>
  );
};
