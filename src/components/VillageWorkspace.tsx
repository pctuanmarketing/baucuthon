"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Database,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MonitorPlay,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  User,
  Users,
  Vote,
  X,
} from "lucide-react";
import {
  BallotRecord,
  ElectionState,
  PositionType,
  SystemUser,
  TallyMode,
  VillageTenant,
} from "@/types/election";
import { createDefaultElectionState } from "@/lib/election-rules";
import {
  AppNavKey,
  ROLE_META,
  canAccessNav,
  canCheckInHouseholds,
} from "@/lib/permissions";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  addBallotsBatchApi,
  checkInHouseholdsBatch,
  deleteBallotApi,
  loadElectionState,
  loadVillageBySlug,
  loadVillagesRegistry,
  saveElectionState,
  saveLocalOnlyElectionState,
  setActiveVillageId,
  subscribeElectionState,
  updateManualTallyApi,
} from "@/lib/storage";
import { DashboardPanel } from "@/components/DashboardPanel";
import { SetupPanel } from "@/components/SetupPanel";
import { HouseholdsPanel } from "@/components/HouseholdsPanel";
import { TallyPanel } from "@/components/TallyPanel";
import { ResultsPanel } from "@/components/ResultsPanel";
import { DocumentsPanel } from "@/components/DocumentsPanel";
import { SystemPanel } from "@/components/SystemPanel";
import { ProfilePanel } from "@/components/ProfilePanel";
import { HelpPanel } from "@/components/HelpPanel";
import { ElectionGuidePanel } from "@/components/ElectionGuidePanel";
import { LandingGate } from "@/components/LandingGate";
import { NotificationBell } from "@/components/NotificationBell";
import { buildVillageNotifications } from "@/lib/notifications";

const NAV_TITLES: Record<AppNavKey, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Tổng quan điều hành",
    subtitle: "Giám sát tiến độ hội nghị, điểm danh hộ và điều kiện pháp lý",
  },
  data: {
    title: "Dữ liệu bầu cử",
    subtitle: "Ứng cử viên 2 vị trí, đơn vị bầu cử, Tổ bầu cử & hộ chứng kiến",
  },
  households: {
    title: "Cử tri hộ",
    subtitle: "Import danh sách Excel, điểm danh dự họp & theo dõi tỷ lệ",
  },
  tally: {
    title: "Kiểm phiếu bầu cử",
    subtitle: "Nhập từng lá phiếu / nhập theo lô & đối soát kho phiếu giấy",
  },
  results: {
    title: "Kết quả & Biên bản",
    subtitle: "Xếp hạng trúng cử, đối soát lượt bầu & xuất Word/Excel",
  },
  documents: {
    title: "Hồ sơ & Văn bản",
    subtitle: "Tự động điền & xuất toàn bộ biểu mẫu, phiếu bầu, biên bản (.docx)",
  },
  guide: {
    title: "Hướng dẫn Bầu cử & Kiểm phiếu",
    subtitle: "Quy trình hội nghị, thể lệ ghi phiếu, công thức >50% & phím tắt",
  },
  system: {
    title: "Quản trị hệ thống",
    subtitle: "Phân quyền Tổ bầu cử, khóa chốt dữ liệu, khung giờ & sao lưu",
  },
  profile: {
    title: "Hồ sơ cá nhân",
    subtitle: "Thông tin tài khoản cán bộ, đổi mật khẩu & phạm vi quyền hạn",
  },
  help: {
    title: "Trợ giúp & Hướng dẫn",
    subtitle: "Quy trình 5 bước, phím tắt kiểm phiếu & căn cứ pháp lý",
  },
};

interface VillageWorkspaceProps {
  villageSlug: string;
}

export function VillageWorkspace({ villageSlug }: VillageWorkspaceProps) {
  const [village, setVillage] = useState<VillageTenant | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [state, setState] = useState<ElectionState | null>(null);
  const [villages, setVillages] = useState<VillageTenant[]>([]);
  const [activeNav, setActiveNav] = useState<AppNavKey>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [clock, setClock] = useState("");
  const [verifiedServerUser, setVerifiedServerUser] =
    useState<SystemUser | null>(null);
  const [syncPendingCount, setSyncPendingCount] = useState(0);
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);
  const pendingCheckInsRef = useRef<Map<string, boolean>>(new Map());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFlushingRef = useRef(false);

  const [ballotSyncPendingCount, setBallotSyncPendingCount] = useState(0);
  const [ballotSyncErrorMsg, setBallotSyncErrorMsg] = useState<string | null>(
    null
  );
  const pendingBallotsRef = useRef<{
    truong_thon: BallotRecord[];
    bttnd: BallotRecord[];
  }>({ truong_thon: [], bttnd: [] });
  const pendingBallotDeletesRef = useRef<Set<string>>(new Set());
  const ballotFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const isFlushingBallotsRef = useRef(false);
  const stateRef = useRef<ElectionState | null>(null);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let unsub: (() => void) | undefined;

    async function init() {
      const list = await loadVillagesRegistry();
      setVillages(list);
      const found = await loadVillageBySlug(villageSlug);
      if (!found) {
        setNotFound(true);
        return;
      }
      setVillage(found);
      setActiveVillageId(found.id);

      if (isSupabaseConfigured()) {
        try {
          const res = await fetch("/api/auth/me", { cache: "no-store" });
          const json = (await res.json()) as {
            authenticated?: boolean;
            user?: SystemUser | null;
          };
          if (
            json.authenticated &&
            json.user &&
            json.user.villageId === found.id
          ) {
            setVerifiedServerUser(json.user);
            window.localStorage.setItem(
              `bau_cu_thon_user_${found.id}`,
              json.user.id
            );
          } else {
            setVerifiedServerUser(null);
            window.localStorage.removeItem(`bau_cu_thon_user_${found.id}`);
          }
        } catch {
          setVerifiedServerUser(null);
        }
      }

      const initialState = await loadElectionState(found.id);
      setState(initialState);
      unsub = subscribeElectionState((next) => {
        setState((prev) => {
          if (!prev) return next;
          const hasPendingCheckins = pendingCheckInsRef.current.size > 0;
          const hasPendingBallots =
            pendingBallotsRef.current.truong_thon.length > 0 ||
            pendingBallotsRef.current.bttnd.length > 0 ||
            pendingBallotDeletesRef.current.size > 0;
          if (!hasPendingCheckins && !hasPendingBallots) return next;

          const mergedHouseholds = hasPendingCheckins
            ? next.households.map((h) => {
                if (pendingCheckInsRef.current.has(h.id)) {
                  return {
                    ...h,
                    checkedIn: pendingCheckInsRef.current.get(h.id)!,
                  };
                }
                return h;
              })
            : next.households;

          const mergePositionBallots = (pos: PositionType) => {
            const remoteFiltered = next.ballots[pos].filter(
              (b) => !pendingBallotDeletesRef.current.has(b.id)
            );
            const remoteIds = new Set(remoteFiltered.map((b) => b.id));
            const pendingOnly = pendingBallotsRef.current[pos].filter(
              (b) => !remoteIds.has(b.id)
            );
            return [...remoteFiltered, ...pendingOnly].map((b, i) => ({
              ...b,
              index: i + 1,
            }));
          };

          return {
            ...next,
            households: mergedHouseholds,
            ballots: hasPendingBallots
              ? {
                  truong_thon: mergePositionBallots("truong_thon"),
                  bttnd: mergePositionBallots("bttnd"),
                }
              : next.ballots,
          };
        });
      }, found.id);
    }

    void init();
    return () => {
      unsub?.();
    };
  }, [villageSlug]);

  useEffect(() => {
    const updateClock = () => {
      setClock(
        new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const hasUnsynced = () =>
      pendingCheckInsRef.current.size > 0 ||
      pendingBallotsRef.current.truong_thon.length > 0 ||
      pendingBallotsRef.current.bttnd.length > 0;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsynced()) return;
      e.preventDefault();
      e.returnValue = "";
    };

    const handlePageHide = () => {
      const targetVillageId = village?.id;
      if (!targetVillageId || !isSupabaseConfigured()) return;
      if (pendingCheckInsRef.current.size > 0) {
        const batch = Array.from(pendingCheckInsRef.current.entries()).map(
          ([householdId, checkedIn]) => ({ householdId, checkedIn })
        );
        void checkInHouseholdsBatch(targetVillageId, batch, {
          keepalive: true,
        }).catch(() => {});
      }
      for (const pos of ["truong_thon", "bttnd"] as const) {
        if (pendingBallotsRef.current[pos].length > 0) {
          void addBallotsBatchApi(
            targetVillageId,
            pos,
            pendingBallotsRef.current[pos],
            { keepalive: true }
          ).catch(() => {});
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [village?.id]);

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F9] p-6 text-center text-[#0F2C59]">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
          <h1 className="font-serif text-lg font-bold">
            Không tìm thấy đơn vị Thôn &ldquo;{villageSlug}&rdquo;
          </h1>
          <p className="mt-2 text-xs text-slate-600">
            Đường dẫn thôn không tồn tại hoặc chưa được khởi tạo. Vui lòng kiểm
            tra lại đường dẫn được cấp cho Tổ bầu cử.
          </p>
        </div>
      </div>
    );
  }

  if (!state || !village) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f1f5f9] text-sm font-medium text-slate-500">
        Đang kết nối dữ liệu {villageSlug}...
      </div>
    );
  }

  const handleUpdateState = (
    next: ElectionState,
    options?: { syncBallots?: boolean; allowEmptyHouseholds?: boolean }
  ) => {
    stateRef.current = next;
    setState(next);
    void saveElectionState(next, village.id, options);
  };

  const flushPendingCheckIns = async (targetVillageId: string) => {
    if (isFlushingRef.current || pendingCheckInsRef.current.size === 0) return;
    isFlushingRef.current = true;
    try {
      while (pendingCheckInsRef.current.size > 0) {
        const batch = Array.from(pendingCheckInsRef.current.entries()).map(
          ([householdId, checkedIn]) => ({ householdId, checkedIn })
        );
        // Snapshot current batch keys before awaiting network
        try {
          await checkInHouseholdsBatch(targetVillageId, batch);
          for (const item of batch) {
            if (
              pendingCheckInsRef.current.get(item.householdId) ===
              item.checkedIn
            ) {
              pendingCheckInsRef.current.delete(item.householdId);
            }
          }
          setSyncErrorMsg(null);
        } catch (err) {
          setSyncErrorMsg(
            err instanceof Error
              ? err.message
              : "Lỗi đồng bộ điểm danh lên máy chủ."
          );
          break;
        }
      }
    } finally {
      isFlushingRef.current = false;
      setSyncPendingCount(pendingCheckInsRef.current.size);
    }
  };

  const handleCheckInHousehold = (
    householdId: string,
    checkedIn: boolean
  ) => {
    setSyncErrorMsg(null);
    // 1. Instant functional React state update (0ms, safe for rapid scanning)
    setState((prev) => {
      if (!prev) return prev;
      const nextHouseholds = prev.households.map((h) =>
        h.id === householdId
          ? {
              ...h,
              checkedIn,
              checkedInAt: checkedIn ? Date.now() : undefined,
            }
          : h
      );
      const checkedCount = nextHouseholds.filter((h) => h.checkedIn).length;
      const nextState: ElectionState = {
        ...prev,
        households: nextHouseholds,
        config: prev.config.syncFromRoster
          ? {
              ...prev.config,
              totalHouseholds: nextHouseholds.length,
              attendingHouseholds: checkedCount,
            }
          : prev.config,
      };
      void saveLocalOnlyElectionState(nextState, village.id);
      return nextState;
    });

    // 2. Enqueue for batched background sync to Supabase (non-blocking)
    if (isSupabaseConfigured()) {
      pendingCheckInsRef.current.set(householdId, checkedIn);
      setSyncPendingCount(pendingCheckInsRef.current.size);
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flushTimerRef.current = setTimeout(() => {
        void flushPendingCheckIns(village.id);
      }, 150);
    }
  };

  const countPendingBallots = () =>
    pendingBallotsRef.current.truong_thon.length +
    pendingBallotsRef.current.bttnd.length;

  const flushPendingBallots = async (targetVillageId: string) => {
    if (isFlushingBallotsRef.current || countPendingBallots() === 0) return;
    isFlushingBallotsRef.current = true;
    try {
      for (const pos of ["truong_thon", "bttnd"] as const) {
        while (pendingBallotsRef.current[pos].length > 0) {
          const batch = [...pendingBallotsRef.current[pos]];
          try {
            await addBallotsBatchApi(targetVillageId, pos, batch);
            const sentIds = new Set(batch.map((b) => b.id));
            pendingBallotsRef.current[pos] = pendingBallotsRef.current[
              pos
            ].filter((b) => !sentIds.has(b.id));
            setBallotSyncErrorMsg(null);
          } catch (err) {
            setBallotSyncErrorMsg(
              err instanceof Error
                ? err.message
                : "Lỗi đồng bộ phiếu bầu lên máy chủ."
            );
            return;
          }
        }
      }
    } finally {
      isFlushingBallotsRef.current = false;
      setBallotSyncPendingCount(countPendingBallots());
    }
  };

  const handleAddBallots = (
    position: PositionType,
    newBallots: BallotRecord[]
  ) => {
    if (newBallots.length === 0) return;
    setBallotSyncErrorMsg(null);

    // Enqueue immediately OUTSIDE setState updater (React 19 updaters may run asynchronously)
    if (isSupabaseConfigured()) {
      pendingBallotsRef.current[position].push(...newBallots);
      setBallotSyncPendingCount(countPendingBallots());
      if (ballotFlushTimerRef.current) clearTimeout(ballotFlushTimerRef.current);
      ballotFlushTimerRef.current = setTimeout(() => {
        void flushPendingBallots(village.id);
      }, 150);
    }

    setState((prev) => {
      if (!prev) return prev;
      const existing = prev.ballots[position];
      const baseIndex = existing.length;
      const stamped = newBallots.map((b, idx) => ({
        ...b,
        index: baseIndex + idx + 1,
      }));
      const nextState: ElectionState = {
        ...prev,
        tallyMode: {
          ...prev.tallyMode,
          [position]: "ballot",
        },
        ballots: {
          ...prev.ballots,
          [position]: [...existing, ...stamped],
        },
      };
      stateRef.current = nextState;
      void saveLocalOnlyElectionState(nextState, village.id);
      return nextState;
    });

    // Also persist synchronously via stateRef in case user reloads before React flushes updater
    if (stateRef.current) {
      const snap = stateRef.current;
      const existing = snap.ballots[position];
      const alreadyAdded = existing.some((b) => b.id === newBallots[0]?.id);
      if (!alreadyAdded) {
        const baseIndex = existing.length;
        const stamped = newBallots.map((b, idx) => ({
          ...b,
          index: baseIndex + idx + 1,
        }));
        const nextSnap: ElectionState = {
          ...snap,
          tallyMode: { ...snap.tallyMode, [position]: "ballot" },
          ballots: {
            ...snap.ballots,
            [position]: [...existing, ...stamped],
          },
        };
        stateRef.current = nextSnap;
        void saveLocalOnlyElectionState(nextSnap, village.id);
      }
    }
  };

  const handleDeleteBallot = (
    position: PositionType,
    mode: "one" | "last" | "reset",
    ballotId?: string
  ) => {
    setBallotSyncErrorMsg(null);
    const currentSnapshot = stateRef.current;
    const currentList = currentSnapshot?.ballots[position] ?? [];
    let targetDeletedId = ballotId;
    if (mode === "last") {
      if (currentList.length === 0) return;
      targetDeletedId = currentList[currentList.length - 1].id;
    }

    let onlyRemovedFromPending = false;
    if (mode === "reset") {
      if (ballotFlushTimerRef.current) {
        clearTimeout(ballotFlushTimerRef.current);
        ballotFlushTimerRef.current = null;
      }
      pendingBallotsRef.current[position] = [];
    } else if (targetDeletedId) {
      const pendingIdx = pendingBallotsRef.current[position].findIndex(
        (b) => b.id === targetDeletedId
      );
      if (pendingIdx !== -1) {
        pendingBallotsRef.current[position].splice(pendingIdx, 1);
        onlyRemovedFromPending = true;
      }
    }
    setBallotSyncPendingCount(countPendingBallots());

    setState((prev) => {
      if (!prev) return prev;
      const prevList = prev.ballots[position];
      let nextList: BallotRecord[] = prevList;

      if (mode === "reset") {
        nextList = [];
      } else if (mode === "last") {
        if (prevList.length === 0) return prev;
        nextList = targetDeletedId
          ? prevList.filter((b) => b.id !== targetDeletedId)
          : prevList.slice(0, -1);
      } else if (mode === "one" && targetDeletedId) {
        nextList = prevList
          .filter((b) => b.id !== targetDeletedId)
          .map((b, i) => ({ ...b, index: i + 1 }));
      }

      const nextState: ElectionState = {
        ...prev,
        ballots: {
          ...prev.ballots,
          [position]: nextList,
        },
        ...(mode === "reset"
          ? {
              manualTally: {
                ...prev.manualTally,
                [position]: {
                  ...prev.manualTally[position],
                  collectedBallots: 0,
                  validBallots: 0,
                  invalidBallots: 0,
                  candidateVotes: {},
                },
              },
            }
          : {}),
      };
      void saveLocalOnlyElectionState(nextState, village.id);
      return nextState;
    });

    if (isSupabaseConfigured() && !onlyRemovedFromPending) {
      const opId = targetDeletedId;
      if (opId) pendingBallotDeletesRef.current.add(opId);
      void (async () => {
        try {
          if (mode !== "reset") {
            await flushPendingBallots(village.id);
          } else {
            // If a batch flush is currently in flight, wait briefly for it before resetting server
            let waitCount = 0;
            while (isFlushingBallotsRef.current && waitCount < 20) {
              await new Promise((r) => setTimeout(r, 100));
              waitCount++;
            }
          }
          await deleteBallotApi(village.id, {
            position,
            mode: mode === "last" && opId ? "one" : mode,
            ballotId: opId,
          });
        } catch (err) {
          setBallotSyncErrorMsg(
            err instanceof Error
              ? err.message
              : "Lỗi xóa phiếu bầu trên máy chủ."
          );
        } finally {
          if (opId) pendingBallotDeletesRef.current.delete(opId);
        }
      })();
    }
  };

  const handleUpdateManualTally = (
    position: PositionType,
    patch: {
      tallyMode?: TallyMode;
      receivedBallots?: number;
      spoiledBallots?: number;
      issuedBallots?: number;
      collectedBallots?: number;
      validBallots?: number;
      invalidBallots?: number;
      candidateVotes?: Record<string, number>;
      syncIssuedWithVoters?: boolean;
      quota?: number;
    }
  ) => {
    setBallotSyncErrorMsg(null);
    setState((prev) => {
      if (!prev) return prev;
      const nextPosCfg =
        position === "bttnd" && typeof patch.quota === "number"
          ? {
              ...prev.config.positions.bttnd,
              quota: Math.max(1, Math.min(30, Math.floor(patch.quota))),
            }
          : prev.config.positions[position];

      const nextState: ElectionState = {
        ...prev,
        config: {
          ...prev.config,
          ...(typeof patch.syncIssuedWithVoters === "boolean"
            ? { syncIssuedWithVoters: patch.syncIssuedWithVoters }
            : {}),
          positions: {
            ...prev.config.positions,
            [position]: nextPosCfg,
          },
        },
        tallyMode: patch.tallyMode
          ? { ...prev.tallyMode, [position]: patch.tallyMode }
          : prev.tallyMode,
        manualTally: {
          ...prev.manualTally,
          [position]: {
            ...prev.manualTally[position],
            ...(typeof patch.receivedBallots === "number"
              ? { receivedBallots: patch.receivedBallots }
              : {}),
            ...(typeof patch.spoiledBallots === "number"
              ? { spoiledBallots: patch.spoiledBallots }
              : {}),
            ...(typeof patch.issuedBallots === "number"
              ? { issuedBallots: patch.issuedBallots }
              : {}),
            ...(typeof patch.collectedBallots === "number"
              ? { collectedBallots: patch.collectedBallots }
              : {}),
            ...(typeof patch.validBallots === "number"
              ? { validBallots: patch.validBallots }
              : {}),
            ...(typeof patch.invalidBallots === "number"
              ? { invalidBallots: patch.invalidBallots }
              : {}),
            ...(patch.candidateVotes
              ? { candidateVotes: patch.candidateVotes }
              : {}),
          },
        },
      };
      stateRef.current = nextState;
      void saveLocalOnlyElectionState(nextState, village.id);
      return nextState;
    });

    if (isSupabaseConfigured()) {
      void updateManualTallyApi(village.id, { position, ...patch }).catch(
        (err) => {
          setBallotSyncErrorMsg(
            err instanceof Error
              ? err.message
              : "Lỗi cập nhật số liệu bàn giao."
          );
        }
      );
    }
  };

  const handleReset = () => {
    const fresh = createDefaultElectionState();
    handleUpdateState(
      {
        ...fresh,
        id: village.id,
        config: {
          ...fresh.config,
          village: village.name,
          commune: village.commune,
          province: village.province,
          location: `Nhà văn hóa ${village.name}`,
        },
      },
      { syncBallots: true, allowEmptyHouseholds: true }
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bau-cu-${village.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ElectionState;
        if (parsed && parsed.config && parsed.ballots) {
          handleUpdateState(parsed, { syncBallots: true });
        }
      } catch {
        alert("File JSON không hợp lệ.");
      }
    };
    reader.readAsText(file);
  };

  const activeUsers = (state.config.systemUsers ?? []).filter(
    (u) => u.status === "active"
  );
  const localSessionUserId =
    typeof window !== "undefined"
      ? window.localStorage.getItem(`bau_cu_thon_user_${village.id}`)
      : null;
  const resolvedUserId = isSupabaseConfigured()
    ? verifiedServerUser?.id
    : localSessionUserId || state.config.activeUserId;
  const loggedInUser = isSupabaseConfigured()
    ? verifiedServerUser ??
      activeUsers.find((u) => u.id === resolvedUserId) ??
      null
    : activeUsers.find((u) => u.id === resolvedUserId) ?? null;

  if (!loggedInUser) {
    return (
      <LandingGate
        mode="village"
        state={state}
        villages={villages}
        activeVillageId={village.id}
        onUpdateState={handleUpdateState}
        onLoginSuccess={(user) => {
          setVerifiedServerUser(user);
          setActiveNav("dashboard");
          void loadElectionState(village.id).then(setState);
        }}
      />
    );
  }

  const currentUser: SystemUser = loggedInUser;
  const notifications = buildVillageNotifications({
    state,
    currentUser,
    checkInSyncError: syncErrorMsg,
    ballotSyncError: ballotSyncErrorMsg,
    checkInPendingCount: syncPendingCount,
    ballotPendingCount: ballotSyncPendingCount,
  });
  const pageMeta = NAV_TITLES[activeNav];
  const presentHref = `/present?village=${encodeURIComponent(village.slug)}`;

  const userInitials = (() => {
    const parts = currentUser.fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "TB";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  })();

  const navItems = [
    {
      key: "dashboard" as AppNavKey,
      label: "Tổng quan",
      icon: LayoutDashboard,
    },
    {
      key: "data" as AppNavKey,
      label: "Dữ liệu bầu cử",
      icon: Database,
    },
    {
      key: "households" as AppNavKey,
      label: "Cử tri hộ",
      icon: Users,
    },
    {
      key: "tally" as AppNavKey,
      label: "Kiểm phiếu",
      icon: ClipboardCheck,
    },
    {
      key: "results" as AppNavKey,
      label: "Kết quả",
      icon: Award,
    },
    {
      key: "documents" as AppNavKey,
      label: "Hồ sơ & Văn bản",
      icon: FileText,
    },
    {
      key: "guide" as AppNavKey,
      label: "Hướng dẫn Bầu cử",
      icon: BookOpen,
    },
  ].filter((item) => canAccessNav(currentUser, item.key));

  return (
    <div className="flex min-h-screen bg-[#F4F6F9] text-[#0F2C59]">
      {/* Mobile / Tablet Slide-over Drawer (< lg) */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col bg-[#0F2C59] text-slate-200 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B91C1C] text-[#fef08a] ring-1 ring-[#CA8A04]/60">
                  <Vote className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-serif text-sm font-bold text-white">
                    {village.name}
                  </div>
                  <div className="truncate text-[11px] text-[#E0ECFA]/80">
                    {village.commune}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Đóng menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.key);
                      setMobileDrawerOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-blue-600/25 text-white ring-1 ring-blue-400/50"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-blue-400" : ""
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              {canAccessNav(currentUser, "system") && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav("system");
                    setMobileDrawerOpen(false);
                  }}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    activeNav === "system"
                      ? "bg-blue-600/25 text-white ring-1 ring-blue-400/50"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  <span>Hệ thống</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveNav("help");
                  setMobileDrawerOpen(false);
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  activeNav === "help"
                    ? "bg-blue-600/25 text-white ring-1 ring-blue-400/50"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <HelpCircle className="h-4 w-4 shrink-0" />
                <span>Trợ giúp &amp; Hướng dẫn</span>
              </button>
              <a
                href={presentHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-amber-300 hover:bg-slate-800/70"
              >
                <MonitorPlay className="h-4 w-4 shrink-0" />
                <span>Mở màn hình trình chiếu</span>
              </a>
            </nav>

            <div className="border-t border-slate-800/80 p-3 text-[11px] text-slate-400">
              <div className="font-bold text-slate-200">
                TỔ BẦU CỬ • {village.code}
              </div>
              <div>Tác giả: Phạm Công Tuân • 0916199945</div>
            </div>
          </aside>
        </div>
      )}

      {/* Left Navy Sidebar (#0F2C59) for Desktop (>= lg) */}
      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-[74px]"
        } sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#0a1e3f] bg-[#0F2C59] text-slate-200 transition-all duration-200 lg:flex`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B91C1C] text-[#fef08a] shadow-sm ring-1 ring-[#CA8A04]/60">
              <Vote className="h-5 w-5" />
            </div>
            {sidebarOpen && (
              <div className="min-w-0">
                <div className="truncate font-serif text-[13px] font-bold tracking-wide text-white">
                  {village.name}
                </div>
                <div className="truncate text-[11px] text-[#E0ECFA]/80">
                  {village.commune}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title={sidebarOpen ? "Thu gọn thanh bên" : "Mở rộng thanh bên"}
          >
            {sidebarOpen ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Quick Action CTA */}
        <div className="relative px-3 pt-4 pb-2">
          <button
            type="button"
            onClick={() => setShowQuickMenu((v) => !v)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-600"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>Thao tác nhanh</span>}
          </button>

          {showQuickMenu && (
            <div className="absolute top-16 left-3 right-3 z-30 space-y-1 rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-xl">
              {canCheckInHouseholds(currentUser, state.config.systemLocked) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav("households");
                    setShowQuickMenu(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Users className="h-3.5 w-3.5 text-sky-400" />
                  Điểm danh Cử tri hộ
                </button>
              )}
              {canAccessNav(currentUser, "tally") && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav("tally");
                    setShowQuickMenu(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Mở bàn kiểm phiếu
                </button>
              )}
              <a
                href={presentHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowQuickMenu(false)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-amber-300 hover:bg-slate-800"
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                Mở màn hình trình chiếu
              </a>
            </div>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
          <div>
            {sidebarOpen && (
              <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Tổng quan
              </div>
            )}
            <button
              type="button"
              onClick={() => setActiveNav("dashboard")}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                activeNav === "dashboard"
                  ? "bg-blue-600/20 text-white ring-1 ring-blue-500/50"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
              }`}
            >
              <LayoutDashboard
                className={`h-4 w-4 shrink-0 ${
                  activeNav === "dashboard" ? "text-blue-400" : ""
                }`}
              />
              {sidebarOpen && <span>Dashboard</span>}
            </button>
          </div>

          <div>
            {sidebarOpen && (
              <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Nghiệp vụ bầu cử
              </div>
            )}
            <div className="space-y-1">
              {[
                {
                  key: "data" as AppNavKey,
                  label: "Dữ liệu bầu cử",
                  icon: Database,
                },
                {
                  key: "households" as AppNavKey,
                  label: "Cử tri hộ",
                  icon: Users,
                },
                {
                  key: "tally" as AppNavKey,
                  label: "Kiểm phiếu bầu cử",
                  icon: ClipboardCheck,
                },
                {
                  key: "results" as AppNavKey,
                  label: "Kết quả & Biên bản",
                  icon: Award,
                  badge: "LIVE",
                },
                {
                  key: "documents" as AppNavKey,
                  label: "Hồ sơ & Văn bản",
                  icon: FileText,
                },
                {
                  key: "guide" as AppNavKey,
                  label: "Hướng dẫn Bầu cử",
                  icon: BookOpen,
                },
              ]
                .filter((item) => canAccessNav(currentUser, item.key))
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeNav === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveNav(item.key)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                        active
                          ? "bg-blue-600/20 text-white ring-1 ring-blue-500/50"
                          : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                      }`}
                    >
                      <span className="flex items-center gap-3 truncate">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-blue-400" : ""
                          }`}
                        />
                        {sidebarOpen && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </span>
                      {sidebarOpen && item.badge && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>

          {canAccessNav(currentUser, "system") && (
            <div>
              {sidebarOpen && (
                <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Quản trị
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveNav("system")}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                  activeNav === "system"
                    ? "bg-blue-600/20 text-white ring-1 ring-blue-500/50"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                <Settings
                  className={`h-4 w-4 shrink-0 ${
                    activeNav === "system" ? "text-blue-400" : ""
                  }`}
                />
                {sidebarOpen && <span>Hệ thống</span>}
              </button>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-800/80 p-3">
          <div className="rounded-lg bg-slate-900/90 px-3 py-2.5">
            {sidebarOpen ? (
              <>
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  TỔ BẦU CỬ • {village.code}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Tác giả: <strong className="text-[#fef08a]">Phạm Công Tuân</strong>
                </div>
                <div className="text-[10px] text-slate-400">
                  pctuanit@gmail.com • 0916199945
                </div>
              </>
            ) : (
              <ShieldCheck className="mx-auto h-4 w-4 text-emerald-400" />
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:h-16 sm:gap-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden min-w-0 sm:block">
              <div className="truncate text-sm font-bold text-slate-900">
                {pageMeta.title}
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {pageMeta.subtitle}
              </div>
            </div>
            <div className="hidden h-7 w-px bg-slate-200 lg:block" />
            <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-[#E0ECFA] bg-[#E0ECFA]/70 px-2 py-1 text-xs font-semibold text-[#0F2C59] sm:gap-2 sm:px-2.5">
              <span className="truncate">
                {state.config.village}
                <span className="hidden sm:inline"> • {state.config.commune}</span>
              </span>
              <span className="hidden shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8] sm:inline">
                {state.config.term}
              </span>
            </div>
          </div>

          <div className="relative hidden max-w-xs flex-1 md:block">
            <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (e.target.value.trim() && activeNav === "dashboard") {
                  setActiveNav("households");
                }
              }}
              placeholder="Tìm hộ gia đình (Mã / Tên / CCCD)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 transition focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 sm:flex">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <span>{clock || "--:--"}</span>
            </div>

            <NotificationBell
              key={village.id}
              villageId={village.id}
              notifications={notifications}
              onBeforeOpen={() => {
                setShowUserMenu(false);
                setShowQuickMenu(false);
              }}
              onNavigate={(nav) => setActiveNav(nav)}
            />

            <a
              href={presentHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Trình chiếu</span>
            </a>

            <button
              type="button"
              onClick={() => setActiveNav("help")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                activeNav === "help"
                  ? "border-[#1D4ED8] bg-[#E0ECFA] text-[#0F2C59]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Trợ giúp</span>
            </button>

            <div className="relative border-l border-slate-200 pl-2.5">
              <button
                type="button"
                onClick={() => setShowUserMenu((v) => !v)}
                className="flex items-center gap-2 rounded-xl px-2 py-1 text-left transition hover:bg-slate-50"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1D4ED8] text-xs font-extrabold text-white shadow-xs">
                  {userInitials}
                </div>
                <div className="hidden leading-tight sm:block">
                  <div className="text-xs font-bold text-slate-900">
                    {currentUser.fullName}
                  </div>
                  <div
                    className={`text-[10px] font-extrabold uppercase ${
                      currentUser.role === "ADMIN"
                        ? "text-[#1D4ED8]"
                        : "text-emerald-600"
                    }`}
                  >
                    {currentUser.role} MODE
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-12 z-40 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                  <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                    <div className="truncate text-xs font-extrabold uppercase text-slate-900">
                      {currentUser.fullName}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {currentUser.email}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${ROLE_META[currentUser.role].badgeCls}`}
                      >
                        {currentUser.role}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-600">
                        ● Đã xác thực
                      </span>
                    </div>
                  </div>

                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveNav("profile");
                        setShowUserMenu(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <User className="h-4 w-4 text-slate-500" />
                      Hồ sơ cá nhân
                    </button>

                    {currentUser.role === "ADMIN" && activeUsers.length > 1 && (
                      <div className="my-1 border-t border-slate-100 pt-1">
                        <div className="px-3 py-1 text-[10px] font-bold uppercase text-slate-400">
                          Chuyển tài khoản nhanh (Admin)
                        </div>
                        {activeUsers.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              handleUpdateState({
                                ...state,
                                config: { ...state.config, activeUserId: u.id },
                              });
                              setShowUserMenu(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs ${
                              u.id === currentUser.id
                                ? "bg-[#E0ECFA] font-bold text-[#0F2C59]"
                                : "text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <span className="truncate">{u.fullName}</span>
                            <span className="text-[10px] font-bold">
                              {u.role}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-1 border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          void fetch("/api/auth/logout", { method: "POST" });
                          setVerifiedServerUser(null);
                          if (typeof window !== "undefined") {
                            window.localStorage.removeItem(
                              `bau_cu_thon_user_${village.id}`
                            );
                          }
                          handleUpdateState({
                            ...state,
                            config: { ...state.config, activeUserId: "" },
                          });
                          setShowUserMenu(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#B91C1C] hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Đăng xuất tài khoản
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-3 pb-24 sm:p-4 sm:pb-24 lg:p-5 lg:pb-5">
          {state.config.systemLocked &&
            activeNav !== "system" &&
            activeNav !== "results" &&
            activeNav !== "documents" &&
            activeNav !== "guide" && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                <span className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-rose-600" />
                  Hệ thống đang ở chế độ <strong>KHÓA CHỐT DỮ LIỆU</strong> để
                  phục vụ chốt biên bản bầu cử.
                </span>
                {canAccessNav(currentUser, "system") && (
                  <button
                    type="button"
                    onClick={() => setActiveNav("system")}
                    className="rounded-lg bg-rose-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                  >
                    Mở trang Hệ thống
                  </button>
                )}
              </div>
            )}

          {currentUser.role === "VIEWER" &&
            (activeNav === "data" || activeNav === "households") && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
                👁 Bạn đang đăng nhập với quyền <strong>Chỉ xem (VIEWER)</strong>{" "}
                — không thể thêm, sửa hoặc xóa dữ liệu.
              </div>
            )}

          <div
            className={
              state.config.systemLocked &&
              activeNav !== "system" &&
              activeNav !== "results" &&
              activeNav !== "documents" &&
              activeNav !== "guide"
                ? "pointer-events-none select-none opacity-65"
                : ""
            }
          >
            {activeNav === "dashboard" && (
              <DashboardPanel
                state={state}
                currentUser={currentUser}
                onChange={handleUpdateState}
                onNavigate={(nav) => {
                  if (canAccessNav(currentUser, nav)) setActiveNav(nav);
                }}
              />
            )}
            {activeNav === "data" && canAccessNav(currentUser, "data") && (
              <SetupPanel
                state={state}
                onChange={handleUpdateState}
                onReset={handleReset}
                onImportJson={handleImportJson}
                onExportJson={handleExportJson}
              />
            )}
            {activeNav === "households" && (
              <HouseholdsPanel
                state={state}
                currentUser={currentUser}
                onChange={handleUpdateState}
                onCheckInHousehold={handleCheckInHousehold}
                syncPendingCount={syncPendingCount}
                syncErrorMsg={syncErrorMsg}
                globalSearch={globalSearch}
              />
            )}
            {activeNav === "tally" && canAccessNav(currentUser, "tally") && (
              <TallyPanel
                state={state}
                currentUser={currentUser}
                villageSlug={village.slug}
                onChange={handleUpdateState}
                onAddBallots={handleAddBallots}
                onDeleteBallot={handleDeleteBallot}
                onUpdateManualTally={handleUpdateManualTally}
                syncPendingCount={ballotSyncPendingCount}
                syncErrorMsg={ballotSyncErrorMsg}
              />
            )}
          </div>
          {activeNav === "results" && (
            <ResultsPanel state={state} currentUser={currentUser} />
          )}
          {activeNav === "documents" && canAccessNav(currentUser, "documents") && (
            <DocumentsPanel
              state={state}
              villageId={village.id}
              onNavigateToData={
                canAccessNav(currentUser, "data")
                  ? () => setActiveNav("data")
                  : undefined
              }
            />
          )}
          {activeNav === "profile" && (
            <ProfilePanel
              key={currentUser.id}
              state={state}
              currentUser={currentUser}
              onChange={handleUpdateState}
            />
          )}
          {activeNav === "help" && (
            <HelpPanel onNavigate={(nav) => setActiveNav(nav)} />
          )}
          {activeNav === "guide" && (
            <ElectionGuidePanel
              state={state}
              onNavigate={(nav) => setActiveNav(nav)}
            />
          )}
          {activeNav === "system" && canAccessNav(currentUser, "system") && (
            <SystemPanel
              state={state}
              currentUser={currentUser}
              onChange={handleUpdateState}
              onReset={handleReset}
              onImportJson={handleImportJson}
              onExportJson={handleExportJson}
            />
          )}
        </main>
      </div>

      {/* Bottom Navigation Bar for Mobile & Tablet (< lg) */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-sm lg:hidden">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveNav(item.key)}
              className={`flex min-h-[44px] min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-bold transition ${
                active
                  ? "bg-[#E0ECFA] text-[#0F2C59]"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? "text-[#1D4ED8]" : ""}`}
              />
              <span className="truncate max-w-[72px]">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-100"
        >
          <Menu className="h-4 w-4" />
          <span>Thêm</span>
        </button>
      </nav>
    </div>
  );
}
