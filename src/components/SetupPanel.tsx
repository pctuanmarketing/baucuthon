"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  Candidate,
  CommitteeMember,
  ElectionState,
  PositionType,
  VotingMethod,
  WitnessMember,
} from "@/types/election";
import {
  checkMeetingQuorum,
  validatePersonnelConflict,
} from "@/lib/election-rules";

interface SetupPanelProps {
  state: ElectionState;
  onChange: (next: ElectionState) => void;
  onReset: () => void;
  onImportJson: (file: File) => void;
  onExportJson: () => void;
}

type DataSubTab = "candidates" | "unit" | "committee" | "witnesses";

export function SetupPanel({
  state,
  onChange,
  onReset,
  onImportJson,
  onExportJson,
}: SetupPanelProps) {
  const [subTab, setSubTab] = useState<DataSubTab>("candidates");
  const [activePos, setActivePos] = useState<PositionType>("truong_thon");

  // Candidate Add/Edit Modal
  const [candModalOpen, setCandModalOpen] = useState(false);
  const [editingCandId, setEditingCandId] = useState<string | null>(null);
  const [candDraft, setCandDraft] = useState<Omit<Candidate, "id">>({
    fullName: "",
    birthYear: "",
    gender: "Nam",
    residence: "",
    notes: "",
  });

  // Committee & Witness Add/Edit Modal
  const [personModalOpen, setPersonModalOpen] = useState<
    null | "committee" | "witness"
  >(null);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [personDraft, setPersonDraft] = useState<{
    fullName: string;
    role: string;
    cccd: string;
    phone: string;
  }>({
    fullName: "",
    role: "Ủy viên",
    cccd: "",
    phone: "",
  });

  const { config, households } = state;
  const hasRoster = households.length > 0 && config.syncFromRoster;
  const totalHouseholds = hasRoster ? households.length : config.totalHouseholds;
  const attendingHouseholds = hasRoster
    ? households.filter((h) => h.checkedIn).length
    : config.attendingHouseholds;

  const quorum = checkMeetingQuorum(totalHouseholds, attendingHouseholds);
  const personnelWarnings = validatePersonnelConflict(config);

  const posCfg = config.positions[activePos];
  const isTruongThon = activePos === "truong_thon";
  const posDenominator = isTruongThon ? totalHouseholds : attendingHouseholds;

  const committeeMembers: CommitteeMember[] =
    config.committeeMembers ?? [
      ...(config.headOfCommittee
        ? [
            {
              id: "cm-head",
              fullName: config.headOfCommittee,
              role: "Tổ trưởng" as const,
            },
          ]
        : []),
      ...(config.secretary
        ? [
            {
              id: "cm-sec",
              fullName: config.secretary,
              role: "Thư ký" as const,
            },
          ]
        : []),
      ...config.tallyMembers
        .filter((m) => m.trim())
        .map((m, i) => ({
          id: `cm-t-${i}`,
          fullName: m,
          role: (i === 0 ? "Trưởng ban kiểm phiếu" : "Ủy viên") as
            | "Trưởng ban kiểm phiếu"
            | "Ủy viên",
        })),
    ];

  const witnessMembers: WitnessMember[] =
    config.witnessMembers ??
    config.witnesses
      .filter((w) => w.trim())
      .map((w, i) => ({
        id: `wm-${i}`,
        fullName: w,
        role: "Đại diện hộ chứng kiến",
      }));

  const committeeCount = committeeMembers.length;
  const witnessList = witnessMembers.map((w) => w.fullName);

  const updateConfig = (patch: Partial<typeof config>) => {
    onChange({
      ...state,
      config: { ...config, ...patch },
    });
  };

  const updatePosition = (
    pos: PositionType,
    patch: Partial<(typeof config.positions)[PositionType]>
  ) => {
    onChange({
      ...state,
      config: {
        ...config,
        positions: {
          ...config.positions,
          [pos]: {
            ...config.positions[pos],
            ...patch,
          },
        },
      },
    });
  };

  const openAddCandidate = () => {
    setEditingCandId(null);
    setCandDraft({
      fullName: "",
      birthYear: "",
      gender: "Nam",
      residence: config.village,
      notes: "",
    });
    setCandModalOpen(true);
  };

  const openEditCandidate = (c: Candidate) => {
    setEditingCandId(c.id);
    setCandDraft({
      fullName: c.fullName,
      birthYear: c.birthYear,
      gender: c.gender,
      residence: c.residence,
      notes: c.notes || "",
    });
    setCandModalOpen(true);
  };

  const handleSaveCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candDraft.fullName.trim()) return;

    if (editingCandId) {
      updatePosition(activePos, {
        candidates: posCfg.candidates.map((c) =>
          c.id === editingCandId
            ? {
                ...c,
                ...candDraft,
                fullName: candDraft.fullName.trim(),
              }
            : c
        ),
      });
    } else {
      const nextCand: Candidate = {
        id: `${activePos}-${Date.now()}`,
        ...candDraft,
        fullName: candDraft.fullName.trim(),
        birthYear: candDraft.birthYear.trim() || "1980",
        residence: candDraft.residence.trim() || config.village,
      };
      updatePosition(activePos, {
        candidates: [...posCfg.candidates, nextCand],
      });
    }
    setCandModalOpen(false);
  };

  const handleRemoveCandidate = (id: string) => {
    updatePosition(activePos, {
      candidates: posCfg.candidates.filter((c) => c.id !== id),
    });
  };

  const syncCommitteeMembers = (nextList: CommitteeMember[]) => {
    const head =
      nextList.find((m) => m.role === "Tổ trưởng")?.fullName ??
      nextList[0]?.fullName ??
      "";
    const sec =
      nextList.find((m) => m.role === "Thư ký")?.fullName ?? "";
    const tally = nextList
      .filter((m) => m.role !== "Tổ trưởng" && m.role !== "Thư ký")
      .sort((a, b) =>
        a.role === "Trưởng ban kiểm phiếu"
          ? -1
          : b.role === "Trưởng ban kiểm phiếu"
          ? 1
          : 0
      )
      .map((m) => m.fullName);

    updateConfig({
      committeeMembers: nextList,
      headOfCommittee: head,
      secretary: sec,
      tallyMembers: tally.length > 0 ? tally : head ? [head] : [],
    });
  };

  const syncWitnessMembers = (nextList: WitnessMember[]) => {
    updateConfig({
      witnessMembers: nextList,
      witnesses: nextList.map((w) => w.fullName),
    });
  };

  const openAddPerson = (kind: "committee" | "witness") => {
    setEditingPersonId(null);
    setPersonDraft({
      fullName: "",
      role: kind === "committee" ? "Ủy viên" : "Đại diện hộ chứng kiến",
      cccd: "",
      phone: "",
    });
    setPersonModalOpen(kind);
  };

  const openEditCommittee = (m: CommitteeMember) => {
    setEditingPersonId(m.id);
    setPersonDraft({
      fullName: m.fullName,
      role: m.role,
      cccd: m.cccd || "",
      phone: m.phone || "",
    });
    setPersonModalOpen("committee");
  };

  const openEditWitness = (w: WitnessMember) => {
    setEditingPersonId(w.id);
    setPersonDraft({
      fullName: w.fullName,
      role: w.role || "Đại diện hộ chứng kiến",
      cccd: w.cccd || "",
      phone: w.phone || "",
    });
    setPersonModalOpen("witness");
  };

  const handleSavePerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!personDraft.fullName.trim() || !personModalOpen) return;
    const upperName = personDraft.fullName.trim().toUpperCase();

    if (personModalOpen === "committee") {
      const role = personDraft.role as CommitteeMember["role"];
      const nextList = editingPersonId
        ? committeeMembers.map((m) =>
            m.id === editingPersonId
              ? {
                  ...m,
                  fullName: upperName,
                  role,
                  cccd: personDraft.cccd.trim(),
                  phone: personDraft.phone.trim(),
                }
              : m
          )
        : [
            ...committeeMembers,
            {
              id: `cm-${Date.now()}`,
              fullName: upperName,
              role,
              cccd: personDraft.cccd.trim(),
              phone: personDraft.phone.trim(),
            },
          ];
      syncCommitteeMembers(nextList);
    } else {
      const nextList = editingPersonId
        ? witnessMembers.map((w) =>
            w.id === editingPersonId
              ? {
                  ...w,
                  fullName: upperName,
                  role: personDraft.role.trim() || "Đại diện hộ chứng kiến",
                  cccd: personDraft.cccd.trim(),
                  phone: personDraft.phone.trim(),
                }
              : w
          )
        : [
            ...witnessMembers,
            {
              id: `wm-${Date.now()}`,
              fullName: upperName,
              role: personDraft.role.trim() || "Đại diện hộ chứng kiến",
              cccd: personDraft.cccd.trim(),
              phone: personDraft.phone.trim(),
            },
          ];
      syncWitnessMembers(nextList);
    }
    setPersonModalOpen(null);
  };

  return (
    <div className="space-y-5">
      {/* Top Header Card with 4 Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-blue-600">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
              Dữ liệu bầu cử
            </h2>
            <p className="text-xs text-slate-500">
              Cấu hình Danh sách Ứng cử viên 2 vị trí, Đơn vị bầu cử, Tổ bầu cử
              và Đại diện hộ chứng kiến
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {[
            { id: "candidates" as DataSubTab, label: "1. Ứng viên 2 vị trí" },
            { id: "unit" as DataSubTab, label: "2. Đơn vị bầu cử" },
            {
              id: "committee" as DataSubTab,
              label: `3. Tổ bầu cử (${committeeCount})`,
            },
            {
              id: "witnesses" as DataSubTab,
              label: `4. Hộ chứng kiến (${witnessList.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                subTab === tab.id
                  ? "bg-blue-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Personnel Conflict Warnings */}
      {personnelWarnings.length > 0 && (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          {personnelWarnings.map((w, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* SUB-TAB 1: CANDIDATES (2 POSITIONS) */}
      {subTab === "candidates" && (
        <div className="space-y-4">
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

          {/* 3 Metric Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase text-slate-600">
                <span>
                  {isTruongThon
                    ? "Tổng số hộ toàn thôn:"
                    : "Số hộ dự họp (BTTND):"}
                </span>
                <span className="text-[10px] font-medium text-amber-600">
                  🔒 Tự động đồng bộ
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-extrabold text-slate-900">
                {posDenominator.toLocaleString("vi-VN")} hộ
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase text-slate-600">
                <span>Số người ứng cử:</span>
                <span className="text-[10px] font-medium text-amber-600">
                  🔒 Tự động đồng bộ
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-extrabold text-slate-900">
                {posCfg.candidates.length} người
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase text-slate-600">
                <span>Số người được bầu:</span>
                <span className="text-[10px] font-medium text-blue-600">
                  {isTruongThon ? "🔒 Cố định" : "👆 Nhập số"}
                </span>
              </div>
              <input
                type="number"
                min={1}
                max={30}
                disabled={isTruongThon}
                value={isTruongThon ? 1 : posCfg.quota}
                onChange={(e) =>
                  updatePosition(activePos, {
                    quota: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                  })
                }
                className="w-full rounded-xl border-2 border-sky-300 bg-white px-3.5 py-2 text-base font-extrabold text-slate-900 focus:outline-none disabled:border-slate-200 disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Candidate List Table Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  Danh sách ứng cử viên (
                  {isTruongThon
                    ? "Trưởng thôn / Tổ trưởng TDP"
                    : "Ban Thanh tra nhân dân"}
                  )
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isTruongThon
                    ? "Trúng cử khi đạt > 50% tổng số đại diện hộ toàn thôn (N)."
                    : "Trúng cử khi đạt > 50% số đại diện hộ tham dự cuộc họp (M), lấy từ cao xuống thấp."}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={posCfg.votingMethod}
                  onChange={(e) =>
                    updatePosition(activePos, {
                      votingMethod: e.target.value as VotingMethod,
                    })
                  }
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="bo_phieu_kin">Hình thức: Bỏ phiếu kín</option>
                  <option value="gio_tay">Hình thức: Biểu quyết giơ tay</option>
                  <option value="phat_phieu_ho_gia_dinh">
                    Hình thức: Phát phiếu lấy ý kiến hộ gia đình
                  </option>
                </select>
                <button
                  type="button"
                  onClick={openAddCandidate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  Thêm ứng cử viên
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-4 py-3 text-center">STT</th>
                    <th className="px-4 py-3">Họ và tên ứng cử viên</th>
                    <th className="px-4 py-3 text-center">Giới tính</th>
                    <th className="px-4 py-3 text-center">Năm sinh</th>
                    <th className="px-4 py-3">Nơi cư trú / Ghi chú</th>
                    <th className="px-4 py-3 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {posCfg.candidates.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-extrabold uppercase text-slate-900">
                        {c.fullName}
                      </td>
                      <td className="px-4 py-3 text-center text-xs text-slate-700">
                        {c.gender === "Nữ" ? "Bà" : "Ông"}
                      </td>
                      <td className="px-4 py-3 text-center text-xs text-slate-700">
                        {c.birthYear}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {c.residence}
                        {c.notes ? ` • ${c.notes}` : ""}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditCandidate(c)}
                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                            title="Sửa ứng cử viên"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCandidate(c.id)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                            title="Xóa ứng cử viên"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {posCfg.candidates.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-xs text-slate-400"
                      >
                        Chưa có ứng cử viên nào. Bấm &ldquo;+ Thêm ứng cử viên&rdquo;
                        để bổ sung.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ELECTION UNIT */}
      {subTab === "unit" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-extrabold uppercase text-slate-900">
              Thông tin đơn vị bầu cử & Cuộc họp cộng đồng dân cư
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Tỉnh / Thành phố
                </label>
                <input
                  type="text"
                  value={config.province}
                  onChange={(e) => updateConfig({ province: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Xã / Phường / Đặc khu
                </label>
                <input
                  type="text"
                  value={config.commune}
                  onChange={(e) => updateConfig({ commune: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Thôn / Tổ dân phố
                </label>
                <input
                  type="text"
                  value={config.village}
                  onChange={(e) => updateConfig({ village: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nhiệm kỳ (theo NĐ 185/2026: 05 năm)
                </label>
                <input
                  type="text"
                  value={config.term}
                  onChange={(e) => updateConfig({ term: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Ngày bầu cử
                </label>
                <input
                  type="date"
                  value={config.electionDate}
                  onChange={(e) =>
                    updateConfig({ electionDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Khai mạc
                  </label>
                  <input
                    type="time"
                    value={config.electionTime}
                    onChange={(e) =>
                      updateConfig({ electionTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Kết thúc
                  </label>
                  <input
                    type="time"
                    value={config.electionEndTime}
                    onChange={(e) =>
                      updateConfig({ electionEndTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Địa điểm tổ chức
                </label>
                <input
                  type="text"
                  value={config.location}
                  onChange={(e) => updateConfig({ location: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Tổng số đại diện hộ toàn thôn (N)
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={hasRoster}
                  value={totalHouseholds}
                  onChange={(e) =>
                    updateConfig({
                      totalHouseholds: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Số hộ tham dự / tham gia bỏ phiếu (M)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={hasRoster}
                  value={attendingHouseholds}
                  onChange={(e) =>
                    updateConfig({
                      attendingHouseholds: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold disabled:bg-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                {quorum.isValid ? (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Đủ điều kiện họp cộng đồng dân cư: {quorum.percentage}% (cần
                    tối thiểu {quorum.requiredMin} hộ).
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Chưa đạt &gt;50% hộ tham dự ({quorum.percentage}%, cần từ{" "}
                    {quorum.requiredMin} hộ).
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Backup & Restore */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Sao lưu & Khôi phục dữ liệu (Offline-first)
              </div>
              <div className="text-xs text-slate-500">
                Xuất toàn bộ cấu hình, danh sách hộ và phiếu bầu ra file JSON.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Sao lưu JSON
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                Khôi phục JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportJson(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="h-4 w-4" />
                Làm mới mặc định
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: COMMITTEE */}
      {subTab === "committee" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase text-slate-900">
              <Users className="h-4 w-4 text-blue-600" />
              Danh sách Tổ bầu cử ({config.village.toUpperCase()})
            </h3>
            <button
              type="button"
              onClick={() => openAddPerson("committee")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Thêm nhân sự Tổ bầu cử
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="px-4 py-3 text-center">STT</th>
                  <th className="px-4 py-3">Họ và tên</th>
                  <th className="px-4 py-3 text-center">Chức danh Tổ bầu cử</th>
                  <th className="px-4 py-3 text-center">Số CCCD</th>
                  <th className="px-4 py-3 text-center">Số điện thoại</th>
                  <th className="px-4 py-3 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {committeeMembers.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-extrabold uppercase text-slate-900">
                      {m.fullName}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-bold text-blue-700">
                      {m.role}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">
                      {m.cccd || "—"}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">
                      {m.phone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditCommittee(m)}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                          title="Sửa nhân sự"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            syncCommitteeMembers(
                              committeeMembers.filter((item) => item.id !== m.id)
                            )
                          }
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                          title="Xóa nhân sự"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {committeeMembers.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-slate-400"
                    >
                      Chưa có nhân sự Tổ bầu cử nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: WITNESSES */}
      {subTab === "witnesses" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase text-slate-900">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                Danh sách đại diện hộ chứng kiến ({config.village.toUpperCase()})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Theo Nghị định 59/2023/NĐ-CP, cần ít nhất 02 đại diện hộ gia
                đình chứng kiến việc kiểm phiếu và ký Biên bản Mẫu số 02.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  witnessMembers.length >= 2
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {witnessMembers.length >= 2
                  ? `Đủ (${witnessMembers.length} người)`
                  : `Thiếu (${witnessMembers.length}/2 người)`}
              </span>
              <button
                type="button"
                onClick={() => openAddPerson("witness")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                Thêm hộ chứng kiến
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="px-4 py-3 text-center">STT</th>
                  <th className="px-4 py-3">Họ và tên</th>
                  <th className="px-4 py-3 text-center">Vai trò</th>
                  <th className="px-4 py-3 text-center">Số CCCD</th>
                  <th className="px-4 py-3 text-center">Số điện thoại</th>
                  <th className="px-4 py-3 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {witnessMembers.map((w, idx) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-extrabold uppercase text-slate-900">
                      {w.fullName}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-bold text-emerald-700">
                      {w.role || "Đại diện hộ chứng kiến"}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">
                      {w.cccd || "—"}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">
                      {w.phone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditWitness(w)}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                          title="Sửa người chứng kiến"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            syncWitnessMembers(
                              witnessMembers.filter((item) => item.id !== w.id)
                            )
                          }
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                          title="Xóa người chứng kiến"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {witnessMembers.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-slate-400"
                    >
                      Chưa có đại diện hộ chứng kiến nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Committee / Witness Add-Edit Modal */}
      {personModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSavePerson}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {personModalOpen === "committee"
                  ? editingPersonId
                    ? "Cập nhật nhân sự Tổ bầu cử"
                    : "Thêm nhân sự Tổ bầu cử"
                  : editingPersonId
                  ? "Cập nhật đại diện hộ chứng kiến"
                  : "Thêm đại diện hộ chứng kiến"}
              </h3>
              <button
                type="button"
                onClick={() => setPersonModalOpen(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={personDraft.fullName}
                  onChange={(e) =>
                    setPersonDraft({ ...personDraft, fullName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {personModalOpen === "committee"
                    ? "Chức danh Tổ bầu cử"
                    : "Vai trò"}
                </label>
                {personModalOpen === "committee" ? (
                  <select
                    value={personDraft.role}
                    onChange={(e) =>
                      setPersonDraft({ ...personDraft, role: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Tổ trưởng">Tổ trưởng</option>
                    <option value="Thư ký">Thư ký</option>
                    <option value="Trưởng ban kiểm phiếu">
                      Trưởng ban kiểm phiếu
                    </option>
                    <option value="Ủy viên">Ủy viên</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={personDraft.role}
                    onChange={(e) =>
                      setPersonDraft({ ...personDraft, role: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Số CCCD
                  </label>
                  <input
                    type="text"
                    value={personDraft.cccd}
                    onChange={(e) =>
                      setPersonDraft({ ...personDraft, cccd: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Số điện thoại
                  </label>
                  <input
                    type="text"
                    value={personDraft.phone}
                    onChange={(e) =>
                      setPersonDraft({ ...personDraft, phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPersonModalOpen(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Lưu thông tin
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Candidate Add / Edit Modal */}
      {candModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveCandidate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingCandId
                  ? "Cập nhật ứng cử viên"
                  : "Thêm ứng cử viên mới"}
              </h3>
              <button
                type="button"
                onClick={() => setCandModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Họ và tên ứng cử viên *
                </label>
                <input
                  type="text"
                  required
                  value={candDraft.fullName}
                  onChange={(e) =>
                    setCandDraft({ ...candDraft, fullName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Giới tính
                  </label>
                  <select
                    value={candDraft.gender}
                    onChange={(e) =>
                      setCandDraft({
                        ...candDraft,
                        gender: e.target.value as "Nam" | "Nữ",
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Nam">Nam (Ông)</option>
                    <option value="Nữ">Nữ (Bà)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Ngày sinh / Năm sinh
                  </label>
                  <input
                    type="text"
                    placeholder="13/10/1979"
                    value={candDraft.birthYear}
                    onChange={(e) =>
                      setCandDraft({ ...candDraft, birthYear: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nơi cư trú / Tổ dân cư
                </label>
                <input
                  type="text"
                  value={candDraft.residence}
                  onChange={(e) =>
                    setCandDraft({ ...candDraft, residence: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Ghi chú / Tiểu sử tóm tắt
                </label>
                <input
                  type="text"
                  value={candDraft.notes || ""}
                  onChange={(e) =>
                    setCandDraft({ ...candDraft, notes: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCandModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Lưu ứng cử viên
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
