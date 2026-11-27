"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound, Lock } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (password.length < 6) {
      setStatus({
        type: "error",
        text: "Mật khẩu mới phải có tối thiểu 6 ký tự.",
      });
      return;
    }
    if (password !== confirm) {
      setStatus({
        type: "error",
        text: "Xác nhận mật khẩu không trùng khớp.",
      });
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setStatus({
        type: "error",
        text: "Chức năng đặt lại qua link email chỉ khả dụng khi đã kết nối Supabase.",
      });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setStatus({ type: "error", text: error.message });
      } else {
        setStatus({
          type: "success",
          text: "Đã cập nhật mật khẩu mới thành công! Anh có thể quay lại trang chủ để đăng nhập.",
        });
        setPassword("");
        setConfirm("");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] p-4 text-[#0F2C59]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2C59] text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-base font-bold uppercase">
              Đặt lại mật khẩu mới
            </h1>
            <p className="text-xs text-slate-500">
              Hệ thống Bầu cử &amp; Kiểm phiếu cấp Thôn
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Xác nhận mật khẩu mới
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
          </div>

          {status && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                status.type === "success"
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-rose-50 text-rose-800"
              }`}
            >
              {status.type === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-xs font-extrabold uppercase text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {saving ? "Đang lưu..." : "Lưu mật khẩu mới"}
          </button>
        </form>

        <div className="mt-4 text-center">
          <Link
            href="/"
            className="text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            ← Quay lại Trang chủ đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}
