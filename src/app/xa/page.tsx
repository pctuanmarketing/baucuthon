"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  MonitorPlay,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import * as XLSX from "xlsx";
import { ElectionState, SystemUser, VillageTenant } from "@/types/election";
import {
  checkMeetingQuorum,
  computePositionResult,
} from "@/lib/election-rules";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createVillageTenant,
  deleteVillageTenant,
  loadCommuneSession,
  loadElectionState,
  loadVillagesRegistry,
  provisionVillageAdmin,
  saveCommuneSession,
  saveElectionState,
  setActiveVillageId,
  updateVillageTenant,
} from "@/lib/storage";

interface VillageOverview {
  village: VillageTenant;
  state: ElectionState;
  totalHouseholds: number;
  attendingHouseholds: number;
  attendingPct: string;
  quorumValid: boolean;
  ttResult: ReturnType<typeof computePositionResult>;
  bttndResult: ReturnType<typeof computePositionResult>;
  ttElected: string;
  bttndElected: string;
  admins: SystemUser[];
}

const PHASE_BADGE: Record<string, { label: string; cls: string }> = {
  chuan_bi: { label: "1. Chuẩn bị", cls: "bg-sky-100 text-sky-800" },
  dang_bo_phieu: {
    label: "2. Đang bỏ phiếu",
    cls: "bg-emerald-100 text-emerald-800",
  },
  dang_kiem_phieu: {
    label: "3. Đang kiểm phiếu",
    cls: "bg-amber-100 text-amber-800",
  },
  hoan_thanh: {
    label: "4. Hoàn thành",
    cls: "bg-indigo-100 text-indigo-800",
  },
};

export default function CommunePortalPage() {
  const router = useRouter();
  const [communeUser, setCommuneUser] = useState<SystemUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [overviews, setOverviews] = useState<VillageOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedView, setSelectedView] = useState<"all" | string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create Village Form
  const [newName, setNewName] = useState("");
  const [newCommune, setNewCommune] = useState("Xã Hòa Tiến");
  const [newProvince, setNewProvince] = useState("Thành phố Đà Nẵng");
  const [creating, setCreating] = useState(false);

  // Edit Village Modal
  const [editingVillage, setEditingVillage] = useState<VillageTenant | null>(
    null
  );
  const [editDraft, setEditDraft] = useState({
    name: "",
    code: "",
    slug: "",
    commune: "",
    province: "",
    status: "active" as "active" | "archived",
  });

  // Delete Village Modal
  const [deletingVillage, setDeletingVillage] = useState<VillageTenant | null>(
    null
  );

  // Provision Admin Modal
  const [adminTargetVillage, setAdminTargetVillage] =
    useState<VillageOverview | null>(null);
  const [syncingBttnd, setSyncingBttnd] = useState(false);
  const [syncBttndMsg, setSyncBttndMsg] = useState<string | null>(null);
  const [sourceBttndVillageId, setSourceBttndVillageId] = useState<string>("");
  const [adminDraft, setAdminDraft] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  const refreshAll = async () => {
    setLoading(true);
    const list = await loadVillagesRegistry();
    const loaded = await Promise.all(
      list.map(async (v) => {
        const st = await loadElectionState(v.id);
        const useRoster = st.households.length > 0 || st.config.syncFromRoster;
        const total = useRoster
          ? st.households.length
          : st.config.totalHouseholds;
        const attending = useRoster
          ? st.households.filter((h) => h.checkedIn).length
          : st.config.attendingHouseholds;
        const pct = total > 0 ? ((attending / total) * 100).toFixed(1) : "0.0";
        const quorum = checkMeetingQuorum(total, attending);

        const ttResult = computePositionResult(
          "truong_thon",
          st.config,
          st.ballots.truong_thon,
          st.manualTally.truong_thon,
          st.tallyMode.truong_thon,
          st.households
        );
        const bttndResult = computePositionResult(
          "bttnd",
          st.config,
          st.ballots.bttnd,
          st.manualTally.bttnd,
          st.tallyMode.bttnd,
          st.households
        );

        const ttElected =
          ttResult.candidateResults
            .filter((c) => c.isElected)
            .map((c) => c.candidate.fullName)
            .join(", ") || "Chưa có kết quả";
        const bttndElected =
          bttndResult.candidateResults
            .filter((c) => c.isElected)
            .map((c) => c.candidate.fullName)
            .join(", ") || "Chưa có kết quả";

        const admins = (st.config.systemUsers ?? []).filter(
          (u) => u.role === "ADMIN" && u.status === "active"
        );

        return {
          village: v,
          state: st,
          totalHouseholds: total,
          attendingHouseholds: attending,
          attendingPct: pct,
          quorumValid: quorum.isValid,
          ttResult,
          bttndResult,
          ttElected,
          bttndElected,
          admins,
        };
      })
    );
    setOverviews(loaded);
    setLoading(false);
  };

  useEffect(() => {
    async function verifySession() {
      if (isSupabaseConfigured()) {
        try {
          const res = await fetch("/api/auth/me", { cache: "no-store" });
          const json = (await res.json()) as {
            authenticated?: boolean;
            user?: SystemUser | null;
          };
          if (json.authenticated && json.user?.role === "SUPER_ADMIN") {
            saveCommuneSession(json.user);
            setCommuneUser(json.user);
            setAuthChecked(true);
            void refreshAll();
            return;
          }
          saveCommuneSession(null);
          setCommuneUser(null);
          setAuthChecked(true);
          return;
        } catch {
          saveCommuneSession(null);
          setCommuneUser(null);
          setAuthChecked(true);
          return;
        }
      }

      const sess = loadCommuneSession();
      if (sess && sess.email?.toLowerCase() === "xahoatien@hoatien.gov.vn") {
        saveCommuneSession(null);
        setCommuneUser(null);
        setAuthChecked(true);
        return;
      }
      setCommuneUser(sess);
      setAuthChecked(true);
      if (sess && sess.role === "SUPER_ADMIN") {
        void refreshAll();
      }
    }

    void verifySession();
  }, []);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
        Đang kiểm tra phiên đăng nhập Cấp Xã...
      </div>
    );
  }

  if (!communeUser || communeUser.role !== "SUPER_ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] p-5 text-[#0F2C59]">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F2C59] text-[#fef08a]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-lg font-bold uppercase">
            Cổng Điều Hành Cấp Xã (/xa)
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Khu vực này chỉ dành cho tài khoản{" "}
            <strong>Quản trị Cấp Xã (SUPER_ADMIN)</strong> đã đăng nhập tại
            Trang chủ.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-extrabold uppercase text-white hover:bg-blue-800"
          >
            Đăng nhập tại Trang chủ
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || creating) return;
    setCreating(true);
    try {
      const created = await createVillageTenant({
        name: newName.trim(),
        commune: newCommune.trim(),
        province: newProvince.trim(),
      });
      setNewName("");
      await refreshAll();
      setSelectedView(created.id);
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (v: VillageTenant) => {
    setEditingVillage(v);
    setEditDraft({
      name: v.name,
      code: v.code,
      slug: v.slug,
      commune: v.commune,
      province: v.province,
      status: v.status,
    });
  };

  const handleSaveEditVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVillage || !editDraft.name.trim()) return;
    await updateVillageTenant(editingVillage.id, editDraft);
    setEditingVillage(null);
    await refreshAll();
  };

  const handleConfirmDeleteVillage = async () => {
    if (!deletingVillage) return;
    const deletedId = deletingVillage.id;
    await deleteVillageTenant(deletedId);
    setDeletingVillage(null);
    if (selectedView === deletedId) {
      setSelectedView("all");
    }
    await refreshAll();
  };

  const openAdminModal = (ov: VillageOverview) => {
    setAdminTargetVillage(ov);
    setAdminDraft({ fullName: "", email: "", phone: "", password: "" });
    setAdminMsg(null);
  };

  const handleSaveVillageAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminTargetVillage) return;
    if (adminDraft.password.length < 6) {
      setAdminMsg("Mật khẩu phải có tối thiểu 6 ký tự.");
      return;
    }
    setAdminMsg(null);
    try {
      await provisionVillageAdmin(adminTargetVillage.village.id, adminDraft);
      setAdminMsg(
        `Đã cấp tài khoản ADMIN (${adminDraft.email.toLowerCase()}) cho ${adminTargetVillage.village.name}.`
      );
      setAdminDraft({ fullName: "", email: "", phone: "", password: "" });
      await refreshAll();
    } catch (err) {
      setAdminMsg(
        `Lỗi cấp tài khoản: ${
          err instanceof Error ? err.message : "Không thể lưu tài khoản"
        }`
      );
    }
  };

  const handleExportCommuneExcel = () => {
    const rows = overviews.map((o, idx) => ({
      STT: idx + 1,
      "Đơn vị Thôn": o.village.name,
      "Link Thôn": `${origin}/thon/${o.village.slug}`,
      "Tổng hộ (N)": o.totalHouseholds,
      "Hộ dự họp (M)": o.attendingHouseholds,
      "Tỷ lệ dự họp (%)": `${o.attendingPct}%`,
      "Đạt >50% họp": o.quorumValid ? "Đạt" : "Chưa đạt",
      "Phiếu TT đã kiểm": o.ttResult.collectedBallots,
      "Phiếu BTTND đã kiểm": o.bttndResult.collectedBallots,
      "Giai đoạn":
        PHASE_BADGE[o.state.config.phase]?.label || o.state.config.phase,
      "Trưởng thôn trúng cử": o.ttElected,
      "Ban TTND trúng cử": o.bttndElected,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TongHopToanXa");
    XLSX.writeFile(wb, "tong-hop-bau-cu-toan-xa.xlsx");
  };

  // Aggregate commune totals
  const totalVillages = overviews.length;
  const totalAllHouseholds = overviews.reduce((s, o) => s + o.totalHouseholds, 0);
  const totalAllAttending = overviews.reduce(
    (s, o) => s + o.attendingHouseholds,
    0
  );
  const overallAttendingPct =
    totalAllHouseholds > 0
      ? ((totalAllAttending / totalAllHouseholds) * 100).toFixed(1)
      : "0.0";
  const quorumReachedCount = overviews.filter((o) => o.quorumValid).length;
  const completedCount = overviews.filter(
    (o) => o.state.config.phase === "hoan_thanh" || o.state.config.systemLocked
  ).length;
  const totalBallotsChecked = overviews.reduce(
    (s, o) => s + o.ttResult.collectedBallots + o.bttndResult.collectedBallots,
    0
  );

  const activeOverview =
    selectedView === "all"
      ? null
      : overviews.find((o) => o.village.id === selectedView) ?? null;

  const communeBttndRequiredMin =
    totalAllHouseholds > 0 ? Math.floor(totalAllHouseholds / 2) + 1 : 1;

  const communeBttndAggregate = (() => {
    const map = new Map<
      string,
      {
        fullName: string;
        residence: string;
        votes: number;
        disagreedVotes: number;
        villagesCount: number;
      }
    >();
    for (const o of overviews) {
      for (const item of o.bttndResult.candidateResults) {
        const key = item.candidate.fullName.trim().toLowerCase();
        const cur = map.get(key) ?? {
          fullName: item.candidate.fullName,
          residence: item.candidate.residence,
          votes: 0,
          disagreedVotes: 0,
          villagesCount: 0,
        };
        cur.votes += item.votes;
        cur.disagreedVotes += item.disagreedVotes ?? 0;
        cur.villagesCount += 1;
        map.set(key, cur);
      }
    }
    return Array.from(map.values())
      .map((row) => {
        const pct =
          totalAllHouseholds > 0
            ? Number(((row.votes / totalAllHouseholds) * 100).toFixed(2))
            : 0;
        const disagreedPct =
          totalAllHouseholds > 0
            ? Number(
                ((row.disagreedVotes / totalAllHouseholds) * 100).toFixed(2)
              )
            : 0;
        return {
          ...row,
          pct,
          disagreedPct,
          isElected:
            totalAllHouseholds > 0 && row.votes >= communeBttndRequiredMin,
        };
      })
      .sort((a, b) => b.votes - a.votes);
  })();

  const handleSyncBttndCandidates = async () => {
    const fallbackSource =
      overviews.find(
        (o) => o.state.config.positions.bttnd.candidates.length >= 15
      ) ?? overviews[0];
    const source =
      overviews.find((o) => o.village.id === sourceBttndVillageId) ??
      fallbackSource;
    if (!source) return;
    const sourceCfg = source.state.config.positions.bttnd;
    if (sourceCfg.candidates.length === 0) {
      setSyncBttndMsg("Thôn nguồn chưa có ứng cử viên Ban TTND nào.");
      return;
    }
    setSyncingBttnd(true);
    setSyncBttndMsg(null);
    try {
      for (const target of overviews) {
        if (target.village.id === source.village.id) continue;
        await saveElectionState(
          {
            ...target.state,
            config: {
              ...target.state.config,
              positions: {
                ...target.state.config.positions,
                bttnd: {
                  ...target.state.config.positions.bttnd,
                  quota: Math.max(
                    sourceCfg.quota,
                    sourceCfg.candidates.length
                  ),
                  candidates: sourceCfg.candidates.map((c) => ({ ...c })),
                },
              },
            },
          },
          target.village.id
        );
      }
      await refreshAll();
      setSyncBttndMsg(
        `Đã đồng bộ ${sourceCfg.candidates.length} ứng cử viên Ban TTND từ ${source.village.name} xuống toàn bộ ${overviews.length} thôn.`
      );
    } catch (err) {
      setSyncBttndMsg(
        err instanceof Error ? err.message : "Lỗi đồng bộ danh sách BTTND."
      );
    } finally {
      setSyncingBttnd(false);
    }
  };

  const handleExportCommuneBttndExcel = () => {
    const rows = communeBttndAggregate.map((r, idx) => ({
      STT: idx + 1,
      "Họ và tên": r.fullName,
      "Đơn vị / Thôn": r.residence,
      "Phiếu Đồng ý (Toàn xã)": r.votes,
      "Tỷ lệ Đồng ý (%)": r.pct,
      "Phiếu Không đồng ý": r.disagreedVotes,
      "Tỷ lệ Không ĐY (%)": r.disagreedPct,
      "Kết quả (>50% toàn xã)": r.isElected ? "TRÚNG CỬ" : "Chưa đạt",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TongHop_BTTND_Xa");
    XLSX.writeFile(wb, "Tong-hop-Ban-TTND-Toan-Xa.xlsx");
  };

  return (
    <div className="flex min-h-screen bg-[#F4F6F9] text-[#0F2C59]">
      {/* Left Menubar (Sidebar) */}
      <aside
        className={`${
          sidebarOpen ? "w-72" : "w-[76px]"
        } sticky top-0 flex h-screen shrink-0 flex-col border-r border-[#0a1e3f] bg-[#0F2C59] text-slate-200 transition-all duration-200`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B91C1C] text-[#fef08a] ring-1 ring-[#CA8A04]/60">
              <Building2 className="h-5 w-5" />
            </div>
            {sidebarOpen && (
              <div className="min-w-0">
                <div className="truncate font-serif text-[13px] font-bold tracking-wide text-white">
                  ĐIỀU HÀNH CẤP XÃ
                </div>
                <div className="truncate text-[11px] text-[#E0ECFA]/80">
                  SUPER_ADMIN • Đa Thôn
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title={sidebarOpen ? "Thu gọn menubar" : "Mở rộng menubar"}
          >
            {sidebarOpen ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation: All-Commune Dashboard + Dynamic Village List */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div>
            {sidebarOpen && (
              <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Tổng hợp toàn Xã
              </div>
            )}
            <button
              type="button"
              onClick={() => setSelectedView("all")}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                selectedView === "all"
                  ? "bg-[#1D4ED8] text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                {sidebarOpen && (
                  <span className="truncate">Dashboard Tổng ({totalVillages} thôn)</span>
                )}
              </span>
            </button>
          </div>

          <div>
            {sidebarOpen && (
              <div className="mb-1.5 flex items-center justify-between px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>Đơn vị Thôn ({overviews.length})</span>
                <span>M/N</span>
              </div>
            )}
            <div className="space-y-1">
              {overviews.map((item) => {
                const isActive = selectedView === item.village.id;
                return (
                  <button
                    key={item.village.id}
                    type="button"
                    onClick={() => setSelectedView(item.village.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                      isActive
                        ? "bg-blue-600/30 text-white ring-1 ring-blue-400/60"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <MapPin
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-[#fef08a]" : "text-sky-400"
                        }`}
                      />
                      {sidebarOpen && (
                        <span className="truncate">{item.village.name}</span>
                      )}
                    </span>
                    {sidebarOpen && (
                      <span
                        className={`ml-2 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          item.quorumValid
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {item.attendingHouseholds}/{item.totalHouseholds}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-white/10 p-3">
          {sidebarOpen ? (
            <div className="space-y-2">
              <div className="rounded-xl bg-slate-900/70 px-3 py-2 text-[11px]">
                <div className="truncate font-bold text-white">
                  {communeUser.fullName}
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {communeUser.email}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] leading-relaxed text-slate-300">
                <div className="font-bold text-[#fef08a]">
                  Tác giả: Phạm Công Tuân
                </div>
                <div>pctuanit@gmail.com</div>
                <div className="font-mono">ĐT: 0916199945</div>
              </div>
            </div>
          ) : (
            <ShieldCheck className="mx-auto h-4 w-4 text-emerald-400" />
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5">
          <div className="min-w-0">
            <h1 className="truncate font-serif text-base font-bold uppercase text-[#0F2C59]">
              {activeOverview
                ? `Giám sát Bầu cử — ${activeOverview.village.name}`
                : "Dashboard Tổng Hợp Bầu Cử Toàn Xã"}
            </h1>
            <p className="truncate text-[11px] text-slate-500">
              {activeOverview
                ? `Mã: ${activeOverview.village.code} • ${activeOverview.village.commune} • Đường dẫn: /thon/${activeOverview.village.slug}`
                : `Theo dõi tiến độ ${totalVillages} thôn, quản lý đơn vị & cấp tài khoản ADMIN từng thôn`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              title="Cập nhật lại số liệu từ các thôn"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
            <button
              type="button"
              onClick={handleExportCommuneExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden sm:inline">Xuất Excel toàn Xã</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void fetch("/api/auth/logout", { method: "POST" });
                saveCommuneSession(null);
                router.push("/");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-bold text-white hover:bg-red-800"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-5">
          {activeOverview ? (
            /* ================================================================
             * PER-VILLAGE DASHBOARD VIEW (when clicking a village on menubar)
             * ================================================================ */
            <>
              {/* Village Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-bold text-[#0F2C59]">
                      {activeOverview.village.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        (
                          PHASE_BADGE[activeOverview.state.config.phase] ??
                          PHASE_BADGE.chuan_bi
                        ).cls
                      }`}
                    >
                      {activeOverview.state.config.systemLocked ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {
                        (
                          PHASE_BADGE[activeOverview.state.config.phase] ??
                          PHASE_BADGE.chuan_bi
                        ).label
                      }
                    </span>
                    {activeOverview.state.config.systemLocked && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                        ĐÃ KHÓA CHỐT
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span>
                      Link riêng:{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-[#1D4ED8]">
                        /thon/{activeOverview.village.slug}
                      </code>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          `v-${activeOverview.village.id}`,
                          `${origin}/thon/${activeOverview.village.slug}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedId === `v-${activeOverview.village.id}` ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Đã chép link
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Link Thôn
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAdminModal(activeOverview)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-[#1D4ED8] hover:bg-sky-100"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Cấp / Đổi TK ADMIN
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(activeOverview.village)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Sửa Thôn
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingVillage(activeOverview.village)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa Thôn
                  </button>
                  <a
                    href={`/present?village=${encodeURIComponent(
                      activeOverview.village.slug
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#CA8A04] px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" />
                    Trình chiếu
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveVillageId(activeOverview.village.id);
                      router.push(`/thon/${activeOverview.village.slug}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    Mở Thôn
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* 4 Village KPI Cards */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Tổng đại diện hộ (N)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#0F2C59]">
                    {activeOverview.totalHouseholds} hộ
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Địa điểm: {activeOverview.state.config.location || "—"}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Hộ dự họp / bỏ phiếu (M)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                    {activeOverview.attendingHouseholds}{" "}
                    <span className="text-sm font-bold text-slate-500">
                      ({activeOverview.attendingPct}%)
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-[11px] font-bold ${
                      activeOverview.quorumValid
                        ? "text-emerald-600"
                        : "text-amber-600"
                    }`}
                  >
                    {activeOverview.quorumValid
                      ? "✓ Đạt điều kiện họp (>50%)"
                      : "⚠ Chưa đủ >50% hộ dự họp"}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Kiểm phiếu Trưởng thôn
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#1D4ED8]">
                    {activeOverview.ttResult.collectedBallots}/
                    {activeOverview.ttResult.issuedBallots} phiếu
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Hợp lệ: {activeOverview.ttResult.validBallots} • Không HL:{" "}
                    {activeOverview.ttResult.invalidBallots}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Kiểm phiếu Ban TTND
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#CA8A04]">
                    {activeOverview.bttndResult.collectedBallots}/
                    {activeOverview.bttndResult.issuedBallots} phiếu
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Hợp lệ: {activeOverview.bttndResult.validBallots} • Không HL:{" "}
                    {activeOverview.bttndResult.invalidBallots}
                  </div>
                </div>
              </div>

              {/* 2-Column Detailed Results for Selected Village */}
              <div className="grid gap-5 lg:grid-cols-2">
                {(
                  [
                    {
                      title: "Kết quả bầu Trưởng thôn (Ngưỡng >50% theo N)",
                      res: activeOverview.ttResult,
                    },
                    {
                      title:
                        "Kết quả bầu Ban Thanh tra nhân dân (Ngưỡng >50% theo M)",
                      res: activeOverview.bttndResult,
                    },
                  ] as const
                ).map((block) => (
                  <div
                    key={block.title}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
                        <Trophy className="h-4 w-4 text-[#CA8A04]" />
                        {block.title}
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-500">
                        Đạt từ {block.res.requiredMinVotes}/
                        {block.res.denominator} phiếu
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                            <th className="px-3 py-2.5 text-center">Hạng</th>
                            <th className="px-3 py-2.5">Ứng cử viên</th>
                            <th className="px-3 py-2.5 text-center">Phiếu</th>
                            <th className="px-3 py-2.5 text-center">Tỷ lệ</th>
                            <th className="px-3 py-2.5 text-center">Kết quả</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {block.res.candidateResults.map((c) => (
                            <tr key={c.candidate.id}>
                              <td className="px-3 py-2.5 text-center font-bold">
                                {c.rank}
                              </td>
                              <td className="px-3 py-2.5 font-extrabold uppercase text-[#0F2C59]">
                                {c.candidate.fullName}
                              </td>
                              <td className="px-3 py-2.5 text-center font-bold">
                                {c.votes}
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                {c.percentage}%
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                {c.isElected ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                    <Award className="h-3 w-3" />
                                    Trúng cử
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    Chưa đạt
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                          {block.res.candidateResults.length === 0 && (
                            <tr>
                              <td
                                colSpan={5}
                                className="py-6 text-center text-xs text-slate-400"
                              >
                                Thôn chưa nhập danh sách ứng cử viên.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>

              {/* Committee & Village ADMIN Accounts Card */}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
                    <ClipboardCheck className="h-4 w-4 text-[#1D4ED8]" />
                    Nhân sự Tổ bầu cử &amp; Chứng kiến
                  </h3>
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div>
                      <strong>Tổ trưởng:</strong>{" "}
                      {activeOverview.state.config.headOfCommittee || "—"}
                    </div>
                    <div>
                      <strong>Thư ký:</strong>{" "}
                      {activeOverview.state.config.secretary || "—"}
                    </div>
                    <div>
                      <strong>Thành viên kiểm phiếu:</strong>{" "}
                      {activeOverview.state.config.tallyMembers
                        .filter((m) => m.trim())
                        .join(", ") || "—"}
                    </div>
                    <div>
                      <strong>Đại diện hộ chứng kiến:</strong>{" "}
                      {activeOverview.state.config.witnesses
                        .filter((w) => w.trim())
                        .join(", ") || "—"}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
                      <KeyRound className="h-4 w-4 text-[#1D4ED8]" />
                      Tài khoản Quản trị Thôn (ADMIN)
                    </h3>
                    <button
                      type="button"
                      onClick={() => openAdminModal(activeOverview)}
                      className="rounded-lg bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-800"
                    >
                      + Cấp / Đổi TK
                    </button>
                  </div>
                  {activeOverview.admins.length === 0 ? (
                    <div className="text-xs text-slate-400">
                      Chưa cấp tài khoản ADMIN cho thôn này.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activeOverview.admins.map((adm) => (
                        <div
                          key={adm.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#0F2C59]">
                              {adm.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {adm.email} • {adm.phone || "Chưa có SĐT"}
                            </div>
                          </div>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Đang hoạt động
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* ================================================================
             * ALL-COMMUNE AGGREGATE DASHBOARD VIEW
             * ================================================================ */
            <>
              {/* Summary KPIs */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Tổng số thôn
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#0F2C59]">
                    {totalVillages} Thôn
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Tổng hộ toàn xã (N)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#1D4ED8]">
                    {totalAllHouseholds} hộ
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Tổng hộ dự họp (M)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                    {totalAllAttending}{" "}
                    <span className="text-xs font-bold text-slate-500">
                      ({overallAttendingPct}%)
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Thôn đạt &gt;50% họp
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-teal-700">
                    {quorumReachedCount}/{totalVillages}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Hoàn thành / Tổng phiếu
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#CA8A04]">
                    {completedCount}/{totalVillages}{" "}
                    <span className="text-xs font-bold text-slate-500">
                      ({totalBallotsChecked} phiếu)
                    </span>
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
                  Thêm Đơn vị Thôn / Tổ dân phố mới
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
                    {creating ? "Đang tạo..." : "Thêm Thôn & Tạo Link"}
                  </button>
                </div>
              </form>

              {/* Villages Overview Table */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
                    <Users className="h-4 w-4 text-[#1D4ED8]" />
                    Tổng hợp các Thôn (Bấm vào tên Thôn hoặc trên Menubar để xem
                    chi tiết)
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Dữ liệu từng thôn độc lập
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
                          <th className="px-4 py-3">Link riêng Thôn</th>
                          <th className="px-4 py-3">TK ADMIN Thôn</th>
                          <th className="px-4 py-3 text-center">Dự họp (M/N)</th>
                          <th className="px-4 py-3 text-center">Giai đoạn</th>
                          <th className="px-4 py-3 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {overviews.map((item) => {
                          const phase =
                            PHASE_BADGE[item.state.config.phase] ??
                            PHASE_BADGE.chuan_bi;
                          const villagePath = `/thon/${item.village.slug}`;
                          const villageFullUrl = `${origin}${villagePath}`;
                          const presentFullUrl = `${origin}/present?village=${encodeURIComponent(
                            item.village.slug
                          )}`;

                          return (
                            <tr
                              key={item.village.id}
                              className="hover:bg-slate-50/70"
                            >
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedView(item.village.id)
                                  }
                                  className="text-left font-extrabold text-[#1D4ED8] hover:underline"
                                >
                                  {item.village.name}
                                </button>
                                <div className="text-[11px] text-slate-500">
                                  Mã: {item.village.code} • {item.village.commune}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                                    {villagePath}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(
                                        `v-${item.village.id}`,
                                        villageFullUrl
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                                  >
                                    {copiedId === `v-${item.village.id}` ? (
                                      <>
                                        <Check className="h-3 w-3 text-emerald-600" />
                                        Đã chép
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        Copy
                                      </>
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="space-y-1">
                                  {item.admins.map((adm) => (
                                    <div
                                      key={adm.id}
                                      className="text-[11px] text-slate-700"
                                    >
                                      <strong>{adm.fullName}</strong>{" "}
                                      <span className="text-slate-500">
                                        ({adm.email})
                                      </span>
                                    </div>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => openAdminModal(item)}
                                    className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] hover:bg-sky-100"
                                  >
                                    <KeyRound className="h-3 w-3" />
                                    Cấp / Đổi TK ADMIN
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                                {item.attendingHouseholds}/{item.totalHouseholds}{" "}
                                ({item.attendingPct}%)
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
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedView(item.village.id)
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                                  >
                                    Chi tiết
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveVillageId(item.village.id);
                                      router.push(villagePath);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-800"
                                  >
                                    Mở
                                    <ArrowRight className="h-3 w-3" />
                                  </button>
                                  <a
                                    href={presentFullUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                                    title="Mở màn hình trình chiếu"
                                  >
                                    <MonitorPlay className="h-3.5 w-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item.village)}
                                    className="rounded-lg border border-sky-200 p-1.5 text-sky-700 hover:bg-sky-50"
                                    title="Sửa thông tin Thôn"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeletingVillage(item.village)
                                    }
                                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                                    title="Xóa Thôn"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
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

              {/* Commune-wide Ban Thanh tra nhan dan Aggregation (Phụ lục 1 - Bước 3) */}
              <div className="rounded-2xl border border-purple-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase text-slate-900">
                      <Trophy className="h-4 w-4 text-purple-600" />
                      Tổng hợp Kết quả Bầu Ban Thanh tra nhân dân Toàn Xã
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Cộng dồn từ {overviews.length} thôn • Tổng đại diện hộ
                      toàn xã: <strong>{totalAllHouseholds}</strong> hộ • Ngưỡng
                      trúng cử (&gt;50% toàn xã):{" "}
                      <strong className="text-purple-700">
                        ≥ {communeBttndRequiredMin} phiếu
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={sourceBttndVillageId}
                      onChange={(e) => setSourceBttndVillageId(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <option value="">Chọn thôn nguồn danh sách 15 người...</option>
                      {overviews.map((o) => (
                        <option key={o.village.id} value={o.village.id}>
                          {o.village.name} (
                          {o.state.config.positions.bttnd.candidates.length} ứng
                          viên)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={syncingBttnd || overviews.length < 2}
                      onClick={handleSyncBttndCandidates}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-800 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          syncingBttnd ? "animate-spin" : ""
                        }`}
                      />
                      Đồng bộ DS BTTND xuống các Thôn
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCommuneBttndExcel}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                      Xuất Excel Toàn Xã
                    </button>
                  </div>
                </div>

                {syncBttndMsg && (
                  <div className="mb-3 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-semibold text-purple-900">
                    {syncBttndMsg}
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                        <th className="px-3 py-2.5 text-center">Hạng</th>
                        <th className="px-3 py-2.5">Họ và tên ứng cử viên</th>
                        <th className="px-3 py-2.5">Thôn / Đơn vị</th>
                        <th className="px-3 py-2.5 text-center">Số thôn báo</th>
                        <th className="px-3 py-2.5 text-center text-emerald-700">
                          Phiếu Đồng ý
                        </th>
                        <th className="px-3 py-2.5 text-center text-rose-700">
                          Không đồng ý
                        </th>
                        <th className="px-3 py-2.5 text-center">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {communeBttndAggregate.map((row, idx) => (
                        <tr key={row.fullName + idx} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-500">
                            #{idx + 1}
                          </td>
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            {row.fullName}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {row.residence}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                            {row.villagesCount}/{overviews.length}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-extrabold text-emerald-700">
                            {row.votes}{" "}
                            <span className="text-[10px] font-semibold">
                              ({row.pct}%)
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold text-rose-700">
                            {row.disagreedVotes}{" "}
                            <span className="text-[10px] font-semibold">
                              ({row.disagreedPct}%)
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {row.isElected ? (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                Trúng cử
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                                Chưa đạt
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {communeBttndAggregate.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-slate-400"
                          >
                            Chưa có dữ liệu ứng cử viên Ban TTND từ các thôn.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Edit Village Modal */}
      {editingVillage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEditVillage}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F2C59]">
                Cập nhật thông tin Thôn
              </h3>
              <button
                type="button"
                onClick={() => setEditingVillage(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Tên Thôn / Tổ dân phố *
                </label>
                <input
                  type="text"
                  required
                  value={editDraft.name}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Mã Thôn
                  </label>
                  <input
                    type="text"
                    value={editDraft.code}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, code: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Đường dẫn (/thon/...)
                  </label>
                  <input
                    type="text"
                    value={editDraft.slug}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, slug: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Xã / Phường
                  </label>
                  <input
                    type="text"
                    value={editDraft.commune}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, commune: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Tỉnh / Thành phố
                  </label>
                  <input
                    type="text"
                    value={editDraft.province}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, province: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingVillage(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingVillage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-rose-700">
              Xác nhận xóa đơn vị {deletingVillage.name}?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Thao tác này sẽ xóa đơn vị Thôn{" "}
              <strong>{deletingVillage.name}</strong> và toàn bộ dữ liệu bầu cử
              của thôn đó. Vui lòng chắc chắn trước khi tiếp tục.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingVillage(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteVillage()}
                className="rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white hover:bg-red-800"
              >
                Xóa vĩnh viễn Thôn này
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Provision Village ADMIN Modal */}
      {adminTargetVillage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveVillageAdmin}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F2C59]">
                  Cấp tài khoản ADMIN — {adminTargetVillage.village.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tài khoản quản trị cao nhất dùng để đăng nhập vào /thon/
                  {adminTargetVillage.village.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminTargetVillage(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {adminTargetVillage.admins.length > 0 && (
              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="mb-1 font-bold text-slate-700">
                  Tài khoản ADMIN hiện tại:
                </div>
                {adminTargetVillage.admins.map((a) => (
                  <div key={a.id} className="text-slate-600">
                    • <strong>{a.fullName}</strong> ({a.email})
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Họ và tên Tổ trưởng / Admin Thôn *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: Nguyễn Văn A"
                  value={adminDraft.fullName}
                  onChange={(e) =>
                    setAdminDraft({ ...adminDraft, fullName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Email đăng nhập *
                </label>
                <input
                  type="email"
                  required
                  placeholder="admin.camne@hoatien.gov.vn"
                  value={adminDraft.email}
                  onChange={(e) =>
                    setAdminDraft({ ...adminDraft, email: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Số điện thoại
                  </label>
                  <input
                    type="text"
                    placeholder="0905..."
                    value={adminDraft.phone}
                    onChange={(e) =>
                      setAdminDraft({ ...adminDraft, phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Mật khẩu khởi tạo *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Tối thiểu 6 ký tự"
                    value={adminDraft.password}
                    onChange={(e) =>
                      setAdminDraft({ ...adminDraft, password: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {adminMsg && (
              <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {adminMsg}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdminTargetVillage(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Cấp tài khoản ADMIN
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
