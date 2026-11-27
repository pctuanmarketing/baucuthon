# Kiến trúc Hệ thống (Architecture)

## 1. Tổng quan Luồng Truy cập Đa Thôn

```text
https://<domain>/                    ──► Trang chủ giới thiệu + Auth (Đăng nhập / Đăng ký / Quên MK)
  ├── SUPER_ADMIN                    ──► /xa (Quản lý CRUD Thôn, cấp ADMIN Thôn, tổng hợp toàn Xã)
  └── Cán bộ Thôn                    ──► /thon/[slug] (Không gian làm việc độc lập của Thôn)

https://<domain>/thon/[slug]         ──► Cổng đăng nhập riêng của Thôn + Bàn điều hành 8 phân hệ
https://<domain>/present?village=... ──► Màn hình trình chiếu công khai đồng bộ thời gian thực
https://<domain>/dat-lai-mat-khau    ──► Trang đổi mật khẩu từ email khôi phục Supabase Auth
```

## 2. Mô hình Dữ liệu & Lưu trữ Hybrid (`src/lib/storage.ts`)

Hệ thống tự động nhận diện môi trường qua `isSupabaseConfigured()` (`src/lib/supabase/config.ts`):

1. **Chế độ Cloud (Supabase + Vercel):**
   - Dữ liệu lưu trong 7 bảng PostgreSQL (`villages`, `profiles`, `election_configs`, `households`, `ballots`, `manual_tallies`, `audit_logs`) cô lập theo `village_id`.
   - Giao diện lắng nghe thay đổi qua **Supabase Realtime (`postgres_changes`)** tại `src/lib/supabase/realtime.ts` để đồng bộ giữa máy điểm danh, máy kiểm phiếu và `/present`.
   - Hàm PostgreSQL RPC `insert_ballot_batch` khóa hàng theo `village_id` giúp nhiều kiểm phiếu viên nhập song song không bị trùng `ballot_index`.
2. **Chế độ Local / Offline Fallback:**
   - Lưu trữ đa thôn trong IndexedDB (`bau-cu-thon-db`) theo từng khóa `election:<villageId>` (giữ tương thích khóa cũ `current-election` cho Thôn An Trạch).
   - Đồng bộ giữa các tab trên cùng máy qua `BroadcastChannel` (`bau_cu_thon_sync`).

## 3. Danh sách API Routes (`src/app/api/`)

| Endpoint | Method | Mục đích |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Kiểm tra chế độ (`local \| supabase`), biến môi trường và khả năng truy vấn `villages` / `profiles`. |
| `/api/auth/login` | `POST` | Đăng nhập Supabase Auth, kiểm tra `profiles.status`, tự bootstrap `SUPER_ADMIN` đầu tiên nếu DB chưa có. |
| `/api/auth/register` | `POST` | Tạo user Auth + `profiles` mới ở trạng thái `pending` chờ duyệt. |
| `/api/auth/forgot-password` | `POST` | Gửi email đặt lại mật khẩu qua Supabase Auth (`resetPasswordForEmail`). |
| `/api/villages` | `GET`, `POST` | Lấy danh sách thôn `active`; tạo thôn mới + cấu hình mặc định. |
| `/api/villages/[villageId]` | `PATCH`, `DELETE` | Cập nhật thông tin hoặc xóa thôn (hỗ trợ cả `UUID` và `slug`). |
| `/api/villages/[villageId]/admin` | `GET`, `POST` | Xem danh sách & cấp mới/đặt lại mật khẩu tài khoản `ADMIN` cao nhất của thôn. |
| `/api/villages/[villageId]/state` | `GET`, `PUT` | Đọc và đồng bộ `ElectionState` của thôn với Supabase PostgreSQL. |
