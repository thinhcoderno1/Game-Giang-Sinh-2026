import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export const verifyHref = (returnTo: string) => `/xac-thuc-email?returnTo=${encodeURIComponent(returnTo)}`;

/**
 * Nhắc xác minh tài khoản (1 lần, bằng Google). Chơi không cần xác minh; chỉ cần khi mở kho quà / dùng quà
 * và để lượt mời của bạn bè được tính. Máy chủ vẫn tự kiểm tra — đây chỉ là hướng dẫn.
 */
export function VerifyNotice({ returnTo, reason }: { returnTo: string; reason: string }) {
  return (
    <div className="g-banner g-banner--warn mb-4" role="status">
      <ShieldCheck size={18} aria-hidden className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">Xác minh tài khoản để {reason}</p>
        <p className="mt-0.5 text-sm text-quest-muted">Chỉ 1 lần, mất khoảng 10 giây bằng tài khoản Google. Bạn vẫn chơi và tích điểm bình thường khi chưa xác minh.</p>
        <Link href={verifyHref(returnTo)} prefetch={false} className="btn btn-primary mt-2 !min-h-10 text-sm">
          Xác minh ngay
        </Link>
      </div>
    </div>
  );
}
