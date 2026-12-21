# Âm thanh — DATO Christmas Quest 2026

**Hiện tại thư mục này KHÔNG chứa file âm thanh nào.** Toàn bộ nhạc nền và hiệu ứng được **tổng hợp
bằng code** (Web Audio API) ngay trong trình duyệt lúc chạy. Không tải file từ CDN, không dùng bản ghi âm.

- Mã nguồn: `lib/client/music.ts` (dữ liệu bài + bộ lập lịch thuần), `lib/client/sound.ts` (bộ tổng hợp âm,
  hiệu ứng, prefs), `components/ui/BackgroundMusic.tsx` (khởi động từ root layout) và `components/ui/SoundToggle.tsx` (âm lượng và hiệu ứng).
- Test: `tests/unit/music.test.ts`.

## Thư viện giai điệu

| Bài | Nguồn | Tình trạng bản quyền |
| --- | --- | --- |
| Jingle Bells | James Lord Pierpont, xuất bản 1857 (tác giả mất 1893) | Public domain |
| Deck the Halls | Giai điệu dân gian xứ Wales "Nos Galan", khuyết danh | Public domain |
| We Wish You a Merry Christmas | Dân gian truyền thống miền Tây nước Anh, khuyết danh | Public domain |
| Đêm tuyết ở trạm dữ liệu | Sáng tác gốc của dự án (viết trong code) | Dự án sở hữu |

Chỉ dùng **giai điệu** (nốt + trường độ dạng dân gian phổ biến). Phần phối (hợp âm, bass, pad, bộ gõ chuông
xe tuần lộc, arpeggio glockenspiel) do code sinh theo quy tắc — **không chép bất kỳ bản phối/bản thu hiện đại nào**.

Bản phát trong game lặp **Jingle Bells** cùng giọng ở 132 BPM, mở đầu bằng điệp khúc. Trống trầm, trống dây, các đoạn chạy dây và kèn tạo nhịp hành khúc. Điệp khúc và phiên khúc xen một đoạn nhạc đệm nhẹ hơn trong mỗi vòng.

## Mặc định & điều khiển

- Nhạc nền tự phát ở mức 45/100 khi trình duyệt cho phép. Nếu trình duyệt cần tương tác, hãy chạm vào trang hoặc chọn **Bật nhạc nền**. Chuyển trang nội bộ tiếp tục dùng chung trình phát. Thanh âm lượng nhạc trong game có dải 5–100.
- Hiệu ứng: **BẬT** mặc định, âm lượng 70/100.
- Lưu trong `localStorage` khóa `dq_sound_v2` `{ sfx, musicVolume, sfxVolume }`. Dữ liệu cũ vẫn được đọc, mức nhạc 0 được đưa về mặc định.
- `setMusicFocus(true)` giảm nhạc còn 55% khi đang giải đố. Khi trình duyệt tạm ngắt audio, quay lại trang sẽ thử tiếp tục từ vị trí đang phát.

## Thay bằng file có giấy phép sau này

1. Đặt file (ví dụ `bgm-christmas.ogg` + `.mp3` dự phòng) vào thư mục này, kèm file giấy phép/biên nhận mua
   (ví dụ `LICENSES.md` ghi rõ tên bài, tác giả, nguồn, loại giấy phép, phạm vi sử dụng thương mại).
2. Trong `lib/client/sound.ts`, thay bộ lập lịch bằng `AudioBufferSourceNode` (`loop = true`) nối vào nút `out` để giữ fade, âm lượng và mức giảm khi giải đố.
3. Hiệu ứng: có thể thay từng `case` trong `play()` bằng buffer đã giải mã sẵn; giữ nguyên tên `Sfx`.
4. Không dùng nhạc có bản quyền khi chưa có giấy phép bằng văn bản cho mục đích thương mại/quảng bá.
