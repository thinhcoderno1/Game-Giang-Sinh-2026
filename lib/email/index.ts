import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { prisma } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { VOUCHER_INBOX_HINT } from '@/lib/rewards/delivery';

/**
 * Gửi email giao dịch (xác thực email, đặt lại mật khẩu, nhận voucher).
 * - smtp: nodemailer qua SMTP_* (InterData cung cấp). Bắt buộc trên staging/production (env.ts).
 * - dev: CHỈ development/test — lưu thư vào bảng dev_mail_outbox (xem ở /dev), không gửi ra ngoài.
 * Không ghi nội dung thư / link chứa token vào log.
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let transporter: Transporter | null = null;
function smtp(): Transporter {
  if (transporter) return transporter;
  const e = getEnv();
  transporter = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_SECURE,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD ?? '' } : undefined,
    requireTLS: !e.SMTP_SECURE,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
}

export async function sendMail(mail: Mail): Promise<void> {
  const e = getEnv();
  if (e.EMAIL_TRANSPORT === 'dev') {
    await prisma.devMail.create({ data: { to: mail.to, subject: mail.subject, text: mail.text } });
    return;
  }
  try {
    await smtp().sendMail({ from: e.EMAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
  } catch (err) {
    // Chỉ log loại lỗi — không log người nhận/nội dung
    console.error('[email] send failed:', err instanceof Error ? err.name : 'unknown');
    throw err;
  }
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Khung thư đơn giản, tương thích client email (inline style, màu InterData: #031677 / #0043ec) */
function layout(title: string, intro: string, cta: { label: string; url: string }, outro: string, voucher?: { code: string; instructions: string }): string {
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#eef3ff;font-family:Arial,Helvetica,sans-serif;color:#031677">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#031677;color:#ffffff;padding:18px 24px;font-weight:800;font-size:16px">InterData · Giáng sinh 2026</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 12px;font-size:20px">${esc(title)}</h1>
<p style="margin:0 0 20px;line-height:1.6;color:#33415c">${esc(intro)}</p>
${voucher ? `<p style="margin:0 0 12px;padding:12px;background:#eef3ff">Mã voucher<br><strong style="font-family:monospace;font-size:20px;word-break:break-all">${esc(voucher.code)}</strong></p>
<p style="margin:0 0 20px;line-height:1.6;color:#33415c">${esc(voucher.instructions)}</p>` : ''}
<p style="margin:0 0 20px"><a href="${esc(cta.url)}" style="display:inline-block;background:#0043ec;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">${esc(cta.label)}</a></p>
<p style="margin:0 0 8px;font-size:13px;color:#5b6785;line-height:1.6">${esc(outro)}</p>
<p style="margin:0;font-size:12px;color:#5b6785;word-break:break-all">${esc(cta.url)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export function verificationMail(to: string, name: string, url: string): Mail {
  const intro = `Chào ${name}, nhấn nút bên dưới để xác minh tài khoản DATO Christmas Quest 2026 của bạn (cần để mở kho quà, dùng quà và để lượt mời được tính).`;
  const outro = 'Liên kết có hiệu lực 24 giờ và chỉ dùng được một lần. Nếu bạn không đăng ký, hãy bỏ qua email này.';
  return {
    to,
    subject: 'Xác minh tài khoản — DATO Christmas Quest 2026',
    text: `${intro}\n\n${url}\n\n${outro}`,
    html: layout('Xác minh tài khoản của bạn', intro, { label: 'Xác minh tài khoản', url }, outro),
  };
}

export function resetMail(to: string, name: string, url: string): Mail {
  const intro = `Chào ${name}, chúng tôi nhận được yêu cầu đặt lại mật khẩu tài khoản DATO Christmas Quest 2026 của bạn.`;
  const outro = 'Liên kết có hiệu lực 30 phút và chỉ dùng được một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này — mật khẩu hiện tại vẫn giữ nguyên.';
  return {
    to,
    subject: 'Đặt lại mật khẩu — DATO Christmas Quest 2026',
    text: `${intro}\n\n${url}\n\n${outro}`,
    html: layout('Đặt lại mật khẩu', intro, { label: 'Đặt mật khẩu mới', url }, outro),
  };
}

export function rewardVoucherMail(to: string, reward: { name: string; conditions: string; expiresAt: Date }, code: string): Mail {
  const deadline = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(reward.expiresAt);
  const title = 'Voucher DATO Christmas Quest 2026';
  const intro = `Phần quà của bạn: ${reward.name}. Hạn dùng trước ${deadline} (giờ Việt Nam).`;
  const instructions = `Nhập mã khi đặt hàng hoặc gia hạn gói đủ điều kiện trên Portal InterData. ${reward.conditions}`;
  const url = new URL('/rewards', getEnv().APP_BASE_URL).href;
  return {
    to,
    subject: title,
    text: `${intro}\n\nMã voucher: ${code}\n\n${instructions}\n\n${VOUCHER_INBOX_HINT}\n\nKho quà của tôi: ${url}`,
    html: layout(title, intro, { label: 'Xem Kho quà của tôi', url }, VOUCHER_INBOX_HINT, { code, instructions }),
  };
}
