import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getEnv } from '@/lib/env';

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('base64url');
}

export function hmac(secret: string, input: string): string {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Ký một payload JSON ngắn (cookie referral, mock auth code). Không dùng để mã hóa dữ liệu bí mật. */
export function signPayload(purpose: string, payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${hmac(getEnv().SESSION_SECRET, `${purpose}:${body}`)}`;
}

export function verifyPayload<T>(purpose: string, token: string | undefined | null): T | null {
  if (!token || token.length > 2048) return null;
  const idx = token.lastIndexOf('.');
  if (idx <= 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  if (!safeEqual(sig, hmac(getEnv().SESSION_SECRET, `${purpose}:${body}`))) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

/** Băm IP/User-Agent cho tín hiệu chống gian lận — không lưu giá trị thô */
export function fingerprintHash(kind: 'ip' | 'ua', value: string | null): string | null {
  if (!value) return null;
  return hmac(getEnv().FRAUD_HASH_SECRET, `${kind}:${value}`).slice(0, 32);
}

/** Mã giới thiệu ngẫu nhiên, không chứa thông tin cá nhân; bỏ ký tự dễ nhầm */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function referralCode(length = 8): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i]! % ALPHABET.length];
  return out;
}
