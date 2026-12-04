import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isUuid,
  resolveVillageByIdOrSlug,
} from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requireServerRole, writeAuditLog } from "@/lib/supabase/auth-guard";
import {
  createDefaultElectionState,
  evaluateElectionSchedule,
} from "@/lib/election-rules";
import { PositionType, TallyMode } from "@/types/election";

async function authorizeTallyRequest(villageId: string, position: unknown) {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: true, mode: "local" }),
    };
  }

  if (position !== "truong_thon" && position !== "bttnd") {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Vị trí bầu cử không hợp lệ." },
        { status: 400 }
      ),
    };
  }

  const adminPre = createSupabaseAdminClient();
  if (!adminPre) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Thiếu cấu hình Supabase." },
        { status: 500 }
      ),
    };
  }

  const { data: village } = await resolveVillageByIdOrSlug(adminPre, villageId);
  if (!village) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Không tìm thấy thôn." },
        { status: 404 }
      ),
    };
  }

  const guard = await requireServerRole(
    ["ADMIN", "MANAGER", "EDITOR"],
    village.id
  );
  if (!guard.ok) {
    return { ok: false as const, response: guard.response };
  }

  const { admin, user } = guard;
  if (
    user.role === "EDITOR" &&
    user.scope !== "all" &&
    user.scope !== position
  ) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Bạn không có quyền kiểm phiếu cho mục này." },
        { status: 403 }
      ),
    };
  }

  const { data: cfg } = await admin
    .from("election_configs")
    .select(
      "system_locked, election_date, election_time, election_end_time, disable_voting_window, allow_tally_anytime, phase, sync_issued_with_voters, total_households, attending_households, sync_from_roster, positions_json"
    )
    .eq("village_id", village.id)
    .maybeSingle();

  if (cfg?.system_locked) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Hệ thống thôn đã khóa chốt dữ liệu." },
        { status: 403 }
      ),
    };
  }

  if (cfg) {
    const defaults = createDefaultElectionState().config;
    let totalHouseholds = cfg.total_households ?? 0;
    let attendingHouseholds = cfg.attending_households ?? 0;
    if (cfg.sync_from_roster) {
      const { data: rosterRows } = await admin
        .from("households")
        .select("checked_in")
        .eq("village_id", village.id);
      if (rosterRows && rosterRows.length > 0) {
        totalHouseholds = rosterRows.length;
        attendingHouseholds = rosterRows.filter((r) => r.checked_in).length;
      }
    }

    const schedule = evaluateElectionSchedule({
      ...defaults,
      electionDate: cfg.election_date ?? defaults.electionDate,
      electionTime: cfg.election_time ?? defaults.electionTime,
      electionEndTime: cfg.election_end_time ?? defaults.electionEndTime,
      disableVotingWindow: cfg.disable_voting_window ?? true,
      allowTallyAnytime: Boolean(cfg.allow_tally_anytime),
      phase: cfg.phase ?? defaults.phase,
      syncFromRoster: false,
      totalHouseholds,
      attendingHouseholds,
    });
    if (!schedule.canTally) {
      return {
        ok: false as const,
        response: NextResponse.json(
          {
            error:
              schedule.tallyLockReason ||
              "Đang trong giờ bỏ phiếu, phân hệ kiểm phiếu đang bị khóa.",
          },
          { status: 403 }
        ),
      };
    }
  }

  return {
    ok: true as const,
    admin,
    user,
    village,
    cfg,
    position: position as PositionType,
  };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  const body = (await req.json()) as {
    position?: PositionType;
    ballots?: Array<{
      id?: string;
      isValid: boolean;
      voteChoice?: string;
      struckNumbers?: number[];
      invalidReason?: string;
      selectedCandidateIds?: string[];
    }>;
  };

  const auth = await authorizeTallyRequest(villageId, body.position);
  if (!auth.ok) return auth.response;

  const { admin, user, village, cfg, position } = auth;
  const items = body.ballots ?? [];
  if (items.length === 0) {
    return NextResponse.json(
      { error: "Danh sách phiếu trống." },
      { status: 400 }
    );
  }

  const syncIssued = cfg ? cfg.sync_issued_with_voters !== false : true;
  const [{ data: existingBallots }, { data: manualRow }, { data: hhRows }] =
    await Promise.all([
      admin
        .from("ballots")
        .select("id, ballot_index")
        .eq("village_id", village.id)
        .eq("position", position)
        .order("ballot_index", { ascending: false })
        .limit(1),
      admin
        .from("manual_tallies")
        .select("issued_ballots")
        .eq("village_id", village.id)
        .eq("position", position)
        .maybeSingle(),
      syncIssued
        ? admin
            .from("households")
            .select("id, checked_in, eligible_truong_thon, eligible_bttnd")
            .eq("village_id", village.id)
            .eq("checked_in", true)
        : Promise.resolve({ data: [] }),
    ]);

  const { count: currentCount } = await admin
    .from("ballots")
    .select("id", { count: "exact", head: false })
    .eq("village_id", village.id)
    .eq("position", position);

  let issuedLimit = manualRow?.issued_ballots ?? 0;
  if (syncIssued) {
    const checkedRows = hhRows ?? [];
    if (checkedRows.length > 0 || !cfg || cfg.sync_from_roster) {
      issuedLimit = checkedRows.filter((h) =>
        position === "truong_thon"
          ? h.eligible_truong_thon !== false
          : h.eligible_bttnd !== false
      ).length;
    } else {
      issuedLimit = cfg.attending_households ?? 0;
    }
  }

  const existingTotal = currentCount ?? 0;
  if (existingTotal + items.length > issuedLimit) {
    return NextResponse.json(
      {
        error: `Vượt quá số phiếu phát ra (${existingTotal} + ${items.length} > ${issuedLimit}).`,
      },
      { status: 400 }
    );
  }

  let nextIdx = (existingBallots?.[0]?.ballot_index ?? 0) + 1;
  const rows = items.map((item) => ({
    ...(item.id && isUuid(item.id) ? { id: item.id } : {}),
    village_id: village.id,
    position,
    ballot_index: nextIdx++,
    is_valid: Boolean(item.isValid),
    vote_choice:
      item.voteChoice === "dong_y" || item.voteChoice === "khong_dong_y"
        ? item.voteChoice
        : null,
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

  void writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: "ADD_BALLOT_BATCH",
    targetId: position,
    detail: { count: rows.length },
  });

  return NextResponse.json(
    { ok: true, ballots: inserted ?? [] },
    { status: 201 }
  );
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    position?: PositionType;
    mode?: "one" | "last" | "reset";
    ballotId?: string;
  };

  const auth = await authorizeTallyRequest(villageId, body.position);
  if (!auth.ok) return auth.response;

  const { admin, user, village, position } = auth;
  const mode = body.mode ?? "one";

  if (mode === "reset") {
    const { error } = await admin
      .from("ballots")
      .delete()
      .eq("village_id", village.id)
      .eq("position", position);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin
      .from("manual_tallies")
      .update({
        collected_ballots: 0,
        valid_ballots: 0,
        invalid_ballots: 0,
        candidate_votes: {},
      })
      .eq("village_id", village.id)
      .eq("position", position);

    void writeAuditLog(admin, {
      villageId: village.id,
      userId: user.id,
      userName: user.fullName,
      action: "RESET_POSITION_BALLOTS",
      targetId: position,
      detail: {},
    });

    return NextResponse.json({ ok: true, mode: "reset" });
  }

  if (mode === "last") {
    const { data: lastRow } = await admin
      .from("ballots")
      .select("id")
      .eq("village_id", village.id)
      .eq("position", position)
      .order("ballot_index", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!lastRow) {
      return NextResponse.json({ ok: true, deletedId: null });
    }

    const { error } = await admin
      .from("ballots")
      .delete()
      .eq("id", lastRow.id)
      .eq("village_id", village.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    void writeAuditLog(admin, {
      villageId: village.id,
      userId: user.id,
      userName: user.fullName,
      action: "DELETE_LAST_BALLOT",
      targetId: position,
      detail: { ballotId: lastRow.id },
    });

    return NextResponse.json({ ok: true, deletedId: lastRow.id });
  }

  if (!body.ballotId || !isUuid(body.ballotId)) {
    return NextResponse.json(
      { error: "Thiếu mã phiếu hợp lệ để xóa." },
      { status: 400 }
    );
  }

  const { error } = await admin
    .from("ballots")
    .delete()
    .eq("id", body.ballotId)
    .eq("village_id", village.id)
    .eq("position", position);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  void writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: "DELETE_BALLOT",
    targetId: position,
    detail: { ballotId: body.ballotId },
  });

  return NextResponse.json({ ok: true, deletedId: body.ballotId });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  const body = (await req.json()) as {
    position?: PositionType;
    tallyMode?: TallyMode;
    receivedBallots?: number;
    spoiledBallots?: number;
    issuedBallots?: number;
    collectedBallots?: number;
    validBallots?: number;
    invalidBallots?: number;
    candidateVotes?: Record<string, number>;
    syncIssuedWithVoters?: boolean;
    quota?: number;
  };

  const auth = await authorizeTallyRequest(villageId, body.position);
  if (!auth.ok) return auth.response;

  const { admin, user, village, cfg, position } = auth;

  const { data: existingMt } = await admin
    .from("manual_tallies")
    .select("*")
    .eq("village_id", village.id)
    .eq("position", position)
    .maybeSingle();

  const mtPatch = {
    village_id: village.id,
    position,
    tally_mode: body.tallyMode ?? existingMt?.tally_mode ?? "ballot",
    received_ballots:
      body.receivedBallots ?? existingMt?.received_ballots ?? 0,
    spoiled_ballots: body.spoiledBallots ?? existingMt?.spoiled_ballots ?? 0,
    issued_ballots: body.issuedBallots ?? existingMt?.issued_ballots ?? 0,
    collected_ballots:
      body.collectedBallots ?? existingMt?.collected_ballots ?? 0,
    valid_ballots: body.validBallots ?? existingMt?.valid_ballots ?? 0,
    invalid_ballots: body.invalidBallots ?? existingMt?.invalid_ballots ?? 0,
    candidate_votes: body.candidateVotes ?? existingMt?.candidate_votes ?? {},
  };

  const { error: mtError } = await admin
    .from("manual_tallies")
    .upsert(mtPatch, { onConflict: "village_id,position" });

  if (mtError) {
    return NextResponse.json({ error: mtError.message }, { status: 400 });
  }

  const isAdminOrManager = user.role === "ADMIN" || user.role === "MANAGER";
  if (
    isAdminOrManager &&
    cfg &&
    (typeof body.syncIssuedWithVoters === "boolean" ||
      (position === "bttnd" && typeof body.quota === "number"))
  ) {
    const nextPositions = { ...(cfg.positions_json ?? {}) };
    if (position === "bttnd" && typeof body.quota === "number" && nextPositions.bttnd) {
      nextPositions.bttnd = {
        ...nextPositions.bttnd,
        quota: Math.max(1, Math.min(30, Math.floor(body.quota))),
      };
    }

    await admin
      .from("election_configs")
      .update({
        ...(typeof body.syncIssuedWithVoters === "boolean"
          ? { sync_issued_with_voters: body.syncIssuedWithVoters }
          : {}),
        ...(position === "bttnd" && typeof body.quota === "number"
          ? { positions_json: nextPositions }
          : {}),
      })
      .eq("village_id", village.id);
  }

  return NextResponse.json({ ok: true });
}
