# DATO CHRISTMAS QUEST 2026
## Đặc tả sản phẩm (PRD) + hướng dẫn triển khai web game bằng Vibe Coding

**Thương hiệu:** InterData — https://interdata.vn/  
**Portal:** https://support.interdata.vn/  
**Phiên bản:** 1.0 — phương án trình duyệt, 16/12/2026  
**Thời gian dự kiến:** 18/12/2026–25/12/2026 (GMT+7, Asia/Ho_Chi_Minh)  
**Tên truyền thông:** Vượt ải Giáng sinh – Tích điểm săn VPS  
**Đối tượng sử dụng tài liệu:** Claude Cowork, Claude Code, Cursor, Codex hoặc AI coding agent và đội Dev InterData.

> **Chỉ thị cho AI coding agent:** Đây là tài liệu yêu cầu sản phẩm, không phải chỉ là đề bài thiết kế giao diện. Hãy xây dựng ứng dụng full-stack có dữ liệu lưu trữ thật, gameplay hoạt động, xác thực tài khoản, kiểm tra kết quả phía máy chủ, hệ thống phát thưởng chống trùng, quản trị và kiểm thử. Không dựng giao diện giả rồi tuyên bố đã hoàn thành. Những mục đánh dấu `[CẦN INTERDATA XÁC NHẬN]` là điều kiện trước khi mở production, không tự suy đoán hoặc tự tạo thông tin tích hợp. Chỉ sử dụng tài khoản và dịch vụ giả lập trong môi trường phát triển. Không tự triển khai lên production hoặc kích hoạt chương trình thật.

---

## 1. Mục tiêu và phạm vi

### 1.1. Mục tiêu kinh doanh

1. Tăng số tài khoản Portal mới đã xác thực.
2. Tạo vòng lặp lan truyền qua tính năng mời 10 bạn nhận thêm 1 lượt chơi.
3. Khuyến khích người chơi quay lại mỗi ngày, vượt thử thách và khám phá dịch vụ VPS/Cloud.
4. Chuyển đổi người chơi thành khách hàng trả phí qua voucher và quà nâng cấp dịch vụ.
5. Kiểm soát chi phí trong trường hợp game viral; không phát vượt số lượng giải giới hạn.
6. Tạo tài sản phần mềm có thể tái sử dụng cho các chiến dịch sau.

### 1.2. Nguyên tắc sản phẩm

- Không bắt buộc mua hàng để đăng ký, chơi hoặc đủ điều kiện nhận quà.
- Mỗi người có 1 lượt chơi mặc định; cứ 10 tài khoản mới giới thiệu hợp lệ nhận thêm 1 lượt.
- Một lượt chơi là một hành trình 8 màn, không phải một lần thử giải màn chơi.
- Độ khó từ trung bình đến rất khó; không cố tình làm lỗi, đặt bẫy vô lý, cản trở thao tác hoặc âm thầm thay đổi độ khó theo tồn kho.
- Điểm danh và cột mốc có quà nhỏ; phần lớn quà cuối là quyền lợi gắn với đơn hàng đủ điều kiện.
- Dùng từ **“Giảm”**, không dùng “Giảm thêm”. Mức giảm tính trên giá gốc đủ điều kiện, không cộng dồn với chương trình khác.
- Tất cả xác suất, số lượng giới hạn, điều kiện đổi quà, thời gian và cách xử lý hết quà phải được công bố trước. Không âm thầm giảm xác suất theo lượng người chơi.
- Độ khó không phải cơ chế kiểm soát ngân sách. Tồn kho và điều kiện đổi quà mới là lớp bảo vệ bắt buộc.
- Không hiển thị giá trị quà, số lượt trúng, tài khoản hoặc tồn kho giả trên bản production.

### 1.3. Phạm vi MVP

P0 (bắt buộc): landing page, Portal authentication adapter, điểm danh, 8 màn chơi, tích điểm, cột mốc, referral, nhận quà cuối, kho quà, tồn kho, admin, audit log, chống gian lận, thể lệ và trạng thái hết hạn.

P1 (sau khi P0 ổn định): hiệu ứng tuyết, âm thanh, mascot animation, chia sẻ thành tích dạng ảnh, dashboard phân tích nâng cao.

P2 (không ưu tiên đợt này): leaderboard, multiplayer, 3D, hệ thống nhiệm vụ phức tạp, mobile app. Không mở rộng phạm vi khi chưa nghiệm thu P0.

---

## 2. Thời gian và luật chương trình

| Thuộc tính | Giá trị đề xuất |
|---|---|
| Bắt đầu | 00:00 ngày 18/12/2026 GMT+7 |
| Kết thúc chơi, điểm danh, referral, nhận quà cuối | 00:00 ngày 26/12/2026 GMT+7 (exclusive) |
| Hạn sử dụng quà dự kiến | 00:00 ngày 01/01/2027 GMT+7 (exclusive) |
| Múi giờ nghiệp vụ | Asia/Ho_Chi_Minh |
| Số màn | 8, mở lần lượt mỗi ngày |
| Lượt mặc định | 1/tài khoản Portal hợp lệ |
| Lượt bổ sung | floor(số referral hợp lệ / 10), không giới hạn cứng |
| Điểm danh | 10 điểm/ngày, 1 lần/tài khoản/ngày |
| Vượt màn | 20 điểm/màn/lượt chơi, một lần duy nhất |
| Điểm tối đa mỗi hành trình | 240 |
| Quà cuối | ≥210 điểm và hoàn thành cả 8 màn |
| Số quà cuối | 1/lượt chơi hoàn thành đủ điều kiện |
| Giới hạn dịch vụ FREE | Tối đa 1 quà VPS/Cloud FREE/tài khoản trong toàn sự kiện |

Lưu timestamp dưới UTC ở database; tính ngày nghiệp vụ trên server theo Asia/Ho_Chi_Minh. Không dùng giờ máy khách để quyết định đủ điều kiện. Thời gian nên nằm trong campaign config, không hardcode rải rác.

### 2.1. Cách mở màn và xử lý người chơi muộn

- Màn 1 mở 18/12, màn 2 mở 19/12, ..., màn 8 mở 25/12.
- Các màn đã mở không bị khóa lại; người dùng tham gia muộn có thể chơi bù theo đúng thứ tự.
- Các lượt chơi bổ sung được chơi ngay những màn đã mở. Mỗi lượt có puzzle seed riêng và tiến độ riêng.
- Theo ngưỡng 210 điểm, hoàn thành 8 màn (160 điểm) vẫn cần điểm danh ít nhất 5 ngày (50 điểm). Không cho điểm danh bù. Người bắt đầu từ 22/12 trở đi không thể đạt quà cuối theo luật này. Hiển thị thông báo rõ trước khi chơi, không hứa cơ hội nhận quà lớn cho người không thể đạt.
- `[CẦN INTERDATA XÁC NHẬN]` Nếu muốn người đến muộn vẫn có thể nhận quà cuối, phải duyệt cơ chế bù điểm hoặc đổi ngưỡng trước khi công bố. MVP mặc định giữ mốc 210 và không bù điểm.

### 2.2. Điểm danh và lượt chơi bổ sung

Quyết định kỹ thuật đề xuất để lượt chơi bổ sung có thể thực sự hoàn thành trong 8 ngày:

- Điểm danh được lưu một lần theo tài khoản và ngày. Quà điểm danh chỉ phát một lần/tài khoản/ngày.
- Điểm danh là điểm chung của tài khoản dùng để tính điều kiện cho mọi lượt chơi của tài khoản trong chiến dịch; không phát thêm điểm danh hoặc quà điểm danh khi mở lượt mới.
- Công thức: `điểm_lượt = 10 × số_ngày_điểm_danh_hợp_lệ + 20 × số_màn_hoàn_thành_của_lượt`.
- Ví dụ: đã điểm danh 5 ngày, lượt 1 vượt đủ 8 màn → 210 điểm; lượt 2 bắt đầu với 50 điểm điểm danh chung, phải giải 8 màn mới đạt 210.
- Cột mốc được mở theo điểm của từng lượt và phát tối đa một lần/mốc/lượt, theo phương án đã thảo luận. Không phát lại khi refresh, retry hoặc qua ngày mới.
- `[CẦN INTERDATA XÁC NHẬN]` Nếu muốn thắt chặt ngân sách hơn, cấu hình phát quà cột mốc 1 lần/tài khoản thay vì 1 lần/lượt; vẫn giữ quà cuối 1/lượt hợp lệ. Chốt quy tắc trước khi công bố; không thay đổi giữa sự kiện.

### 2.3. Trạng thái lượt chơi

`AVAILABLE → ACTIVE → ALL_LEVELS_COMPLETED → FINAL_ELIGIBLE → FINAL_CLAIMED`

- `ALL_LEVELS_COMPLETED` có thể chưa đủ điểm; tiếp tục điểm danh để mở điều kiện cuối nếu còn thời gian.
- Chỉ có một lượt đang chơi/chưa nhận quà cuối tại một thời điểm. Lượt được cấp thêm nằm trong danh sách chờ. Nếu không thể đạt 210 điểm trước hạn, không tự reset để cấp quà lại.
- Sau khi hết hạn, lượt chưa hoàn thành chuyển `EXPIRED`; admin không có chức năng tự ý cấp điểm để bỏ qua luật.

---

## 3. Gameplay: Christmas Server Connect

### 3.1. Concept và cốt truyện

Hệ thống máy chủ tại xưởng quà Giáng sinh gặp sự cố. DATO cần người chơi kết nối lại mạng, khôi phục năng lượng, bảo mật, lưu trữ và Data Center để mở kho báu. Mỗi màn có cùng nền tảng trò chơi kết nối đường truyền, biến đổi bố cục và độ khó để tiết kiệm công phát triển.

### 3.2. Luật trò chơi chính xác

- Bản đồ là lưới N×N. Mỗi ô đường truyền có các cổng kết nối theo bốn hướng N/E/S/W; biểu diễn bằng bitmask N=1, E=2, S=4, W=8.
- Loại ô: nguồn (source), máy chủ đích (sink), đường thẳng, góc, nhánh T, giao chữ thập (bốn cổng nối cùng một node), vật cản, ô trống. Nguồn/đích và một số ô có thể khóa hướng.
- Click/tap hoặc Enter/Space trên ô đang focus để xoay 90° theo chiều kim đồng hồ. Có thể bổ sung xoay ngược bằng nút riêng. Đường truyền tự cập nhật trạng thái đã cấp tín hiệu/chưa cấp tín hiệu.
- Hai ô liền kề chỉ nối được nếu cả hai cổng đối diện đều mở.
- Đường truyền không được thông ra ngoài lưới, vào ô trống/vật cản hoặc vào ô không có cổng đối diện.
- Thắng khi **tất cả máy chủ đích và tất cả ô đường truyền bắt buộc đều kết nối với nguồn, không có cổng hở, không có nhánh cô lập, không có vòng lặp**. Đồ thị hoạt động là một cây kết nối hợp lệ. Không chỉ so khớp một mảng rotation mẫu; mọi nghiệm thỏa luật đều được công nhận.
- Không dùng đếm ngược như điều kiện thua ở MVP. Khó đến từ logic và quy mô mạng, không phải tốc độ phản xạ; thời gian dưới đây chỉ là mục tiêu cân bằng.
- Người chơi được thử lại không giới hạn trong một màn. Reset chỉ xóa các thao tác của puzzle hiện tại, không tiêu lượt mới, không xóa quà đã nhận. Không cấp thêm điểm khi chơi lại màn đã hoàn thành.
- Có hướng dẫn tương tác ngắn (tutorial không tính điểm, không phát quà) trước màn 1. Gợi ý chỉ giải thích luật hoặc đánh dấu cổng hở do người chơi tạo; không tự giải puzzle hoặc công khai đáp án.

### 3.3. Ma trận độ khó

| Màn | Ngày mở | Tên | Lưới | Máy chủ đích | Vật cản dự kiến | Độ khó | Thời gian mục tiêu |
|---|---|---|---|---:|---:|---|---|
| 1 | 18/12 | Khởi động máy chủ | 4×4 | 2 | 0–1 | Trung bình | 1–2 phút |
| 2 | 19/12 | Kết nối mạng | 5×5 | 3 | 1–2 | Trung bình | 2–3 phút |
| 3 | 20/12 | Khôi phục năng lượng | 5×5 | 4 | 2–3 | Khá khó | 2–4 phút |
| 4 | 21/12 | Kích hoạt tường lửa | 6×6 | 4 | 3–5 | Khá khó | 3–5 phút |
| 5 | 22/12 | Khôi phục lưu trữ | 6×6 | 5 | 4–6 | Khó | 3–5 phút |
| 6 | 23/12 | Tăng tốc đường truyền | 7×7 | 5 | 6–8 | Khó | 4–6 phút |
| 7 | 24/12 | Khôi phục Data Center | 8×8 | 6 | 7–10 | Rất khó | 5–8 phút |
| 8 | 25/12 | Giải cứu kho báu | 8×8 | 7 | 8–12 | Rất khó | 5–10 phút |

Cấu hình là điểm xuất phát để playtest, chưa phải độ khó đã đo lường. Lưới 8×8 phải đọc được trên mobile, không yêu cầu cuộn ngang toàn trang. Nếu cần, có chế độ phóng to/pan trong board riêng, không giảm kích thước hit target đến mức khó chạm. Độ khó thực tế phụ thuộc cấu trúc nhánh, độ dài đường đi, số ô khóa, số hướng có thể và mật độ vật cản; không chỉ số ô.

### 3.4. Puzzle generation và kiểm tra phía server

1. Sinh lưới có vùng kết nối liên thông; đặt vật cản trước và đảm bảo đủ vị trí.
2. Tạo cây kết nối bằng thuật toán spanning tree/DFS ngẫu nhiên có seed; chọn source và đủ số sink ở các lá của cây. Nếu không đủ lá, sinh lại.
3. Chuyển các cạnh thành port masks hợp lệ. Lá không phải source/sink phải được loại bỏ bằng pruning hoặc khai báo terminal bắt buộc theo luật rõ ràng. Không tạo loại ô không thể giải.
4. Xoay ngẫu nhiên các ô có thể xoay; khóa hướng source/sink theo nghiệm tạo được. Không công khai seed, đáp án hoặc dữ liệu bí mật trong response.
5. Loại bỏ bản đồ đã thắng ngay lúc bắt đầu, quá ít ô cần xoay hoặc không đạt ngưỡng độ khó cấu hình. Nếu generator quá thời gian, dùng bộ puzzle dự phòng đã được kiểm tra, có nhiều biến thể.
6. Lưu puzzle instance bất biến (id, layout, initial rotations, user/run/level binding, rules version, created_at); client nhận board ban đầu, không nhận lời giải.
7. Khi submit, server đọc puzzle thật, kiểm tra rotation hợp lệ cho từng ô, ô khóa không bị thay đổi; dựng graph và kiểm tra tất cả điều kiện thắng. Có thể gửi snapshot rotations và event log ngắn để hỗ trợ kiểm tra gian lận; không coi log client là bằng chứng tuyệt đối.
8. Trong transaction, đánh dấu level completed, ghi ledger +20 điểm và xử lý mốc. Request trùng chỉ trả kết quả cũ, không cấp điểm lần nữa.
9. Không bắt buộc chỉ có một nghiệm nếu mọi nghiệm đều thỏa luật. Nếu thiết kế cần nghiệm duy nhất, kiểm tra bằng solver trước khi đưa puzzle vào pool.

### 3.5. Cân bằng và chống bot

- Mục tiêu thử nghiệm: tỷ lệ hoàn thành cả hành trình 5–10% của người chơi đã bắt đầu màn 1; đây là giả định, không phải KPI đã được chứng minh. Phân biệt bỏ cuộc do lịch 8 ngày với thất bại do puzzle.
- Playtest từng màn với nhóm người chơi phổ thông và người có nền tảng IT. Ghi thời gian trung vị, tỷ lệ hoàn thành, số lần reset, tỷ lệ bỏ cuộc. Chốt difficulty version trước khi sự kiện bắt đầu.
- Puzzle khác nhau theo lượt, không cấp seed cố định công khai. Không tự động tăng độ khó đối với tài khoản thắng nhiều hoặc theo tồn kho.
- Rate limit theo tài khoản/IP, đánh giá hành vi bất thường, CAPTCHA khi có tín hiệu rủi ro; thời gian giải rất ngắn chỉ là tín hiệu, không tự động kết luận gian lận. Có hàng đợi review và cơ chế khiếu nại.
- Game logic công khai có thể bị giải bằng chương trình. Không tuyên bố chống bot tuyệt đối; kết hợp xác thực Portal, kiểm tra server, phát thưởng giới hạn, rà soát referral và audit log.

---

## 4. Quà điểm danh, quà cột mốc và kho quà cuối

### 4.1. Quà điểm danh (mỗi tài khoản một lần/ngày)

| Ngày | Mã reward nội bộ | Phần thưởng hiển thị | Điểm |
|---|---|---|---:|
| 18/12 | DAILY_DISCOUNT_10 | Giảm 10% | +10 |
| 19/12 | DAILY_SSD_5_A | Tặng 5GB SSD | +10 |
| 20/12 | DAILY_DISCOUNT_15 | Giảm 15% | +10 |
| 21/12 | DAILY_DAYS_7 | Tặng 7 ngày sử dụng | +10 |
| 22/12 | DAILY_DISCOUNT_20 | Giảm 20% | +10 |
| 23/12 | DAILY_SSD_5_B | Tặng 5GB SSD | +10 |
| 24/12 | DAILY_DISCOUNT_25 | Giảm 25% | +10 |
| 25/12 | DAILY_DISCOUNT_30 | Giảm 30% | +10 |

Không điểm danh bù, không cộng dồn quà giảm giá. Không có quà thời gian dưới 7 ngày vì InterData đã có chính sách dùng thử miễn phí 5 ngày. Quà SSD/thời gian là quyền lợi mua dịch vụ đủ điều kiện, không phải tài nguyên miễn phí cấp ngay vào mọi tài khoản. Giá trị thực tế tùy gói và chu kỳ, không tuyên bố tất cả quà tương đương 10–30% khi chưa tính theo giá.

### 4.2. Quà cột mốc

| Mốc | Điểm | Mã reward | Phần thưởng |
|---|---:|---|---|
| Bronze | 30 | MILESTONE_DISCOUNT_40 | Giảm 40% |
| Silver | 90 | MILESTONE_SSD_10 | Tặng 10GB SSD |
| Gold | 150 | MILESTONE_DAYS_15 | Tặng 15 ngày sử dụng |
| Diamond | 180 | MILESTONE_DISCOUNT_60 | Giảm 60% |
| Legendary | 210 + đủ 8 màn | FINAL_ACCESS | Mở khóa kho báu Giáng sinh |

Vượt mỗi màn chỉ nhận +20 điểm, không phát quà riêng ngoài mốc. Điểm không bị trừ khi mở khóa quà. Cột mốc dưới 210 được tự động cấp khi vượt ngưỡng; nút “Xem quà” mở kho quà. Mốc 210 cần cả 8 màn, không chỉ điểm.

### 4.3. Quà cuối (bảng cấu hình đã thống nhất gần nhất, chờ duyệt)

Tỷ lệ là trọng số xác suất ban đầu của một lượt nhận quà đủ điều kiện. Dùng integer basis points (1 bp = 0,01%) để tránh sai số số thực.

| ID | Phần thưởng | Tier | Số lượng toàn sự kiện | Tỷ lệ ban đầu | Weight (bp) |
|---|---|---|---:|---:|---:|
| FREE_CLOUD_AMD | Cloud AMD 2-2-30 FREE 3 tháng | Legendary | 1 | 0,1% | 10 |
| FREE_VPS_AMD | VPS AMD 2-2-30 FREE 3 tháng | Legendary | 1 | 0,1% | 10 |
| FREE_VPS_PLATINUM | VPS Platinum 2-2-30 FREE 3 tháng | Legendary | 1 | 0,1% | 10 |
| FREE_VPS_GOLD | VPS Gold 2-2-30 FREE 3 tháng | Legendary | 1 | 0,1% | 10 |
| FREE_VPS_VIBE | VPS Vibe Coding 2-4-30 FREE 3 tháng | Legendary | 1 | 0,1% | 10 |
| VPS_88 | Voucher VPS giảm 88% | Epic | 5 | 1% | 100 |
| CLOUD_70 | Voucher Cloud Server giảm 70% | Rare | 15 | 5% | 500 |
| VPS_68 | Voucher VPS giảm 68% | Rare | 25 | 8% | 800 |
| SSD_10 | Tặng 10GB SSD | Common | Không giới hạn suất* | 25,5% | 2550 |
| SSD_15 | Tặng 15GB SSD | Common | Không giới hạn suất* | 25% | 2500 |
| DAYS_15 | Tặng 15 ngày sử dụng | Common | Không giới hạn suất* | 20% | 2000 |
| DAYS_30 | Tặng 30 ngày sử dụng | Common | Không giới hạn suất* | 15% | 1500 |
| **Tổng** | | | **50 suất giới hạn** | **100%** | **10000** |

*Không giới hạn số quyền lợi được cấp, không đồng nghĩa không giới hạn chi phí thực tế. Mỗi quyền lợi chỉ đổi trên một đơn hàng/dịch vụ đủ điều kiện và theo ngân sách đã duyệt. Không tự đặt quota ẩn hoặc từ chối quà đã cấp hợp lệ vì hết ngân sách.

Tổng nhóm: FREE 0,5% (5 suất), VPS 88% 1% (5 suất), Cloud 70% + VPS 68% 13% (40 suất), Common 85,5%. Không bảo đảm phát hết 50 suất giới hạn vì dùng xác suất có trần tồn kho, không phải danh sách trúng cố định. Không truyền thông rằng chắc chắn phát hết nếu chưa chọn cơ chế khác và duyệt thể lệ.

### 4.4. Thuật toán nhận quà cuối — bắt buộc server-side

Mô hình mặc định: người chơi nhấn “Mở kho báu” khi đủ điều kiện, server xác định một kết quả và trả về. Animation chỉ hiển thị kết quả đã xác định, không quyết định kết quả. Không dùng `Math.random()` phía client hoặc cho client truyền loại quà muốn nhận.

**Quy tắc hết suất** (đề xuất kỹ thuật cần đưa vào thể lệ): nếu quà giới hạn hết tồn kho hoặc tài khoản đã nhận một quà FREE trước đó, trọng số bị loại chỉ chuyển sang 4 quà Common theo tỷ lệ trọng số Common gốc. Không chuyển sang quà hiếm khác. Không quay lại làm mất quà của người chơi.

Ví dụ toàn bộ 50 suất giới hạn đã hết: Common nhận 100% xác suất, chia theo 2550:2500:2000:1500 (xấp xỉ 29,82%; 29,24%; 23,39%; 17,54%). Khi chỉ một quà hết, quà hiếm khác giữ nguyên xác suất ban đầu.

Pseudo-code (diễn giải, triển khai bằng transaction DB và CSPRNG):

```text
claimFinal(user, runId, idempotencyKey):
  begin transaction
  lock user/campaign account row
  lock run row
  if reward already exists for this run: return existing reward
  assert campaign active, account verified, run belongs to user
  assert run has 8 completed levels and score >= 210
  assert not blocked or in fraud-review state
  lock inventory rows in consistent order
  assert config version approved and weights sum to 10000

  availableLimited = limited rewards with remaining > 0
  if user already received a FREE reward: exclude all FREE rewards
  unavailableWeight = 1450 - sum(weight of availableLimited)
  # 1450 is sum of base weights of limited rewards in this version;
  # in implementation derive from frozen config, do not hardcode.
  commonPoolWeight = 8550 + unavailableWeight
  r = secureRandomInt(0, 10000)  # uniform integer [0,10000)
  if r < sum(weight of availableLimited):
      prize = weightedPick(availableLimited, r)
  else:
      prize = weightedPick(Common, secureRandomInt(0, 8550))
      # commonPoolWeight is the first-stage probability mass.

  if prize limited: atomically decrement remaining; assert remaining >= 0
  create immutable reward grant (unique campaign/run/final)
  if FREE: record per-account FREE restriction (unique constraint)
  create redemption entitlement (unique, bound to portal user)
  update run FINAL_CLAIMED
  append audit entry with config version and inventory changes
  commit transaction
  return result
```

Use consistent row locking or serializable transactions with bounded retry for contention. If an error occurs before commit, no reward is issued and player can retry. If network disconnects after commit, same run/request returns the already-issued reward. Lock ordering is consistent across code paths. No negative stock. Logs must not expose credentials, exploitable seeds or unnecessary personal data. Store randomness audit fields with restricted access and documented retention.

### 4.5. Điều kiện sử dụng quà (chưa duyệt giá vốn)

- Voucher không cộng dồn; mỗi đơn hàng sử dụng tối đa một quyền lợi sự kiện. Tính mức giảm trên giá gốc gói đủ điều kiện tại thời điểm áp dụng theo thể lệ; không lấy mức đang sale làm cơ sở giảm tiếp.
- Voucher VPS 88% và Cloud 70%: đề xuất mua mới, cấu hình chỉ định, chu kỳ 3 tháng, dùng một lần. Không mặc định áp dụng cho AMD Hyper Speed/custom hoặc mọi cấu hình.
- Voucher VPS 68%: đề xuất chỉ định gói và chu kỳ tương tự; `[CẦN INTERDATA XÁC NHẬN]` chu kỳ và danh sách sản phẩm chính xác.
- Voucher 10–60%, SSD, thời gian: `[CẦN INTERDATA XÁC NHẬN]` danh sách sản phẩm, chu kỳ tối thiểu, mua mới/gia hạn, thời lượng hưởng SSD và chi phí sau khi quyền lợi kết thúc. Khuyến nghị quà SSD/thời gian chỉ đổi với đơn đủ điều kiện biên lợi nhuận, có thể yêu cầu chu kỳ dài. Không tự gán chu kỳ 12 tháng thành điều kiện đã duyệt.
- VPS/Cloud FREE: dịch vụ 3 tháng, không bắt buộc mua thêm để nhận, cấu hình như bảng; cần xác nhận SKU, tài nguyên cấp phát, thủ tục nhận, giới hạn lạm dụng dịch vụ và chính sách hết thời hạn. Không tự động tính phí gia hạn nếu chưa có sự đồng ý hợp lệ.
- Quà lưu trong kho quà, gắn Portal account, không chuyển nhượng, không quy đổi tiền mặt; mã một lần sử dụng. Hết hạn phải hiển thị rõ.
- Không được tạo coupon thật hoặc cấp VPS thật chỉ vì frontend hiển thị thành công. Phải có tích hợp billing/provisioning được duyệt hoặc quy trình admin xử lý thủ công có audit.

### 4.6. Cảnh báo ngân sách và giá trị cảm nhận

Giá bán SSD tham chiếu 4.000đ/GB theo thông tin InterData: 5GB = 20.000đ; 10GB = 40.000đ; 15GB = 60.000đ theo cùng cơ sở giá, chưa xác định đơn vị thời hạn tính giá. Đây không phải giá vốn, không dùng để tự cam kết ngân sách. Cần xác nhận thời hạn tặng SSD và chi phí tài nguyên thực tế.

Quà Common 10GB SSD/15 ngày bằng giá trị danh nghĩa ở một số mốc trước. Không quảng cáo rằng mọi quà cuối đều lớn hơn mọi quà cột mốc. Nếu muốn cải thiện cảm nhận mà không tăng ngân sách, có thể cấp quyền lợi tương đương cho một đơn hàng khác hoặc thiết kế điều kiện đổi ưu tiên hơn sau khi được duyệt; không tự tăng dung lượng/thời gian.

Ví dụ giả định 10.000 người chơi, 10% hoàn thành lượt đầu, 100 lượt hoàn thành bổ sung → 1.100 lượt nhận quà cuối. Tối đa 50 quà giới hạn, ít nhất 1.050 quà Common. Nếu tất cả quà giới hạn được trao, chi phí vẫn phụ thuộc tỷ lệ đổi quà, giá vốn và biên lợi nhuận. Không dự đoán chính xác số quà trúng chỉ bằng `min(cap, lượt × xác suất)`; cần mô phỏng tuần tự nếu muốn ước lượng.

Công thức ngân sách đề xuất: chi phí FREE thực tế + doanh thu giảm do voucher trên đơn đổi quà + chi phí biên SSD/thời gian đã đổi + phí phát triển/vận hành/truyền thông. Phân biệt doanh thu giảm, chi phí biên, và giá trị công bố; tránh cộng trùng. Mức trần 50 suất chỉ là trần số lượng nhóm giới hạn, không phải trần tổng chi phí.

---

## 5. Referral — mời 10 bạn nhận thêm 1 lượt chơi

### 5.1. Luật nghiệp vụ

- Mỗi tài khoản Portal có mã giới thiệu ngẫu nhiên, duy nhất, không chứa email, số điện thoại hoặc ID dễ đoán.
- Link: `https://<game-domain>/r/<referralCode>`; tên miền game chưa xác định.
- Người được mời phải là tài khoản Portal đăng ký mới hợp lệ trong thời gian chiến dịch, đăng ký sau khi được gắn referral, xác thực tài khoản và hoàn thành màn 1. Không yêu cầu mua hàng.
- Người được mời có 1 lượt chơi mặc định như mọi tài khoản khác và có thể mời bạn của họ.
- Một người được mời chỉ được ghi nhận cho một người giới thiệu trong chiến dịch. Không tự giới thiệu, không đổi người giới thiệu sau khi chốt attribution.
- Mỗi 10 referral hợp lệ cấp thêm 1 lượt; 20 → 2; 30 → 3. Không quà ở mốc 1/3/5/7. Không giới hạn cứng số lượt kiếm qua referral, nhưng mọi lượt đều phải hoàn thành đầy đủ game, không được bỏ qua màn hoặc nhận quà cuối ngay.
- Không dùng IP chung làm căn cứ duy nhất loại người chơi. NAT, văn phòng và trường học có thể nhiều tài khoản thật. Rủi ro cao chuyển review theo chính sách công bố trước.

### 5.2. Attribution và chống cấp trùng

Khi khách vào link, lưu referral attribution first-touch trong cookie/session ký an toàn, có hạn trong chiến dịch, bảo toàn qua redirect Portal nếu tích hợp hỗ trợ. Không ghi nhận người chỉ click link hoặc đăng nhập tài khoản cũ. Portal phải cung cấp bằng chứng đáng tin cậy về tài khoản mới (created_at/verified status hoặc sự kiện đăng ký có xác thực).

Referral state: `PENDING → VERIFIED → QUALIFIED` hoặc `REJECTED / REVIEW`. Chỉ `QUALIFIED` được tính vào mốc 10.

```text
qualified = COUNT(referrals WHERE inviter=user AND status=QUALIFIED)
entitledExtraRuns = floor(qualified / 10)
for i in 1..entitledExtraRuns:
    INSERT run_grant(source=REFERRAL, batch=i)
    ON CONFLICT (campaign_id,user_id,source,batch) DO NOTHING
```

Thực hiện trong transaction khi referral đủ điều kiện. Mỗi lượt cấp có record audit. Nếu referral đã cấp lượt sau đó bị xác định gian lận, không âm thầm thu hồi quà đã trao; xử lý qua quy trình review/điều khoản đã duyệt, có thông báo và log.

UI hiển thị: số referral hợp lệ, đang chờ, số lượt đã kiếm, số lượt còn lại, tiến độ tới mốc tiếp theo, nút Copy link và chia sẻ bằng thao tác chủ động của người dùng. Không tự gửi spam hoặc thu thập danh bạ bạn bè.

---

## 6. User journey và UI/UX

### 6.1. Sitemap

| Route đề xuất | Mục đích | Quyền truy cập |
|---|---|---|
| `/` | Landing page, quà, cách chơi, thể lệ tóm tắt | Public |
| `/r/[code]` | Gắn referral và điều hướng | Public |
| `/auth/start` | Bắt đầu đăng nhập/đăng ký Portal | Public |
| `/auth/callback` | Xử lý callback đã xác thực | Public, kiểm tra server |
| `/game` | Dashboard, điểm danh, bản đồ 8 màn, tiến độ | Verified user |
| `/game/[runId]/level/[level]` | Gameplay | Chủ lượt chơi |
| `/game/[runId]/treasure` | Nhận quà cuối | Chủ lượt đủ điều kiện |
| `/rewards` | Kho quà của tôi | Verified user |
| `/invite` | Mời bạn, referral và lượt bổ sung | Verified user |
| `/rules` | Thể lệ, tỷ lệ, điều kiện, hạn và quy tắc hết quà | Public |
| `/privacy` | Thông tin xử lý dữ liệu | Public |
| `/admin/*` | Vận hành chiến dịch | RBAC admin |

### 6.2. Landing page

- Logo InterData chính xác (file chính thức do InterData cung cấp), DATO đúng model/biểu cảm được duyệt. Không tự vẽ logo thay thế. Nếu asset chưa có dùng placeholder có nhãn DEV, không release production.
- Hero: “VƯỢT ẢI GIÁNG SINH – TÍCH ĐIỂM SĂN VPS”. Subheadline: “8 màn thử thách • 5 cột mốc quà • 18–25/12/2026”.
- CTA chính: “Tham gia ngay”; CTA phụ: “Xem thể lệ”. Nếu chưa đăng nhập, redirect Portal. Nếu đã xác thực, mở dashboard.
- Show teaser VPS/Cloud FREE 3 tháng, VPS giảm 88%, Cloud giảm 70%, VPS giảm 68%; ghi rõ số suất giới hạn và điều kiện. Không dùng thông điệp “100% trúng VPS” hoặc “100% nhận quà miễn phí”. Có thể dùng “Hoàn thành hành trình – nhận 1 phần quà” kèm điều kiện đủ 210 điểm và thông tin quà có thể yêu cầu mua hàng.
- Hiển thị thời gian còn lại theo server time; phần giải thích 3 bước chơi, quà, mời bạn, FAQ.

### 6.3. Dashboard game

Trên mobile ưu tiên hierarchy: thanh điểm và lượt → nút điểm danh → bản đồ hành trình → mốc quà → CTA mời bạn → kho quà. Desktop sử dụng hai cột khi đủ không gian.

- Header: logo, tên/tài khoản rút gọn (không công khai email), điểm của lượt hiện tại, nút kho quà.
- Check-in: lịch 8 ngày với trạng thái chưa mở/đã nhận/bỏ lỡ/hôm nay; nút chỉ bật khi hợp lệ; sau khi nhận update ledger và toast.
- Journey map: 8 node, trạng thái `LOCKED_BY_DATE`, `LOCKED_BY_PREVIOUS_LEVEL`, `AVAILABLE`, `IN_PROGRESS`, `COMPLETED`. Node có tên, độ khó và ngày mở.
- Reward progress: 30/90/150/180/210, icon quà, mô tả. Mốc 210 hiển thị cả điều kiện 8/8 màn. Nếu không thể đủ ngày điểm danh, hiển thị rõ lý do.
- Referral banner: “Mời 10 bạn – nhận thêm 1 lượt chơi”, progress `7/10` (dữ liệu thật), CTA “Sao chép link”.
- Trạng thái hết chương trình: khóa game/điểm danh/nhận quà mới, vẫn cho xem kho quà đến hạn đổi.

### 6.4. Gameplay screen

- Tiêu đề màn, mục tiêu số máy chủ đã kết nối/tổng, chỉ dẫn cổng hở, board centered, nút reset và quay lại; nếu có âm thanh phải có mute.
- Khi xoay, đường tín hiệu đổi trạng thái ngay trên client nhưng kết quả chính thức do server xác nhận. Phân biệt tín hiệu bằng màu + icon/đường nét, không chỉ màu.
- Khi server xác nhận thắng, modal: “Hoàn thành màn [n]”, “+20 điểm”, quà mốc mới nếu có, CTA tiếp tục hoặc thông báo ngày mở màn tiếp.
- Không mở modal thắng khi API lỗi; cho retry an toàn. Lưu tiến độ rotation local/server theo puzzle id, refresh không reset lượt chơi.

### 6.5. Treasure screen và kho quà

- Hiển thị bảng quà, số lượng giới hạn còn lại (server-sourced), xác suất ban đầu và quy tắc hết suất. Nếu hiển thị xác suất hiện tại, tính từ cùng rules version với backend, ghi rõ thời điểm dữ liệu có thể thay đổi do người chơi khác nhận quà.
- Nút “Mở kho báu” chỉ khi đủ điều kiện. Không dùng hiệu ứng giả vờ suýt trúng jackpot, không dụ mua thêm lượt. Sau khi server trả kết quả, animation 0,8–1,5 giây, có tùy chọn bỏ qua/reduced motion.
- Hiện kết quả, số lượng đã cấp nếu phù hợp, điều kiện đổi, hạn, CTA “Xem kho quà”.
- Kho quà phân nhóm `AVAILABLE`, `REDEEMING`, `REDEEMED`, `EXPIRED`, `REVIEW` nếu cần; mỗi thẻ ghi loại, giá trị, điều kiện, hạn, CTA sử dụng đúng chức năng. Mã có nút copy nếu coupon thật đã được cấp; không để lộ mã người khác.
- Đối với quà gắn đơn hàng: CTA dẫn đến luồng đặt hàng Portal có liên kết entitlement an toàn. Nếu chưa tích hợp billing, CTA “Gửi yêu cầu nhận quà” vào hàng đợi admin, không giả vờ đã đổi thành công.

### 6.6. Visual direction

Phong cách game UI 2D hiện đại, Giáng sinh + công nghệ, vui nhưng chuyên nghiệp. Không làm giao diện casino, slot machine hoặc template quảng cáo rối mắt.

- Palette tạm: nền xanh đêm `#102A29`, xanh lá `#27875E`, đỏ Noel `#C64646`, vàng ấm `#F4CA69`, text sáng `#F8F7F2`. Đây là palette concept, điều chỉnh theo brand guideline chính thức.
- Tier: Legendary vàng, Epic tím, Rare xanh dương, Common xanh lá/xám; luôn kèm tên tier và icon.
- Font sans-serif hỗ trợ đầy đủ dấu tiếng Việt, dùng font có license phù hợp; không lấy tài sản có bản quyền không được phép.
- SVG/CSS cho đường truyền, tuyết và UI; giới hạn animation, lazy-load asset, không video nền nặng. Sound optional, không autoplay âm thanh.
- Responsive tối thiểu 360px/390px/768px/1440px; ưu tiên mobile. Keyboard accessible, visible focus, screen-reader label cho ô, contrast phù hợp, `prefers-reduced-motion`, modal có focus management.
- Không yêu cầu tạo hình mascot bằng AI nếu chưa có file DATO chính thức. Không đưa asset giả vào bản công khai.

---
## 7. Kiến trúc kỹ thuật

### 7.1. Stack đề xuất (không bắt buộc nếu repository hiện tại đã có stack ổn định)

- Next.js (App Router), TypeScript strict, React; CSS/Tailwind hoặc CSS Modules theo repository hiện tại; SVG/CSS cho board. Không cần game engine nặng.
- PostgreSQL làm nguồn dữ liệu nghiệp vụ duy nhất; ORM có migration và hỗ trợ transaction/row locking phù hợp (ví dụ Prisma hoặc Drizzle). Không dùng localStorage làm cơ sở điểm, quà, lượt hoặc referral.
- Backend trong server routes/services của ứng dụng. Redis tùy chọn cho rate limiting phân tán/cache, không bắt buộc nếu cơ chế giới hạn an toàn khác đã có.
- Zod hoặc validator tương đương để kiểm tra request. Unit/integration tests và Playwright hoặc công cụ E2E tương đương.
- Docker Compose cho local dev (app + PostgreSQL), deployment container sau khi có phê duyệt. Dùng phiên bản ổn định tương thích với môi trường thực tế, pin dependencies/lockfile; không tự nâng version major của repository đang chạy.
- Không dùng database in-memory, coupon giả hoặc mock auth trên production. Không public database hoặc trang quản trị không bảo vệ.

Kiến trúc logic:

```mermaid
flowchart LR
  A[Browser: landing / game / rewards] --> B[Next.js server / API]
  B --> C[Auth adapter]
  C --> D[InterData Portal]
  B --> E[Game / points / referral services]
  B --> F[Reward / inventory services]
  E --> G[(PostgreSQL)]
  F --> G
  F --> H[Billing adapter or approved manual queue]
  H --> D
  I[Admin RBAC] --> B
  B --> J[Structured logs / metrics]
```

### 7.2. Tích hợp xác thực Portal — không được suy đoán API

`https://support.interdata.vn/` là Portal cần xác minh tài khoản. Chưa có thông tin xác nhận Portal đang dùng WHMCS, framework riêng, OIDC/OAuth, API hay SSO cụ thể. AI coding agent **không được giả định** một cơ chế là có thật, scrape trang login, yêu cầu người dùng nhập lại mật khẩu Portal vào game, lưu mật khẩu, hoặc truy cập database Portal trực tiếp từ browser.

Ưu tiên theo khả năng thực tế do Dev cung cấp:

1. Portal có OAuth/OIDC chuẩn: Authorization Code + PKCE, kiểm tra state/nonce, issuer, audience, signature, thời hạn, redirect URL; trao đổi code phía server. Sử dụng thư viện auth đáng tin cậy tương thích với stack.
2. Portal có SSO riêng: game yêu cầu Portal cấp một authorization code/token một lần có thời hạn ngắn, xác minh qua backchannel bảo mật; dùng state, chống replay và ràng buộc audience. Cần Dev Portal xây endpoint nếu chưa có.
3. Nếu chưa có SSO/API: tích hợp production bị chặn. Có thể xây adapter/mock để test, không được bỏ qua xác thực thật khi mở chương trình.

Contract nội bộ (chỉ là interface cho app, không phải API Portal đã tồn tại):

```ts
interface VerifiedPortalIdentity {
  portalUserId: string;       // stable external identifier
  verified: boolean;          // server-trusted verification status
  createdAt: string | null;   // ISO-8601, required to qualify referral
  displayName?: string;       // optional, minimum data
}
interface PortalAuthAdapter {
  buildAuthorizationUrl(input: { state: string; callbackUrl: string; codeChallenge?: string }): Promise<string>;
  exchangeAndVerify(input: { code: string; state: string; codeVerifier?: string }): Promise<VerifiedPortalIdentity>;
}
```

- Adapter trả `verified=false` nếu Portal chưa xác thực; chặn phát thưởng và điều hướng hướng dẫn xác thực. Nếu thiếu `createdAt` hoặc bằng chứng đăng ký mới, referral không tự đủ điều kiện.
- Session cookie `HttpOnly`, `Secure` (production), `SameSite` phù hợp flow; rotate session khi login, logout/revoke theo thiết kế, chống CSRF cho mutation, server-side access check cho từng resource.
- Admin role không nhận từ frontend; ưu tiên SSO nội bộ và MFA nếu hệ thống hỗ trợ. Không có public self-signup admin.
- Mock auth chỉ hoạt động khi `APP_ENV=development/test` và explicit flag. Production startup phải fail nếu mock auth bật hoặc chưa có cấu hình auth thật.

### 7.3. Tích hợp đổi quà/billing

`[CẦN INTERDATA XÁC NHẬN]` Portal/billing có thể: tạo mã cá nhân, ràng buộc SKU/chu kỳ/tài khoản, kiểm tra đơn hàng hợp lệ, ngăn dùng lại, ghi nhận đã đổi và cấp tài nguyên không?

Dùng adapter với các chức năng nội bộ: `createEntitlement`, `validateOrderEligibility`, `requestRedemption`, `getRedemptionStatus`. Không tự thiết kế API endpoint của Portal như thể đã tồn tại. Chỉ gửi request ra Portal từ server.

- Nếu có billing API, dùng idempotency key theo reward grant và outbox/job để tránh cấp trùng khi timeout. Không giữ transaction DB mở trong lúc gọi API ngoài.
- Nếu chưa có API nhưng quy trình thủ công được duyệt, tạo queue đổi quà trong admin; operator kiểm tra điều kiện, xử lý trên Portal và ghi order/ticket reference. Trạng thái chưa xử lý phải là `PENDING`/`REDEEMING`, không là `REDEEMED`.
- Chống race khi đổi mã: reserve entitlement atomically; xác nhận dùng thành công chỉ từ callback/server đáng tin cậy hoặc operator có quyền. Nếu hệ thống ngoài trả kết quả không rõ, reconcile trước khi retry.
- Giải FREE cần quy trình cấp đúng cấu hình, thời hạn, tài khoản đã xác thực. Không gửi credential VPS qua log hoặc giao diện công khai.

---

## 8. Data model và ràng buộc

Các tên bảng dưới đây là schema logic; AI coding agent tạo migration phù hợp ORM, khóa ngoại, check constraints, index và timestamp. Mọi bảng nghiệp vụ phải có campaign_id hoặc liên kết rõ tới campaign.

| Bảng | Trường chính | Ràng buộc / lưu ý |
|---|---|---|
| `campaigns` | id, slug, start_at, end_at, redeem_until, timezone, state, config_version | draft / approved / active / paused / ended; không sửa luật active |
| `users` | id, portal_user_id, verified_at, portal_created_at, display_name | UNIQUE(portal_user_id), tối thiểu hóa PII |
| `campaign_users` | campaign_id, user_id, referral_code, status, joined_at | UNIQUE(campaign_id,user_id); UNIQUE(campaign_id,referral_code); row lock khi cấp quà |
| `checkins` | campaign_id, user_id, local_date, created_at | UNIQUE(campaign_id,user_id,local_date) |
| `run_grants` | id, campaign_id, user_id, source, batch, created_at | UNIQUE(campaign_id,user_id,source,batch); default source batch=0 |
| `game_runs` | id, campaign_id, user_id, grant_id, status, started_at, completed_at | UNIQUE(grant_id); tối đa 1 run active/unclaimed theo account (partial unique index hoặc equivalent) |
| `level_progress` | id, run_id, level, status, puzzle_instance_id, completed_at | UNIQUE(run_id,level); level 1..8 |
| `puzzle_instances` | id, run_id, level, layout_json, initial_rotations, rules_version, seed_internal, created_at | UNIQUE(run_id,level); seed không public |
| `point_events` | id, campaign_id, user_id, run_id nullable, source_type, source_key, points, created_at | UNIQUE(campaign_id,user_id,source_type,source_key); checkin event chung, level event scoped run |
| `reward_definitions` | id, campaign_id, code, type, tier, value, conditions_json, weight_bp, config_version | UNIQUE(campaign_id,code,config_version) |
| `reward_inventory` | reward_definition_id, initial_quantity, remaining_quantity | 0 ≤ remaining ≤ initial; unlimited reward không cần row tồn kho hữu hạn |
| `reward_grants` | id, campaign_id, user_id, run_id nullable, source_type, source_key, reward_definition_id, status, granted_at, expires_at | UNIQUE(campaign_id,user_id,source_type,source_key); final UNIQUE(run_id) cho source FINAL |
| `free_reward_claims` | campaign_id, user_id, reward_grant_id | UNIQUE(campaign_id,user_id) đảm bảo 1 FREE/tài khoản |
| `referrals` | id, campaign_id, inviter_id, invitee_id, status, created_at, qualified_at | UNIQUE(campaign_id,invitee_id); inviter != invitee |
| `redemptions` | id, reward_grant_id, user_id, external_ref, state, attempts, updated_at | UNIQUE(reward_grant_id); external ref bảo vệ, không dùng lại |
| `outbox_events` | id, type, aggregate_id, dedupe_key, payload, status, attempts | UNIQUE(dedupe_key); retry có giới hạn và reconciliation |
| `fraud_reviews` | id, campaign_id, user_id, reason_code, state, reviewer_id, timestamps | không công khai tín hiệu chống gian lận chi tiết |
| `audit_logs` | id, actor_type, actor_id, action, entity_id, before_json, after_json, created_at | append-only, redact sensitive data, quyền đọc hạn chế |

Định nghĩa điểm:

- `CHECKIN` source_key là ngày nghiệp vụ, run_id null, points=10.
- `LEVEL_COMPLETE` source_key là `{runId}:{level}`, run_id bắt buộc, points=20.
- Tính score từ ledger: tổng checkin account + tổng level của run. Có cache nếu cần, ledger là nguồn chuẩn.
- Không thêm điểm referral trong cơ chế cuối (referral cấp lượt, không cấp điểm).
- Daily reward source_key=`{localDate}`, milestone source_key=`{runId}:{milestone}` mặc định, final source_key=`{runId}`. Nếu cấu hình milestone per account được duyệt, source_key chỉ là milestone.
- Các ràng buộc unique là bắt buộc dù đã có idempotency key ở API; không chỉ check `if not exists` trong code vì có race condition.

---

## 9. API contract cho web game

Đây là endpoint đề xuất của ứng dụng game, **không phải endpoint Portal**. Có thể đổi tên theo kiến trúc thực tế, giữ semantics và kiểm tra quyền. Mọi mutation dùng authenticated POST, CSRF protection nếu dùng cookie, validation, rate limit, transaction và idempotency.

| Method / path | Chức năng | Kiểm tra bắt buộc |
|---|---|---|
| GET `/api/campaign/public` | Thông tin sự kiện, rules, public stock | Không lộ dữ liệu cá nhân, config approved |
| GET `/api/me` | Identity/session game | Session hợp lệ |
| GET `/api/game/dashboard` | Điểm, checkins, lượt, màn, mốc | Chỉ dữ liệu của user |
| POST `/api/checkins` | Điểm danh ngày hiện tại | Active, ngày server, verified, unique |
| POST `/api/runs/start` | Dùng một lượt AVAILABLE | Ownership, một run active, unique grant |
| GET `/api/runs/:runId/levels/:level` | Lấy puzzle public state | Ownership, mở theo ngày và thứ tự, không lộ seed |
| POST `/api/runs/:runId/levels/:level/start` | Tạo puzzle nếu chưa có | Ownership, date, order, idempotent |
| POST `/api/runs/:runId/levels/:level/submit` | Kiểm tra nghiệm, cấp điểm | Server-side graph validation, unique level |
| GET `/api/runs/:runId/treasure` | Điều kiện nhận quà, stock/rules | Ownership; không cấp quà |
| POST `/api/runs/:runId/treasure/claim` | Nhận một quà cuối | Verified, 8 màn, 210 điểm, inventory lock |
| GET `/api/rewards` | Kho quà của tôi | Ownership, expiry |
| POST `/api/rewards/:id/redeem` | Đổi quà hoặc tạo yêu cầu | Ownership, điều kiện đơn, idempotency |
| GET `/api/referrals/me` | Mã mời và số referral | Ownership |
| POST `/api/auth/logout` | Kết thúc session | CSRF / session revoke |
| GET `/api/admin/overview` | Tổng quan vận hành | Admin RBAC |
| GET `/api/admin/rewards` | Audit/tồn kho/quà | Admin RBAC, pagination |
| POST `/api/admin/redemptions/:id/resolve` | Xử lý yêu cầu đổi quà | Role operator, audit, valid transition |
| POST `/api/admin/campaign/pause` | Tạm dừng có lý do | Role owner, audit, public status |

Response convention đề xuất:

```json
{
  "ok": false,
  "error": {
    "code": "LEVEL_LOCKED_BY_DATE",
    "message": "Màn chơi này sẽ mở vào ngày 25/12/2026.",
    "retryable": false
  }
}
```

Các error code cần có: `AUTH_REQUIRED`, `ACCOUNT_NOT_VERIFIED`, `CAMPAIGN_NOT_STARTED`, `CAMPAIGN_ENDED`, `CAMPAIGN_PAUSED`, `CHECKIN_ALREADY_DONE`, `NO_RUN_AVAILABLE`, `RUN_ALREADY_ACTIVE`, `LEVEL_LOCKED_BY_DATE`, `LEVEL_LOCKED_BY_ORDER`, `INVALID_PUZZLE_SOLUTION`, `FINAL_NOT_ELIGIBLE`, `REVIEW_REQUIRED`, `REWARD_EXPIRED`, `ORDER_NOT_ELIGIBLE`, `RATE_LIMITED`, `INTEGRATION_UNAVAILABLE`. Không trả stack trace cho client; không xác nhận sự tồn tại resource của người khác (404/403 theo policy).

---

## 10. Trang quản trị và vận hành

### 10.1. Dashboard bắt buộc

- Tổng tài khoản tham gia, số tài khoản Portal mới có bằng chứng, số đã xác thực.
- Điểm danh theo ngày, người bắt đầu màn 1, hoàn thành từng màn, tỷ lệ bỏ cuộc, thời gian giải trung vị.
- Lượt mặc định / lượt bổ sung đã cấp / đã dùng / đã hoàn thành.
- Referral pending/qualified/review, số tài khoản mới từ referral (không đếm click hoặc tài khoản cũ).
- Quà đã cấp theo loại, tồn kho giới hạn ban đầu/còn lại, quà đã đổi/chưa đổi/hết hạn.
- Đơn hàng và doanh thu liên quan đến đổi quà nếu có dữ liệu billing đáng tin cậy; nếu chưa tích hợp hiển thị “Chưa có dữ liệu”, không hiển thị 0 như dữ liệu thật.
- Export CSV dữ liệu cần thiết cho vận hành, phân trang, filter theo ngày/trạng thái; chống CSV formula injection và không export credential/dữ liệu không cần thiết.

### 10.2. Quyền admin

- Owner: tạo/chốt campaign draft, phê duyệt cấu hình, publish/pause theo quy trình; không chỉnh xác suất hoặc quà đã cấp trên campaign active.
- Operator: review referral, xử lý đổi quà thủ công theo điều kiện; mọi hành động có lý do/audit.
- Analyst: chỉ đọc thống kê; hạn chế PII.
- Tạm dừng khi có lỗi hệ thống/nguy cơ an toàn: hiện thông báo công khai, không xóa kết quả đã phát, không lén sửa tồn kho/đổi tỷ lệ. Nếu cần thay đổi thể lệ, xử lý theo phê duyệt của InterData và quy định áp dụng, công bố đầy đủ; không cho sửa trực tiếp bằng UI production.
- Không có chức năng bí mật chọn người trúng, quay lại giải, ép cấp quà cho account chỉ định hoặc thay đổi random seed theo user.

### 10.3. Tracking Marketing

Event tối thiểu: `landing_view`, `auth_started`, `auth_success`, `new_portal_account_verified`, `game_started`, `daily_checkin`, `level_started`, `level_completed`, `milestone_unlocked`, `referral_link_copied`, `referral_qualified`, `extra_run_granted`, `final_eligible`, `final_reward_granted`, `reward_redemption_requested`, `reward_redeemed`, `order_paid` (nếu billing xác nhận).

Gửi server-side cho sự kiện tài chính/quà/referral để tránh gian số liệu. UTM allowlist, không gửi email/phone/secret vào analytics. Dedupe theo event_id. Chỉ sử dụng analytics bên ngoài khi InterData phê duyệt cách xử lý dữ liệu/consent cần thiết.

KPI: số tài khoản mới xác thực, referral qualified per player, check-in retention, funnel từng màn, completion rate, reward redemption rate theo loại, đơn hàng trả phí, doanh thu và chi phí trên tài khoản mới. Không áp đặt target ngân sách/quy mô chưa duyệt.

---

## 11. Bảo mật, tải cao và quyền riêng tư

- HTTPS; security headers (CSP, frame-ancestors, HSTS khi phù hợp); input/output validation, escape nội dung, không eval code người dùng; bảo vệ XSS/CSRF/SQL injection/IDOR.
- Secret lưu trong secret manager/env ngoài source; `.env.example` chỉ placeholder. Không ghi token, session, mật khẩu, coupon cá nhân hoặc full callback URL chứa code vào logs.
- Rate limiting theo nhiều tín hiệu; bảo vệ auth, checkin, submit, referral, final claim, redeem. Khi giới hạn, trả 429 và retry-after phù hợp. Không khóa toàn bộ người chơi thật chỉ vì IP chung.
- Dùng CSRF token/origin verification thích hợp; cookie flags; session rotation; kiểm tra authorization mỗi request; không tin role hoặc user ID từ payload.
- Cache landing, static assets qua CDN; không cache dữ liệu kho quà/session giữa người dùng. API dashboard gọn; index theo campaign, user, status, ngày; tránh N+1 query.
- Tồn kho là transaction ở DB, không dùng counter client/cache để phát quà. Tải cao chỉ làm tăng thời gian xử lý, không phát vượt số lượng. Có backoff, bounded retries, observability và cảnh báo DB lock/error rate.
- Kiểm thử burst vào 25/12 khi màn 8 mở. Mục tiêu test đề xuất: 500 concurrent users và 50 final-claim requests đồng thời, sau đó tăng dần theo năng lực máy chủ; không cam kết capacity trước khi đo. Test cả trường hợp nhiều request cạnh tranh suất cuối.
- Backup DB, kiểm tra restore trên staging; runbook cho incident/pause/reconcile. Không restore tùy tiện làm mất dữ liệu quà đã cấp; phải đối soát với billing và audit.
- Thu thập tối thiểu: ID Portal, trạng thái xác thực, thông tin ngày đăng ký cần referral, tiến độ/quà. Không lưu dữ liệu nhạy cảm không cần thiết; thời hạn lưu và quyền truy cập theo chính sách InterData được duyệt.
- Không mua bán lượt, không bán cơ hội quay thưởng, không dùng quà có thể đổi tiền. Tất cả xử lý khiếu nại minh bạch và có dấu vết.

---

## 12. Cấu trúc repository đề xuất

```text
christmas-quest/
  app/
    page.tsx
    r/[code]/route.ts
    auth/
    game/
    invite/
    rewards/
    rules/
    privacy/
    admin/
    api/
  components/
    game/               # board, tiles, status, tutorial
    campaign/           # checkin, map, milestones, treasure
    ui/
  lib/
    auth/               # portal adapter, session, RBAC
    billing/            # entitlement adapter, reconciliation
    campaign/           # time, config, rules version
    game/               # generator, rotation, graph validator
    points/             # ledger, scoring, milestone grants
    rewards/            # inventory, weighted draw, redemption
    referrals/          # attribution, qualification, grants
    security/           # validation, CSRF, rate limiting
    db/
  db/                   # schema, migrations, seed
  public/assets/        # approved logo, mascot, licensed audio
  tests/
    unit/
    integration/
    e2e/
    load/
  docs/
    rules-draft.md
    integration-contracts.md
    deployment.md
    runbook.md
  .env.example
  Dockerfile
  compose.yaml
  README.md
```

Nếu repository hiện hữu có convention khác, giữ convention của repository; không tự xóa code, thay toàn bộ cấu trúc hoặc ghi đè cấu hình đang chạy. Tách pure domain logic khỏi UI để dễ test.

Biến môi trường tối thiểu (tên minh họa, chưa phải credential hoặc thông số Portal thật):

```dotenv
APP_ENV=development
APP_BASE_URL=http://localhost:3000
DATABASE_URL=postgresql://local_placeholder
SESSION_SECRET=replace_in_local_environment
PORTAL_AUTH_MODE=mock
ALLOW_MOCK_AUTH=true
PORTAL_BASE_URL=https://support.interdata.vn/
PORTAL_CLIENT_ID=
PORTAL_CLIENT_SECRET=
PORTAL_ISSUER=
PORTAL_CALLBACK_URL=
BILLING_MODE=manual
CAMPAIGN_TIMEZONE=Asia/Ho_Chi_Minh
```

Production phải dùng secret riêng và auth mode thật, `ALLOW_MOCK_AUTH=false`, URL HTTPS; không tự lấy cấu hình local làm cấu hình production. Chỉ dùng biến phù hợp phương thức Portal được xác nhận.

---

## 13. Kế hoạch triển khai theo thứ tự cho coding agent

### Giai đoạn A — Nền tảng và rules engine

1. Kiểm tra repository hiện tại; báo cáo stack, thư mục, các dependency và integration đang có. Không đọc hoặc in secret ra chat.
2. Khởi tạo schema/migration, campaign config, mock Portal adapter local, session, account grant mặc định.
3. Viết domain tests cho ngày GMT+7, points ledger, checkin, milestones, run state, referral grant.
4. Viết reward inventory và final claim transaction; test cạnh tranh suất cuối trước khi làm animation.

### Giai đoạn B — Gameplay

1. Xây graph/port logic thuần TypeScript, generator và server validator.
2. Xây tutorial + board tương tác, 8 cấu hình độ khó, bản đồ hành trình, lưu trạng thái.
3. Kiểm tra puzzle solvability với bộ seed, test mobile, playtest. Không hardcode đáp án trong client.

### Giai đoạn C — Trải nghiệm hoàn chỉnh

1. Landing page, checkin calendar, tiến trình quà, referral dashboard, treasure và wallet.
2. Admin, queue đổi quà, audit log và tracking.
3. Gắn logo/DATO thật khi có asset. Thêm animation/sound sau khi luồng nghiệp vụ chạy đúng.

### Giai đoạn D — Tích hợp và nghiệm thu

1. Dev InterData cung cấp Portal contract và billing contract hoặc quy trình thủ công được phê duyệt.
2. Chuyển auth từ mock sang staging integration thật, kiểm tra đăng ký/xác thực/referral qua redirect.
3. Chạy integration/E2E, load test, bảo mật, backup/restore và playtest.
4. Chốt thể lệ, điều kiện quà, xác suất, ngân sách, dữ liệu cá nhân và kế hoạch support với người chịu trách nhiệm.
5. Chỉ mở production khi checklist Go/No-Go ở mục 15 đạt yêu cầu. Không tự deploy hoặc kích hoạt.

Do dự kiến mở 18/12 và tài liệu được chuẩn bị 16/12, deadline rất sát. AI có thể tạo MVP nhanh nhưng tích hợp Portal, chống phát trùng, kiểm thử và thủ tục khuyến mại không thể bỏ qua. Nếu P0 chưa sẵn sàng, ưu tiên hoãn ngày mở hoặc điều chỉnh phạm vi trước khi công bố, không biến mock thành production.

---

## 14. Acceptance tests — tiêu chí nghiệm thu bắt buộc

| ID | Kịch bản | Kết quả mong đợi |
|---|---|---|
| AUTH-01 | Chưa đăng nhập mở game/claim API | Bị yêu cầu xác thực, không phát lượt/quà |
| AUTH-02 | Tài khoản Portal chưa verified | Không chơi/phát quà; hướng dẫn xác thực |
| AUTH-03 | Đăng nhập lại nhiều lần | Chỉ một default run grant |
| AUTH-04 | User A truy cập run/reward của B | 403/404; không lộ dữ liệu |
| AUTH-05 | Bật mock auth trên production | Startup từ chối, không phục vụ chương trình |
| DATE-01 | 23:59:59 GMT+7 và 00:00:00 ngày sau | Checkin tính theo đúng ngày server |
| DATE-02 | Mở trước 18/12 hoặc sau hết 25/12 | Không cấp điểm/lượt/quà mới |
| DATE-03 | Đổi đồng hồ client | Không ảnh hưởng mở màn, deadline, điểm danh |
| CHECK-01 | Điểm danh cùng ngày 2 lần | Một grant, một ledger +10, trả kết quả cũ |
| CHECK-02 | 20 request điểm danh đồng thời | Vẫn chỉ một quà và +10 điểm |
| CHECK-03 | Tạo lượt chơi bổ sung | Quà điểm danh không phát lại; score dùng số ngày chung |
| GAME-01 | Truy cập màn 8 ngày 24/12 | Bị khóa do ngày |
| GAME-02 | Truy cập màn 3 khi chưa hoàn thành màn 2 | Bị khóa theo thứ tự |
| GAME-03 | Graph có sink không nối hoặc cổng hở | Không thắng, không cấp điểm |
| GAME-04 | Graph có nhánh cô lập/vòng lặp | Không thắng |
| GAME-05 | Thay rotation của ô khóa hoặc gửi board giả | Server từ chối |
| GAME-06 | Nghiệm hợp lệ khác nghiệm generator | Chấp nhận nếu đúng toàn bộ luật |
| GAME-07 | Refresh, replay submit, concurrent submits | Tối đa +20 điểm/màn/lượt |
| GAME-08 | Sinh tối thiểu 100 puzzle mỗi màn trong test | Tất cả có nghiệm hợp lệ, không thắng sẵn, đúng constraints |
| GAME-09 | Reset hoặc retry một màn | Không tiêu thêm lượt, không cấp thêm điểm |
| GAME-10 | Mobile 360/390px và keyboard | Board thao tác được, không che CTA, focus rõ |
| POINT-01 | 5 checkin + 8 màn | 210 điểm, mở quà cuối |
| POINT-02 | 4 checkin + 8 màn | 200 điểm, chưa mở quà cuối |
| POINT-03 | 7 checkin + 7 màn | 210 điểm nhưng chưa đủ 8 màn, không nhận quà cuối |
| POINT-04 | Điểm vượt nhiều ngưỡng trong một lần | Mỗi quà mốc hợp lệ cấp đúng một lần |
| REF-01 | 9 người qualified, 10 người qualified | 0 extra run, rồi 1 extra run |
| REF-02 | 20/30 referral qualified | 2/3 extra runs, không cấp trùng |
| REF-03 | Referral bằng tài khoản cũ/self/referral trùng | Không tính qualified |
| REF-04 | Tài khoản mới chưa xác thực hoặc chưa vượt màn 1 | Pending, chưa cấp lượt |
| REF-05 | 10th qualification bị retry/concurrent | Chỉ cấp thêm một grant |
| REF-06 | Referral của referral tiếp theo | Ghi nhận inviter trực tiếp, không cộng nhiều tầng |
| RUN-01 | Start 2 lần đồng thời | Tối đa một active run, không tiêu hai grant |
| RUN-02 | Lượt 2 hoàn thành 8 màn với 5 ngày checkin chung | Đủ điều kiện quà cuối riêng, không phát lại quà daily |
| PRIZE-01 | Chưa đủ 210 điểm hoặc thiếu màn | Không phát quà |
| PRIZE-02 | Claim đồng thời nhiều request cùng run | Một reward grant, một lần trừ tồn kho |
| PRIZE-03 | 50 user cạnh tranh quà còn đúng 1 suất | Chỉ tối đa một người nhận loại đó |
| PRIZE-04 | Một loại hết suất | Không trúng loại đã hết; weight chuyển Common đúng rule |
| PRIZE-05 | Tất cả 50 quà giới hạn hết | 100% lượt hợp lệ nhận một Common |
| PRIZE-06 | Account đã có một FREE, hoàn thành lượt khác | Không thể nhận FREE thứ hai; vẫn có quà khác |
| PRIZE-07 | Mất kết nối sau commit | Retry nhận lại chính kết quả đã cấp |
| PRIZE-08 | Database rollback trước commit | Không cấp quà/trừ stock; retry an toàn |
| PRIZE-09 | Config trọng số | Tổng 10000 bp, không có giá trị âm, cap đúng 50 |
| PRIZE-10 | Test deterministic boundary từng khoảng weight | Đúng reward mapping; mock RNG chỉ trong test |
| PRIZE-11 | Test phân phối lớn với inventory đủ | Tần suất gần trọng số trong sai số thống kê; không yêu cầu đúng tuyệt đối |
| REDEEM-01 | Dùng quà quá hạn/sai SKU/sai tài khoản | Từ chối có lý do |
| REDEEM-02 | Dùng 2 quà cùng đơn | Không cộng dồn, chỉ entitlement hợp lệ |
| REDEEM-03 | External billing timeout | Pending/reconcile; không cấp trùng |
| ADMIN-01 | User thường truy cập admin | 403/404 |
| ADMIN-02 | Sửa xác suất campaign đang active | Bị chặn |
| ADMIN-03 | Operator xử lý quà | Audit ghi actor, action, time, reason |
| LOAD-01 | Burst claim lúc mở màn cuối | Không âm stock, không trùng reward, không mất audit |
| SEC-01 | CSRF, IDOR, malformed input, injection | Bị chặn; không lộ secret/stack trace |

**Definition of Done:** Build/typecheck/lint pass; unit/integration/E2E pass; migration chạy được trên database sạch; có README chạy local và staging; không còn mock trong production; P0 không có nút giả; inventory và ledger có thể đối soát; giao diện mobile hoạt động; báo cáo test và blocker được ghi rõ. Không tuyên bố test pass nếu chưa thực sự chạy.

---

## 15. Các quyết định cần InterData duyệt trước khi mở production

| Hạng mục | Trạng thái hiện tại |
|---|---|
| Portal SSO/API, trạng thái verified, registration attribution | Chưa có contract kỹ thuật |
| Billing/API coupon hoặc quy trình đổi quà thủ công | Chưa xác nhận |
| Domain game, hosting, CDN, secrets, access admin | Chưa xác nhận |
| Logo và file mascot DATO chính thức | Cần cung cấp asset |
| Cơ cấu 50 suất, SKU FREE và xác suất 100% | Phương án gần nhất, chờ phê duyệt |
| Quà Common không giới hạn suất, giới hạn chi phí trên đơn | Chưa duyệt giá vốn và điều kiện |
| Hạn đổi quà, điều kiện SKU/chu kỳ, mua mới/gia hạn | Chưa phê duyệt đầy đủ |
| Điểm danh dùng chung các lượt; mốc phát theo lượt hay theo tài khoản | Đề xuất kỹ thuật, cần duyệt |
| Người tham gia sau 21/12 không đủ 5 ngày điểm danh | Cần chấp nhận hoặc đổi luật trước công bố |
| Mở quà ngẫu nhiên và quy tắc chuyển weight khi hết stock | Cần duyệt thể lệ và pháp lý |
| Phạm vi khuyến mại, mức giảm 60/68/70/88%, thủ tục áp dụng | Cần người phụ trách pháp lý xác nhận trước triển khai |
| Chính sách dữ liệu, review gian lận, giải quyết khiếu nại | Cần duyệt |
| Kết quả playtest, khả năng chịu tải, backup/restore | Chưa kiểm thử |

Không được coi việc có game miễn phí hoặc sử dụng voucher làm căn cứ tự động miễn thủ tục khuyến mại. Cơ chế nhận quà ngẫu nhiên và các mức giảm sâu cần được kiểm tra theo quy định hiện hành và trường hợp cụ thể của InterData. Đây là điều kiện Go/No-Go, không phải kết luận pháp lý. Nếu chưa duyệt, giữ campaign ở DRAFT/STAGING, không mở nhận quà thật.

### Go/No-Go checklist

- [ ] Portal integration thật hoạt động end-to-end; referral có bằng chứng đăng ký mới.
- [ ] Billing tích hợp thật hoặc quy trình manual được duyệt, có nhân sự xử lý và SLA nội bộ.
- [ ] Mọi SKU, tỷ lệ, cap, điều kiện, thời hạn, budget và thể lệ đã được phê duyệt.
- [ ] Không có lỗ hổng phát điểm/quà/lượt trùng trong test concurrency.
- [ ] Game 8 màn có nghiệm hợp lệ, playtest và mobile QA đạt yêu cầu.
- [ ] Quà hết stock vẫn phát Common đúng luật, không phát vượt cap.
- [ ] Admin RBAC, audit, monitoring, backup và incident runbook sẵn sàng.
- [ ] Asset thương hiệu thật, privacy notice và kênh hỗ trợ công khai sẵn sàng.
- [ ] Đã kiểm tra nghĩa vụ pháp lý/thủ tục khuyến mại, không còn blocker bắt buộc.
- [ ] Người chịu trách nhiệm InterData phê duyệt mở chiến dịch.

---

## 16. Prompt khởi động — copy vào Claude Cowork / Claude Code / Cursor / Codex

Đính kèm toàn bộ file này và sử dụng prompt sau. AI coding agent phải có quyền truy cập thư mục dự án do người dùng chọn; không tự suy đoán có quyền sửa production.

```text
Bạn là Senior Full-stack Engineer, Game Designer và QA Engineer phụ trách
xây dựng DATO Christmas Quest 2026 cho InterData.

Hãy đọc toàn bộ file DATO_Christmas_Quest_2026_Vibe_Coding_Spec.md đính kèm.
Đây là đặc tả nguồn chuẩn của sản phẩm. Tôi không có kiến thức lập trình,
nhưng cần một web game full-stack thực sự chạy được, không phải mockup.

Trước tiên, kiểm tra thư mục dự án hiện tại và lập kế hoạch triển khai ngắn,
đánh dấu rõ các yêu cầu đã có thể thực hiện và các integration còn thiếu.
Nếu chưa có repository, khởi tạo một ứng dụng Next.js + TypeScript +
PostgreSQL theo đặc tả. Nếu có repository, giữ stack/convention phù hợp.

Bắt đầu thực hiện ngay các mục P0 theo thứ tự mục 13, không chỉ trả lời bằng
kế hoạch hoặc dừng ở thiết kế giao diện. Tạo file source, migrations,
seed dữ liệu dev, UI, API, tests và hướng dẫn chạy. Dùng Portal mock adapter
chỉ trên local/staging test nếu chưa có API thật. Tuyệt đối không giả lập
SSO, coupon hoặc dữ liệu người dùng rồi báo production đã sẵn sàng.

Các yêu cầu không được thay đổi:
- 8 màn từ trung bình đến rất khó, puzzle có nghiệm, backend xác minh thắng.
- 1 lượt mặc định, cứ 10 referral mới hợp lệ nhận thêm 1 lượt; không cấp
  quà hoặc điểm referral ở mốc trung gian.
- Điểm danh 10 điểm/ngày, 20 điểm/màn, đủ 210 và 8 màn mới nhận quà cuối.
- Quà đúng bảng mục 4; tổng quà giới hạn 50, trọng số ban đầu 10000 bp.
- Chống phát trùng bằng transaction, unique constraints, kiểm tra ownership.
- Khi hết suất giới hạn, chuyển trọng số tương ứng sang Common theo rule.
- Chỉ nhận tối đa 1 VPS/Cloud FREE mỗi tài khoản trong sự kiện.
- Dùng chữ “Giảm”, không dùng “Giảm thêm”; không cộng dồn quà trên đơn hàng.
- Không tự thay đổi điều kiện quà, xác suất, ngân sách hoặc pháp lý.
- Không lấy mật khẩu Portal trực tiếp; không deploy hoặc phát quà thật.

Hãy ưu tiên giao diện mobile-first, tinh thần Giáng sinh + công nghệ,
logo InterData và mascot DATO chính thức khi tôi cung cấp asset. Không dùng
UI casino, không thêm animation nặng trước khi core logic chạy đúng.

Sau mỗi giai đoạn, chạy kiểm thử phù hợp, sửa lỗi có thể xác minh, cập nhật
README và liệt kê các file đã tạo/sửa. Nếu một dependency hay integration
chưa có, xây interface rõ ràng và test local an toàn, đánh dấu BLOCKED thay
vì bịa endpoint hoặc bỏ qua. Không tuyên bố test pass nếu chưa chạy.

Khi kết thúc, cung cấp:
1. Cách khởi động local từng bước, có lệnh copy-paste và URL truy cập.
2. Tài khoản/luồng mock dành riêng cho development (không dùng production).
3. Báo cáo acceptance tests: PASS / FAIL / NOT RUN, lý do cụ thể.
4. Những cấu hình và thông tin InterData phải cung cấp cho staging/production.
5. Danh sách blocker Go/No-Go và hướng dẫn bàn giao cho Dev InterData.

Hãy thực hiện phần có thể thực hiện với quyền và môi trường hiện tại,
không dừng chỉ vì thiếu thông tin Portal. Không tự quyết thay InterData
ở các mục [CẦN INTERDATA XÁC NHẬN].
```

---

**Kết thúc đặc tả.** Tài liệu này là phương án triển khai, chưa phải source code, kết quả playtest, xác nhận tích hợp Portal hay phê duyệt ngân sách/pháp lý. Mọi điều chỉnh cần cập nhật version và được duyệt trước khi mở chương trình.
