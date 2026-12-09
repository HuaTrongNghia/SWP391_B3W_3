import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext';
import { ROLE_HOME } from '../../../api/mockData';
import type { ApiError } from '../../../api/http';
import { AuthShell } from '../../../components/auth/AuthShell';
import { Icon } from '../../../components/ui/Icon';
import { FormikProvider, useFormik } from 'formik';
import * as Yup from 'yup';
import { Busy, Callout } from '../../../components/ui/Ht';
import { FocusFirstError, FormikField } from '../../../components/form/FormikField';
import { PATH } from '../../../routers/routerPath';

const schema = Yup.object({
  username: Yup.string().trim().required('Vui lòng nhập tên đăng nhập, email hoặc số điện thoại'),
  password: Yup.string().required('Vui lòng nhập mật khẩu'),
});

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [params] = useSearchParams();
  const confirmed = params.get('confirmed');
  const confirmMessage = params.get('message');

  const formik = useFormik({
    initialValues: { username: '', password: '' },
    validationSchema: schema,
    onSubmit: async (v) => {
      setServerError('');
      try {
        const user = await login(v.username.trim(), v.password);
        navigate(ROLE_HOME[user.role], { replace: true });
      } catch (err) {
        setServerError((err as ApiError)?.message || 'Đăng nhập thất bại');
      }
    },
  });
  const submitting = formik.isSubmitting;

  return (
    <AuthShell
      eyebrow="Hệ sinh thái quản trị đua ngựa"
      headline="HorseTrack Equine OS 2.0"
      lede="Nền tảng điều hành chuồng trại thông minh, kết nối dữ liệu sinh trắc học thời gian thực và quy trình thú y chuẩn quốc tế."
      points={[
        { icon: 'pulse', title: 'Giám sát nhịp tim IoT trực tiếp', text: 'Theo dõi chỉ số sinh tồn và tự tạm dừng khi vượt ngưỡng 5 lần liên tiếp.' },
        { icon: 'shield', title: 'Phác đồ thú y khép kín', text: 'Quản lý hồ sơ bệnh án, khóa huấn luyện, tiêm phòng và kho thuốc liên thông.' },
        { icon: 'receipt', title: 'Thanh toán VNPay minh bạch', text: 'Đối soát chi phí lưu chuồng, điều trị theo giai đoạn và lệ phí giải đấu.' },
      ]}
      asideFoot={(
        <div className="ht-auth__telemetry">
          <div className="ht-auth__telemetry-top">
            <span className="ht-auth__telemetry-dot">Tín hiệu chuồng trại trực tiếp</span>
            <span className="ht-auth__telemetry-pill">Trạng thái ổn định</span>
          </div>
          <div className="ht-auth__telemetry-sub">Chuồng A-04 · Chiến mã #HT-09</div>
          <div className="ht-auth__telemetry-val">
            <b>42<small>BPM</small></b>
            <span>((•)) IoT Active</span>
          </div>
        </div>
      )}
      barRight={(
        <Link className="ht-btn ht-btn--secondary ht-btn--sm" to={PATH.landing}>
          <Icon name="back" size={14} />Trang giới thiệu
        </Link>
      )}
    >
      <h1 className="ht-auth__title">Đăng nhập hệ thống</h1>
      <p className="ht-auth__sub" data-testid="login-identifier-hint">Đăng nhập bằng tên đăng nhập, email hoặc số điện thoại.</p>

      {confirmed && (
        <Callout tone={confirmed === 'true' ? 'success' : 'danger'} testId="login-confirm-result" style={{ marginBottom: 16 }}>
          {confirmMessage || (confirmed === 'true' ? 'Đã xác nhận tài khoản. Đăng nhập bằng email và mật khẩu tạm trong email.' : 'Liên kết xác nhận không hợp lệ hoặc đã hết hạn.')}
        </Callout>
      )}
      {serverError && <Callout tone="danger" testId="login-error" style={{ marginBottom: 16 }}>{serverError}</Callout>}

      <FormikProvider value={formik}>
      <form onSubmit={formik.handleSubmit} noValidate data-testid="login-form">
        <FocusFirstError />
        <FormikField name="username" label="Tên đăng nhập / Email / SĐT" icon="user" autoComplete="username" placeholder="vd: quanly@horsetrack.vn hoặc 0901234567" />

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: -20 }}>
            <span />
            <Link className="ht-link" to="/forgot-password" style={{ fontSize: 13, position: 'relative', zIndex: 2 }}>Quên mật khẩu?</Link>
          </div>
          <FormikField name="password" label="Mật khẩu" password autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" />
        </div>

        <button type="submit" className="ht-btn ht-btn--primary ht-btn--block" data-testid="login-submit" style={{ marginTop: 8 }} disabled={submitting} aria-busy={submitting || undefined}>
          <Busy busy={submitting} label="Đang đăng nhập…"><span>Đăng nhập</span><Icon name="arrow" /></Busy>
        </button>
      </form>
      </FormikProvider>

      <div className="ht-auth__footer">Chưa có tài khoản chủ ngựa? <Link className="ht-link" to="/register">Đăng ký ngay</Link></div>
    </AuthShell>
  );
};
