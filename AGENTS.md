<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Quy chuẩn Kỹ thuật Dự án (BauCuThon)

Tài liệu này quy định các nguyên tắc kiến trúc, phân quyền và kiểm thử bắt buộc khi chỉnh sửa hoặc mở rộng dự án **Hệ thống Bầu cử & Kiểm phiếu Cấp Thôn**.

## 1. Kiến trúc Đa Thôn & Cô lập Giao diện
- **3 tầng định tuyến rõ ràng:**
  - `/` (`src/app/page.tsx`): Trang chủ giới thiệu + cổng đăng nhập/đăng ký/quên mật khẩu Cấp Xã.
  - `/xa` (`src/app/xa/page.tsx`): Cổng điều hành Cấp Xã (bắt buộc đăng nhập `SUPER_ADMIN`).
  - `/thon/[slug]` (`src/app/thon/[slug]/page.tsx` + `src/components/VillageWorkspace.tsx`): Không gian làm việc độc lập của từng Thôn.
- **Quy tắc cô lập link:** Bên trong `/thon/[slug]` (cả `LandingGate` ở `mode="village"` lẫn `VillageWorkspace`), **TUYỆT ĐỐI KHÔNG** hiển thị link, nút bấm hay điều hướng trỏ về `/` hoặc `/xa`, và không hiển thị vai trò `SUPER_ADMIN`.
- **Next.js 16 Cache Components:** Khi dùng hook động phía client như `useParams()` hoặc `useSearchParams()` trong page route, bắt buộc bọc trong `<Suspense>`.

## 2. Quy chuẩn Phân quyền (RBAC + Scope)
- Toàn bộ logic phân quyền phải tập trung trong `src/lib/permissions.ts` (`ROLE_META`, `canAccessNav`, `canManageUsers`, `canTallyPosition`, `canExportPositionReport`, v.v.). Không viết rải rác các điều kiện `role === ...` tự phát.
- **5 cấp vai trò chuẩn:** `SUPER_ADMIN` (Cấp Xã), `ADMIN` (Quản trị Thôn), `MANAGER` (Quản lý điều hành), `EDITOR` (Kiểm phiếu theo `scope`: `truong_thon | bttnd | all`), `VIEWER` (Chỉ xem).
- Khi `config.systemLocked === true`, mọi thao tác ghi dữ liệu nghiệp vụ đều bị khóa; chỉ `ADMIN` mới có quyền mở khóa chốt tại `SystemPanel`.
- Tài khoản `ADMIN` gốc của thôn được bảo vệ bởi `isProtectedAdminUser()` (không cho xóa hoặc hạ quyền).

## 3. Quy chuẩn Nghiệp vụ Bầu cử (`src/lib/election-rules.ts`)
- Mọi tính toán ngưỡng trúng cử (>50%), xếp hạng và trạng thái bầu cử phải đi qua `computePositionResult()` và các hàm trong `src/lib/election-rules.ts`:
  - **Trưởng thôn (`truong_thon`):** Mẫu số tính tỷ lệ là **Tổng số đại diện hộ gia đình toàn thôn (N)**.
  - **Ban Thanh tra nhân dân (`bttnd`):** Mẫu số tính tỷ lệ là **Số đại diện hộ tham dự cuộc họp (M)**.
- Không thay đổi công thức nghiệp vụ nếu không có test tương ứng trong `src/lib/election-rules.test.ts`.

## 4. Quy chuẩn Tích hợp Supabase & API Routes
- Luôn chuẩn hóa `NEXT_PUBLIC_SUPABASE_URL` qua `normalizeSupabaseUrl()` trong `src/lib/supabase/config.ts`.
- Không dùng HTTP `HEAD` (`{ head: true }`) khi truy vấn kiểm tra trên Supabase PostgREST để tránh lỗi rỗng thông báo lỗi; dùng `.select("id").limit(1)`.
- Mọi route `/api/villages/[villageId]/*` phải dùng `resolveVillageByIdOrSlug()` trong `src/lib/supabase/server.ts` để chấp nhận cả `UUID` lẫn `slug` (VD: `an-trach`).
- Không fallback âm thầm về local khi `isSupabaseConfigured()` là `true` mà API quản trị (`/api/villages/[villageId]/admin`, `/api/auth/*`) trả lỗi; phải ném lỗi rõ ràng để UI hiển thị cho người dùng.

## 5. Kiểm thử & Xác minh trước khi Commit
- Sau khi sửa code, luôn chạy đủ cả 2 lệnh kiểm tra:
  ```bash
  npx vitest run
  npm run build
  ```
- Giữ `package.json` tương thích với `@types/node` (`^22`) để `npm install` trên Vercel chạy không lỗi peer dependency.
