import React, { useState } from 'react';
import type { Stall } from '../../api/trainerApi';
import { useFetch } from '../../hooks/useFetch';
import { Icon } from '../../components/ui/Icon';
import { Badge, PageHeader, Panel, StatCard } from '../../components/ui/Ht';
import { LoadState } from '../../components/trainer/TrainerParts';
import { CreateStallDialog, DeleteStallDialog } from '../stall-creation';
import { TransferDialog } from './TransferDialog';
import { transferApi, type StallRow } from './transferApi';
import { zoneLabel } from '../zone-label';

const STALL: Record<Stall['status'], [string, 'success' | 'warning' | 'danger']> = { CLEAN: ['Sạch', 'success'], NEEDS_CLEANING: ['Cần dọn', 'warning'], MAINTENANCE: ['Bảo trì', 'danger'] };

export const ManagerStable: React.FC = () => {
  const { data, loading, error, reload } = useFetch(() => transferApi.load(), []);
  const [sel, setSel] = useState('');
  const [zone, setZone] = useState('');
  const [q, setQ] = useState('');
  const [moving, setMoving] = useState<StallRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const { stalls, grooms } = data;
  const zones = [...new Set(stalls.map((s) => s.zone))].sort((a, b) => zoneLabel(a).localeCompare(zoneLabel(b)));
  const query = q.trim().toLowerCase();
  const visible = stalls.filter((s) => (!zone || s.zone === zone) && `${s.id} ${s.horse ?? ''}`.toLowerCase().includes(query));
  const cur = stalls.find((s) => s.id === sel) ?? visible[0];
  const groomsOf = (s: StallRow) => grooms.filter((g) => g.zones.includes(s.zone)).map((g) => g.name).join(', ') || 'Chưa phân công';

  return (
    <div className="ht ht-page">
      <PageHeader title="Sơ đồ chuồng" sub="Vị trí ngựa trong chuồng. Chuyển ngựa sang chuồng trống, sạch và bàn giao việc chăm sóc."
        actions={(
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="ht-btn ht-btn--danger" data-testid="stall-delete-btn" onClick={() => setDeleting(true)}><Icon name="x" size={16} />Xóa chuồng</button>
            <button type="button" className="ht-btn ht-btn--primary" data-testid="stall-create-btn" onClick={() => setCreating(true)}><Icon name="stable" size={16} />Tạo chuồng</button>
          </div>
        )} />
      <div className="ht-stats">
        <StatCard icon="stable" tone="brand" value={stalls.length} label="Tổng số chuồng" />
        <StatCard icon="check" tone="info" value={stalls.filter((s) => !s.horseId && s.status === 'CLEAN').length} label="Trống và sạch" />
        <StatCard icon="warn" tone="warning" value={stalls.filter((s) => s.status === 'NEEDS_CLEANING').length} label="Cần dọn" />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <div className="ht-tabs" role="tablist" aria-label="Khu chuồng" data-testid="manager-stable-zone" style={{ marginBottom: 0 }}>
          <button type="button" role="tab" className="ht-tab" aria-selected={zone === ''} data-testid="manager-stable-zone-all" onClick={() => setZone('')}>
            Tất cả khu <span className="ht-tab__n">{stalls.length}</span>
          </button>
          {zones.map((z) => (
            <button key={z} type="button" role="tab" className="ht-tab" aria-selected={zone === z} data-testid={`manager-stable-zone-${z}`} onClick={() => setZone(z)}>
              {zoneLabel(z)} <span className="ht-tab__n">{stalls.filter((s) => s.zone === z).length}</span>
            </button>
          ))}
        </div>
        <div className="ht-search-input"><Icon name="search" /><input data-testid="manager-stable-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã chuồng hoặc tên ngựa…" aria-label="Tìm chuồng" /></div>
      </div>
      <div className="ht-cols">
        <div>
          {zones.map((z) => {
            const list = visible.filter((s) => s.zone === z);
            if (!list.length) return null;
            return (
              <Panel key={z} title={zoneLabel(z)} sub={`${list.length} chuồng`}>
                <div className="ht-panel__body"><div className="ht-stalls">
                  {list.map((s) => (
                    <button key={s.id} type="button" className="ht-stall" data-testid={`stall-${s.id}`} aria-pressed={cur?.id === s.id} onClick={() => setSel(s.id)}>
                      <span className="ht-mono">{s.id}</span>
                      <b>{s.horse ?? 'Trống'}</b>
                      <Badge tone={STALL[s.status][1]} plain>{STALL[s.status][0]}</Badge>
                    </button>
                  ))}
                </div></div>
              </Panel>
            );
          })}
          {visible.length === 0 && <div className="ht-empty">Không có chuồng phù hợp.</div>}
        </div>
        {cur && (
          <div>
            <Panel as="h3" title={<>Chuồng <span className="ht-mono">{cur.id}</span></>} right={<Badge tone={STALL[cur.status][1]}>{STALL[cur.status][0]}</Badge>}>
              <div className="ht-panel__body" style={{ display: 'grid', gap: 12 }} data-testid="manager-stall-detail">
                <b style={{ fontSize: 18 }}>{cur.horse ?? 'Chuồng trống'}</b>
                <dl className="ht-kv"><dt>Khu</dt><dd>{zoneLabel(cur.zone)}</dd><dt>Mã phu khu này</dt><dd>{groomsOf(cur)}</dd></dl>
                {cur.horseId && <button type="button" className="ht-btn ht-btn--primary" data-testid="stall-transfer-btn" onClick={() => setMoving(cur)}><Icon name="arrow" size={16} />Chuyển chuồng</button>}
              </div>
            </Panel>
          </div>
        )}
      </div>
      {creating && <CreateStallDialog stalls={stalls} onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); setZone(''); setQ(''); setSel(id); reload(); }} />}
      {deleting && <DeleteStallDialog stalls={stalls} current={cur} onClose={() => setDeleting(false)} onDone={() => { setDeleting(false); setSel(''); reload(); }} />}
      {moving && <TransferDialog current={moving} stalls={stalls} grooms={grooms} onClose={() => setMoving(null)} onDone={(id) => { setMoving(null); setSel(id); reload(); }} />}
    </div>
  );
};
