/**
 * Quy tắc kiểm tra form tài khoản — DÙNG CHUNG client (báo lỗi ngay dưới ô) và server (kiểm tra lại, không tin client).
 * Không import 'server-only'.
 */
import { z } from 'zod';

export const PASSWORD_MIN = 8;
/** Đủ dài cho passphrase / password manager; chặn chuỗi khổng lồ làm chậm Argon2 */
export const PASSWORD_MAX = 256;
export const NAME_MAX = 60;

/** Chữ cái mọi ngôn ngữ (có dấu tiếng Việt), khoảng trắng, dấu nháy, gạch nối, dấu chấm */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}' .-]*$/u;

export function normalizeEmail(v: string): string {
  return v.trim().toLowerCase();
}

export const nameField = z
  .string()
  .transform((v) => v.normalize('NFC').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(1, 'Vui lòng nhập họ và tên.')
      .max(NAME_MAX, `Họ và tên tối đa ${NAME_MAX} ký tự.`)
      .regex(NAME_RE, 'Họ và tên chỉ gồm chữ cái (có dấu), khoảng trắng và dấu gạch nối.'),
  );

export const emailField = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.string().min(1, 'Vui lòng nhập email.').max(254, 'Email quá dài.').pipe(z.email('Email không đúng định dạng.')));

export const passwordField = z
  .string()
  .min(PASSWORD_MIN, `Mật khẩu tối thiểu ${PASSWORD_MIN} ký tự.`)
  .max(PASSWORD_MAX, `Mật khẩu tối đa ${PASSWORD_MAX} ký tự.`);

const captchaToken = z.string().max(4096).optional();

/** Vẫn báo "nhập lại không khớp" khi các ô KHÁC còn lỗi (mặc định Zod bỏ qua refine cấp object nếu có lỗi) */
function bothPasswords(p: { value: unknown }): boolean {
  const v = p.value as { password?: unknown; confirmPassword?: unknown } | null;
  return typeof v?.password === 'string' && typeof v.confirmPassword === 'string';
}

export const registerSchema = z
  .object({
    name: nameField,
    email: emailField,
    password: passwordField,
    confirmPassword: z.string().max(PASSWORD_MAX),
    acceptTerms: z.literal(true, { error: 'Vui lòng đồng ý Điều khoản tham gia và Chính sách bảo mật.' }),
    returnTo: z.string().max(200).optional(),
    captchaToken,
  })
  .strict()
  .refine((b) => b.password === b.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp.', when: bothPasswords });

export const loginSchema = z
  .object({
    email: emailField,
    password: z.string().min(1, 'Vui lòng nhập mật khẩu.').max(PASSWORD_MAX),
    remember: z.boolean().default(false),
    returnTo: z.string().max(200).optional(),
    /** Token liên kết Google đang chờ (khi email Google trùng tài khoản đã có) */
    linkToken: z.string().max(200).optional(),
    captchaToken,
  })
  .strict();

export const forgotSchema = z.object({ email: emailField, captchaToken }).strict();

export const resetSchema = z
  .object({
    token: z.string().min(20).max(200),
    password: passwordField,
    confirmPassword: z.string().max(PASSWORD_MAX),
  })
  .strict()
  .refine((b) => b.password === b.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp.', when: bothPasswords });

export const resendSchema = z.object({ captchaToken, returnTo: z.string().max(200).optional() }).strict();
export const verifyEmailSchema = z.object({ token: z.string().min(20).max(200) }).strict();

export type FieldErrors = Partial<Record<string, string>>;

/** Lỗi Zod → { tênTrường: thông báo đầu tiên } để hiển thị dưới từng ô */
export function fieldErrors(err: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? '_');
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
