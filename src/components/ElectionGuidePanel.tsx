"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Keyboard,
  Scale,
  Users,
  Vote,
  XCircle,
} from "lucide-react";
import { AppNavKey } from "@/lib/permissions";
import { ElectionState } from "@/types/election";

interface ElectionGuidePanelProps {
  state: ElectionState;
  onNavigate: (nav: AppNavKey) => void;
}

type GuideTab = "meeting" | "ballot_rules" | "tally_process" | "shortcuts";

export function ElectionGuidePanel({
  state,
  onNavigate,
}: ElectionGuidePanelProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>("meeting");
  const { config } = state;

  const tabs: Array<{ id: GuideTab; label: string; icon: typeof BookOpen }> = [
    { id: "meeting", label: "1. Quy trình Cuộc họp", icon: Users },
    { id: "ballot_rules", label: "2. Thể lệ Ghi phiếu", icon: Vote },
    { id: "tally_process", label: "3. Quy trình & Công thức Kiểm phiếu", icon: Calculator },
    { id: "shortcuts", label: "4. Phím tắt & Mẹo Nhập nhanh", icon: Keyboard },
  ];

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-5 py-4 text-white shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#fef08a] ring-1 ring-[#CA8A04]/50">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-base font-bold uppercase tracking-wide">
              Hướng dẫn Nghiệp vụ Bầu cử &amp; Kiểm phiếu
            </h2>
            <p className="text-xs text-slate-300">
              Căn cứ Luật Thực hiện dân chủ ở cơ sở, NĐ 59/2023/NĐ-CP, NĐ
              185/2026/NĐ-CP, CV 3133/UBND-VHXH &amp; HD 05/UBMTTQVN
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("tally")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
          >
            <ClipboardCheck className="h-4 w-4" />
            Vào Kiểm phiếu
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("documents")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            <FileText className="h-4 w-4" />
            Mở Hồ sơ &amp; Văn bản
          </button>
        </div>
      </div>

      {/* Segmented Sub-tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:flex-none ${
                active
                  ? "bg-[#0F2C59] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Quy trình Cuộc họp */}
      {activeTab === "meeting" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase text-[#0F2C59]">
              <Users className="h-4 w-4 text-blue-600" />
              Trình tự 9 bước tổ chức Hội nghị Cộng đồng Dân cư ({config.village})
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                {
                  step: "Bước 1",
                  title: "Kiểm tra túc số & Khai mạc (07:30)",
                  desc: "Điểm danh đại diện hộ gia đình. Cuộc họp chỉ được tiến hành hợp lệ khi có trên 50% tổng số đại diện hộ gia đình trong thôn tham dự.",
                },
                {
                  step: "Bước 2",
                  title: "Thông qua chương trình & Cử Thư ký",
                  desc: "Tổ trưởng Tổ bầu cử tuyên bố lý do, giới thiệu đại biểu, thông qua chương trình và lấy biểu quyết giơ tay cử Thư ký (>50% hộ dự họp đồng ý).",
                },
                {
                  step: "Bước 3",
                  title: "Công bố Quyết định & Tiêu chuẩn",
                  desc: "Công bố QĐ 1954/QĐ-UBND (bầu Trưởng thôn), QĐ thành lập Tổ bầu cử, Tiêu chuẩn Trưởng thôn (QĐ 996-QĐ/TU) và QĐ 87/QĐ-MTTQ-BTT (bầu Ban TTND).",
                },
                {
                  step: "Bước 4",
                  title: "Giới thiệu Ứng cử viên & Đề cử tại chỗ",
                  desc: "Ban CTMT thôn giới thiệu danh sách ứng cử Trưởng thôn và danh sách chung 15 người ứng cử Ban TTND xã; mời đại diện hộ tự ứng cử hoặc đề cử thêm.",
                },
                {
                  step: "Bước 5",
                  title: "Thảo luận & Chốt danh sách ứng cử",
                  desc: "Chủ trì tổng hợp ý kiến, biểu quyết thông qua danh sách chính thức người ứng cử Trưởng thôn và Ban TTND xã.",
                },
                {
                  step: "Bước 6",
                  title: "Biểu quyết chọn Hình thức Bầu cử",
                  desc: "Biểu quyết giơ tay chọn Bỏ phiếu kín hoặc Giơ tay trực tiếp (hình thức được chọn khi có >50% đại diện hộ dự họp đồng ý).",
                },
                {
                  step: "Bước 7",
                  title: "Phát phiếu & Bỏ phiếu (2 phiếu khác màu)",
                  desc: "Nếu bỏ phiếu kín: Bầu Ban kiểm phiếu (3-5 người), mời 02 đại diện hộ chứng kiến, phổ biến thể lệ, phát 2 phiếu khác màu cùng lúc và bỏ vào thùng phiếu.",
                },
                {
                  step: "Bước 8",
                  title: "Kiểm phiếu công khai & Lập Biên bản",
                  desc: "Niêm phong phiếu thừa trước khi mở thùng; kiểm phiếu tại chỗ trước mặt 02 đại diện hộ chứng kiến; lập Biên bản Mẫu 02 (03 bản) và Mẫu 03.",
                },
                {
                  step: "Bước 9",
                  title: "Công bố kết quả & Nộp hồ sơ",
                  desc: "Công bố kết quả ngay tại hội nghị, mời Trưởng thôn trúng cử ra mắt. Ngày 07/12/2026 nộp hồ sơ về UBND xã (Phòng VH-XH) & UBMTTQ xã.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#0F2C59] px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {item.step}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Special cases */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
              <div className="mb-1.5 flex items-center gap-2 font-extrabold uppercase text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Trường hợp 1: Cuộc họp dưới 50% hộ tham dự
              </div>
              <p className="leading-relaxed">
                Không được tiến hành biểu quyết ngay tại cuộc họp. Phải lập kế
                hoạch thành lập Tổ phát phiếu (3-5 người) phát phiếu trực tiếp
                đến từng hộ gia đình (Mẫu TK-05), kiểm phiếu với 02 hộ chứng
                kiến và lập <strong>Biên bản Mẫu số 04</strong>. Kết quả thông
                qua khi có &gt;50% tổng số hộ toàn thôn tán thành.
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-950">
              <div className="mb-1.5 flex items-center gap-2 font-extrabold uppercase text-rose-900">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                Trường hợp 2: Không bầu được Trưởng thôn
              </div>
              <p className="leading-relaxed">
                Tổ bầu cử lập biên bản nêu rõ lý do, báo cáo UBND xã xem xét
                quyết định tổ chức bầu lại theo đúng trình tự ban đầu. Trong thời
                gian chưa bầu được (không quá 06 tháng), Chủ tịch UBND xã chỉ
                định Trưởng thôn lâm thời để điều hành.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Thể lệ Ghi phiếu & Hợp lệ / Không hợp lệ */}
      {activeTab === "ballot_rules" && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Truong Thon Rules */}
            <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold uppercase text-blue-900">
                <Vote className="h-4 w-4 text-blue-600" />
                Phiếu bầu Trưởng thôn / Tổ trưởng TDP
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                <li>
                  • <strong>Nếu có 01 ứng cử viên:</strong> Cử tri đánh dấu{" "}
                  <code className="rounded bg-slate-100 px-1 font-bold">(X)</code>{" "}
                  vào 01 trong 02 ô <strong>Đồng ý</strong> hoặc{" "}
                  <strong>Không đồng ý</strong>. Đánh cả 2 ô hoặc bỏ trống cả 2 ô
                  là <em>phiếu không hợp lệ</em>.
                </li>
                <li>
                  • <strong>Nếu có từ 02 ứng cử viên trở lên:</strong> Cử tri{" "}
                  <strong>gạch ngang họ và tên</strong> người không tín nhiệm,
                  chỉ để lại tối đa <strong>01 người</strong>. Gạch hết tất cả
                  hoặc để lại từ 2 người trở lên là <em>phiếu không hợp lệ</em>.
                </li>
              </ul>
            </div>

            {/* Ban TTND Rules */}
            <div className="rounded-2xl border border-purple-200 bg-white p-5 shadow-sm">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold uppercase text-purple-900">
                <Scale className="h-4 w-4 text-purple-600" />
                Phiếu bầu Ban Thanh tra nhân dân (15 người - Mẫu TK-04)
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                <li>
                  • Danh sách chung toàn xã gồm 15 người đại diện 15 thôn;{" "}
                  <strong>không gạch bỏ ứng viên nào</strong>.
                </li>
                <li>
                  • Với <strong>từng người</strong>, cử tri đánh dấu{" "}
                  <code className="rounded bg-slate-100 px-1 font-bold">(X)</code>{" "}
                  vào ô <strong>Đồng ý</strong> hoặc{" "}
                  <strong>Không đồng ý</strong> (có quyền đồng ý cả 15/15 người).
                </li>
                <li>
                  • <strong>Điểm lưu ý quan trọng:</strong> Nếu đối với một người
                  nào đó cử tri <em>đánh dấu cả 2 ô hoặc không đánh dấu ô nào</em>
                  , thì{" "}
                  <strong className="text-purple-800">
                    không tính kết quả cho người đó
                  </strong>{" "}
                  (lá phiếu vẫn hợp lệ để tính cho những người còn lại).
                </li>
              </ul>
            </div>
          </div>

          {/* Valid vs Invalid Comparison */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
              <h4 className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Điều kiện Phiếu Hợp lệ
              </h4>
              <ul className="space-y-1.5 text-xs text-emerald-950">
                <li>✓ Phiếu đúng mẫu do Tổ bầu cử / Ban kiểm phiếu phát ra.</li>
                <li>✓ Có đóng dấu của UBND xã (Trưởng thôn) hoặc Ủy ban MTTQ xã (Ban TTND).</li>
                <li>✓ Đánh dấu rõ ràng đúng quy định cho từng vị trí.</li>
                <li>✓ Không viết thêm tên người ngoài danh sách hoặc ký hiệu lạ.</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5">
              <h4 className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase text-rose-800">
                <XCircle className="h-4 w-4 text-rose-600" />
                Các trường hợp Phiếu Không Hợp lệ (Toàn phiếu)
              </h4>
              <ul className="space-y-1.5 text-xs text-rose-950">
                <li>✕ Phiếu không do Ban kiểm phiếu phát ra hoặc không có dấu hợp lệ.</li>
                <li>✕ Phiếu ghi thêm tên người ngoài danh sách hoặc ghi thêm nội dung khác.</li>
                <li>✕ Phiếu rách nát không nhận dạng được hoặc tẩy xóa sửa chữa không rõ.</li>
                <li>✕ Đối với phiếu Trưởng thôn: gạch hết tất cả hoặc để lại quá 01 người.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Quy trình & Công thức Kiểm phiếu */}
      {activeTab === "tally_process" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase text-[#0F2C59]">
              <Calculator className="h-4 w-4 text-blue-600" />
              Công thức Tính Ngưỡng Trúng cử (&gt;50%) Chuẩn Pháp lý
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs">
                <div className="font-extrabold uppercase text-blue-900">
                  1. Bầu cử Trưởng thôn / Tổ trưởng TDP
                </div>
                <p className="mt-1 text-slate-700">
                  Mẫu số xét trúng cử là{" "}
                  <strong>Tổng số đại diện hộ gia đình toàn thôn (N)</strong>.
                </p>
                <div className="mt-2 rounded-lg bg-white px-3 py-2 font-mono text-xs font-bold text-blue-800 ring-1 ring-blue-200">
                  Số phiếu trúng cử ≥ ⌊N / 2⌋ + 1
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Ví dụ: Thôn có 659 hộ → Ngưỡng &gt;50% là từ{" "}
                  <strong>330 phiếu</strong> trở lên.
                </p>
              </div>

              <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 text-xs">
                <div className="font-extrabold uppercase text-purple-900">
                  2. Bầu cử Thành viên Ban Thanh tra nhân dân xã
                </div>
                <p className="mt-1 text-slate-700">
                  Tại thôn tính trên <strong>Số hộ dự họp (M)</strong>; kết quả
                  trúng cử chính thức tổng hợp tại <strong>Cấp Xã (/xa)</strong>{" "}
                  trên <strong>Tổng số đại diện hộ toàn xã</strong>.
                </p>
                <div className="mt-2 rounded-lg bg-white px-3 py-2 font-mono text-xs font-bold text-purple-800 ring-1 ring-purple-200">
                  Phiếu Đồng ý toàn xã ≥ ⌊Tổng hộ toàn xã / 2⌋ + 1
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Tổng hợp từ 15 thôn và lập Biên bản Mẫu 02 riêng cho từng thôn.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-extrabold uppercase text-[#0F2C59]">
              Quy trình 5 bước Kiểm phiếu &amp; Đối soát Số liệu
            </h3>
            <ol className="space-y-2.5 text-xs text-slate-700">
              <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                <strong>Bước 1 — Niêm phong phiếu thừa:</strong> Trước khi mở
                thùng phiếu, kiểm đếm và niêm phong số phiếu không sử dụng (Phiếu
                nhận vào − Phiếu phát ra − Phiếu đổi hỏng = Phiếu còn lại).
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                <strong>Bước 2 — Mở thùng phiếu có chứng kiến:</strong> Mời đủ
                tối thiểu <strong>02 đại diện hộ gia đình</strong> (không phải
                ứng cử viên) chứng kiến từ lúc mở thùng đến khi kiểm xong.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                <strong>Bước 3 — Phân loại &amp; Nhập máy:</strong> Đếm tổng số
                phiếu thu về (phải ≤ số phiếu phát ra), phân loại phiếu hợp lệ /
                không hợp lệ rồi nhập vào phần mềm.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                <strong>Bước 4 — Đối soát chéo:</strong> Kiểm tra{" "}
                <code>Phiếu hợp lệ + Phiếu không hợp lệ = Phiếu thu vào</code>{" "}
                và kiểm tra đối soát tổng lượt bầu tại mục Kết quả.
              </li>
              <li className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                <strong>Bước 5 — Khóa chốt &amp; Ký Biên bản:</strong> Sau khi
                khớp 100%, Quản trị viên bấm Khóa chốt dữ liệu tại Hệ thống và
                xuất <strong>Mẫu 02 (03 bản)</strong> để Ban kiểm phiếu + 02 hộ
                chứng kiến ký tên.
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* TAB 4: Phím tắt & Mẹo nhập siêu tốc */}
      {activeTab === "shortcuts" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase text-[#0F2C59]">
              <Keyboard className="h-4 w-4 text-blue-600" />
              Phím tắt Kiểm phiếu Siêu tốc
            </h3>
            <div className="space-y-2 text-xs">
              {[
                {
                  key: "1 hoặc Y",
                  desc: "Chế độ 1 ứng cử viên: Lưu ngay phiếu ĐỒNG Ý.",
                },
                {
                  key: "2 hoặc N",
                  desc: "Chế độ 1 ứng cử viên: Lưu ngay phiếu KHÔNG ĐỒNG Ý.",
                },
                {
                  key: "0 hoặc E",
                  desc: "Đánh dấu PHIẾU KHÔNG HỢP LỆ (hỏng toàn phiếu).",
                },
                {
                  key: "Backspace",
                  desc: "Chế độ 1 ứng viên: Hoàn tác xóa phiếu vừa nhập gần nhất.",
                },
                {
                  key: "134 + Enter 2 lần",
                  desc: "Nhiều ứng viên (Trưởng thôn): Gạch STT 1, 3, 4 rồi lưu.",
                },
                {
                  key: "3 7 x5 + Enter",
                  desc: "Ban TTND 15 người: Không đồng ý 3, 7; Không tính số 5; Đồng ý các số còn lại.",
                },
              ].map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <code className="shrink-0 rounded bg-[#0F2C59] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {s.key}
                  </code>
                  <span className="text-right text-slate-700">{s.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase text-[#0F2C59]">
              <ClipboardCheck className="h-4 w-4 text-emerald-600" />
              Mẹo Điểm danh &amp; Kiểm phiếu Không bị Lỗi
            </h3>
            <ul className="space-y-2.5 text-xs leading-relaxed text-slate-700">
              <li>
                • <strong>Điểm danh đông cử tri:</strong> Chỉ cần gõ số STT hoặc
                quét mã thẻ rồi nhấn Enter liên tục — hệ thống tự xóa ô nhập và
                gom lô đồng bộ mỗi 150ms, không cần chờ mạng.
              </li>
              <li>
                • <strong>Nghe âm báo khi điểm danh:</strong> Tiếng bíp cao là
                thành công; 2 tiếng trầm là cảnh báo trùng hoặc trùng tên; tiếng
                trầm dài là số ngoài danh sách.
              </li>
              <li>
                • <strong>Tích “Lưu nhanh 1 lần Enter”:</strong> Khi kiểm phiếu
                quen tay, tích tùy chọn này ngay dưới ô nhập để lưu chỉ với 1 lần
                bấm Enter.
              </li>
              <li>
                • <strong>Kiểm tra dải 5 phiếu gần nhất:</strong> Nếu đọc nhầm 1
                lá phiếu, bấm nút <em>Hoàn tác phiếu #...</em> ngay dưới ô nhập
                để sửa tức thì.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
