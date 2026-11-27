import { NextRequest, NextResponse } from "next/server";
import { resolveVillageByIdOrSlug } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requireServerRole, writeAuditLog } from "@/lib/supabase/auth-guard";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ mode: "local", admins: [] });
  }

  const guard = await requireServerRole(["SUPER_ADMIN"]);
  if (!guard.ok) return guard.response;
  const { admin } = guard;

  const { data: target } = await resolveVillageByIdOrSlug(admin, villageId);
  if (!target) {
    return NextResponse.json({ error: "Không tìm thấy thôn." }, { status: 404 });
  }

  const { data, error } = await admin
    .from("profiles")
    .select("id, village_id, full_name, email, phone, role, scope, status")
    .eq("village_id", target.id)
    .eq("role", "ADMIN");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    mode: "supabase",
    admins: (data ?? []).map((p) => ({
      id: p.id,
      villageId: p.village_id,
      fullName: p.full_name,
      email: p.email,
      phone: p.phone ?? "",
      role: p.role,
      scope: p.scope,
      status: p.status,
    })),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, mode: "local" });
  }

  const guard = await requireServerRole(["SUPER_ADMIN"]);
  if (!guard.ok) return guard.response;
  const { admin, user } = guard;

  const body = (await req.json()) as {
    fullName?: string;
    email?: string;
    phone?: string;
    password?: string;
  };

  const email = body.email?.trim().toLowerCase();
  const fullName = body.fullName?.trim().toUpperCase();
  const password = body.password ?? "";
  if (!email || !fullName || password.length < 6) {
    return NextResponse.json(
      { error: "Vui lòng nhập Họ tên, Email và Mật khẩu tối thiểu 6 ký tự." },
      { status: 400 }
    );
  }

  const { data: target } = await resolveVillageByIdOrSlug(admin, villageId);
  if (!target) {
    return NextResponse.json({ error: "Không tìm thấy thôn." }, { status: 404 });
  }

  // Check if profile or auth user already exists
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  let userId = existingProfile?.id as string | undefined;

  if (!userId) {
    const { data: listData } = await admin.auth.admin.listUsers();
    const existingAuth = listData?.users?.find(
      (u) => u.email?.toLowerCase() === email
    );
    userId = existingAuth?.id;
  }

  if (userId) {
    const { error: updAuthErr } = await admin.auth.admin.updateUserById(
      userId,
      { password, email_confirm: true }
    );
    if (updAuthErr) {
      return NextResponse.json({ error: updAuthErr.message }, { status: 400 });
    }
  } else {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (createErr || !created.user) {
      return NextResponse.json(
        { error: createErr?.message || "Không thể tạo tài khoản Auth." },
        { status: 400 }
      );
    }
    userId = created.user.id;
  }

  const { data: prof, error: profErr } = await admin
    .from("profiles")
    .upsert(
      {
        id: userId,
        village_id: target.id,
        full_name: fullName,
        email,
        phone: body.phone?.trim() || "",
        role: "ADMIN",
        scope: "all",
        status: "active",
      },
      { onConflict: "id" }
    )
    .select()
    .single();

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 400 });
  }

  await writeAuditLog(admin, {
    villageId: target.id,
    userId: user.id,
    userName: user.fullName,
    action: "PROVISION_VILLAGE_ADMIN",
    targetId: prof.id,
    detail: { email: prof.email, fullName: prof.full_name },
  });

  return NextResponse.json(
    {
      admin: {
        id: prof.id,
        villageId: prof.village_id,
        fullName: prof.full_name,
        email: prof.email,
        phone: prof.phone ?? "",
        role: prof.role,
        scope: prof.scope,
        status: prof.status,
      },
    },
    { status: 201 }
  );
}
