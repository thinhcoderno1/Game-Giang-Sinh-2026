import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export const verifyHref = (returnTo: string) => `/xac-thuc-email?returnTo=${encodeURIComponent(returnTo)}`;

export function VerifyNotice({ returnTo, reason }: { returnTo: string; reason: string }) {
  return (
    <div className="g-banner g-banner--warn mb-4" role="status">
      <ShieldCheck size={18} aria-hidden className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">Xác minh email để {reason}</p>
        <p className="mt-0.5 text-sm text-quest-muted">Bạn chỉ cần xác minh một lần. Trong lúc đó, bạn vẫn có thể chơi và tích điểm.</p>
        <Link href={verifyHref(returnTo)} prefetch={false} className="btn btn-primary mt-2 !min-h-10 text-sm">
          Xác minh ngay
        </Link>
      </div>
    </div>
  );
}
