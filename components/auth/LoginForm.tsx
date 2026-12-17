'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { api } from '@/lib/client/api';
import { fieldErrors, loginSchema, type FieldErrors } from '@/lib/auth/schemas';
import { CaptchaField, type CaptchaConfig } from './CaptchaField';
import { Divider, FormAlert, GoogleButton, PasswordField, SubmitButton, TextField } from './fields';

export function LoginForm({
  captcha,
  googleEnabled,
  returnTo,
  linkToken,
  linkEmail,
  notice,
}: {
  captcha: CaptchaConfig;
  googleEnabled: boolean;
  returnTo: string;
  linkToken?: string;
  linkEmail?: string;
  notice?: { tone: 'error' | 'success' | 'info'; text: string } | null;
}) {
  const [email, setEmail] = useState(linkEmail ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [needCaptcha, setNeedCaptcha] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const inFlight = useRef(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return; // chặn gửi trùng (double click / Enter liên tục)
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password, remember, returnTo, linkToken, captchaToken: captchaToken ?? undefined });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    inFlight.current = true;
    setBusy(true);
    const r = await api<{ redirect: string }>('/api/auth/login', { method: 'POST', body: parsed.data });
    if (r.ok) {
      window.location.assign(r.data.redirect);
      return; // giữ trạng thái loading cho tới khi chuyển trang
    }
    inFlight.current = false;
    setBusy(false);
    if (needCaptcha) {
      // token Turnstile chỉ dùng một lần → xóa và làm mới widget
      setCaptchaToken(null);
      setCaptchaReset((n) => n + 1);
    }
    if (r.error.code === 'CAPTCHA_REQUIRED') {
      setNeedCaptcha(true);
      setFormError('Vui lòng hoàn tất bước xác minh bên dưới rồi đăng nhập lại.');
    } else if (r.error.fields) setErrors(r.error.fields);
    else setFormError(r.error.message);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="auth-form" aria-describedby={formError ? 'login-err' : undefined}>
      {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
      {linkToken && (
        <FormAlert tone="info">
          Email <b>{linkEmail}</b> đã có tài khoản. Nhập mật khẩu để <b>liên kết Google</b> với tài khoản này — lần sau bạn có thể đăng nhập bằng Google.
        </FormAlert>
      )}
      {formError && (
        <div id="login-err">
          <FormAlert tone="error">{formError}</FormAlert>
        </div>
      )}
      <TextField
        label="Email"
        type="email"
        name="email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
        maxLength={254}
        readOnly={!!linkToken}
      />
      <PasswordField label="Mật khẩu" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} maxLength={256} />
      <div className="auth-row">
        <label className="auth-check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>Ghi nhớ đăng nhập</span>
        </label>
        <Link href="/quen-mat-khau" className="auth-link">Quên mật khẩu?</Link>
      </div>
      {needCaptcha && <CaptchaField config={captcha} onToken={setCaptchaToken} resetKey={captchaReset} />}
      <SubmitButton busy={busy}>{busy ? 'Đang đăng nhập…' : linkToken ? 'Đăng nhập & liên kết Google' : 'Đăng nhập'}</SubmitButton>
      {!linkToken && (
        <>
          <Divider />
          <GoogleButton enabled={googleEnabled} returnTo={returnTo} />
        </>
      )}
      <p className="auth-switch">
        Chưa có tài khoản?{' '}
        <Link href={`/dang-ky${returnTo !== '/game' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`} className="auth-link">Đăng ký ngay</Link>
      </p>
    </form>
  );
}
