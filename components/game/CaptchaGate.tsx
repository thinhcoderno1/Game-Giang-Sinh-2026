'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { api, type ApiResult } from '@/lib/client/api';
import { CaptchaField } from '@/components/auth/CaptchaField';

type Provider = 'none' | 'mock' | 'turnstile';
interface CaptchaConfig {
  provider: Provider;
  siteKey: string | null;
}

/**
 * Cổng CAPTCHA dùng chung: bọc một lời gọi API; nếu server trả CAPTCHA_REQUIRED (HTTP 428) thì mở hộp xác minh,
 * xác minh xong sẽ gọi lại đúng thao tác ban đầu. Server vẫn là bên quyết định có cần CAPTCHA hay không.
 */
export function useCaptchaGate(): { guard: <T>(fn: () => Promise<ApiResult<T>>) => Promise<ApiResult<T>>; gate: ReactNode } {
  const [config, setConfig] = useState<CaptchaConfig | null>(null);
  const resolver = useRef<((passed: boolean) => void) | null>(null);

  const guard = useCallback(async <T,>(fn: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> => {
    let r = await fn();
    for (let attempt = 0; attempt < 2 && !r.ok && r.error.code === 'CAPTCHA_REQUIRED'; attempt++) {
      const cfg = await api<CaptchaConfig>('/api/captcha');
      const passed = await new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setConfig(cfg.ok ? cfg.data : { provider: 'none', siteKey: null });
      });
      if (!passed) return r;
      r = await fn();
    }
    return r;
  }, []);

  const finish = useCallback((passed: boolean) => {
    setConfig(null);
    resolver.current?.(passed);
    resolver.current = null;
  }, []);

  return { guard, gate: config ? <CaptchaModal config={config} onResult={finish} /> : null };
}

function CaptchaModal({ config, onResult }: { config: CaptchaConfig; onResult: (passed: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onResult(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onResult]);

  const verify = async (token: string) => {
    setBusy(true);
    setError(null);
    const r = await api<{ verified: boolean }>('/api/captcha', { method: 'POST', body: { token } });
    setBusy(false);
    if (!r.ok) return setError(r.error.message);
    onResult(true);
  };

  return (
    <div className="g-modal-backdrop" role="presentation">
      <div className="g-modal rack" role="dialog" aria-modal="true" aria-labelledby="captcha-title">
        <div className="flex items-start justify-between gap-3">
          <h2 id="captcha-title" className="flex items-center gap-2 text-lg font-bold">
            <ShieldCheck size={20} className="text-brand-600" aria-hidden /> Xác minh nhanh
          </h2>
          <button ref={closeRef} type="button" className="btn btn-ghost !min-h-10 !px-2.5" onClick={() => onResult(false)} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-sm text-quest-muted">Hệ thống cần xác nhận bạn không phải máy trước khi tiếp tục. Thao tác của bạn sẽ được thực hiện ngay sau khi xác minh.</p>
        {config.provider === 'mock' && (
          <label className="mt-4 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-quest-line bg-quest-canvas px-4">
            <input type="checkbox" className="h-6 w-6 accent-[var(--color-brand-500)]" disabled={busy} onChange={(e) => e.target.checked && void verify('mock-pass')} />
            <span className="font-semibold">Tôi không phải máy</span>
            <span className="dev-badge ml-auto">DEV</span>
          </label>
        )}
        {config.provider === 'turnstile' && (
          <div className="mt-4 rounded-xl bg-white p-2">
            <CaptchaField config={config} onToken={(t) => t && !busy && void verify(t)} />
          </div>
        )}
        {config.provider === 'none' && <p className="mt-4 text-sm text-quest-muted">Không tải được bước xác minh. Vui lòng tải lại trang và thử lại.</p>}
        {error && (
          <p className="mt-3 text-sm text-noel-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
