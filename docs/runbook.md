# Runbook vận hành — DATO Christmas Quest 2026

## 1. Nguyên tắc
- Ưu tiên **an toàn quà và dữ liệu** hơn tính sẵn sàng: nghi ngờ phát sai → **Pause** trước, điều tra sau.
- **Không** xóa điểm/quà đã cấp hợp lệ, **không** sửa tồn kho hay xác suất trực tiếp trong DB, **không** restore DB để thay đổi kết quả.
- Mọi hành động admin có lý do, được ghi audit log.

## 2. Tạm dừng khi có sự cố
1. Admin (OWNER) → Chiến dịch → **Tạm dừng**, nhập lý do + **thông báo công khai** (hiển thị cho người chơi).
2. Khi PAUSED: không điểm danh, không bắt đầu/nộp màn, không nhận quà mới, không gửi yêu cầu đổi quà; người chơi vẫn xem được kho quà.
3. Ghi nhận: thời điểm, triệu chứng, phạm vi ảnh hưởng, người xử lý.
4. Đối soát (BACKUP_RESTORE.md mục 5) trước khi **Tiếp tục**.
5. Nếu cần thay đổi thể lệ: theo phê duyệt InterData, công bố đầy đủ — không sửa qua UI production.

## 3. Tải cao — mở màn 8 (25/12 00:00) và cuối sự kiện
- Trước giờ cao điểm: kiểm tra `/api/health`, dung lượng đĩa DB, backup gần nhất < 1 giờ.
- Theo dõi log: lỗi `503 CONFLICT` (tranh chấp khóa, client tự thử lại), `RATE_LIMITED`, thời gian phản hồi.
- Nhận quà cuối tuần tự hóa ở hàng tồn kho (khóa hàng) → tải cao làm **chậm hơn**, không phát vượt tồn kho.
- Sinh puzzle tốn CPU (~10–50 ms/màn khó); nếu CPU bão hòa: tăng CPU cho container (1 instance — xem OI-10).
- Không bật thêm instance khi chưa có Redis cho rate limit.

## 4. DB lock / timeout
- Triệu chứng: nhiều `503` "Hệ thống đang đông", transaction timeout.
- Kiểm tra:
  ```sql
  SELECT pid, state, wait_event_type, now() - query_start AS dur, left(query, 120)
  FROM pg_stat_activity WHERE datname = current_database() AND state <> 'idle' ORDER BY dur DESC;
  ```
- Kết nối: tổng `DB_POOL_MAX` ≤ `max_connections` PostgreSQL (mặc định 100).
- Không `pg_terminate_backend` hàng loạt khi đang có transaction phát quà, trừ khi treo > 1 phút; sau đó chạy đối soát.

## 5. Khôi phục
- Ứng dụng lỗi sau deploy → Redeploy bản trước trên Coolify (migration chỉ thêm, tương thích ngược).
- Mất dữ liệu DB → BACKUP_RESTORE.md mục 4 (restore vào DB mới, đối soát với audit log, bổ sung quà đã cấp sau thời điểm backup).

## 6. Gian lận / referral bất thường
- Referral có tín hiệu rủi ro (cùng thiết bị với người mời, tốc độ bất thường) tự chuyển **REVIEW** — không tự kết luận gian lận, không loại chỉ vì chung IP.
- Operator xem xét, quyết định QUALIFIED/REJECTED có lý do. Quà đã trao không bị thu hồi âm thầm; xử lý theo điều khoản đã công bố, có thông báo và log.

## 7. Liên hệ
Điền danh sách người trực (Dev, vận hành Portal, Marketing, pháp lý) trước ngày mở.
