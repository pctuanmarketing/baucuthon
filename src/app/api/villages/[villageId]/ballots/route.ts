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
import { PositionType } from "@/types/election";

export async function POST(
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

  const body = (await req.json()) as {
    position?: PositionType;
    ballots?: Array<{
      isValid: boolean;
      voteChoice?: string;
      struckNumbers?: number[];
      invalidReason?: string;
      selectedCandidateIds?: string[];
    }>;
  };

  const position = body.position;
  if (position !== "truong_thon" && position !== "bttnd") {
    return NextResponse.json(
      { error: "Vị trí bầu cử không hợp lệ." },
      { status: 400 }
    );
  }

  if (
    user.role === "EDITOR" &&
    user.scope !== "all" &&
    user.scope !== position
  ) {
    return NextResponse.json(
      { error: "Bạn không có quyền kiểm phiếu cho mục này." },
      { status: 403 }
    );
  }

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
    if (!schedule.canTally) {
      return NextResponse.json(
        {
          error:
            schedule.tallyLockReason ||
            "Đang trong giờ bỏ phiếu, phân hệ kiểm phiếu đang bị khóa.",
        },
        { status: 403 }
      );
    }
  }

  const items = body.ballots ?? [];
  if (items.length === 0) {
    return NextResponse.json({ error: "Danh sách phiếu trống." }, { status: 400 });
  }

  const { data: lastBallot } = await admin
    .from("ballots")
    .select("ballot_index")
    .eq("village_id", village.id)
    .eq("position", position)
    .order("ballot_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  let nextIdx = (lastBallot?.ballot_index ?? 0) + 1;
  const rows = items.map((item) => ({
    village_id: village.id,
    position,
    ballot_index: nextIdx++,
    is_valid: Boolean(item.isValid),
    vote_choice: item.voteChoice ?? null,
    struck_numbers: item.struckNumbers ?? [],
    invalid_reason: item.invalidReason ?? null,
    selected_candidate_ids: item.selectedCandidateIds ?? [],
    created_by: user.id,
  }));

  const { data: inserted, error } = await admin
    .from("ballots")
    .insert(rows)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: "ADD_BALLOT_BATCH",
    targetId: position,
    detail: { count: rows.length },
  });

  return NextResponse.json({ ok: true, ballots: inserted ?? [] }, { status: 201 });
}
