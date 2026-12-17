import { describe, expect, it } from 'vitest';
import { validateEnv } from '@/lib/env';

const SECRET = 'k'.repeat(48);
const prod = (over: Record<string, string | undefined> = {}) => ({
  APP_ENV: 'production',
  APP_BASE_URL: 'https://noel.interdata.vn',
  DATABASE_URL: 'postgresql://u:p@db:5432/dato',
  SESSION_SECRET: SECRET,
  FRAUD_HASH_SECRET: 'f'.repeat(48),
  ALLOW_MOCK_AUTH: 'false',
  DEV_TOOLS_ENABLED: 'false',
  EMAIL_TRANSPORT: 'smtp',
  SMTP_HOST: 'smtp.example.test',
  EMAIL_FROM: 'InterData Noel <noreply@example.test>',
  CAPTCHA_PROVIDER: 'turnstile',
  TURNSTILE_SITE_KEY: 'site',
  TURNSTILE_SECRET_KEY: 'secret-value',
  GOOGLE_CLIENT_ID: 'id.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'google-secret-value',
  ...over,
});

describe('validateEnv — chốt chặn production (AUTH-05)', () => {
  it('production hợp lệ → không lỗi', () => {
    expect(validateEnv(prod()).errors).toEqual([]);
  });
  it('production + ALLOW_MOCK_AUTH=true (đăng nhập giả lập) → lỗi', () => {
    expect(validateEnv(prod({ ALLOW_MOCK_AUTH: 'true' })).errors.join()).toMatch(/ALLOW_MOCK_AUTH/);
  });
  it('production + hộp thư giả lập (EMAIL_TRANSPORT=dev) → lỗi', () => {
    expect(validateEnv(prod({ EMAIL_TRANSPORT: 'dev' })).errors.join()).toMatch(/EMAIL_TRANSPORT=dev/);
  });
  it('production KHÔNG có SMTP (EMAIL_TRANSPORT=none / mặc định) + có Google → hợp lệ', () => {
    expect(validateEnv(prod({ EMAIL_TRANSPORT: undefined, SMTP_HOST: undefined, EMAIL_FROM: undefined })).errors).toEqual([]);
    expect(validateEnv(prod({ EMAIL_TRANSPORT: 'none', SMTP_HOST: undefined, EMAIL_FROM: undefined })).env.EMAIL_TRANSPORT).toBe('none');
  });
  it('production không có cả Google lẫn SMTP → lỗi (người chơi không thể xác minh để nhận quà)', () => {
    const r = validateEnv(prod({ EMAIL_TRANSPORT: 'none', GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined }));
    expect(r.errors.join()).toMatch(/Google OAuth .* hoặc SMTP/);
  });
  it('SMTP thiếu host/from → lỗi', () => {
    expect(validateEnv(prod({ SMTP_HOST: undefined })).errors.join()).toMatch(/SMTP_HOST/);
    expect(validateEnv(prod({ EMAIL_FROM: undefined })).errors.join()).toMatch(/EMAIL_FROM/);
  });
  it('Google OAuth: thiếu một nửa cấu hình → lỗi; không cấu hình cả hai → hợp lệ (ẩn nút Google)', () => {
    expect(validateEnv(prod({ GOOGLE_CLIENT_SECRET: undefined })).errors.join()).toMatch(/GOOGLE_CLIENT_ID/);
    expect(validateEnv(prod({ GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined })).errors).toEqual([]);
  });
  it('CAPTCHA: production bắt buộc turnstile; mock bị chặn; turnstile thiếu key → lỗi', () => {
    expect(validateEnv(prod({ CAPTCHA_PROVIDER: 'none' })).errors.join()).toMatch(/turnstile/);
    expect(validateEnv(prod({ CAPTCHA_PROVIDER: 'mock' })).errors.join()).toMatch(/CAPTCHA_PROVIDER=mock/);
    expect(validateEnv(prod({ TURNSTILE_SECRET_KEY: undefined })).errors.join()).toMatch(/TURNSTILE/);
  });
  it('production + DEV_TOOLS_ENABLED → lỗi', () => {
    expect(validateEnv(prod({ DEV_TOOLS_ENABLED: 'true' })).errors.join()).toMatch(/DEV_TOOLS_ENABLED/);
  });
  it('production + base URL http → lỗi', () => {
    expect(validateEnv(prod({ APP_BASE_URL: 'http://noel.interdata.vn' })).errors.join()).toMatch(/HTTPS/);
  });
  it('production + secret placeholder → lỗi', () => {
    expect(validateEnv(prod({ SESSION_SECRET: 'replace_in_local_environment_with_a_long_random_string' })).errors.join()).toMatch(/placeholder/);
  });
  it('development + đăng nhập giả lập, không cấu hình email → ok (mặc định none)', () => {
    const r = validateEnv({
      APP_ENV: 'development',
      APP_BASE_URL: 'http://localhost:3000',
      DATABASE_URL: 'postgresql://x',
      SESSION_SECRET: SECRET,
      FRAUD_HASH_SECRET: SECRET,
      ALLOW_MOCK_AUTH: 'true',
      DEV_TOOLS_ENABLED: 'true',
    });
    expect(r.errors).toEqual([]);
    expect(r.env.EMAIL_TRANSPORT).toBe('none');
  });
  it('staging + ALLOW_MOCK_AUTH → lỗi', () => {
    expect(validateEnv(prod({ APP_ENV: 'staging', ALLOW_MOCK_AUTH: 'true' })).errors.length).toBeGreaterThan(0);
  });
  it('secret quá ngắn → lỗi', () => {
    expect(validateEnv(prod({ SESSION_SECRET: 'short' })).errors.length).toBeGreaterThan(0);
  });
});
