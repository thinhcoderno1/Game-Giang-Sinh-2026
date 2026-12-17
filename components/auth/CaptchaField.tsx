'use client';
import { useEffect, useRef, useState } from 'react';

export interface CaptchaConfig {
  provider: 'none' | 'mock' | 'turnstile';
  siteKey: string | null;
}

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loader: Promise<void> | null = null;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loader ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loader = null;
      reject(new Error('turnstile load failed'));
    };
    document.head.appendChild(s);
  });
  return loader;
}

/**
 * Ô xác minh chống bot cho form công khai.
 * - turnstile: widget Cloudflare Turnstile (thường tự vượt qua, không cần thao tác).
 * - mock: CHỈ dev — ô "Tôi không phải máy" (token mock-pass).
 * - none: không hiển thị gì.
 * `resetKey` đổi giá trị → làm mới widget (token Turnstile chỉ dùng được một lần); bên gọi tự xóa token đã lưu.
 */
export function CaptchaField({ config, onToken, resetKey = 0 }: { config: CaptchaConfig; onToken: (token: string | null) => void; resetKey?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Ô mock: đánh dấu theo lượt resetKey → đổi resetKey là tự bỏ chọn (không cần setState trong effect)
  const [checkedFor, setCheckedFor] = useState<number | null>(null);
  const checked = checkedFor === resetKey;
  const cb = useRef(onToken);
  useEffect(() => {
    cb.current = onToken;
  });

  useEffect(() => {
    if (config.provider !== 'turnstile' || !config.siteKey || !box.current) return;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: config.siteKey,
          language: 'vi',
          theme: 'light',
          callback: (t: string) => cb.current(t),
          'expired-callback': () => cb.current(null),
          'error-callback': () => cb.current(null),
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [config.provider, config.siteKey]);

  useEffect(() => {
    // Bên gọi tự xóa token cũ khi tăng resetKey; ở đây chỉ làm mới widget Turnstile
    if (resetKey === 0) return;
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, [resetKey]);

  if (config.provider === 'none') return null;
  if (config.provider === 'mock') {
    return (
      <label className="auth-captcha-mock">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => {
            setCheckedFor(e.target.checked ? resetKey : null);
            onToken(e.target.checked ? 'mock-pass' : null);
          }}
        />
        <span>Tôi không phải máy</span>
        <span className="dev-badge">DEV</span>
      </label>
    );
  }
  return (
    <div>
      <div ref={box} className="auth-captcha" />
      {failed && <p className="auth-error" role="alert">Không tải được bước xác minh chống bot. Vui lòng tải lại trang.</p>}
    </div>
  );
}
