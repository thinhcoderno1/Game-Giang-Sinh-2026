// Phần chạy trên Node.js của chốt chặn khởi động — tách riêng để không bị biên dịch cho Edge runtime.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { validateEnv } from './lib/env';

export function startupGuard(): void {
  const appEnv = process.env.APP_ENV ?? 'development';
  const strict = appEnv === 'production' || appEnv === 'staging';
  const problems: string[] = [];

  const { errors } = validateEnv(process.env);
  problems.push(...errors);

  const brandDir = path.join(process.cwd(), 'public', 'assets', 'brand');
  const has = (names: string[]) => names.some((n) => existsSync(path.join(brandDir, n)));
  const assetProblems: string[] = [];
  if (!has(['interdata-logo.webp']) || !has(['interdata-logo-white.webp'])) assetProblems.push('Thiếu logo InterData chính thức (public/assets/brand/interdata-logo.webp và interdata-logo-white.webp — xem BRAND_TOKENS.md)');
  if (!has(['dato-hero-pose.svg']) || !has(['dato-front.svg'])) assetProblems.push('Thiếu mascot DATO chính thức (public/assets/brand/dato-hero-pose.svg và dato-front.svg — xem BRAND_TOKENS.md)');
  if (appEnv === 'production') problems.push(...assetProblems);

  if (problems.length && strict) {
    console.error(`\n[KHỞI ĐỘNG BỊ TỪ CHỐI] APP_ENV=${appEnv}. Ứng dụng không phục vụ chương trình khi cấu hình chưa an toàn:\n - ${problems.join('\n - ')}\n`);
    process.exit(1);
  }
  const warnings = [...problems, ...(appEnv === 'production' ? [] : assetProblems)];
  if (warnings.length) {
    console.warn(`[cảnh báo khởi động] APP_ENV=${appEnv}:\n - ${[...new Set(warnings)].join('\n - ')}`);
  }
  if (process.env.ALLOW_MOCK_AUTH === 'true') {
    console.warn('[cảnh báo] Đang bật đăng nhập giả lập (ALLOW_MOCK_AUTH) — CHỈ dành cho development/test.');
  }
  if (process.env.EMAIL_TRANSPORT === 'dev') {
    console.warn('[cảnh báo] EMAIL_TRANSPORT=dev — email chỉ lưu vào hộp thư giả lập (/dev), không gửi ra ngoài.');
  }
  if ((process.env.EMAIL_TRANSPORT ?? 'none') === 'none') {
    console.warn('[thông tin] EMAIL_TRANSPORT=none — không gửi email: "Quên mật khẩu" chuyển sang liên hệ hỗ trợ, xác minh tài khoản chỉ bằng Google.');
  }
}
