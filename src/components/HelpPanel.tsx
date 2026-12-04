"use client";

import React from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  HelpCircle,
  Keyboard,
  MonitorPlay,
  Scale,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";

interface HelpPanelProps {
  onNavigate: (
    nav:
      | "dashboard"
      | "data"
      | "households"
      | "tally"
      | "results"
      | "system"
  ) => void;
}

export function HelpPanel({ onNavigate }: HelpPanelProps) {
  const steps = [
    {
      num: "01",
      title: "Cấu hình Hệ thống & Khung giờ",
      nav: "system" as const,
      icon: Settings,
      desc: "Thiết lập Ngày bầu cử chính thức, giờ khai mạc (bắt đầu bỏ phiếu) và giờ đóng hòm phiếu. Ngoài ngày chính thức, hệ thống tự mở chế độ Thực hành để Tổ bầu cử chạy thử.",
    },
    {
      num: "02",
      title: "Nhập Dữ liệu Bầu cử",
      nav: "data" as const,
      icon: Database,
      desc: "Nhập danh sách ứng cử viên cho 2 vị trí (Trưởng thôn & Ban Thanh tra nhân dân), thông tin đơn vị bầu cử, danh sách Tổ bầu cử và tối thiểu 02 đại diện hộ chứng kiến.",
    },
    {
      num: "03",
      title: "Import & Điểm danh Cử tri hộ",
      nav: "households" as const,
      icon: Users,
      desc: "Tải file Excel mẫu (.xlsx), điền danh sách hộ gia đình và Import vào hệ thống. Khi cử tri hộ đến họp/bỏ phiếu, nhập Số thẻ/STT để điểm danh; hệ thống tự đồng bộ Tổng hộ (N) và Hộ dự họp (M).",
    },
    {
      num: "04",
      title: "Kiểm phiếu Bầu cử",
      nav: "tally" as const,
      icon: ClipboardCheck,
      desc: "Từ giờ kết thúc bỏ phiếu, hệ thống tự mở khóa bàn kiểm phiếu. Hỗ trợ nhập từng phiếu (Đồng ý/Không đồng ý cho 1 ứng viên, hoặc Gạch tên nhanh cho >1 ứng viên) và Nhập theo lô hàng loạt.",
    },
    {
      num: "05",
      title: "Kết quả, Trình chiếu & Biên bản",
      nav: "results" as const,
      icon: FileSpreadsheet,
      desc: "Xem bảng xếp hạng, cột Trúng cử tự động theo ngưỡng >50%, đối soát lượt bầu và xuất trực tiếp Biên bản Mẫu 02, Mẫu 03 (.docx) hoặc báo cáo Excel (.xlsx). Bật /present để chiếu hội trường.",
    },
  ];

  const shortcuts = [
    {
      key: "1 – 9",
      mode: "Nhiều ứng cử viên (>1)",
      desc: "Chọn/bỏ chọn số thứ tự ứng cử viên bị gạch tên trên lá phiếu",
    },
    {
      key: "Enter (2 lần)",
      mode: "Nhiều ứng cử viên (>1)",
      desc: "Lần 1 xem trước người được bầu; lần 2 xác nhận lưu lá phiếu",
    },
    {
      key: "1 hoặc Y",
      mode: "1 ứng cử viên",
      desc: "Ghi nhận nhanh 1 phiếu hợp lệ — Đồng ý (Tán thành)",
    },
    {
      key: "2 hoặc N",
      mode: "1 ứng cử viên",
      desc: "Ghi nhận nhanh 1 phiếu hợp lệ — Không đồng ý",
    },
    {
      key: "0 hoặc E",
      mode: "Tất cả chế độ",
      desc: "Đánh dấu lá phiếu hiện tại là Phiếu không hợp lệ",
    },
    {
      key: "Backspace",
      mode: "Tất cả chế độ",
      desc: "Hoàn tác (xóa) lá phiếu vừa nhập gần nhất",
    },
  ];

  const faqs = [
    {
      q: "Tại sao phân hệ Kiểm phiếu bị khóa trong giờ bỏ phiếu?",
      a: "Theo quy định bầu cử, việc mở hòm phiếu và kiểm phiếu chỉ được thực hiện sau khi kết thúc giờ bỏ phiếu trong ngày chính thức. Nếu Tổ bầu cử cần chạy thử nghiệm trước ngày bầu cử hoặc bật mở khóa thực hành, hãy vào mục Hệ thống.",
    },
    {
      q: "Cách tính tỷ lệ >50% giữa Trưởng thôn và Ban Thanh tra nhân dân khác nhau thế nào?",
      a: "Trưởng thôn tính trên Tổng số đại diện hộ gia đình toàn thôn (N). Thành viên Ban Thanh tra nhân dân tính trên Số đại diện hộ tham dự cuộc họp / tham gia bỏ phiếu (M), chọn từ cao xuống thấp đến đủ chỉ tiêu phân bổ.",
    },
    {
      q: "Tại sao có 1 ứng cử viên lại không nhập số gạch tên?",
      a: "Theo thể lệ bầu cử, khi chỉ có 01 ứng cử viên duy nhất, lá phiếu dùng hình thức lấy ý kiến Đồng ý (Tán thành) hoặc Không đồng ý. Hệ thống tự động chuyển giao diện phù hợp theo số lượng ứng cử viên bạn đã cấu hình.",
    },
    {
      q: "Làm sao sao lưu hoặc chuyển dữ liệu sang máy tính khác tại Nhà văn hóa?",
      a: "Hệ thống chạy Offline-first và tự lưu trên trình duyệt (IndexedDB). Bạn chỉ cần vào mục Hệ thống → Tải sao lưu (.json), sau đó sang máy tính khác chọn Khôi phục (.json).",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Navy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-6 py-5 text-white shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#fef08a] ring-1 ring-[#CA8A04]/50">
            <HelpCircle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-lg font-bold uppercase tracking-wide sm:text-xl">
              Hướng dẫn sử dụng Hệ thống Bầu cử cấp Thôn
            </h2>
            <p className="mt-0.5 text-xs text-[#E0ECFA]/85">
              Quy trình 5 bước chuẩn nghiệp vụ, phím tắt kiểm phiếu siêu tốc &amp;
              căn cứ pháp lý áp dụng
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/present"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#CA8A04] px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            <MonitorPlay className="h-4 w-4" />
            Mở màn hình Trình chiếu
          </a>
        </div>
      </div>

      {/* 5-Step Workflow */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#0F2C59]">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Quy trình 5 bước vận hành tại Hội nghị Bầu cử
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F4F6F9]/70 p-4 transition hover:border-[#1D4ED8]/40 hover:bg-white"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="rounded-lg bg-[#0F2C59] px-2.5 py-1 font-mono text-xs font-extrabold text-[#fef08a]">
                      Bước {s.num}
                    </span>
                    <Icon className="h-4 w-4 text-[#1D4ED8]" />
                  </div>
                  <h4 className="text-sm font-bold text-[#0F2C59]">
                    {s.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {s.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(s.nav)}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                >
                  Đi tới mục này <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Shortcuts + Legal Basis */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Shortcuts Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#0F2C59]">
            <Keyboard className="h-4 w-4 text-[#1D4ED8]" />
            Bảng phím tắt tại bàn Kiểm phiếu siêu tốc
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="px-3.5 py-2.5">Phím tắt</th>
                  <th className="px-3.5 py-2.5">Áp dụng</th>
                  <th className="px-3.5 py-2.5">Chức năng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shortcuts.map((row) => (
                  <tr key={row.key}>
                    <td className="px-3.5 py-2.5">
                      <kbd className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono font-bold text-[#0F2C59]">
                        {row.key}
                      </kbd>
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-[#1D4ED8]">
                      {row.mode}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Legal Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#0F2C59]">
            <Scale className="h-4 w-4 text-[#B91C1C]" />
            Căn cứ pháp lý &amp; Công thức Trúng cử
          </h3>
          <div className="space-y-2.5 text-xs leading-relaxed text-slate-700">
            <div className="rounded-xl border border-[#E0ECFA] bg-[#E0ECFA]/50 p-3">
              <div className="font-bold text-[#0F2C59]">
                1. Bầu Trưởng thôn / Tổ trưởng TDP
              </div>
              <p className="mt-0.5 text-slate-600">
                Trúng cử khi đạt <strong>&gt; 50% tổng số đại diện hộ toàn thôn (N)</strong>{" "}
                tán thành. Nhiệm kỳ thống nhất 05 năm theo{" "}
                <strong>Nghị định 185/2026/NĐ-CP</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-[#E0ECFA] bg-[#E0ECFA]/50 p-3">
              <div className="font-bold text-[#0F2C59]">
                2. Bầu Thành viên Ban Thanh tra nhân dân
              </div>
              <p className="mt-0.5 text-slate-600">
                Cuộc họp hợp lệ khi có &gt;50% hộ tham dự. Trúng cử khi đạt{" "}
                <strong>&gt; 50% số hộ dự họp / bỏ phiếu (M)</strong> tín nhiệm,
                xếp từ cao xuống thấp đến đủ chỉ tiêu phân bổ (linh hoạt theo{" "}
                <strong>Luật Thực hiện dân chủ ở cơ sở sửa đổi 2026</strong>).
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>
                Biểu mẫu xuất ra tuân thủ <strong>Mẫu số 02</strong> (Biên bản
                kiểm phiếu) &amp; <strong>Mẫu số 03</strong> (Biên bản cuộc họp)
                kèm theo <strong>Nghị định 59/2023/NĐ-CP</strong>.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Official Meeting Script (3133/UBND-VHXH & Góp ý MT) */}
      <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#0F2C59]">
          <BookOpen className="h-4 w-4 text-indigo-600" />
          Kịch bản Điều hành Hội nghị Bầu cử (Công văn 3133/UBND &amp; UBMTTQ)
        </h3>
        <ol className="grid gap-2.5 text-xs text-slate-700 md:grid-cols-2">
          {[
            "1. Tuyên bố lý do, giới thiệu đại biểu (07:30 – 08:00), kiểm tra túc số >50% đại diện hộ gia đình tham dự.",
            "2. Thông qua chương trình; biểu quyết cử Thư ký cuộc họp (>50% đại diện hộ dự họp giơ tay đồng ý).",
            "3. Công bố Quyết định 1954/QĐ-UBND (bầu Trưởng thôn), Quyết định thành lập Tổ bầu cử, Tiêu chuẩn Trưởng thôn & Quyết định 87/QĐ-MTTQ-BTT (bầu Ban TTND).",
            "4. Ban Công tác Mặt trận giới thiệu danh sách ứng cử Trưởng thôn và danh sách chung 15 người ứng cử Ban TTND xã; mời đại diện hộ tự ứng cử, đề cử.",
            "5. Thảo luận, biểu quyết thống nhất danh sách ứng cử viên và biểu quyết chọn hình thức bầu (Bỏ phiếu kín hoặc Giơ tay, đạt >50% hộ dự họp đồng ý).",
            "6. Nếu Bỏ phiếu kín: Hướng dẫn thể lệ (Ban TTND đánh dấu X vào ô Đồng ý hoặc Không đồng ý cho từng người; bỏ trống/đánh 2 ô thì không tính kết quả cho người đó), phát 2 phiếu khác màu cùng lúc.",
            "7. Nếu Giơ tay: Biểu quyết bầu Trưởng thôn xong mới tiếp tục biểu quyết bầu Ban Thanh tra nhân dân xã.",
            "8. Kiểm phiếu công khai (có mặt 02 đại diện hộ chứng kiến), lập Biên bản Mẫu 02 (03 bản) và Biên bản cuộc họp Mẫu 03.",
            "9. Công bố kết quả tại chỗ, mời người trúng cử Trưởng thôn ra mắt. Bàn giao hồ sơ về UBND & UBMTTQ xã ngày 07/12/2026.",
          ].map((line, i) => (
            <li
              key={i}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 leading-relaxed"
            >
              {line}
            </li>
          ))}
        </ol>
      </div>

      {/* FAQ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#0F2C59]">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Câu hỏi thường gặp (FAQ)
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {faqs.map((item, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-[#F4F6F9]/60 p-4"
            >
              <div className="text-xs font-bold text-[#0F2C59]">{item.q}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
