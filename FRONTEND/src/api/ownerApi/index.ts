import { herdApi } from './herdApi';
import { racesApi } from './racesApi';
import { financeApi } from './financeApi';
import { registrationsApi } from './registrationsApi';
import { USE_BACKEND } from '../beClient';
import { http } from '../http';
import { invalidate } from '../hybridAdapter';
import { financeBe, type BeOwnerInvoice } from '../beFinance';
import type { Actor } from '../managerApi';
import type { Payment } from './types';

export * from './types';
export * from './labels';
export { raceStats } from './herdApi';

const vnPayBe = {
  async startPayment(id: string, actor: Actor): Promise<Payment> {
    const { data: invoice } = await http.get<BeOwnerInvoice>(`/invoices/${encodeURIComponent(id)}`);
    const r = await financeBe.startVnPay(invoice.beId);
    invalidate('invoices', 'payments');
    return {
      id: r.txnRef, invoiceId: id, owner: actor.name, horse: invoice.horse, amount: Number(r.amount ?? 0), method: 'VNPay', status: 'INIT',
      createdAt: '', verifiedAt: null, bankRef: null, note: '', expireAt: r.expireAt, paymentUrl: r.paymentUrl,
    };
  },
};

const base = { ...herdApi, ...racesApi, ...financeApi, ...registrationsApi };
export const ownerApi: typeof base = USE_BACKEND ? { ...base, ...vnPayBe } : base;
