'use client';
import { useEffect, useState } from 'react';

/** Đếm ngược theo GIỜ SERVER (lệch giờ máy khách được bù bằng offset lúc tải trang). Chỉ để hiển thị. */
export function Countdown({ serverNow, target, label, endedText }: { serverNow: string; target: string; label: string; endedText: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const offset = new Date(serverNow).getTime() - Date.now();
    const tick = () => setLeft(Math.max(0, new Date(target).getTime() - (Date.now() + offset)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [serverNow, target]);
  if (left === null) return <div className="h-[72px]" aria-hidden />;
  if (left <= 0) return <p className="text-lg font-bold text-gold-300">{endedText}</p>;
  const s = Math.floor(left / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: 'ngày' },
    { v: Math.floor((s % 86400) / 3600), l: 'giờ' },
    { v: Math.floor((s % 3600) / 60), l: 'phút' },
    { v: s % 60, l: 'giây' },
  ];
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-mist">{label}</p>
      <div className="flex gap-2" role="timer" aria-live="off" aria-label={`${label}: ${parts.map((p) => `${p.v} ${p.l}`).join(' ')}`}>
        {parts.map((p) => (
          <div key={p.l} className="min-w-[60px] rounded-lg border border-signal/20 bg-night-950/70 px-2 py-1.5 text-center">
            <div className="font-mono text-2xl font-bold tabular-nums text-snow">{String(p.v).padStart(2, '0')}</div>
            <div className="text-[10px] uppercase tracking-wider text-mist">{p.l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
