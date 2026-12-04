import { be, beData } from '../../api/beClient';
import { nameProblem, normalizeName } from '../name-rules';

export interface Supplier { id: number; name: string; phone: string; address: string; active: boolean }
export interface SupplierDraft { name: string; phone: string; address: string; active: boolean }

interface BeSupplier { supplierId: number; supplierName: string; contactPhone?: string | null; address?: string | null; isActive?: boolean | null }

const PHONE = /^[0-9+\-\s]{8,20}$/;

const map = (s: BeSupplier): Supplier => ({
  id: s.supplierId, name: s.supplierName, phone: s.contactPhone ?? '', address: s.address ?? '', active: s.isActive !== false,
});

export const emptySupplier: SupplierDraft = { name: '', phone: '', address: '', active: true };
export const toSupplierDraft = (s: Supplier): SupplierDraft => ({ name: s.name, phone: s.phone, address: s.address, active: s.active });

const toBody = (d: SupplierDraft) => {
  const name = normalizeName(d.name);
  const phone = d.phone.trim();
  const address = d.address.trim();
  const nameError = nameProblem(name, 'Tên nhà cung cấp', 150);
  if (nameError) throw new Error(`${nameError}.`);
  if (name.length < 3) throw new Error('Tên nhà cung cấp ít nhất 3 ký tự.');
  if (phone && !PHONE.test(phone)) throw new Error('Số điện thoại 8–20 ký tự, chỉ gồm số, dấu +, - hoặc khoảng trắng.');
  if (address.length < 10 || !/\p{L}/u.test(address)) throw new Error('Nhập địa chỉ cụ thể: số nhà, đường, phường/xã, tỉnh/thành (ít nhất 10 ký tự).');
  if (address.length > 255) throw new Error('Địa chỉ tối đa 255 ký tự.');
  return { supplierName: name, contactPhone: phone || undefined, address, isActive: d.active };
};

export const suppliersApi = {
  async list(activeOnly = false) {
    return (await beData<BeSupplier[]>(be.get('/inventory/suppliers', { params: { activeOnly } }))).map(map);
  },
  async save(id: number | null, d: SupplierDraft) {
    const body = toBody(d);
    return map(await beData<BeSupplier>(id ? be.put(`/inventory/suppliers/${id}`, body) : be.post('/inventory/suppliers', body)));
  },
};
