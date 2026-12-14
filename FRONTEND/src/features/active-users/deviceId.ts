import { USE_BACKEND, be } from '../../api/beClient';

const DEVICE_KEY = 'horsetrack_device_id';
export const DEVICE_HEADER = 'X-Device-Id';

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

let fallbackId = '';

export const deviceId = () => {
  try {
    const known = localStorage.getItem(DEVICE_KEY);
    if (known) return known;
    const id = newId();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    fallbackId ||= newId();
    return fallbackId;
  }
};

if (USE_BACKEND) {
  be.interceptors.request.use((config) => {
    config.headers.set(DEVICE_HEADER, deviceId());
    return config;
  });
}
