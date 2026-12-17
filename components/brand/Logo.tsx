/**
 * Logo InterData chính thức (file gốc, không vẽ lại / không chỉnh màu):
 * - color: interdata-logo.webp — tải từ https://interdata.vn/images/logo.webp, dùng trên nền sáng.
 * - white: interdata-logo-white.webp — bản trắng của InterData (thư mục brand nội bộ), dùng trên nền tối.
 * Nguồn & ngày lấy: BRAND_TOKENS.md.
 */
export function Logo({ variant = 'white', className = '', height = 28 }: { variant?: 'white' | 'color'; className?: string; height?: number }) {
  const src = variant === 'white' ? '/assets/brand/interdata-logo-white.webp' : '/assets/brand/interdata-logo.webp';
  const ratio = variant === 'white' ? 640 / 223 : 500 / 174;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="InterData" width={Math.round(height * ratio)} height={height} className={`w-auto ${className}`} style={{ height }} />;
}
