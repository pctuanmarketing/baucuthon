"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  MonitorPlay,
  Plus,
  ShieldCheck,
  Users,
  Vote,
} from "lucide-react";
import * as XLSX from "xlsx";
import { ElectionState, VillageTenant } from "@/types/election";
import { computePositionResult } from "@/lib/election-rules";
import {
  createVillageTenant,
  loadElectionState,
  loadVillagesRegistry,
  setActiveVillageId,
} from "@/lib/storage";

interface VillageOverview {
  village: VillageTenant;
  state: ElectionState;
  totalHouseholds: number;
  attendingHouseholds: number;
  attendingPct: string;
  ttElected: string;
  bttndElected: string;
}

const PHASE_BADGE: Record<string, { label: string; cls: string }> = {
  chuan_bi: { label: "Chuẩn bị", cls: "bg-sky-100 text-sky-800" },
  dang_bo_phieu: {
    label: "Đang bỏ phiếu",
    cls: "bg-emerald-100 text-emerald-800",
  },
  dang_kiem_phieu: {
    label: "Đang kiểm phiếu",
    cls: "bg-amber-100 text-amber-800",
  },
  hoan_thanh: {
    label: "Hoàn thành",
    cls: "bg-indigo-100 text-indigo-800",
  },
};

export default function CommunePortalPage() {
  const router = useRouter();
  const [overviews, setOverviews] = useState<VillageOverview[]>([]);
  const [loading, setLoading] = useState(true);

  const [newName, setNewName] = useState("");
  const [newCommune, setNewCommune] = useState("Xã Hòa Tiến");
  const [newProvince, setNewProvince] = useState("Thành phố Đà Nẵng");
  const [creating, setCreating] = useState(false);

  const refreshAll = async () => {
    setLoading(true);
    const list = await loadVillagesRegistry();
    const loaded = await Promise.all(
      list.map(async (v) => {
        const st = await loadElectionState(v.id);
        const hasRoster = st.households.length > 0;
        const total = hasRoster
          ? st.households.length
          : st.config.totalHouseholds;
        const attending = hasRoster
          ? st.households.filter((h) => h.checkedIn).length
          : st.config.attendingHouseholds;
        const pct = total > 0 ? ((attending / total) * 100).toFixed(1) : "0.0";

        const ttRes = computePositionResult(
          "truong_thon",
          st.config,
          st.ballots.truong_thon,
          st.manualTally.truong_thon,
          st.tallyMode.truong_thon,
          st.households
        );
        const btRes = computePositionResult(
          "bttnd",
          st.config,
          st.ballots.bttnd,
          st.manualTally.bttnd,
          st.tallyMode.bttnd,
          st.households
        );

        const ttElected =
          ttRes.candidateResults
            .filter((c) => c.isElected)
            .map((c) => c.candidate.fullName)
            .join(", ") || "Chưa có kết quả";
        const bttndElected =
          btRes.candidateResults
            .filter((c) => c.isElected)
            .map((c) => c.candidate.fullName)
            .join(", ") || "Chưa có kết quả";

        return {
          village: v,
          state: st,
          totalHouseholds: total,
          attendingHouseholds: attending,
          attendingPct: pct,
          ttElected,
          bttndElected,
        };
      })
    );
    setOverviews(loaded);
    setLoading(false);
  };

  useEffect(() => {
    void refreshAll();
  }, []);

  const handleCreateVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || creating) return;
    setCreating(true);
    try {
      await createVillageTenant({
        name: newName.trim(),
        commune: newCommune.trim(),
        province: newProvince.trim(),
      });
      setNewName("");
      await refreshAll();
    } finally {
      setCreating(false);
    }
  };

  const handleExportCommuneExcel = () => {
    const rows = overviews.map((o, idx) => ({
      STT: idx + 1,
      "Đơn vị Thôn": o.village.name,
      "Xã / Phường": o.village.commune,
      "Tổng hộ (N)": o.totalHouseholds,
      "Hộ dự họp (M)": o.attendingHouseholds,
      "Tỷ lệ dự họp (%)": `${o.attendingPct}%`,
      "Giai đoạn": PHASE_BADGE[o.state.config.phase]?.label || o.state.config.phase,
      "Trưởng thôn trúng cử": o.ttElected,
      "Ban TTND trúng cử": o.bttndElected,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TongHopToanXa");
    XLSX.writeFile(wb, "tong-hop-bau-cu-toan-xa.xlsx");
  };

  const totalVillages = overviews.length;
  const totalAllHouseholds = overviews.reduce((s, o) => s + o.totalHouseholds, 0);
  const totalAllAttending = overviews.reduce(
    (s, o) => s + o.attendingHouseholds,
    0
  );
  const completedCount = overviews.filter(
    (o) => o.state.config.phase === "hoan_thanh" || o.state.config.systemLocked
  ).length;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F2C59]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-[#0F2C59] text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B91C1C] text-[#fef08a] ring-1 ring-[#CA8A04]/60">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-serif text-sm font-bold uppercase tracking-wide">
                Cổng Điều Hành &amp; Tổng Hợp Bầu Cử Cấp Xã
              </div>
              <div className="text-[11px] text-[#E0ECFA]/80">
                Quản lý đa thôn (Multi-Tenant) • Giám sát tiến độ &amp; kết quả
                toàn xã
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCommuneExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Xuất Excel toàn Xã
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              <Vote className="h-4 w-4" />
              Về trang Thôn
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-5">
        {/* Summary KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Tổng số thôn đang tổ chức
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#0F2C59]">
              {totalVillages} Thôn
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Tổng hộ gia đình toàn xã (N)
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#1D4ED8]">
              {totalAllHouseholds} hộ
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Tổng hộ đã dự họp (M)
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700">
              {totalAllAttending} hộ{" "}
              <span className="text-xs font-bold text-slate-500">
                (
                {totalAllHouseholds > 0
                  ? ((totalAllAttending / totalAllHouseholds) * 100).toFixed(1)
                  : "0.0"}
                %)
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Thôn đã hoàn thành / chốt
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#CA8A04]">
              {completedCount}/{totalVillages}
            </div>
          </div>
        </div>

        {/* Create New Village Form */}
        <form
          onSubmit={handleCreateVillage}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
            <Plus className="h-4 w-4 text-[#1D4ED8]" />
            Khởi tạo Đơn vị Thôn / Tổ dân phố mới
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Tên thôn (VD: Thôn Cẩm Nê)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              placeholder="Xã / Phường"
              value={newCommune}
              onChange={(e) => setNewCommune(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              placeholder="Tỉnh / Thành phố"
              value={newProvince}
              onChange={(e) => setNewProvince(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creating ? "Đang tạo..." : "Thêm Thôn mới"}
            </button>
          </div>
        </form>

        {/* Villages Overview Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
              <Users className="h-4 w-4 text-[#1D4ED8]" />
              Danh sách các Thôn &amp; Tiến độ Bầu cử ({overviews.length})
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Dữ liệu từng thôn được cô lập độc lập
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Đang tổng hợp dữ liệu các thôn...
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-4 py-3">Đơn vị Thôn</th>
                    <th className="px-4 py-3 text-center">Dự họp (M/N)</th>
                    <th className="px-4 py-3 text-center">Giai đoạn</th>
                    <th className="px-4 py-3">Trưởng thôn trúng cử</th>
                    <th className="px-4 py-3">Ban TTND trúng cử</th>
                    <th className="px-4 py-3 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overviews.map((item) => {
                    const phase =
                      PHASE_BADGE[item.state.config.phase] ??
                      PHASE_BADGE.chuan_bi;
                    return (
                      <tr
                        key={item.village.id}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3">
                          <div className="font-extrabold text-[#0F2C59]">
                            {item.village.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.village.commune} • {item.village.province}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                          {item.attendingHouseholds}/{item.totalHouseholds} (
                          {item.attendingPct}%)
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${phase.cls}`}
                          >
                            {item.state.config.systemLocked ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {phase.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {item.ttElected}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {item.bttndElected}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveVillageId(item.village.id);
                                router.push("/");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-800"
                            >
                              Vào thôn
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            <a
                              href={`/present?village=${encodeURIComponent(
                                item.village.id
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                            >
                              <MonitorPlay className="h-3 w-3" />
                              Chiếu
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
