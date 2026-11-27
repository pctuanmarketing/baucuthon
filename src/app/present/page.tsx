"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Clock, ShieldCheck, Users } from "lucide-react";
import { ElectionState, PositionType } from "@/types/election";
import { computePositionResult } from "@/lib/election-rules";
import { loadElectionState, subscribeElectionState } from "@/lib/storage";

export default function PresentPage() {
  const [state, setState] = useState<ElectionState | null>(null);
  const [selectedPos, setSelectedPos] = useState<PositionType>("truong_thon");
  const [nowStr, setNowStr] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const villageParam = params.get("village") || undefined;
    loadElectionState(villageParam).then(setState);
    const unsub = subscribeElectionState((next) => {
      setState(next);
    }, villageParam);
    return unsub;
  }, []);

  useEffect(() => {
    const tick = () => setNowStr(new Date().toLocaleTimeString("vi-VN"));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1324] text-slate-300">
        Đang kết nối dữ liệu trình chiếu...
      </div>
    );
  }

  const result = computePositionResult(
    selectedPos,
    state.config,
    state.ballots[selectedPos],
    state.manualTally[selectedPos],
    state.tallyMode[selectedPos],
    state.households
  );

  const hasRoster = state.households.length > 0;
  const totalH = hasRoster
    ? state.households.length
    : state.config.totalHouseholds;
  const attendingH = hasRoster
    ? state.households.filter((h) => h.checkedIn).length
    : state.config.attendingHouseholds;

  const posTitle =
    selectedPos === "truong_thon"
      ? "BẦU CỬ TRƯỞNG THÔN / TỔ TRƯỞNG TDP"
      : "BẦU THÀNH VIÊN BAN THANH TRA NHÂN DÂN";

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0F2C59] via-[#13356b] to-[#0a1e3f] p-6 text-white sm:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#fef08a]">
              <ShieldCheck className="h-4 w-4 text-[#CA8A04]" />
              <span>
                {state.config.village} • {state.config.commune} •{" "}
                {state.config.province} • Nhiệm kỳ {state.config.term}
              </span>
            </div>
            <h1 className="mt-1.5 font-serif text-2xl font-bold tracking-tight sm:text-4xl">
              {posTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 font-mono text-sm font-bold text-sky-300">
              <Clock className="h-4 w-4" />
              <span>{nowStr || "--:--:--"}</span>
            </div>
            <div className="flex gap-1.5 rounded-xl bg-white/10 p-1">
              {(["truong_thon", "bttnd"] as PositionType[]).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setSelectedPos(pos)}
                  className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                    selectedPos === pos
                      ? "bg-blue-600 text-white shadow"
                      : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  {pos === "truong_thon" ? "Trưởng thôn" : "Ban Thanh tra ND"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-6">
          {[
            { label: "Hộ toàn thôn", value: totalH, color: "text-white" },
            { label: "Hộ dự họp", value: attendingH, color: "text-sky-300" },
            {
              label: "Phiếu phát ra",
              value: result.issuedBallots,
              color: "text-slate-200",
            },
            {
              label: "Phiếu thu vào",
              value: result.collectedBallots,
              color: "text-white",
            },
            {
              label: "Phiếu hợp lệ",
              value: result.validBallots,
              color: "text-emerald-300",
            },
            {
              label: "Không hợp lệ",
              value: result.invalidBallots,
              color: "text-rose-300",
            },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-center backdrop-blur"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {m.label}
              </div>
              <div
                className={`mt-1 font-mono text-2xl font-extrabold tabular-nums sm:text-3xl ${m.color}`}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>

        {/* Threshold Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-5 py-3 text-sm text-amber-100">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-300" />
            <span>
              Căn cứ xét trúng cử: <strong>{result.denominatorLabel}</strong> (
              {result.denominator} hộ)
            </span>
          </div>
          <div>
            Ngưỡng trúng cử (&gt; 50%):{" "}
            <strong className="text-lg text-amber-300">
              từ {result.requiredMinVotes} phiếu trở lên
            </strong>
          </div>
        </div>

        {/* Candidate Bars */}
        <div className="space-y-3.5">
          {result.candidateResults.map((item) => (
            <div
              key={item.candidate.id}
              className={`rounded-2xl border p-5 transition ${
                item.isElected
                  ? "border-emerald-400/60 bg-emerald-950/50"
                  : "border-white/10 bg-white/5"
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 font-mono text-base font-bold">
                    #{item.rank}
                  </span>
                  <div>
                    <div className="flex items-center gap-2.5 text-xl font-extrabold uppercase">
                      {item.candidate.fullName}
                      {item.isElected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-3 py-0.5 text-xs font-extrabold text-slate-950">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          TRÚNG CỬ
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-300">
                      Năm sinh {item.candidate.birthYear} •{" "}
                      {item.candidate.residence}
                    </div>
                  </div>
                </div>

                <div className="text-right tabular-nums">
                  <div className="text-2xl font-extrabold text-amber-300">
                    {item.votes} phiếu
                  </div>
                  <div className="text-sm font-bold text-slate-300">
                    {item.percentage}%
                  </div>
                </div>
              </div>

              <div className="relative h-5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    item.isElected
                      ? "bg-emerald-400"
                      : item.meetsThreshold
                      ? "bg-amber-400"
                      : "bg-blue-500"
                  }`}
                  style={{ width: `${Math.min(100, item.percentage)}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                  style={{ left: "50%" }}
                  title="Ngưỡng >50%"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Award className="h-4 w-4 text-amber-400" />
            Hiển thị công khai đồng bộ trực tiếp từ bàn kiểm phiếu
          </span>
          <span>
            Tác giả: Phạm Công Tuân • pctuanit@gmail.com • 0916199945
          </span>
          <span>
            Cập nhật dữ liệu lúc:{" "}
            {new Date(state.updatedAt).toLocaleTimeString("vi-VN")}
          </span>
        </div>
      </div>
    </div>
  );
}
