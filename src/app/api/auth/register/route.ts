import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { mode: "local", ok: true },
      { status: 200 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Thiếu SUPABASE_SERVICE_ROLE_KEY trên server." },
      { status: 500 }
    );
  }

  const body = (await req.json()) as {
    fullName?: string;
    email?: string;
    phone?: string;
    password?: string;
    role?: string;
    scope?: string;
    villageId?: string;
  };

  const email = body.email?.trim().toLowerCase();
  const fullName = body.fullName?.trim().toUpperCase();
  const password = body.password ?? "";
  if (!email || !fullName || password.length < 6) {
    return NextResponse.json(
      { error: "Thiếu thông tin hợp lệ (họ tên, email, mật khẩu >= 6 ký tự)." },
      { status: 400 }
    );
  }

  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authErr || !created.user) {
    return NextResponse.json(
      { error: authErr?.message || "Không thể tạo tài khoản Auth." },
      { status: 400 }
    );
  }

  const { error: profErr } = await admin.from("profiles").insert({
    id: created.user.id,
    village_id: body.villageId || null,
    full_name: fullName,
    email,
    phone: body.phone?.trim() || "",
    role: body.role || "EDITOR",
    scope: body.role === "EDITOR" ? body.scope || "truong_thon" : "all",
    status: "pending",
  });

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, userId: created.user.id }, { status: 201 });
}
