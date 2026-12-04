"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import { ElectionState, HouseholdVoter, SystemUser } from "@/types/election";
import {
  evaluateElectionSchedule,
  generateSampleHouseholds,
  resolveCheckInQuery,
} from "@/lib/election-rules";
import {
  canCheckInHouseholds,
  canManageHouseholds,
  canUnmaskCccd,
} from "@/lib/permissions";
import {
  downloadSampleHouseholdsExcel,
  exportHouseholdsExcel,
  maskCccd,
  normalizeGroupName,
  parseHouseholdsFromExcel,
} from "@/lib/excel-households";
import { HouseholdProgressCard } from "@/components/HouseholdProgressCard";

interface HouseholdsPanelProps {
  state: ElectionState;
  currentUser: SystemUser;
  onChange: (
    next: ElectionState,
    options?: { syncBallots?: boolean; allowEmptyHouseholds?: boolean }
  ) => void;
  onCheckInHousehold?: (householdId: string, checkedIn: boolean) => void;
  syncPendingCount?: number;
  syncErrorMsg?: string | null;
  globalSearch?: string;
}

export function HouseholdsPanel({
  state,
  currentUser,
  onChange,
  onCheckInHousehold,
  syncPendingCount = 0,
  syncErrorMsg = null,
  globalSearch = "",
}: HouseholdsPanelProps) {
  const checkInInputRef = useRef<HTMLInputElement>(null);
  const [checkInInput, setCheckInInput] = useState("");
  const [localFilter, setLocalFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "checked" | "unchecked"
  >("all");
  const [showFullCccd, setShowFullCccd] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    title: string;
    text: string;
    household?: HouseholdVoter;
    candidates?: HouseholdVoter[];
    stamp: number;
  } | null>(null);

  const playCheckInSound = (kind: "success" | "warning" | "error") => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const beep = (freq: number, startOffset: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === "success" ? "sine" : "triangle";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, ctx.currentTime + startOffset);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + startOffset + duration
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + startOffset);
        osc.stop(ctx.currentTime + startOffset + duration);
      };
      if (kind === "success") {
        beep(880, 0, 0.09);
      } else if (kind === "warning") {
        beep(520, 0, 0.1);
        beep(390, 0.13, 0.14);
      } else {
        beep(220, 0, 0.22);
      }
      setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 500);
    } catch {
      // ignore audio restrictions
    }
  };

  // Modal state for Add / Edit household
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDraft, setFormDraft] = useState<Omit<HouseholdVoter, "id" | "checkedIn" | "checkedInAt">>({
    stt: 1,
    code: "",
    headName: "",
    birthDate: "",
    gender: "Nam",
    cccd: "",
    ethnicity: "Kinh",
    group: "Tổ 1",
    residence: "",
    eligibleTruongThon: true,
    eligibleBttnd: true,
  });

  const { households, config } = state;
  const schedule = evaluateElectionSchedule(config, new Date(), households);
  const allowManage = canManageHouseholds(currentUser, config.systemLocked);
  const canCheckIn =
    schedule.canCheckIn &&
    canCheckInHouseholds(currentUser, config.systemLocked);
  const allowUnmask = canUnmaskCccd(currentUser);
  const checkedInCount = households.filter((h) => h.checkedIn).length;
  const displayTotal = config.syncFromRoster
    ? households.length
    : config.totalHouseholds;
  const displayAttending = config.syncFromRoster
    ? checkedInCount
    : config.attendingHouseholds;
  const pct =
    households.length > 0
      ? ((checkedInCount / households.length) * 100).toFixed(2)
      : "0.00";

  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of households) {
      const g = normalizeGroupName(h.group, h.residence);
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => {
      if (a[0] === "Chưa phân tổ") return 1;
      if (b[0] === "Chưa phân tổ") return -1;
      return a[0].localeCompare(b[0], "vi", { numeric: true });
    });
  }, [households]);

  const buildStateWithHouseholds = (
    nextList: HouseholdVoter[],
    forceSync?: boolean
  ): ElectionState => {
    const sync = forceSync ?? config.syncFromRoster;
    const nextChecked = nextList.filter((h) => h.checkedIn).length;
    return {
      ...state,
      households: nextList,
      config: sync
        ? {
            ...config,
            syncFromRoster: true,
            totalHouseholds: nextList.length,
            attendingHouseholds: nextChecked,
          }
        : config,
    };
  };

  const applyHouseholds = (
    nextList: HouseholdVoter[],
    forceSync?: boolean,
    options?: { allowEmptyHouseholds?: boolean }
  ) => {
    onChange(buildStateWithHouseholds(nextList, forceSync), options);
  };

  const performCheckInForHousehold = (target: HouseholdVoter) => {
    if (target.checkedIn) {
      const timeText = target.checkedInAt
        ? ` lúc ${new Date(target.checkedInAt).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        : "";
      playCheckInSound("warning");
      setFeedback({
        type: "warning",
        title: "Cảnh báo trùng — Hộ đã điểm danh trước đó",
        text: `STT #${target.stt} • Số thẻ ${target.code} — ${target.headName} (${target.group}) đã xác nhận đi bầu${timeText}. Vui lòng kiểm tra lại, tránh phát phiếu 2 lần.`,
        household: target,
        stamp: Date.now(),
      });
      return;
    }

    if (onCheckInHousehold) {
      onCheckInHousehold(target.id, true);
    } else {
      const next = households.map((h) =>
        h.id === target.id
          ? { ...h, checkedIn: true, checkedInAt: Date.now() }
          : h
      );
      applyHouseholds(next);
    }

    const partialEligibility =
      target.eligibleTruongThon === false || target.eligibleBttnd === false;
    if (partialEligibility) {
      const onlyMsg =
        target.eligibleTruongThon === false && target.eligibleBttnd === false
          ? "Lưu ý: Hộ không thuộc diện bầu cả 2 mục!"
          : target.eligibleTruongThon === false
          ? "Lưu ý phát phiếu: Chỉ bầu Ban TTND (không bầu Trưởng thôn)."
          : "Lưu ý phát phiếu: Chỉ bầu Trưởng thôn (không bầu Ban TTND).";
      playCheckInSound("warning");
      setFeedback({
        type: "warning",
        title: "Đã điểm danh (Lưu ý phân loại phiếu)",
        text: `STT #${target.stt} • Số thẻ ${target.code} — ${target.headName} (${target.group}). ${onlyMsg}`,
        household: { ...target, checkedIn: true, checkedInAt: Date.now() },
        stamp: Date.now(),
      });
    } else {
      playCheckInSound("success");
      setFeedback({
        type: "success",
        title: "Điểm danh thành công",
        text: `STT #${target.stt} • Số thẻ ${target.code} — ${target.headName} (${target.group}) đã được ghi nhận đi bầu.`,
        household: { ...target, checkedIn: true, checkedInAt: Date.now() },
        stamp: Date.now(),
      });
    }
  };

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCheckIn) return;
    const rawInput = checkInInput;
    if (!rawInput.trim()) return;

    // Clear and refocus immediately so rapid barcode/keyboard input never concatenates
    setCheckInInput("");
    checkInInputRef.current?.focus();

    const lookup = resolveCheckInQuery(rawInput, households);
    if (lookup.status === "empty") return;

    if (lookup.status === "out_of_range") {
      playCheckInSound("error");
      setFeedback({
        type: "error",
        title: "Cảnh báo: Số ngoài danh sách",
        text: `Không có hộ nào mang STT/Mã "${lookup.query}". Danh sách hiện tại chỉ có ${lookup.totalHouseholds} hộ (STT từ ${lookup.minStt} đến ${lookup.maxStt}).`,
        stamp: Date.now(),
      });
      return;
    }

    if (lookup.status === "not_found") {
      playCheckInSound("error");
      setFeedback({
        type: "error",
        title: "Không tìm thấy trong danh sách cử tri",
        text: `Không có đại diện hộ nào khớp với "${lookup.query}". Vui lòng kiểm tra lại số thẻ, CCCD hoặc họ tên.`,
        stamp: Date.now(),
      });
      return;
    }

    if (lookup.status === "ambiguous") {
      playCheckInSound("warning");
      setFeedback({
        type: "warning",
        title: `Có ${lookup.totalMatches} hộ trùng khớp — Vui lòng chọn đúng người`,
        text: `Từ khóa "${rawInput.trim()}" khớp nhiều hộ gia đình. Bấm chọn đúng đại diện hộ bên dưới:`,
        candidates: lookup.matches,
        stamp: Date.now(),
      });
      return;
    }

    performCheckInForHousehold(lookup.household);
  };

  const toggleHousehold = (id: string) => {
    if (!canCheckIn) return;
    const target = households.find((h) => h.id === id);
    if (!target) return;
    const nextChecked = !target.checkedIn;
    if (onCheckInHousehold) {
      onCheckInHousehold(id, nextChecked);
    } else {
      const next = households.map((h) =>
        h.id === id
          ? {
              ...h,
              checkedIn: nextChecked,
              checkedInAt: nextChecked ? Date.now() : undefined,
            }
          : h
      );
      applyHouseholds(next);
    }
  };

  const toggleEligibility = (
    id: string,
    field: "eligibleTruongThon" | "eligibleBttnd"
  ) => {
    if (!allowManage) return;
    const next = households.map((h) =>
      h.id === id
        ? { ...h, [field]: h[field] === false ? true : false }
        : h
    );
    applyHouseholds(next);
  };

  const deleteHousehold = (id: string) => {
    if (!allowManage) return;
    const next = households.filter((h) => h.id !== id);
    applyHouseholds(next);
  };

  const openAddModal = () => {
    const nextStt =
      households.length > 0
        ? Math.max(...households.map((h) => h.stt)) + 1
        : 1;
    setEditingId(null);
    setFormDraft({
      stt: nextStt,
      code: String(nextStt),
      headName: "",
      birthDate: "",
      gender: "Nam",
      cccd: "",
      ethnicity: "Kinh",
      group: "Tổ 1",
      residence: `Tổ 1, ${config.village}, ${config.commune}, ${config.province}`,
      eligibleTruongThon: true,
      eligibleBttnd: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (h: HouseholdVoter) => {
    setEditingId(h.id);
    setFormDraft({
      stt: h.stt,
      code: h.code,
      headName: h.headName,
      birthDate: h.birthDate || "",
      gender: h.gender || "Nam",
      cccd: h.cccd || "",
      ethnicity: h.ethnicity || "Kinh",
      group: h.group,
      residence: h.residence || h.group,
      eligibleTruongThon: h.eligibleTruongThon !== false,
      eligibleBttnd: h.eligibleBttnd !== false,
    });
    setModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDraft.headName.trim()) return;

    if (editingId) {
      const next = households.map((h) =>
        h.id === editingId
          ? {
              ...h,
              ...formDraft,
              headName: formDraft.headName.trim().toUpperCase(),
            }
          : h
      );
      applyHouseholds(next);
    } else {
      const newId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `hh-${Date.now()}`;
      const item: HouseholdVoter = {
        id: newId,
        ...formDraft,
        headName: formDraft.headName.trim().toUpperCase(),
        checkedIn: false,
      };
      applyHouseholds([...households, item]);
    }
    setModalOpen(false);
  };

  const handleImportExcel = async (file: File) => {
    try {
      const imported = await parseHouseholdsFromExcel(file);
      if (imported.length === 0) {
        setFeedback({
          type: "error",
          title: "File Excel chưa có dữ liệu hợp lệ",
          text: "Không đọc được dòng dữ liệu hợp lệ nào từ file Excel. Vui lòng kiểm tra cột 'Họ và tên'.",
          stamp: Date.now(),
        });
        return;
      }
      applyHouseholds(imported, true);
      setFeedback({
        type: "success",
        title: "Nhập danh sách hộ thành công",
        text: `Đã nhập thành công ${imported.length} đại diện hộ gia đình từ file "${file.name}" và tự động đồng bộ tổng số hộ.`,
        stamp: Date.now(),
      });
    } catch {
      setFeedback({
        type: "error",
        title: "Lỗi đọc file Excel/CSV",
        text: "Lỗi đọc file Excel/CSV. Hãy thử tải file mẫu (.xlsx) để đối chiếu định dạng.",
        stamp: Date.now(),
      });
    }
  };

  const query = (localFilter || globalSearch).trim().toLowerCase();
  const filtered = households.filter((h) => {
    if (groupFilter !== "all" && (h.group || "Khác") !== groupFilter) {
      return false;
    }
    if (statusFilter === "checked" && !h.checkedIn) return false;
    if (statusFilter === "unchecked" && h.checkedIn) return false;
    if (!query) return true;
    return (
      String(h.stt).includes(query) ||
      h.code.toLowerCase().includes(query) ||
      h.headName.toLowerCase().includes(query) ||
      (h.cccd && h.cccd.toLowerCase().includes(query)) ||
      (h.residence && h.residence.toLowerCase().includes(query)) ||
      h.group.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-5">
      {/* Header + Action Buttons */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold uppercase text-slate-900">
                Cử tri hộ &amp; Điểm danh bỏ phiếu
              </h2>
              <p className="text-xs text-slate-500">
                Danh sách đại diện hộ toàn thôn • Tỷ lệ tham dự:{" "}
                <strong className="text-blue-700">
                  {checkedInCount}/{households.length} ({pct}%)
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowManage && (
              <>
                <button
                  type="button"
                  disabled={households.length === 0}
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa sạch danh sách
                </button>
                <button
                  type="button"
                  onClick={downloadSampleHouseholdsExcel}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  Tải mẫu Excel
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel (.xlsx/.csv)
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportExcel(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </>
            )}
            <button
              type="button"
              onClick={() => exportHouseholdsExcel(households, config.village)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
              Xuất Excel
            </button>
            {allowManage && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    applyHouseholds(generateSampleHouseholds(30), true)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  30 hộ mẫu
                </button>
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm hộ mới
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sync toggle + Mask CCCD */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              disabled={!allowManage}
              checked={config.syncFromRoster}
              onChange={(e) => {
                if (!allowManage) return;
                const checked = e.target.checked;
                onChange({
                  ...state,
                  config: {
                    ...config,
                    syncFromRoster: checked,
                    ...(checked
                      ? {
                          totalHouseholds: households.length,
                          attendingHouseholds: checkedInCount,
                        }
                      : {}),
                  },
                });
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            />
            Tự động đồng bộ Tổng số hộ (N={displayTotal}) &amp; Số hộ dự
            họp (M={displayAttending}) từ danh sách này
          </label>

          {allowUnmask && (
            <button
              type="button"
              onClick={() => setShowFullCccd((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              {showFullCccd ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Ẩn giữa CCCD
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Hiện đủ CCCD
                </>
              )}
            </button>
          )}
        </div>

        {/* Check-in Bar */}
        {!canCheckIn && schedule.checkInLockReason && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            ⚠ {schedule.checkInLockReason} (Có thể điều chỉnh tại mục{" "}
            <strong>Hệ thống</strong>).
          </div>
        )}

        <form
          onSubmit={handleCheckInSubmit}
          className={`mb-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/50 p-2.5 ${
            !canCheckIn ? "pointer-events-none opacity-55" : ""
          }`}
        >
          <div className="flex items-center gap-2 pl-2 text-xs font-bold uppercase text-slate-700">
            <UserCheck className="h-4 w-4 text-blue-600" />
            <span>Điểm danh thẻ hộ bằng Mã/STT:</span>
          </div>
          <input
            ref={checkInInputRef}
            type="text"
            enterKeyHint="done"
            value={checkInInput}
            onChange={(e) => setCheckInInput(e.target.value)}
            placeholder="Nhập/Quét Số thẻ, STT (1, 2...), CCCD hoặc Tên..."
            className="min-w-0 w-full flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-blue-600 focus:outline-none sm:w-auto sm:py-2 sm:text-sm"
          />
          {syncPendingCount > 0 && (
            <span className="rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
              ⏳ Đang đồng bộ {syncPendingCount} hộ...
            </span>
          )}
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs transition sm:min-h-0 sm:p-2 ${
                soundEnabled
                  ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  : "border-slate-200 bg-slate-100 text-slate-400"
              }`}
              title={
                soundEnabled
                  ? "Đang bật âm báo điểm danh (nhấn để tắt)"
                  : "Đang tắt âm báo (nhấn để bật)"
              }
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
            <button
              type="submit"
              className="min-h-[42px] flex-1 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-blue-800 sm:min-h-0 sm:flex-none"
            >
              Xác nhận bỏ phiếu
            </button>
          </div>
        </form>

        {syncErrorMsg && (
          <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
            ⚠ {syncErrorMsg}
          </div>
        )}

        {feedback && (
          <div
            key={feedback.stamp}
            className={`mb-4 rounded-xl border-2 px-4 py-3 text-xs shadow-xs ${
              feedback.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : feedback.type === "warning"
                ? "border-amber-400 bg-amber-50 text-amber-950"
                : "border-rose-400 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {feedback.type === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : feedback.type === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide">
                    {feedback.title}
                  </div>
                  <div className="mt-0.5 font-medium leading-relaxed">
                    {feedback.text}
                  </div>

                  {feedback.candidates && feedback.candidates.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {feedback.candidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            performCheckInForHousehold(cand);
                            checkInInputRef.current?.focus();
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            cand.checkedIn
                              ? "border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
                              : "border-blue-300 bg-white text-blue-800 hover:bg-blue-50"
                          }`}
                        >
                          <span>
                            #{cand.stt} • {cand.headName} ({cand.group})
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">
                            {cand.checkedIn ? "Đã bầu" : "Chưa bầu"}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {feedback.type === "warning" &&
                  feedback.household?.checkedIn &&
                  canCheckIn && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = feedback.household!.id;
                        if (onCheckInHousehold) {
                          onCheckInHousehold(targetId, false);
                        } else {
                          const next = households.map((h) =>
                            h.id === targetId
                              ? { ...h, checkedIn: false, checkedInAt: undefined }
                              : h
                          );
                          applyHouseholds(next);
                        }
                        setFeedback({
                          type: "success",
                          title: "Đã hủy điểm danh",
                          text: `Đã hoàn tác trạng thái của STT #${feedback.household!.stt} — ${feedback.household!.headName}.`,
                          stamp: Date.now(),
                        });
                        checkInInputRef.current?.focus();
                      }}
                      className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                    >
                      Bỏ điểm danh
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="rounded p-1 opacity-60 hover:bg-black/5 hover:opacity-100"
                  aria-label="Đóng thông báo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Real-time progress bars directly under Check-in */}
        <div className="mb-5">
          <HouseholdProgressCard
            households={households}
            electionDate={config.electionDate}
            updatedAt={state.updatedAt}
            fallbackTotal={displayTotal}
            fallbackAttending={displayAttending}
          />
        </div>

        {/* 3-Column Filter Bar (matching screenshot) */}
        <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={localFilter}
              onChange={(e) => setLocalFilter(e.target.value)}
              placeholder="Tìm theo tên đại diện hộ, số thẻ, số CCCD, địa chỉ..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 md:col-span-3">
            <span className="shrink-0 text-xs font-semibold text-slate-600">
              Thôn/Tổ:
            </span>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">
                Tất cả thôn/tổ ({households.length})
              </option>
              {groups.map(([g, cnt]) => (
                <option key={g} value={g}>
                  {g} ({cnt})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 md:col-span-3">
            <span className="shrink-0 text-xs font-semibold text-slate-600">
              Trạng thái:
            </span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "all" | "checked" | "unchecked"
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Tất cả hộ ({households.length})</option>
              <option value="checked">Đã điểm danh ({checkedInCount})</option>
              <option value="unchecked">
                Chưa điểm danh ({households.length - checkedInCount})
              </option>
            </select>
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="space-y-2.5 md:hidden">
          {filtered.map((h) => {
            const elTT = h.eligibleTruongThon !== false;
            const elBttnd = h.eligibleBttnd !== false;
            return (
              <div
                key={h.id}
                className={`rounded-xl border p-3.5 shadow-2xs ${
                  h.checkedIn
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600">
                        #{String(h.stt).padStart(2, "0")}
                      </span>
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-blue-700">
                        {h.code}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                        {h.group}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-bold text-slate-900">
                      {h.headName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      CCCD:{" "}
                      <span className="font-mono">
                        {allowUnmask && showFullCccd
                          ? h.cccd || "—"
                          : maskCccd(h.cccd)}
                      </span>
                      {h.birthDate ? ` • ${h.birthDate}` : ""}
                    </div>
                  </div>
                  {h.checkedIn ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      Đã bầu
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                      Chưa bầu
                    </span>
                  )}
                </div>

                {(!elTT || !elBttnd) && (
                  <div className="mt-2 text-[11px] font-semibold text-amber-700">
                    ⚠ Quyền bầu:{" "}
                    {elTT && !elBttnd
                      ? "Chỉ bầu Trưởng thôn"
                      : !elTT && elBttnd
                      ? "Chỉ bầu Ban TTND"
                      : "Không thuộc diện bầu"}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canCheckIn}
                    onClick={() => toggleHousehold(h.id)}
                    className={`min-h-[40px] flex-1 rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      h.checkedIn
                        ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : "bg-blue-700 text-white hover:bg-blue-800"
                    }`}
                  >
                    {h.checkedIn ? "✕ Hủy điểm danh" : "✓ Điểm danh hộ"}
                  </button>
                  {allowManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(h)}
                        className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-slate-600 hover:bg-slate-50"
                        title="Sửa thông tin hộ"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHousehold(h.id)}
                        className="min-h-[40px] rounded-lg border border-rose-200 bg-rose-50 px-3 text-rose-600 hover:bg-rose-100"
                        title="Xóa hộ"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
              Không tìm thấy hộ gia đình nào phù hợp bộ lọc.
            </div>
          )}
        </div>

        {/* Dark-Header Administrative Table (>= md) */}
        <div className="hidden max-h-[520px] overflow-auto rounded-xl border border-slate-200 md:block">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#0F2C59] text-white">
              <tr>
                <th className="px-3 py-3 text-center font-semibold">STT</th>
                <th className="px-3 py-3 text-center font-semibold">Số thẻ</th>
                <th className="px-3 py-3 font-semibold">Họ và tên</th>
                <th className="px-3 py-3 text-center font-semibold">
                  Ngày sinh
                </th>
                <th className="px-2 py-3 text-center font-semibold">Nam</th>
                <th className="px-2 py-3 text-center font-semibold">Nữ</th>
                <th className="px-3 py-3 font-semibold">Số CCCD</th>
                <th className="px-3 py-3 text-center font-semibold">Dân tộc</th>
                <th className="px-3 py-3 font-semibold">
                  Nơi cư trú (Thường trú)
                </th>
                <th className="px-2 py-3 text-center font-semibold">
                  Trưởng thôn
                </th>
                <th className="px-2 py-3 text-center font-semibold">
                  Ban TTND
                </th>
                <th className="px-3 py-3 text-center font-semibold">
                  TRẠNG THÁI
                </th>
                <th className="px-3 py-3 text-center font-semibold">
                  THAO TÁC
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((h) => {
                const isMale = h.gender !== "Nữ";
                const elTT = h.eligibleTruongThon !== false;
                const elBttnd = h.eligibleBttnd !== false;
                return (
                  <tr key={h.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                      {String(h.stt).padStart(2, "0")}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-blue-700">
                      {h.code}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-900">
                      {h.headName}
                    </td>
                    <td className="px-3 py-2.5 text-center text-slate-600">
                      {h.birthDate || "—"}
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-slate-700">
                      {isMale ? "✓" : ""}
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-slate-700">
                      {!isMale ? "✓" : ""}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">
                      {allowUnmask && showFullCccd
                        ? h.cccd || "—"
                        : maskCccd(h.cccd)}
                    </td>
                    <td className="px-3 py-2.5 text-center text-slate-600">
                      {h.ethnicity || "Kinh"}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-slate-600">
                      {h.residence || h.group}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="checkbox"
                        disabled={!allowManage}
                        checked={elTT}
                        onChange={() =>
                          toggleEligibility(h.id, "eligibleTruongThon")
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 disabled:cursor-not-allowed disabled:opacity-45"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="checkbox"
                        disabled={!allowManage}
                        checked={elBttnd}
                        onChange={() => toggleEligibility(h.id, "eligibleBttnd")}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 disabled:cursor-not-allowed disabled:opacity-45"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {h.checkedIn ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Đã bỏ phiếu
                          </span>
                          {h.checkedInAt && (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-400">
                              <Clock className="h-2.5 w-2.5" />
                              {new Date(h.checkedInAt).toLocaleTimeString(
                                "vi-VN",
                                { hour: "2-digit", minute: "2-digit" }
                              )}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-block rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-500">
                          Chưa bỏ phiếu
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={!canCheckIn}
                          onClick={() => toggleHousehold(h.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            h.checkedIn
                              ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "bg-blue-700 text-white hover:bg-blue-800"
                          }`}
                        >
                          {h.checkedIn ? "✕ Hủy" : "✓ Điểm danh"}
                        </button>
                        {allowManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(h)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Sửa thông tin hộ"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteHousehold(h.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Xóa hộ"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={13}
                    className="py-10 text-center text-xs text-slate-400"
                  >
                    Không có dữ liệu hộ gia đình phù hợp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveModal}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? "Cập nhật thông tin đại diện hộ"
                  : "Thêm đại diện hộ gia đình mới"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  STT
                </label>
                <input
                  type="number"
                  min={1}
                  value={formDraft.stt}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      stt: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Số thẻ / Mã hộ
                </label>
                <input
                  type="text"
                  value={formDraft.code}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, code: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Họ và tên đại diện hộ *
                </label>
                <input
                  type="text"
                  required
                  value={formDraft.headName}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, headName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Ngày sinh (dd/mm/yyyy)
                </label>
                <input
                  type="text"
                  placeholder="13/01/1985"
                  value={formDraft.birthDate}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, birthDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Giới tính
                </label>
                <select
                  value={formDraft.gender}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      gender: e.target.value as "Nam" | "Nữ",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Số CCCD
                </label>
                <input
                  type="text"
                  value={formDraft.cccd}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, cccd: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Dân tộc
                </label>
                <input
                  type="text"
                  value={formDraft.ethnicity}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, ethnicity: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Thôn / Tổ dân cư
                </label>
                <input
                  type="text"
                  value={formDraft.group}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, group: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Nơi cư trú (Thường trú)
                </label>
                <input
                  type="text"
                  value={formDraft.residence}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, residence: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Lưu thông tin
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Clear All Households Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold uppercase text-slate-900">
                  Xác nhận xóa sạch danh sách hộ?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Thao tác này sẽ xóa toàn bộ{" "}
                  <strong className="text-rose-700">
                    {households.length} hộ gia đình
                  </strong>
                  {checkedInCount > 0 ? (
                    <>
                      {" "}
                      (trong đó có{" "}
                      <strong className="text-rose-700">
                        {checkedInCount} hộ đã điểm danh bỏ phiếu
                      </strong>
                      )
                    </>
                  ) : null}{" "}
                  khỏi hệ thống và không thể hoàn tác.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  applyHouseholds([], true, { allowEmptyHouseholds: true });
                  setConfirmClearOpen(false);
                  setFeedback({
                    type: "warning",
                    title: "Đã xóa sạch danh sách hộ",
                    text: "Toàn bộ danh sách đại diện hộ gia đình đã được xóa khỏi hệ thống.",
                    stamp: Date.now(),
                  });
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Xác nhận xóa sạch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
