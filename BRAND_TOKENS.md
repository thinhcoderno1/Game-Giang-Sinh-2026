# BRAND_TOKENS.md — InterData Design System × Christmas (DATO Christmas Quest 2026)

> **Chuẩn hiện hành: trang Canh Me của InterData — https://interdata.vn/canhme/** (yêu cầu của người quản lý dự án, 16/12/2026).
> Quy tắc: chỉ dùng giá trị có căn cứ; mỗi token ghi **nguồn**. Giá trị **suy diễn** (không có trong nguồn, chỉ thêm để đủ thang màu) đánh dấu `SUY DIỄN` và cần InterData xác nhận.
> Token khai báo trong `app/globals.css` (`@theme` + lớp thành phần). Tên token cũ (`night`, `pine`, `noel`, `gold`, `signal`) được giữ, chỉ đổi giá trị.

## 1. Nguồn đã kiểm tra

| # | Nguồn | Nội dung lấy được |
|---|---|---|
| **S7** | **https://interdata.vn/canhme/** — computed style trên trình duyệt (Chromium, 1440×900 và 390×844) + CSS chunk của trang, truy xuất 16/12/2026 | **Nguồn chính**: nền tối, thẻ chương trình, nhãn eyebrow, nút CTA, nút "Ưu đãi", dải băng đỏ, thẻ giá, thanh chu kỳ, phông tiêu đề |
| S1 | CSS công khai interdata.vn — khối `:root` (cũng được trang Canh Me nạp) | Màu thương hiệu, chữ, viền, trạng thái, bóng thẻ |
| S3 | HTML/CSS interdata.vn | Phông chữ (Be Vietnam Pro, JetBrains Mono) |
| S4 | `https://interdata.vn/images/logo.webp` | Logo màu (500×174) |
| S5 | Thư mục thương hiệu nội bộ `InterData_FlashSale_1212\assets\brand\interdata-white.webp` | Logo trắng cho nền tối |
| S6 | `InterData_Mascot\Dato_hero_pose.svg`, `Dato_front_layers.svg`, `InterData_FlashSale_1212\src\components\Dato.tsx` | Mascot DATO |

**Chưa có:** brand book chính thức dạng văn bản. Cần Marketing/Brand InterData xác nhận (OPEN_ISSUES OI-V2-04).
Lưu ý: trang Canh Me có cụm "GIẢM THÊM" trong nội dung quảng cáo — game **không** sao chép nội dung, chỉ lấy hệ thiết kế; quy tắc dự án vẫn là chỉ dùng "Giảm".

## 2. Màu sắc

### 2.1 Thương hiệu (S1 + S7)
| Token | Giá trị | Nguồn | Dùng cho |
|---|---|---|---|
| `brand-500` | `#0043ec` | `--brand-primary` (S1), CTA/eyebrow/thanh tab Canh Me | Nút chính, nhãn eyebrow, mục đang chọn |
| `brand-600` | `#0036c4` | `--brand-hover` | Hover |
| `brand-700` | `#031677` | `--brand-strong`; footer & tiêu đề thẻ giá Canh Me | Footer, chữ trên nền vàng, tiêu đề trên thẻ sáng |
| `brand-450` | `#0060ff` | Nút chu kỳ đang chọn (S7) | Mục chọn trong `.seg` |
| `brand-400` | `#0871ff` | Đầu gradient nút "Đăng ký ngay" (S7) | `--gradient-button` |
| `brand-300` | `#448dff` | Viền thẻ chương trình (S7) | Viền `.panel-program`, thẻ nhiệm vụ |
| `brand-200` | `#cbd9f1` | Viền thanh chu kỳ (S7) | Viền `.seg`, chip lượt |
| `brand-100` | `#eef3ff` | `--brand-subtle` | Nền nhạt trên thẻ sáng, hover menu |
| — | `#172033` / `#526075` | `--text-primary` / `--text-secondary` | Chữ trên header trắng / thẻ sáng |
| — | `#d7dee8` | `--border-default` | Viền header trắng, thanh dưới |
| `night-500` | `#4558a4` | `--border-on-dark` | Viền trên nền tối |
| `pine-600` | `#17633d` | `--success` | Thành công |

### 2.2 Nền tối & bề mặt (S7)
| Token | Giá trị | Nguồn Canh Me | Dùng cho |
|---|---|---|---|
| `night-900` | `#070d1a` | Nền `main.cm-page` | **Nền chính game & landing** |
| — | `radial-gradient(900px 520px at 82% 8%, rgb(0 115 255/.14), transparent 64%)` | Quầng sáng nền `cm-page` | Nền `body` |
| — | `rgb(97 145 239 / 0.06)` lưới 40px | `--circuit-line: #6191ef25` (độ mờ giảm cho nền toàn trang) | Lưới mạch nền |
| `night-800` | `#0a1d4f` | Nền huy hiệu quà | Bề mặt tối |
| `night-700` | `#102681` | `--brand-card` | Khối tối |
| `night-600` | `#043a9d` | Đầu gradient thẻ chương trình | — |
| `--gradient-program` | `radial-gradient(at 66% 50%, #061c4a, transparent 66%), linear-gradient(108deg, #043a9d, #064dc0 56%, #082a64)` | `.cm-program-intro` | `.panel-program`, thẻ nhiệm vụ, khối giải thưởng landing |
| `--shadow-panel` | `inset 0 0 26px rgb(69 145 255/.4), 0 16px 42px rgb(0 17 54/.4)` | `.cm-program-intro` | Như trên |
| `.rack` | nền `rgb(10 29 79/.72)`, viền `rgb(128 185 255/.26)` | Thanh thông số `highlightBar` (nền `rgb(6 27 72/.4)`, viền `rgb(128 185 255/.33)`) | Panel nội dung trong game |
| `snow` | `#f8fbff` | Màu chữ trên nền tối | Chữ chính trên nền tối |
| `mist` | `#cbd5f7` | `--text-on-dark-secondary` | Chữ phụ trên nền tối |

### 2.3 Khuyến mãi: vàng & đỏ (S7)
| Token | Giá trị | Nguồn | Dùng cho |
|---|---|---|---|
| `--gradient-gold` | `linear-gradient(135deg, #ff9b32, #ffc247 55%, #ffe07a)` | Nút "Ưu đãi" + tiêu đề phụ vàng | `.btn-gold`, chip điểm, nút "Đăng nhập" đầu trang, `.text-gold-gradient` |
| `gold-600` / `gold-400` / `gold-300` | `#ff9b32` / `#ffc247` / `#ffe07a` | 3 điểm dừng gradient trên | Màu vàng đơn |
| `noel-500` | `#cf2638` | `--canh-me-promo-red` | Đỏ khuyến mãi |
| `noel-600` | `#a91029` | `--canh-me-promo-red-deep` | Đỏ đậm, thanh môi trường dev |
| `noel-400` | `#ed6271` | `--canh-me-promo-red-light` | Viền dải băng, đỏ sáng |
| `--gradient-red` | `linear-gradient(90deg, #cf2638, #c31d32 50%, #a91029)` | Dải băng chạy chữ | `.ribbon-red` |
| `.badge-red` | `linear-gradient(110deg, #df2342, #ad1035)`, viền `#f58ba0` | Nhãn "Đăng ký nhiều" | Nhãn nổi bật |
| `.note-red` | `linear-gradient(100deg, #aa3215, #99201e 70%, #8f1924)`, viền `#ef7652`, bo 7px | Ghi chú "Có thể kết thúc sớm…" | Ghi chú cảnh báo |

### 2.4 Nhấn công nghệ
| Token | Giá trị | Nguồn |
|---|---|---|
| `signal` / `tier-rare` | `#5fb6ff` | Viền huy hiệu quà Canh Me (S7) — thay cho cyan `#4fe3ff` trước đây |
| DATO | giữ nguyên bảng màu gốc (S6): thân `#1557F0`, mắt `#4FE3FF`… | Mascot không đổi màu |

### 2.5 Giá trị SUY DIỄN (cần xác nhận)
| Token | Giá trị | Lý do |
|---|---|---|
| `night-950` | `#050a14` | Bậc tối hơn nền trang cho lớp phủ/modal |
| `gold-500` | `#ffb23f` | Điểm giữa `#ff9b32`–`#ffc247` |
| `signal-dim` | `#1f5fa8` | Xanh tối cho đường dẫn chưa kích hoạt |
| `fog` | `#8d9bd0` | Chữ mờ trên nền tối |
| `pine-500/400/300` | `#1f8a55` `#2fb36f` `#7fe0a8` | Xanh thành công đủ tương phản trên nền tối |

## 3. Typography (S7)
| Vai trò | Giá trị | Nguồn |
|---|---|---|
| Phông chính | **Be Vietnam Pro** 400–800 | Toàn site |
| Tiêu đề hiển thị (`.display-title`) | Be Vietnam Pro **800**, IN HOA, khoảng chữ `-0.045em`, line-height ~1.02 | H1 Canh Me: "Be Vietnam Pro Canh Me ExtraBold" 800, uppercase, letter-spacing −6.88px/105.84px (≈ −0.065em); "InterData Christmas Display" cũng là Be Vietnam Pro 800 |
| Tiêu đề mục (`.section-title`) | 800, khoảng chữ `-0.04em` | H2 Canh Me 40px/800/−1.6px |
| Eyebrow (`.eyebrow`) | 15px → 14px, 800, IN HOA, nền `#0043ec`, chữ trắng, bo 8px, đệm 6px 14px | Nhãn "ƯU ĐÃI ĐẶC BIỆT" |
| Số liệu kỹ thuật | **JetBrains Mono** | Có trên site |

## 4. Hình khối & nút (S7)
| Thành phần | Giá trị | Nguồn Canh Me |
|---|---|---|
| `--radius-chip` | `8px` | Eyebrow, nút "Ưu đãi", "Xem thêm", thanh thông số |
| `--radius-panel` | `16px` | Thẻ chương trình |
| `--radius-pill` | `999px` | CTA "Dùng thử miễn phí", thanh chu kỳ |
| Thẻ sáng (`.panel-light`, thẻ quà landing) | nền `linear-gradient(120deg,#fff,#f7f9fc)`, viền `#d6d9de`, bóng `0 8px 30px #0003`, tiêu đề `#031677` 800 in hoa, giá `#0043ec` 800 | Thẻ giá `planCard` (Canh Me dùng bo 7px; game dùng 12px cho thẻ quà — SUY DIỄN theo thang bo góc của site) |
| `.btn-primary` + `.btn-cta` | viên xanh `#0043ec`, bóng `0 6px 24px rgb(0 67 236/.28)`, vòng tròn trắng chứa mũi tên ở cuối (`.btn-cta-icon`) | CTA hero |
| `.btn-gold` | `--gradient-gold`, chữ `#031677`, viền trong `rgb(189 76 0/.18)` | Nút "Ưu đãi" |
| `.btn-block` | `linear-gradient(120deg,#0871ff,#0054f3)`, viền `#2d7fff`, bo 6px | Nút "Đăng ký ngay" |
| `.seg` | rãnh trắng viền `#cbd9f1`, mục chọn `#0060ff` | Thanh chu kỳ thanh toán |
| Header | nền trắng, logo màu, chữ `#172033`, viền dưới `#d7dee8` | Header interdata.vn/canhme |
| Footer | nền `#031677` | Footer interdata.vn |
| Focus | viền trắng 3px trên nền tối | `--focus-dark: #fff` |

Lớp tiện ích: `.btn` `.btn-primary` `.btn-cta` `.btn-gold` `.btn-block` `.btn-secondary` `.btn-ghost` `.btn-danger` `.btn-hero` · `.rack` `.panel-program` `.panel-light` · `.eyebrow` `.display-title` `.section-title` `.text-gold-gradient` · `.note-red` `.badge-red` `.ribbon-red` `.spec-bar` `.seg`.

## 5. Logo (S4, S5)
| File | Nguồn | Dùng |
|---|---|---|
| `public/assets/brand/interdata-logo.webp` | Bản sao nguyên vẹn S4 | **Header trắng** (game & trang công khai) |
| `public/assets/brand/interdata-logo-white.webp` | Bản sao nguyên vẹn S5 | Footer `#031677`, nền tối |

Component `components/brand/Logo.tsx`. Không vẽ lại, đổi màu, kéo méo logo.

## 6. DATO (S6)
- `components/brand/Dato.tsx` port 1:1 hình học, màu, 10 bộ mắt, tư thế. Hoạt ảnh CSS nhẹ, tắt khi `prefers-reduced-motion`.
- Không thêm miệng, không đổi tỷ lệ, không tạo mascot khác.

## 7. Áp dụng trong game
- Nền tối Canh Me + lưới mạch mảnh; tuyết CSS.
- Header/thanh điều hướng dưới: trắng như site InterData. Nội dung game: nền tối.
- Thẻ "nhiệm vụ" và khối giải thưởng landing: thẻ chương trình xanh. Giải thưởng: thẻ sáng kiểu thẻ giá.
- Vàng = hành động nhận/mở quà & điểm. Đỏ = dải băng, nhãn nổi bật, cảnh báo — không phủ nền.
- Tránh: gradient cầu vồng/tím, glassmorphism dày, emoji thay icon.
