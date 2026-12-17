// Tạo tài khoản quản trị (không có đăng ký tự do qua web).
// Dùng: pnpm admin:create --username ops01 --role OPERATOR [--totp]
// --skip-existing: nếu username đã có thì bỏ qua (thoát 0) — dùng khi tự tạo admin lúc deploy (docker-migrate.sh).
// Mật khẩu: lấy từ biến môi trường ADMIN_PASSWORD (≥ 12 ký tự); nếu không có sẽ sinh ngẫu nhiên và in ra MỘT lần.
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../lib/admin/password';
import { generateTotpSecret, otpauthUri } from '../lib/admin/totp';
import { scriptPrisma } from './prisma-client';

const ROLES = ['OWNER', 'OPERATOR', 'ANALYST'] as const;
type Role = (typeof ROLES)[number];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return undefined;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : undefined;
}

async function main(): Promise<void> {
  const username = arg('username');
  const role = arg('role')?.toUpperCase();
  const withTotp = process.argv.includes('--totp');
  const skipExisting = process.argv.includes('--skip-existing');
  if (!username || !/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
    throw new Error('Thiếu hoặc sai --username (3–40 ký tự: chữ, số, . _ -).');
  }
  if (!role || !ROLES.includes(role as Role)) throw new Error(`Thiếu hoặc sai --role (${ROLES.join(' | ')}).`);

  const envPw = process.env.ADMIN_PASSWORD;
  const generated = !envPw;
  const password = envPw ?? randomBytes(18).toString('base64url');
  const passwordHash = hashPassword(password); // ném lỗi nếu < 12 ký tự

  const prisma = scriptPrisma();
  try {
    const exists = await prisma.adminUser.findUnique({ where: { username } });
    if (exists && skipExisting) {
      console.log(`Admin "${username}" đã tồn tại — bỏ qua (không đổi mật khẩu).`);
      return;
    }
    if (exists) throw new Error(`Tài khoản "${username}" đã tồn tại. Không ghi đè.`);
    const totpSecret = withTotp ? generateTotpSecret() : null;
    const admin = await prisma.adminUser.create({ data: { username, passwordHash, role: role as Role, totpSecret } });
    await prisma.auditLog.create({
      data: { actorType: 'SYSTEM', actorId: 'cli:create-admin', action: 'ADMIN_CREATED', entityType: 'admin_user', entityId: admin.id, afterJson: { username, role, totp: withTotp } },
    });
    console.log(`Đã tạo admin "${username}" (vai trò ${role}).`);
    if (generated) {
      console.log('Mật khẩu (chỉ hiển thị MỘT lần, hãy lưu vào trình quản lý mật khẩu):');
      console.log(`  ${password}`);
    }
    if (totpSecret) {
      console.log('TOTP đã bật. Quét URI sau bằng ứng dụng xác thực (chỉ hiển thị một lần):');
      console.log(`  ${otpauthUri(totpSecret, username)}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
