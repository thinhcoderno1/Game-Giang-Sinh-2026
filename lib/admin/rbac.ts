import { AppError } from '@/lib/server/errors';

export type AdminRole = 'OWNER' | 'OPERATOR' | 'ANALYST';
export interface AdminActor {
  id: string;
  username: string;
  role: AdminRole;
}

export const ROLE_LABEL: Record<AdminRole, string> = { OWNER: 'Owner', OPERATOR: 'Operator', ANALYST: 'Analyst (chỉ đọc)' };

/** Guard RBAC phía server. Role luôn lấy từ DB (requireAdmin), không tin frontend. */
export function assertRole(actor: AdminActor | null | undefined, roles: AdminRole[]): asserts actor is AdminActor {
  if (!actor) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập quản trị.');
  if (!roles.includes(actor.role)) throw new AppError('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
}

export const CAN_OPERATE: AdminRole[] = ['OWNER', 'OPERATOR'];
export const CAN_READ: AdminRole[] = ['OWNER', 'OPERATOR', 'ANALYST'];

/** Định danh tài khoản Game hiển thị cho admin (email). Analyst chỉ thấy dạng che: "ng…@gmail.com". */
export function maskAccount(account: string, actor: AdminActor): string {
  if (actor.role !== 'ANALYST') return account;
  const at = account.indexOf('@');
  if (at > 0) return `${account.slice(0, Math.min(2, at))}…${account.slice(at)}`;
  return maskId(account, actor);
}

/** Che PII cho Analyst */
export function maskId(id: string, actor: AdminActor): string {
  if (actor.role !== 'ANALYST') return id;
  if (id.length <= 4) return '****';
  return `${id.slice(0, 2)}…${id.slice(-3)}`;
}
