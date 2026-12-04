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

interface CheckInItem {
  householdId: string;
  checkedIn: boolean;
}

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
    return NextResponse.json(
      { error: "Thiếu cấu hình Supabase." },
      { status: 500 }
    );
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
      "system_locked, election_date, election_time, election_end_time, disable_voting_window, allow_tally_anytime, phase, sync_from_roster"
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
    items?: CheckInItem[];
  };

  const items: CheckInItem[] = Array.isArray(body.items)
    ? body.items.filter((x) => Boolean(x?.householdId))
    : body.householdId
    ? [{ householdId: body.householdId, checkedIn: Boolean(body.checkedIn) }]
    : [];

  if (items.length === 0) {
    return NextResponse.json(
      { error: "Thiếu dữ liệu điểm danh." },
      { status: 400 }
    );
  }

  // Deduplicate keeping latest state per householdId
  const deduped = new Map<string, boolean>();
  for (const it of items) {
    deduped.set(it.householdId, Boolean(it.checkedIn));
  }

  const checkedIds: string[] = [];
  const uncheckedIds: string[] = [];
  for (const [id, val] of deduped.entries()) {
    if (val) checkedIds.push(id);
    else uncheckedIds.push(id);
  }

  const nowIso = new Date().toISOString();
  const updates: Promise<unknown>[] = [];

  if (checkedIds.length > 0) {
    updates.push(
      Promise.resolve(
        admin
          .from("households")
          .update({
            checked_in: true,
            checked_in_at: nowIso,
            checked_in_by: user.id,
          })
          .in("id", checkedIds)
          .eq("village_id", village.id)
      )
    );
  }

  if (uncheckedIds.length > 0) {
    updates.push(
      Promise.resolve(
        admin
          .from("households")
          .update({
            checked_in: false,
            checked_in_at: null,
            checked_in_by: user.id,
          })
          .in("id", uncheckedIds)
          .eq("village_id", village.id)
      )
    );
  }

  await Promise.all(updates);

  // Sync counts in background when sync_from_roster is enabled
  if (cfg?.sync_from_roster !== false) {
    void (async () => {
      const [{ count: totalCount }, { count: checkedCount }] = await Promise.all([
        admin
          .from("households")
          .select("id", { count: "exact" })
          .eq("village_id", village.id),
        admin
          .from("households")
          .select("id", { count: "exact" })
          .eq("village_id", village.id)
          .eq("checked_in", true),
      ]);
      if (typeof totalCount === "number" && typeof checkedCount === "number") {
        await admin
          .from("election_configs")
          .update({
            total_households: totalCount,
            attending_households: checkedCount,
          })
          .eq("village_id", village.id)
          .eq("sync_from_roster", true);
      }
    })();
  }

  void writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: items.length > 1 ? "BATCH_CHECKIN_HOUSEHOLD" : checkedIds.length > 0 ? "CHECKIN_HOUSEHOLD" : "UNCHECKIN_HOUSEHOLD",
    targetId: items.length === 1 ? items[0].householdId : village.id,
    detail: { checkedCount: checkedIds.length, uncheckedCount: uncheckedIds.length },
  });

  return NextResponse.json({
    ok: true,
    updatedCount: deduped.size,
  });
}
