import 'server-only';
import { cookies } from 'next/headers';
import { getEnv } from '@/lib/env';
import { hmac, randomToken, signPayload, verifyPayload } from './crypto';

/**
 * Định danh thiết bị (V2 §5 — phát hiện nhiều tài khoản trên một thiết bị).
 * Cookie `dq_dev` chứa một ID ngẫu nhiên có ký HMAC (không chứa thông tin cá nhân, không fingerprint trình duyệt).
 * DB chỉ lưu HMAC của ID (`sessions.device_hash`) — không lưu giá trị thô.
 * Giới hạn: người dùng xóa cookie / dùng trình duyệt ẩn danh sẽ có ID mới → đây chỉ là MỘT lớp tín hiệu, không phải bằng chứng.
 */
export const DEVICE_COOKIE = 'dq_dev';
const DEVICE_TTL_SEC = 400 * 24 * 3600;

export function deviceHashOf(id: string): string {
  return hmac(getEnv().FRAUD_HASH_SECRET, `device:${id}`).slice(0, 32);
}

/** Đọc hoặc cấp cookie thiết bị (chỉ gọi trong route handler / server action). Trả về hash để lưu vào session. */
export async function ensureDeviceId(): Promise<string> {
  const jar = await cookies();
  const current = verifyPayload<{ id: string }>('device', jar.get(DEVICE_COOKIE)?.value);
  if (current && typeof current.id === 'string' && current.id.length >= 16 && current.id.length <= 64) return deviceHashOf(current.id);
  const id = randomToken(18);
  jar.set(DEVICE_COOKIE, signPayload('device', { id }), {
    httpOnly: true,
    secure: getEnv().APP_BASE_URL.startsWith('https://'),
    sameSite: 'lax',
    path: '/',
    maxAge: DEVICE_TTL_SEC,
  });
  return deviceHashOf(id);
}
