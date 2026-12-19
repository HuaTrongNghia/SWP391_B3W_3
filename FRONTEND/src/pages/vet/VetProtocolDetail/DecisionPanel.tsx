import React from 'react';
import { Link } from 'react-router-dom';
import { dateKey, isOpenProtocol, ITEM_ADDABLE, phaseRequiredBy, Protocol, stockShort, vetApi, VetCase, VetHorse } from '../../../api/vetApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Icon } from '../../../components/ui/Icon';
import { Callout, money, Panel } from '../../../components/ui/Ht';
import { HorseBadges } from '../../../components/trainer/TrainerParts';
import type { ProtocolAction } from './ActionDialog';
import { currentPhaseOf, phaseBillingOf, phaseProgressOf, phaseReadyToStart } from '../../../features/protocol-phases/phaseState';

interface Props { protocol: Protocol; horse: VetHorse; vetCase: VetCase | null; onAction: (a: ProtocolAction) => void; onNewVersion: () => void; onAddItems: () => void; onRecoverCase?: () => void; onOpenSummary?: () => void; onReload: () => void }

export const DecisionPanel: React.FC<Props> = ({ protocol: p, horse, vetCase, onAction, onNewVersion, onAddItems, onRecoverCase, onOpenSummary, onReload }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const short = stockShort(p);
  const paid = phaseBillingOf(p).some((b) => b.status === 'PAID');
  const phaseProgress = phaseProgressOf(p);
  const currentPhase = currentPhaseOf(p);
  const currentPhaseState = currentPhase ? phaseProgress.find((item) => item.phaseNo === currentPhase.phaseNo) : undefined;
  const phaseReady = !!currentPhase && (currentPhaseState?.canStart ?? phaseReadyToStart(p, currentPhase.phaseNo));
  const finishBlocked = currentPhaseState?.canFinish === false;
  const nextPhase = currentPhase && p.phases.find((item) => item.no > currentPhase.phaseNo && !phaseProgress.some((state) => state.phaseNo === item.no && ['COMPLETED', 'STOPPED'].includes(state.status)));
  const nextPhaseState = nextPhase ? phaseProgress.find((item) => item.phaseNo === nextPhase.no) : undefined;
  const nextPhaseReady = !!nextPhase && (nextPhaseState?.canStart !== undefined ? nextPhaseState.status === 'READY_TO_START' : phaseReadyToStart(p, nextPhase.no));
  const requiredBy = phaseRequiredBy(p, short.map((l) => l.itemId));
  const etaLate = p.wait && dateKey(p.wait.eta) > dateKey(requiredBy);
  const btn = (cls: string, icon: React.ComponentProps<typeof Icon>['name'], label: string, onClick: () => void) => (
    <button type="button" className={`ht-btn ${cls} ht-btn--block`} onClick={onClick}><Icon name={icon} />{label}</button>
  );

  return (
    <Panel as="h3" title="Quyết định của bác sĩ">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 10 }}>
        <dl className="ht-kv" style={{ gridTemplateColumns: '100px 1fr' }}>
          <dt>Ngựa</dt><dd><Link to={`/vet/horses/${horse.id}`}>{horse.name}</Link> <HorseBadges horse={horse} compact /></dd>
          <dt>Chẩn đoán</dt><dd>{vetCase?.exam?.diagnosis ?? p.diagnosis}</dd>
          <dt>Cần thuốc</dt><dd className="ht-mono">{p.requiredBy}</dd>
          <dt>Tổng chi phí</dt><dd><b>{money(p.cost)}</b></dd>
        </dl>

        {p.state === 'DRAFT' && <>
          {btn('ht-btn--primary', 'send', 'Gửi kiểm tra tồn kho', () => onAction('send'))}
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--warn-text ht-btn--block" onClick={() => onAction('cancel')}>Hủy bản nháp</button>
        </>}

        {p.state === 'WAITING_STOCK_CHECK' && <Callout tone="info" icon="clock">Đang chờ Quản lý kho đối chiếu tồn. Bạn sẽ nhận thông báo khi có phản hồi.</Callout>}

        {(p.state === 'STOCK_SHORTAGE' || p.state === 'REQUIRES_VET_REVIEW') && <>
          <Callout tone="danger" icon="warn" title={p.state === 'STOCK_SHORTAGE' ? 'Kho báo thiếu vật tư' : 'Cần đánh giá lại'}>
            {short.map((l) => <div key={l.itemId}>{l.name}: thiếu {l.short} {l.unit}{l.eta ? ` · về ${l.eta}` : ' · chưa có ngày về'}</div>)}
          </Callout>
          {!paid && btn('ht-btn--primary', 'refresh', 'Đổi thuốc — tạo phiên bản mới', onNewVersion)}
          <button type="button" className="ht-btn ht-btn--secondary ht-btn--block" data-testid="protocol-wait-btn" onClick={() => onAction('wait')}>
            <Icon name="clock" />{p.state === 'STOCK_SHORTAGE' ? 'Chờ nhập hàng' : 'Tiếp tục chờ hàng'}
          </button>
        </>}

        {p.state === 'WAITING_RESTOCK' && <>
          <Callout tone={etaLate ? 'danger' : 'info'} icon="truck">Chờ hàng về <b>{p.wait?.eta}</b>{etaLate && ` — sau mốc cần thuốc ${p.requiredBy}`}. Khi kho nhập đủ, phác đồ chuyển sang đủ hàng và nút xác nhận mới hiện.</Callout>
          {!paid && btn('ht-btn--secondary', 'refresh', 'Đổi thuốc — tạo phiên bản mới', onNewVersion)}
        </>}

        {p.state === 'STOCK_AVAILABLE' && <>
          <Callout tone="success" icon="check">
            Kho đã duyệt khả năng đáp ứng toàn bộ kế hoạch{p.emergency ? ' — ca cấp cứu được kho cấp thuốc thực tế ngay.' : ' và phát hành hóa đơn giai đoạn 1. Sau khi chủ ngựa thanh toán, kho cấp thuốc thực tế để bắt đầu điều trị (không bắt buộc bấm xác nhận lại).'}
          </Callout>
          {short.length === 0 && btn('ht-btn--secondary', 'check', 'Chuyển thẳng chờ kho cấp phát', () => onAction('confirm'))}
        </>}

        {p.state === 'READY_FOR_DISPENSING' && <Callout tone="success" icon="box">Sẵn sàng chờ cấp thuốc. {p.emergency ? 'Phác đồ cấp cứu — kho cấp phát ngay không chờ thanh toán.' : 'Chủ ngựa thanh toán giai đoạn hiện tại xong thì kho cấp thuốc thực tế để bắt đầu điều trị.'}</Callout>}
        {p.state === 'ON_HOLD_PAYMENT' && <Callout tone={p.emergency ? 'success' : (p.paymentGate === 'MEDICAL_FREEZE' || p.medicalFrozen) ? 'danger' : 'demo'} icon={p.emergency ? 'alarm' : 'warn'}>{p.emergency ? 'Phác đồ cấp cứu — cho phép cấp thuốc và điều trị ngay dù chưa thanh toán (công nợ vẫn ghi nhận để đối soát mở khóa).' : (p.paymentGate === 'MEDICAL_FREEZE' || p.medicalFrozen) ? `Tạm ngưng điều trị: đã quá hạn thanh toán giai đoạn ${p.awaitingPaymentPhaseNo ?? '?'}${p.awaitingPaymentInvoiceCode ? ` · HĐ ${p.awaitingPaymentInvoiceCode}` : ''}. Khóa huấn luyện vẫn có hiệu lực.` : `Đang chờ chủ ngựa thanh toán giai đoạn ${p.awaitingPaymentPhaseNo ?? '?'}${p.awaitingPaymentPhaseName ? ` (${p.awaitingPaymentPhaseName})` : ''}${p.awaitingPaymentInvoiceCode ? ` · HĐ ${p.awaitingPaymentInvoiceCode}` : ''} trước khi cấp thuốc và điều trị.`}</Callout>}

        {p.state === 'IN_TREATMENT' && <>
          {btn('ht-btn--secondary', 'pulse', 'Ghi tiến triển', () => onAction('progress'))}
          <button type="button" className="ht-btn ht-btn--secondary ht-btn--block" data-testid="add-items-btn" onClick={onAddItems}><Icon name="box" />Bổ sung thuốc</button>
          {currentPhase && currentPhaseState?.status === 'IN_PROGRESS' && <>
            <button type="button" className="ht-btn ht-btn--secondary ht-btn--block" data-testid="protocol-phase-done" disabled={busy || finishBlocked} onClick={() => onAction('continue-phase')}>
              <Icon name="check" />{nextPhase ? `Hoàn thành GĐ ${currentPhase.phaseNo} và tiếp tục` : `Hoàn thành GĐ ${currentPhase.phaseNo}`}
            </button>
            {nextPhaseReady && <button type="button" className="ht-btn ht-btn--primary ht-btn--block" data-testid="protocol-phase-done-start-next" disabled={busy || finishBlocked} onClick={() => onAction('continue-start-next')}>
              <Icon name="arrow" />Kết thúc GĐ {currentPhase.phaseNo} và bắt đầu GĐ {nextPhase.no}
            </button>}
            {finishBlocked && <Callout tone="danger" testId="protocol-phase-finish-blocked">{currentPhaseState?.finishBlockedReason || `Chưa thể kết thúc GĐ ${currentPhase.phaseNo}.`}</Callout>}
            {nextPhase && <button type="button" className="ht-btn ht-btn--ghost ht-btn--block" data-testid="protocol-phase-stop" disabled={busy} onClick={() => onAction('stop-phase')}>
              <Icon name="ban" />Ngưng sau GĐ {currentPhase.phaseNo}
            </button>}
          </>}
          {currentPhase && currentPhaseState?.status !== 'IN_PROGRESS'
            ? <>
              <button type="button" className="ht-btn ht-btn--primary ht-btn--block" data-testid="protocol-phase-start" disabled={busy || !phaseReady} onClick={() => { void run(() => vetApi.startPhase(p, currentPhase.phaseNo, actor), `Đã bắt đầu giai đoạn ${currentPhase.phaseNo}.`).then((ok) => { if (ok) onReload(); }); }}>
                <Icon name="arrow" />Bắt đầu giai đoạn {currentPhase.phaseNo}
              </button>
              <Callout tone={phaseReady ? 'info' : 'danger'}>{phaseReady ? `Đã đủ điều kiện bắt đầu GĐ ${currentPhase.phaseNo}; Bác sĩ có thể quyết định bắt đầu sớm.` : `Chưa thể bắt đầu GĐ ${currentPhase.phaseNo}: cần chủ ngựa thanh toán và kho cấp thuốc nếu giai đoạn có thuốc.`}</Callout>
            </>
            : currentPhase
            ? <Callout tone="info">Đã bắt đầu GĐ {currentPhase.phaseNo}. Bác sĩ cần quyết định tiếp tục hoặc ngưng và ghi lý do khi kết thúc.</Callout>
            : btn('ht-btn--primary', 'check', 'Kết thúc điều trị', () => onAction('complete'))}
          {error && <Callout tone="danger">{error}</Callout>}
        </>}

        {p.state !== 'DRAFT' && ITEM_ADDABLE.includes(p.state) && (
          <>
            {paid
              ? <Callout tone="info" testId="protocol-paid-no-replace">Chủ ngựa đã thanh toán đơn này nên không thay đơn cũ. Sau khi kho cấp thuốc, bấm “Bổ sung thuốc” để thêm; chủ ngựa chỉ trả thêm phần mới.</Callout>
              : <button type="button" className="ht-btn ht-btn--secondary ht-btn--block" data-testid="add-items-btn" onClick={onAddItems}><Icon name="box" />Thêm vật tư / thuốc</button>}
            {!p.dispensedPhases?.length && <button type="button" className="ht-btn ht-btn--ghost ht-btn--block" data-testid="cancel-protocol-btn" onClick={() => onAction('cancel')} style={{ color: 'var(--danger-ink)' }}><Icon name="ban" />Hủy phác đồ</button>}
          </>
        )}

        {!isOpenProtocol(p) && p.state !== 'SUPERSEDED' && <Callout tone="info">Phác đồ đã đóng.</Callout>}
        {p.state === 'COMPLETED' && vetCase && vetCase.status !== 'CLOSED' && onRecoverCase && (
          <button type="button" className="ht-btn ht-btn--primary ht-btn--block" data-testid="protocol-recover-case-btn" onClick={onRecoverCase}>
            <Icon name="check" />Xác nhận hồi phục ca #{vetCase.id}
          </button>
        )}
        {p.caseId && p.caseId !== '—' && onOpenSummary && (
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--block" data-testid="protocol-case-summary-btn" onClick={onOpenSummary}>
            <Icon name="receipt" />Xem tổng kết ca & công nợ
          </button>
        )}
      </div>
    </Panel>
  );
};
