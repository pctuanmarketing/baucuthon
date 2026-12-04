"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  MapPin,
  MonitorPlay,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  ElectionOutcomeStatus,
  ElectionPhase,
  ElectionState,
  SystemUser,
} from "@/types/election";
import {
  checkMeetingQuorum,
  computePositionResult,
  validatePersonnelConflict,
} from "@/lib/election-rules";
import { canChangePhase } from "@/lib/permissions";
import { normalizeGroupName } from "@/lib/excel-households";
import { HouseholdProgressCard } from "@/components/HouseholdProgressCard";

interface DashboardPanelProps {
  state: ElectionState;
  currentUser: SystemUser;
  onChange: (next: ElectionState) => void;
  onNavigate: (
    nav: "dashboard" | "data" | "households" | "tally" | "results"
  ) => void;
}

const PHASE_META: Record<
  ElectionPhase,
  { label: string; desc: string; border: string; bg: string; dot: string }
> = {
  chuan_bi: {
    label: "ĐANG CHUẨN BỊ HỘI NGHỊ",
    desc: "Kiểm tra danh sách đại diện hộ gia đình, ứng cử viên và Tổ bầu cử",
    border: "border-sky-300",
    bg: "bg-sky-50/70",
    dot: "bg-sky-500",
  },
  dang_bo_phieu: {
    label: "ĐANG TRONG GIỜ HỌP & BỎ PHIẾU CHÍNH THỨC",
    desc: "Hệ thống đang tiếp nhận điểm danh đại diện hộ gia đình & phát phiếu",
    border: "border-emerald-300",
    bg: "bg-emerald-50/70",
    dot: "bg-emerald-500",
  },
  dang_kiem_phieu: {
    label: "ĐANG TIẾN HÀNH KIỂM PHIẾU CÔNG KHAI",
    desc: "Ban kiểm phiếu nhập liệu dưới sự chứng kiến của đại diện hộ gia đình",
    border: "border-amber-300",
    bg: "bg-amber-50/70",
    dot: "bg-amber-500",
  },
  hoan_thanh: {
    label: "ĐÃ HOÀN THÀNH KIỂM PHIẾU & LẬP BIÊN BẢN",
    desc: "Sẵn sàng công bố kết quả và xuất Biên bản Mẫu 02, Mẫu 03 (.docx)",
    border: "border-indigo-300",
    bg: "bg-indigo-50/70",
    dot: "bg-indigo-600",
  },
};

const OUTCOME_BADGE: Record<
  ElectionOutcomeStatus,
  { label: string; cls: string }
> = {
  chua_co_du_lieu: {
    label: "Chưa kiểm phiếu",
    cls: "bg-slate-100 text-slate-600",
  },
  dat_ket_qua: {
    label: "Đạt kết quả trúng cử",
    cls: "bg-emerald-100 text-emerald-800",
  },
  thieu_chi_tieu: {
    label: "Chưa đủ chỉ tiêu",
    cls: "bg-amber-100 text-amber-800",
  },
  bang_phieu: {
    label: "Bằng phiếu tại ngưỡng",
    cls: "bg-amber-100 text-amber-800",
  },
  khong_bau_duoc: {
    label: "Chưa đạt >50% (cần bầu lại)",
    cls: "bg-rose-100 text-rose-800",
  },
};

export function DashboardPanel({
  state,
  currentUser,
  onChange,
  onNavigate,
}: DashboardPanelProps) {
  const { config, households } = state;
  const useRoster = households.length > 0 || config.syncFromRoster;
  const total = useRoster ? households.length : config.totalHouseholds;
  const attending = useRoster
    ? households.filter((h) => h.checkedIn).length
    : config.attendingHouseholds;
  const attendingPct =
    total > 0 ? ((attending / total) * 100).toFixed(1) : "0.0";
  const quorum = checkMeetingQuorum(total, attending);
  const personnelWarnings = validatePersonnelConflict(config);

  const ttResult = computePositionResult(
    "truong_thon",
    config,
    state.ballots.truong_thon,
    state.manualTally.truong_thon,
    state.tallyMode.truong_thon,
    households
  );
  const bttndResult = computePositionResult(
    "bttnd",
    config,
    state.ballots.bttnd,
    state.manualTally.bttnd,
    state.tallyMode.bttnd,
    households
  );

  // Breakdown attendance by residential group (Tổ 1, Tổ 2...)
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [groupFilterTab, setGroupFilterTab] = useState<
    "unchecked" | "checked" | "all"
  >("unchecked");
  const [groupSearch, setGroupSearch] = useState("");
  const [copiedGroup, setCopiedGroup] = useState(false);

  const groupStats = useMemo(() => {
    const map = new Map<string, { total: number; checkedIn: number }>();
    for (const h of households) {
      const g = normalizeGroupName(h.group, h.residence);
      const cur = map.get(g) ?? { total: 0, checkedIn: 0 };
      cur.total += 1;
      if (h.checkedIn) cur.checkedIn += 1;
      map.set(g, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => {
        if (a[0] === "Chưa phân tổ") return 1;
        if (b[0] === "Chưa phân tổ") return -1;
        return a[0].localeCompare(b[0], "vi", { numeric: true });
      })
      .map(([name, stats]) => {
        const pctNum =
          stats.total > 0 ? (stats.checkedIn / stats.total) * 100 : 0;
        return {
          name,
          ...stats,
          unchecked: stats.total - stats.checkedIn,
          pct: Math.round(pctNum),
          pctText: pctNum.toFixed(1),
          meetsQuorum: stats.checkedIn > stats.total / 2,
        };
      });
  }, [households]);

  const selectedGroupVoters = useMemo(() => {
    if (!selectedGroup) return [];
    const q = groupSearch.trim().toLowerCase();
    return households.filter((h) => {
      const g = normalizeGroupName(h.group, h.residence);
      if (g !== selectedGroup) return false;
      if (groupFilterTab === "unchecked" && h.checkedIn) return false;
      if (groupFilterTab === "checked" && !h.checkedIn) return false;
      if (!q) return true;
      return (
        String(h.stt).includes(q) ||
        h.code.toLowerCase().includes(q) ||
        h.headName.toLowerCase().includes(q) ||
        (h.residence && h.residence.toLowerCase().includes(q))
      );
    });
  }, [households, selectedGroup, groupFilterTab, groupSearch]);

  const selectedGroupTotals = useMemo(() => {
    if (!selectedGroup) return { total: 0, checkedIn: 0, unchecked: 0 };
    const inGroup = households.filter(
      (h) => normalizeGroupName(h.group, h.residence) === selectedGroup
    );
    const checkedIn = inGroup.filter((h) => h.checkedIn).length;
    return {
      total: inGroup.length,
      checkedIn,
      unchecked: inGroup.length - checkedIn,
    };
  }, [households, selectedGroup]);

  // Legal readiness checklist (4 core checks)
  const witnessCount = (
    config.witnessMembers?.map((w) => w.fullName) ?? config.witnesses
  ).filter((w) => w.trim()).length;
  const hasCandidates =
    config.positions.truong_thon.candidates.length > 0 &&
    config.positions.bttnd.candidates.length > 0;
  const noConflict = personnelWarnings.length === 0;
  const hasWitnesses = witnessCount >= 2;

  const readinessChecks = [
    {
      label: "Hộ tham dự >50% (Điều kiện họp)",
      ok: quorum.isValid,
      action: () => onNavigate("households"),
    },
    {
      label: "Đủ ứng cử viên cho cả 2 vị trí",
      ok: hasCandidates,
      action: () => onNavigate("data"),
    },
    {
      label: "Không xung đột nhân sự Tổ bầu cử",
      ok: noConflict,
      action: () => onNavigate("data"),
    },
    {
      label: `Đủ tối thiểu 02 hộ chứng kiến (${witnessCount}/2)`,
      ok: hasWitnesses,
      action: () => onNavigate("data"),
    },
  ];
  const passedChecks = readinessChecks.filter((c) => c.ok).length;

  const totalIssued = ttResult.issuedBallots + bttndResult.issuedBallots;
  const totalCollected = ttResult.collectedBallots + bttndResult.collectedBallots;
  const tallyProgressPct =
    totalIssued > 0 ? Math.round((totalCollected / totalIssued) * 100) : 0;

  const phaseMeta = PHASE_META[config.phase ?? "dang_bo_phieu"];

  return (
    <div className="space-y-5">
      {/* Layer 1: Status & Phase Control Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-3.5 shadow-sm ${phaseMeta.border} ${phaseMeta.bg}`}
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Clock className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${phaseMeta.dot}`} />
              <span className="text-sm font-extrabold text-slate-900">
                {phaseMeta.label}
              </span>
              <span className="rounded-md border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {config.electionTime || "07:30"} -{" "}
                {config.electionEndTime || "11:30"}
              </span>
              {config.systemLocked && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  <Lock className="h-3 w-3" /> ĐÃ KHÓA CHỐT
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {phaseMeta.desc} • Địa điểm: <strong>{config.location}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={config.phase ?? "dang_bo_phieu"}
            disabled={!canChangePhase(currentUser, config.systemLocked)}
            onChange={(e) => {
              if (!canChangePhase(currentUser, config.systemLocked)) return;
              onChange({
                ...state,
                config: {
                  ...config,
                  phase: e.target.value as ElectionPhase,
                },
              });
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-xs focus:border-blue-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="chuan_bi">Giai đoạn: 1. Chuẩn bị</option>
            <option value="dang_bo_phieu">Giai đoạn: 2. Đang bỏ phiếu</option>
            <option value="dang_kiem_phieu">Giai đoạn: 3. Đang kiểm phiếu</option>
            <option value="hoan_thanh">Giai đoạn: 4. Hoàn thành</option>
          </select>

          <a
            href="/present"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-xs hover:bg-amber-300"
          >
            <MonitorPlay className="h-4 w-4" />
            Trình chiếu
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Layer 2: 4 Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          onClick={() => onNavigate("households")}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Tổng đại diện hộ (N)</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {total.toLocaleString("vi-VN")}{" "}
            <span className="text-sm font-semibold text-slate-500">hộ</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Phân bố tại {groupStats.length || 1} tổ dân cư
          </div>
        </div>

        <div
          onClick={() => onNavigate("households")}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Đã tham dự / Bỏ phiếu (M)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-700">
              {attending.toLocaleString("vi-VN")}
            </span>
            <span className="text-sm font-bold text-slate-500">
              ({attendingPct}%)
            </span>
          </div>
          <div className="mt-1 text-xs">
            {quorum.isValid ? (
              <span className="font-semibold text-emerald-700">
                ✓ Đủ điều kiện họp (&gt;50%, cần ≥{quorum.requiredMin})
              </span>
            ) : (
              <span className="font-semibold text-amber-700">
                ⚠ Chưa đủ &gt;50% (cần ≥{quorum.requiredMin} hộ)
              </span>
            )}
          </div>
        </div>

        <div
          onClick={() => onNavigate("tally")}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-300"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Tiến độ kiểm phiếu (2 vị trí)</span>
            <ClipboardCheck className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {totalCollected}
            </span>
            <span className="text-sm font-semibold text-slate-500">
              / {totalIssued} phiếu ({tallyProgressPct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-sky-600 transition-all"
              style={{ width: `${Math.min(100, tallyProgressPct)}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Hợp lệ pháp lý (NĐ 59/2023)</span>
            <ShieldCheck
              className={`h-4 w-4 ${
                passedChecks === 4 ? "text-emerald-600" : "text-amber-500"
              }`}
            />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {passedChecks} / 4{" "}
            <span className="text-sm font-semibold text-slate-500">
              tiêu chí đạt
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {passedChecks === 4
              ? "Hồ sơ & điều kiện hội nghị đầy đủ"
              : "Kiểm tra các mục chưa đạt bên dưới"}
          </div>
        </div>
      </div>

      {/* Layer 3: Attendance Progress + Group Breakdown & Readiness */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <HouseholdProgressCard
            households={households}
            electionDate={config.electionDate}
            updatedAt={state.updatedAt}
            fallbackTotal={config.totalHouseholds}
            fallbackAttending={config.attendingHouseholds}
          />

          {/* Group-by-Group Attendance Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                <MapPin className="h-4 w-4 text-blue-600" />
                Tỷ lệ tham dự theo từng Tổ dân cư ({groupStats.length} tổ)
              </h3>
              <div className="flex items-center gap-3">
                {groupStats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const rows = groupStats.map((g, i) => ({
                        STT: i + 1,
                        "Tổ dân cư": g.name,
                        "Tổng số hộ (N)": g.total,
                        "Đã đi bỏ phiếu (M)": g.checkedIn,
                        "Chưa đi bỏ phiếu": g.unchecked,
                        "Tỷ lệ (%)": `${g.pctText}%`,
                        "Đạt >50%": g.meetsQuorum ? "Đạt" : "Chưa đạt",
                      }));
                      const ws = XLSX.utils.json_to_sheet(rows);
                      const wb = XLSX.utils.book_new();
                      XLSX.utils.book_append_sheet(wb, ws, "TyLeTheoTo");
                      XLSX.writeFile(wb, "ty-le-tham-du-theo-to.xlsx");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Xuất Excel theo Tổ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate("households")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Điểm danh hộ <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {groupStats.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {groupStats.map((g) => (
                  <button
                    key={g.name}
                    type="button"
                    onClick={() => {
                      setSelectedGroup(g.name);
                      setGroupFilterTab("unchecked");
                      setGroupSearch("");
                      setCopiedGroup(false);
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition hover:border-blue-400 hover:bg-blue-50/40"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1.5 text-[#0F2C59]">
                        {g.name}
                        {g.meetsQuorum && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800">
                            &gt;50%
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-blue-700">
                        {g.checkedIn}/{g.total} ({g.pctText}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${g.pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-emerald-700">
                        Đã đi: {g.checkedIn}
                      </span>
                      <span
                        className={`font-bold ${
                          g.unchecked > 0 ? "text-rose-600" : "text-slate-400"
                        }`}
                      >
                        Chưa đi: {g.unchecked}
                      </span>
                      <span className="font-semibold text-blue-700">
                        Đôn đốc →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-slate-400">
                Chưa có danh sách hộ theo tổ. Hãy Import Excel ở mục Quản lý hộ
                gia đình.
              </p>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Legal Readiness Checklist */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Kiểm tra điều kiện pháp lý hội nghị
            </h3>
            <div className="space-y-2.5">
              {readinessChecks.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={item.action}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                    item.ok
                      ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
                      : "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    {item.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>

            {personnelWarnings.length > 0 && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800">
                {personnelWarnings[0]}
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => onNavigate("tally")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              <ClipboardCheck className="h-4 w-4" />
              Vào Kiểm phiếu
            </button>
            <button
              type="button"
              onClick={() => onNavigate("results")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Kết quả &amp; Biên bản
            </button>
          </div>
        </div>
      </div>

      {/* Layer 4: Live Real-Time Tally Results for 2 Positions */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />
              LIVE
            </span>
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
              Kết quả kiểm phiếu theo thời gian thực
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("tally")}
              className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
            >
              Mở bàn kiểm phiếu <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {[
            {
              key: "truong_thon" as const,
              title: "Bầu Trưởng thôn / Tổ trưởng TDP",
              accent: "border-blue-200",
              result: ttResult,
              mode: state.tallyMode.truong_thon,
            },
            {
              key: "bttnd" as const,
              title: "Bầu Thành viên Ban Thanh tra nhân dân",
              accent: "border-purple-200",
              result: bttndResult,
              mode: state.tallyMode.bttnd,
            },
          ].map(({ key, title, accent, result, mode }) => {
            const badge = OUTCOME_BADGE[result.status];
            const progressPct =
              result.issuedBallots > 0
                ? Math.min(
                    100,
                    Math.round(
                      (result.collectedBallots / result.issuedBallots) * 100
                    )
                  )
                : 0;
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

            return (
              <div
                key={key}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${accent}`}
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase text-slate-900">
                      <Award className="h-4 w-4 text-blue-600" />
                      {title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Mẫu số: <strong>{result.denominatorLabel}</strong> (
                      {result.denominator} hộ) • Ngưỡng &gt;50%:{" "}
                      <strong>≥ {result.requiredMinVotes} phiếu</strong> • Chỉ
                      tiêu: <strong>{result.quota}</strong>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {mode === "manual"
                        ? "Chế độ: Nhập tổng hợp"
                        : "Chế độ: Nhập từng phiếu"}
                    </span>
                  </div>
                </div>

                {/* Live Tally Progress Bar */}
                <div className="mb-3 rounded-xl bg-slate-50 px-3 py-2">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>Tiến độ kiểm phiếu</span>
                    <span className="font-mono font-bold text-slate-900">
                      {result.collectedBallots}/{result.issuedBallots} phiếu (
                      {progressPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="mb-3 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">Phát ra</div>
                    <div className="font-extrabold text-slate-900">
                      {result.issuedBallots}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">Thu vào</div>
                    <div className="font-extrabold text-slate-900">
                      {result.collectedBallots}
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2">
                    <div className="text-[10px] text-emerald-700">Hợp lệ</div>
                    <div className="font-extrabold text-emerald-800">
                      {result.validBallots}
                    </div>
                  </div>
                  <div className="rounded-lg bg-rose-50 p-2">
                    <div className="text-[10px] text-rose-700">Không HL</div>
                    <div className="font-extrabold text-rose-800">
                      {result.invalidBallots}
                    </div>
                  </div>
                </div>

                {result.validationErrors.length > 0 && (
                  <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-800">
                    ⚠ {result.validationErrors[0]}
                  </div>
                )}

                {/* Live Candidate Standings */}
                {result.candidateResults.length > 0 ? (
                  <div className="space-y-2">
                    {result.candidateResults.map((item) => (
                      <div
                        key={item.candidate.id}
                        className={`rounded-xl border px-3 py-2 text-xs transition ${
                          item.isElected
                            ? "border-emerald-200 bg-emerald-50/50"
                            : "border-slate-200 bg-slate-50/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[10px] font-extrabold text-slate-600 ring-1 ring-slate-200">
                              {item.rank}
                            </span>
                            <span className="truncate font-bold text-slate-900">
                              {item.candidate.fullName}
                            </span>
                            {item.isElected && (
                              <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                Trúng cử
                              </span>
                            )}
                          </div>
                          <div className="shrink-0 text-right font-mono">
                            <strong className="text-slate-900">
                              {item.votes}
                            </strong>{" "}
                            <span className="text-[11px] font-bold text-blue-700">
                              ({item.percentage}%)
                            </span>
                          </div>
                        </div>
                        <div className="relative mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              item.isElected ? "bg-emerald-500" : "bg-blue-600"
                            }`}
                            style={{ width: `${Math.min(100, item.percentage)}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-rose-500/70"
                            style={{ left: `${thresholdPct}%` }}
                            title={`Ngưỡng trúng cử >50% (${result.requiredMinVotes} phiếu)`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 py-3 text-center text-xs text-slate-400">
                    Chưa có ứng cử viên
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Group Voter Follow-up Modal */}
      {selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F2C59] px-5 py-4 text-white">
              <div>
                <h3 className="font-serif text-base font-bold uppercase">
                  Theo dõi &amp; Đôn đốc Bỏ phiếu — {selectedGroup}
                </h3>
                <p className="mt-0.5 text-xs text-[#E0ECFA]">
                  Tổng: {selectedGroupTotals.total} hộ • Đã đi:{" "}
                  <strong className="text-emerald-300">
                    {selectedGroupTotals.checkedIn}
                  </strong>{" "}
                  • Chưa đi:{" "}
                  <strong className="text-amber-300">
                    {selectedGroupTotals.unchecked}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    key: "unchecked" as const,
                    label: `Chưa đi (${selectedGroupTotals.unchecked})`,
                  },
                  {
                    key: "checked" as const,
                    label: `Đã đi (${selectedGroupTotals.checkedIn})`,
                  },
                  {
                    key: "all" as const,
                    label: `Tất cả (${selectedGroupTotals.total})`,
                  },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setGroupFilterTab(t.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      groupFilterTab === t.key
                        ? "bg-[#1D4ED8] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const uncheckedList = households.filter(
                      (h) =>
                        normalizeGroupName(h.group, h.residence) ===
                          selectedGroup && !h.checkedIn
                    );
                    const lines = [
                      `DANH SÁCH CỬ TRI CHƯA BỎ PHIẾU (${selectedGroup} - ${uncheckedList.length} hộ):`,
                      ...uncheckedList.map(
                        (h, i) =>
                          `${i + 1}. ${h.headName} (Thẻ: ${h.code})${
                            h.residence ? ` - ${h.residence}` : ""
                          }`
                      ),
                    ];
                    void navigator.clipboard.writeText(lines.join("\n"));
                    setCopiedGroup(true);
                    setTimeout(() => setCopiedGroup(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  {copiedGroup ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Đã chép DS
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy DS đôn đốc
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const uncheckedList = households.filter(
                      (h) =>
                        normalizeGroupName(h.group, h.residence) ===
                          selectedGroup && !h.checkedIn
                    );
                    const rows = uncheckedList.map((h, i) => ({
                      STT: i + 1,
                      "Số thẻ": h.code,
                      "Họ và tên chủ hộ": h.headName,
                      "Tổ": h.group,
                      "Nơi cư trú": h.residence || h.group,
                      "Trạng thái": "Chưa bỏ phiếu",
                    }));
                    const ws = XLSX.utils.json_to_sheet(rows);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "ChuaBoPhieu");
                    XLSX.writeFile(
                      wb,
                      `don-doc-${selectedGroup
                        .toLowerCase()
                        .replace(/\s+/g, "-")}.xlsx`
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Xuất Excel chưa đi
                </button>
              </div>
            </div>

            <div className="border-b border-slate-100 px-5 py-2.5">
              <div className="relative">
                <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                  placeholder={`Tìm cử tri trong ${selectedGroup} (Tên / Số thẻ / STT)...`}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-3 py-2 text-center">STT</th>
                    <th className="px-3 py-2 text-center">Số thẻ</th>
                    <th className="px-3 py-2">Họ và tên đại diện hộ</th>
                    <th className="px-3 py-2">Nơi cư trú</th>
                    <th className="px-3 py-2 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedGroupVoters.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-center font-mono text-slate-500">
                        {h.stt}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-[#1D4ED8]">
                        {h.code}
                      </td>
                      <td className="px-3 py-2 font-bold text-slate-900">
                        {h.headName}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {h.residence || h.group}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {h.checkedIn ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            ✓ Đã bỏ phiếu
                            {h.checkedInAt &&
                              ` (${new Date(h.checkedInAt).toLocaleTimeString(
                                "vi-VN",
                                { hour: "2-digit", minute: "2-digit" }
                              )})`}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                            Chưa bỏ phiếu
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {selectedGroupVoters.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-xs text-slate-400"
                      >
                        Không có hộ gia đình nào trong mục này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
