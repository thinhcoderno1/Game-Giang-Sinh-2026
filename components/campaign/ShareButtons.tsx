'use client';
import { Share2 } from 'lucide-react';
import { CopyButton } from './CopyButton';

/** Chia sẻ bằng thao tác chủ động của người dùng — không tự gửi, không đọc danh bạ */
export function ShareButtons({ link, text }: { link: string; text: string }) {
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
  const zalo = `https://zalo.me/share?url=${encodeURIComponent(link)}`;
  return (
    <div className="flex flex-wrap gap-2">
      <CopyButton text={link} />
      <a className="btn btn-secondary" href={fb} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a className="btn btn-secondary" href={zalo} target="_blank" rel="noopener noreferrer">Zalo</a>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={async () => {
          if (navigator.share) await navigator.share({ title: 'DATO Christmas Quest 2026', text, url: link }).catch(() => undefined);
          else await navigator.clipboard.writeText(`${text} ${link}`);
        }}
      >
        <Share2 size={16} /> Khác
      </button>
    </div>
  );
}
