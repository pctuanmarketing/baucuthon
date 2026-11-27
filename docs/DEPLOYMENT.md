# Hướng dẫn Triển khai Supabase & Vercel

## 1. Thiết lập Cơ sở dữ liệu trên Supabase

1. Tạo project mới trên [Supabase Dashboard](https://supabase.com/dashboard) (chọn Region **Singapore - ap-southeast-1**).
2. Vào **SQL Editor → New query**, dán toàn bộ nội dung file `supabase/schema.sql` và bấm **Run**.
   - File này tự động tạo 7 bảng (`villages`, `profiles`, `election_configs`, `households`, `ballots`, `manual_tallies`, `audit_logs`), hàm RPC `insert_ballot_batch`, các chính sách **RLS**, quyền `GRANT` cho `anon`/`authenticated`/`service_role`, bật **Realtime**, và tạo sẵn `Thôn An Trạch`.
3. Vào **Project Settings → API Keys** và **Data API** để lấy 3 giá trị:
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL (dạng `https://<project-ref>.supabase.co`).
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: **Publishable key** (`sb_publishable_...`) hoặc `anon public`.
   - `SUPABASE_SERVICE_ROLE_KEY`: **Secret key** (`sb_secret_...`) hoặc `service_role` *(chỉ đặt trên server, không lộ ra client)*.

## 2. Deploy lên Vercel

1. Đẩy mã nguồn lên GitHub repository.
2. Vào [Vercel](https://vercel.com) → **Add New... → Project** → Import repository.
3. Trong mục **Environment Variables**, thêm đúng 3 biến ở Bước 1 cho cả `Production`, `Preview`, `Development`.
4. Bấm **Deploy**.

## 3. Kiểm tra & Cấu hình Auth URL sau Deploy

1. Mở `https://<ten-mien-vercel>/api/health`:
   - Kết quả chuẩn phải là `"ok": true`, `"mode": "supabase"`, `"villagesCheck": "ok ..."`, `"profilesCheck": "ok ..."`.
2. Vào **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `https://<ten-mien-vercel>`
   - **Redirect URLs:** thêm `https://<ten-mien-vercel>/**` và `http://localhost:3000/**` → **Save**.
3. Truy cập `https://<ten-mien-vercel>` và đăng nhập bằng tài khoản `SUPER_ADMIN` khởi tạo lần đầu:
   - Email: `xahoatien@hoatien.gov.vn`
   - Mật khẩu: `123456`
   - *(Sau khi vào `/xa`, nên đổi mật khẩu hoặc tạo tài khoản `SUPER_ADMIN` riêng cho cán bộ phụ trách).*

## 4. Xử lý Sự cố Thường gặp

| Lỗi gặp phải | Nguyên nhân & Cách xử lý |
| :--- | :--- |
| `permission denied for table villages` | Chưa chạy các lệnh `GRANT` trong `supabase/schema.sql`, hoặc dán nhầm Publishable key vào `SUPABASE_SERVICE_ROLE_KEY`. |
| `Invalid path specified in request URL` | `NEXT_PUBLIC_SUPABASE_URL` bị dư `/rest/v1` hoặc đường dẫn phụ (hệ thống đã tự chuẩn hóa trong `src/lib/supabase/config.ts`). |
| `npm install` lỗi `ERESOLVE @types/node` | Đảm bảo `package.json` đang dùng `"@types/node": "^22"` trở lên. |
