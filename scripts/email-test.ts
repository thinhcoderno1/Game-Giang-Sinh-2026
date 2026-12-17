// Kiểm tra cấu hình SMTP (ví dụ Maileroo) — gửi 1 thư thử. KHÔNG in mật khẩu/secret.
// Dùng: pnpm email:test --to ban@congty.vn [--env .env.production.local]
import { config } from 'dotenv';
import nodemailer from 'nodemailer';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const envFile = arg('env');
if (envFile) config({ path: envFile, override: true });
config();

const to = arg('to');
const e = process.env;
const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'EMAIL_FROM'].filter((k) => !e[k]);
if (!to) {
  console.error('Thiếu --to <email nhận thư thử>.');
  process.exit(1);
}
if (missing.length) {
  console.error(`Thiếu biến: ${missing.join(', ')}${envFile ? ` (trong ${envFile} hoặc .env)` : ''}.`);
  process.exit(1);
}
const port = Number(e.SMTP_PORT ?? 587);
const secure = e.SMTP_SECURE === 'true' || e.SMTP_SECURE === '1';
console.log(`[email:test] EMAIL_TRANSPORT=${e.EMAIL_TRANSPORT ?? '(trống)'} · máy chủ ${e.SMTP_HOST}:${port} · ${secure ? 'TLS (465)' : 'STARTTLS'} · người gửi ${e.EMAIL_FROM}`);
if (e.EMAIL_TRANSPORT !== 'smtp') console.warn('[email:test] Lưu ý: EMAIL_TRANSPORT chưa là "smtp" — game sẽ chưa gửi mail dù thư thử thành công.');

const t = nodemailer.createTransport({ host: e.SMTP_HOST, port, secure, requireTLS: !secure, auth: { user: e.SMTP_USER!, pass: e.SMTP_PASSWORD! } });
try {
  await t.verify();
  console.log('[email:test] Đăng nhập SMTP: OK');
  const info = await t.sendMail({
    from: e.EMAIL_FROM,
    to,
    subject: 'DATO Christmas Quest — thư thử cấu hình email',
    text: 'Nếu bạn nhận được thư này, cấu hình gửi email của game đã hoạt động. Hãy kiểm tra thư không nằm trong Spam.',
  });
  console.log(`[email:test] Đã gửi tới ${to} (message id ${info.messageId}). Kiểm tra hộp thư và thư mục Spam.`);
} catch (err) {
  const x = err as { code?: string; responseCode?: number; message?: string };
  console.error(`[email:test] THẤT BẠI: ${x.code ?? ''} ${x.responseCode ?? ''} ${(x.message ?? String(err)).replace(e.SMTP_PASSWORD ?? '\u0000', '***')}`);
  process.exit(1);
}
