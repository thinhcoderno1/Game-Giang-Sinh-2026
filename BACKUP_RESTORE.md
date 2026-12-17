# Sao lưu & khôi phục cơ sở dữ liệu

Dữ liệu quan trọng nhất: điểm (`point_events`), quà đã cấp (`reward_grants`), tồn kho (`reward_inventory`), referral, audit log. Mất hoặc sai lệch các bảng này ảnh hưởng trực tiếp đến người chơi và ngân sách.

## 1. Lịch sao lưu
- **Coolify → Database → Backups → Scheduled Backups**: trong thời gian sự kiện (18–31/12) mỗi **1 giờ**; ngoài sự kiện mỗi ngày.
- Lưu bản sao ra **S3/MinIO ngoài máy chủ** (Coolify hỗ trợ S3 destination). Một bản backup chỉ nằm trên cùng máy chủ không được tính là backup.
- Sao lưu thủ công **trước mỗi lần migrate/deploy**.
- Lưu giữ (retention) đề xuất: bản theo giờ 7 ngày, bản theo ngày 90 ngày; chờ InterData chốt theo chính sách dữ liệu (OPEN_ISSUES).

## 2. Sao lưu thủ công (định dạng custom)
```bash
pg_dump --format=custom --no-owner --no-privileges \
  --dbname="$DATABASE_URL" --file="dato_$(date +%Y%m%d_%H%M).dump"
```
Trên Coolify có thể chạy trong terminal của container PostgreSQL:
```bash
pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/dato.dump
```
File backup chứa dữ liệu cá nhân tối thiểu (ID Portal, tên hiển thị) → lưu nơi có kiểm soát truy cập, mã hóa khi lưu trữ.

## 3. Thử khôi phục trên staging (bắt buộc trước ngày mở)
```bash
createdb -h <staging-host> -U <user> dato_restore_test
pg_restore --no-owner --no-privileges --dbname="postgresql://.../dato_restore_test" dato_YYYYMMDD_HHMM.dump
```
Rồi chạy truy vấn đối soát ở mục 5; ghi kết quả vào TEST_REPORT.md.

## 4. Khôi phục trên production (chỉ khi mất dữ liệu thật)
1. **Pause** chương trình trong admin, thông báo công khai.
2. Backup ngay trạng thái hiện tại (kể cả khi đang lỗi) để điều tra.
3. Restore vào **database mới** (không ghi đè DB hiện tại), chạy đối soát mục 5.
4. So sánh với audit log và dữ liệu billing/hàng đợi đổi quà: những quà đã cấp **sau** thời điểm backup phải được bổ sung lại từ audit log, không được làm mất quà hợp lệ của người chơi.
5. Chuyển `DATABASE_URL` sang DB đã khôi phục, chạy `prisma migrate deploy`, smoke test, rồi Resume.
6. Ghi biên bản sự cố. Không restore tùy tiện chỉ để thay đổi kết quả trúng thưởng.

## 5. Truy vấn đối soát

```sql
-- (a) Tồn kho: đã cấp + còn lại = ban đầu, với từng quà giới hạn
SELECT d.code, i.initial_quantity, i.remaining_quantity,
       COUNT(g.id) AS granted,
       i.initial_quantity - i.remaining_quantity - COUNT(g.id) AS mismatch   -- phải = 0
FROM reward_inventory i
JOIN reward_definitions d ON d.id = i.reward_definition_id
LEFT JOIN reward_grants g ON g.reward_definition_id = d.id AND g.source_type = 'FINAL'
GROUP BY d.code, i.initial_quantity, i.remaining_quantity
ORDER BY d.code;

-- (b) Tổng quà cuối theo loại
SELECT d.code, d.tier, COUNT(*) FROM reward_grants g JOIN reward_definitions d ON d.id = g.reward_definition_id
WHERE g.source_type = 'FINAL' GROUP BY d.code, d.tier ORDER BY d.tier, d.code;

-- (c) Mỗi lượt tối đa 1 quà cuối (phải trả 0 dòng)
SELECT run_id, COUNT(*) FROM reward_grants WHERE source_type = 'FINAL' GROUP BY run_id HAVING COUNT(*) > 1;

-- (d) Mỗi tài khoản tối đa 1 quà FREE (phải trả 0 dòng)
SELECT g.user_id, COUNT(*) FROM reward_grants g JOIN reward_definitions d ON d.id = g.reward_definition_id
WHERE g.source_type = 'FINAL' AND d.is_free GROUP BY g.user_id HAVING COUNT(*) > 1;

-- (e) Quà cuối khớp audit log (hai số phải bằng nhau)
SELECT (SELECT COUNT(*) FROM reward_grants WHERE source_type = 'FINAL') AS grants,
       (SELECT COUNT(*) FROM audit_logs WHERE action = 'FINAL_REWARD_GRANTED') AS audits;

-- (f) Lượt đã nhận quà cuối phải có đủ 8 màn và ≥ 210 điểm (phải trả 0 dòng)
SELECT r.id FROM game_runs r
JOIN reward_grants g ON g.run_id = r.id AND g.source_type = 'FINAL'
WHERE (SELECT COUNT(*) FROM point_events p WHERE p.run_id = r.id AND p.source_type = 'LEVEL_COMPLETE') < 8
   OR (SELECT COALESCE(SUM(points),0) FROM point_events p WHERE p.user_id = r.user_id AND p.campaign_id = r.campaign_id
        AND (p.run_id = r.id OR p.source_type = 'CHECKIN')) < 210;
```

## 6. Lưu ý
- Bảng `audit_logs` là append-only (trigger chặn UPDATE/DELETE); `point_events`, `reward_grants` chặn DELETE. Khôi phục dùng `pg_restore` vào DB mới nên không bị ảnh hưởng.
- Không chỉnh tay `reward_inventory` trên production. Mọi điều chỉnh phải có phê duyệt và ghi audit.
