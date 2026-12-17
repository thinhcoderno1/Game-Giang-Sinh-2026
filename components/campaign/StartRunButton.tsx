'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Play } from 'lucide-react';
import { api } from '@/lib/client/api';
import { play } from '@/lib/client/sound';
import { useToast } from '@/components/ui/Toast';
import { useCaptchaGate } from '@/components/game/CaptchaGate';
import { VERIFY_GUIDE, isVerificationError } from '@/components/game/engineMeta';

/**
 * Nút DUY NHẤT tiêu một lượt chơi (POST /api/runs/start). Đăng nhập / xem hướng dẫn không bao giờ gọi API này.
 * Bấm nhiều lần → server trả về lượt đang mở, không tiêu thêm lượt.
 */
export function StartRunButton({ label = 'Bắt đầu lượt chơi', disabled = false, className = 'btn btn-primary btn-hero' }: { label?: string; disabled?: boolean; className?: string }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const { guard, gate } = useCaptchaGate();
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={busy || disabled}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          const r = await guard(() => api<{ runId: string; runNumber: number; alreadyActive: boolean }>('/api/runs/start', { method: 'POST' }));
          if (!r.ok) {
            setBusy(false);
            play('error');
            return toast(isVerificationError(r.error.code) ? `${r.error.message} ${VERIFY_GUIDE}` : r.error.message, 'error');
          }
          play('extraRun');
          if (r.data.alreadyActive) {
            setBusy(false);
            router.refresh();
            return;
          }
          router.push(`/game/${r.data.runId}/1/1`);
        }}
      >
        <Play size={20} aria-hidden /> {busy ? 'Đang chuẩn bị bản đồ…' : label}
      </button>
      {gate}
    </>
  );
}
