"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  MapPin,
  MonitorPlay,
  ShieldCheck,
  Users,
} from "lucide-react";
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
  const groupStats = useMemo(() => {
    const map = new Map<string, { total: number; checkedIn: number }>();
    for (const h of households) {
      const g = h.group || "Khác";
      const cur = map.get(g) ?? { total: 0, checkedIn: 0 };
      cur.total += 1;
      if (h.checkedIn) cur.checkedIn += 1;
      map.set(g, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0], "vi"))
      .map(([name, stats]) => ({
        name,
        ...stats,
        pct:
          stats.total > 0
            ? Math.round((stats.checkedIn / stats.total) * 100)
            : 0,
      }));
  }, [households]);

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
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                <MapPin className="h-4 w-4 text-blue-600" />
                Tỷ lệ tham dự theo từng Tổ dân cư
              </h3>
              <button
                type="button"
                onClick={() => onNavigate("households")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
              >
                Điểm danh hộ <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {groupStats.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {groupStats.map((g) => (
                  <div
                    key={g.name}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>{g.name}</span>
                      <span className="text-blue-700">
                        {g.checkedIn}/{g.total} ({g.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${g.pct}%` }}
                      />
                    </div>
                  </div>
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

      {/* Layer 4: Live Election Overview for 2 Positions */}
      <div className="grid gap-5 md:grid-cols-2">
        {[
          {
            key: "truong_thon",
            title: "Bầu Trưởng thôn / Tổ trưởng TDP",
            accent: "border-blue-200 bg-blue-50/30",
            result: ttResult,
          },
          {
            key: "bttnd",
            title: "Bầu Thành viên Ban Thanh tra nhân dân",
            accent: "border-purple-200 bg-purple-50/30",
            result: bttndResult,
          },
        ].map(({ key, title, accent, result }) => {
          const badge = OUTCOME_BADGE[result.status];
          const leader = result.candidateResults[0];
          return (
            <div
              key={key}
              className={`rounded-2xl border p-5 shadow-sm ${accent} bg-white`}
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
                    <strong>≥ {result.requiredMinVotes} phiếu</strong>
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}
                >
                  {badge.label}
                </span>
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

              {leader ? (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs">
                  <span className="text-slate-600">
                    Dẫn đầu:{" "}
                    <strong className="uppercase text-slate-900">
                      {leader.candidate.fullName}
                    </strong>
                  </span>
                  <span className="font-extrabold text-blue-700">
                    {leader.votes} phiếu ({leader.percentage}%)
                  </span>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 py-2 text-center text-xs text-slate-400">
                  Chưa có ứng cử viên
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
