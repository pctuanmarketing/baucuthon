import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ mode: "local", ok: false });
  }

  const body = (await req.json()) as { email?: string; password?: string };
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Vui lòng nhập đầy đủ Email và Mật khẩu." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Thiếu cấu hình Supabase." }, { status: 500 });
  }

  const { data: signInData, error: signInErr } =
    await supabase.auth.signInWithPassword({ email, password });

  if (signInErr || !signInData.user) {
    return NextResponse.json(
      { error: "Email hoặc mật khẩu không đúng." },
      { status: 401 }
    );
  }

  const { data: profile, error: profErr } = await admin
    .from("profiles")
    .select("id, village_id, full_name, email, phone, role, scope, status")
    .eq("id", signInData.user.id)
    .maybeSingle();

  if (profErr || !profile) {
    return NextResponse.json(
      { error: "Không tìm thấy hồ sơ phân quyền của tài khoản này." },
      { status: 404 }
    );
  }

  if (profile.status === "pending") {
    return NextResponse.json(
      {
        error:
          "Tài khoản đang CHỜ QUẢN TRỊ VIÊN DUYỆT và cấp quyền. Chưa thể truy cập.",
      },
      { status: 403 }
    );
  }

  if (profile.status === "locked") {
    return NextResponse.json(
      { error: "Tài khoản đã bị khóa bởi Quản trị viên." },
      { status: 403 }
    );
  }

  let villageSlug: string | null = null;
  if (profile.village_id) {
    const { data: v } = await admin
      .from("villages")
      .select("slug")
      .eq("id", profile.village_id)
      .maybeSingle();
    villageSlug = v?.slug ?? null;
  }

  return NextResponse.json({
    mode: "supabase",
    user: {
      id: profile.id,
      villageId: profile.village_id ?? undefined,
      villageSlug,
      fullName: profile.full_name,
      email: profile.email,
      phone: profile.phone ?? "",
      role: profile.role,
      scope: profile.scope,
      status: profile.status,
    },
  });
}
