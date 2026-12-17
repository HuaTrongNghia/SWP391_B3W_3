import { DEMO_NOW, http } from '../http';
import { addAudit, type Actor, type ChecklistItem, type Registration } from '../managerApi';
import { DENIED, get, min, myHorses, nextId, now } from './shared';
import type { NewRegistration, UploadedDoc } from './types';
import { HEIGHT_MAX_CM, HEIGHT_MIN_CM, knownBreed, parseCm } from './labels';
import { USE_BACKEND } from '../beClient';
import { invalidate, registerHorse } from '../hybridAdapter';
import { pendingAttachments, replaceAttachment, uploadAttachment, type DocType } from '../../features/registration-attachments/attachmentApi';
import { savedDoc } from '../../features/registration-attachments/savedDocs';
import { asDataUrl, uploadPhoto } from '../../features/horse-photo/horsePhotoApi';
import { PHONE_RE } from '../../components/ui/Ht/password';

const CHECKS: [ChecklistItem['key'], string][] = [
  ['identity', 'Danh tính chủ ngựa'], ['health', 'Giấy chứng nhận sức khỏe còn hiệu lực'], ['ownership', 'Giấy tờ sở hữu hợp lệ'],
];
const docMeta = (d: UploadedDoc) => `${(d.name.split('.').pop() ?? '').toUpperCase()} · ${(d.size / 1048576).toFixed(1).replace('.', ',')} MB · ${DEMO_NOW.date.slice(0, 5)}`;

const DOC_NAME: Record<DocType, string> = { OWNERSHIP: 'Giấy tờ sở hữu', OTHER: 'Giấy chứng nhận sức khỏe' };
const docsOf = (files: NewRegistration['files']): [DocType, UploadedDoc | null][] => [['OWNERSHIP', files.ownership], ['OTHER', files.health]];

const replaceDocs = async (horseId: number | undefined, files: NewRegistration['files']) => {
  const chosen = docsOf(files).filter(([, doc]) => doc?.file);
  if (!horseId || !chosen.length) return;
  const replaced: string[] = [];
  try {
    const copies = await pendingAttachments(horseId);
    for (const [docType, doc] of chosen) {
      await replaceAttachment(horseId, docType, doc?.file as File, copies.find((a) => a.docType === docType)?.attachmentId);
      replaced.push(DOC_NAME[docType]);
    }
  } catch (e) {
    const left = chosen.map(([docType]) => DOC_NAME[docType]).filter((name) => !replaced.includes(name));
    throw new Error(`Hồ sơ đã nộp lại nhưng chưa thay xong: ${left.join(', ')} (${(e as Error).message}). Mở “Đăng ký ngựa mới” để kiểm tra và thay tệp.`);
  } finally {
    invalidate('registrations');
  }
};

const uploadDocs = async (horseId: number | undefined, files: NewRegistration['files']) => {
  if (!horseId) throw new Error('Đã gửi hồ sơ nhưng không lấy được mã ngựa để đính kèm giấy tờ — mở lại hồ sơ và tải giấy tờ lên.');
  for (const [docType, doc] of docsOf(files)) {
    if (doc?.file) await uploadAttachment(horseId, docType, doc.file);
  }
  invalidate('registrations');
};

const validate = (r: NewRegistration, resubmit?: Registration) => {
  min(r.name, 2, 'Tên ngựa');
  if (r.breedOther) {
    const breed = r.breed.trim();
    if (!/\p{L}{2,}/u.test(breed) || breed.length > 50) throw new Error('Giống khác: nhập tên giống bằng chữ, từ 2 đến 50 ký tự.');
  } else if (!knownBreed(r.breed)) throw new Error('Giống ngựa: chọn một giống trong danh sách gợi ý, hoặc chọn “Khác” để tự nhập.');
  if (!Number.isInteger(r.age) || r.age < 2 || r.age > 25) throw new Error('Tuổi phải là số nguyên 2–25.');
  min(r.color, 2, 'Màu lông');
  const cm = parseCm(r.height);
  if (!(cm >= HEIGHT_MIN_CM && cm <= HEIGHT_MAX_CM)) throw new Error(`Chiều cao đến vai tính bằng cm, từ ${HEIGHT_MIN_CM} đến ${HEIGHT_MAX_CM} (vd 165 hoặc 1m65).`);
  if (!(r.weight >= 100 && r.weight <= 1200)) throw new Error('Cân nặng từ 100 đến 1200 kg.');
  if (!PHONE_RE.test(r.phone)) throw new Error('Tài khoản của bạn chưa có số điện thoại hợp lệ — cập nhật tại Hồ sơ cá nhân rồi gửi lại.');
  if (!r.files.ownership && !savedDoc(resubmit, 'OWNERSHIP')) throw new Error('Tải lên giấy tờ sở hữu.');
  if (!r.files.health && !savedDoc(resubmit, 'OTHER')) throw new Error('Tải lên giấy chứng nhận sức khỏe.');
  if (r.files.ownership && r.files.health && r.files.ownership.name === r.files.health.name && r.files.ownership.size === r.files.health.size) throw new Error('Giấy tờ sở hữu và giấy chứng nhận sức khỏe đang là cùng một tệp — hãy chọn đúng từng loại giấy tờ.');
};

export const registrationsApi = {
  async getMyRegistrations(actor: Actor) {
    const [rows, horses] = await Promise.all([get<Registration[]>('/registrations'), USE_BACKEND ? Promise.resolve([]) : myHorses(actor)]);
    return rows.filter((r) => r.owner.fullName === actor.name).sort((a, b) => b.id.localeCompare(a.id))
      .map((r) => ({ ...r, horseId: r.beId ? String(r.beId) : horses.find((h) => h.name === r.horse.name)?.id }));
  },

  async getMyRegistration(id: string, actor: Actor) {
    const r = await get<Registration>(`/registrations/${id}`);
    if (r.owner.fullName !== actor.name) throw new Error(DENIED);
    return r;
  },

  async submitRegistration(input: NewRegistration, actor: Actor & { email?: string }, resubmit?: Registration) {
    validate(input, resubmit);
    if (resubmit && !(resubmit.status === 'Rejected' && resubmit.decidedNote === 'Cho phép nộp lại')) throw new Error('Hồ sơ này không được phép nộp lại.');
    const horses = await myHorses(actor);
    const all = await get<Registration[]>('/registrations');
    const id = resubmit?.id ?? nextId(all.map((r) => r.id), 'REG-');
    const reg: Registration = {
      id,
      horse: { name: input.name.trim(), breed: knownBreed(input.breed) ?? input.breed.trim(), sex: input.sex, age: input.age, code: `HT-${id.slice(-4)}`, ...(input.photo && !USE_BACKEND ? { photoUrl: await asDataUrl(input.photo) } : {}) },
      owner: { fullName: actor.name, email: actor.email ?? '', phone: input.phone },
      submittedAt: `${DEMO_NOW.date} ${DEMO_NOW.time}`, waitingDays: 0, passed: 0, status: 'Pending', firstIssue: undefined,
      ownerExtra: { otherHorses: horses.map((h) => h.name).join(', ') || '—' },
      horseExtra: { color: input.color.trim(), height: `${parseCm(input.height)} cm`, weight: input.weight || 0, passport: '—', healthCert: '—' },
      checklist: CHECKS.map(([key, label]) => ({ key, label, detail: 'Chờ Quản lý CLB kiểm tra.', passed: false })),
      attachments: docsOf(input.files).flatMap(([docType, d]) => {
        if (d) return [{ name: DOC_NAME[docType], meta: docMeta(d), file: d.name }];
        const kept = savedDoc(resubmit, docType);
        return kept ? [kept] : [];
      }),
      history: [
        { who: 'Hệ thống', text: 'kiểm tra trường bắt buộc: đủ · chờ Quản lý CLB duyệt', at: now() },
        { who: actor.name, text: resubmit ? 'nộp lại hồ sơ (RESUBMITTED)' : 'gửi hồ sơ', at: now() },
        ...(resubmit?.history ?? []),
      ],
    };
    let data: Registration;
    if (resubmit) {
      ({ data } = await http.put<Registration>(`/registrations/${id}`, reg));
      if (USE_BACKEND && input.photo && resubmit.beId) await uploadPhoto(String(resubmit.beId), input.photo);
    } else if (USE_BACKEND) {
      data = { ...reg, beId: await registerHorse(reg, input.photo) };
      invalidate('registrations', 'horses');
    } else {
      ({ data } = await http.post<Registration>('/registrations', reg));
    }
    if (USE_BACKEND) await (resubmit ? replaceDocs(resubmit.beId, input.files) : uploadDocs(data.beId, input.files));
    await addAudit(actor, { action: resubmit ? 'RESUBMIT_REGISTRATION' : 'SUBMIT_REGISTRATION', label: resubmit ? 'Nộp lại hồ sơ ngựa' : 'Gửi hồ sơ đăng ký ngựa', object: `${id} · ${reg.horse.name}`, area: 'reg', from: resubmit ? 'REJECTED' : undefined, to: 'PENDING_REVIEW' });
    return data;
  },
};
