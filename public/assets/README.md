# Tài nguyên thương hiệu

File CHÍNH THỨC nằm trong `public/assets/brand/` — **không vẽ lại, không chỉnh sửa, không ghi đè**.
Nguồn và mã băm của từng file: xem `BRAND_TOKENS.md`. Nếu thiếu file, production **từ chối khởi động**
(`instrumentation-node.ts`).

| File | Dùng ở đâu | Component |
|---|---|---|
| `interdata-logo.webp` | Logo màu (nền sáng) | `components/brand/Logo.tsx` (`variant="color"`) |
| `interdata-logo-white.webp` | Logo trắng (nền tối — thanh trên, landing) | `components/brand/Logo.tsx` (`variant="white"`) |
| `dato-hero-pose.svg` | DATO tư thế chính | `components/brand/Dato.tsx` |
| `dato-front.svg` | DATO chính diện | `components/brand/Dato.tsx` |

Âm thanh: xem `public/assets/audio/README.md`.
