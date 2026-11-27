import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requireServerRole, writeAuditLog } from "@/lib/supabase/auth-guard";
import { createDefaultElectionState } from "@/lib/election-rules";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      mode: "local",
      villages: [
        {
          id: "an-trach",
          slug: "an-trach",
          code: "AN_TRACH",
          name: "Thôn An Trạch",
          commune: "Xã Hòa Tiến",
          province: "Thành phố Đà Nẵng",
          status: "active",
        },
      ],
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ mode: "local", villages: [] });
  }

  const { data, error } = await supabase
    .from("villages")
    .select("id, slug, code, name, commune, province, status, created_at")
    .eq("status", "active")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    mode: "supabase",
    villages: data ?? [],
  });
}

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase chưa được cấu hình." },
      { status: 400 }
    );
  }

  const guard = await requireServerRole(["SUPER_ADMIN"]);
  if (!guard.ok) return guard.response;
  const { admin, user } = guard;

  const body = (await req.json()) as {
    name?: string;
    code?: string;
    slug?: string;
    commune?: string;
    province?: string;
  };

  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json(
      { error: "Tên thôn không được để trống." },
      { status: 400 }
    );
  }

  const slug =
    body.slug?.trim() ||
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const code =
    body.code?.trim().toUpperCase() || slug.replace(/-/g, "_").toUpperCase();
  const commune = body.commune?.trim() || "Xã Hòa Tiến";
  const province = body.province?.trim() || "Thành phố Đà Nẵng";

  const { data: village, error } = await admin
    .from("villages")
    .insert({ slug, code, name, commune, province, status: "active" })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const defaults = createDefaultElectionState();
  await admin.from("election_configs").insert({
    village_id: village.id,
    term: defaults.config.term,
    election_date: defaults.config.electionDate,
    election_time: defaults.config.electionTime,
    election_end_time: defaults.config.electionEndTime,
    location: `Nhà văn hóa ${name}`,
    phase: defaults.config.phase,
    system_locked: false,
    disable_voting_window: true,
    allow_tally_anytime: true,
    sync_from_roster: true,
    sync_issued_with_voters: true,
    total_households: 0,
    attending_households: 0,
    committee_json: [],
    witness_json: [],
    positions_json: defaults.config.positions,
  });

  await admin.from("manual_tallies").insert([
    { village_id: village.id, position: "truong_thon", tally_mode: "ballot" },
    { village_id: village.id, position: "bttnd", tally_mode: "ballot" },
  ]);

  await writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: "CREATE_VILLAGE",
    targetId: village.id,
    detail: { name, slug, code },
  });

  return NextResponse.json({ village }, { status: 201 });
}
