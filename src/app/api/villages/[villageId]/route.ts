import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  resolveVillageByIdOrSlug,
} from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, mode: "local" });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Thiếu SUPABASE_SERVICE_ROLE_KEY trên server." },
      { status: 500 }
    );
  }

  const body = (await req.json()) as {
    name?: string;
    code?: string;
    slug?: string;
    commune?: string;
    province?: string;
    status?: "active" | "archived";
  };

  const patch: Record<string, unknown> = {};
  if (body.name !== undefined) patch.name = body.name.trim();
  if (body.code !== undefined) patch.code = body.code.trim().toUpperCase();
  if (body.slug !== undefined) patch.slug = body.slug.trim().toLowerCase();
  if (body.commune !== undefined) patch.commune = body.commune.trim();
  if (body.province !== undefined) patch.province = body.province.trim();
  if (body.status !== undefined) patch.status = body.status;

  const { data: target } = await resolveVillageByIdOrSlug(admin, villageId);
  if (!target) {
    return NextResponse.json({ error: "Không tìm thấy thôn." }, { status: 404 });
  }

  const { data, error } = await admin
    .from("villages")
    .update(patch)
    .eq("id", target.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ village: data });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, mode: "local" });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Thiếu SUPABASE_SERVICE_ROLE_KEY trên server." },
      { status: 500 }
    );
  }

  const { data: target } = await resolveVillageByIdOrSlug(admin, villageId);
  if (!target) {
    return NextResponse.json({ error: "Không tìm thấy thôn." }, { status: 404 });
  }

  const { error } = await admin.from("villages").delete().eq("id", target.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
