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

  // Block & purge legacy sample account permanently
  if (email === "xahoatien@hoatien.gov.vn") {
    const { data: listData } = await admin.auth.admin.listUsers();
    const legacyAuth = listData?.users?.find(
      (u) => u.email?.toLowerCase() === "xahoatien@hoatien.gov.vn"
    );
    if (legacyAuth) {
      await admin.from("profiles").delete().eq("id", legacyAuth.id);
      await admin.auth.admin.deleteUser(legacyAuth.id);
    }
    return NextResponse.json(
      { error: "Tài khoản mẫu cũ đã bị vô hiệu hóa." },
      { status: 403 }
    );
  }

  // Bootstrap or ensure owner SUPER_ADMIN account on Supabase
  if (email === "pctuanit@gmail.com" && password === "BauCuThon2026") {
    const { data: existingOwner, error: countErr } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .eq("role", "SUPER_ADMIN")
      .limit(1);

    if (countErr) {
      return NextResponse.json(
        {
          error: `Lỗi truy vấn Supabase profiles: ${
            countErr.message || countErr.details || countErr.code || "Chưa chạy schema.sql hoặc sai URL/Key"
          }`,
        },
        { status: 500 }
      );
    }

    if (!existingOwner || existingOwner.length === 0) {
      const { data: listData, error: listErr } =
        await admin.auth.admin.listUsers();
      if (listErr) {
        return NextResponse.json(
          { error: `Lỗi Supabase Admin Auth: ${listErr.message}` },
          { status: 500 }
        );
      }

      // Remove legacy demo SUPER_ADMIN if present
      const legacyAuth = listData?.users?.find(
        (u) => u.email?.toLowerCase() === "xahoatien@hoatien.gov.vn"
      );
      if (legacyAuth) {
        await admin.from("profiles").delete().eq("id", legacyAuth.id);
        await admin.auth.admin.deleteUser(legacyAuth.id);
      }

      const existingAuth = listData?.users?.find(
        (u) => u.email?.toLowerCase() === email
      );
      let saId = existingAuth?.id;
      if (saId) {
        const { error: updErr } = await admin.auth.admin.updateUserById(saId, {
          password,
          email_confirm: true,
        });
        if (updErr) {
          return NextResponse.json(
            { error: `Lỗi cập nhật user SUPER_ADMIN: ${updErr.message}` },
            { status: 500 }
          );
        }
      } else {
        const { data: created, error: createErr } =
          await admin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
          });
        if (createErr || !created?.user) {
          return NextResponse.json(
            {
              error: `Lỗi tạo user SUPER_ADMIN: ${
                createErr?.message || "Unknown"
              }`,
            },
            { status: 500 }
          );
        }
        saId = created.user.id;
      }

      const { error: upsertErr } = await admin.from("profiles").upsert(
        {
          id: saId,
          village_id: null,
          full_name: "PHẠM CÔNG TUÂN",
          email,
          phone: "0916199945",
          role: "SUPER_ADMIN",
          scope: "all",
          status: "active",
        },
        { onConflict: "id" }
      );
      if (upsertErr) {
        return NextResponse.json(
          { error: `Lỗi lưu profile SUPER_ADMIN: ${upsertErr.message}` },
          { status: 500 }
        );
      }
    }
  }

  const { data: signInData, error: signInErr } =
    await supabase.auth.signInWithPassword({ email, password });

  if (signInErr || !signInData.user) {
    return NextResponse.json(
      { error: `Đăng nhập thất bại: ${signInErr?.message || "Sai email hoặc mật khẩu."}` },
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
