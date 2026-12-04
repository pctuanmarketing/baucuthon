import { describe, expect, it } from "vitest";
import {
  checkMeetingQuorum,
  computePositionResult,
  createDefaultElectionState,
  deriveTallyFromBallots,
  evaluateElectionSchedule,
  parseApprovalExpression,
  parseStrikeExpression,
  resolveCheckInQuery,
  resolveCommitteeAndWitnesses,
  validatePersonnelConflict,
  validateTallyNumbers,
} from "./election-rules";
import { BallotRecord } from "@/types/election";

describe("checkMeetingQuorum", () => {
  it("requires strictly more than 50% of total households", () => {
    expect(checkMeetingQuorum(200, 100).isValid).toBe(false);
    expect(checkMeetingQuorum(200, 101).isValid).toBe(true);
    expect(checkMeetingQuorum(200, 101).requiredMin).toBe(101);
  });

  it("handles odd numbers correctly", () => {
    expect(checkMeetingQuorum(201, 100).isValid).toBe(false);
    expect(checkMeetingQuorum(201, 101).isValid).toBe(true);
  });
});

describe("computePositionResult - Trưởng thôn (>50% tổng hộ toàn thôn)", () => {
  it("marks candidate elected only if votes > 50% of totalHouseholds (not attendingHouseholds)", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 200;
    state.config.attendingHouseholds = 150;

    // 100 votes out of 150 attending = 66.7% attending, BUT only 50% of 200 total -> NOT elected!
    const resultTie = computePositionResult(
      "truong_thon",
      state.config,
      [],
      {
        issuedBallots: 150,
        collectedBallots: 150,
        validBallots: 150,
        invalidBallots: 0,
        candidateVotes: { "tt-1": 100, "tt-2": 50 },
      },
      "manual"
    );

    expect(resultTie.requiredMinVotes).toBe(101);
    expect(resultTie.electedCandidateIds).toEqual([]);
    expect(resultTie.status).toBe("khong_bau_duoc");

    // 101 votes -> elected!
    const resultWin = computePositionResult(
      "truong_thon",
      state.config,
      [],
      {
        issuedBallots: 150,
        collectedBallots: 150,
        validBallots: 150,
        invalidBallots: 0,
        candidateVotes: { "tt-1": 101, "tt-2": 49 },
      },
      "manual"
    );

    expect(resultWin.electedCandidateIds).toEqual(["tt-1"]);
    expect(resultWin.status).toBe("dat_ket_qua");
  });
});

describe("computePositionResult - Ban Thanh tra nhân dân (>50% hộ dự họp)", () => {
  it("uses attendingHouseholds as denominator and selects top N above 50%", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 300;
    state.config.attendingHouseholds = 160;
    state.config.positions.bttnd.quota = 1;

    // 81 votes out of 160 attending (>50% attending, even though <50% of 300 total) -> elected!
    const result = computePositionResult(
      "bttnd",
      state.config,
      [],
      {
        issuedBallots: 160,
        collectedBallots: 160,
        validBallots: 155,
        invalidBallots: 5,
        candidateVotes: { "ttnd-1": 81, "ttnd-2": 74 },
      },
      "manual"
    );

    expect(result.requiredMinVotes).toBe(81);
    expect(result.electedCandidateIds).toEqual(["ttnd-1"]);
    expect(result.status).toBe("dat_ket_qua");
  });

  it("detects tie at cutoff when two candidates tie for the last slot", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 200;
    state.config.attendingHouseholds = 160;
    state.config.positions.bttnd.quota = 1;

    const result = computePositionResult(
      "bttnd",
      state.config,
      [],
      {
        issuedBallots: 160,
        collectedBallots: 160,
        validBallots: 160,
        invalidBallots: 0,
        candidateVotes: { "ttnd-1": 90, "ttnd-2": 90 },
      },
      "manual"
    );

    expect(result.hasTieAtCutoff).toBe(true);
    expect(result.status).toBe("bang_phieu");
  });

  it("computes accurately from individual ballot records", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 10;
    state.config.attendingHouseholds = 8;

    const ballots: BallotRecord[] = [
      { id: "1", index: 1, position: "bttnd", isValid: true, selectedCandidateIds: ["ttnd-1"], timestamp: 1 },
      { id: "2", index: 2, position: "bttnd", isValid: true, selectedCandidateIds: ["ttnd-1"], timestamp: 2 },
      { id: "3", index: 3, position: "bttnd", isValid: true, selectedCandidateIds: ["ttnd-1"], timestamp: 3 },
      { id: "4", index: 4, position: "bttnd", isValid: true, selectedCandidateIds: ["ttnd-1"], timestamp: 4 },
      { id: "5", index: 5, position: "bttnd", isValid: true, selectedCandidateIds: ["ttnd-1"], timestamp: 5 },
      { id: "6", index: 6, position: "bttnd", isValid: false, invalidReason: "phieu_trang", selectedCandidateIds: [], timestamp: 6 },
    ];

    const result = computePositionResult(
      "bttnd",
      state.config,
      ballots,
      state.manualTally.bttnd,
      "ballot"
    );

    expect(result.collectedBallots).toBe(6);
    expect(result.validBallots).toBe(5);
    expect(result.invalidBallots).toBe(1);
    expect(result.electedCandidateIds).toEqual(["ttnd-1"]);
  });

  it("handles 1-candidate Đồng ý / Không đồng ý ballots accurately", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 10;
    state.config.attendingHouseholds = 10;
    state.config.positions.truong_thon.candidates = [
      state.config.positions.truong_thon.candidates[0],
    ];

    const ballots: BallotRecord[] = [
      { id: "1", index: 1, position: "truong_thon", isValid: true, voteChoice: "dong_y", selectedCandidateIds: ["tt-1"], timestamp: 1 },
      { id: "2", index: 2, position: "truong_thon", isValid: true, voteChoice: "dong_y", selectedCandidateIds: ["tt-1"], timestamp: 2 },
      { id: "3", index: 3, position: "truong_thon", isValid: true, voteChoice: "khong_dong_y", selectedCandidateIds: [], timestamp: 3 },
      { id: "4", index: 4, position: "truong_thon", isValid: false, invalidReason: "phieu_trang", selectedCandidateIds: [], timestamp: 4 },
    ];

    const result = computePositionResult(
      "truong_thon",
      state.config,
      ballots,
      state.manualTally.truong_thon,
      "ballot"
    );

    expect(result.collectedBallots).toBe(4);
    expect(result.validBallots).toBe(3);
    expect(result.invalidBallots).toBe(1);
    expect(result.candidateResults[0].votes).toBe(2);
    expect(result.electedCandidateIds).toEqual([]);
  });

  it("syncs issuedBallots with checked-in eligible households and flags overflow", () => {
    const state = createDefaultElectionState();
    // 12 checked-in out of 20 sample households; mark 1 checked-in ineligible for BTTND -> 11
    state.households[0].eligibleBttnd = false;

    const ballots: BallotRecord[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `b-${idx}`,
      index: idx + 1,
      position: "bttnd",
      isValid: true,
      selectedCandidateIds: ["ttnd-1"],
      timestamp: idx + 1,
    }));

    const result = computePositionResult(
      "bttnd",
      state.config,
      ballots,
      state.manualTally.bttnd,
      "ballot",
      state.households
    );

    expect(result.votedHouseholdsCount).toBe(11);
    expect(result.issuedBallots).toBe(11);
    expect(result.collectedBallots).toBe(12);
    expect(result.validationErrors.some((e) => e.includes("vượt quá số phiếu phát ra"))).toBe(true);
  });
});

describe("evaluateElectionSchedule", () => {
  it("allows practice outside the official election date even when window is enforced", () => {
    const state = createDefaultElectionState();
    state.config.electionDate = "2026-12-01";
    state.config.disableVotingWindow = false;
    state.config.allowTallyAnytime = false;

    const evalRes = evaluateElectionSchedule(
      state.config,
      new Date("2026-11-27T09:00:00")
    );
    expect(evalRes.isOfficialDay).toBe(false);
    expect(evalRes.stage).toBe("practice_off_day");
    expect(evalRes.canCheckIn).toBe(true);
    expect(evalRes.canTally).toBe(true);
  });

  it("locks tally during voting hours and unlocks after closing on official day", () => {
    const state = createDefaultElectionState();
    state.config.electionDate = "2026-11-27";
    state.config.electionTime = "08:00";
    state.config.electionEndTime = "11:30";
    state.config.disableVotingWindow = false;
    state.config.allowTallyAnytime = false;

    const during = evaluateElectionSchedule(
      state.config,
      new Date("2026-11-27T09:30:00")
    );
    expect(during.stage).toBe("during_voting");
    expect(during.canCheckIn).toBe(true);
    expect(during.canTally).toBe(false);

    const after = evaluateElectionSchedule(
      state.config,
      new Date("2026-11-27T11:35:00")
    );
    expect(after.stage).toBe("after_closing");
    expect(after.canCheckIn).toBe(false);
    expect(after.canTally).toBe(true);
  });

  it("mutually locks check-in during tally phase when allowTallyAnytime is false", () => {
    const state = createDefaultElectionState();
    state.config.electionDate = "2026-11-27";
    state.config.disableVotingWindow = true;
    state.config.allowTallyAnytime = false;
    state.config.phase = "dang_bo_phieu";

    const voting = evaluateElectionSchedule(
      state.config,
      new Date("2026-11-27T09:00:00")
    );
    expect(voting.canCheckIn).toBe(true);
    expect(voting.canTally).toBe(false);

    state.config.phase = "dang_kiem_phieu";
    const tallying = evaluateElectionSchedule(
      state.config,
      new Date("2026-11-27T12:00:00")
    );
    expect(tallying.canCheckIn).toBe(false);
    expect(tallying.canTally).toBe(true);
  });

  it("automatically unlocks tally when 100% of voters have checked in", () => {
    const state = createDefaultElectionState();
    state.config.electionDate = "2026-11-27";
    state.config.electionTime = "08:00";
    state.config.electionEndTime = "11:30";
    state.config.disableVotingWindow = false;
    state.config.allowTallyAnytime = false;
    state.config.syncFromRoster = false;
    state.config.totalHouseholds = 50;
    state.config.attendingHouseholds = 50;

    const evalRes = evaluateElectionSchedule(
      state.config,
      new Date("2026-11-27T09:15:00")
    );
    expect(evalRes.stage).toBe("during_voting");
    expect(evalRes.allVotersCompleted).toBe(true);
    expect(evalRes.canTally).toBe(true);
    expect(evalRes.tallyLockReason).toBeNull();
  });
});

describe("validateTallyNumbers & validatePersonnelConflict", () => {
  it("flags mismatched collected vs valid + invalid", () => {
    const state = createDefaultElectionState();
    const errors = validateTallyNumbers(
      "truong_thon",
      state.config,
      {
        issuedBallots: 180,
        collectedBallots: 175,
        validBallots: 170,
        invalidBallots: 2,
        candidateVotes: { "tt-1": 100 },
      },
      "manual"
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it("warns when a candidate is also in tallyMembers", () => {
    const state = createDefaultElectionState();
    state.config.tallyMembers.push("Nguyễn Văn An");
    const warnings = validatePersonnelConflict(state.config);
    expect(warnings.some((w) => w.includes("Nguyễn Văn An"))).toBe(true);
  });
});

describe("parseStrikeExpression", () => {
  const candidates = [
    { id: "c1", fullName: "Ứng viên 1", birthYear: "1980", gender: "Nam" as const, residence: "Tổ 1" },
    { id: "c2", fullName: "Ứng viên 2", birthYear: "1982", gender: "Nữ" as const, residence: "Tổ 2" },
    { id: "c3", fullName: "Ứng viên 3", birthYear: "1985", gender: "Nam" as const, residence: "Tổ 3" },
  ];

  it("parses valid strike expression and elects remaining within quota", () => {
    const res = parseStrikeExpression("13", candidates, 1);
    expect(res.mode).toBe("strike");
    expect(res.isValid).toBe(true);
    expect(res.struckNumbers).toEqual([1, 3]);
    expect(res.electedCandidates.map((c) => c.id)).toEqual(["c2"]);
  });

  it("flags bau_qua_so_luong when fewer than needed candidates are struck", () => {
    const res = parseStrikeExpression("1", candidates, 1);
    expect(res.mode).toBe("strike");
    expect(res.isValid).toBe(false);
    expect(res.reason).toBe("bau_qua_so_luong");
  });

  it("flags gach_het when all candidates are struck", () => {
    const res = parseStrikeExpression("123", candidates, 1);
    expect(res.mode).toBe("strike");
    expect(res.isValid).toBe(false);
    expect(res.reason).toBe("gach_het");
  });

  it("handles manual invalid markers e and 0", () => {
    expect(parseStrikeExpression("e", candidates, 1).mode).toBe("invalid_manual");
    expect(parseStrikeExpression("0", candidates, 1).isValid).toBe(false);
  });

  it("rejects non-numeric invalid characters and out-of-range candidate indices", () => {
    const alpha = parseStrikeExpression("abc", candidates, 1);
    expect(alpha.mode).toBe("syntax_error");
    expect(alpha.inputError).toBeTruthy();

    const outOfRange = parseStrikeExpression("14", candidates, 1);
    expect(outOfRange.mode).toBe("syntax_error");
    expect(outOfRange.inputError).toContain("4");
  });

  it("supports space/comma separated indices when >= 10 candidates", () => {
    const tenCandidates = Array.from({ length: 10 }, (_, idx) => ({
      id: `c${idx + 1}`,
      fullName: `Ứng viên ${idx + 1}`,
      birthYear: "1980",
      gender: "Nam" as const,
      residence: "Tổ 1",
    }));
    const res = parseStrikeExpression("1 10", tenCandidates, 8);
    expect(res.mode).toBe("strike");
    expect(res.isValid).toBe(true);
    expect(res.struckNumbers).toEqual([1, 10]);
    expect(res.electedCandidates).toHaveLength(8);
  });
});

describe("resolveCheckInQuery", () => {
  const households = [
    {
      id: "h1",
      stt: 1,
      code: "AT-001",
      headName: "Nguyễn Văn Hùng",
      birthDate: "1975",
      gender: "Nam" as const,
      cccd: "048075000001",
      ethnicity: "Kinh",
      group: "Tổ 1",
      residence: "Tổ 1",
      eligibleTruongThon: true,
      eligibleBttnd: true,
      checkedIn: false,
    },
    {
      id: "h2",
      stt: 2,
      code: "AT-002",
      headName: "Trần Thị Lan",
      birthDate: "1980",
      gender: "Nữ" as const,
      cccd: "048080000002",
      ethnicity: "Kinh",
      group: "Tổ 2",
      residence: "Tổ 2",
      eligibleTruongThon: true,
      eligibleBttnd: true,
      checkedIn: true,
      checkedInAt: 1700000000000,
    },
    {
      id: "h3",
      stt: 3,
      code: "AT-003",
      headName: "Phạm Văn Hùng",
      birthDate: "1985",
      gender: "Nam" as const,
      cccd: "048085000003",
      ethnicity: "Kinh",
      group: "Tổ 3",
      residence: "Tổ 3",
      eligibleTruongThon: true,
      eligibleBttnd: true,
      checkedIn: false,
    },
  ];

  it("matches unchecked household by STT, code, or CCCD", () => {
    expect(resolveCheckInQuery("1", households).status).toBe("matched");
    expect(resolveCheckInQuery("at-001", households).status).toBe("matched");
    expect(resolveCheckInQuery("048075000001", households).status).toBe("matched");
  });

  it("warns duplicate when household already checked in", () => {
    const res = resolveCheckInQuery("2", households);
    expect(res.status).toBe("duplicate");
    if (res.status === "duplicate") {
      expect(res.household.id).toBe("h2");
    }
  });

  it("reports out_of_range when numeric input is outside STT list", () => {
    const res = resolveCheckInQuery("999", households);
    expect(res.status).toBe("out_of_range");
    if (res.status === "out_of_range") {
      expect(res.minStt).toBe(1);
      expect(res.maxStt).toBe(3);
      expect(res.totalHouseholds).toBe(3);
    }
  });

  it("reports ambiguous when multiple households match name", () => {
    const res = resolveCheckInQuery("Hùng", households);
    expect(res.status).toBe("ambiguous");
    if (res.status === "ambiguous") {
      expect(res.totalMatches).toBe(2);
    }
  });

  it("reports not_found for unknown text", () => {
    expect(resolveCheckInQuery("XYZ-999", households).status).toBe("not_found");
  });
});

describe("parseApprovalExpression (Ban Thanh tra nhân dân - 15 ứng viên)", () => {
  const fifteenCandidates = Array.from({ length: 15 }, (_, idx) => ({
    id: `ttnd-${idx + 1}`,
    fullName: `Đại diện Thôn ${idx + 1}`,
    birthYear: "1980",
    gender: "Nam" as const,
    residence: `Thôn ${idx + 1}`,
  }));

  it("allows agreeing with all 15 candidates when input is empty", () => {
    const res = parseApprovalExpression("", fifteenCandidates);
    expect(res.mode).toBe("strike");
    expect(res.isValid).toBe(true);
    expect(res.struckNumbers).toEqual([]);
    expect(res.electedCandidates).toHaveLength(15);
  });

  it("marks specified candidates as Disagreed without striking/invalidating the ballot", () => {
    const res = parseApprovalExpression("3 7 15", fifteenCandidates);
    expect(res.isValid).toBe(true);
    expect(res.struckNumbers).toEqual([3, 7, 15]);
    expect(res.electedCandidates).toHaveLength(12);
    expect(res.electedCandidates.some((c) => c.id === "ttnd-3")).toBe(false);
    expect(res.electedCandidates.some((c) => c.id === "ttnd-15")).toBe(false);
  });

  it("still marks ballot valid if voter disagrees with all candidates", () => {
    const allDisagree = Array.from({ length: 15 }, (_, i) => i + 1).join(" ");
    const res = parseApprovalExpression(allDisagree, fifteenCandidates);
    expect(res.isValid).toBe(true);
    expect(res.electedCandidates).toHaveLength(0);
  });

  it("marks e or 0 as invalid manual ballot and rejects STT > 15", () => {
    expect(parseApprovalExpression("e", fifteenCandidates).isValid).toBe(false);
    expect(parseApprovalExpression("0", fifteenCandidates).isValid).toBe(false);
    const badIdx = parseApprovalExpression("16", fifteenCandidates);
    expect(badIdx.mode).toBe("syntax_error");
    expect(badIdx.inputError).toContain("15");
  });

  it("supports 3-state approval (Agree, Disagree, No-result x5) and counts disagreedVotes accurately", () => {
    const res = parseApprovalExpression("3 7 x5", fifteenCandidates);
    expect(res.isValid).toBe(true);
    expect(res.struckNumbers).toEqual([3, 7]);
    expect(res.abstainedNumbers).toEqual([5]);
    expect(res.electedCandidates).toHaveLength(12);

    const tally = deriveTallyFromBallots(
      [
        {
          id: "b1",
          index: 1,
          position: "bttnd",
          isValid: true,
          voteChoice: "approval",
          struckNumbers: [3, 7, -5],
          selectedCandidateIds: res.electedCandidates.map((c) => c.id),
          timestamp: Date.now(),
        },
      ],
      fifteenCandidates.map((c) => c.id)
    );
    expect(tally.candidateVotes["ttnd-1"]).toBe(1);
    expect(tally.candidateVotes["ttnd-3"]).toBe(0);
    expect(tally.candidateVotes["ttnd-5"]).toBe(0);
    expect(tally.candidateDisagreedVotes?.["ttnd-3"]).toBe(1);
    expect(tally.candidateDisagreedVotes?.["ttnd-7"]).toBe(1);
    expect(tally.candidateDisagreedVotes?.["ttnd-5"]).toBe(0);
  });
});

describe("resolveCommitteeAndWitnesses", () => {
  it("prefers structured committeeMembers and witnessMembers over legacy arrays", () => {
    const state = createDefaultElectionState();
    state.config.committeeMembers = [
      { id: "c1", fullName: "Nguyễn Văn A", role: "Tổ trưởng", phone: "0901" },
      { id: "c2", fullName: "Trần Thị B", role: "Thư ký" },
    ];
    state.config.witnessMembers = [
      { id: "w1", fullName: "Lê Văn C", role: "Đại diện hộ Tổ 1" },
      { id: "w2", fullName: "Phạm Thị D", role: "Đại diện hộ Tổ 2" },
    ];
    state.config.tallyMembers = ["Tên cũ"];
    state.config.witnesses = ["Chứng kiến cũ"];

    const resolved = resolveCommitteeAndWitnesses(state.config);
    expect(resolved.headOfCommittee).toBe("Nguyễn Văn A");
    expect(resolved.secretary).toBe("Trần Thị B");
    expect(resolved.tallyMembers).toHaveLength(2);
    expect(resolved.witnesses[0]).toEqual({
      fullName: "Lê Văn C",
      role: "Đại diện hộ Tổ 1",
    });
  });
});
