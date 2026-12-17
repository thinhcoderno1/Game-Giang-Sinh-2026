/**
 * Kiểm tra biến môi trường. Production TỪ CHỐI KHỞI ĐỘNG nếu (AUTH-05):
 * - bật đăng nhập giả lập (ALLOW_MOCK_AUTH), DEV_TOOLS_ENABLED, hộp thư giả lập (EMAIL_TRANSPORT=dev)
 * - thiếu SMTP / Turnstile, cấu hình Google OAuth thiếu một nửa, APP_BASE_URL không phải HTTPS, secret yếu/placeholder
 * Tài khoản Game độc lập với Portal InterData (không kết nối DB/API Portal).
 */
import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  APP_BASE_URL: z.url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET phải dài ít nhất 32 ký tự'),
  FRAUD_HASH_SECRET: z.string().min(32, 'FRAUD_HASH_SECRET phải dài ít nhất 32 ký tự'),
  /** CHỈ dev/test: nút "Đăng nhập nhanh (DEV)" tạo tài khoản giả lập không cần email/mật khẩu */
  ALLOW_MOCK_AUTH: bool,
  DEV_TOOLS_ENABLED: bool,
  ALLOW_INDEXING: bool,
  PORTAL_BASE_URL: z.string().optional(),
  /** Trang đăng ký tài khoản Portal — chỉ hiển thị khi người chơi nhận quà cần cấp vào Portal */
  PORTAL_REGISTER_URL: z.string().optional(),
  SUPPORT_URL: z.string().optional(),
  /** Google OAuth (Google Cloud Console → OAuth client "Web application"). Trống cả hai → ẩn nút Google. */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** Mặc định APP_BASE_URL + /auth/google/callback — phải khớp "Authorized redirect URI" trên Google */
  GOOGLE_REDIRECT_URI: z.string().optional(),
  /** smtp (staging/production) | dev (CHỈ dev/test: lưu thư vào bảng dev_mail_outbox, xem tại /dev) */
  /** none = không gửi email (quên mật khẩu → liên hệ hỗ trợ; xác minh chỉ bằng Google) | smtp | dev (hộp thư giả lập) */
  EMAIL_TRANSPORT: z.enum(['none', 'smtp', 'dev']).default('none'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  /** true = TLS ngay từ đầu (cổng 465); false = STARTTLS (cổng 587) */
  SMTP_SECURE: bool,
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  /** VD: "InterData Noel <noreply@interdata.vn>" */
  EMAIL_FROM: z.string().optional(),
  /** CAPTCHA có điều kiện: none | mock (chỉ dev/test) | turnstile */
  CAPTCHA_PROVIDER: z.enum(['none', 'mock', 'turnstile']).default('none'),
  TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  BILLING_MODE: z.enum(['manual']).default('manual'),
  CAMPAIGN_SLUG: z.string().default('noel-2026'),
  TRUST_PROXY: bool,
});

export type Env = z.infer<typeof schema>;

const PLACEHOLDER = /replace_in|placeholder|changeme|example/i;

export function validateEnv(source: Record<string, string | undefined>): { env: Env; errors: string[] } {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    return { env: undefined as unknown as Env, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  }
  const env = parsed.data;
  const errors: string[] = [];
  const mockAllowedEnv = env.APP_ENV === 'development' || env.APP_ENV === 'test';
  if (env.ALLOW_MOCK_AUTH && !mockAllowedEnv) errors.push('ALLOW_MOCK_AUTH chỉ được bật ở development/test');
  if (env.EMAIL_TRANSPORT === 'dev' && !mockAllowedEnv) errors.push('EMAIL_TRANSPORT=dev chỉ được dùng ở development/test');
  if (env.EMAIL_TRANSPORT === 'smtp' && (!env.SMTP_HOST || !env.EMAIL_FROM)) errors.push('SMTP_HOST và EMAIL_FROM bắt buộc khi EMAIL_TRANSPORT=smtp');
  if (!!env.GOOGLE_CLIENT_ID !== !!env.GOOGLE_CLIENT_SECRET) errors.push('GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET phải cấu hình cùng nhau');
  if (env.DEV_TOOLS_ENABLED && !mockAllowedEnv) errors.push('DEV_TOOLS_ENABLED chỉ được bật ở development/test');
  if (env.CAPTCHA_PROVIDER === 'mock' && !mockAllowedEnv) errors.push('CAPTCHA_PROVIDER=mock chỉ được dùng ở development/test');
  if (env.CAPTCHA_PROVIDER === 'turnstile' && (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY)) {
    errors.push('TURNSTILE_SITE_KEY và TURNSTILE_SECRET_KEY bắt buộc khi CAPTCHA_PROVIDER=turnstile');
  }
  if (env.APP_ENV === 'production' || env.APP_ENV === 'staging') {
    if (env.ALLOW_MOCK_AUTH) errors.push('ALLOW_MOCK_AUTH phải là false trên staging/production');
    if (!env.APP_BASE_URL.startsWith('https://')) errors.push('APP_BASE_URL phải dùng HTTPS trên staging/production');
    if (PLACEHOLDER.test(env.SESSION_SECRET) || PLACEHOLDER.test(env.FRAUD_HASH_SECRET)) errors.push('Secret đang là placeholder');
    if (env.APP_ENV === 'production' && !(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) && env.EMAIL_TRANSPORT !== 'smtp') {
      errors.push('Production cần Google OAuth (GOOGLE_CLIENT_ID/SECRET) hoặc SMTP — nếu không, người chơi không thể xác minh tài khoản để nhận quà');
    }
    if (env.APP_ENV === 'production' && env.CAPTCHA_PROVIDER !== 'turnstile') errors.push('Production bắt buộc CAPTCHA_PROVIDER=turnstile (đăng ký/quên mật khẩu công khai)');
  }
  return { env, errors };
}

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const { env, errors } = validateEnv(process.env);
  if (errors.length) {
    throw new Error(`[env] Cấu hình không hợp lệ — từ chối phục vụ:\n - ${errors.join('\n - ')}`);
  }
  cached = env;
  return env;
}

export function isProductionLike(): boolean {
  const e = getEnv().APP_ENV;
  return e === 'production' || e === 'staging';
}

export function mockAuthEnabled(): boolean {
  const e = getEnv();
  return e.ALLOW_MOCK_AUTH && (e.APP_ENV === 'development' || e.APP_ENV === 'test');
}

export function googleEnabled(): boolean {
  const e = getEnv();
  return !!(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);
}

/** Có gửi được email không (SMTP thật hoặc hộp thư giả lập dev) */
export function emailEnabled(): boolean {
  return getEnv().EMAIL_TRANSPORT !== 'none';
}

/**
 * Có đang bật tính năng giả lập nào không (đăng nhập nhanh, công cụ dev, hộp thư giả, CAPTCHA giả).
 * Dải cảnh báo "Môi trường …" chỉ hiện khi có giả lập hoặc ở staging — chạy local không giả lập thì giống hệt bản thật.
 */
export function showEnvBanner(): boolean {
  const e = getEnv();
  if (e.APP_ENV === 'production') return false;
  if (e.APP_ENV === 'staging') return true;
  return e.ALLOW_MOCK_AUTH || e.DEV_TOOLS_ENABLED || e.EMAIL_TRANSPORT === 'dev' || e.CAPTCHA_PROVIDER === 'mock';
}

export function devToolsEnabled(): boolean {
  const e = getEnv();
  return e.DEV_TOOLS_ENABLED && (e.APP_ENV === 'development' || e.APP_ENV === 'test');
}

/** Chỉ dùng trong test */
export function resetEnvCache(): void {
  cached = null;
}
