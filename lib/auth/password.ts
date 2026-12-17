import 'server-only';
import { hash, verify } from '@node-rs/argon2';

/**
 * Mật khẩu người chơi: Argon2id (OWASP 2024: m=19 MiB, t=2, p=1). Chỉ lưu chuỗi PHC — không bao giờ lưu/ghi log plaintext.
 * (Mật khẩu admin dùng scrypt riêng ở lib/admin/password.ts.)
 */
// algorithm 2 = Argon2id (enum Algorithm là const enum, không import được khi isolatedModules)
const OPTS = { algorithm: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashUserPassword(password: string): Promise<string> {
  return hash(password, OPTS);
}

export async function verifyUserPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) {
    // Vẫn tốn thời gian tương đương để không lộ "email có tồn tại hay không" qua thời gian phản hồi
    await verify(await dummyHash(), password).catch(() => false);
    return false;
  }
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}

let dummy: Promise<string> | null = null;
function dummyHash(): Promise<string> {
  dummy ??= hash('dummy-password-for-timing', OPTS);
  return dummy;
}
