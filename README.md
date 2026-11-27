# Hệ thống Bầu cử & Kiểm phiếu Cấp Thôn Đa Đơn vị (Multi-Tenant)

Nền tảng số hóa tổ chức bầu cử và kiểm phiếu minh bạch dành cho **Cấp Xã** và **Tổ bầu cử các Thôn / Tổ dân phố**, hỗ trợ bầu cử **Trưởng thôn / Tổ trưởng TDP** và **Thành viên Ban Thanh tra nhân dân (BTTND)** theo quy định pháp luật Việt Nam (cập nhật 11/2026).

---

## Tính năng nổi bật

- **Kiến trúc Đa Thôn (Multi-Tenant) 3 tầng:**
  - **`/` (Trang chủ Cấp Xã):** Giới thiệu hệ thống và cổng Đăng nhập / Đăng ký / Quên mật khẩu.
  - **`/xa` (Cổng Điều hành Cấp Xã — `SUPER_ADMIN`):** Thêm/Sửa/Xóa đơn vị Thôn, cấp tài khoản `ADMIN` cao nhất cho từng thôn, tạo & sao chép link riêng từng thôn, giám sát tiến độ & xuất báo cáo Excel toàn Xã.
  - **`/thon/[slug]` (Cổng riêng từng Thôn):** Không gian làm việc cô lập hoàn toàn cho từng Thôn (không lộ link về `/xa`), gồm 8 phân hệ: *Dashboard, Dữ liệu bầu cử, Cử tri hộ, Kiểm phiếu, Kết quả & Biên bản, Hệ thống, Hồ sơ cá nhân, Trợ giúp*.
  - **`/present?village=[slug]` (Màn hình Trình chiếu):** Bảng kết quả trực tiếp đồng bộ thời gian thực phục vụ máy chiếu hội trường.
- **Chuẩn nghiệp vụ & pháp lý:**
  - Tự động phân biệt ngưỡng trúng cử **>50%**: Trưởng thôn tính trên **tổng số đại diện hộ toàn thôn (N)**; Ban TTND tính trên **số đại diện hộ tham dự cuộc họp (M)**.
  - Kiểm phiếu siêu tốc 2 chế độ: **1 ứng cử viên** (Đồng ý / Không đồng ý / Không hợp lệ) và **nhiều ứng cử viên** (nhập số thứ tự bị gạch + `Enter` 2 lần, hoặc nhập theo lô).
  - Xuất trực tiếp **Biên bản Mẫu số 02**, **Mẫu số 03 (`.docx`)** theo Nghị định 59/2023/NĐ-CP và báo cáo tổng hợp **Excel (`.xlsx`)**.
- **Hoạt động linh hoạt (Hybrid):**
  - Tự động chạy **Supabase PostgreSQL + Realtime + Auth** khi có biến môi trường trên Vercel/Local, và giữ **IndexedDB + BroadcastChannel** khi chạy offline cục bộ.

---

## Công nghệ sử dụng

- **Frontend:** Next.js 16.4 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend & Database:** Next.js Route Handlers (`/api/*`), Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PostgreSQL + RLS + Realtime
- **Xuất tài liệu:** `docx`, `file-saver`, `xlsx`
- **Lưu trữ cục bộ:** `idb` (IndexedDB) + `BroadcastChannel`
- **Kiểm thử:** Vitest (`vitest`)

---

## Cấu trúc thư mục chính

```text
├── docs/                           # Tài liệu kiến trúc, phân quyền & triển khai
│   ├── ARCHITECTURE.md
│   ├── PERMISSIONS.md
│   └── DEPLOYMENT.md
├── supabase/
│   └── schema.sql                  # Schema 7 bảng, RPC atomic, RLS, GRANT & Realtime
├── src/
│   ├── app/
│   │   ├── page.tsx                # Trang chủ Cấp Xã (/)
│   │   ├── xa/page.tsx             # Cổng điều hành Cấp Xã (/xa)
│   │   ├── thon/[slug]/page.tsx    # Cổng làm việc riêng từng Thôn (/thon/[slug])
│   │   ├── present/page.tsx        # Trình chiếu công khai (/present?village=...)
│   │   ├── dat-lai-mat-khau/       # Đặt lại mật khẩu từ email Supabase Auth
│   │   └── api/                    # Route Handlers (/api/health, /api/auth/*, /api/villages/*)
│   ├── components/                 # Các phân hệ UI (LandingGate, VillageWorkspace, TallyPanel...)
│   ├── lib/
│   │   ├── election-rules.ts       # Thuật toán kiểm phiếu, ngưỡng >50%, đối soát nhân sự
│   │   ├── permissions.ts          # Ma trận phân quyền 5 cấp (RBAC + Scope)
│   │   ├── storage.ts              # Hybrid Adapter (Supabase API + IndexedDB fallback)
│   │   └── supabase/               # Config, client, server & realtime helpers
│   └── types/election.ts           # Định nghĩa kiểu dữ liệu toàn hệ thống
├── AGENTS.md                       # Quy chuẩn kỹ thuật cho AI Coding Agents
└── .env.local.example              # Mẫu biến môi trường Supabase
```

---

## Cài đặt & Chạy trên máy cá nhân (Local)

```bash
# 1. Cài đặt dependencies
npm install

# 2. (Tùy chọn) Tạo file biến môi trường nếu kết nối Supabase
cp .env.local.example .env.local

# 3. Chạy môi trường phát triển
npm run dev

# 4. Chạy kiểm thử đơn vị (Unit tests)
npx vitest run

# 5. Build bản production
npm run build
npm run start
```

Mở http://localhost:3000 trên trình duyệt.

---

## Tài khoản mặc định (Khởi tạo lần đầu)

- **Quản trị Cấp Xã (`SUPER_ADMIN` tại `/` → vào `/xa`):**
  - Email: `xahoatien@hoatien.gov.vn`
  - Mật khẩu: `123456`
  - *(Trên Supabase mới, lần đăng nhập đầu tiên sẽ tự động khởi tạo `SUPER_ADMIN` một lần duy nhất).*
- **Quản trị Thôn (`ADMIN` tại `/thon/[slug]`):**
  - Được cấp trực tiếp bởi `SUPER_ADMIN` trong `/xa` (mục **Cấp / Đổi TK ADMIN Thôn**).
  - Ở chế độ Local (không nối Supabase), Thôn An Trạch có tài khoản mẫu `tobaucu.antrach@hoatien.gov.vn` / `123456`.

---

## Tài liệu chi tiết

- [Kiến trúc hệ thống & Luồng dữ liệu](docs/ARCHITECTURE.md)
- [Ma trận phân quyền 5 cấp & Bảo mật RLS](docs/PERMISSIONS.md)
- [Hướng dẫn triển khai Supabase + Vercel](docs/DEPLOYMENT.md)
