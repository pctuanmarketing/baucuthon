"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ElectionState } from "@/types/election";
import { loadElectionState, saveElectionState } from "@/lib/storage";
import { LandingGate } from "@/components/LandingGate";

export default function GioiThieuPage() {
  const router = useRouter();
  const [state, setState] = useState<ElectionState | null>(null);

  useEffect(() => {
    loadElectionState().then(setState);
  }, []);

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] text-sm font-medium text-slate-500">
        Đang tải trang giới thiệu...
      </div>
    );
  }

  const isAlreadyLoggedIn = Boolean(
    state.config.activeUserId &&
      (state.config.systemUsers ?? []).some(
        (u) => u.id === state.config.activeUserId && u.status === "active"
      )
  );

  return (
    <LandingGate
      state={state}
      isAlreadyLoggedIn={isAlreadyLoggedIn}
      onUpdateState={(next) => {
        setState(next);
        void saveElectionState(next);
      }}
      onLoginSuccess={() => router.push("/")}
    />
  );
}
