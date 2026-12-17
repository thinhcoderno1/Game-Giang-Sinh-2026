import { ImageResponse } from 'next/og';
import { CAMPAIGN } from '@/lib/campaign/definition';

export const alt = `${CAMPAIGN.name} — ${CAMPAIGN.headline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Ảnh OG tự sinh theo màu thương hiệu (chỉ chữ + họa tiết rack/đường truyền; không vẽ logo/mascot, không tải phông/ảnh ngoài).
 * Thay bằng public/assets/brand/og-image.png khi InterData cung cấp ảnh chính thức.
 */
export default function OpenGraphImage() {
  const [a, b] = CAMPAIGN.headline.split('–').map((s) => s.trim());
  const leds = [0, 1, 2, 3, 4, 5, 6];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#070d1a', color: '#ffffff', position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 10, display: 'flex' }}>
          {Array.from({ length: 20 }, (_, i) => (
            <div key={i} style={{ flex: 1, background: i % 2 ? '#ffc247' : '#cf2638' }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 64px', width: 900 }}>
          <div style={{ fontSize: 28, color: '#5fb6ff', letterSpacing: 4, fontWeight: 700 }}>{CAMPAIGN.name.toUpperCase()}</div>
          <div style={{ fontSize: 64, fontWeight: 800, marginTop: 22, lineHeight: 1.05 }}>{a}</div>
          {b && <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, color: '#ffc247' }}>{b}</div>}
          <div style={{ fontSize: 30, marginTop: 30, color: '#cbd5f7' }}>{CAMPAIGN.subheadline}</div>
        </div>
        <div style={{ position: 'absolute', right: 56, top: 130, width: 200, height: 380, display: 'flex', flexDirection: 'column', gap: 12, padding: 16, background: '#102681', border: '3px solid #448dff', borderRadius: 18 }}>
          {leds.map((i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 36, padding: '0 12px', background: '#050a14', borderRadius: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: 5, background: i % 3 === 1 ? '#ffc247' : '#5fb6ff' }} />
              <div style={{ width: 10, height: 10, borderRadius: 5, background: '#2fb36f' }} />
              <div style={{ flex: 1, height: 3, background: '#4558a4', borderRadius: 2 }} />
            </div>
          ))}
          <div style={{ position: 'absolute', left: 96, top: 0, bottom: 0, width: 28, background: '#a91029' }} />
        </div>
      </div>
    ),
    size,
  );
}
