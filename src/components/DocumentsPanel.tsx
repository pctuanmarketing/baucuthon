"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ElectionState, PositionType } from "@/types/election";
import {
  computePositionResult,
  resolveCommitteeAndWitnesses,
} from "@/lib/election-rules";
import {
  exportMau02Docx,
  exportMau03Docx,
  exportMau04Docx,
} from "@/lib/docx-export";
import {
  exportKichBanHoiNghiDocx,
  exportMau01Docx,
  exportMauTK03Docx,
  exportMauTK04Docx,
  exportMauTK05Docx,
  exportPhieuTruongThonDocx,
} from "@/lib/docx-templates";

type DocTemplateId =
  | "mau_tk03"
  | "mau_01"
  | "kich_ban"
  | "phieu_tt"
  | "mau_tk04"
  | "mau_tk05"
  | "mau_02"
  | "mau_03"
  | "mau_04";

interface DocumentsPanelProps {
  state: ElectionState;
  villageId: string;
  onNavigateToData?: () => void;
}

interface DocDraftFields {
  // Mẫu 01
  recipientName: string;
  meetingTopic: string;
  meetingTime: string;
  meetingLocation: string;
  contactInfo: string;
  documentsList: string;
  // Mẫu TK-03
  tk03Time: string;
  tk03Date: string;
  tk03Present: string;
  tk03Absent: string;
  tk03Reason: string;
  tk03PartyOpinion: string;
  // Kịch bản
  communeDelegates: string;
  partySecretary: string;
  interimHead: string;
  // Mẫu TK-05
  householdRepName: string;
  householdAddress: string;
  deadlineTime: string;
  deadlineDate: string;
}

const DOC_GROUPS: Array<{
  groupTitle: string;
  items: Array<{
    id: DocTemplateId;
    code: string;
    title: string;
    desc: string;
  }>;
}> = [
  {
    groupTitle: "1. Chuẩn bị & Triệu tập Hội nghị",
    items: [
      {
        id: "mau_tk03",
        code: "Mẫu TK-03",
        title: "Biên bản họp giới thiệu Ban TTND",
        desc: "Ban CTMT thôn họp thống nhất danh sách ứng cử BTTND gửi xã trước 15 ngày.",
      },
      {
        id: "mau_01",
        code: "Mẫu số 01",
        title: "Giấy mời họp Cộng đồng dân cư",
        desc: "Giấy mời đại diện hộ gia đình & đại biểu dự hội nghị bầu cử.",
      },
      {
        id: "kich_ban",
        code: "Kịch bản",
        title: "Kịch bản Điều hành Hội nghị",
        desc: "Bản in cầm tay cho Chủ trì đọc tại hội trường (tự điền tên thôn, số hộ, ứng viên).",
      },
    ],
  },
  {
    groupTitle: "2. Phiếu bầu & Phiếu lấy ý kiến",
    items: [
      {
        id: "phieu_tt",
        code: "Phiếu bầu",
        title: "Phiếu bầu Trưởng thôn / Tổ trưởng TDP",
        desc: "Phiếu bỏ phiếu kín (1 người: Đồng ý/Không ĐY; nhiều người: gạch tên).",
      },
      {
        id: "mau_tk04",
        code: "Mẫu TK-04",
        title: "Phiếu bầu Thành viên Ban TTND xã",
        desc: "Danh sách chung toàn xã (15 người) với 2 ô Đồng ý / Không đồng ý.",
      },
      {
        id: "mau_tk05",
        code: "Mẫu TK-05",
        title: "Phiếu lấy ý kiến hộ gia đình (BTTND)",
        desc: "Dùng khi phát phiếu trực tiếp tới hộ gia đình (Trường hợp 1).",
      },
    ],
  },
  {
    groupTitle: "3. Biên bản Kiểm phiếu & Họp thôn",
    items: [
      {
        id: "mau_02",
        code: "Mẫu số 02",
        title: "Biên bản kiểm phiếu tại Hội nghị",
        desc: "Tự động lấy kết quả kiểm phiếu, Ban kiểm phiếu & 02 hộ chứng kiến.",
      },
      {
        id: "mau_03",
        code: "Mẫu số 03",
        title: "Biên bản cuộc họp Cộng đồng dân cư",
        desc: "Tổng hợp diễn biến, tỷ lệ tham dự và kết quả bầu Trưởng thôn + Ban TTND.",
      },
      {
        id: "mau_04",
        code: "Mẫu số 04",
        title: "Biên bản kiểm phiếu lấy ý kiến hộ",
        desc: "Biên bản kiểm phiếu cho hình thức phát phiếu trực tiếp tại hộ gia đình.",
      },
    ],
  },
];

export function DocumentsPanel({
  state,
  villageId,
  onNavigateToData,
}: DocumentsPanelProps) {
  const { config, households } = state;
  const draftKey = `bau_cu_thon_doc_draft_${villageId}`;
  const personnel = resolveCommitteeAndWitnesses(config);

  const [selectedDoc, setSelectedDoc] = useState<DocTemplateId>("mau_02");
  const [targetPosition, setTargetPosition] =
    useState<PositionType>("truong_thon");
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const [draft, setDraft] = useState<DocDraftFields>(() => {
    const defaults: DocDraftFields = {
      recipientName: "",
      meetingTopic: "",
      meetingTime: "",
      meetingLocation: "",
      contactInfo: "",
      documentsList: "",
      tk03Time: "08 giờ 00",
      tk03Date: "",
      tk03Present: "",
      tk03Absent: "0",
      tk03Reason: "không",
      tk03PartyOpinion: "Đã thống nhất giới thiệu nhân sự đủ tiêu chuẩn.",
      communeDelegates: "",
      partySecretary: "",
      interimHead: "",
      householdRepName: "",
      householdAddress: "",
      deadlineTime: "17 giờ 00",
      deadlineDate: "",
    };
    if (typeof window === "undefined") return defaults;
    try {
      const raw = window.localStorage.getItem(draftKey);
      return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<DocDraftFields>) } : defaults;
    } catch {
      return defaults;
    }
  });

  const updateDraft = (patch: Partial<DocDraftFields>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const effectiveConfig = useMemo(() => {
    if (households.length > 0 && config.syncFromRoster) {
      return {
        ...config,
        totalHouseholds: households.length,
        attendingHouseholds: households.filter((h) => h.checkedIn).length,
      };
    }
    return config;
  }, [config, households]);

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

  const activeDocMeta =
    DOC_GROUPS.flatMap((g) => g.items).find((i) => i.id === selectedDoc) ??
    DOC_GROUPS[0].items[0];

  const handleExport = async () => {
    setExportSuccess(null);
    switch (selectedDoc) {
      case "mau_01":
        await exportMau01Docx(effectiveConfig, {
          recipientName: draft.recipientName,
          meetingTopic: draft.meetingTopic,
          meetingTime: draft.meetingTime,
          meetingLocation: draft.meetingLocation,
          contactInfo: draft.contactInfo,
          documentsList: draft.documentsList,
        });
        break;
      case "mau_tk03":
        await exportMauTK03Docx(effectiveConfig, {
          meetingTime: draft.tk03Time,
          meetingDate: draft.tk03Date,
          presentCount: draft.tk03Present,
          absentCount: draft.tk03Absent,
          absentReason: draft.tk03Reason,
          partyOpinion: draft.tk03PartyOpinion,
        });
        break;
      case "kich_ban":
        await exportKichBanHoiNghiDocx(
          effectiveConfig,
          {
            communeDelegates: draft.communeDelegates,
            partySecretary: draft.partySecretary,
            interimHead: draft.interimHead,
          },
          ttResult
        );
        break;
      case "phieu_tt":
        await exportPhieuTruongThonDocx(effectiveConfig);
        break;
      case "mau_tk04":
        await exportMauTK04Docx(effectiveConfig);
        break;
      case "mau_tk05":
        await exportMauTK05Docx(effectiveConfig, {
          householdRepName: draft.householdRepName,
          householdAddress: draft.householdAddress,
          deadlineTime: draft.deadlineTime,
          deadlineDate: draft.deadlineDate,
        });
        break;
      case "mau_02":
        await exportMau02Docx(
          effectiveConfig,
          targetPosition,
          targetPosition === "truong_thon" ? ttResult : bttndResult
        );
        break;
      case "mau_03":
        await exportMau03Docx(effectiveConfig, ttResult, bttndResult);
        break;
      case "mau_04":
        await exportMau04Docx(
          effectiveConfig,
          targetPosition,
          targetPosition === "truong_thon" ? ttResult : bttndResult
        );
        break;
    }
    setExportSuccess(`Đã xuất & tải xuống "${activeDocMeta.code} — ${activeDocMeta.title}.docx"`);
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-5 py-4 text-white shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#fef08a] ring-1 ring-[#CA8A04]/50">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-base font-bold uppercase tracking-wide">
              Hồ sơ &amp; Văn bản Bầu cử (.DOCX)
            </h2>
            <p className="text-xs text-slate-300">
              Tự động tổng hợp thông tin thôn, nhân sự và kết quả kiểm phiếu ra
              file Word chuẩn thể thức để in ký gửi đi
            </p>
          </div>
        </div>
        <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#E0ECFA]">
          9 Biểu mẫu chuẩn NĐ 59/2023 &amp; HD 05
        </span>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Template Catalog (5 cols) */}
        <div className="space-y-4 lg:col-span-5">
          {DOC_GROUPS.map((group) => (
            <div
              key={group.groupTitle}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                {group.groupTitle}
              </div>
              <div className="space-y-2">
                {group.items.map((item) => {
                  const active = selectedDoc === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedDoc(item.id);
                        setExportSuccess(null);
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/30"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            active
                              ? "bg-blue-600 text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.code}
                        </span>
                        <Printer
                          className={`h-3.5 w-3.5 ${
                            active ? "text-blue-600" : "text-slate-400"
                          }`}
                        />
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-slate-900">
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                        {item.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Right: Auto-linked Preview + Extra Fields + Export (7 cols) */}
        <div className="space-y-4 lg:col-span-7">
          {/* Auto-linked Data Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Thông tin tự động nạp từ hệ thống
              </h3>
              {onNavigateToData && (
                <button
                  type="button"
                  onClick={onNavigateToData}
                  className="text-xs font-bold text-blue-700 hover:underline"
                >
                  Chỉnh sửa dữ liệu gốc →
                </button>
              )}
            </div>

            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Đơn vị &amp; Thời gian
                </div>
                <div className="mt-0.5 font-bold text-slate-900">
                  {effectiveConfig.village} • {effectiveConfig.commune}
                </div>
                <div className="text-slate-600">
                  Ngày {effectiveConfig.electionDate} •{" "}
                  {effectiveConfig.location}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Đại diện hộ &amp; Ứng cử viên
                </div>
                <div className="mt-0.5 font-bold text-slate-900">
                  Dự họp: {effectiveConfig.attendingHouseholds}/
                  {effectiveConfig.totalHouseholds} hộ
                </div>
                <div className="text-slate-600">
                  Trưởng thôn: {config.positions.truong_thon.candidates.length}{" "}
                  UV • BTTND: {config.positions.bttnd.candidates.length} UV
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Chủ trì, Thư ký &amp; Ban kiểm phiếu
                </div>
                <div className="mt-0.5 font-bold text-slate-900">
                  Chủ trì: {personnel.headOfCommittee}
                </div>
                <div className="text-slate-600">
                  Thư ký: {personnel.secretary} • Ban KP:{" "}
                  {personnel.tallyMembers.length} người
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Đại diện hộ chứng kiến
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900">
                  <Users className="h-3.5 w-3.5 text-emerald-600" />
                  {personnel.witnesses.length > 0
                    ? personnel.witnesses.map((w) => w.fullName).join(", ")
                    : "Chưa cập nhật"}
                </div>
                {personnel.witnesses.length < 2 && (
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                    <AlertTriangle className="h-3 w-3" />
                    Cần tối thiểu 02 đại diện hộ chứng kiến
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Document-specific Form & Export */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 border-b border-slate-100 pb-3">
              <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-blue-800">
                {activeDocMeta.code}
              </span>
              <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
                {activeDocMeta.title}
              </h3>
              <p className="text-xs text-slate-500">{activeDocMeta.desc}</p>
            </div>

            {/* Position Selector for Mẫu 02 & Mẫu 04 */}
            {(selectedDoc === "mau_02" || selectedDoc === "mau_04") && (
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Chọn nội dung bầu cử cần xuất biên bản:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["truong_thon", "bttnd"] as PositionType[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setTargetPosition(pos)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        targetPosition === pos
                          ? "border-blue-600 bg-blue-50 text-blue-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {pos === "truong_thon"
                        ? "Trưởng thôn / Tổ trưởng TDP"
                        : "Thành viên Ban TTND xã"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Extra Fields */}
            {selectedDoc === "mau_01" && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kính mời Ông/Bà (để trống nếu in giấy mời điền tay hàng loạt)
                  </label>
                  <input
                    type="text"
                    value={draft.recipientName}
                    onChange={(e) =>
                      updateDraft({ recipientName: e.target.value })
                    }
                    placeholder="VD: Đại diện hộ gia đình ông Nguyễn Văn A..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Thời gian họp
                  </label>
                  <input
                    type="text"
                    value={draft.meetingTime}
                    onChange={(e) =>
                      updateDraft({ meetingTime: e.target.value })
                    }
                    placeholder={`${config.electionTime || "07:30"}, ngày ${config.electionDate}`}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Đầu mối liên hệ
                  </label>
                  <input
                    type="text"
                    value={draft.contactInfo}
                    onChange={(e) =>
                      updateDraft({ contactInfo: e.target.value })
                    }
                    placeholder={personnel.headOfCommittee}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {selectedDoc === "mau_tk03" && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Giờ họp hiệp thương
                  </label>
                  <input
                    type="text"
                    value={draft.tk03Time}
                    onChange={(e) => updateDraft({ tk03Time: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Ngày họp hiệp thương
                  </label>
                  <input
                    type="text"
                    value={draft.tk03Date}
                    onChange={(e) => updateDraft({ tk03Date: e.target.value })}
                    placeholder="VD: 12/11/2026"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Số người có mặt
                  </label>
                  <input
                    type="text"
                    value={draft.tk03Present}
                    onChange={(e) =>
                      updateDraft({ tk03Present: e.target.value })
                    }
                    placeholder="VD: 12"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Số người vắng (lý do)
                  </label>
                  <input
                    type="text"
                    value={draft.tk03Absent}
                    onChange={(e) =>
                      updateDraft({ tk03Absent: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Ý kiến của cấp ủy chi bộ thôn
                  </label>
                  <input
                    type="text"
                    value={draft.tk03PartyOpinion}
                    onChange={(e) =>
                      updateDraft({ tk03PartyOpinion: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {selectedDoc === "kich_ban" && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Đại biểu ở xã tham dự
                  </label>
                  <input
                    type="text"
                    value={draft.communeDelegates}
                    onChange={(e) =>
                      updateDraft({ communeDelegates: e.target.value })
                    }
                    placeholder="VD: Đ/c Nguyễn Văn A - PCT UBND xã; Đ/c Trần Thị B - CT UBMTTQ xã"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Bí thư chi bộ thôn
                  </label>
                  <input
                    type="text"
                    value={draft.partySecretary}
                    onChange={(e) =>
                      updateDraft({ partySecretary: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Trưởng thôn lâm thời
                  </label>
                  <input
                    type="text"
                    value={draft.interimHead}
                    onChange={(e) =>
                      updateDraft({ interimHead: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {selectedDoc === "mau_tk05" && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Họ tên đại diện hộ (trống nếu in phát chung)
                  </label>
                  <input
                    type="text"
                    value={draft.householdRepName}
                    onChange={(e) =>
                      updateDraft({ householdRepName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Thời hạn thu phiếu
                  </label>
                  <input
                    type="text"
                    value={draft.deadlineTime}
                    onChange={(e) =>
                      updateDraft({ deadlineTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {(selectedDoc === "phieu_tt" ||
              selectedDoc === "mau_tk04" ||
              selectedDoc === "mau_02" ||
              selectedDoc === "mau_03" ||
              selectedDoc === "mau_04") && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                Toàn bộ danh sách ứng cử viên, Ban kiểm phiếu, Người chứng kiến
                và số liệu kết quả đã được liên kết tự động. Anh chỉ cần bấm
                nút bên dưới để tải file Word về in!
              </div>
            )}

            {exportSuccess && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{exportSuccess}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleExport()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-blue-800"
            >
              <Download className="h-4 w-4" />
              Xuất &amp; Tải file Word (.docx) — {activeDocMeta.code}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
