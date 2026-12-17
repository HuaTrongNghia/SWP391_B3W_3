import React, { useState } from 'react';
import type { AuthUser } from '../../../api/mockData';
import { authApi } from '../../../api/authApi';
import { Icon } from '../../../components/ui/Icon';
import { PHONE_RE, normalizePhone, useToast } from '../../../components/ui/Ht';
import { ROLE_LABEL } from '../../../components/layout/nav';

const LICENSE_RE = /^[A-Za-z0-9][A-Za-z0-9\-_/.]{1,49}$/;

type EditKey = 'fullname' | 'phone' | 'license' | 'experience' | 'clinic';
type ProfileInput = Parameters<typeof authApi.updateProfile>[0];
interface EditRule { key: EditKey; raw: string; numeric?: boolean; placeholder?: string; check: (value: string) => string; patch: (value: string) => Partial<ProfileInput> }
interface ProfileRow { label: string; value: string; mono?: boolean; edit?: EditRule }

const rowsOf = (user: AuthUser): ProfileRow[] => {
  const isTrainer = user.role === 'HeadTrainer';
  const isVet = user.role === 'Veterinarian';
  const rows: ProfileRow[] = [
    { label: 'Họ và tên', value: user.fullname, edit: {
      key: 'fullname', raw: user.fullname,
      check: (v) => (v.length < 2 || v.length > 100 ? 'Họ và tên từ 2 đến 100 ký tự.' : ''), patch: (v) => ({ fullName: v }),
    } },
    { label: 'Tên đăng nhập', value: user.username, mono: true },
    { label: 'Email', value: user.email },
    { label: 'Số điện thoại', value: user.phone || 'Chưa cập nhật', edit: {
      key: 'phone', raw: user.phone ?? '', placeholder: '0912345678',
      check: (v) => (v && !PHONE_RE.test(normalizePhone(v)) ? 'Số điện thoại không hợp lệ (ví dụ 0912345678).' : ''), patch: (v) => ({ phone: v ? normalizePhone(v) : '' }),
    } },
    { label: 'Mã người dùng', value: user.userId, mono: true },
    { label: 'Vai trò', value: ROLE_LABEL[user.role] },
  ];
  if (isTrainer || isVet) {
    rows.push({ label: 'Mã chứng chỉ / mã nhân viên', value: user.licenseNumber || 'Chưa cập nhật', mono: !!user.licenseNumber, edit: {
      key: 'license', raw: user.licenseNumber ?? '',
      check: (v) => (LICENSE_RE.test(v) ? '' : 'Mã chứng chỉ 2-50 ký tự, chỉ gồm chữ, số và - _ / .'), patch: (v) => ({ licenseNumber: v }),
    } });
  }
  if (user.role === 'Groom') rows.push({ label: 'Khu phụ trách', value: user.specialization || 'Chưa cập nhật' });
  if (isTrainer) {
    rows.push({ label: 'Kinh nghiệm', value: user.experienceYears != null ? `${user.experienceYears} năm` : 'Chưa cập nhật', edit: {
      key: 'experience', raw: user.experienceYears != null ? String(user.experienceYears) : '', numeric: true, placeholder: 'Số năm',
      check: (v) => (/^\d{1,2}$/.test(v) && Number(v) <= 60 ? '' : 'Số năm kinh nghiệm từ 0 đến 60.'), patch: (v) => ({ experienceYears: Number(v) }),
    } });
  }
  if (isVet) {
    rows.push({ label: 'Phòng khám', value: user.clinicAffiliation || 'Chưa cập nhật', edit: {
      key: 'clinic', raw: user.clinicAffiliation ?? '',
      check: (v) => (!v || v.length > 150 ? 'Tên phòng khám từ 1 đến 150 ký tự.' : ''), patch: (v) => ({ clinicAffiliation: v }),
    } });
  }
  return rows;
};

export const ProfileDetails: React.FC<{ user: AuthUser; onUpdated: (patch: Partial<AuthUser>) => void }> = ({ user, onUpdated }) => {
  const toast = useToast();
  const [editing, setEditing] = useState<EditKey | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = (edit: EditRule) => { setEditing(edit.key); setDraft(edit.raw); setError(''); };
  const stop = () => { setEditing(null); setError(''); };
  const save = async (label: string, edit: EditRule) => {
    if (busy) return;
    const value = draft.trim();
    const problem = edit.check(value);
    if (problem) { setError(problem); return; }
    if (value === edit.raw) { stop(); return; }
    setBusy(true);
    setError('');
    try {
      onUpdated(await authApi.updateProfile({ fullName: user.fullname, phone: user.phone ? normalizePhone(user.phone) : '', ...edit.patch(value) }, user.userId));
      toast(`Đã cập nhật ${label.toLowerCase()}.`);
      stop();
    } catch (e) {
      setError((e as { message?: string }).message ?? 'Không lưu được hồ sơ.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ht-card">
      <div className="ht-card__title-row">
        <div>
          <h2 className="ht-card__title">Thông tin người dùng</h2>
          <p className="ht-card__sub">Bấm biểu tượng bút để sửa. Mục có ổ khóa không sửa được.</p>
        </div>
        <Icon name="usercircle" size={22} style={{ color: 'var(--primary-light)' }} />
      </div>
      <dl className="ht-profile-details">
        {rowsOf(user).map(({ label, value, mono, edit }) => (
          <React.Fragment key={label}>
            <dt className={edit ? undefined : 'is-locked'}>{label}</dt>
            <dd className={edit ? undefined : 'is-locked'} data-testid={edit ? `profile-row-${edit.key}` : undefined}>
              {edit && editing === edit.key ? (
                <form className="ht-profile-edit" onSubmit={(e) => { e.preventDefault(); void save(label, edit); }}>
                  <input className="ht-input" data-testid={`profile-${edit.key}`} aria-label={label} autoFocus inputMode={edit.numeric ? 'numeric' : undefined} placeholder={edit.placeholder}
                    aria-invalid={!!error || undefined} value={draft} disabled={busy} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') stop(); }} />
                  <button type="submit" className="ht-btn ht-btn--primary ht-btn--sm" data-testid="profile-save" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
                  <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="profile-cancel" disabled={busy} onClick={stop}>Hủy</button>
                  {error && <div className="ht-error" role="alert" data-testid="profile-save-error"><Icon name="alert" /><span>{error}</span></div>}
                </form>
              ) : (
                <>
                  <span className={mono ? 'ht-mono' : undefined}>{value}</span>
                  {edit
                    ? <button type="button" className="ht-profile-pen" data-testid={`profile-edit-${edit.key}`} aria-label={`Sửa ${label.toLowerCase()}`} title={`Sửa ${label.toLowerCase()}`} disabled={busy} onClick={() => start(edit)}><Icon name="edit" size={16} /></button>
                    : <Icon name="lock" size={14} />}
                </>
              )}
            </dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
};
