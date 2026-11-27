"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  FileText,
  Lock,
  LogIn,
  MonitorPlay,
  Scale,
  ShieldCheck,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import {
  ElectionState,
  SystemUser,
  UserRole,
  UserScope,
  VillageTenant,
} from "@/types/election";

interface LandingGateProps {
  state: ElectionState;
  villages?: VillageTenant[];
  activeVillageId?: string;
  onSelectVillage?: (villageId: string) => void;
  onUpdateState: (next: ElectionState) => void;
  onLoginSuccess?: () => void;
  isAlreadyLoggedIn?: boolean;
}

export function LandingGate({
  state,
  villages = [],
  activeVillageId,
  onSelectVillage,
  onUpdateState,
  onLoginSuccess,
  isAlreadyLoggedIn = false,
}: LandingGateProps) {
  const [authTab, setAuthTab] = useState<"login" | "register">("login");

  // Register form
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regRole, setRegRole] = useState<UserRole>("EDITOR");
  const [regScope, setRegScope] = useState<UserScope>("truong_thon");
  const [regFeedback, setRegFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Login form
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegFeedback(null);

    const emailClean = regEmail.trim().toLowerCase();
    if (!regName.trim() || !emailClean) {
      setRegFeedback({
        type: "error",
        text: "Vui lòng nhập đầy đủ Họ tên và Email.",
      });
      return;
    }
    if (regPassword.length < 6) {
      setRegFeedback({
        type: "error",
        text: "Mật khẩu phải có tối thiểu 6 ký tự.",
      });
      return;
    }

    const existingUsers = state.config.systemUsers ?? [];
    if (existingUsers.some((u) => u.email.toLowerCase() === emailClean)) {
      setRegFeedback({
        type: "error",
        text: "Email này đã tồn tại trên hệ thống.",
      });
      return;
    }

    const newUser: SystemUser = {
      id: `u-${Date.now()}`,
      villageId: activeVillageId || state.id,
      fullName: regName.trim().toUpperCase(),
      email: emailClean,
      phone: regPhone.trim(),
      role: regRole,
      scope: regRole === "EDITOR" ? regScope : "all",
      status: "pending",
      password: regPassword,
    };

    onUpdateState({
      ...state,
      config: {
        ...state.config,
        systemUsers: [...existingUsers, newUser],
      },
    });

    setRegName("");
    setRegEmail("");
    setRegPhone("");
    setRegPassword("");
    setRegFeedback({
      type: "success",
      text: "Đã gửi yêu cầu đăng ký! Tài khoản đang CHỜ QUẢN TRỊ VIÊN DUYỆT VÀ CẤP QUYỀN tại mục Hệ thống.",
    });
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const emailClean = loginEmail.trim().toLowerCase();
    const users = state.config.systemUsers ?? [];
    const found = users.find((u) => u.email.toLowerCase() === emailClean);

    if (!found) {
      setLoginError("Không tìm thấy tài khoản với email này.");
      return;
    }
    const expectedPw = found.password || "123456";
    if (loginPassword !== expectedPw) {
      setLoginError(
        "Mật khẩu không đúng (mật khẩu mặc định tài khoản mẫu là 123456)."
      );
      return;
    }
    if (found.status === "pending") {
      setLoginError(
        "Tài khoản của bạn đang CHỜ QUẢN TRỊ VIÊN DUYỆT và cấp quyền. Chưa thể truy cập vào hệ thống bầu cử."
      );
      return;
    }

    onUpdateState({
      ...state,
      config: {
        ...state.config,
        activeUserId: found.id,
      },
    });
    onLoginSuccess?.();
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F2C59]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B91C1C] text-[#fef08a] shadow-sm ring-1 ring-[#CA8A04]/60">
              <Vote className="h-5 w-5" />
            </div>
            <div>
              <div className="font-serif text-sm font-bold uppercase tracking-wide text-[#0F2C59]">
                Hệ thống Bầu cử &amp; Kiểm phiếu cấp Thôn
              </div>
              <div className="text-[11px] text-slate-500">
                {state.config.village} • {state.config.commune} • Nhiệm kỳ{" "}
                {state.config.term}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/xa"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-[#E0ECFA]/60 px-3 py-2 text-xs font-bold text-[#0F2C59] hover:bg-[#E0ECFA]"
            >
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
              Cổng Cấp Xã
            </Link>
            <Link
              href={`/present?village=${encodeURIComponent(
                activeVillageId || "an-trach"
              )}`}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0F2C59] hover:bg-slate-50 sm:inline-flex"
            >
              <MonitorPlay className="h-4 w-4 text-[#CA8A04]" />
              Trình chiếu công khai
            </Link>
            {isAlreadyLoggedIn && (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
              >
                Vào bàn điều hành
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero + Auth Split */}
      <section className="bg-gradient-to-br from-[#0F2C59] via-[#13356b] to-[#0a1e3f] py-12 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-12">
          {/* Left Hero Copy */}
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#CA8A04]/60 bg-[#B91C1C]/90 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#fef08a]">
              <Scale className="h-3.5 w-3.5" />
              Chuẩn Luật Dân chủ ở cơ sở 2022/2026 &amp; NĐ 185/2026
            </div>
            <h1 className="font-serif text-3xl font-bold leading-tight sm:text-4xl">
              Nền tảng Số hóa Tổ chức Bầu cử &amp; Kiểm phiếu Minh bạch tại
              Cộng đồng Dân cư
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E0ECFA]">
              Cán bộ Tổ bầu cử vui lòng <strong>Đăng nhập</strong> hoặc{" "}
              <strong>Đăng ký tài khoản</strong> và chờ Quản trị viên duyệt, cấp
              quyền trước khi truy cập vào phân hệ thao tác bầu cử &amp; kiểm
              phiếu.
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {[
                {
                  label: "Quản trị (ADMIN)",
                  desc: "Toàn quyền hệ thống, duyệt & cấp quyền tài khoản, mở khóa chốt & sao lưu",
                },
                {
                  label: "Quản lý (MANAGER)",
                  desc: "Điều hành giai đoạn, ứng cử viên, cử tri hộ, kiểm phiếu & xuất biên bản",
                },
                {
                  label: "Kiểm phiếu (EDITOR)",
                  desc: "Điểm danh hộ & kiểm phiếu phân cấp từng mục: Thôn trưởng / Thanh tra",
                },
                {
                  label: "Chỉ xem (VIEWER)",
                  desc: "Giám sát tiến độ, xem danh sách hộ (che CCCD), bảng xếp hạng & kết quả",
                },
              ].map((role) => (
                <div
                  key={role.label}
                  className="rounded-xl border border-white/15 bg-white/5 p-3.5"
                >
                  <div className="text-xs font-extrabold text-[#fef08a]">
                    {role.label}
                  </div>
                  <div className="mt-1 text-[11px] text-[#E0ECFA]/80">
                    {role.desc}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="rounded-2xl bg-white p-6 text-[#0F2C59] shadow-2xl lg:col-span-5">
            {villages.length > 0 && onSelectVillage && (
              <div className="mb-4 rounded-xl border border-[#1D4ED8]/20 bg-[#E0ECFA]/40 p-3">
                <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#0F2C59]">
                  Đơn vị Thôn / Khu vực bầu cử
                </label>
                <select
                  value={activeVillageId || villages[0]?.id}
                  onChange={(e) => onSelectVillage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0F2C59] focus:border-[#1D4ED8] focus:outline-none"
                >
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.commune})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[#F4F6F9] p-1">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                  authTab === "login"
                    ? "bg-[#0F2C59] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                  authTab === "register"
                    ? "bg-[#1D4ED8] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Đăng ký tài khoản
              </button>
            </div>

            {authTab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email tài khoản
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="tobaucu.antrach@hoatien.gov.vn"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mật khẩu
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                {loginError && (
                  <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:bg-blue-800"
                >
                  <Lock className="h-4 w-4" />
                  Đăng nhập vào hệ thống
                </button>

                <div className="rounded-xl border border-[#E0ECFA] bg-[#E0ECFA]/40 px-3.5 py-2.5 text-[11px] text-slate-600">
                  <div className="font-bold text-[#0F2C59]">
                    Tài khoản Quản trị (ADMIN) mặc định:
                  </div>
                  <div className="mt-0.5 font-mono">
                    Email: <strong>tobaucu.antrach@hoatien.gov.vn</strong> •
                    Mật khẩu: <strong>123456</strong>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Họ và tên cán bộ *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Nguyễn Văn B"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="canbo@hoatien.gov.vn"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Số điện thoại
                    </label>
                    <input
                      type="text"
                      placeholder="0905..."
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mật khẩu (tối thiểu 6 ký tự) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="••••••"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Vai trò đề nghị
                    </label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as UserRole)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="EDITOR">
                        Kiểm phiếu viên (EDITOR)
                      </option>
                      <option value="MANAGER">
                        Quản lý điều hành (MANAGER)
                      </option>
                      <option value="VIEWER">Giám sát / Chỉ xem (VIEWER)</option>
                    </select>
                  </div>

                  {regRole === "EDITOR" && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Phân cấp mục kiểm phiếu
                      </label>
                      <select
                        value={regScope}
                        onChange={(e) =>
                          setRegScope(
                            e.target.value as "all" | "truong_thon" | "bttnd"
                          )
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                      >
                        <option value="truong_thon">Chỉ mục Trưởng thôn</option>
                        <option value="bttnd">Chỉ mục Ban Thanh tra ND</option>
                        <option value="all">Cả 2 vị trí</option>
                      </select>
                    </div>
                  )}
                </div>

                {regFeedback && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                      regFeedback.type === "success"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-rose-50 text-rose-800"
                    }`}
                  >
                    {regFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:bg-red-800"
                >
                  <UserPlus className="h-4 w-4" />
                  Gửi đăng ký chờ duyệt
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="mb-8 text-center">
          <h2 className="font-serif text-2xl font-bold text-[#0F2C59]">
            Tính năng nổi bật dành cho Tổ bầu cử &amp; Ban kiểm phiếu
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Thiết kế chuyên biệt cho quy trình họp cộng đồng dân cư tại Thôn /
            Tổ dân phố
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Users,
              title: "Cử tri hộ & Excel",
              desc: "Import danh sách hộ từ Excel, điểm danh theo Số thẻ/STT và tự đồng bộ N, M.",
            },
            {
              icon: ClipboardCheck,
              title: "Kiểm phiếu 2 chế độ",
              desc: "Tự động tách 1 ứng viên (Đồng ý / Không đồng ý) và nhiều ứng viên (Gạch tên nhanh).",
            },
            {
              icon: ShieldCheck,
              title: "Phân quyền chặt chẽ",
              desc: "Duyệt tài khoản mới, phân cấp kiểm phiếu riêng từng vị trí hoặc chỉ xem.",
            },
            {
              icon: FileText,
              title: "Biên bản Mẫu 02 & 03",
              desc: "Xuất trực tiếp file Word chuẩn Nghị định 59/2023 và báo cáo Excel tổng hợp.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0ECFA] text-[#1D4ED8]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#0F2C59]">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
