"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  MonitorPlay,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import * as XLSX from "xlsx";
import { ElectionState, SystemUser, VillageTenant } from "@/types/election";
import { computePositionResult } from "@/lib/election-rules";
import {
  createVillageTenant,
  deleteVillageTenant,
  loadCommuneSession,
  loadElectionState,
  loadVillagesRegistry,
  provisionVillageAdmin,
  saveCommuneSession,
  setActiveVillageId,
  updateVillageTenant,
} from "@/lib/storage";

interface VillageOverview {
  village: VillageTenant;
  state: ElectionState;
  totalHouseholds: number;
  attendingHouseholds: number;
  attendingPct: string;
  ttElected: string;
  bttndElected: string;
  admins: SystemUser[];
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
  const [communeUser, setCommuneUser] = useState<SystemUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [overviews, setOverviews] = useState<VillageOverview[]>([]);
  const [loading, setLoading] = useState(true);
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

        const admins = (st.config.systemUsers ?? []).filter(
          (u) => u.role === "ADMIN" && u.status === "active"
        );

        return {
          village: v,
          state: st,
          totalHouseholds: total,
          attendingHouseholds: attending,
          attendingPct: pct,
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
    const sess = loadCommuneSession();
    setCommuneUser(sess);
    setAuthChecked(true);
    if (sess && sess.role === "SUPER_ADMIN") {
      void refreshAll();
    }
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

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";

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
    await deleteVillageTenant(deletingVillage.id);
    setDeletingVillage(null);
    await refreshAll();
  };

  const openAdminModal = (ov: VillageOverview) => {
    setAdminTargetVillage(ov);
    setAdminDraft({
      fullName: "",
      email: "",
      phone: "",
      password: "",
    });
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
                {communeUser.fullName} ({communeUser.email}) • Quyền{" "}
                <strong className="text-[#fef08a]">SUPER_ADMIN</strong>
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
            <button
              type="button"
              onClick={() => {
                saveCommuneSession(null);
                router.push("/");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-bold text-white hover:bg-red-800"
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </button>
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
              Quản lý Thôn, Tài khoản ADMIN &amp; Link riêng ({overviews.length})
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Mỗi thôn có link riêng &amp; dữ liệu độc lập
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
                    <th className="px-4 py-3">Tài khoản ADMIN Thôn</th>
                    <th className="px-4 py-3 text-center">Dự họp (M/N)</th>
                    <th className="px-4 py-3 text-center">Giai đoạn</th>
                    <th className="px-4 py-3 text-center">Thao tác Cấp Xã</th>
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
                          <div className="font-extrabold text-[#0F2C59]">
                            {item.village.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Mã: {item.village.code} • {item.village.commune}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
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
                                title="Sao chép link bàn điều hành thôn"
                              >
                                {copiedId === `v-${item.village.id}` ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    Đã chép
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy Link
                                  </>
                                )}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  `p-${item.village.id}`,
                                  presentFullUrl
                                )
                              }
                              className="w-fit text-[10px] font-semibold text-amber-700 hover:underline"
                            >
                              {copiedId === `p-${item.village.id}`
                                ? "✓ Đã sao chép link trình chiếu"
                                : "Copy link trình chiếu (/present)"}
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
                                <strong className="text-[#0F2C59]">
                                  {adm.fullName}
                                </strong>{" "}
                                <span className="text-slate-500">
                                  ({adm.email})
                                </span>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => openAdminModal(item)}
                              className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-bold text-[#1D4ED8] hover:bg-sky-100"
                            >
                              <KeyRound className="h-3 w-3" />
                              Cấp / Đổi TK ADMIN Thôn
                            </button>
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
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveVillageId(item.village.id);
                                router.push(villagePath);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-800"
                              title="Mở link bàn điều hành Thôn"
                            >
                              Mở Thôn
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
                              onClick={() => setDeletingVillage(item.village)}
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
      </main>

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
