# Âm thanh — DATO Christmas Quest 2026

**Hiện tại thư mục này KHÔNG chứa file âm thanh nào.** Toàn bộ nhạc nền và hiệu ứng được **tổng hợp
bằng code** (Web Audio API) ngay trong trình duyệt lúc chạy. Không tải file từ CDN, không dùng bản ghi âm.

- Mã nguồn: `lib/client/music.ts` (dữ liệu bài + bộ lập lịch thuần), `lib/client/sound.ts` (bộ tổng hợp âm,
  hiệu ứng, prefs), giao diện `components/ui/SoundToggle.tsx`.
- Test: `tests/unit/music.test.ts`.

## Giai điệu dùng cho nhạc nền

| Bài | Nguồn | Tình trạng bản quyền |
| --- | --- | --- |
| Jingle Bells | James Lord Pierpont, xuất bản 1857 (tác giả mất 1893) | Public domain |
| Deck the Halls | Giai điệu dân gian xứ Wales "Nos Galan", khuyết danh | Public domain |
| We Wish You a Merry Christmas | Dân gian truyền thống miền Tây nước Anh, khuyết danh | Public domain |
| Đêm tuyết ở trạm dữ liệu | Sáng tác gốc của dự án (viết trong code) | Dự án sở hữu |

Chỉ dùng **giai điệu** (nốt + trường độ dạng dân gian phổ biến). Phần phối (hợp âm, bass, pad, bộ gõ chuông
xe tuần lộc, arpeggio glockenspiel) do code sinh theo quy tắc — **không chép bất kỳ bản phối/bản thu hiện đại nào**.

Playlist xoay vòng 4 bài (~7,6 phút/vòng); mỗi vòng dịch giọng nhẹ (0, −2, +1 nửa cung) và "humanize" theo seed khác
nhau, nên ~23 phút mới lặp lại y hệt. Mỗi bài xen kẽ đoạn có giai điệu và đoạn "interlude" chỉ có nhạc đệm nhẹ.

## Mặc định & điều khiển

- Nhạc nền: **TẮT** mặc định, âm lượng 35/100; chỉ phát sau thao tác đầu tiên của người dùng (autoplay policy).
- Hiệu ứng: **BẬT** mặc định, âm lượng 70/100.
- Lưu trong `localStorage` khóa `dq_sound_v2` `{ music, sfx, musicVolume, sfxVolume }` (tự chuyển từ `dq_sound_v1`).
- `setMusicFocus(true)` giảm nhạc còn 55% khi đang giải đố. Tab bị ẩn → nhạc tắt dần và AudioContext tạm dừng.

## Thay bằng file có giấy phép sau này

1. Đặt file (ví dụ `bgm-christmas.ogg` + `.mp3` dự phòng) vào thư mục này, kèm file giấy phép/biên nhận mua
   (ví dụ `LICENSES.md` ghi rõ tên bài, tác giả, nguồn, loại giấy phép, phạm vi sử dụng thương mại).
2. Trong `lib/client/sound.ts`, thay `startMusic()/stopMusic()` bằng phát `AudioBufferSourceNode` (`loop = true`)
   nối vào cùng nút `out` → giữ nguyên fade, âm lượng, focus ducking, xử lý tab ẩn.
3. Hiệu ứng: có thể thay từng `case` trong `play()` bằng buffer đã giải mã sẵn; giữ nguyên tên `Sfx`.
4. Không dùng nhạc có bản quyền khi chưa có giấy phép bằng văn bản cho mục đích thương mại/quảng bá.
