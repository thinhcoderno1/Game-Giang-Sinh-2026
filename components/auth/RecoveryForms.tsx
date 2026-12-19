'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { MailCheck, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/client/api';
import { fieldErrors, forgotSchema, PASSWORD_MIN, resetSchema, type FieldErrors } from '@/lib/auth/schemas';
import type { Env } from '@/lib/env';
import { CaptchaField, type CaptchaConfig } from './CaptchaField';
import { Divider, FormAlert, GoogleButton, PasswordField, SubmitButton, TextField } from './fields';

/** Bước 1 quên mật khẩu: nhập email. Thông báo thành công GIỐNG NHAU dù email có tồn tại hay không. */
export function ForgotForm({ captcha }: { captcha: CaptchaConfig }) {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const inFlight = useRef(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    setFormError(null);
    const parsed = forgotSchema.safeParse({ email, captchaToken: captchaToken ?? undefined });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    if (captcha.provider !== 'none' && !captchaToken) return setFormError('Vui lòng hoàn tất bước xác minh chống bot.');
    setErrors({});
    inFlight.current = true;
    setBusy(true);
    const r = await api<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: parsed.data });
    inFlight.current = false;
    setBusy(false);
    setCaptchaToken(null);
    setCaptchaReset((n) => n + 1);
    if (r.ok) setDone(r.data.message);
    else if (r.error.fields) setErrors(r.error.fields);
    else setFormError(r.error.message);
  };

  if (done) {
    return (
      <div className="auth-form">
        <div className="auth-done">
          <MailCheck size={36} aria-hidden />
          <p>{done}</p>
          <p className="auth-hint">Liên kết có hiệu lực 30 phút và chỉ dùng được một lần.</p>
        </div>
        <Link href="/dang-nhap" className="btn btn-primary auth-submit">Về trang đăng nhập</Link>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} noValidate className="auth-form">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      <TextField label="Email đã đăng ký" type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
      <CaptchaField config={captcha} onToken={setCaptchaToken} resetKey={captchaReset} />
      <SubmitButton busy={busy}>{busy ? 'Đang gửi…' : 'Gửi liên kết đặt lại mật khẩu'}</SubmitButton>
      <p className="auth-switch">
        Nhớ ra mật khẩu? <Link href="/dang-nhap" className="auth-link">Đăng nhập</Link>
      </p>
    </form>
  );
}

/** Bước 3–5: nhập mật khẩu mới + xác nhận → thành công → về trang đăng nhập */
export function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    setFormError(null);
    const parsed = resetSchema.safeParse({ token, password, confirmPassword });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    inFlight.current = true;
    setBusy(true);
    const r = await api<{ redirect: string }>('/api/auth/reset-password', { method: 'POST', body: parsed.data });
    if (r.ok) {
      window.location.assign(r.data.redirect);
      return;
    }
    inFlight.current = false;
    setBusy(false);
    if (r.error.fields) setErrors(r.error.fields);
    else setFormError(r.error.message);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="auth-form">
      {formError && (
        <FormAlert tone="error">
          {formError} <Link href="/quen-mat-khau" className="auth-link">Gửi lại liên kết</Link>
        </FormAlert>
      )}
      <PasswordField label="Mật khẩu mới" name="new-password" autoComplete="new-password" maxLength={256} value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={`Tối thiểu ${PASSWORD_MIN} ký tự.`} />
      <PasswordField label="Nhập lại mật khẩu mới" name="confirm-password" autoComplete="new-password" maxLength={256} value={confirmPassword} onChange={(e) => setConfirm(e.target.value)} error={errors.confirmPassword} />
      <SubmitButton busy={busy}>{busy ? 'Đang lưu…' : 'Đặt lại mật khẩu'}</SubmitButton>
    </form>
  );
}

/**
 * Xác minh tài khoản: chính là Google (1 Google ↔ 1 tài khoản Game). Nếu máy chủ có gửi mail:
 * thêm lựa chọn nhận link xác minh qua email (≥ 60 giây/lần, tối đa 5 thư/giờ).
 */
export function VerifyAccountPanel({
  email,
  returnTo,
  googleEnabled,
  emailTransport,
  devInboxHref,
  captcha,
  error,
}: {
  email: string;
  returnTo: string;
  googleEnabled: boolean;
  emailTransport: Env['EMAIL_TRANSPORT'];
  devInboxHref: string | null;
  captcha: CaptchaConfig;
  error: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(error ? { tone: 'error', text: error } : null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [showCaptcha, setShowCaptcha] = useState(false);
  const emailEnabled = emailTransport !== 'none' && !!email;
  const usesDevInbox = emailTransport === 'dev';

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const sendMail = async () => {
    if (busy || wait > 0) return;
    if (captcha.provider !== 'none' && !captchaToken) {
      setShowCaptcha(true);
      setMsg({ tone: 'error', text: 'Vui lòng hoàn tất bước xác minh chống bot rồi bấm gửi.' });
      return;
    }
    setBusy(true);
    const r = await api<{ retryAfterSec: number }>('/api/auth/resend-verification', { method: 'POST', body: { returnTo, captchaToken: captchaToken ?? undefined } });
    setBusy(false);
    setCaptchaToken(null);
    setCaptchaReset((n) => n + 1);
    if (r.ok) {
      setWait(r.data.retryAfterSec);
      setMsg({
        tone: 'success',
        text: usesDevInbox
          ? 'Đã lưu link xác minh vào hộp thư giả lập.'
          : 'Đã gửi link xác minh. Vui lòng kiểm tra hộp thư (cả mục Spam).',
      });
    } else {
      const m = /(\d+) giây/.exec(r.error.message);
      if (m) setWait(Number(m[1]));
      setMsg({ tone: 'error', text: r.error.message });
    }
  };

  return (
    <div className="auth-form">
      <div className="auth-why">
        <ShieldCheck size={22} aria-hidden />
        <div>
          <p className="auth-why-title">Quyền lợi sau khi xác minh email</p>
          <ul>
            <li>Mở kho quà cuối và nhận voucher qua email đã đăng ký</li>
            <li>Lấy đường dẫn và mã QR để mời bạn bè</li>
          </ul>
        </div>
      </div>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {emailEnabled && usesDevInbox && msg?.tone !== 'success' && (
        <p className="auth-hint">Bản thử nghiệm lưu thư xác minh vào hộp thư giả lập.</p>
      )}
      {emailEnabled && devInboxHref && (
        <Link href={devInboxHref} prefetch={false} className="auth-link text-sm">Mở hộp thư giả lập</Link>
      )}
      <GoogleButton enabled={googleEnabled} returnTo={returnTo} link label="Xác minh bằng Google" />
      {!googleEnabled && !emailEnabled && (
        <p className="auth-hint">Chức năng xác minh chưa được cấu hình. Vui lòng quay lại sau hoặc liên hệ hỗ trợ.</p>
      )}
      <p className="auth-hint">Mỗi tài khoản Google chỉ xác minh được một tài khoản Game. Game chỉ nhận tên, email và ảnh đại diện — không nhận mật khẩu Google.</p>
      {emailEnabled && (
        <>
          <Divider />
          {showCaptcha && <CaptchaField config={captcha} onToken={setCaptchaToken} resetKey={captchaReset} />}
          <button type="button" className="btn auth-google" onClick={sendMail} disabled={busy || wait > 0} aria-busy={busy}>
            {busy ? 'Đang gửi…' : wait > 0 ? `Gửi lại sau ${wait} giây` : 'Nhận link xác minh qua email'}
          </button>
          <p className="auth-hint">
            {usesDevInbox ? 'Địa chỉ đăng ký' : 'Gửi tới'} <b className="inline-block max-w-full [overflow-wrap:anywhere]">{email}</b>
          </p>
        </>
      )}
      <p className="auth-switch">
        <Link href={returnTo} className="auth-link">Để sau — quay lại chơi</Link>
      </p>
    </div>
  );
}
