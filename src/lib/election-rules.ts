import {
  BallotRecord,
  Candidate,
  CandidateResult,
  ElectionConfig,
  ElectionOutcomeStatus,
  ElectionState,
  HouseholdVoter,
  InvalidReason,
  ManualTally,
  PositionResult,
  PositionType,
  TallyMode,
} from "@/types/election";

export function generateSampleHouseholds(count = 20): HouseholdVoter[] {
  const ho = ["Đặng", "Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Bùi", "Võ"];
  const demNam = ["Huy", "Văn", "Minh", "Tuấn", "Quốc", "Hữu"];
  const demNu = ["Thị", "Ngọc", "Thu", "Thanh", "Phương"];
  const tenNam = ["Tưởng", "Lưu", "Huyền", "An", "Cường", "Hùng", "Nam", "Phúc"];
  const tenNu = ["Bình", "Dung", "Lan", "Mai", "Hoa", "Tâm", "Hương", "Thảo"];

  return Array.from({ length: count }, (_, idx) => {
    const stt = idx + 1;
    const isFemale = idx % 3 === 2;
    const h = ho[idx % ho.length];
    const d = isFemale
      ? demNu[(idx * 3) % demNu.length]
      : demNam[(idx * 3) % demNam.length];
    const t = isFemale
      ? tenNu[(idx * 5) % tenNu.length]
      : tenNam[(idx * 7) % tenNam.length];
    const day = String(((idx * 3) % 28) + 1).padStart(2, "0");
    const month = String(((idx * 5) % 12) + 1).padStart(2, "0");
    const year = 1962 + ((idx * 7) % 38);
    const group = `Tổ ${(idx % 4) + 1}`;
    const tail = String(100 + ((idx * 37) % 899)).padStart(3, "0");

    const generatedId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `hh-${stt}`;

    return {
      id: generatedId,
      stt,
      code: String(stt),
      headName: `${h} ${d} ${t}`.toUpperCase(),
      birthDate: `${day}/${month}/${year}`,
      gender: isFemale ? "Nữ" : "Nam",
      cccd: `0480${String(year).slice(2)}001${tail}`,
      ethnicity: "Kinh",
      group,
      residence: `${group}, Thôn An Trạch, Xã Hòa Tiến, Thành phố Đà Nẵng`,
      eligibleTruongThon: true,
      eligibleBttnd: true,
      checkedIn: stt <= 12,
      checkedInAt: stt <= 12 ? Date.now() - (20 - stt) * 60000 : undefined,
    };
  });
}

export function createDefaultElectionState(): ElectionState {
  const today = new Date().toISOString().slice(0, 10);
  const sampleHouseholds = generateSampleHouseholds(20);
  return {
    id: "current-election",
    config: {
      province: "Thành phố Đà Nẵng",
      commune: "Xã Hòa Tiến",
      village: "Thôn An Trạch",
      term: "2026 - 2031",
      electionDate: today,
      electionTime: "07:30",
      electionEndTime: "11:30",
      location: "Nhà văn hóa thôn An Trạch",
      phase: "dang_bo_phieu",
      allowTallyAnytime: false,
      systemLocked: false,
      disableVotingWindow: true,
      syncFromRoster: true,
      syncIssuedWithVoters: true,
      totalHouseholds: sampleHouseholds.length,
      attendingHouseholds: sampleHouseholds.filter((h) => h.checkedIn).length,
      headOfCommittee: "NGUYỄN VĂN A",
      secretary: "TRẦN THỊ B",
      tallyMembers: ["LÊ VĂN C", "PHẠM THỊ D", "HOÀNG VĂN E"],
      witnesses: ["ĐẶNG VĂN F", "BÙI THỊ G"],
      committeeMembers: [
        {
          id: "cm-1",
          fullName: "NGUYỄN VĂN A",
          role: "Tổ trưởng",
          cccd: "048085001234",
          phone: "0905628031",
        },
        {
          id: "cm-2",
          fullName: "TRẦN THỊ B",
          role: "Thư ký",
          cccd: "048186005678",
          phone: "0905628660",
        },
        {
          id: "cm-3",
          fullName: "LÊ VĂN C",
          role: "Trưởng ban kiểm phiếu",
          cccd: "048082009999",
          phone: "0905111222",
        },
        {
          id: "cm-4",
          fullName: "PHẠM THỊ D",
          role: "Ủy viên",
          cccd: "048184008888",
          phone: "0905333444",
        },
        {
          id: "cm-5",
          fullName: "HOÀNG VĂN E",
          role: "Ủy viên",
          cccd: "048080007777",
          phone: "0905555666",
        },
      ],
      witnessMembers: [
        {
          id: "wm-1",
          fullName: "ĐẶNG VĂN F",
          role: "Đại diện hộ chứng kiến",
          cccd: "048078001111",
          phone: "0916199945",
        },
        {
          id: "wm-2",
          fullName: "BÙI THỊ G",
          role: "Đại diện hộ chứng kiến",
          cccd: "048181002222",
          phone: "0905777888",
        },
      ],
      systemUsers: [
        {
          id: "u-1",
          fullName: "NGUYỄN VĂN A",
          email: "tobaucu.antrach@hoatien.gov.vn",
          phone: "0905628031",
          role: "ADMIN",
          scope: "all",
          status: "active",
        },
        {
          id: "u-2",
          fullName: "TRẦN THỊ B",
          email: "thuky.antrach@hoatien.gov.vn",
          phone: "0905628660",
          role: "EDITOR",
          scope: "truong_thon",
          status: "active",
        },
      ],
      activeUserId: "",
      positions: {
        truong_thon: {
          enabled: true,
          votingMethod: "bo_phieu_kin",
          quota: 1,
          candidates: [
            {
              id: "tt-1",
              fullName: "Nguyễn Văn An",
              birthYear: "1978",
              gender: "Nam",
              residence: "Tổ 1, Thôn An Trạch",
              notes: "Đảng viên, nguyên Phó thôn",
            },
            {
              id: "tt-2",
              fullName: "Trần Thị Bình",
              birthYear: "1983",
              gender: "Nữ",
              residence: "Tổ 3, Thôn An Trạch",
              notes: "Chi hội trưởng Phụ nữ",
            },
          ],
        },
        bttnd: {
          enabled: true,
          votingMethod: "bo_phieu_kin",
          quota: 1,
          candidates: [
            {
              id: "ttnd-1",
              fullName: "Lê Minh Cường",
              birthYear: "1972",
              gender: "Nam",
              residence: "Tổ 2, Thôn An Trạch",
              notes: "Cán bộ hưu trí, uy tín cao",
            },
            {
              id: "ttnd-2",
              fullName: "Phạm Thị Dung",
              birthYear: "1980",
              gender: "Nữ",
              residence: "Tổ 4, Thôn An Trạch",
              notes: "Đại diện hộ gia đình",
            },
          ],
        },
      },
    },
    households: sampleHouseholds,
    tallyMode: {
      truong_thon: "ballot",
      bttnd: "ballot",
    },
    ballots: {
      truong_thon: [],
      bttnd: [],
    },
    manualTally: {
      truong_thon: {
        receivedBallots: sampleHouseholds.length,
        spoiledBallots: 0,
        remainingBallots: sampleHouseholds.filter((h) => !h.checkedIn).length,
        issuedBallots: sampleHouseholds.filter((h) => h.checkedIn).length,
        collectedBallots: 0,
        validBallots: 0,
        invalidBallots: 0,
        candidateVotes: {},
      },
      bttnd: {
        receivedBallots: sampleHouseholds.length,
        spoiledBallots: 0,
        remainingBallots: sampleHouseholds.filter((h) => !h.checkedIn).length,
        issuedBallots: sampleHouseholds.filter((h) => h.checkedIn).length,
        collectedBallots: 0,
        validBallots: 0,
        invalidBallots: 0,
        candidateVotes: {},
      },
    },
    updatedAt: Date.now(),
  };
}

export interface ScheduleEvaluation {
  isOfficialDay: boolean;
  windowEnforced: boolean;
  allVotersCompleted: boolean;
  stage:
    | "practice_off_day"
    | "window_disabled"
    | "before_opening"
    | "during_voting"
    | "after_closing";
  canCheckIn: boolean;
  canTally: boolean;
  tallyLockReason: string | null;
  checkInLockReason: string | null;
}

function toLocalDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toLocalTimeMinutes(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

function parseHHMM(hhmm: string, fallbackMinutes: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!match) return fallbackMinutes;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallbackMinutes;
  return h * 60 + m;
}

export function evaluateElectionSchedule(
  config: ElectionConfig,
  now: Date = new Date(),
  households: HouseholdVoter[] = []
): ScheduleEvaluation {
  const effectiveTotal =
    households.length > 0 && config.syncFromRoster
      ? households.length
      : config.totalHouseholds;
  const effectiveAttending =
    households.length > 0 && config.syncFromRoster
      ? households.filter((h) => h.checkedIn).length
      : config.attendingHouseholds;
  const allVotersCompleted =
    effectiveTotal > 0 && effectiveAttending >= effectiveTotal;

  const todayStr = toLocalDateString(now);
  const isOfficialDay = Boolean(config.electionDate) && todayStr === config.electionDate;
  const windowEnforced = config.disableVotingWindow === false;

  if (!isOfficialDay) {
    return {
      isOfficialDay: false,
      windowEnforced,
      allVotersCompleted,
      stage: "practice_off_day",
      canCheckIn: true,
      canTally: true,
      tallyLockReason: null,
      checkInLockReason: null,
    };
  }

  if (!windowEnforced) {
    const isTallyPhase =
      config.phase === "dang_kiem_phieu" || config.phase === "hoan_thanh";
    const canCheckIn = Boolean(config.allowTallyAnytime) || !isTallyPhase;
    const canTally =
      Boolean(config.allowTallyAnytime) || isTallyPhase || allVotersCompleted;

    return {
      isOfficialDay: true,
      windowEnforced: false,
      allVotersCompleted,
      stage: "window_disabled",
      canCheckIn,
      canTally,
      tallyLockReason: canTally
        ? null
        : `Đang trong giai đoạn bỏ phiếu. Chuyển sang "Đang kiểm phiếu", bật "Mở khóa kiểm phiếu mọi lúc", hoặc khi 100% cử tri đã bỏ phiếu hệ thống sẽ tự mở.`,
      checkInLockReason: canCheckIn
        ? null
        : `Đang trong giai đoạn kiểm phiếu / hoàn thành nên tạm khóa điểm danh hộ.`,
    };
  }

  const nowMin = toLocalTimeMinutes(now);
  const startMin = parseHHMM(config.electionTime, 7 * 60 + 30);
  const endMin = parseHHMM(config.electionEndTime, 11 * 60 + 30);

  if (nowMin < startMin) {
    const canTally = Boolean(config.allowTallyAnytime) || allVotersCompleted;
    return {
      isOfficialDay: true,
      windowEnforced: true,
      allVotersCompleted,
      stage: "before_opening",
      canCheckIn: false,
      canTally,
      tallyLockReason: canTally
        ? null
        : `Chưa đến giờ kiểm phiếu. Hôm nay là ngày bầu cử chính thức (${config.electionDate}), giờ khai mạc bỏ phiếu từ ${config.electionTime} đến ${config.electionEndTime}.`,
      checkInLockReason: `Chưa đến giờ khai mạc bỏ phiếu (${config.electionTime}).`,
    };
  }

  if (nowMin < endMin) {
    const canTally = Boolean(config.allowTallyAnytime) || allVotersCompleted;
    return {
      isOfficialDay: true,
      windowEnforced: true,
      allVotersCompleted,
      stage: "during_voting",
      canCheckIn: true,
      canTally,
      tallyLockReason: canTally
        ? null
        : `Chưa đến giờ kiểm phiếu! Đang trong giờ bỏ phiếu chính thức (${config.electionTime} - ${config.electionEndTime}). Hệ thống tự động mở khóa kiểm phiếu sau ${config.electionEndTime} hoặc khi 100% cử tri đã bỏ phiếu.`,
      checkInLockReason: null,
    };
  }

  // After closing time on official day: check-in closes, tally opens automatically!
  return {
    isOfficialDay: true,
    windowEnforced: true,
    allVotersCompleted,
    stage: "after_closing",
    canCheckIn: false,
    canTally: true,
    tallyLockReason: null,
    checkInLockReason: `Đã kết thúc giờ bỏ phiếu chính thức (${config.electionEndTime}). Hòm phiếu đã đóng để chuyển sang kiểm phiếu.`,
  };
}

export function checkMeetingQuorum(
  totalHouseholds: number,
  attendingHouseholds: number
): {
  isValid: boolean;
  percentage: number;
  requiredMin: number;
} {
  if (totalHouseholds <= 0) {
    return { isValid: false, percentage: 0, requiredMin: 1 };
  }
  const requiredMin = Math.floor(totalHouseholds / 2) + 1;
  const percentage = Number(
    ((attendingHouseholds / totalHouseholds) * 100).toFixed(2)
  );
  return {
    isValid:
      attendingHouseholds >= requiredMin &&
      attendingHouseholds <= totalHouseholds,
    percentage,
    requiredMin,
  };
}

export function validatePersonnelConflict(config: ElectionConfig): string[] {
  const warnings: string[] = [];
  const committeeSet = new Set(
    [config.headOfCommittee, ...config.tallyMembers]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );

  for (const pos of ["truong_thon", "bttnd"] as PositionType[]) {
    const posLabel =
      pos === "truong_thon" ? "Trưởng thôn" : "Ban Thanh tra nhân dân";
    for (const c of config.positions[pos].candidates) {
      const normalized = c.fullName.trim().toLowerCase();
      if (normalized && committeeSet.has(normalized)) {
        warnings.push(
          `Ứng cử viên "${c.fullName}" (${posLabel}) đang trùng tên với thành viên Tổ bầu cử / Ban kiểm phiếu.`
        );
      }
    }
  }

  const validWitnesses = config.witnesses.filter((w) => w.trim().length > 0);
  if (validWitnesses.length < 2) {
    warnings.push(
      "Theo Nghị định 59/2023/NĐ-CP, cần ít nhất 02 đại diện hộ gia đình chứng kiến việc kiểm phiếu."
    );
  }

  return warnings;
}

export function deriveTallyFromBallots(
  ballots: BallotRecord[],
  candidateIds: string[]
): ManualTally {
  const candidateVotes: Record<string, number> = {};
  const candidateDisagreedVotes: Record<string, number> = {};
  for (const id of candidateIds) {
    candidateVotes[id] = 0;
    candidateDisagreedVotes[id] = 0;
  }

  let validBallots = 0;
  let invalidBallots = 0;

  for (const ballot of ballots) {
    if (ballot.isValid) {
      validBallots += 1;
      const agreedSet = new Set(ballot.selectedCandidateIds);
      for (const cid of agreedSet) {
        if (cid in candidateVotes) {
          candidateVotes[cid] += 1;
        }
      }

      if (ballot.voteChoice === "khong_dong_y" && candidateIds.length === 1) {
        candidateDisagreedVotes[candidateIds[0]] += 1;
      } else if (Array.isArray(ballot.struckNumbers)) {
        for (const num of ballot.struckNumbers) {
          // Positive numbers denote Disagree / Struck; negative numbers denote Abstained (no result)
          if (num > 0 && num <= candidateIds.length) {
            const cid = candidateIds[num - 1];
            if (cid && !agreedSet.has(cid)) {
              candidateDisagreedVotes[cid] += 1;
            }
          }
        }
      }
    } else {
      invalidBallots += 1;
    }
  }

  const collectedBallots = ballots.length;
  return {
    issuedBallots: collectedBallots,
    collectedBallots,
    validBallots,
    invalidBallots,
    candidateVotes,
    candidateDisagreedVotes,
  };
}

export function getVotedHouseholdsForPosition(
  position: PositionType,
  config: ElectionConfig,
  households: HouseholdVoter[] = []
): number {
  if (households.length > 0 && config.syncFromRoster) {
    return households.filter(
      (h) =>
        h.checkedIn &&
        (position === "truong_thon"
          ? h.eligibleTruongThon !== false
          : h.eligibleBttnd !== false)
    ).length;
  }
  return config.attendingHouseholds;
}

export function validateTallyNumbers(
  position: PositionType,
  config: ElectionConfig,
  tally: ManualTally,
  tallyMode: TallyMode
): string[] {
  const errors: string[] = [];
  const posCfg = config.positions[position];

  if (config.totalHouseholds <= 0) {
    errors.push("Tổng số đại diện hộ gia đình toàn thôn phải lớn hơn 0.");
  }
  if (config.attendingHouseholds > config.totalHouseholds) {
    errors.push(
      "Số hộ tham dự cuộc họp không được vượt quá tổng số hộ toàn thôn."
    );
  }

  const maxVoters =
    position === "truong_thon"
      ? config.totalHouseholds
      : config.attendingHouseholds;

  if (tally.issuedBallots > maxVoters) {
    errors.push(
      `Số phiếu phát ra (${tally.issuedBallots}) không được vượt quá số đại diện hộ (${maxVoters}).`
    );
  }
  if (tally.collectedBallots > tally.issuedBallots) {
    errors.push(
      `Số phiếu thu vào (${tally.collectedBallots}) vượt quá số phiếu phát ra (${tally.issuedBallots}) — cần kiểm tra lại hòm phiếu!`
    );
  }

  if (tallyMode === "manual") {
    if (tally.collectedBallots !== tally.validBallots + tally.invalidBallots) {
      errors.push(
        `Số phiếu thu về (${tally.collectedBallots}) phải bằng Số phiếu hợp lệ (${tally.validBallots}) + Không hợp lệ (${tally.invalidBallots}).`
      );
    }
  }

  for (const candidate of posCfg.candidates) {
    const votes = tally.candidateVotes[candidate.id] ?? 0;
    if (votes < 0) {
      errors.push(`Số phiếu của "${candidate.fullName}" không được âm.`);
    }
    if (votes > tally.validBallots) {
      errors.push(
        `Số phiếu của "${candidate.fullName}" (${votes}) không được vượt quá số phiếu hợp lệ (${tally.validBallots}).`
      );
    }
  }

  return errors;
}

export function computePositionResult(
  position: PositionType,
  config: ElectionConfig,
  ballots: BallotRecord[],
  manualTally: ManualTally,
  tallyMode: TallyMode,
  households: HouseholdVoter[] = []
): PositionResult {
  const posCfg = config.positions[position];
  const quota = position === "truong_thon" ? 1 : Math.max(1, posCfg.quota);
  const candidateIds = posCfg.candidates.map((c) => c.id);

  const effectiveTally =
    tallyMode === "ballot"
      ? deriveTallyFromBallots(ballots, candidateIds)
      : manualTally;

  const votedHouseholdsCount = getVotedHouseholdsForPosition(
    position,
    config,
    households
  );

  const shouldSyncIssued = config.syncIssuedWithVoters !== false;
  const issuedBallots = shouldSyncIssued
    ? votedHouseholdsCount
    : manualTally.issuedBallots;

  const validationErrors = validateTallyNumbers(
    position,
    config,
    { ...effectiveTally, issuedBallots },
    tallyMode
  );

  // Legal rule:
  // - Trưởng thôn: > 50% of TOTAL households in the village
  // - Ban TTND: > 50% of ATTENDING / VOTING households (M)
  const effectiveTotalHouseholds =
    households.length > 0 && config.syncFromRoster
      ? households.length
      : config.totalHouseholds;
  const effectiveAttendingHouseholds =
    households.length > 0 && config.syncFromRoster
      ? households.filter((h) => h.checkedIn).length
      : config.attendingHouseholds;

  const denominator =
    position === "truong_thon"
      ? effectiveTotalHouseholds
      : effectiveAttendingHouseholds;

  const denominatorLabel =
    position === "truong_thon"
      ? "Tổng số đại diện hộ gia đình toàn thôn"
      : "Số hộ tham dự / tham gia bỏ phiếu (M)";

  const requiredMinVotes = denominator > 0 ? Math.floor(denominator / 2) + 1 : 1;

  const sorted = [...posCfg.candidates]
    .map((candidate) => {
      const votes = effectiveTally.candidateVotes[candidate.id] ?? 0;
      const percentage =
        denominator > 0 ? Number(((votes / denominator) * 100).toFixed(2)) : 0;
      const disagreedVotes =
        effectiveTally.candidateDisagreedVotes?.[candidate.id] ?? 0;
      const disagreedPercentage =
        denominator > 0
          ? Number(((disagreedVotes / denominator) * 100).toFixed(2))
          : 0;
      const meetsThreshold = denominator > 0 && votes >= requiredMinVotes;
      return {
        candidate,
        votes,
        percentage,
        disagreedVotes,
        disagreedPercentage,
        meetsThreshold,
      };
    })
    .sort((a, b) => b.votes - a.votes);

  const qualifying = sorted.filter((item) => item.meetsThreshold);
  let hasTieAtCutoff = false;
  let electedIds: string[] = [];

  if (qualifying.length > 0) {
    if (qualifying.length > quota) {
      const cutoffVotes = qualifying[quota - 1].votes;
      const nextVotes = qualifying[quota].votes;
      if (cutoffVotes === nextVotes) {
        hasTieAtCutoff = true;
        // Those strictly above cutoffVotes are clearly elected; tied ones need resolution
        electedIds = qualifying
          .filter((q) => q.votes > cutoffVotes)
          .map((q) => q.candidate.id);
      } else {
        electedIds = qualifying.slice(0, quota).map((q) => q.candidate.id);
      }
    } else {
      electedIds = qualifying.map((q) => q.candidate.id);
    }
  }

  const electedSet = new Set(electedIds);
  const candidateResults: CandidateResult[] = sorted.map((item, idx) => ({
    ...item,
    isElected: electedSet.has(item.candidate.id),
    rank: idx + 1,
  }));

  let status: ElectionOutcomeStatus = "chua_co_du_lieu";
  if (effectiveTally.collectedBallots === 0 && Object.values(effectiveTally.candidateVotes).every((v) => v === 0)) {
    status = "chua_co_du_lieu";
  } else if (hasTieAtCutoff) {
    status = "bang_phieu";
  } else if (electedIds.length === 0) {
    status = "khong_bau_duoc";
  } else if (electedIds.length < quota) {
    status = "thieu_chi_tieu";
  } else {
    status = "dat_ket_qua";
  }

  return {
    position,
    quota,
    denominator,
    denominatorLabel,
    requiredMinVotes,
    votedHouseholdsCount,
    issuedBallots,
    collectedBallots: effectiveTally.collectedBallots,
    validBallots: effectiveTally.validBallots,
    invalidBallots: effectiveTally.invalidBallots,
    candidateResults,
    electedCandidateIds: electedIds,
    hasTieAtCutoff,
    status,
    validationErrors,
  };
}

export interface StrikeParseResult {
  mode: "invalid_manual" | "strike" | "syntax_error";
  struckNumbers: number[];
  abstainedNumbers?: number[];
  electedCandidates: Candidate[];
  isValid: boolean;
  reason?: InvalidReason;
  inputError?: string;
}

/**
 * Phân tích biểu thức gạch tên hoặc biểu quyết Đồng ý / Không đồng ý / Không tính.
 * - "e" hoặc "0": phiếu không hợp lệ thủ công.
 * - Khi ruleMode === "approval" (Ban TTND): hỗ trợ "3 7" (Không đồng ý 3,7) và "x5" / "?5" (Không tính kết quả cho số 5).
 */
export function parseStrikeExpression(
  rawInput: string,
  candidates: Candidate[],
  quota: number,
  ruleMode: "strike" | "approval" = "strike"
): StrikeParseResult {
  const raw = rawInput.trim().toLowerCase();

  if (candidates.length === 0) {
    return {
      mode: "syntax_error",
      struckNumbers: [],
      abstainedNumbers: [],
      electedCandidates: [],
      isValid: false,
      reason: "khac",
      inputError: "Chưa có ứng cử viên nào để kiểm phiếu.",
    };
  }

  if (raw === "e" || raw === "0") {
    return {
      mode: "invalid_manual",
      struckNumbers: [],
      abstainedNumbers: [],
      electedCandidates: [],
      isValid: false,
      reason: "khong_dung_mau",
    };
  }

  const invalidCharRe =
    ruleMode === "approval" ? /[^0-9x?\s,.\-]/ : /[^0-9\s,.\-]/;
  if (raw.length > 0 && invalidCharRe.test(raw)) {
    return {
      mode: "syntax_error",
      struckNumbers: [],
      abstainedNumbers: [],
      electedCandidates: [],
      isValid: false,
      inputError:
        ruleMode === "approval"
          ? `Ký tự không hợp lệ. Nhập STT Không đồng ý (1..${candidates.length}), thêm x trước số để Không tính (VD: x5), hoặc e / 0 cho phiếu hỏng.`
          : `Ký tự không hợp lệ. Chỉ nhập STT ứng cử viên bị gạch (1..${candidates.length}) hoặc nhập e / 0 cho phiếu hỏng.`,
    };
  }

  const struckSet = new Set<number>();
  const abstainedSet = new Set<number>();
  if (raw.length > 0) {
    const hasSeparators = /[\s,.\-]/.test(raw) || /[x?]/.test(raw);
    const tokens =
      hasSeparators || candidates.length >= 10
        ? raw.split(/[\s,.\-]+/).filter(Boolean)
        : raw.split("");

    for (const token of tokens) {
      const isAbstain = token.startsWith("x") || token.startsWith("?");
      const numStr = isAbstain ? token.slice(1) : token;
      const num = Number(numStr);
      if (
        (isAbstain && ruleMode !== "approval") ||
        !numStr ||
        !Number.isInteger(num) ||
        num < 1 ||
        num > candidates.length
      ) {
        return {
          mode: "syntax_error",
          struckNumbers: [],
          abstainedNumbers: [],
          electedCandidates: [],
          isValid: false,
          inputError: `STT "${token}" không hợp lệ (danh sách hiện có ${candidates.length} ứng cử viên từ 1 đến ${candidates.length}).`,
        };
      }
      if (isAbstain) {
        struckSet.delete(num);
        abstainedSet.add(num);
      } else {
        abstainedSet.delete(num);
        struckSet.add(num);
      }
    }
  }

  const electedCandidates = candidates.filter((_, idx) => {
    const num = idx + 1;
    return !struckSet.has(num) && !abstainedSet.has(num);
  });

  // Ban TTND (approval mode): voters choose Agree / Disagree / No-result per candidate without striking out
  if (ruleMode === "approval") {
    return {
      mode: "strike",
      struckNumbers: Array.from(struckSet).sort((a, b) => a - b),
      abstainedNumbers: Array.from(abstainedSet).sort((a, b) => a - b),
      electedCandidates,
      isValid: true,
    };
  }

  let isValid = true;
  let reason: InvalidReason | undefined;

  if (electedCandidates.length === 0) {
    isValid = false;
    reason = "gach_het";
  } else if (electedCandidates.length > quota) {
    isValid = false;
    reason = "bau_qua_so_luong";
  }

  return {
    mode: "strike",
    struckNumbers: Array.from(struckSet).sort((a, b) => a - b),
    abstainedNumbers: [],
    electedCandidates,
    isValid,
    reason,
  };
}

export function parseApprovalExpression(
  rawInput: string,
  candidates: Candidate[]
): StrikeParseResult {
  return parseStrikeExpression(rawInput, candidates, candidates.length, "approval");
}

export type CheckInLookupResult =
  | { status: "empty" }
  | { status: "matched"; household: HouseholdVoter }
  | { status: "duplicate"; household: HouseholdVoter }
  | {
      status: "ambiguous";
      matches: HouseholdVoter[];
      totalMatches: number;
    }
  | {
      status: "out_of_range";
      query: string;
      minStt: number;
      maxStt: number;
      totalHouseholds: number;
    }
  | { status: "not_found"; query: string };

/**
 * Tra cứu hộ gia đình khi điểm danh theo STT, Mã thẻ, CCCD hoặc Họ tên.
 * Phân biệt rõ: trùng số đã bỏ phiếu, trùng tên nhiều hộ, số STT ngoài danh sách, và không tìm thấy.
 */
export function resolveCheckInQuery(
  rawInput: string,
  households: HouseholdVoter[]
): CheckInLookupResult {
  const raw = rawInput.trim();
  const q = raw.toLowerCase();
  if (!q) return { status: "empty" };
  if (households.length === 0) {
    return { status: "not_found", query: raw };
  }

  const exactMatches = households.filter(
    (h) =>
      String(h.stt) === q ||
      h.code.toLowerCase() === q ||
      (h.cccd ? h.cccd.toLowerCase() === q : false)
  );

  if (exactMatches.length === 1) {
    const target = exactMatches[0];
    return target.checkedIn
      ? { status: "duplicate", household: target }
      : { status: "matched", household: target };
  }

  if (exactMatches.length > 1) {
    return {
      status: "ambiguous",
      matches: exactMatches.slice(0, 8),
      totalMatches: exactMatches.length,
    };
  }

  if (/^-?\d+$/.test(q)) {
    let minStt = households[0].stt;
    let maxStt = households[0].stt;
    for (const h of households) {
      if (h.stt < minStt) minStt = h.stt;
      if (h.stt > maxStt) maxStt = h.stt;
    }
    return {
      status: "out_of_range",
      query: raw,
      minStt,
      maxStt,
      totalHouseholds: households.length,
    };
  }

  const nameMatches = households.filter((h) =>
    h.headName.toLowerCase().includes(q)
  );

  if (nameMatches.length === 1) {
    const target = nameMatches[0];
    return target.checkedIn
      ? { status: "duplicate", household: target }
      : { status: "matched", household: target };
  }

  if (nameMatches.length > 1) {
    return {
      status: "ambiguous",
      matches: nameMatches.slice(0, 8),
      totalMatches: nameMatches.length,
    };
  }

  return { status: "not_found", query: raw };
}

export interface ResolvedPersonnelSummary {
  headOfCommittee: string;
  tallyHead: string;
  secretary: string;
  tallyMembers: Array<{ fullName: string; role: string; phone?: string }>;
  witnesses: Array<{ fullName: string; role?: string; phone?: string }>;
}

/**
 * Tự động tổng hợp Ban kiểm phiếu và Đại diện hộ chứng kiến từ dữ liệu cấu trúc
 * (committeeMembers / witnessMembers) và fallback về danh sách chuỗi cũ nếu chưa có.
 */
export function resolveCommitteeAndWitnesses(
  config: ElectionConfig
): ResolvedPersonnelSummary {
  const structuredCommittee = (config.committeeMembers ?? []).filter((m) =>
    m.fullName.trim()
  );
  const tallyMembers: ResolvedPersonnelSummary["tallyMembers"] =
    structuredCommittee.length > 0
      ? structuredCommittee.map((m) => ({
          fullName: m.fullName.trim(),
          role: m.role,
          phone: m.phone?.trim() || undefined,
        }))
      : (config.tallyMembers ?? [])
          .filter((name) => name.trim())
          .map((name, idx) => ({
            fullName: name.trim(),
            role: idx === 0 ? "Tổ trưởng" : idx === 1 ? "Thư ký" : "Ủy viên",
          }));

  const headFromCommittee = tallyMembers.find((m) => m.role === "Tổ trưởng");
  const tallyHeadFromCommittee = tallyMembers.find(
    (m) => m.role === "Trưởng ban kiểm phiếu"
  );
  const secFromCommittee = tallyMembers.find((m) => m.role === "Thư ký");

  const structuredWitnesses = (config.witnessMembers ?? []).filter((w) =>
    w.fullName.trim()
  );
  const witnesses: ResolvedPersonnelSummary["witnesses"] =
    structuredWitnesses.length > 0
      ? structuredWitnesses.map((w) => ({
          fullName: w.fullName.trim(),
          role: w.role?.trim() || undefined,
          phone: w.phone?.trim() || undefined,
        }))
      : (config.witnesses ?? [])
          .filter((name) => name.trim())
          .map((name) => ({ fullName: name.trim() }));

  const headOfCommittee =
    headFromCommittee?.fullName || config.headOfCommittee?.trim() || "...";

  return {
    headOfCommittee,
    tallyHead: tallyHeadFromCommittee?.fullName || headOfCommittee,
    secretary: secFromCommittee?.fullName || config.secretary?.trim() || "...",
    tallyMembers,
    witnesses,
  };
}
