import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./config";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "./server";
import { SystemUser, UserRole } from "@/types/election";

export interface AuthGuardSuccess {
  ok: true;
  mode: "supabase";
  user: SystemUser;
  admin: SupabaseClient;
}

export interface AuthGuardFailure {
  ok: false;
  response: NextResponse;
}

export async function getAuthenticatedServerUser(): Promise<{
  mode: "local" | "supabase";
  user: SystemUser | null;
  admin: SupabaseClient | null;
}> {
  if (!isSupabaseConfigured()) {
    return { mode: "local", user: null, admin: null };
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return { mode: "supabase", user: null, admin: null };
  }

  const {
    data: { user: authUser },
    error,
  } = await supabase.auth.getUser();
  if (error || !authUser) {
    return { mode: "supabase", user: null, admin };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("id, village_id, full_name, email, phone, role, scope, status")
    .eq("id", authUser.id)
    .maybeSingle();

  if (!profile || profile.status !== "active") {
    return { mode: "supabase", user: null, admin };
  }

  return {
    mode: "supabase",
    admin,
    user: {
      id: profile.id,
      villageId: profile.village_id ?? undefined,
      fullName: profile.full_name,
      email: profile.email,
      phone: profile.phone ?? "",
      role: profile.role,
      scope: profile.scope,
      status: profile.status,
    },
  };
}

export async function requireServerRole(
  allowedRoles: UserRole[],
  targetVillageId?: string
): Promise<AuthGuardSuccess | AuthGuardFailure> {
  const { mode, user, admin } = await getAuthenticatedServerUser();

  if (mode === "local") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Chế độ Local không dùng API bảo vệ Supabase." },
        { status: 400 }
      ),
    };
  }

  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Thiếu cấu hình SUPABASE_SERVICE_ROLE_KEY trên server." },
        { status: 500 }
      ),
    };
  }

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Chưa đăng nhập hoặc phiên làm việc đã hết hạn." },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Tài khoản không đủ quyền thực hiện thao tác này." },
        { status: 403 }
      ),
    };
  }

  if (
    targetVillageId &&
    user.role !== "SUPER_ADMIN" &&
    user.villageId !== targetVillageId
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Không có quyền truy cập dữ liệu của Thôn khác." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, mode: "supabase", user, admin };
}

export async function writeAuditLog(
  admin: SupabaseClient,
  entry: {
    villageId?: string | null;
    userId: string;
    userName: string;
    action: string;
    targetId?: string;
    detail?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await admin.from("audit_logs").insert({
      village_id: entry.villageId ?? null,
      user_id: entry.userId,
      user_name: entry.userName,
      action: entry.action,
      target_id: entry.targetId ?? null,
      detail: entry.detail ?? {},
    });
  } catch {
    // Audit logging should not crash primary operation
  }
}
