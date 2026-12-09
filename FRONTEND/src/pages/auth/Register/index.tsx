import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../../../api/authApi';
import type { ApiError } from '../../../api/http';
import { AuthShell } from '../../../components/auth/AuthShell';
import { Icon } from '../../../components/ui/Icon';
import {
  Busy,
  Callout,
  EMAIL_RE,
  EMAIL_RULE,
  Field,
  PASSWORD_RE,
  PASSWORD_RULE,
  PHONE_RE,
  PHONE_RULE,
  PasswordInput,
  StrengthMeter,
  TextInput,
  USERNAME_RE,
  USERNAME_RULE,
  normalizePhone,
} from '../../../components/ui/Ht';
import { useForm } from '../../../hooks/useForm';
import { USE_BACKEND } from '../../../api/beClient';
import { OtpStep } from './OtpStep';

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const [doneUser, setDoneUser] = useState<string | null>(null);
  const [count, setCount] = useState(3);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [otpFor, setOtpFor] = useState<{ email: string; ttlSeconds: number } | null>(null);

  const form = useForm(
    {
      fullname: '',
      username: '',
      phone: '',
      email: '',
      password: '',
    },
    (v) => ({
      username: !v.username
        ? 'Vui lòng nhập tên đăng nhập'
        : !USERNAME_RE.test(v.username.trim())
          ? USERNAME_RULE
          : undefined,
      phone: !v.phone
        ? 'Vui lòng nhập số điện thoại'
        : !PHONE_RE.test(normalizePhone(v.phone))
          ? PHONE_RULE
          : undefined,
      email: !v.email
        ? 'Vui lòng nhập email'
        : !EMAIL_RE.test(v.email.trim())
          ? EMAIL_RULE
          : undefined,
      password: !v.password
        ? 'Vui lòng nhập mật khẩu'
        : !PASSWORD_RE.test(v.password)
          ? PASSWORD_RULE
          : undefined,
    })
  );

  useEffect(() => {
    if (!doneUser) return;
    if (count <= 0) {
      navigate('/login');
      return;
    }
    const t = window.setTimeout(() => setCount((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [doneUser, count, navigate]);

  const payload = () => {
    const v = form.values;
    return { fullname: v.fullname.trim() || v.username.trim(), username: v.username.trim(), email: v.email.trim(), phone: normalizePhone(v.phone), password: v.password };
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (!form.check()) return;
    form.setSubmitting(true);
    try {
      const res = await authApi.register(payload());
      if (res.otpRequired) setOtpFor({ email: res.email, ttlSeconds: res.ttlSeconds });
      else setDoneUser(form.values.username);
    } catch (err) {
      const e = err as ApiError;
      if (e?.fields) form.setServerErrors(e.fields);
      else if (e?.field) form.setServerErrors({ [e.field]: e.message ?? 'Giá trị không hợp lệ.' });
      else form.setServerErrors({ email: e?.message || 'Đã có lỗi xảy ra, vui lòng thử lại.' });
    } finally {
      form.setSubmitting(false);
    }
  };

  const step1Done = !!otpFor || !!doneUser;
  const step2Active = !!otpFor && !doneUser;

  return (
    <AuthShell
      narrow
      eyebrow="Cổng Chủ ngựa Cao cấp"
      headline="Đăng ký tài khoản Chủ ngựa"
      lede="Hoàn tất xác thực bảo mật 2 lớp để kích hoạt quyền truy cập dữ liệu sinh trắc học và hồ sơ thú y thời gian thực."
      points={[
        {
          step: 1,
          active: !step1Done,
          done: step1Done,
          statusLabel: step1Done ? 'Đã hoàn thành' : 'Đang thực hiện',
          title: 'Bước 1 · Thông tin tài khoản',
          text: 'Tên đăng nhập, số điện thoại, email nhận thông báo và mật khẩu.',
        },
        {
          step: 2,
          active: step2Active,
          done: !!doneUser,
          statusLabel: doneUser ? 'Đã hoàn thành' : step2Active ? 'Đang thực hiện' : 'Chờ xác thực',
          title: 'Bước 2 · Xác thực OTP Email',
          text: 'Nhập mã OTP 6 chữ số gửi tới email để kích hoạt tài khoản Chủ ngựa.',
        },
      ]}
      asideFoot={(
        <div className="ht-auth__benefits">
          <div className="ht-auth__benefits-title">Quyền lợi cổng Chủ ngựa</div>
          <div className="ht-auth__benefits-item"><i><Icon name="pulse" size={14} /></i><span>Giám sát sinh trắc học IoT 24/7</span></div>
          <div className="ht-auth__benefits-item"><i><Icon name="heart" size={14} /></i><span>Hồ sơ y tế & phác đồ thú y minh bạch</span></div>
          <div className="ht-auth__benefits-item"><i><Icon name="shield" size={14} /></i><span>Đối soát VNPay & đăng ký giải đấu</span></div>
        </div>
      )}
      barRight={
        <Link className="ht-btn ht-btn--secondary ht-btn--sm" to="/login">
          <Icon name="back" size={14} />Quay lại Đăng nhập
        </Link>
      }
    >
      {doneUser ? (
        <>
          <div className="ht-done">
            <span className="ht-done__icon">
              <Icon name="check" />
            </span>
            <h1 className="ht-auth__title" style={{ fontSize: 24, lineHeight: '32px' }}>
              Đăng ký thành công!
            </h1>
            <p className="ht-auth__sub" style={{ marginBottom: 20 }}>
              Tài khoản <b style={{ color: 'var(--foreground)' }}>Chủ ngựa</b>{' '}
              <span className="ht-mono">@{doneUser}</span> đã được tạo.
              <br />
              Đang chuyển về trang đăng nhập sau{' '}
              <b style={{ color: 'var(--foreground)' }}>{Math.max(count, 0)}</b> giây…
            </p>
            <Link className="ht-btn ht-btn--primary" to="/login">
              Về trang đăng nhập ngay
            </Link>
            <div className="ht-progress">
              <i style={{ width: `${((3 - count) / 3) * 100}%`, transition: 'width 1s linear' }} />
            </div>
          </div>
          <Callout tone="info" title="Bước tiếp theo" style={{ marginTop: 8 }}>
            Đăng nhập, vào <b>Ngựa của tôi → Đăng ký ngựa mới</b> để gửi hồ sơ cho Quản lý CLB
            duyệt.
          </Callout>
        </>
      ) : otpFor ? (
        <OtpStep email={otpFor.email} ttlSeconds={otpFor.ttlSeconds} demoHint={!USE_BACKEND}
          onVerify={(otp) => authApi.register(payload(), otp)} onResend={() => authApi.register(payload())}
          onBack={() => setOtpFor(null)} onDone={() => setDoneUser(form.values.username)} />
      ) : (
        <>
          <h1 className="ht-auth__title">Tạo tài khoản Chủ ngựa</h1>
          <p className="ht-auth__sub">
            Thông tin dùng để đăng nhập và nhận thông báo hóa đơn, thi đấu.
          </p>

          {submitAttempted && Object.keys(form.errors).length > 0 && (
            <Callout
              tone="danger"
              title={`Vui lòng kiểm tra ${Object.keys(form.errors).length} lỗi trước khi đăng ký`}
              style={{ marginBottom: 20 }}
            >
              <ul className="ht-form-error-list">
                {Object.entries(form.errors).map(([field, message]) => (
                  <li key={field}>{message}</li>
                ))}
              </ul>
            </Callout>
          )}

          <form onSubmit={onSubmit} noValidate>
            <Field label="Họ và tên" htmlFor="fullname" hint="Không bắt buộc — để trống sẽ dùng tên đăng nhập">
              <TextInput
                icon="user"
                autoComplete="name"
                placeholder="Nguyễn Văn Minh"
                {...form.field('fullname')}
              />
            </Field>
            <div className="ht-grid-2">
              <Field label="Tên đăng nhập" htmlFor="username" required error={form.errors.username}>
                <TextInput
                  icon="at"
                  autoComplete="username"
                  placeholder="vd: nguyenminh"
                  {...form.field('username')}
                />
              </Field>
              <Field label="Số điện thoại" htmlFor="phone" required error={form.errors.phone}>
                <TextInput
                  icon="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="090 123 4567"
                  {...form.field('phone')}
                />
              </Field>
            </div>
            <Field label="Email" htmlFor="email" required error={form.errors.email}>
              <TextInput
                icon="mail"
                type="email"
                autoComplete="email"
                placeholder="ban@vidu.vn"
                {...form.field('email')}
              />
            </Field>
            <Field label="Mật khẩu" htmlFor="password" required error={form.errors.password}>
              <PasswordInput
                autoComplete="new-password"
                placeholder="Tối thiểu 8 ký tự"
                {...form.field('password')}
              />
              <StrengthMeter value={form.values.password} showLabel={!form.errors.password} />
            </Field>

            <div className="ht-row-between" style={{ marginTop: 8 }}>
              <Link className="ht-btn ht-btn--secondary" to="/login">
                <Icon name="back" />
                Quay lại
              </Link>
              <button
                type="submit"
                className="ht-btn ht-btn--primary"
                style={{ padding: '0 28px' }}
                disabled={form.submitting}
                aria-busy={form.submitting || undefined}
              >
                <Busy busy={form.submitting} label="Đang xử lý…">
                  <span>Đăng ký</span>
                  <Icon name="arrow" />
                </Busy>
              </button>
            </div>
          </form>

          <div className="ht-auth__footer">
            Đã có tài khoản?{' '}
            <Link className="ht-link" to="/login">
              Đăng nhập
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
};
