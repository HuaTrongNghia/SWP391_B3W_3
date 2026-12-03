import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ownerApi, PAYMENT_LABEL, type InvoiceDue, type OwnerInvoice, type Payment } from '../../../api/ownerApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { PATH, toPath } from '../../../routers/routerPath';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Callout, money, Panel } from '../../../components/ui/Ht';
import { PayExpiry } from './PayExpiry';
import { useSecondsLeft } from './useSecondsLeft';
import { USE_BACKEND } from '../../../api/beClient';

export const PayPanel: React.FC<{ invoice: OwnerInvoice; due: InvoiceDue; payments: Payment[]; onChange: () => void }> = ({ invoice: i, due, payments, onChange }) => {
  const actor = useActor();
  const navigate = useNavigate();
  const act = useAction(onChange);
  const waiting = payments.filter((p) => p.status === 'PENDING_VERIFY' || p.status === 'PROCESSING')
    .sort((a, b) => (b.expireAt ?? '').localeCompare(a.expireAt ?? ''))[0];
  const verified = payments.find((p) => p.status === 'VERIFIED');
  const refunded = due.group === 'REFUNDED';
  const refundPending = due.group === 'REFUND_PENDING';
  const settled = due.group === 'PAID' || refunded || refundPending;

  const [created, setCreated] = useState<Payment | null>(null);
  const current = created ?? waiting;
  const seconds = useSecondsLeft(current?.expireAt);
  const expired = !!current?.expireAt && seconds === 0;

  const pay = async () => {
    const out: { payment?: Payment } = {};
    if (!await act.run(async () => { out.payment = await ownerApi.startPayment(i.id, actor); }) || !out.payment) return;
    if (USE_BACKEND) setCreated(out.payment);
    else navigate(toPath(PATH.vnpay, { id: out.payment.id }));
  };
  const payButton = (label: string) => (
    <button type="button" className="ht-btn ht-btn--primary" data-testid="invoice-pay-btn" disabled={act.busy} onClick={pay}><Icon name="card" size={16} />{act.busy ? 'Đang tạo giao dịch…' : label}</button>
  );

  return (
    <Panel as="h3" title="Thanh toán hóa đơn">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 14 }}>
        {act.error && <Callout tone="danger">{act.error}</Callout>}
        <div>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{refunded ? 'Số tiền đã hoàn' : refundPending ? 'Số tiền chờ hoàn' : due.group === 'PAID' ? 'Đã thanh toán' : 'Số tiền phải trả'}</span>
          <div className="ht-amount">{money(refunded || refundPending ? i.amount : due.group === 'PAID' ? verified?.amount ?? i.amount : due.total)}</div>
        </div>
        <dl className="ht-sum">
          <dt>Giá trị dịch vụ</dt><dd>{money(i.amount)}</dd>
          {!settled && <>
            <dt>Phí phạt quá hạn (BR_12)</dt><dd style={{ color: due.penalty ? 'var(--danger)' : undefined }}>{due.penalty ? money(due.penalty) : due.overdueDays > 0 ? 'Trong ân hạn' : '—'}</dd>
            {due.reactivationFee > 0 && <><dt>Phí kích hoạt lại (BR_14)</dt><dd>{money(due.reactivationFee)}</dd></>}
            <dt className="is-total">Tổng</dt><dd className="is-total">{money(due.total)}</dd>
          </>}
        </dl>

        {refundPending && <Callout tone="demo" icon="clock" testId="owner-invoice-refund-pending" title="Chờ hoàn tiền">CLB đang chuyển trả {money(i.amount)} cho hóa đơn <span className="ht-mono">{i.id}</span>. Bạn sẽ nhận thông báo khi tiền đã được chuyển.</Callout>}
        {refunded && <Callout tone="info" testId="owner-invoice-refunded" title="Đã hoàn tiền">Hóa đơn <span className="ht-mono">{i.id}</span> đã hoàn {money(i.amount)}.</Callout>}
        {!settled && !waiting && !created && payButton('Thanh toán qua VNPay')}
        {!settled && created?.expireAt && created.paymentUrl && (
          <Callout tone={expired ? 'danger' : 'info'} icon="clock" testId="payment-created" title={expired ? 'Giao dịch đã hết hạn' : 'Đã tạo giao dịch VNPay'}>
            <PayExpiry expireAt={created.expireAt} seconds={seconds} />
            <div style={{ marginTop: 10 }}>
              {expired ? payButton('Tạo giao dịch mới') : <a className="ht-btn ht-btn--primary" data-testid="payment-open-gateway" href={created.paymentUrl}><Icon name="card" size={16} />Mở cổng VNPay</a>}
            </div>
          </Callout>
        )}
        {USE_BACKEND && !settled && !created && waiting && (
          <Callout tone={expired ? 'danger' : 'demo'} icon="clock" testId="payment-waiting" title={`Giao dịch ${waiting.id} · ${expired ? 'Hết hạn, chưa xác minh' : PAYMENT_LABEL[waiting.status][0]}`}>
            {waiting.expireAt && <PayExpiry expireAt={waiting.expireAt} seconds={seconds} />}
            <p style={{ margin: '8px 0' }}>Nếu tiền đã bị trừ, hãy chờ máy chủ xác minh và đừng thanh toán lại. Nếu trang VNPay báo lỗi hoặc bạn chưa trả tiền, bấm nút bên dưới.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {payButton(expired ? 'Tạo giao dịch mới' : 'Tiếp tục thanh toán')}
              <button type="button" className="ht-btn ht-btn--secondary" data-testid="payment-refresh" onClick={onChange}><Icon name="refresh" size={16} />Kiểm tra lại</button>
            </div>
          </Callout>
        )}
        {!USE_BACKEND && !refunded && waiting && (
          <Callout tone="demo" icon="clock" title={`Giao dịch ${waiting.id} · ${PAYMENT_LABEL[waiting.status][0]}`}>
            Cổng VNPay đã trả kết quả nhưng hóa đơn <b>chưa</b> được ghi nhận thanh toán — chờ máy chủ xác minh (IPN / đối soát).
            <div style={{ marginTop: 10 }}>
              <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" disabled={act.busy || waiting.status !== 'PENDING_VERIFY'}
                onClick={() => act.run(() => ownerApi.serverVerify(waiting), 'Máy chủ đã xác minh giao dịch.')}>
                <Icon name="refresh" size={14} />Mô phỏng IPN từ máy chủ (demo)
              </button>
            </div>
          </Callout>
        )}
        {i.status === 'REACTIVATION_PENDING' && <Callout tone="info" title="Đã tất toán — chờ kích hoạt lại">Quản lý CLB kiểm tra điều kiện và mở lại dịch vụ (BR_14). Thanh toán không tự động khôi phục dịch vụ.</Callout>}
        <small style={{ color: 'var(--muted)' }}>Chỉ giao dịch được máy chủ xác minh chữ ký và số tiền mới được ghi nhận.</small>

        {payments.length > 0 && (
          <div style={{ display: 'grid', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <b style={{ fontSize: 13 }}>Giao dịch của hóa đơn</b>
            {payments.map((p) => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
                <span><span className="ht-mono">{p.id}</span> · {money(p.amount)}<br /><small style={{ color: 'var(--muted)' }}>{p.createdAt}{p.note ? ` · ${p.note}` : ''}</small></span>
                <Badge tone={PAYMENT_LABEL[p.status][1]} plain>{PAYMENT_LABEL[p.status][0]}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
};
