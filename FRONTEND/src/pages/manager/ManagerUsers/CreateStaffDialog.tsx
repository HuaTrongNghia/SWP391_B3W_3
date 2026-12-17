import React from 'react';
import { BE_STAFF_ROLE, managerApi, type ManagedUser, type StaffRole } from '../../../api/managerApi';
import { USE_BACKEND } from '../../../api/beClient';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { useForm } from '../../../hooks/useForm';
import { Callout, Dialog, EMAIL_RE, EMAIL_RULE, Field, PASSWORD_RE, PASSWORD_RULE, PHONE_RE, PHONE_RULE, PasswordInput, TextInput, USERNAME_RE, USERNAME_RULE, normalizePhone, useToast } from '../../../components/ui/Ht';
import { ROLE_LABEL } from '../../../components/layout/nav';

const STAFF_ROLES: StaffRole[] = ['HeadTrainer', 'Veterinarian', 'Groom', 'WarehouseManager'];

export const CreateStaffDialog: React.FC<{ onClose: () => void; onDone: (u: ManagedUser) => void }> = ({ onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const toast = useToast();
  const form = useForm(
    { role: 'HeadTrainer', fullName: '', username: '', email: '', phone: '', password: '' },
    (v) => ({
      fullName: v.fullName.trim() ? undefined : 'Vui lòng nhập họ và tên',
      username: !v.username.trim() ? 'Vui lòng nhập tên đăng nhập' : !USERNAME_RE.test(v.username.trim()) ? USERNAME_RULE : PHONE_RE.test(v.username.trim()) ? 'Tên đăng nhập không được có dạng số điện thoại.' : undefined,
      email: !v.email.trim() ? 'Vui lòng nhập email' : !EMAIL_RE.test(v.email.trim()) ? EMAIL_RULE : undefined,
      phone: !v.phone.trim() ? 'Vui lòng nhập số điện thoại' : !PHONE_RE.test(normalizePhone(v.phone)) ? PHONE_RULE : undefined,
      password: !v.password ? 'Vui lòng nhập mật khẩu tạm' : !PASSWORD_RE.test(v.password) ? PASSWORD_RULE : undefined,
    }),
  );
  const role = form.values.role as StaffRole;
  const supported = (r: StaffRole) => !USE_BACKEND || !!BE_STAFF_ROLE[r];
  const setRole = (r: StaffRole) => form.setValues((s) => ({ ...s, role: r }));

  const problems = error.split('\n').filter(Boolean);

  const submit = async () => {
    if (!form.check()) return;
    const v = form.values;
    const out: { user?: ManagedUser } = {};
    const ok = await run(async () => {
      const { emailNote, emailFailed, ...user } = await managerApi.createStaff({ ...v, role }, actor);
      out.user = user;
      toast(emailNote || `Đã tạo tài khoản ${v.username.trim()} · ${ROLE_LABEL[role]}. Chờ nhân viên xác nhận email.`);
      if (emailFailed) window.alert(emailNote);
    });
    if (ok && out.user) onDone(out.user);
  };

  return (
    <Dialog open onClose={onClose} icon="usercog" tone="brand" width={640} busy={busy} busyLabel="Đang tạo…"
      title="Tạo tài khoản nhân viên" sub="Nhân viên không tự đăng ký. Quản lý CLB tạo tài khoản và gửi tên đăng nhập + mật khẩu tạm cho nhân viên."
      confirmLabel="Tạo tài khoản" onConfirm={submit} testId="create-staff-dialog">
      {problems.length === 1 && <Callout tone="danger" testId="create-staff-error" style={{ marginBottom: 14 }}>{problems[0]}</Callout>}
      {problems.length > 1 && (
        <Callout tone="danger" testId="create-staff-error" style={{ marginBottom: 14 }} title={`Có ${problems.length} lỗi cần sửa:`}>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </Callout>
      )}

      <div className="ht-label" style={{ marginBottom: 8 }}>Vai trò</div>
      <div className="ht-roles" style={{ marginBottom: 16 }}>
        {STAFF_ROLES.map((r) => (
          <label key={r} className="ht-role">
            <input type="radio" name="staff-role" value={r} checked={role === r} disabled={!supported(r)} onChange={() => setRole(r)} />
            {ROLE_LABEL[r]}{!supported(r) && ' · backend chưa hỗ trợ'}
          </label>
        ))}
      </div>

      <Field label="Họ và tên" htmlFor="fullName" required error={form.errors.fullName}>
        <TextInput icon="user" placeholder="VD: Trần Đức Hùng" {...form.field('fullName')} />
      </Field>
      <div className="ht-grid-2">
        <Field label="Tên đăng nhập" htmlFor="username" required error={form.errors.username}>
          <TextInput icon="at" autoComplete="off" placeholder="vd: duchung" {...form.field('username')} />
        </Field>
        <Field label="Mật khẩu tạm" htmlFor="password" required error={form.errors.password}>
          <PasswordInput autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" {...form.field('password')} />
        </Field>
      </div>
      <div className="ht-grid-2">
        <Field label="Email" htmlFor="email" required error={form.errors.email}>
          <TextInput icon="mail" type="email" placeholder="ten@horsetrack.vn" {...form.field('email')} />
        </Field>
        <Field label="Số điện thoại" htmlFor="phone" required error={form.errors.phone}>
          <TextInput icon="phone" type="tel" placeholder="090 123 4567" {...form.field('phone')} />
        </Field>
      </div>
    </Dialog>
  );
};
