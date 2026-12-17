import 'server-only';
import type { Prisma } from '@/lib/generated/prisma/client';
import type { Tx } from '@/lib/db';
import { prisma } from '@/lib/db';

const SENSITIVE = /password|secret|token|code_verifier|session|cookie|totp|voucher_?code|seed/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE.test(k) ? '[REDACTED]' : redact(v, depth + 1);
    }
    return out;
  }
  if (typeof value === 'bigint') return value.toString();
  return value;
}

export interface AuditEntry {
  actorType: 'USER' | 'ADMIN' | 'SYSTEM' | 'DEV';
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
}

export async function audit(db: Tx | typeof prisma, e: AuditEntry): Promise<void> {
  await db.auditLog.create({
    data: {
      actorType: e.actorType,
      actorId: e.actorId ?? null,
      action: e.action,
      entityType: e.entityType ?? null,
      entityId: e.entityId ?? null,
      beforeJson: (redact(e.before) ?? undefined) as Prisma.InputJsonValue | undefined,
      afterJson: (redact(e.after) ?? undefined) as Prisma.InputJsonValue | undefined,
      reason: e.reason ?? null,
    },
  });
}

/** Sự kiện tracking server-side (§10.3), dedupe theo eventId */
export async function track(db: Tx | typeof prisma, name: string, eventId: string, userId: string | null, props?: Record<string, unknown>): Promise<void> {
  await db.analyticsEvent.createMany({
    data: [{ eventId: `${name}:${eventId}`, name, userId, props: (props ?? undefined) as Prisma.InputJsonValue | undefined }],
    skipDuplicates: true,
  });
}
