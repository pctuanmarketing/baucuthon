"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Lock,
  MonitorPlay,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Undo2,
  Unlock,
  Vote,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  BallotRecord,
  ElectionState,
  INVALID_REASON_LABELS,
  InvalidReason,
  PositionType,
  SystemUser,
  TallyMode,
} from "@/types/election";
import {
  computePositionResult,
  evaluateElectionSchedule,
  parseStrikeExpression,
} from "@/lib/election-rules";
import { canTallyPosition } from "@/lib/permissions";
import { exportMau02Docx } from "@/lib/docx-export";

interface TallyPanelProps {
  state: ElectionState;
  currentUser?: SystemUser;
  villageSlug?: string;
  onChange: (next: ElectionState) => void;
  onAddBallots?: (position: PositionType, ballots: BallotRecord[]) => void;
  onDeleteBallot?: (
    position: PositionType,
    mode: "one" | "last" | "reset",
    ballotId?: string
  ) => void;
  onUpdateManualTally?: (
    position: PositionType,
    patch: {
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
    }
  ) => void;
  syncPendingCount?: number;
  syncErrorMsg?: string | null;
}

type TallySubTab = "fast_strike" | "batch" | "manual";

function generateBallotId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function TallyPanel({
  state,
  currentUser,
  villageSlug,
  onChange,
  onAddBallots,
  onDeleteBallot,
  onUpdateManualTally,
  syncPendingCount = 0,
  syncErrorMsg = null,
}: TallyPanelProps) {
  const [activePosition, setActivePosition] = useState<PositionType>(
    currentUser?.role === "EDITOR" && currentUser.scope === "bttnd"
      ? "bttnd"
      : "truong_thon"
  );
  const [subTab, setSubTab] = useState<TallySubTab>("fast_strike");
  const [strikeInput, setStrikeInput] = useState("");
  const [armedConfirm, setArmedConfirm] = useState(false);
  const [oneEnterSubmit, setOneEnterSubmit] = useState(false);
  const [confirmResetModalOpen, setConfirmResetModalOpen] = useState(false);
  const [invalidReason, setInvalidReason] =
    useState<InvalidReason>("khong_dung_mau");
  const [batchCount, setBatchCount] = useState(10);
  const [batchStrikeInput, setBatchStrikeInput] = useState("");
  const [batchSingleChoice, setBatchSingleChoice] = useState<
    "dong_y" | "khong_dong_y" | "khong_hop_le"
  >("dong_y");
  const [showLogModal, setShowLogModal] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { config } = state;
  const posCfg = config.positions[activePosition];
  const tallyMode = state.tallyMode[activePosition];
  const ballots = state.ballots[activePosition];
  const manualTally = state.manualTally[activePosition];

  const schedule = evaluateElectionSchedule(
    config,
    new Date(),
    state.households
  );
  const canTallyCurrent = canTallyPosition(
    currentUser,
    activePosition,
    config.systemLocked
  );
  const roleDeniedReason = config.systemLocked
    ? "Hệ thống thôn đã khóa chốt dữ liệu. Chỉ Quản trị viên (ADMIN) mới có thể mở khóa tại mục Hệ thống."
    : currentUser?.role === "VIEWER"
    ? "Tài khoản quyền Chỉ xem (VIEWER) không được phép nhập kiểm phiếu."
    : !canTallyCurrent && currentUser?.role === "EDITOR"
    ? `Tài khoản của bạn được phân quyền kiểm phiếu mục ${
        currentUser.scope === "truong_thon"
          ? "Trưởng thôn"
          : "Ban Thanh tra nhân dân"
      }, không được nhập mục này.`
    : !canTallyCurrent
    ? "Tài khoản của bạn không có quyền thao tác kiểm phiếu."
    : null;

  const isLocked = !schedule.canTally || !canTallyCurrent;
  const canUnlockSchedule =
    canTallyCurrent &&
    (currentUser?.role === "ADMIN" || currentUser?.role === "MANAGER");

  const result = computePositionResult(
    activePosition,
    config,
    ballots,
    manualTally,
    tallyMode,
    state.households
  );

  const isApprovalMode = activePosition === "bttnd";

  const strikePreview = useMemo(
    () =>
      parseStrikeExpression(
        strikeInput,
        posCfg.candidates,
        result.quota,
        isApprovalMode ? "approval" : "strike"
      ),
    [strikeInput, posCfg.candidates, result.quota, isApprovalMode]
  );

  const batchPreview = useMemo(
    () =>
      parseStrikeExpression(
        batchStrikeInput,
        posCfg.candidates,
        result.quota,
        isApprovalMode ? "approval" : "strike"
      ),
    [batchStrikeInput, posCfg.candidates, result.quota, isApprovalMode]
  );

  const pushNewBallots = useCallback(
    (newBallots: BallotRecord[]) => {
      if (onAddBallots) {
        onAddBallots(activePosition, newBallots);
      } else {
        onChange({
          ...state,
          tallyMode: {
            ...state.tallyMode,
            [activePosition]: "ballot",
          },
          ballots: {
            ...state.ballots,
            [activePosition]: [...ballots, ...newBallots],
          },
        });
      }
    },
    [activePosition, ballots, onAddBallots, onChange, state]
  );

  const commitStrikeBallot = useCallback(() => {
    if (
      isLocked ||
      ballots.length >= result.issuedBallots ||
      strikePreview.mode === "syntax_error"
    ) {
      return;
    }

    const encodedStruck = [
      ...strikePreview.struckNumbers,
      ...(strikePreview.abstainedNumbers ?? []).map((n) => -n),
    ];

    const nextBallot: BallotRecord = {
      id: generateBallotId(),
      index: ballots.length + 1,
      position: activePosition,
      isValid: strikePreview.isValid,
      voteChoice:
        strikePreview.isValid && isApprovalMode ? "approval" : undefined,
      struckNumbers: encodedStruck,
      invalidReason: strikePreview.isValid
        ? undefined
        : strikePreview.mode === "invalid_manual"
        ? invalidReason
        : strikePreview.reason,
      selectedCandidateIds: strikePreview.isValid
        ? strikePreview.electedCandidates.map((c) => c.id)
        : [],
      timestamp: Date.now(),
    };

    pushNewBallots([nextBallot]);
    setStrikeInput("");
    setArmedConfirm(false);
    inputRef.current?.focus();
  }, [
    activePosition,
    ballots.length,
    invalidReason,
    isApprovalMode,
    isLocked,
    pushNewBallots,
    result.issuedBallots,
    strikePreview,
  ]);

  const handleStrikeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (strikePreview.mode === "syntax_error") return;
      if (oneEnterSubmit || armedConfirm) {
        commitStrikeBallot();
      } else {
        setArmedConfirm(true);
      }
    } else {
      setArmedConfirm(false);
    }
  };

  const toggleDigitInInput = (digit: number) => {
    if (isLocked) return;
    const s = String(digit);
    const xToken = `x${s}`;
    setArmedConfirm(false);
    setStrikeInput((prev) => {
      if (isApprovalMode) {
        const parts = prev
          .split(/[\s,.\-]+/)
          .map((p) => p.trim().toLowerCase())
          .filter(Boolean);
        // Cycle: Agreed (absent) -> Disagreed ("3") -> Abstained ("x3") -> Agreed
        if (parts.includes(s)) {
          return parts.map((p) => (p === s ? xToken : p)).join(" ");
        }
        if (parts.includes(xToken)) {
          return parts.filter((p) => p !== xToken).join(" ");
        }
        return [...parts, s].join(" ");
      }
      if (posCfg.candidates.length >= 10) {
        const parts = prev
          .split(/[\s,.\-]+/)
          .map((p) => p.trim())
          .filter((p) => /^\d+$/.test(p));
        const exists = parts.includes(s);
        const nextParts = exists ? parts.filter((p) => p !== s) : [...parts, s];
        return nextParts.join(" ");
      }
      const clean = prev.replace(/[^1-9]/g, "");
      if (clean.includes(s)) {
        return clean.replaceAll(s, "");
      }
      return clean + s;
    });
    inputRef.current?.focus();
  };

  const undoLastBallot = useCallback(() => {
    if (isLocked || ballots.length === 0) return;
    if (onDeleteBallot) {
      onDeleteBallot(activePosition, "last");
    } else {
      onChange({
        ...state,
        ballots: {
          ...state.ballots,
          [activePosition]: ballots.slice(0, -1),
        },
      });
    }
  }, [activePosition, ballots, isLocked, onChange, onDeleteBallot, state]);

  const executeResetPositionTally = () => {
    if (isLocked) return;
    if (onDeleteBallot) {
      onDeleteBallot(activePosition, "reset");
    } else {
      onChange({
        ...state,
        ballots: {
          ...state.ballots,
          [activePosition]: [],
        },
        manualTally: {
          ...state.manualTally,
          [activePosition]: {
            ...manualTally,
            collectedBallots: 0,
            validBallots: 0,
            invalidBallots: 0,
            candidateVotes: {},
          },
        },
      });
    }
    setConfirmResetModalOpen(false);
    setStrikeInput("");
    setArmedConfirm(false);
  };

  const deleteSpecificBallot = (id: string) => {
    if (isLocked) return;
    if (onDeleteBallot) {
      onDeleteBallot(activePosition, "one", id);
    } else {
      const next = ballots
        .filter((b) => b.id !== id)
        .map((b, i) => ({ ...b, index: i + 1 }));
      onChange({
        ...state,
        ballots: {
          ...state.ballots,
          [activePosition]: next,
        },
      });
    }
  };

  const updateManual = (patch: {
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
  }) => {
    if (!canTallyCurrent || config.systemLocked) return;
    if (onUpdateManualTally) {
      onUpdateManualTally(activePosition, patch);
      return;
    }
    const nextPosCfg =
      activePosition === "bttnd" && typeof patch.quota === "number"
        ? {
            ...posCfg,
            quota: Math.max(1, Math.min(11, Math.floor(patch.quota))),
          }
        : posCfg;

    onChange({
      ...state,
      config: {
        ...config,
        ...(typeof patch.syncIssuedWithVoters === "boolean"
          ? { syncIssuedWithVoters: patch.syncIssuedWithVoters }
          : {}),
        positions: {
          ...config.positions,
          [activePosition]: nextPosCfg,
        },
      },
      tallyMode: patch.tallyMode
        ? { ...state.tallyMode, [activePosition]: patch.tallyMode }
        : state.tallyMode,
      manualTally: {
        ...state.manualTally,
        [activePosition]: {
          ...manualTally,
          ...(typeof patch.receivedBallots === "number"
            ? { receivedBallots: patch.receivedBallots }
            : {}),
          ...(typeof patch.spoiledBallots === "number"
            ? { spoiledBallots: patch.spoiledBallots }
            : {}),
          ...(typeof patch.issuedBallots === "number"
            ? { issuedBallots: patch.issuedBallots }
            : {}),
          ...(typeof patch.collectedBallots === "number"
            ? { collectedBallots: patch.collectedBallots }
            : {}),
          ...(typeof patch.validBallots === "number"
            ? { validBallots: patch.validBallots }
            : {}),
          ...(typeof patch.invalidBallots === "number"
            ? { invalidBallots: patch.invalidBallots }
            : {}),
          ...(patch.candidateVotes
            ? { candidateVotes: patch.candidateVotes }
            : {}),
        },
      },
    });
  };

  const syncIssued = config.syncIssuedWithVoters !== false;
  const received = manualTally.receivedBallots ?? config.totalHouseholds;
  const spoiled = manualTally.spoiledBallots ?? 0;
  const issued = result.issuedBallots;
  const rawRemaining = received - issued - spoiled;
  const remaining = Math.max(0, rawRemaining);
  const isNegativeRemaining = rawRemaining < 0;
  const remainingToTally = Math.max(0, issued - ballots.length);
  const isAtIssuedLimit = ballots.length >= issued;

  const collectedPct =
    issued > 0 ? Math.round((result.collectedBallots / issued) * 100) : 0;
  const validPct =
    result.collectedBallots > 0
      ? Math.round((result.validBallots / result.collectedBallots) * 100)
      : 0;
  const invalidPct =
    result.collectedBallots > 0
      ? Math.round((result.invalidBallots / result.collectedBallots) * 100)
      : 0;

  const isSingleCandidate = posCfg.candidates.length === 1;
  const singleCandidate = isSingleCandidate ? posCfg.candidates[0] : null;

  const commitSingleChoice = useCallback(
    (choice: "dong_y" | "khong_dong_y" | "khong_hop_le") => {
      if (isLocked || !singleCandidate || ballots.length >= issued) return;
      const isValid = choice !== "khong_hop_le";
      const nextBallot: BallotRecord = {
        id: generateBallotId(),
        index: ballots.length + 1,
        position: activePosition,
        isValid,
        voteChoice: isValid ? choice : undefined,
        invalidReason: isValid ? undefined : invalidReason,
        selectedCandidateIds: choice === "dong_y" ? [singleCandidate.id] : [],
        timestamp: Date.now(),
      };

      pushNewBallots([nextBallot]);
    },
    [
      activePosition,
      ballots.length,
      invalidReason,
      isLocked,
      issued,
      pushNewBallots,
      singleCandidate,
    ]
  );

  useEffect(() => {
    if (subTab !== "fast_strike" || !isSingleCandidate || isLocked) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "1" || k === "y") {
        e.preventDefault();
        commitSingleChoice("dong_y");
      } else if (k === "2" || k === "n") {
        e.preventDefault();
        commitSingleChoice("khong_dong_y");
      } else if (k === "0" || k === "e") {
        e.preventDefault();
        commitSingleChoice("khong_hop_le");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        undoLastBallot();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    subTab,
    isSingleCandidate,
    isLocked,
    commitSingleChoice,
    undoLastBallot,
  ]);

  const hasManualVotes =
    manualTally.collectedBallots > 0 ||
    manualTally.validBallots > 0 ||
    manualTally.invalidBallots > 0 ||
    Object.values(manualTally.candidateVotes ?? {}).some((v) => v > 0);
  const hasAnyTallyData = ballots.length > 0 || hasManualVotes;

  const singleAgreeCount = ballots.filter(
    (b) => b.isValid && b.selectedCandidateIds.length > 0
  ).length;
  const singleDisagreeCount = ballots.filter(
    (b) => b.isValid && b.selectedCandidateIds.length === 0
  ).length;

  const commitBatchBallots = () => {
    if (
      isLocked ||
      batchCount <= 0 ||
      batchCount > remainingToTally ||
      (!isSingleCandidate && batchPreview.mode === "syntax_error")
    ) {
      return;
    }
    const now = Date.now();
    const startIdx = ballots.length;
    const generated: BallotRecord[] = [];

    for (let i = 0; i < batchCount; i++) {
      if (isSingleCandidate && singleCandidate) {
        const isValid = batchSingleChoice !== "khong_hop_le";
        generated.push({
          id: generateBallotId(),
          index: startIdx + i + 1,
          position: activePosition,
          isValid,
          voteChoice: isValid ? batchSingleChoice : undefined,
          invalidReason: isValid ? undefined : invalidReason,
          selectedCandidateIds:
            batchSingleChoice === "dong_y" ? [singleCandidate.id] : [],
          timestamp: now,
        });
      } else {
        generated.push({
          id: generateBallotId(),
          index: startIdx + i + 1,
          position: activePosition,
          isValid: batchPreview.isValid,
          voteChoice:
            batchPreview.isValid && isApprovalMode ? "approval" : undefined,
          struckNumbers: [
            ...batchPreview.struckNumbers,
            ...(batchPreview.abstainedNumbers ?? []).map((n) => -n),
          ],
          invalidReason: batchPreview.isValid
            ? undefined
            : batchPreview.mode === "invalid_manual"
            ? invalidReason
            : batchPreview.reason,
          selectedCandidateIds: batchPreview.isValid
            ? batchPreview.electedCandidates.map((c) => c.id)
            : [],
          timestamp: now,
        });
      }
    }

    pushNewBallots(generated);
    setBatchStrikeInput("");
  };

  const candidateMap = new Map(posCfg.candidates.map((c) => [c.id, c.fullName]));

  return (
    <div className="space-y-5">
      {/* Top Dark Banner matching administrative Navy (#0F2C59) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-5 py-4 text-white shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#fef08a] ring-1 ring-[#CA8A04]/50">
            <Vote className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-base font-bold uppercase tracking-wide">
              {activePosition === "truong_thon"
                ? "Kiểm phiếu bầu cử Trưởng thôn / Tổ trưởng TDP"
                : "Kiểm phiếu bầu cử Ban Thanh tra nhân dân"}
            </h2>
            <p className="text-xs text-slate-400">
              Nhập gạch tên ứng cử viên siêu tốc &amp; tự động tổng hợp kết quả 2
              vị trí
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900 p-1">
          {(["truong_thon", "bttnd"] as PositionType[]).map((pos) => {
            const active = activePosition === pos;
            return (
              <button
                key={pos}
                type="button"
                onClick={() => {
                  setActivePosition(pos);
                  setStrikeInput("");
                  setArmedConfirm(false);
                  setConfirmResetModalOpen(false);
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-blue-600 text-white shadow"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {pos === "truong_thon"
                  ? "Trưởng thôn / Tổ trưởng TDP"
                  : "Ban Thanh tra nhân dân"}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sync status bar */}
      {(syncPendingCount > 0 || syncErrorMsg) && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            syncErrorMsg
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-sky-200 bg-sky-50 text-sky-800"
          }`}
        >
          <span>
            {syncErrorMsg
              ? `Lỗi đồng bộ kiểm phiếu: ${syncErrorMsg}`
              : `Đang đồng bộ ${syncPendingCount} phiếu lên máy chủ...`}
          </span>
        </div>
      )}

      {/* Validation Errors */}
      {schedule.allVotersCompleted && !config.systemLocked && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            100% cử tri hộ gia đình đã đi bỏ phiếu — Phân hệ Kiểm phiếu đã tự
            động mở khóa để phục vụ kiểm phiếu ngay.
          </span>
        </div>
      )}

      {result.validationErrors.length > 0 && (
        <div className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          {result.validationErrors.map((err, i) => (
            <div key={i} className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {/* 2-Column Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Column (7 cols): Candidate Table + Lock/Input */}
        <div className="space-y-4 lg:col-span-7">
          {/* Candidate Live Tally Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="px-2.5 py-2.5 text-center sm:px-4 sm:py-3">STT</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Họ và tên ứng cử viên</th>
                  <th className="hidden px-4 py-3 text-center sm:table-cell">Ngày / Năm sinh</th>
                  <th className="px-2.5 py-2.5 text-center sm:px-4 sm:py-3">Số phiếu</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Tỷ lệ % (theo {activePosition === "truong_thon" ? "N" : "M"})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {posCfg.candidates.map((cand, idx) => {
                  const resItem = result.candidateResults.find(
                    (r) => r.candidate.id === cand.id
                  );
                  const votes = resItem?.votes ?? 0;
                  const disagreedVotes = resItem?.disagreedVotes ?? 0;
                  const pct = resItem?.percentage ?? 0;
                  const isElected = resItem?.isElected ?? false;
                  const thresholdPct =
                    result.denominator > 0
                      ? Math.min(
                          100,
                          Number(
                            (
                              (result.requiredMinVotes / result.denominator) *
                              100
                            ).toFixed(1)
                          )
                        )
                      : 50;
                  const pctOfCollected =
                    result.collectedBallots > 0
                      ? ((votes / result.collectedBallots) * 100).toFixed(1)
                      : null;

                  return (
                    <tr key={cand.id} className="hover:bg-slate-50/70">
                      <td className="px-2.5 py-2.5 text-center font-mono text-xs text-slate-500 sm:px-4 sm:py-3">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <div className="font-bold text-slate-900">
                          {cand.fullName}
                          {isElected && (
                            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Trúng cử
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {cand.residence}
                        </div>
                        {isApprovalMode && (
                          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                              Đồng ý: {votes}
                            </span>
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                              Không ĐY: {disagreedVotes}
                            </span>
                          </div>
                        )}
                        {isSingleCandidate && (
                          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                              Đồng ý: {singleAgreeCount}
                            </span>
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                              Không ĐY: {singleDisagreeCount}
                            </span>
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">
                              Không HL: {result.invalidBallots}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="hidden px-4 py-3 text-center text-xs text-slate-600 sm:table-cell">
                        {cand.birthYear}
                      </td>
                      <td className="px-2.5 py-2.5 text-center text-base font-extrabold text-slate-900 sm:px-4 sm:py-3 sm:text-lg">
                        {votes}
                      </td>
                      <td className="w-36 px-2.5 py-2.5 sm:w-52 sm:px-4 sm:py-3">
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="text-xs font-bold text-blue-700">
                            {pct}%
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {votes}/{result.denominator} hộ
                          </span>
                        </div>
                        <div className="relative mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isElected ? "bg-emerald-500" : "bg-blue-600"
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-rose-500/80"
                            style={{ left: `${thresholdPct}%` }}
                            title={`Ngưỡng trúng cử >50%: ≥ ${result.requiredMinVotes} phiếu`}
                          />
                        </div>
                        {pctOfCollected !== null && (
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {pctOfCollected}% trên {result.collectedBallots} phiếu đã kiểm
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {posCfg.candidates.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-xs text-slate-400"
                    >
                      Chưa có ứng cử viên. Hãy thêm ở mục Dữ liệu bầu cử.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-600">
              <span>
                Mẫu số xét trúng cử: <strong>{result.denominatorLabel}</strong> (
                {result.denominator} hộ)
              </span>
              <span>
                Ngưỡng &gt;50%:{" "}
                <strong className="text-rose-700">
                  ≥ {result.requiredMinVotes} phiếu
                </strong>
              </span>
            </div>
          </div>

          {/* Lock Banner when outside tally hours or restricted by role/scope */}
          {isLocked && (
            <div className="rounded-2xl bg-gradient-to-br from-[#6b0f1a] to-[#4a0410] p-5 text-white shadow-lg">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Lock className="h-5 w-5 text-amber-300" />
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-extrabold uppercase tracking-wide">
                    {roleDeniedReason
                      ? "Phân quyền: Bạn không có quyền kiểm phiếu mục này"
                      : "Chức năng kiểm phiếu đang tạm khóa — Chưa đến giờ kiểm phiếu"}
                  </div>
                  <span className="inline-block rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {roleDeniedReason ? "Phân cấp quyền hạn" : "Quy định bầu cử"}
                  </span>
                  <p className="text-xs text-rose-100">
                    {roleDeniedReason ||
                      schedule.tallyLockReason ||
                      `Theo quy định, việc mở hòm phiếu và kiểm phiếu chỉ được tiến hành SAU KHI KẾT THÚC GIỜ BỎ PHIẾU (${
                        config.electionEndTime || "11:30"
                      }).`}
                  </p>
                  {!roleDeniedReason && canUnlockSchedule && (
                    <>
                      <div className="rounded-xl border border-white/15 bg-black/25 p-3 text-xs text-rose-100">
                        <ul className="list-disc space-y-1 pl-4">
                          <li>
                            Hệ thống tạm khóa ô nhập phiếu để ngăn kiểm phiếu
                            trước giờ quy định.
                          </li>
                          <li>
                            Chuyển trạng thái sang{" "}
                            <strong>Đang kiểm phiếu</strong> trên Dashboard hoặc
                            bấm nút bên dưới để mở khóa ngay (khi chạy thử
                            nghiệm / thực hành).
                          </li>
                        </ul>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...state,
                              config: { ...config, allowTallyAnytime: true },
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          MỞ KHÓA KIỂM PHIẾU MỌI LÚC
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...state,
                              config: { ...config, phase: "dang_kiem_phieu" },
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
                        >
                          Chuyển sang giờ Kiểm phiếu
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3 Input Mode Sub-Tabs */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3">
              <button
                type="button"
                onClick={() => {
                  setSubTab("fast_strike");
                  if (tallyMode !== "ballot" && canTallyCurrent && !config.systemLocked) {
                    updateManual({ tallyMode: "ballot" });
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  subTab === "fast_strike"
                    ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                {isSingleCandidate
                  ? "Nhập Từng Phiếu (Đồng ý / Không đồng ý)"
                  : isApprovalMode
                  ? "Nhập Từng Phiếu (Đồng ý / Không đồng ý từng người)"
                  : "Nhập Từng Phiếu (Gạch tên nhanh)"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubTab("batch");
                  if (tallyMode !== "ballot" && canTallyCurrent && !config.systemLocked) {
                    updateManual({ tallyMode: "ballot" });
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  subTab === "batch"
                    ? "bg-amber-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Nhập Theo Lô Hàng Loạt
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubTab("manual");
                  if (tallyMode !== "manual" && canTallyCurrent && !config.systemLocked) {
                    updateManual({ tallyMode: "manual" });
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  subTab === "manual"
                    ? "bg-indigo-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Nhập Tổng Hợp (Biên bản)
              </button>

              <button
                type="button"
                onClick={() => setShowLogModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <Eye className="h-3.5 w-3.5 text-sky-600" />
                Xem danh sách phiếu ({ballots.length})
              </button>
            </div>

            {/* Issued limit banner */}
            {!isLocked && isAtIssuedLimit && (
              <div
                className={`mb-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  ballots.length > issued
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : issued === 0
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {issued === 0
                  ? "Chưa có hộ nào điểm danh bỏ phiếu (Số phiếu phát ra = 0). Vui lòng điểm danh hộ hoặc bỏ tích tự động để nhập số phiếu phát ra."
                  : ballots.length === issued
                  ? `✓ Đã kiểm đủ ${issued}/${issued} phiếu phát ra! Không thể nhập thêm vượt quá số phiếu phát ra.`
                  : `⚠ Số phiếu đã nhập (${ballots.length}) đang vượt quá số phiếu phát ra (${issued}). Vui lòng bấm "Xóa phiếu cuối cùng" hoặc "Kiểm phiếu lại".`}
              </div>
            )}

            {/* SubTab 1: Split 1-candidate (Agree/Disagree) vs Multi-candidate (Fast Strike-out) */}
            {subTab === "fast_strike" && (
              <div
                className={
                  isLocked || isAtIssuedLimit
                    ? "pointer-events-none select-none opacity-45"
                    : ""
                }
              >
                {isSingleCandidate && singleCandidate ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50/60 px-4 py-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                        <span>PHIẾU SỐ:</span>
                        <span className="rounded-lg border border-sky-300 bg-white px-3 py-1 font-mono text-sm font-extrabold text-sky-700">
                          #{ballots.length + 1}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        Chế độ 1 ứng cử viên:{" "}
                        <strong className="uppercase text-slate-900">
                          {singleCandidate.fullName}
                        </strong>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => commitSingleChoice("dong_y")}
                        className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-4 text-emerald-900 shadow-xs transition hover:bg-emerald-100"
                      >
                        <ThumbsUp className="h-6 w-6 text-emerald-600" />
                        <span className="text-sm font-extrabold uppercase">
                          Đồng ý (Tán thành)
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Phím tắt: 1 hoặc Y • Đã có: {singleAgreeCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => commitSingleChoice("khong_dong_y")}
                        className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-4 text-amber-950 shadow-xs transition hover:bg-amber-100"
                      >
                        <ThumbsDown className="h-6 w-6 text-amber-600" />
                        <span className="text-sm font-extrabold uppercase">
                          Không đồng ý
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          Phím tắt: 2 hoặc N • Đã có: {singleDisagreeCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => commitSingleChoice("khong_hop_le")}
                        className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-4 text-rose-900 shadow-xs transition hover:bg-rose-100"
                      >
                        <XCircle className="h-6 w-6 text-rose-600" />
                        <span className="text-sm font-extrabold uppercase">
                          Không hợp lệ
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Phím tắt: 0 hoặc E • Đã có: {result.invalidBallots}
                        </span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <span>Lý do khi đánh dấu không hợp lệ:</span>
                      <select
                        value={invalidReason}
                        onChange={(e) =>
                          setInvalidReason(e.target.value as InvalidReason)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      >
                        {Object.entries(INVALID_REASON_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <>
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                    <span>PHIẾU SỐ:</span>
                    <span className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 font-mono text-sm font-extrabold text-sky-700">
                      #{ballots.length + 1}
                    </span>
                  </div>

                  <input
                    ref={inputRef}
                    type="text"
                    disabled={isLocked}
                    value={strikeInput}
                    onChange={(e) => {
                      setStrikeInput(e.target.value);
                      setArmedConfirm(false);
                    }}
                    onKeyDown={handleStrikeKeyDown}
                    placeholder={
                      isApprovalMode
                        ? "Gõ STT Không đồng ý (VD: 3 7 15), trống = Đồng ý hết..."
                        : "Gõ số bị gạch..."
                    }
                    className={`min-w-0 w-full flex-1 rounded-xl border-2 px-4 py-2.5 font-mono text-base font-bold text-slate-900 focus:outline-none sm:w-auto ${
                      armedConfirm
                        ? "border-emerald-500 bg-emerald-50/40"
                        : "border-rose-200 bg-white focus:border-blue-500"
                    }`}
                  />

                  <button
                    type="button"
                    disabled={
                      isLocked || strikePreview.mode === "syntax_error"
                    }
                    onClick={commitStrikeBallot}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    <Check className="h-4 w-4" />
                    {armedConfirm ? "Enter lần nữa để lưu!" : "Xác nhận"}
                  </button>
                </div>

                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={oneEnterSubmit}
                      onChange={(e) => {
                        setOneEnterSubmit(e.target.checked);
                        setArmedConfirm(false);
                      }}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                    />
                    Lưu nhanh chỉ với 1 lần nhấn Enter
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Còn lại chưa kiểm: <strong>{remainingToTally}</strong> /{" "}
                    {issued} phiếu
                  </span>
                </div>

                {/* Quick select all / none for Ban TTND */}
                {isApprovalMode && posCfg.candidates.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-200 bg-purple-50/50 px-3 py-2 text-[11px]">
                    <span className="font-semibold text-purple-900">
                      Thể lệ Ban TTND: Từng ứng viên chỉ chọn Đồng ý hoặc Không
                      đồng ý (không gạch bỏ).
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setArmedConfirm(false);
                          setStrikeInput("");
                          inputRef.current?.focus();
                        }}
                        className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-50"
                      >
                        ✓ Đồng ý tất cả
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setArmedConfirm(false);
                          setStrikeInput(
                            posCfg.candidates.map((_, i) => i + 1).join(" ")
                          );
                          inputRef.current?.focus();
                        }}
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-50"
                      >
                        ✕ Không đồng ý tất cả
                      </button>
                    </div>
                  </div>
                )}

                {/* Clickable candidate chips */}
                <div className="mb-3 flex flex-wrap gap-2">
                  {posCfg.candidates.map((c, idx) => {
                    const num = idx + 1;
                    const isDisagreedOrStruck =
                      strikePreview.struckNumbers.includes(num);
                    const isAbstained =
                      isApprovalMode &&
                      (strikePreview.abstainedNumbers ?? []).includes(num);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleDigitInInput(num)}
                        className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          isAbstained
                            ? "border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200"
                            : isDisagreedOrStruck
                            ? isApprovalMode
                              ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-rose-300 bg-rose-50 text-rose-700 line-through"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        }`}
                      >
                        [{num}] {c.fullName}
                        {isApprovalMode && (
                          <span className="ml-1.5 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold">
                            {isAbstained
                              ? "○ Không tính"
                              : isDisagreedOrStruck
                              ? "✕ Không ĐY"
                              : "✓ Đồng ý"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Live Preview */}
                <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
                  {strikePreview.mode === "syntax_error" ? (
                    <span className="font-bold text-rose-700">
                      ⚠ {strikePreview.inputError}
                    </span>
                  ) : strikePreview.mode === "invalid_manual" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-rose-700">
                      <span className="font-bold">
                        Phiếu không hợp lệ (đánh dấu bằng phím e / 0)
                      </span>
                      <select
                        value={invalidReason}
                        onChange={(e) =>
                          setInvalidReason(e.target.value as InvalidReason)
                        }
                        className="rounded border border-rose-200 bg-white px-2 py-1 text-xs"
                      >
                        {Object.entries(INVALID_REASON_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : strikePreview.isValid ? (
                    isApprovalMode ? (
                      <span className="font-medium text-emerald-800">
                        ✓ Hợp lệ — Đồng ý{" "}
                        <strong>
                          {strikePreview.electedCandidates.length}/
                          {posCfg.candidates.length}
                        </strong>{" "}
                        ứng viên
                        {strikePreview.struckNumbers.length > 0
                          ? ` (Không đồng ý STT: ${strikePreview.struckNumbers.join(
                              ", "
                            )})`
                          : " (Đồng ý toàn bộ danh sách)"}
                      </span>
                    ) : (
                      <span className="font-medium text-emerald-800">
                        ✓ Hợp lệ — Bầu cho:{" "}
                        <strong>
                          {strikePreview.electedCandidates
                            .map((c) => c.fullName)
                            .join(", ")}
                        </strong>
                      </span>
                    )
                  ) : (
                    <span className="font-semibold text-rose-700">
                      ✕ Không hợp lệ (
                      {strikePreview.reason
                        ? INVALID_REASON_LABELS[strikePreview.reason]
                        : "Không hợp lệ"}
                      )
                    </span>
                  )}
                </div>

                {/* Instructions */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                  <div>
                    1. Nhập số{" "}
                    <code className="rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-700">
                      e
                    </code>{" "}
                    hoặc{" "}
                    <code className="rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-700">
                      0
                    </code>{" "}
                    cho những phiếu không hợp lệ.
                  </div>
                  <div className="mt-1">
                    {isApprovalMode ? (
                      <>
                        2. Bấm chọn trực tiếp hoặc gõ STT ứng viên{" "}
                        <strong>Không đồng ý</strong> (cách nhau dấu cách, VD:{" "}
                        <code className="rounded bg-amber-100 px-1 text-amber-800">
                          3 7 15
                        </code>
                        ; để trống = Đồng ý tất cả) → bấm{" "}
                        <kbd className="rounded bg-sky-100 px-1.5 py-0.5 font-bold text-sky-700">
                          Enter
                        </kbd>
                        .
                      </>
                    ) : (
                      <>
                        2. Nhập liên tiếp các số thứ tự bị gạch → bấm{" "}
                        <kbd className="rounded bg-sky-100 px-1.5 py-0.5 font-bold text-sky-700">
                          Enter 2 lần
                        </kbd>
                        .{" "}
                        <span className="italic text-slate-400">
                          (Ví dụ: gõ{" "}
                          <code className="rounded bg-amber-100 px-1 text-amber-800">
                            134
                          </code>{" "}
                          là ứng cử viên số 1, 3, 4 bị gạch phiếu)
                        </span>
                      </>
                    )}
                  </div>
                </div>
                  </>
                )}
              </div>
            )}

            {/* SubTab 2: Batch Entry matching Hình 1 */}
            {subTab === "batch" && (
              <div
                className={`rounded-2xl border border-amber-200 bg-amber-50/60 p-4 ${
                  isLocked ? "pointer-events-none select-none opacity-45" : ""
                }`}
              >
                <div className="mb-3 grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="mb-1.5 block text-[11px] font-extrabold uppercase text-slate-700">
                      Số lượng phiếu trong lô này:
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={batchCount}
                        onChange={(e) =>
                          setBatchCount(
                            Math.max(1, Math.min(500, Number(e.target.value) || 1))
                          )
                        }
                        className="w-full rounded-xl border-2 border-amber-300 bg-white px-4 py-2.5 text-center font-mono text-lg font-extrabold text-slate-900 focus:border-amber-500 focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-600">
                        phiếu
                      </span>
                    </div>
                  </div>

                  <div className="sm:col-span-7">
                    {isSingleCandidate && singleCandidate ? (
                      <div>
                        <label className="mb-1.5 block text-[11px] font-extrabold uppercase text-slate-700">
                          Kết quả chung cho lô phiếu ({singleCandidate.fullName}):
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            {
                              id: "dong_y" as const,
                              label: "Đồng ý",
                              cls: "border-emerald-500 bg-emerald-600 text-white",
                            },
                            {
                              id: "khong_dong_y" as const,
                              label: "Không đồng ý",
                              cls: "border-amber-500 bg-amber-600 text-white",
                            },
                            {
                              id: "khong_hop_le" as const,
                              label: "Không hợp lệ",
                              cls: "border-rose-500 bg-rose-600 text-white",
                            },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setBatchSingleChoice(opt.id)}
                              className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                                batchSingleChoice === opt.id
                                  ? opt.cls
                                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1.5 block text-[11px] font-extrabold uppercase text-slate-700">
                          {isApprovalMode
                            ? "STT ứng viên KHÔNG ĐỒNG Ý (trống = Đồng ý tất cả):"
                            : "Số thứ tự ứng viên bị gạch tên:"}
                        </label>
                        <input
                          type="text"
                          value={batchStrikeInput}
                          onChange={(e) => setBatchStrikeInput(e.target.value)}
                          placeholder={
                            isApprovalMode
                              ? "VD: 3 7 15 (Không đồng ý 3,7,15), trống = Đồng ý hết..."
                              : "VD: 2 4 (gạch số 2 và 4) hoặc 0 / e..."
                          }
                          className="w-full rounded-xl border-2 border-rose-200 bg-white px-4 py-2.5 text-center font-mono text-base font-bold text-slate-900 focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick quantity chips */}
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    Chọn nhanh số lượng:
                  </span>
                  {[5, 10, 25, 50, 100].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setBatchCount(qty)}
                      className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                        batchCount === qty
                          ? "border-amber-700 bg-amber-700 text-white"
                          : "border-amber-300 bg-white text-slate-700 hover:bg-amber-100"
                      }`}
                    >
                      +{qty} phiếu
                    </button>
                  ))}
                </div>

                {/* Preview for multi-candidate batch */}
                {!isSingleCandidate && (
                  <div className="mb-3 rounded-xl border border-amber-200 bg-white px-3.5 py-2 text-xs">
                    {batchPreview.mode === "syntax_error" ? (
                      <span className="font-bold text-rose-700">
                        ⚠ {batchPreview.inputError}
                      </span>
                    ) : batchPreview.mode === "invalid_manual" ? (
                      <span className="font-bold text-rose-700">
                        ✕ Lô {batchCount} phiếu sẽ được ghi nhận là Phiếu không hợp
                        lệ.
                      </span>
                    ) : batchPreview.isValid ? (
                      <span className="font-medium text-emerald-800">
                        ✓ Hợp lệ — Lô {batchCount} phiếu bầu cho:{" "}
                        <strong>
                          {batchPreview.electedCandidates
                            .map((c) => c.fullName)
                            .join(", ")}
                        </strong>
                      </span>
                    ) : (
                      <span className="font-semibold text-rose-700">
                        ✕ Không hợp lệ (
                        {batchPreview.reason
                          ? INVALID_REASON_LABELS[batchPreview.reason]
                          : "Không hợp lệ"}
                        )
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    isLocked ||
                    isAtIssuedLimit ||
                    batchCount > remainingToTally ||
                    (!isSingleCandidate && batchPreview.mode === "syntax_error")
                  }
                  onClick={commitBatchBallots}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Layers className="h-4 w-4" />
                  {batchCount > remainingToTally
                    ? `Chỉ còn ${remainingToTally} phiếu chưa kiểm (trên ${issued} phát ra)`
                    : `Xác nhận nạp lô ${batchCount} phiếu bầu vào hệ thống`}
                </button>
              </div>
            )}

            {/* SubTab 3: Manual Aggregate Entry */}
            {subTab === "manual" && (
              <div
                className={`space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 ${
                  isLocked ? "pointer-events-none select-none opacity-45" : ""
                }`}
              >
                <div className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-xs text-indigo-900">
                  <strong>Chế độ nhập tổng hợp biên bản:</strong> Dùng khi Tổ
                  kiểm phiếu đã kiểm đếm thủ công trên bảng giấy và muốn nhập
                  thẳng tổng số phiếu thu vào, hợp lệ, không hợp lệ và số phiếu
                  từng ứng cử viên.
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                      Tổng phiếu thu vào
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={manualTally.collectedBallots}
                      onChange={(e) =>
                        updateManual({
                          tallyMode: "manual",
                          collectedBallots: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-center font-mono text-base font-extrabold text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-emerald-700">
                      Số phiếu hợp lệ
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={manualTally.validBallots}
                      onChange={(e) =>
                        updateManual({
                          tallyMode: "manual",
                          validBallots: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-center font-mono text-base font-extrabold text-emerald-800 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-rose-700">
                      Số phiếu không hợp lệ
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={manualTally.invalidBallots}
                      onChange={(e) =>
                        updateManual({
                          tallyMode: "manual",
                          invalidBallots: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-center font-mono text-base font-extrabold text-rose-800 focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] font-extrabold uppercase text-slate-600">
                    Số phiếu bầu cho từng ứng cử viên
                  </div>
                  {posCfg.candidates.map((cand, idx) => (
                    <div
                      key={cand.id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="text-xs font-bold text-slate-800">
                        {idx + 1}. {cand.fullName}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={manualTally.candidateVotes[cand.id] ?? 0}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          updateManual({
                            tallyMode: "manual",
                            candidateVotes: {
                              ...manualTally.candidateVotes,
                              [cand.id]: v,
                            },
                          });
                        }}
                        className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-center font-mono text-sm font-extrabold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Ballots Strip for rapid verification */}
            {subTab !== "manual" && ballots.length > 0 && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                    Phiếu vừa nhập gần nhất
                  </span>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={undoLastBallot}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-45"
                  >
                    <Undo2 className="h-3 w-3" />
                    Hoàn tác phiếu #{ballots[ballots.length - 1]?.index}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[...ballots]
                    .slice(-5)
                    .reverse()
                    .map((b) => (
                      <span
                        key={b.id}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          b.isValid
                            ? "border-emerald-200 bg-white text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        <strong className="font-mono">#{b.index}</strong>
                        <span>
                          {!b.isValid
                            ? b.invalidReason
                              ? INVALID_REASON_LABELS[b.invalidReason]
                              : "Không hợp lệ"
                            : b.voteChoice === "approval" || isApprovalMode
                            ? b.struckNumbers && b.struckNumbers.length > 0
                              ? `Không ĐY: ${b.struckNumbers.join(",")}`
                              : `Đồng ý tất cả (${b.selectedCandidateIds.length})`
                            : b.struckNumbers && b.struckNumbers.length > 0
                            ? `Gạch ${b.struckNumbers.join("")}`
                            : b.voteChoice === "dong_y"
                            ? "Đồng ý"
                            : b.voteChoice === "khong_dong_y"
                            ? "Không đồng ý"
                            : "Hợp lệ"}
                        </span>
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): 3 Metric Cards + 2 Action Buttons */}
        <div className="space-y-4 lg:col-span-5">
          {/* Card 1: Base Stats */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <span>▸ Tổng số đại diện hộ:</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  🔒 Tự động
                </span>
              </div>
              <div className="w-28 rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-center text-sm font-extrabold text-slate-800">
                {result.denominator}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <span>▸ Số người ứng cử:</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  🔒 Tự động
                </span>
              </div>
              <div className="w-28 rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-center text-sm font-extrabold text-slate-800">
                {posCfg.candidates.length}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <span>▸ Số người được bầu:</span>
                <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                  {activePosition === "truong_thon" ? "🔒 Cố định" : "👆 Nhập số"}
                </span>
              </div>
              <input
                type="number"
                min={1}
                max={30}
                disabled={
                  activePosition === "truong_thon" ||
                  !canTallyCurrent ||
                  config.systemLocked
                }
                value={result.quota}
                onChange={(e) =>
                  updateManual({
                    quota: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-28 rounded-xl border-2 border-sky-300 bg-white py-1.5 text-center text-sm font-extrabold text-slate-900 focus:outline-none disabled:border-slate-200 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Card 2: Ballot Inventory */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                ▸ Số phiếu nhận vào:
              </span>
              <input
                type="number"
                min={0}
                disabled={!canTallyCurrent || config.systemLocked}
                value={received}
                onChange={(e) =>
                  updateManual({
                    receivedBallots: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-28 rounded-xl border border-slate-200 bg-white py-1.5 text-center text-sm font-extrabold text-slate-800 focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                ▸ Số phiếu đổi hỏng:
              </span>
              <input
                type="number"
                min={0}
                disabled={!canTallyCurrent || config.systemLocked}
                value={spoiled}
                onChange={(e) =>
                  updateManual({
                    spoiledBallots: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-28 rounded-xl border border-rose-200 bg-rose-50/70 py-1.5 text-center text-sm font-extrabold text-rose-700 focus:border-rose-400 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                ▸ Số phiếu còn lại:
              </span>
              <div
                className={`w-28 rounded-xl border py-1.5 text-center text-sm font-extrabold ${
                  isNegativeRemaining
                    ? "border-rose-300 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {remaining}
              </div>
            </div>
            {isNegativeRemaining && (
              <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                ⚠ Số phiếu phát ra + đổi hỏng ({issued + spoiled}) đang lớn hơn
                số phiếu nhận vào ({received}).
              </div>
            )}
          </div>

          {/* Card 3: Issued / Collected / Valid / Invalid */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-sky-50/70 px-3 py-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                <span>▸ Số hộ đã điểm danh bỏ phiếu:</span>
              </div>
              <span className="font-mono text-sm font-extrabold text-sky-800">
                {result.votedHouseholdsCount} hộ
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-slate-700">
                  ▸ Số phiếu phát ra:
                </span>
                <label className="mt-0.5 flex cursor-pointer items-center gap-1.5 text-[10px] font-medium text-slate-500">
                  <input
                    type="checkbox"
                    disabled={!canTallyCurrent || config.systemLocked}
                    checked={syncIssued}
                    onChange={(e) =>
                      updateManual({ syncIssuedWithVoters: e.target.checked })
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  Tự động bằng số hộ đã điểm danh
                </label>
              </div>
              <input
                type="number"
                min={0}
                disabled={syncIssued || !canTallyCurrent || config.systemLocked}
                value={issued}
                onChange={(e) =>
                  updateManual({
                    issuedBallots: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-28 rounded-xl border border-slate-200 bg-white py-1.5 text-center text-sm font-extrabold text-slate-800 focus:border-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                ▸ Số phiếu thu vào:
              </span>
              <div className="flex items-center gap-2">
                <div
                  className={`w-24 rounded-xl border py-1.5 text-center text-sm font-extrabold ${
                    result.collectedBallots > issued
                      ? "border-rose-300 bg-rose-50 text-rose-700"
                      : "border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {result.collectedBallots}
                </div>
                <span
                  className={`w-10 text-right text-xs font-semibold ${
                    result.collectedBallots > issued
                      ? "text-rose-600"
                      : "text-slate-500"
                  }`}
                >
                  {collectedPct}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-700">
                ▸ Số phiếu hợp lệ:
              </span>
              <div className="flex items-center gap-2">
                <div className="w-24 rounded-xl border border-emerald-200 bg-emerald-50 py-1.5 text-center text-sm font-extrabold text-emerald-700">
                  {result.validBallots}
                </div>
                <span className="w-10 text-right text-xs font-semibold text-emerald-600">
                  {validPct}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-rose-700">
                ▸ Số phiếu không hợp lệ:
              </span>
              <div className="flex items-center gap-2">
                <div className="w-24 rounded-xl border border-rose-200 bg-rose-50 py-1.5 text-center text-sm font-extrabold text-rose-700">
                  {result.invalidBallots}
                </div>
                <span className="w-10 text-right text-xs font-semibold text-rose-600">
                  {invalidPct}%
                </span>
              </div>
            </div>

            {/* Reconciliation status between issued & collected */}
            {result.collectedBallots > 0 && (
              <div
                className={`rounded-xl px-3 py-2 text-[11px] font-semibold ${
                  result.collectedBallots === issued
                    ? "bg-emerald-50 text-emerald-800"
                    : result.collectedBallots < issued
                    ? "bg-amber-50 text-amber-800"
                    : "bg-rose-50 text-rose-800"
                }`}
              >
                {result.collectedBallots === issued
                  ? `✓ Thu vào khớp 100% số phiếu phát ra (${issued} phiếu).`
                  : result.collectedBallots < issued
                  ? `• Thu vào ít hơn phát ra ${
                      issued - result.collectedBallots
                    } phiếu (hộ nhận phiếu nhưng chưa/không bỏ vào hòm).`
                  : `⚠ Cảnh báo: Thu vào nhiều hơn phát ra ${
                      result.collectedBallots - issued
                    } phiếu!`}
              </div>
            )}

            {/* Invalid Reason Breakdown (when in ballot mode) */}
            {tallyMode === "ballot" && result.invalidBallots > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-[11px]">
                <div className="mb-1.5 font-extrabold uppercase text-rose-800">
                  Phân loại phiếu không hợp lệ ({result.invalidBallots})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(
                    ballots
                      .filter((b) => !b.isValid)
                      .reduce<Record<string, number>>((acc, b) => {
                        const key = b.invalidReason || "khac";
                        acc[key] = (acc[key] ?? 0) + 1;
                        return acc;
                      }, {})
                  ).map(([reasonKey, count]) => (
                    <span
                      key={reasonKey}
                      className="rounded-md border border-rose-200 bg-white px-2 py-0.5 font-semibold text-rose-700"
                    >
                      {INVALID_REASON_LABELS[reasonKey as InvalidReason] ||
                        "Khác"}
                      : <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom 2 Action Buttons matching screenshot */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isLocked || !hasAnyTallyData}
              onClick={() => setConfirmResetModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Kiểm phiếu lại
            </button>
            <button
              type="button"
              onClick={undoLastBallot}
              disabled={isLocked || ballots.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 shadow-xs hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Xóa phiếu cuối cùng
            </button>
          </div>

          {/* Export & Presenter shortcuts */}
          <div className="grid grid-cols-2 gap-3">
            <a
              href={
                villageSlug
                  ? `/present?village=${encodeURIComponent(villageSlug)}`
                  : "/present"
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Trình chiếu
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => exportMau02Docx(config, activePosition, result)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <FileText className="h-3.5 w-3.5" />
              Xuất Mẫu 02 (.docx)
            </button>
          </div>
        </div>
      </div>

      {/* Ballot Audit Log Modal matching Hình 2 */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2 text-sm font-extrabold uppercase text-slate-900">
                <FileText className="h-4 w-4 text-sky-600" />
                <span>
                  Nhật ký phiếu đã kiểm (
                  {activePosition === "truong_thon"
                    ? "Trưởng thôn"
                    : "Ban Thanh tra nhân dân"}
                  )
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {ballots.map((b) => {
                const detailLabel = !b.isValid
                  ? b.invalidReason
                    ? INVALID_REASON_LABELS[b.invalidReason]
                    : "Không hợp lệ"
                  : b.voteChoice === "approval" || isApprovalMode
                  ? b.struckNumbers && b.struckNumbers.length > 0
                    ? `Không đồng ý STT: ${b.struckNumbers.join(", ")} (Đồng ý ${b.selectedCandidateIds.length}/${posCfg.candidates.length})`
                    : `Đồng ý tất cả (${b.selectedCandidateIds.length}/${posCfg.candidates.length})`
                  : b.struckNumbers && b.struckNumbers.length > 0
                  ? `Gạch: ${b.struckNumbers.join("")}`
                  : b.voteChoice === "dong_y"
                  ? "Đồng ý (Tán thành)"
                  : b.voteChoice === "khong_dong_y"
                  ? "Không đồng ý"
                  : `Bầu: ${b.selectedCandidateIds
                      .map((id) => candidateMap.get(id) ?? id)
                      .join(", ")}`;

                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-sky-700">
                        Phiếu #{b.index}:
                      </span>
                      <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono font-semibold text-slate-700">
                        {detailLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                          b.isValid
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {b.isValid ? "Hợp lệ" : "Không hợp lệ"}
                      </span>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => deleteSpecificBallot(b.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                        title="Xóa phiếu này"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {ballots.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400">
                  Chưa có lá phiếu nào được ghi nhận.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Position Tally Modal */}
      {confirmResetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold uppercase text-slate-900">
                  Xác nhận kiểm phiếu lại?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Thao tác này sẽ xóa toàn bộ dữ liệu đã kiểm của mục{" "}
                  <strong className="text-slate-900">
                    {activePosition === "truong_thon"
                      ? "Trưởng thôn / Tổ trưởng TDP"
                      : "Ban Thanh tra nhân dân"}
                  </strong>{" "}
                  ({result.collectedBallots} phiếu thu vào) để kiểm lại từ đầu
                  và không thể hoàn tác.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={executeResetPositionTally}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Xác nhận xóa &amp; kiểm lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
