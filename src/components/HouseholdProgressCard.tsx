"use client";

import React from "react";
import { Activity, CheckCircle2 } from "lucide-react";
import { HouseholdVoter } from "@/types/election";

interface HouseholdProgressCardProps {
  households: HouseholdVoter[];
  electionDate: string;
  updatedAt: number;
  fallbackTotal?: number;
  fallbackAttending?: number;
}

export function HouseholdProgressCard({
  households,
  electionDate,
  updatedAt,
  fallbackTotal = 0,
  fallbackAttending = 0,
}: HouseholdProgressCardProps) {
  // Prioritize real imported/managed households list; fall back only if list is empty
  const hasRoster = households.length > 0;
  const total = hasRoster ? households.length : fallbackTotal;
  const attending = hasRoster
    ? households.filter((h) => h.checkedIn).length
    : fallbackAttending;
  const absent = Math.max(0, total - attending);

  const attendingPct =
    total > 0 ? ((attending / total) * 100).toFixed(2) : "0.00";
  const absentPct = total > 0 ? ((absent / total) * 100).toFixed(2) : "0.00";
  const absentNum = Number(absentPct);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
            <Activity className="h-4 w-4 text-blue-600" />
            Báo cáo thống kê đại diện hộ theo thời gian thực (Real-time Progress)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Căn cứ danh sách đã nhập ({households.length} hộ) • Cập nhật lúc:{" "}
            {new Date(updatedAt).toLocaleTimeString("vi-VN")} — {electionDate}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          ĐÃ ĐIỂM DANH: {attending} / {total} HỘ ({attendingPct}%)
        </div>
      </div>

      <div className="space-y-3">
        {/* Bar 1: Total */}
        <div className="grid items-center gap-3 sm:grid-cols-12">
          <div className="text-xs font-bold uppercase text-slate-800 sm:col-span-3">
            Tổng số đại diện hộ
          </div>
          <div className="sm:col-span-8">
            <div className="flex h-8 w-full items-center justify-center rounded-lg bg-blue-600 text-sm font-extrabold text-white shadow-inner">
              {total.toLocaleString("vi-VN")}
            </div>
          </div>
          <div className="sm:col-span-1">
            <div className="rounded-lg bg-emerald-600 px-2 py-1.5 text-center text-xs font-bold text-white">
              {total > 0 ? "100.00%" : "0.00%"}
            </div>
          </div>
        </div>

        {/* Bar 2: Checked-in */}
        <div className="grid items-center gap-3 sm:grid-cols-12">
          <div className="text-xs font-bold uppercase text-emerald-700 sm:col-span-3">
            Hộ đã tham dự / bỏ phiếu
          </div>
          <div className="sm:col-span-8">
            <div className="relative flex h-8 w-full items-center overflow-hidden rounded-lg border border-emerald-200 bg-emerald-50">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, Number(attendingPct))}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-slate-900">
                {attending.toLocaleString("vi-VN")}
              </span>
            </div>
          </div>
          <div className="sm:col-span-1">
            <div className="rounded-lg bg-emerald-600 px-2 py-1.5 text-center text-xs font-bold text-white">
              {attendingPct}%
            </div>
          </div>
        </div>

        {/* Bar 3: Absent */}
        <div className="grid items-center gap-3 sm:grid-cols-12">
          <div className="text-xs font-bold uppercase text-rose-700 sm:col-span-3">
            Hộ chưa tham dự
          </div>
          <div className="sm:col-span-8">
            <div className="relative flex h-8 w-full items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-rose-600 transition-all duration-500"
                style={{ width: `${Math.min(100, absentNum)}%` }}
              />
              <span
                className={`absolute inset-0 flex items-center justify-center text-sm font-extrabold ${
                  absentNum >= 45
                    ? "text-white drop-shadow"
                    : "text-slate-800"
                }`}
              >
                {absent.toLocaleString("vi-VN")}
              </span>
            </div>
          </div>
          <div className="sm:col-span-1">
            <div className="rounded-lg bg-emerald-600 px-2 py-1.5 text-center text-xs font-bold text-white">
              {absentPct}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
