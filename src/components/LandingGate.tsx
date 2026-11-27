"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  KeyRound,
  Lock,
  LogIn,
  Mail,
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
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  loadCommuneUsers,
  loadElectionState,
  loadVillagesRegistry,
  saveCommuneSession,
  saveCommuneUsers,
  saveElectionState,
} from "@/lib/storage";

interface LandingGateProps {
  mode?: "commune" | "village";
  state: ElectionState;
  villages?: VillageTenant[];
  activeVillageId?: string;
  onSelectVillage?: (villageId: string) => void;
  onUpdateState: (next: ElectionState) => void;
  onLoginSuccess?: (user: SystemUser, villageSlug?: string) => void;
  isAlreadyLoggedIn?: boolean;
  loggedInTargetHref?: string;
}

export function LandingGate({
  mode = "commune",
  state,
  villages = [],
  activeVillageId,
  onSelectVillage,
  onUpdateState,
  onLoginSuccess,
  isAlreadyLoggedIn = false,
  loggedInTargetHref = "/xa",
}: LandingGateProps) {
  const [authTab, setAuthTab] = useState<"login" | "register" | "forgot">(
    "login"
  );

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
  const [submitting, setSubmitting] = useState(false);

  // Forgot password form
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMsg, setForgotMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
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

    const targetVillageId = activeVillageId || state.id;

    if (isSupabaseConfigured()) {
      setSubmitting(true);
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: regName.trim(),
            email: emailClean,
            phone: regPhone.trim(),
            password: regPassword,
            role: regRole,
            scope: regScope,
            villageId: regRole === "SUPER_ADMIN" ? undefined : targetVillageId,
          }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setRegFeedback({
            type: "error",
            text: json.error || "Không thể đăng ký tài khoản.",
          });
          return;
        }
      } finally {
        setSubmitting(false);
      }
    }

    if (regRole === "SUPER_ADMIN") {
      const communeUsers = loadCommuneUsers();
      if (communeUsers.some((u) => u.email.toLowerCase() === emailClean)) {
        setRegFeedback({
          type: "error",
          text: "Email này đã tồn tại trên hệ thống Cấp Xã.",
        });
        return;
      }
      const nextCommuneUser: SystemUser = {
        id: `sa-${Date.now()}`,
        fullName: regName.trim().toUpperCase(),
        email: emailClean,
        phone: regPhone.trim(),
        role: "SUPER_ADMIN",
        scope: "all",
        status: "pending",
        password: regPassword,
      };
      saveCommuneUsers([...communeUsers, nextCommuneUser]);
    } else {
      const existingUsers = state.config.systemUsers ?? [];
      if (existingUsers.some((u) => u.email.toLowerCase() === emailClean)) {
        setRegFeedback({
          type: "error",
          text: "Email này đã tồn tại trong đơn vị Thôn.",
        });
        return;
      }

      const newUser: SystemUser = {
        id: `u-${Date.now()}`,
        villageId: targetVillageId,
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
    }

    setRegName("");
    setRegEmail("");
    setRegPhone("");
    setRegPassword("");
    setRegFeedback({
      type: "success",
      text: "Đã gửi yêu cầu đăng ký! Tài khoản đang CHỜ QUẢN TRỊ VIÊN DUYỆT VÀ CẤP QUYỀN trước khi đăng nhập.",
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const emailClean = loginEmail.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      setSubmitting(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailClean, password: loginPassword }),
        });
        const json = (await res.json()) as {
          error?: string;
          user?: SystemUser & { villageSlug?: string | null };
        };
        if (!res.ok || !json.user) {
          setLoginError(json.error || "Email hoặc mật khẩu không đúng.");
          return;
        }
        if (json.user.role === "SUPER_ADMIN") {
          saveCommuneSession(json.user);
        } else {
          if (typeof window !== "undefined" && json.user.villageId) {
            window.localStorage.setItem(
              `bau_cu_thon_user_${json.user.villageId}`,
              json.user.id
            );
          }
          if (
            mode === "village" &&
            activeVillageId &&
            json.user.villageId &&
            json.user.villageId !== activeVillageId
          ) {
            setLoginError(
              "Tài khoản này không thuộc đơn vị Thôn hiện tại. Vui lòng kiểm tra lại đúng link thôn."
            );
            return;
          }
          if (mode === "village") {
            const existingUsers = state.config.systemUsers ?? [];
            const hasUser = existingUsers.some((u) => u.id === json.user!.id);
            onUpdateState({
              ...state,
              config: {
                ...state.config,
                activeUserId: json.user.id,
                systemUsers: hasUser
                  ? existingUsers.map((u) =>
                      u.id === json.user!.id ? json.user! : u
                    )
                  : [...existingUsers, json.user],
              },
            });
          }
        }
        onLoginSuccess?.(json.user, json.user.villageSlug || undefined);
        return;
      } finally {
        setSubmitting(false);
      }
    }

    // Local / Offline Auth Mode
    if (mode === "commune") {
      // 1. Check SUPER_ADMIN / Commune users first
      const communeUsers = loadCommuneUsers();
      const saFound = communeUsers.find(
        (u) => u.email.toLowerCase() === emailClean
      );
      if (saFound) {
        const expectedPw = saFound.password || "123456";
        if (loginPassword !== expectedPw) {
          setLoginError("Mật khẩu không đúng (mặc định tài khoản mẫu: 123456).");
          return;
        }
        if (saFound.status === "pending") {
          setLoginError("Tài khoản Cấp Xã đang chờ duyệt.");
          return;
        }
        saveCommuneSession(saFound);
        onLoginSuccess?.(saFound);
        return;
      }

      // 2. Search across all local villages so village users can also log in from `/`
      const allVillages =
        villages.length > 0 ? villages : await loadVillagesRegistry();
      for (const v of allVillages) {
        const vState = await loadElectionState(v.id);
        const found = (vState.config.systemUsers ?? []).find(
          (u) => u.email.toLowerCase() === emailClean
        );
        if (found) {
          const expectedPw = found.password || "123456";
          if (loginPassword !== expectedPw) {
            setLoginError("Mật khẩu không đúng.");
            return;
          }
          if (found.status === "pending") {
            setLoginError(
              `Tài khoản thuộc ${v.name} đang CHỜ QUẢN TRỊ VIÊN DUYỆT.`
            );
            return;
          }
          await saveElectionState(
            {
              ...vState,
              config: { ...vState.config, activeUserId: found.id },
            },
            v.id
          );
          onLoginSuccess?.(found, v.slug);
          return;
        }
      }

      setLoginError("Không tìm thấy tài khoản với email này.");
      return;
    }

    // Village-specific mode (/thon/[slug])
    const users = state.config.systemUsers ?? [];
    const found = users.find((u) => u.email.toLowerCase() === emailClean);
    if (!found) {
      setLoginError("Không tìm thấy tài khoản trong đơn vị Thôn này.");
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
        "Tài khoản của bạn đang CHỜ QUẢN TRỊ VIÊN THÔN DUYỆT và cấp quyền."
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
    onLoginSuccess?.(found);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    const emailClean = forgotEmail.trim().toLowerCase();
    if (!emailClean) return;

    setSubmitting(true);
    try {
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/dat-lai-mat-khau`
          : undefined;
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailClean, redirectTo }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setForgotMsg({
          type: "error",
          text: json.error || "Không thể xử lý yêu cầu đặt lại mật khẩu.",
        });
      } else {
        setForgotMsg({
          type: "success",
          text:
            json.message ||
            "Đã gửi yêu cầu khôi phục mật khẩu. Vui lòng kiểm tra email.",
        });
      }
    } finally {
      setSubmitting(false);
    }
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
                {mode === "village"
                  ? `Cổng Bầu cử ${state.config.village}`
                  : "Hệ thống Bầu cử & Kiểm phiếu cấp Thôn"}
              </div>
              <div className="text-[11px] text-slate-500">
                {mode === "village"
                  ? `${state.config.village} • ${state.config.commune} • Nhiệm kỳ ${state.config.term}`
                  : `${state.config.commune} • ${state.config.province} • Nền tảng Đa Thôn`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/present?village=${encodeURIComponent(
                activeVillageId || state.id || "an-trach"
              )}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0F2C59] hover:bg-slate-50"
            >
              <MonitorPlay className="h-4 w-4 text-[#CA8A04]" />
              Trình chiếu công khai
            </Link>
            {mode === "commune" && isAlreadyLoggedIn && (
              <Link
                href={loggedInTargetHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
              >
                Vào Cổng Cấp Xã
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
              {mode === "village"
                ? `Hội nghị Bầu cử ${state.config.village} — Minh bạch & Chính xác`
                : "Nền tảng Số hóa Tổ chức Bầu cử & Kiểm phiếu Đa Thôn Cấp Xã"}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E0ECFA]">
              {mode === "village"
                ? `Cán bộ Tổ bầu cử ${state.config.village} vui lòng Đăng nhập hoặc Đăng ký tài khoản để được Quản trị viên thôn duyệt và cấp quyền thao tác.`
                : "Cán bộ Cấp Xã đăng nhập để vào Cổng điều hành (/xa) khởi tạo, sửa, xóa đơn vị Thôn, cấp tài khoản ADMIN cao nhất và tạo đường dẫn làm việc riêng cho từng Thôn."}
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {(mode === "commune"
                ? [
                    {
                      label: "Cấp Xã (SUPER_ADMIN)",
                      desc: "Thêm/Sửa/Xóa thôn, cấp ADMIN thôn, tạo link riêng từng thôn & tổng hợp toàn Xã",
                    },
                    {
                      label: "Quản trị Thôn (ADMIN)",
                      desc: "Toàn quyền cấu hình thôn, duyệt tài khoản, mở khóa chốt & sao lưu",
                    },
                    {
                      label: "Quản lý & Kiểm phiếu",
                      desc: "Điều hành giai đoạn, Cử tri hộ, nhập phiếu siêu tốc theo từng mục bầu",
                    },
                    {
                      label: "Giám sát (VIEWER)",
                      desc: "Theo dõi tiến độ dự họp, bảng xếp hạng trúng cử & màn hình trình chiếu",
                    },
                  ]
                : [
                    {
                      label: "Quản trị Thôn (ADMIN)",
                      desc: "Toàn quyền cấu hình thôn, duyệt tài khoản, mở khóa chốt & sao lưu",
                    },
                    {
                      label: "Quản lý điều hành (MANAGER)",
                      desc: "Điều hành giai đoạn, ứng cử viên, cử tri hộ, kiểm phiếu & xuất biên bản",
                    },
                    {
                      label: "Kiểm phiếu viên (EDITOR)",
                      desc: "Điểm danh hộ & nhập kiểm phiếu phân cấp theo từng mục bầu cử",
                    },
                    {
                      label: "Giám sát (VIEWER)",
                      desc: "Theo dõi tiến độ dự họp, bảng xếp hạng trúng cử & màn hình trình chiếu",
                    },
                  ]
              ).map((role) => (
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
            {mode === "village" && villages.length > 0 && onSelectVillage && (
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

            {/* 3 Tabs: Login / Register / Forgot */}
            <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-[#F4F6F9] p-1">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-extrabold transition ${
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
                className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-extrabold transition ${
                  authTab === "register"
                    ? "bg-[#1D4ED8] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Đăng ký
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("forgot")}
                className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-extrabold transition ${
                  authTab === "forgot"
                    ? "bg-[#B91C1C] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Quên MK
              </button>
            </div>

            {authTab === "login" && (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email tài khoản
                  </label>
                  <input
                    type="email"
                    required
                    placeholder={
                      mode === "commune"
                        ? "xahoatien@hoatien.gov.vn"
                        : "tobaucu.antrach@hoatien.gov.vn"
                    }
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Mật khẩu
                    </label>
                    <button
                      type="button"
                      onClick={() => setAuthTab("forgot")}
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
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
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" />
                  {submitting
                    ? "Đang xác thực..."
                    : mode === "commune"
                    ? "Đăng nhập Cổng điều hành"
                    : "Đăng nhập vào Thôn"}
                </button>

                <div className="rounded-xl border border-[#E0ECFA] bg-[#E0ECFA]/40 px-3.5 py-2.5 text-[11px] text-slate-600">
                  {mode === "commune" ? (
                    <>
                      <div className="font-bold text-[#0F2C59]">
                        Tài khoản Quản trị Cấp Xã (SUPER_ADMIN) mẫu:
                      </div>
                      <div className="mt-0.5 font-mono">
                        Email: <strong>xahoatien@hoatien.gov.vn</strong> • Mật
                        khẩu: <strong>123456</strong>
                      </div>
                    </>
                  ) : !isSupabaseConfigured() &&
                    state.config.village.toLowerCase().includes("an trạch") ? (
                    <>
                      <div className="font-bold text-[#0F2C59]">
                        Tài khoản Quản trị Thôn (ADMIN) mặc định:
                      </div>
                      <div className="mt-0.5 font-mono">
                        Email: <strong>tobaucu.antrach@hoatien.gov.vn</strong>{" "}
                        • Mật khẩu: <strong>123456</strong>
                      </div>
                    </>
                  ) : (
                    <div className="text-slate-600">
                      Đăng nhập bằng tài khoản <strong>ADMIN Thôn</strong> hoặc
                      tài khoản cán bộ Tổ bầu cử đã được duyệt.
                    </div>
                  )}
                </div>
              </form>
            )}

            {authTab === "register" && (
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
                      {mode === "commune" && (
                        <option value="SUPER_ADMIN">
                          Quản trị Cấp Xã (SUPER_ADMIN)
                        </option>
                      )}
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
                          setRegScope(e.target.value as UserScope)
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
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:bg-red-800 disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" />
                  {submitting ? "Đang gửi..." : "Gửi đăng ký chờ duyệt"}
                </button>
              </form>
            )}

            {authTab === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-3.5">
                <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                  Nhập email tài khoản đã đăng ký. Hệ thống sẽ gửi liên kết đặt
                  lại mật khẩu qua email (hoặc hướng dẫn cấp lại qua Quản trị
                  viên).
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email tài khoản *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="canbo@hoatien.gov.vn"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                {forgotMsg && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                      forgotMsg.type === "success"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-rose-50 text-rose-800"
                    }`}
                  >
                    {forgotMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2C59] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:bg-[#13356b] disabled:opacity-60"
                >
                  <Mail className="h-4 w-4" />
                  {submitting ? "Đang gửi..." : "Gửi yêu cầu đặt lại mật khẩu"}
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
            Tính năng nổi bật dành cho Cấp Xã &amp; Tổ bầu cử từng Thôn
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Thiết kế chuyên biệt cho quy trình họp cộng đồng dân cư tại Thôn /
            Tổ dân phố
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Building2,
              title: "Điều hành Đa Thôn (/xa)",
              desc: "Thêm/sửa/xóa đơn vị thôn, cấp tài khoản ADMIN riêng và tạo link truy cập độc lập cho từng thôn.",
            },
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
              icon: FileText,
              title: "Biên bản Mẫu 02 & 03",
              desc: "Xuất trực tiếp file Word chuẩn Nghị định 59/2023 và báo cáo Excel tổng hợp toàn Xã.",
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
