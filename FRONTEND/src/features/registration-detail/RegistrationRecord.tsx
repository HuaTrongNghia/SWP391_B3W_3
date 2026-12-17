import React from 'react';
import type { Registration } from '../../api/managerApi';
import { Icon } from '../../components/ui/Icon';
import { Panel, Timeline } from '../../components/ui/Ht';
import { OwnerAttachments } from '../registration-attachments';

export const RegistrationRecord: React.FC<{ reg: Registration; onChanged: () => void }> = ({ reg, onChanged }) => (
  <>
    <Panel title="Hồ sơ đăng ký" sub={`${reg.id} · gửi ${reg.submittedAt}`}>
      <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }} data-testid="registration-record">
        <b style={{ fontSize: 13 }}>Danh mục kiểm tra của Quản lý CLB ({reg.checklist.filter((c) => c.passed).length}/{reg.checklist.length})</b>
        {reg.checklist.map((c) => (
          <div key={c.key} style={{ display: 'flex', gap: 8, fontSize: 13 }}>
            <Icon name={c.passed ? 'check' : reg.status === 'Pending' ? 'clock' : 'x'} size={15} />
            <span><b>{c.label}</b><br /><small style={{ color: 'var(--muted)' }}>{c.detail}</small></span>
          </div>
        ))}
        <OwnerAttachments reg={reg} onChanged={onChanged} />
      </div>
    </Panel>
    <Panel title="Diễn biến hồ sơ">
      <div className="ht-panel__body" data-testid="registration-history">
        <Timeline items={reg.history.map((h) => ({ tone: h.tone, what: <><b>{h.who}</b> {h.text}</>, when: h.at }))} />
      </div>
    </Panel>
  </>
);
