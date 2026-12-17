'use client';

export interface ApiError {
  code: string;
  message: string;
  retryable: boolean;
  /** Lỗi theo từng ô của form (khi server kiểm tra lại dữ liệu) */
  fields?: Partial<Record<string, string>>;
}
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

function csrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)dq_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]!) : '';
}

/** Gọi API của game. Mutation tự gắn x-csrf-token (double-submit). Không bao giờ ném lỗi — trả ApiResult. */
export async function api<T>(path: string, init: { method?: 'GET' | 'POST'; body?: unknown; keepalive?: boolean } = {}): Promise<ApiResult<T>> {
  const method = init.method ?? 'GET';
  try {
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: init.keepalive,
      headers: method === 'POST' ? { 'content-type': 'application/json', 'x-csrf-token': csrfToken() } : undefined,
      body: method === 'POST' ? JSON.stringify(init.body ?? {}) : undefined,
    });
    const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
    if (!json) return { ok: false, error: { code: 'NETWORK', message: 'Không nhận được phản hồi từ máy chủ.', retryable: true } };
    return json;
  } catch {
    return { ok: false, error: { code: 'NETWORK', message: 'Mất kết nối mạng. Vui lòng thử lại.', retryable: true } };
  }
}
