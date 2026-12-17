import { z } from 'zod';
import { createAdminSession, verifyAdminCredentials } from '@/lib/admin/auth';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

const body = z
  .object({
    username: z.string().trim().min(1).max(64),
    password: z.string().min(1).max(256),
    totp: z.string().trim().regex(/^\d{6}$/).optional().or(z.literal('')),
  })
  .strict();

export async function POST(req: Request) {
  try {
    await assertCsrf();
    const b = body.parse(await readJson(req));
    const meta = await getRequestMeta();
    enforce('adminLogin', `u:${b.username.toLowerCase()}`, meta.ipHash);
    if (meta.ipHash) enforce('adminLogin', `ip:${meta.ipHash}`);
    const admin = await verifyAdminCredentials(b.username, b.password, b.totp || undefined);
    await createAdminSession(admin.id);
    return ok({ username: admin.username, role: admin.role });
  } catch (e) {
    return fail(e);
  }
}
