import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isUuid,
  resolveVillageByIdOrSlug,
} from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  getAuthenticatedServerUser,
  requireServerRole,
  writeAuditLog,
} from "@/lib/supabase/auth-guard";
import { createDefaultElectionState } from "@/lib/election-rules";
import { ElectionState } from "@/types/election";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ mode: "local", state: null });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ mode: "local", state: null });
  }

  const { data: village } = await resolveVillageByIdOrSlug(admin, villageId);
  if (!village) {
    return NextResponse.json({ error: "Không tìm thấy thôn." }, { status: 404 });
  }

  const { user } = await getAuthenticatedServerUser();
  const isAuthorizedForFullPii = Boolean(
    user && (user.role === "SUPER_ADMIN" || user.villageId === village.id)
  );

  const [
    { data: cfg },
    { data: hh },
    { data: bl },
    { data: mt },
    { data: profs },
  ] = await Promise.all([
    admin
      .from("election_configs")
      .select("*")
      .eq("village_id", village.id)
      .maybeSingle(),
    isAuthorizedForFullPii
      ? admin
          .from("households")
          .select("*")
          .eq("village_id", village.id)
          .order("stt", { ascending: true })
      : admin
          .from("households")
          .select("id, checked_in")
          .eq("village_id", village.id),
    admin
      .from("ballots")
      .select("*")
      .eq("village_id", village.id)
      .order("ballot_index", { ascending: true }),
    admin.from("manual_tallies").select("*").eq("village_id", village.id),
    isAuthorizedForFullPii
      ? admin.from("profiles").select("*").eq("village_id", village.id)
      : Promise.resolve({ data: [] }),
  ]);

  const defaults = createDefaultElectionState();
  const ttManual = mt?.find((m) => m.position === "truong_thon");
  const btManual = mt?.find((m) => m.position === "bttnd");
  const householdList = hh ?? [];
  const rosterTotal = householdList.length;
  const rosterAttending = householdList.filter((h) => h.checked_in).length;
  const syncFromRoster = cfg ? cfg.sync_from_roster : true;

  const state: ElectionState = {
    ...defaults,
    id: village.id,
    config: {
      ...defaults.config,
      province: village.province,
      commune: village.commune,
      village: village.name,
      totalHouseholds: rosterTotal,
      attendingHouseholds: rosterAttending,
      ...(cfg
        ? {
            term: cfg.term,
            electionDate: cfg.election_date,
            electionTime: cfg.election_time,
            electionEndTime: cfg.election_end_time,
            location: cfg.location || `Nhà văn hóa ${village.name}`,
            phase: cfg.phase,
            systemLocked: cfg.system_locked,
            disableVotingWindow: cfg.disable_voting_window,
            allowTallyAnytime: cfg.allow_tally_anytime,
            syncFromRoster: cfg.sync_from_roster,
            syncIssuedWithVoters: cfg.sync_issued_with_voters,
            totalHouseholds: syncFromRoster ? rosterTotal : cfg.total_households,
            attendingHouseholds: syncFromRoster
              ? rosterAttending
              : cfg.attending_households,
            committeeMembers: cfg.committee_json ?? [],
            witnessMembers: cfg.witness_json ?? [],
            positions: cfg.positions_json ?? defaults.config.positions,
          }
        : {}),
      systemUsers: isAuthorizedForFullPii
        ? (profs ?? []).map((p) => ({
            id: p.id,
            villageId: p.village_id,
            fullName: p.full_name,
            email: p.email,
            phone: p.phone ?? "",
            role: p.role,
            scope: p.scope,
            status: p.status === "pending" ? "pending" : "active",
          }))
        : [],
    },
    households: isAuthorizedForFullPii
      ? householdList.map((h) => ({
          id: h.id,
          stt: h.stt,
          code: h.code,
          headName: h.head_name,
          birthDate: h.birth_date ?? "",
          gender: h.gender ?? "Nam",
          cccd: h.cccd ?? "",
          ethnicity: h.ethnicity ?? "Kinh",
          group: h.group_name ?? "Tổ 1",
          residence: h.residence ?? "",
          eligibleTruongThon: h.eligible_truong_thon,
          eligibleBttnd: h.eligible_bttnd,
          checkedIn: h.checked_in,
          checkedInAt: h.checked_in_at
            ? new Date(h.checked_in_at).getTime()
            : undefined,
        }))
      : [],
    tallyMode: {
      truong_thon: ttManual?.tally_mode ?? "ballot",
      bttnd: btManual?.tally_mode ?? "ballot",
    },
    ballots: {
      truong_thon: (bl ?? [])
        .filter((b) => b.position === "truong_thon")
        .map((b) => ({
          id: b.id,
          index: b.ballot_index,
          position: "truong_thon",
          isValid: b.is_valid,
          voteChoice: b.vote_choice ?? undefined,
          struckNumbers: b.struck_numbers ?? [],
          invalidReason: b.invalid_reason ?? undefined,
          selectedCandidateIds: b.selected_candidate_ids ?? [],
          timestamp: new Date(b.created_at).getTime(),
        })),
      bttnd: (bl ?? [])
        .filter((b) => b.position === "bttnd")
        .map((b) => ({
          id: b.id,
          index: b.ballot_index,
          position: "bttnd",
          isValid: b.is_valid,
          voteChoice: b.vote_choice ?? undefined,
          struckNumbers: b.struck_numbers ?? [],
          invalidReason: b.invalid_reason ?? undefined,
          selectedCandidateIds: b.selected_candidate_ids ?? [],
          timestamp: new Date(b.created_at).getTime(),
        })),
    },
    manualTally: {
      truong_thon: ttManual
        ? {
            receivedBallots: ttManual.received_ballots,
            spoiledBallots: ttManual.spoiled_ballots,
            issuedBallots: ttManual.issued_ballots,
            collectedBallots: ttManual.collected_ballots,
            validBallots: ttManual.valid_ballots,
            invalidBallots: ttManual.invalid_ballots,
            candidateVotes: ttManual.candidate_votes ?? {},
          }
        : defaults.manualTally.truong_thon,
      bttnd: btManual
        ? {
            receivedBallots: btManual.received_ballots,
            spoiledBallots: btManual.spoiled_ballots,
            issuedBallots: btManual.issued_ballots,
            collectedBallots: btManual.collected_ballots,
            validBallots: btManual.valid_ballots,
            invalidBallots: btManual.invalid_ballots,
            candidateVotes: btManual.candidate_votes ?? {},
          }
        : defaults.manualTally.bttnd,
    },
    updatedAt: Date.now(),
  };

  return NextResponse.json({ mode: "supabase", state });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ villageId: string }> }
) {
  const { villageId } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, mode: "local" });
  }

  const adminPre = createSupabaseAdminClient();
  if (!adminPre) {
    return NextResponse.json({ ok: false }, { status: 500 });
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

  const state = (await req.json()) as ElectionState & {
    syncBallots?: boolean;
    allowEmptyHouseholds?: boolean;
  };
  const { config } = state;

  // Enforce systemLocked guard at server layer
  const { data: existingCfg } = await admin
    .from("election_configs")
    .select("system_locked")
    .eq("village_id", village.id)
    .maybeSingle();

  const isCurrentlyLocked = Boolean(existingCfg?.system_locked);
  const isUnlocking = isCurrentlyLocked && config.systemLocked === false;
  if (isCurrentlyLocked && (!isUnlocking || user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Hệ thống đã khóa chốt dữ liệu. Chỉ ADMIN mới được mở khóa." },
      { status: 403 }
    );
  }

  const isAdminOrManager = user.role === "ADMIN" || user.role === "MANAGER";

  if (isAdminOrManager) {
    await admin.from("election_configs").upsert({
      village_id: village.id,
      term: config.term,
      election_date: config.electionDate,
      election_time: config.electionTime,
      election_end_time: config.electionEndTime,
      location: config.location,
      phase: config.phase,
      system_locked: Boolean(config.systemLocked),
      disable_voting_window: config.disableVotingWindow !== false,
      allow_tally_anytime: Boolean(config.allowTallyAnytime),
      sync_from_roster: config.syncFromRoster,
      sync_issued_with_voters: config.syncIssuedWithVoters !== false,
      total_households: config.totalHouseholds,
      attending_households: config.attendingHouseholds,
      committee_json: config.committeeMembers ?? [],
      witness_json: config.witnessMembers ?? [],
      positions_json: config.positions,
    });
  }

  for (const pos of ["truong_thon", "bttnd"] as const) {
    const canEditPos =
      isAdminOrManager ||
      (user.role === "EDITOR" && (user.scope === "all" || user.scope === pos));
    if (!canEditPos) continue;

    const mt = state.manualTally[pos];
    await admin.from("manual_tallies").upsert(
      {
        village_id: village.id,
        position: pos,
        tally_mode: state.tallyMode[pos],
        received_ballots: mt.receivedBallots ?? 0,
        spoiled_ballots: mt.spoiledBallots ?? 0,
        issued_ballots: mt.issuedBallots,
        collected_ballots: mt.collectedBallots,
        valid_ballots: mt.validBallots,
        invalid_ballots: mt.invalidBallots,
        candidate_votes: mt.candidateVotes,
      },
      { onConflict: "village_id,position" }
    );
  }

  // Persist households list (ADMIN/MANAGER full sync; EDITOR only check-in updates)
  if (Array.isArray(state.households)) {
    if (
      isAdminOrManager &&
      (state.households.length > 0 || state.allowEmptyHouseholds === true)
    ) {
      await admin.from("households").delete().eq("village_id", village.id);
      if (state.households.length > 0) {
        const hhRows = state.households.map((h) => ({
          ...(isUuid(h.id) ? { id: h.id } : {}),
          village_id: village.id,
          stt: h.stt,
          code: h.code,
          head_name: h.headName,
          birth_date: h.birthDate || null,
          gender: h.gender === "Nữ" ? "Nữ" : "Nam",
          cccd: h.cccd || null,
          ethnicity: h.ethnicity || "Kinh",
          group_name: h.group || "Tổ 1",
          residence: h.residence || null,
          eligible_truong_thon: h.eligibleTruongThon !== false,
          eligible_bttnd: h.eligibleBttnd !== false,
          checked_in: Boolean(h.checkedIn),
          checked_in_at: h.checkedInAt
            ? new Date(h.checkedInAt).toISOString()
            : null,
        }));
        await admin.from("households").insert(hhRows);
      }
    } else if (user.role === "EDITOR") {
      for (const h of state.households) {
        if (!isUuid(h.id)) continue;
        await admin
          .from("households")
          .update({
            checked_in: Boolean(h.checkedIn),
            checked_in_at: h.checkedInAt
              ? new Date(h.checkedInAt).toISOString()
              : null,
            checked_in_by: user.id,
          })
          .eq("id", h.id)
          .eq("village_id", village.id);
      }
    }
  }

  // Persist ballots ONLY when explicitly requested (e.g. JSON import or full reset)
  // Regular tally operations use dedicated /api/villages/[villageId]/ballots endpoints.
  if (state.syncBallots === true && state.ballots) {
    for (const pos of ["truong_thon", "bttnd"] as const) {
      const canEditPos =
        isAdminOrManager ||
        (user.role === "EDITOR" &&
          (user.scope === "all" || user.scope === pos));
      if (!canEditPos) continue;

      await admin
        .from("ballots")
        .delete()
        .eq("village_id", village.id)
        .eq("position", pos);

      const ballotRows = (state.ballots[pos] ?? []).map((b, idx) => ({
        ...(isUuid(b.id) ? { id: b.id } : {}),
        village_id: village.id,
        position: pos,
        ballot_index: b.index || idx + 1,
        is_valid: Boolean(b.isValid),
        vote_choice:
          b.voteChoice === "dong_y" || b.voteChoice === "khong_dong_y"
            ? b.voteChoice
            : null,
        struck_numbers: b.struckNumbers ?? [],
        invalid_reason: b.invalidReason ?? null,
        selected_candidate_ids: b.selectedCandidateIds ?? [],
        created_by: user.id,
      }));
      if (ballotRows.length > 0) {
        await admin.from("ballots").insert(ballotRows);
      }
    }
  }

  // Only ADMIN can update user roles/status/scope
  if (user.role === "ADMIN" && Array.isArray(config.systemUsers)) {
    for (const u of config.systemUsers) {
      if (!isUuid(u.id)) continue;
      await admin
        .from("profiles")
        .update({
          full_name: u.fullName,
          phone: u.phone || "",
          role: u.role,
          scope: u.scope,
          status: u.status,
        })
        .eq("id", u.id)
        .eq("village_id", village.id);
    }
  }

  await writeAuditLog(admin, {
    villageId: village.id,
    userId: user.id,
    userName: user.fullName,
    action: "SYNC_ELECTION_STATE",
    targetId: village.id,
    detail: {
      role: user.role,
      phase: config.phase,
      systemLocked: Boolean(config.systemLocked),
    },
  });

  return NextResponse.json({ ok: true, mode: "supabase" });
}
