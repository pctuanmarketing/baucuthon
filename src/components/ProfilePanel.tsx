"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { ElectionState, SystemUser } from "@/types/election";
import { ROLE_META, SCOPE_LABELS } from "@/lib/permissions";

interface ProfilePanelProps {
  state: ElectionState;
  currentUser: SystemUser;
  onChange: (next: ElectionState) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfilePanel({
  state,
  currentUser,
  onChange,
}: ProfilePanelProps) {
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [phone, setPhone] = useState(currentUser.phone);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { config } = state;
  const users = config.systemUsers ?? [currentUser];

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const upperName = fullName.trim().toUpperCase();
    const nextUsers = users.map((u) =>
      u.id === currentUser.id
        ? { ...u, fullName: upperName, phone: phone.trim() }
        : u
    );

    onChange({
      ...state,
      config: {
        ...config,
        systemUsers: nextUsers,
        ...(currentUser.role === "ADMIN"
          ? { headOfCommittee: upperName }
          : {}),
      },
    });
    setProfileMsg("Đã lưu thông tin cá nhân thành công.");
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const storedPw = currentUser.password || "123456";
    if (currentPw !== storedPw) {
      setPwMsg({
        type: "error",
        text: "Mật khẩu hiện tại không đúng (mặc định ban đầu: 123456).",
      });
      return;
    }
    if (newPw.length < 6) {
      setPwMsg({
        type: "error",
        text: "Mật khẩu mới phải có tối thiểu 6 ký tự.",
      });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({
        type: "error",
        text: "Xác nhận mật khẩu mới không trùng khớp.",
      });
      return;
    }

    const nextUsers = users.map((u) =>
      u.id === currentUser.id ? { ...u, password: newPw } : u
    );
    onChange({
      ...state,
      config: {
        ...config,
        systemUsers: nextUsers,
      },
    });
    setCurrentPw("");
    setNewPw("");
    setConfirmPw("");
    setPwMsg({
      type: "success",
      text: "Đã cập nhật mật khẩu mới thành công.",
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Top Navy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F2C59] px-6 py-5 text-white shadow-md">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-[#1D4ED8] text-lg font-extrabold text-white shadow">
            {getInitials(currentUser.fullName)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-serif text-xl font-bold uppercase tracking-wide">
                {currentUser.fullName}
              </h2>
              <span
                className={`rounded-md px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                  currentUser.role === "ADMIN"
                    ? "bg-[#B91C1C] text-[#fef08a]"
                    : currentUser.role === "MANAGER"
                    ? "bg-indigo-600 text-white"
                    : "bg-[#1D4ED8] text-white"
                }`}
              >
                {currentUser.role}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#E0ECFA]">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {currentUser.email || "chua-cap-nhat@hoatien.gov.vn"}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Phone className="h-3.5 w-3.5" />
                {currentUser.phone || "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-right">
          <div className="text-[11px] text-slate-300">Trạng thái tài khoản:</div>
          <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <Users className="h-3.5 w-3.5" />
            Đã kích hoạt cấp quyền
          </div>
        </div>
      </div>

      {/* 2 Side-by-Side Forms */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Left: Personal Info */}
        <form
          onSubmit={handleSaveProfile}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
                <User className="h-4 w-4 text-[#1D4ED8]" />
                Thông tin cá nhân
              </h3>
              <span className="text-[11px] text-slate-400">
                Cập nhật họ tên &amp; SĐT
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Họ và Tên cử tri / Cán bộ:
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email nhận thông báo (Không đổi):
                </label>
                <input
                  type="email"
                  disabled
                  value={currentUser.email}
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Số điện thoại liên hệ:
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {profileMsg && (
              <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {profileMsg}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-blue-800"
          >
            <Save className="h-4 w-4" />
            Lưu thông tin cá nhân
          </button>
        </form>

        {/* Right: Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
                <KeyRound className="h-4 w-4 text-emerald-600" />
                Đổi mật khẩu tài khoản
              </h3>
              <span className="text-[11px] text-slate-400">
                Bảo mật thông tin
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mật khẩu hiện tại:
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mật khẩu mới (Tối thiểu 6 ký tự):
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Xác nhận mật khẩu mới:
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {pwMsg && (
              <div
                className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                  pwMsg.type === "success"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {pwMsg.text}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2C59] px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#13356b]"
          >
            <Lock className="h-4 w-4" />
            Cập nhật mật khẩu mới
          </button>
        </form>
      </div>

      {/* Role Scope Banner */}
      <div className="rounded-2xl border border-[#1D4ED8]/20 bg-[#E0ECFA]/60 px-5 py-4">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#0F2C59]">
          <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
          Phạm vi quyền hạn: {ROLE_META[currentUser.role].label}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-700">
          {ROLE_META[currentUser.role].summary}
          {currentUser.role === "EDITOR" && (
            <>
              {" "}
              <strong>Phạm vi được giao:</strong>{" "}
              {SCOPE_LABELS[currentUser.scope]}.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
