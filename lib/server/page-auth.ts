import 'server-only';
import { redirect } from 'next/navigation';
import { getSessionUser, playGap } from '@/lib/auth/session';
import type { User } from '@/lib/generated/prisma/client';

/** Trang cá nhân: chưa đăng nhập → chuyển tới trang đăng nhập (giữ đường dẫn để quay lại) */
export async function pageUser(returnTo: string): Promise<User> {
  const u = await getSessionUser();
  if (!u) redirect(`/dang-nhap?returnTo=${encodeURIComponent(returnTo)}`);
  return u;
}

/**
 * Trang game (bản đồ, màn chơi, quà, mời bạn): đã đăng nhập + tài khoản đã kích hoạt. Không cần xác minh để chơi.
 * Bước cần xác minh (mở kho quà, gửi yêu cầu dùng quà) do API tự kiểm tra (requireVerifiedUser) — không chỉ ẩn giao diện.
 */
export async function pagePlayer(returnTo: string): Promise<User> {
  const u = await pageUser(returnTo);
  if (playGap(u)) redirect('/xac-thuc-email');
  return u;
}
