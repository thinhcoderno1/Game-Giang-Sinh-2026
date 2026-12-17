'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { api } from '@/lib/client/api';
import { fieldErrors, PASSWORD_MIN, registerSchema, type FieldErrors } from '@/lib/auth/schemas';
import { CaptchaField, type CaptchaConfig } from './CaptchaField';
import { Divider, FormAlert, GoogleButton, PasswordField, SubmitButton, TextField } from './fields';

type Field = 'name' | 'email' | 'password' | 'confirmPassword';

export function RegisterForm({ captcha, googleEnabled, returnTo, invited }: { captcha: CaptchaConfig; googleEnabled: boolean; returnTo: string; invited: boolean }) {
  const [v, setV] = useState<Record<Field, string>>({ name: '', email: '', password: '', confirmPassword: '' });
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const inFlight = useRef(false);

  const body = (over: Partial<Record<Field, string>> = {}) => ({ ...v, ...over, acceptTerms: accept, returnTo, captchaToken: captchaToken ?? undefined });

  /** Kiểm tra lại một ô khi rời ô (sau lần chạm đầu) — lỗi hiện ngay dưới ô */
  const validateField = (f: Field, over: Partial<Record<Field, string>> = {}) => {
    const r = registerSchema.safeParse(body(over));
    const all = r.success ? {} : fieldErrors(r.error);
    setErrors((prev) => ({ ...prev, [f]: all[f] }));
  };
  const bind = (f: Field) => ({
    value: v[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      setV((p) => ({ ...p, [f]: next }));
      if (touched[f] && errors[f]) validateField(f, { [f]: next });
    },
    onBlur: () => {
      setTouched((t) => ({ ...t, [f]: true }));
      if (v[f]) validateField(f);
    },
    error: errors[f],
  });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    setFormError(null);
    const parsed = registerSchema.safeParse(body());
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setTouched({ name: true, email: true, password: true, confirmPassword: true });
      return;
    }
    if (captcha.provider !== 'none' && !captchaToken) return setFormError('Vui lòng hoàn tất bước xác minh chống bot.');
    setErrors({});
    inFlight.current = true;
    setBusy(true);
    const r = await api<{ redirect: string }>('/api/auth/register', { method: 'POST', body: parsed.data });
    if (r.ok) {
      window.location.assign(r.data.redirect);
      return;
    }
    inFlight.current = false;
    setBusy(false);
    setCaptchaToken(null);
    setCaptchaReset((n) => n + 1); // token Turnstile chỉ dùng một lần
    if (r.error.code === 'EMAIL_TAKEN') setErrors({ email: r.error.message });
    else if (r.error.fields) setErrors(r.error.fields);
    else setFormError(r.error.message);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="auth-form">
      {invited && <FormAlert tone="info">Bạn được bạn bè mời tham gia. Tạo tài khoản, hoàn thành màn 1 và xác minh tài khoản (bằng Google) để lời mời được ghi nhận.</FormAlert>}
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      <TextField label="Họ và tên" name="name" autoComplete="name" maxLength={60} {...bind('name')} />
      <TextField label="Email" type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} {...bind('email')} />
      <PasswordField label="Mật khẩu" name="new-password" autoComplete="new-password" maxLength={256} hint={`Tối thiểu ${PASSWORD_MIN} ký tự. Nên dùng cụm từ dài hoặc trình quản lý mật khẩu.`} {...bind('password')} />
      <PasswordField label="Nhập lại mật khẩu" name="confirm-password" autoComplete="new-password" maxLength={256} {...bind('confirmPassword')} />
      <div className="auth-field">
        <label className="auth-check auth-check-top">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} aria-invalid={!!errors.acceptTerms} aria-describedby={errors.acceptTerms ? 'terms-err' : undefined} />
          <span>
            Tôi đồng ý với{' '}
            <Link href="/rules" target="_blank" className="auth-link">Điều khoản tham gia</Link> và{' '}
            <Link href="/privacy" target="_blank" className="auth-link">Chính sách bảo mật</Link>.
          </span>
        </label>
        {errors.acceptTerms && <p id="terms-err" className="auth-error">{errors.acceptTerms}</p>}
      </div>
      <CaptchaField config={captcha} onToken={setCaptchaToken} resetKey={captchaReset} />
      <SubmitButton busy={busy}>{busy ? 'Đang đăng ký…' : 'Đăng ký'}</SubmitButton>
      <Divider />
      <GoogleButton enabled={googleEnabled} returnTo={returnTo} />
      <p className="auth-switch">
        Đã có tài khoản?{' '}
        <Link href={`/dang-nhap${returnTo !== '/game' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`} className="auth-link">Đăng nhập</Link>
      </p>
    </form>
  );
}
