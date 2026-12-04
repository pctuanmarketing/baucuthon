"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ElectionState, SystemUser, VillageTenant } from "@/types/election";
import {
  getActiveVillageId,
  loadCommuneSession,
  loadElectionState,
  loadVillagesRegistry,
  saveElectionState,
} from "@/lib/storage";
import { LandingGate } from "@/components/LandingGate";

export default function HomePage() {
  const router = useRouter();
  const [state, setState] = useState<ElectionState | null>(null);
  const [villages, setVillages] = useState<VillageTenant[]>([]);
  const [communeUser, setCommuneUser] = useState<SystemUser | null>(null);

  useEffect(() => {
    async function init() {
      const activeVid = getActiveVillageId();
      const [sess, list, st] = await Promise.all([
        Promise.resolve(loadCommuneSession()),
        loadVillagesRegistry(),
        loadElectionState(activeVid),
      ]);
      setCommuneUser(sess);
      setVillages(list);
      setState(st);
    }
    void init();
  }, []);

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] text-sm font-medium text-slate-500">
        Đang khởi tạo Cổng Bầu cử Điện tử...
      </div>
    );
  }

  return (
    <LandingGate
      mode="commune"
      state={state}
      villages={villages}
      activeVillageId={state.id}
      isAlreadyLoggedIn={Boolean(
        communeUser && communeUser.role === "SUPER_ADMIN"
      )}
      loggedInTargetHref="/xa"
      onUpdateState={(next) => {
        setState(next);
        void saveElectionState(next, state.id);
      }}
      onLoginSuccess={(user, villageSlug) => {
        if (user.role === "SUPER_ADMIN") {
          router.push("/xa");
        } else {
          router.push(`/thon/${villageSlug || "an-trach"}`);
        }
      }}
    />
  );
}
