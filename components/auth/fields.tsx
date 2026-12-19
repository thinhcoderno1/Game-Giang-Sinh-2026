'use client';
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';

/** Ô nhập có nhãn, lỗi hiển thị NGAY BÊN DƯỚI ô (aria-describedby/aria-invalid cho trình đọc màn hình) */
export function TextField({ label, error, hint, ...input }: { label: string; error?: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className="auth-field">
      <label htmlFor={id} className="auth-label">{label}</label>
      <input id={id} className="auth-input" aria-invalid={!!error} aria-describedby={error || hint ? msgId : undefined} {...input} />
      {error ? (
        <p id={msgId} className="auth-error">{error}</p>
      ) : hint ? (
        <p id={msgId} className="auth-hint">{hint}</p>
      ) : null}
    </div>
  );
}

/** Ô mật khẩu có nút hiện/ẩn. Không giới hạn kiểu ký tự → dùng được passphrase và password manager. */
export function PasswordField({ label, error, hint, ...input }: { label: string; error?: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const msgId = `${id}-msg`;
  const [show, setShow] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={id} className="auth-label">{label}</label>
      <div className="auth-pw">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className="auth-input"
          aria-invalid={!!error}
          aria-describedby={error || hint ? msgId : undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...input}
        />
        <button type="button" className="auth-pw-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={show} aria-controls={id}>
          {show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
      {error ? (
        <p id={msgId} className="auth-error">{error}</p>
      ) : hint ? (
        <p id={msgId} className="auth-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ busy, children, disabled }: { busy: boolean; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="submit" className="btn btn-primary auth-submit" disabled={busy || disabled} aria-busy={busy}>
      {busy && <LoaderCircle size={18} className="auth-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Divider() {
  return (
    <div className="auth-divider" role="separator" aria-label="Hoặc">
      <span>Hoặc</span>
    </div>
  );
}

/** Logo "G" chính thức của Google (theo hướng dẫn thương hiệu Sign in with Google) */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}

/** Chuyển sang Google OAuth (GET → server tạo state/PKCE/nonce). Ẩn thao tác nếu Google chưa được cấu hình. */
/** link = liên kết Google vào tài khoản ĐANG đăng nhập (dùng để xác minh tài khoản) */
export function GoogleButton({ enabled, returnTo, link = false, label = 'Đăng nhập bằng Google' }: { enabled: boolean; returnTo: string; link?: boolean; label?: string }) {
  const [going, setGoing] = useState(false);
  if (!enabled) {
    return (
      <button type="button" className="btn auth-google" disabled title="Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET">
        <GoogleMark /> {label}
      </button>
    );
  }
  return (
    <a
      href={`/auth/google/start?${link ? 'link=1&' : ''}returnTo=${encodeURIComponent(returnTo)}`}
      className="btn auth-google"
      aria-disabled={going}
      onClick={(e) => {
        if (going) e.preventDefault();
        setGoing(true);
      }}
    >
      {going ? <LoaderCircle size={18} className="auth-spin" aria-hidden /> : <GoogleMark />} {label}
    </a>
  );
}

export function FormAlert({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  return (
    <div className={`auth-alert auth-alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
