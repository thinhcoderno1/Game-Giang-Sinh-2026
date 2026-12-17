import 'server-only';
import type { NextResponse } from 'next/server';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { fail, ok } from '@/lib/server/http';
import { requireAdmin } from './auth';
import type { AdminActor, AdminRole } from './rbac';

/** Khung chung cho mutation admin: CSRF → phiên admin + RBAC (role từ DB) → rate limit → handler */
export async function adminMutation(roles: AdminRole[], fn: (a: AdminActor) => Promise<unknown>): Promise<NextResponse> {
  try {
    await assertCsrf();
    const a = await requireAdmin(roles);
    enforce('admin', a.id);
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
}

export async function adminRead(roles: AdminRole[], fn: (a: AdminActor) => Promise<unknown>): Promise<NextResponse> {
  try {
    const a = await requireAdmin(roles);
    enforce('admin', a.id);
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
}
