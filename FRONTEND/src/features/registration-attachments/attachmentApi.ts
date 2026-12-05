import { be, beData } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';

export type DocType = 'OWNERSHIP' | 'OTHER';
const UPLOAD_TIMEOUT_MS = 120000;

export const uploadAttachment = async (horseId: number, docType: DocType, file: File) => {
  const form = new FormData();
  form.append('file', file);
  form.append('docType', docType);
  await be.post(`/horses/${horseId}/registration-attachments`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: UPLOAD_TIMEOUT_MS });
};

export const replaceAttachment = async (horseId: number, docType: DocType, file: File, oldId?: number) => {
  await uploadAttachment(horseId, docType, file);
  invalidate('registrations');
  if (oldId) await be.delete(`/horses/${horseId}/registration-attachments/${oldId}`);
  invalidate('registrations');
};

interface RegistrationRow { registrationId: number; status: string; attachments?: { attachmentId: number; docType?: string | null }[] | null }

export const pendingAttachments = async (horseId: number) => {
  const rows = await beData<RegistrationRow[]>(be.get(`/horses/${horseId}/registrations`));
  const latest = [...rows].sort((a, b) => b.registrationId - a.registrationId)[0];
  if (!latest || !/^PENDING/i.test(latest.status)) throw new Error('Không tìm thấy hồ sơ đang chờ duyệt để thay giấy tờ.');
  return latest.attachments ?? [];
};

export const downloadAttachment = async (attachmentId: number, fileName: string) => {
  const res = await be.get<Blob>(`/horses/registration-attachments/${attachmentId}/file`, { params: { download: true }, responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
};
