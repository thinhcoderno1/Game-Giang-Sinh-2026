# Portal InterData và game — phạm vi liên quan (cập nhật 17/12/2026)

> **Game KHÔNG đăng nhập bằng Portal.** Từ 17/12/2026, game có hệ thống **tài khoản Game riêng**: email + mật khẩu hoặc Google.
> Game không gọi API Portal, không truy cập database Portal, không scrape, không hỏi hay lưu mật khẩu Portal.
> Phương án OIDC/SSO với Portal trước đây (adapter `lib/auth/oidc-adapter.ts`) **đã gỡ bỏ**.

## 1. Portal chỉ xuất hiện ở bước nhận quà

Một số quà được **cấp trực tiếp vào tài khoản Portal** của khách. Danh sách ở `lib/rewards/portal.ts`, cần InterData xác nhận (OPEN_ISSUES OI-A-05):
- Tặng gói dịch vụ miễn phí (`FREE_SERVICE`).
- Tặng SSD (`SSD`).
- Tặng ngày sử dụng (`DAYS`).

Voucher giảm giá **giữ cơ chế cũ**: operator nhập mã trong admin, người chơi xem mã ở "Quà của tôi".

## 2. Luồng nhận quà cấp vào Portal

1. Người chơi bấm "Gửi yêu cầu nhận quà". Hộp thoại yêu cầu:
   - **Email tài khoản Portal InterData** (bắt buộc).
   - Liên kết "Chưa có tài khoản Portal? Đăng ký" (`PORTAL_REGISTER_URL`).
2. Yêu cầu chuyển sang **"Chờ xác minh tài khoản Portal"** (trạng thái `PENDING`). Game chỉ lưu email người chơi nhập, **không tự kiểm tra** email đó có tồn tại trên Portal hay không.
3. Nhân sự InterData mở **Admin → Yêu cầu sử dụng quà**:
   - Cột "Email Portal" hiển thị đầy đủ với vai trò vận hành; vai trò phân tích chỉ thấy dạng che.
   - Nhân sự tự đối chiếu trên Portal, rồi chọn một trong hai:
     - **Đã xác minh TK Portal** (`VERIFIED`) → sau khi cộng quà trên Portal, chọn **Đã cấp** (`REDEEMED`).
     - **Từ chối** (`REJECTED`), ghi rõ lý do.
   - Mọi thao tác được ghi audit log (người làm, thời điểm).
4. Người chơi chỉ thấy "Đã xác minh tài khoản Portal" **sau khi** nhân sự bấm xác minh. Game không bao giờ tự hiển thị trạng thái này.
5. Nếu bị từ chối, người chơi có thể gửi lại với email Portal khác.

## 3. Nếu sau này muốn tự động hóa (không làm khi chưa có phê duyệt)

Cần đội Dev InterData cung cấp **API chính thức** có xác thực máy–máy (không dùng mật khẩu người dùng):
- (a) Kiểm tra email có tài khoản Portal đã xác thực hay không.
- (b) Cộng quà vào tài khoản.

Game sẽ thêm adapter phía server và giữ nguyên bước duyệt thủ công làm phương án dự phòng. Không suy đoán API khi chưa có tài liệu.
