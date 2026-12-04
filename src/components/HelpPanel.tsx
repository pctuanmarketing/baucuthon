"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  Database,
  FileText,
  HelpCircle,
  LayoutDashboard,
  MonitorPlay,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { AppNavKey } from "@/lib/permissions";

interface HelpPanelProps {
  onNavigate: (nav: AppNavKey) => void;
}

interface FeatureGuideItem {
  num: string;
  title: string;
  nav?: AppNavKey;
  navLabel?: string;
  icon: typeof LayoutDashboard;
  summary: string;
  details: string[];
}

export function HelpPanel({ onNavigate }: HelpPanelProps) {
  const [search, setSearch] = useState("");

  const featureGuides: FeatureGuideItem[] = [
    {
      num: "01",
      title: "Tổng quan Điều hành (Dashboard)",
      nav: "dashboard",
      navLabel: "Mở Dashboard",
      icon: LayoutDashboard,
      summary:
        "Theo dõi tiến độ cuộc họp, túc số >50%, tỷ lệ tham dự từng Tổ dân cư và kết quả kiểm phiếu theo thời gian thực (LIVE).",
      details: [
        "Kiểm tra nhanh 4 điều kiện pháp lý trước khi khai mạc: Danh sách hộ, Ứng cử viên, Không xung đột nhân sự, Đủ tối thiểu 02 hộ chứng kiến.",
        "Bấm vào từng Tổ dân cư (Tổ 1, Tổ 2...) để xem danh sách hộ đã đi / chưa đi bỏ phiếu và copy danh sách đôn đốc nhanh.",
        "Theo dõi bảng xếp hạng LIVE của từng ứng cử viên kèm vạch ngưỡng trúng cử >50%.",
      ],
    },
    {
      num: "02",
      title: "Dữ liệu Bầu cử",
      nav: "data",
      navLabel: "Mở Dữ liệu bầu cử",
      icon: Database,
      summary:
        "Khai báo đơn vị bầu cử, danh sách ứng cử viên Trưởng thôn & Ban TTND (tối đa 30 người), Tổ bầu cử và 02 đại diện hộ chứng kiến.",
      details: [
        "Chọn hình thức bầu cử cho từng vị trí: Bỏ phiếu kín, Biểu quyết giơ tay hoặc Phát phiếu lấy ý kiến hộ gia đình.",
        "Cập nhật Tổ bầu cử (Tổ trưởng, Thư ký, Trưởng ban kiểm phiếu, Ủy viên) và 02 Đại diện hộ chứng kiến — hệ thống tự động điền vào tất cả biên bản.",
        "Cảnh báo tự động nếu phát hiện một người vừa là ứng cử viên vừa nằm trong Tổ kiểm phiếu.",
      ],
    },
    {
      num: "03",
      title: "Cử tri hộ & Điểm danh Nhanh",
      nav: "households",
      navLabel: "Mở Cử tri hộ",
      icon: Users,
      summary:
        "Import danh sách cử tri hộ từ Excel chuẩn, điểm danh siêu tốc bằng STT/Mã thẻ/CCCD/Tên với cảnh báo 3 cấp và âm báo.",
      details: [
        "Tải file mẫu Excel (.xlsx) hoặc import trực tiếp danh sách cử tri chuẩn của thôn (tự động nhận diện cột STT, Mã thẻ, Họ tên, Ngày sinh, CCCD, Tổ).",
        "Nhập nhanh STT/Mã thẻ rồi nhấn Enter: hệ thống ghi nhận tức thì và gom lô đồng bộ nền không bị nghẽn khi đông cử tri.",
        "Cảnh báo 3 cấp trực quan + âm báo: Xanh (thành công), Vàng (trùng số đã bỏ phiếu / trùng tên nhiều hộ / lưu ý phân loại phiếu), Đỏ (số ngoài danh sách).",
      ],
    },
    {
      num: "04",
      title: "Kiểm phiếu Bầu cử",
      nav: "tally",
      navLabel: "Mở Kiểm phiếu",
      icon: ClipboardCheck,
      summary:
        "Nhập kiểm phiếu cho Trưởng thôn (gạch tên hoặc Đồng ý/Không ĐY) và Ban Thanh tra nhân dân (Đồng ý / Không ĐY / Không tính).",
      details: [
        "Tự động mở khóa phân hệ Kiểm phiếu khi hết giờ bỏ phiếu chính thức HOẶC ngay khi 100% cử tri hộ gia đình đã điểm danh bỏ phiếu.",
        "Hỗ trợ 3 chế độ nhập: Nhập từng phiếu siêu tốc, Nhập theo lô hàng loạt, và Nhập tổng hợp biên bản giấy.",
        "Có dải 5 phiếu vừa nhập gần nhất để hoàn tác nhanh, thống kê phân loại phiếu hỏng, và Modal xác nhận an toàn khi bấm Kiểm phiếu lại.",
      ],
    },
    {
      num: "05",
      title: "Kết quả & Biên bản",
      nav: "results",
      navLabel: "Mở Kết quả",
      icon: Award,
      summary:
        "Xếp hạng kết quả trúng cử theo đúng mẫu số pháp lý (N cho Trưởng thôn, M cho Ban TTND), đối soát lượt bầu và xuất biên bản.",
      details: [
        "Hiển thị đối soát khớp 100% giữa số phiếu thu vào, phiếu hợp lệ và tổng lượt bầu cho các ứng cử viên.",
        "Tự động hiển thị Ban kiểm phiếu và 02 Đại diện hộ chứng kiến sẽ được đưa vào biên bản.",
        "Xuất trực tiếp báo cáo Excel, Biên bản Mẫu 02, Mẫu 03 (Họp thôn) và Mẫu 04 (Phát phiếu lấy ý kiến hộ).",
      ],
    },
    {
      num: "06",
      title: "Hồ sơ & Văn bản (.DOCX)",
      nav: "documents",
      navLabel: "Mở Hồ sơ & Văn bản",
      icon: FileText,
      summary:
        "Kho 9 biểu mẫu bầu cử chuẩn NĐ 59/2023 & HD 05 tự động điền dữ liệu thôn để tải về file Word in, ký và gửi đi.",
      details: [
        "Nhóm Chuẩn bị: Mẫu TK-03 (họp giới thiệu BTTND), Mẫu số 01 (Giấy mời họp), Kịch bản điều hành hội nghị cho Chủ trì.",
        "Nhóm Phiếu bầu: Phiếu bầu Trưởng thôn, Mẫu TK-04 (Phiếu bầu Ban TTND 15 người), Mẫu TK-05 (Phiếu lấy ý kiến hộ).",
        "Nhóm Biên bản: Mẫu số 02, Mẫu số 03 và Mẫu số 04; tự lưu nháp các thông tin bổ sung riêng theo từng thôn.",
      ],
    },
    {
      num: "07",
      title: "Hướng dẫn Bầu cử & Kiểm phiếu",
      nav: "guide",
      navLabel: "Mở Hướng dẫn Bầu cử",
      icon: BookOpen,
      summary:
        "Phân hệ tra cứu nhanh quy trình tổ chức hội nghị, thể lệ ghi phiếu hợp lệ/không hợp lệ, công thức tính >50% và phím tắt.",
      details: [
        "Tổng hợp chuẩn xác quy trình 9 bước theo Công văn 3133/UBND-VHXH và Kịch bản của Ủy ban MTTQ xã.",
        "Hướng dẫn xử lý tình huống đặc biệt (họp < 50% hộ tham dự, không bầu được Trưởng thôn, phiếu đánh 2 ô/bỏ trống ở BTTND).",
      ],
    },
    {
      num: "08",
      title: "Hệ thống, Thông báo, Trình chiếu & Mobile",
      nav: "system",
      navLabel: "Mở Hệ thống",
      icon: Settings,
      summary:
        "Quản lý tài khoản 5 cấp phân quyền, khóa chốt dữ liệu, Trung tâm Thông báo phân loại mức độ, Màn hình Trình chiếu và giao diện Mobile/Tablet.",
      details: [
        "Trung tâm Thông báo (nút Chuông góc trên): phân loại Khẩn / Cảnh báo / Thông tin, có đánh dấu đã đọc và nhảy thẳng tới mục cần xử lý.",
        "Khóa chốt dữ liệu sau khi hoàn tất kiểm phiếu để bảo vệ toàn bộ số liệu trước khi xuất biên bản nộp xã.",
        "Hỗ trợ đầy đủ trên điện thoại và tablet với Menu trượt, thanh điều hướng đáy (Bottom Bar) và danh sách hộ dạng thẻ chạm dễ thao tác.",
      ],
    },
  ];

  const faqs = [
    {
      q: "Tại sao tỷ lệ % của Trưởng thôn và Ban TTND tính khác nhau?",
      a: "Theo quy định pháp lý, Trưởng thôn trúng cử phải đạt >50% Tổng số đại diện hộ gia đình toàn thôn (N), còn Thành viên Ban Thanh tra nhân dân tính trên Số đại diện hộ tham dự cuộc họp (M) ở thôn và tổng hợp >50% toàn xã tại cổng Cấp Xã (/xa).",
    },
    {
      q: "Tại sao phân hệ Kiểm phiếu bị khóa hoặc tự động mở khóa?",
      a: "Trong ngày bầu cử chính thức, hệ thống khóa Kiểm phiếu trong giờ bỏ phiếu để tránh kiểm trước giờ quy định. Hệ thống tự động mở khóa khi hết giờ bỏ phiếu HOẶC ngay khi 100% cử tri hộ gia đình đã điểm danh đi bầu. Admin/Quản lý cũng có thể bật Mở khóa thực hành nếu cần chạy thử.",
    },
    {
      q: "Mất mạng đột ngột hoặc bấm F5 khi đang điểm danh/kiểm phiếu thì có mất dữ liệu không?",
      a: "Không. Mọi thao tác đều được lưu đồng bộ tức thì xuống bộ nhớ trình duyệt trước khi gửi lô lên Supabase. Nếu vẫn còn dữ liệu đang chờ đồng bộ, trình duyệt sẽ cảnh báo trước khi tải lại trang và tự gửi nốt dữ liệu lên máy chủ.",
    },
    {
      q: "Thể lệ kiểm phiếu Ban Thanh tra nhân dân 15 người khác gì so với Trưởng thôn?",
      a: "Danh sách Ban TTND gồm 15 người đại diện 15 thôn; cử tri đánh dấu Đồng ý hoặc Không đồng ý cho từng người (không gạch bỏ, có thể đồng ý cả 15 người). Nếu một ứng viên bị bỏ trống hoặc đánh cả 2 ô thì chỉ không tính kết quả cho ứng viên đó, lá phiếu vẫn hợp lệ cho các ứng viên khác.",
    },
  ];

  const q = search.trim().toLowerCase();
  const filteredGuides = useMemo(() => {
    if (!q) return featureGuides;
    return featureGuides.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.details.some((d) => d.toLowerCase().includes(q))
    );
  }, [q]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-5 py-4 text-white shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#fef08a] ring-1 ring-[#CA8A04]/50">
            <HelpCircle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-base font-bold uppercase tracking-wide">
              Trợ giúp &amp; Hướng dẫn Sử dụng Toàn bộ Hệ thống
            </h2>
            <p className="text-xs text-slate-300">
              Cẩm nang chi tiết 8 phân hệ phần mềm BauCuThon • Hỗ trợ Desktop,
              Tablet &amp; Điện thoại
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("guide")}
          className="inline-flex items-center gap-2 rounded-xl bg-[#CA8A04] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700"
        >
          <BookOpen className="h-4 w-4" />
          Mở phân hệ Hướng dẫn Bầu cử &amp; Kiểm phiếu
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick Search + Quick Role Summary */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Tìm kiếm nhanh hướng dẫn tính năng:
          </label>
          <div className="relative">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Gõ từ khóa: điểm danh, kiểm phiếu, excel, mẫu 02, 15 người, khóa chốt..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-blue-600" />
            <div className="text-xs">
              <div className="font-bold text-slate-900">
                Hỗ trợ đa thiết bị &amp; Trình chiếu
              </div>
              <div className="text-slate-500">
                Dùng tốt trên máy tính bàn kiểm phiếu &amp; điện thoại đôn đốc
                tại tổ.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1">
              <Bell className="h-3.5 w-3.5 text-rose-600" />
              Thông báo 3 cấp
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1">
              <MonitorPlay className="h-3.5 w-3.5 text-amber-600" />
              Trình chiếu LIVE
            </span>
          </div>
        </div>
      </div>

      {/* 8-Module Guide Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredGuides.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.num}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0ECFA] text-[#0F2C59]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="font-mono text-[10px] font-extrabold text-blue-700">
                        PHÂN HỆ {item.num}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                  {item.nav && (
                    <button
                      type="button"
                      onClick={() => onNavigate(item.nav!)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                    >
                      {item.navLabel}
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-700">
                  {item.summary}
                </p>

                <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  {item.details.map((detail, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                      <span className="leading-relaxed">{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* FAQ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#0F2C59]">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Câu hỏi thường gặp khi vận hành (FAQ)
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
