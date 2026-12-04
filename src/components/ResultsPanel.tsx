"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { ElectionState, PositionType, SystemUser } from "@/types/election";
import {
  computePositionResult,
  resolveCommitteeAndWitnesses,
} from "@/lib/election-rules";
import {
  canExportMeetingReport,
  canExportPositionReport,
} from "@/lib/permissions";
import {
  exportMau02Docx,
  exportMau03Docx,
  exportMau04Docx,
} from "@/lib/docx-export";
import { exportResultsExcel } from "@/lib/excel-results";

interface ResultsPanelProps {
  state: ElectionState;
  currentUser?: SystemUser;
}

export function ResultsPanel({ state, currentUser }: ResultsPanelProps) {
  const [activePos, setActivePos] = useState<PositionType>("truong_thon");
  const { config } = state;

  const ttResult = computePositionResult(
    "truong_thon",
    config,
    state.ballots.truong_thon,
    state.manualTally.truong_thon,
    state.tallyMode.truong_thon,
    state.households
  );

  const bttndResult = computePositionResult(
    "bttnd",
    config,
    state.ballots.bttnd,
    state.manualTally.bttnd,
    state.tallyMode.bttnd,
    state.households
  );

  const result = activePos === "truong_thon" ? ttResult : bttndResult;
  const ballots = state.ballots[activePos];
  const tallyMode = state.tallyMode[activePos];
  const candidates = config.positions[activePos].candidates;
  const personnel = resolveCommitteeAndWitnesses(config);
  const effectiveConfig = useMemo(() => {
    if (state.households.length > 0 && config.syncFromRoster) {
      return {
        ...config,
        totalHouseholds: state.households.length,
        attendingHouseholds: state.households.filter((h) => h.checkedIn).length,
      };
    }
    return config;
  }, [config, state.households]);

  // Competition ranking (1, 1, 3, 4...)
  const rankedRows = useMemo(() => {
    const sttMap = new Map(candidates.map((c, idx) => [c.id, idx + 1]));
    const rows: Array<
      (typeof result.candidateResults)[number] & {
        originalStt: number;
        displayRank: number;
      }
    > = [];
    let rank = 1;
    for (let idx = 0; idx < result.candidateResults.length; idx++) {
      const item = result.candidateResults[idx];
      if (idx > 0 && item.votes < result.candidateResults[idx - 1].votes) {
        rank = idx + 1;
      }
      rows.push({
        ...item,
        originalStt: sttMap.get(item.candidate.id) ?? idx + 1,
        displayRank: rank,
      });
    }
    return rows;
  }, [result.candidateResults, candidates]);

  const maxVotes = Math.max(1, ...rankedRows.map((r) => r.votes));
  const totalCandidateVotes = rankedRows.reduce((sum, r) => sum + r.votes, 0);

  const isSingleCandidate = candidates.length === 1;

  // Breakdown of valid ballots
  const breakdownRows = useMemo(() => {
    if (isSingleCandidate) {
      let agreeCount = 0;
      let disagreeCount = 0;
      for (const b of ballots) {
        if (b.isValid) {
          if (b.selectedCandidateIds.length > 0) agreeCount += 1;
          else disagreeCount += 1;
        }
      }
      return [
        {
          label: ".: Phiếu Đồng ý (Tán thành)",
          ballotCount: agreeCount,
          voteTurns: agreeCount,
        },
        {
          label: ".: Phiếu Không đồng ý",
          ballotCount: disagreeCount,
          voteTurns: 0,
        },
      ];
    }

    const counts = new Map<number, number>();
    for (let k = 1; k <= result.quota; k++) {
      counts.set(k, 0);
    }
    for (const b of ballots) {
      if (b.isValid) {
        const k = b.selectedCandidateIds.length;
        if (k >= 1) {
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([k, ballotCount]) => ({
        label: `.: Phiếu bầu ${k} (Bầu ${k} người)`,
        ballotCount,
        voteTurns: ballotCount * k,
      }));
  }, [ballots, result.quota, isSingleCandidate]);

  const totalBreakdownBallots = breakdownRows.reduce(
    (s, r) => s + r.ballotCount,
    0
  );
  const totalBreakdownTurns = breakdownRows.reduce(
    (s, r) => s + r.voteTurns,
    0
  );

  const isBallotMode = tallyMode === "ballot";
  const isMatched = isBallotMode
    ? totalCandidateVotes === totalBreakdownTurns
    : true;

  return (
    <div className="space-y-5">
      {/* Top Dark Banner matching administrative Navy (#0F2C59) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-6 py-5 text-white shadow-md">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#CA8A04]/50 bg-[#B91C1C]/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#fef08a]">
            <Trophy className="h-3 w-3 text-[#fef08a]" />
            Kết quả bầu cử nhiệm kỳ {config.term}
          </div>
          <h2 className="mt-2 font-serif text-lg font-bold uppercase tracking-wide sm:text-xl">
            {activePos === "truong_thon"
              ? "Kết quả kiểm phiếu bầu cử Trưởng thôn / Tổ trưởng TDP"
              : "Kết quả kiểm phiếu bầu cử Ban Thanh tra nhân dân"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Bảng tổng hợp xếp hạng thứ tự ứng cử viên &amp; Phân rã đối soát
            kiểm tra loại phiếu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportPositionReport(currentUser, activePos) ? (
            <>
              <button
                type="button"
                onClick={() => exportResultsExcel(effectiveConfig, activePos, result)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Xuất báo cáo Excel
              </button>
              <button
                type="button"
                onClick={() => exportMau02Docx(effectiveConfig, activePos, result)}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-sky-600"
              >
                <Printer className="h-4 w-4" />
                In biên bản Mẫu 02 (Word)
              </button>
              <button
                type="button"
                onClick={() => exportMau04Docx(effectiveConfig, activePos, result)}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-300/40 bg-sky-700/40 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-sky-700/60"
                title="Biên bản kiểm phiếu phát phiếu lấy ý kiến hộ gia đình (Trường hợp 1)"
              >
                <Printer className="h-4 w-4" />
                Mẫu 04
              </button>
            </>
          ) : (
            <span className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#E0ECFA]">
              👁 Chế độ xem kết quả (Không có quyền xuất biên bản mục này)
            </span>
          )}
          {canExportMeetingReport(currentUser) && (
            <button
              type="button"
              onClick={() => exportMau03Docx(effectiveConfig, ttResult, bttndResult)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <Printer className="h-4 w-4" />
              Mẫu 03 (Họp thôn)
            </button>
          )}
        </div>
      </div>

      {/* Position Segmented Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {(["truong_thon", "bttnd"] as PositionType[]).map((pos) => {
          const active = activePos === pos;
          return (
            <button
              key={pos}
              type="button"
              onClick={() => setActivePos(pos)}
              className={`rounded-xl py-2.5 text-xs font-extrabold uppercase tracking-wide transition ${
                active
                  ? "bg-blue-700 text-white shadow"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {pos === "truong_thon"
                ? "Trưởng thôn / Tổ trưởng TDP"
                : "Ban Thanh tra nhân dân"}
            </button>
          );
        })}
      </div>

      {/* 2-Column Result & Audit Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Ranking Table (7 cols) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
              <Trophy className="h-4 w-4 text-amber-500" />
              Kết quả kiểm phiếu (Xếp hạng bầu cử)
            </h3>
            <span className="text-[11px] text-slate-400">
              Sắp xếp theo số phiếu bầu giảm dần • Ngưỡng &gt;50%: từ{" "}
              <strong className="text-slate-700">
                {result.requiredMinVotes}/{result.denominator}
              </strong>
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                  <th className="px-3 py-3 text-center">Stt</th>
                  <th className="px-3 py-3">Tên Ứng cử viên</th>
                  <th className="px-3 py-3 text-center">Số phiếu bầu</th>
                  <th className="px-3 py-3 text-center">Tỷ lệ %</th>
                  <th className="px-3 py-3 text-center">Xếp hạng</th>
                  <th className="px-3 py-3 text-center">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankedRows.map((item) => {
                  const barPct = Math.round((item.votes / maxVotes) * 100);
                  return (
                    <tr key={item.candidate.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-3 text-center font-mono text-xs text-slate-500">
                        {item.originalStt}
                      </td>
                      <td className="px-3 py-3">
                        <span className="font-extrabold uppercase text-slate-900">
                          {item.candidate.fullName}
                        </span>
                      </td>
                      <td className="relative w-32 px-3 py-3 text-center">
                        <div
                          className="absolute inset-y-1 left-0 rounded-r bg-teal-100/75 transition-all"
                          style={{ width: `${barPct}%` }}
                        />
                        <span className="relative z-10 font-extrabold text-slate-900">
                          {item.votes}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">
                        {item.percentage}%
                      </td>
                      <td className="px-3 py-3 text-center font-bold text-slate-800">
                        {item.displayRank}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {item.isElected ? (
                          <span className="inline-flex items-center rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            ✓ Trúng cử
                          </span>
                        ) : item.meetsThreshold ? (
                          <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Đạt &gt;50% (chờ xếp hạng)
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Chưa đạt (&le;50%)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {/* Total Row */}
                <tr className="border-t border-slate-200 bg-slate-50 font-bold">
                  <td
                    colSpan={2}
                    className="px-3 py-3 text-center text-xs uppercase text-slate-700"
                  >
                    Tổng cộng
                  </td>
                  <td className="bg-amber-50 px-3 py-3 text-center text-base font-extrabold text-amber-800">
                    {totalCandidateVotes}
                  </td>
                  <td
                    colSpan={3}
                    className="bg-amber-50/50 px-3 py-3 text-center text-xs font-semibold text-slate-600"
                  >
                    Tổng số lượt bầu
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-2.5 text-[11px] italic text-rose-600">
            * Phải kiểm tra lại nếu Tổng số lượt bầu cả 2 bảng không bằng nhau.
          </p>
        </div>

        {/* Right: Ballot Breakdown Audit (5 cols) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
              <Clock className="h-4 w-4 text-sky-600" />
              Kết quả kiểm tra (Phân rã loại phiếu)
            </h3>
            <span className="text-[11px] text-slate-400">Đối soát lượt bầu</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                  <th className="px-3 py-3">Loại phiếu bầu</th>
                  <th className="px-3 py-3 text-center">Số phiếu</th>
                  <th className="px-3 py-3 text-center">Số lượt bầu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {breakdownRows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-3 py-3 text-xs font-semibold text-slate-800">
                      {row.label}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-slate-900">
                      {row.ballotCount}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-sky-700">
                      {row.voteTurns}
                    </td>
                  </tr>
                ))}
                {/* Total Row */}
                <tr className="border-t border-slate-200 bg-slate-50 font-bold">
                  <td className="px-3 py-3 text-center text-xs uppercase text-slate-700">
                    Tổng cộng
                  </td>
                  <td className="px-3 py-3 text-center text-sm font-extrabold text-slate-900">
                    {isBallotMode ? totalBreakdownBallots : result.validBallots}
                  </td>
                  <td className="bg-amber-50 px-3 py-3 text-center text-base font-extrabold text-amber-800">
                    {isBallotMode ? totalBreakdownTurns : totalCandidateVotes}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Audit Match Banner */}
          <div className="mt-4">
            {!isBallotMode ? (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-semibold text-sky-800">
                Đang ở chế độ <strong>Nhập theo lô hàng loạt</strong> (tổng{" "}
                {totalCandidateVotes} lượt bầu trên {result.validBallots} phiếu
                hợp lệ).
              </div>
            ) : isMatched ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>ĐỐI SOÁT CHÍNH XÁC: Trùng khớp 100% lượt bầu</span>
                </div>
                <span className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-mono text-xs text-emerald-700">
                  {totalCandidateVotes} = {totalBreakdownTurns} lượt
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>CẢNH BÁO LỆCH SỐ LIỆU: Cần kiểm tra lại!</span>
                </div>
                <span className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-mono text-xs text-rose-700">
                  {totalCandidateVotes} ≠ {totalBreakdownTurns} lượt
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Auto-synced Committee & Witnesses Preview for Official Reports */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            Ban kiểm phiếu / Tổ bầu cử ({personnel.tallyMembers.length} thành viên)
          </h3>
          {personnel.tallyMembers.length > 0 ? (
            <ul className="space-y-1.5 text-xs text-slate-700">
              {personnel.tallyMembers.map((m, i) => (
                <li
                  key={`${m.fullName}-${i}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5"
                >
                  <span className="font-bold text-slate-900">
                    {i + 1}. {m.fullName}
                  </span>
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                    {m.role}
                    {m.phone ? ` • ${m.phone}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-xs text-amber-800">
              Chưa cập nhật danh sách Ban kiểm phiếu tại mục Dữ liệu bầu cử.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
            <Users className="h-4 w-4 text-emerald-600" />
            Đại diện hộ chứng kiến ({personnel.witnesses.length} người)
          </h3>
          {personnel.witnesses.length > 0 ? (
            <ul className="space-y-1.5 text-xs text-slate-700">
              {personnel.witnesses.map((w, i) => (
                <li
                  key={`${w.fullName}-${i}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5"
                >
                  <span className="font-bold text-slate-900">
                    {i + 1}. {w.fullName}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {w.role || "Đại diện hộ gia đình"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-xs text-amber-800">
              Chưa cập nhật đại diện hộ chứng kiến tại mục Dữ liệu bầu cử.
            </div>
          )}
          {personnel.witnesses.length > 0 && personnel.witnesses.length < 2 && (
            <p className="mt-2 text-[11px] font-semibold text-amber-700">
              ⚠ Quy định cần tối thiểu 02 đại diện hộ gia đình chứng kiến kiểm phiếu.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
