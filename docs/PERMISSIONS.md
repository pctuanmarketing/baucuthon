# Ma trận Phân quyền 5 cấp & Bảo mật (RBAC + RLS)

Hệ thống áp dụng phân quyền kết hợp theo **Vai trò (`role`)**, **Đơn vị Thôn (`village_id`)** và **Phạm vi mục bầu cử (`scope`)**, được định nghĩa tập trung tại `src/lib/permissions.ts` và kiểm tra kép ở tầng Database qua **Supabase Row Level Security (RLS)** trong `supabase/schema.sql`.

## 1. Bảng Ma trận Phân quyền Chi tiết

*Ký hiệu:* **✅ Toàn quyền** | **🔹 Theo `scope` (`truong_thon` / `bttnd` / `all`)** | **👁 Chỉ xem** | **❌ Không truy cập**

| Phân hệ / Thao tác | `SUPER_ADMIN` *(Cấp Xã)* | `ADMIN` *(Thôn)* | `MANAGER` *(Thôn)* | `EDITOR` *(Thôn)* | `VIEWER` *(Thôn)* |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Cổng Điều hành Cấp Xã (`/xa`)** | | | | | |
| Thêm / Sửa / Xóa đơn vị Thôn | ✅ | ❌ | ❌ | ❌ | ❌ |
| Cấp / Đổi mật khẩu `ADMIN` cho từng Thôn | ✅ | ❌ | ❌ | ❌ | ❌ |
| Xem tổng hợp tiến độ & Xuất Excel toàn Xã | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Bàn Điều hành Thôn (`/thon/[slug]`)** | | | | | |
| Xem Dashboard tiến độ & pháp lý | 👁 *(tại `/xa`)* | ✅ | ✅ | 👁 | 👁 |
| Chuyển giai đoạn hội nghị | ❌ | ✅ | ✅ | ❌ | ❌ |
| Dữ liệu bầu cử (Ứng viên, Tổ bầu cử, Chứng kiến) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Cử tri hộ: Xem danh sách & tỷ lệ | ❌ | ✅ | ✅ | 👁 | 👁 |
| Cử tri hộ: Điểm danh / Hủy điểm danh | ❌ | ✅ | ✅ | ✅ | ❌ |
| Cử tri hộ: Thêm/Sửa/Xóa/Import Excel/Mở che CCCD | ❌ | ✅ | ✅ | ❌ | ❌ |
| Kiểm phiếu & Đối soát kho phiếu giấy | ❌ | ✅ | ✅ | 🔹 | ❌ |
| Xem Kết quả & Màn hình trình chiếu (`/present`) | 👁 | ✅ | ✅ | 👁 | 👁 |
| Xuất Biên bản Mẫu 02 (`.docx`) & Excel kết quả | ❌ | ✅ | ✅ | 🔹 | ❌ |
| Xuất Biên bản Mẫu 03 Họp thôn (`.docx`) | ❌ | ✅ | ✅ | 🔹 *(`all`)* | ❌ |
| **Quản trị Hệ thống Thôn (`SystemPanel`)** | | | | | |
| Duyệt / Thêm / Sửa / Xóa tài khoản trong Thôn | ❌ | ✅ | ❌ | ❌ | ❌ |
| Khóa chốt dữ liệu (`systemLocked`) & Khung giờ | ❌ | ✅ | ✅ | ❌ | ❌ |
| Mở khóa chốt dữ liệu | ❌ | ✅ | ❌ | ❌ | ❌ |
| Sao lưu JSON (Export) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Khôi phục JSON / Làm mới (Reset) dữ liệu | ❌ | ✅ | ❌ | ❌ | ❌ |

## 2. Nguyên tắc Bảo vệ & Kiểm soát Bổ sung

- **Bảo vệ Admin gốc:** Tài khoản `ADMIN` gốc của thôn không thể bị xóa hoặc hạ quyền (`isProtectedAdminUser`).
- **Ngăn leo thang đặc quyền:** Tính năng chuyển tài khoản nhanh trong menu người dùng chỉ khả dụng khi đang đăng nhập với quyền `ADMIN`.
- **Trạng thái chờ duyệt:** Mọi tài khoản tự đăng ký đều mặc định `status = "pending"` và không thể đăng nhập cho tới khi được `ADMIN` thôn (hoặc `SUPER_ADMIN`) kích hoạt thành `"active"`.
- **Khóa chốt dữ liệu (`systemLocked`):** Khi bật khóa chốt, toàn bộ thao tác ghi ở Dashboard, Dữ liệu bầu cử, Cử tri hộ và Kiểm phiếu đều bị vô hiệu hóa để bảo toàn số liệu xuất biên bản.
