'use client';
import { useEffect, useState } from 'react';

/** Tuyết rơi nhẹ bằng CSS (không canvas). Tắt khi prefers-reduced-motion hoặc thiết bị yếu. */
export function Snow({ density = 1 }: { density?: number }) {
  const [flakes, setFlakes] = useState<{ left: number; size: number; dur: number; delay: number; drift: number; op: number }[]>([]);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cores = navigator.hardwareConcurrency ?? 4;
    const base = window.innerWidth < 640 ? 14 : 28;
    const n = Math.round(base * density * (cores <= 2 ? 0.4 : 1));
    // Vị trí ngẫu nhiên chỉ để trang trí (không liên quan nghiệp vụ). Tạo sau khung hình đầu để không chặn hydrate.
    const raf = requestAnimationFrame(() => setFlakes(
      Array.from({ length: n }, () => ({
        left: Math.random() * 100,
        size: 2 + Math.random() * 3.5,
        dur: 9 + Math.random() * 10,
        delay: -Math.random() * 18,
        drift: -30 + Math.random() * 60,
        op: 0.35 + Math.random() * 0.5,
      })),
    ));
    return () => cancelAnimationFrame(raf);
  }, [density]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-full bg-snow"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.op,
            animation: `snow-fall ${f.dur}s linear ${f.delay}s infinite`,
            ['--drift' as string]: `${f.drift}px`,
            willChange: 'transform',
          }}
        />
      ))}
    </div>
  );
}
