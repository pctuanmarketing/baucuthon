import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  resolveVillageByIdOrSlug,
} from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requireServerRole, writeAuditLog } from "@/lib/supabase/auth-guard";
import {
  createDefaultElectionState,
  evaluateElectionSchedule,
} from "@/lib/election-rules";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, mode: "local" });
  }

  const adminPre = createSupabaseAdminClient();
  if (!adminPre) {
    return NextResponse.json({ error: "Thiếu cấu hình Supabase." }, { status: 500 });
  }

  const { data: village } = await resolveVillageByIdOrSlug(adminPre, villageId);
  if (!village) {
    return NextResponse.json({ error: "Không tìm thấy thôn." }, { status: 404 });
  }

  const guard = await requireServerRole(
    ["ADMIN", "MANAGER", "EDITOR"],
    village.id
  );
  if (!guard.ok) return guard.response;
  const { admin, user } = guard;

  const { data: cfg } = await admin
    .from("election_configs")
    .select(
      "system_locked, election_date, election_time, election_end_time, disable_voting_window, allow_tally_anytime, phase"
    )
    .eq("village_id", village.id)
    .maybeSingle();

  if (cfg?.system_locked) {
    return NextResponse.json(
      { error: "Hệ thống thôn đã khóa chốt dữ liệu." },
      { status: 403 }
    );
  }

  if (cfg) {
    const defaults = createDefaultElectionState().config;
    const schedule = evaluateElectionSchedule({
      ...defaults,
      electionDate: cfg.election_date ?? defaults.electionDate,
      electionTime: cfg.election_time ?? defaults.electionTime,
      electionEndTime: cfg.election_end_time ?? defaults.electionEndTime,
      disableVotingWindow: cfg.disable_voting_window ?? true,
      allowTallyAnytime: Boolean(cfg.allow_tally_anytime),
      phase: cfg.phase ?? defaults.phase,
    });
    if (!schedule.canCheckIn) {
      return NextResponse.json(
        {
          error:
            schedule.checkInLockReason ||
            "Hiện đang ngoài khung giờ điểm danh bỏ phiếu.",
        },
        { status: 403 }
      );
    }
  }

  const body = (await req.json()) as {
    householdId?: string;
    checkedIn?: boolean;
  };
  if (!body.householdId) {
    return NextResponse.json({ error: "Thiếu householdId." }, { status: 400 });
  }

  const checkedIn = Boolean(body.checkedIn);
  const { data, error } = await admin
    .from("households")
    .update({
      checked_in: checkedIn,
      checked_in_at: checkedIn ? new Date().toISOString() : null,
      checked_in_by: user.id,
    })
    .eq("id", body.householdId)
    .eq("village_id", village.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Sync total_households & attending_households when sync_from_roster is enabled
  const { data: allHh } = await admin
    .from("households")
    .select("checked_in")
    .eq("village_id", village.id);
  if (allHh) {
    await admin
      .from("election_configs")
      .update({
        total_households: allHh.length,
        attending_households: allHh.filter((h) => h.checked_in).length,
      })
      .eq("village_id", village.id)
      .eq("sync_from_roster", true);
  }

  await writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: checkedIn ? "CHECKIN_HOUSEHOLD" : "UNCHECKIN_HOUSEHOLD",
    targetId: body.householdId,
    detail: { code: data.code, headName: data.head_name },
  });

  return NextResponse.json({ ok: true, household: data });
}
