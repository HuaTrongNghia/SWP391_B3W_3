import { http } from '../../api/http';
import { USE_BACKEND, be, beData } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';

export const PHOTO_MAX_MB = 2;
export const PHOTO_MAX_PX = 4096;
export const PHOTO_ACCEPT = '.jpg,.jpeg,.png';
export const PHOTO_RULE = `JPG hoặc PNG · tối đa ${PHOTO_MAX_MB} MB, mỗi cạnh tối đa ${PHOTO_MAX_PX} px`;

const sizeOf = (file: File) => new Promise<{ width: number; height: number }>((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Tệp ảnh bị hỏng hoặc không phải JPG/PNG thật. Hãy chọn ảnh khác.')); };
  img.src = url;
});

export const checkPhoto = async (file: File) => {
  if (!/^image\/(jpeg|png)$/.test(file.type)) throw new Error('Ảnh ngựa phải là tệp JPG hoặc PNG.');
  if (file.size > PHOTO_MAX_MB * 1048576) throw new Error(`Ảnh ngựa nặng ${(file.size / 1048576).toFixed(1)} MB, tối đa ${PHOTO_MAX_MB} MB.`);
  const { width, height } = await sizeOf(file);
  if (width > PHOTO_MAX_PX || height > PHOTO_MAX_PX) throw new Error(`Ảnh ngựa ${width}×${height} px, mỗi cạnh tối đa ${PHOTO_MAX_PX} px.`);
};

export const asDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
  reader.readAsDataURL(file);
});

const versions = new Map<string, number>();
const listeners = new Set<() => void>();
export const photoVersion = (id: string) => versions.get(id) ?? 0;
export const onPhotoChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const bump = (id: string) => { versions.set(id, photoVersion(id) + 1); listeners.forEach((fn) => fn()); };

export const loadPhoto = async (horseId: string, signal: AbortSignal) =>
  URL.createObjectURL((await be.get<Blob>(`/horses/${horseId}/photo`, { responseType: 'blob', signal })).data);

export const uploadPhoto = async (horseId: string, file: File) => {
  await checkPhoto(file);
  if (USE_BACKEND) {
    const form = new FormData();
    form.append('file', file);
    await beData(be.post(`/horses/${horseId}/photo`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 }));
    invalidate('horses', 'registrations');
  } else {
    await http.patch(`/horses/${horseId}`, { photoUrl: await asDataUrl(file) });
  }
  bump(horseId);
};
