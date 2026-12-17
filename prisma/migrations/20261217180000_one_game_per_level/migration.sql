-- v4 (17/12/2026, quyết định người quản lý): mỗi màn 1 minigame, +30 điểm/màn (8 màn = 240 điểm).
-- Chỉ NỚI ràng buộc điểm: giữ hợp lệ các sự kiện +10 cũ (lượt chơi trước thay đổi), cho phép +30 mới.
-- Không xóa/sửa dữ liệu. Ràng buộc level 1..8 / stage 1..3 giữ nguyên (v4 chỉ dùng stage 1).
ALTER TABLE "point_events" DROP CONSTRAINT "point_events_points_valid";
ALTER TABLE "point_events" ADD CONSTRAINT "point_events_points_valid"
  CHECK ("source_type" = 'CHALLENGE_COMPLETE' AND "points" IN (10, 30) AND "run_id" IS NOT NULL
         AND "source_key" = ("run_id"::text || ':' || substring("source_key" from '[1-8]:[1-3]$'))
         AND "source_key" ~ ':[1-8]:[1-3]$');
