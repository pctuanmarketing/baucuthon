import { openDB, IDBPDatabase } from "idb";
import {
  BallotRecord,
  ElectionState,
  PositionType,
  SystemUser,
  TallyMode,
  VillageTenant,
} from "@/types/election";
import { createDefaultElectionState } from "@/lib/election-rules";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { subscribeVillageRealtime } from "@/lib/supabase/realtime";

const DB_NAME = "bau-cu-thon-db";
const STORE_NAME = "elections";
const LEGACY_STATE_KEY = "current-election";
const VILLAGES_STORAGE_KEY = "bau_cu_thon_villages_v1";
const ACTIVE_VILLAGE_KEY = "bau_cu_thon_active_village_v1";
const COMMUNE_SESSION_KEY = "bau_cu_thon_commune_session_v1";
const COMMUNE_USERS_KEY = "bau_cu_thon_commune_users_v1";
const CHANNEL_NAME = "bau_cu_thon_sync";

export const DEFAULT_SUPER_ADMIN_USER: SystemUser = {
  id: "sa-1",
  fullName: "PHẠM CÔNG TUÂN",
  email: "pctuanit@gmail.com",
  phone: "0916199945",
  role: "SUPER_ADMIN",
  scope: "all",
  status: "active",
  password: "BauCuThon2026",
};

export const DEFAULT_VILLAGE_TENANT: VillageTenant = {
  id: "an-trach",
  slug: "an-trach",
  code: "AN_TRACH",
  name: "Thôn An Trạch",
  commune: "Xã Hòa Tiến",
  province: "Thành phố Đà Nẵng",
  status: "active",
};

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export function getActiveVillageId(): string {
  if (typeof window === "undefined") return DEFAULT_VILLAGE_TENANT.id;
  return (
    window.localStorage.getItem(ACTIVE_VILLAGE_KEY) || DEFAULT_VILLAGE_TENANT.id
  );
}

export function setActiveVillageId(villageId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTIVE_VILLAGE_KEY, villageId);
}

export async function loadVillagesRegistry(): Promise<VillageTenant[]> {
  if (typeof window === "undefined") return [DEFAULT_VILLAGE_TENANT];

  if (isSupabaseConfigured()) {
    try {
      const res = await fetch("/api/villages", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { villages?: VillageTenant[] };
        if (Array.isArray(json.villages) && json.villages.length > 0) {
          window.localStorage.setItem(
            VILLAGES_STORAGE_KEY,
            JSON.stringify(json.villages)
          );
          return json.villages;
        }
      }
    } catch {
      // Fallback to local registry if offline
    }
  }

  try {
    const raw = window.localStorage.getItem(VILLAGES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VillageTenant[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  window.localStorage.setItem(
    VILLAGES_STORAGE_KEY,
    JSON.stringify([DEFAULT_VILLAGE_TENANT])
  );
  return [DEFAULT_VILLAGE_TENANT];
}

export async function createVillageTenant(input: {
  name: string;
  code?: string;
  commune?: string;
  province?: string;
}): Promise<VillageTenant> {
  const name = input.name.trim();
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const code =
    input.code?.trim().toUpperCase() ||
    slug.replace(/-/g, "_").toUpperCase();
  const commune = input.commune?.trim() || "Xã Hòa Tiến";
  const province = input.province?.trim() || "Thành phố Đà Nẵng";

  if (isSupabaseConfigured()) {
    const res = await fetch("/api/villages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug, code, commune, province }),
    });
    if (res.ok) {
      const json = (await res.json()) as { village: VillageTenant };
      const existing = await loadVillagesRegistry();
      window.localStorage.setItem(
        VILLAGES_STORAGE_KEY,
        JSON.stringify(existing)
      );
      return json.village;
    }
  }

  const newVillage: VillageTenant = {
    id: slug || `thon-${Date.now()}`,
    slug: slug || `thon-${Date.now()}`,
    code,
    name,
    commune,
    province,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  const current = await loadVillagesRegistry();
  const nextList = current.some((v) => v.id === newVillage.id)
    ? current
    : [...current, newVillage];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(VILLAGES_STORAGE_KEY, JSON.stringify(nextList));
  }

  const defaults = createDefaultElectionState();
  await saveElectionState(
    {
      ...defaults,
      id: newVillage.id,
      config: {
        ...defaults.config,
        village: newVillage.name,
        commune: newVillage.commune,
        province: newVillage.province,
        location: `Nhà văn hóa ${newVillage.name}`,
      },
    },
    newVillage.id
  );

  return newVillage;
}

export async function loadVillageBySlug(
  slug: string
): Promise<VillageTenant | null> {
  const list = await loadVillagesRegistry();
  return (
    list.find((v) => v.slug === slug || v.id === slug) ?? null
  );
}

export async function updateVillageTenant(
  villageId: string,
  patch: Partial<Pick<VillageTenant, "name" | "code" | "slug" | "commune" | "province" | "status">>
): Promise<VillageTenant | null> {
  if (isSupabaseConfigured()) {
    const res = await fetch(`/api/villages/${villageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const json = (await res.json()) as { village: VillageTenant };
      await loadVillagesRegistry();
      return json.village;
    }
  }

  const current = await loadVillagesRegistry();
  let updated: VillageTenant | null = null;
  const nextList = current.map((v) => {
    if (v.id !== villageId && v.slug !== villageId) return v;
    updated = { ...v, ...patch };
    return updated;
  });
  if (typeof window !== "undefined") {
    window.localStorage.setItem(VILLAGES_STORAGE_KEY, JSON.stringify(nextList));
  }
  if (updated) {
    const st = await loadElectionState(villageId);
    await saveElectionState(
      {
        ...st,
        config: {
          ...st.config,
          village: (updated as VillageTenant).name,
          commune: (updated as VillageTenant).commune,
          province: (updated as VillageTenant).province,
        },
      },
      villageId
    );
  }
  return updated;
}

export async function deleteVillageTenant(villageId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    await fetch(`/api/villages/${villageId}`, { method: "DELETE" });
  }

  const current = await loadVillagesRegistry();
  const nextList = current.filter(
    (v) => v.id !== villageId && v.slug !== villageId
  );
  if (typeof window !== "undefined") {
    window.localStorage.setItem(VILLAGES_STORAGE_KEY, JSON.stringify(nextList));
    window.localStorage.removeItem(stateStorageKey(villageId));
  }
  try {
    const db = await getDB();
    await db.delete(STORE_NAME, stateStorageKey(villageId));
  } catch {
    // ignore
  }
}

export async function provisionVillageAdmin(
  villageId: string,
  input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
  }
): Promise<SystemUser> {
  const fullName = input.fullName.trim().toUpperCase();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone?.trim() || "";

  if (isSupabaseConfigured()) {
    const res = await fetch(`/api/villages/${villageId}/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, phone, password: input.password }),
    });
    const json = (await res.json()) as { admin?: SystemUser; error?: string };
    if (!res.ok || !json.admin) {
      throw new Error(json.error || "Không thể cấp tài khoản ADMIN trên Supabase.");
    }
    return json.admin;
  }

  const st = await loadElectionState(villageId);
  const existing = st.config.systemUsers ?? [];
  const found = existing.find((u) => u.email.toLowerCase() === email);
  const adminUser: SystemUser = found
    ? {
        ...found,
        villageId,
        fullName,
        phone,
        role: "ADMIN",
        scope: "all",
        status: "active",
        password: input.password,
      }
    : {
        id: `u-adm-${Date.now()}`,
        villageId,
        fullName,
        email,
        phone,
        role: "ADMIN",
        scope: "all",
        status: "active",
        password: input.password,
      };

  const nextUsers = found
    ? existing.map((u) => (u.email.toLowerCase() === email ? adminUser : u))
    : [...existing, adminUser];

  await saveElectionState(
    {
      ...st,
      config: {
        ...st.config,
        headOfCommittee: fullName,
        systemUsers: nextUsers,
      },
    },
    villageId
  );

  return adminUser;
}

export function loadCommuneUsers(): SystemUser[] {
  if (typeof window === "undefined") return [DEFAULT_SUPER_ADMIN_USER];
  try {
    const raw = window.localStorage.getItem(COMMUNE_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SystemUser[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [DEFAULT_SUPER_ADMIN_USER];
}

export function saveCommuneUsers(users: SystemUser[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(COMMUNE_USERS_KEY, JSON.stringify(users));
}

export function loadCommuneSession(): SystemUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COMMUNE_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SystemUser) : null;
  } catch {
    return null;
  }
}

export function saveCommuneSession(user: SystemUser | null): void {
  if (typeof window === "undefined") return;
  if (!user) {
    window.localStorage.removeItem(COMMUNE_SESSION_KEY);
  } else {
    window.localStorage.setItem(COMMUNE_SESSION_KEY, JSON.stringify(user));
  }
}

function stateStorageKey(villageId: string): string {
  return villageId === DEFAULT_VILLAGE_TENANT.id
    ? LEGACY_STATE_KEY
    : `election:${villageId}`;
}

function normalizeState(
  raw: Partial<ElectionState>,
  villageMeta?: VillageTenant
): ElectionState {
  const defaults = createDefaultElectionState();
  const households = Array.isArray(raw.households)
    ? raw.households
    : defaults.households;

  const isLegacyState = raw.config?.syncIssuedWithVoters === undefined;
  const syncFromRoster = isLegacyState
    ? true
    : raw.config?.syncFromRoster ?? true;

  const syncedTotal = syncFromRoster
    ? households.length
    : raw.config?.totalHouseholds ?? 0;
  const syncedAttending = syncFromRoster
    ? households.filter((h) => h.checkedIn).length
    : raw.config?.attendingHouseholds ?? 0;

  return {
    ...defaults,
    ...raw,
    config: {
      ...defaults.config,
      ...(raw.config ?? {}),
      ...(villageMeta
        ? {
            village: raw.config?.village || villageMeta.name,
            commune: raw.config?.commune || villageMeta.commune,
            province: raw.config?.province || villageMeta.province,
          }
        : {}),
      syncFromRoster,
      totalHouseholds: syncedTotal,
      attendingHouseholds: syncedAttending,
      positions: {
        truong_thon: {
          ...defaults.config.positions.truong_thon,
          ...(raw.config?.positions?.truong_thon ?? {}),
        },
        bttnd: {
          ...defaults.config.positions.bttnd,
          ...(raw.config?.positions?.bttnd ?? {}),
        },
      },
    },
    households,
    tallyMode: {
      ...defaults.tallyMode,
      ...(raw.tallyMode ?? {}),
    },
    ballots: {
      ...defaults.ballots,
      ...(raw.ballots ?? {}),
    },
    manualTally: {
      ...defaults.manualTally,
      ...(raw.manualTally ?? {}),
    },
  };
}

function readLocalStorageState(key: string): Partial<ElectionState> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<ElectionState>;
  } catch {
    return null;
  }
}

async function readLocalSnapshot(
  key: string
): Promise<Partial<ElectionState> | null> {
  const lsRecord = readLocalStorageState(key);
  let idbRecord: Partial<ElectionState> | null = null;

  try {
    const db = await getDB();
    const record = await db.get(STORE_NAME, key);
    if (record) {
      idbRecord = record as Partial<ElectionState>;
    }
  } catch {
    // IndexedDB unavailable; fall back to localStorage
  }

  if (idbRecord && lsRecord) {
    const idbTime = idbRecord.updatedAt ?? 0;
    const lsTime = lsRecord.updatedAt ?? 0;
    return lsTime > idbTime ? lsRecord : idbRecord;
  }
  return idbRecord || lsRecord;
}

export async function loadElectionState(
  villageId?: string
): Promise<ElectionState> {
  const targetId = villageId || getActiveVillageId();
  if (typeof window === "undefined") {
    return createDefaultElectionState();
  }

  const key = stateStorageKey(targetId);

  if (isSupabaseConfigured()) {
    try {
      const res = await fetch(`/api/villages/${targetId}/state`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as {
          mode: string;
          state?: Partial<ElectionState> | null;
        };
        if (json.mode === "supabase" && json.state) {
          const normalized = normalizeState(json.state);
          // Cache locally only when authorized (roster loaded) or local has nothing yet
          if (normalized.households.length > 0) {
            void saveLocalOnlyElectionState(normalized, targetId, {
              skipBroadcast: true,
            });
          }
          return normalized;
        }
      }
    } catch {
      // Fallback to local snapshot when offline
    }
  }

  const localRecord = await readLocalSnapshot(key);
  if (localRecord) {
    return normalizeState(localRecord);
  }

  const villages = await loadVillagesRegistry();
  const meta = villages.find((v) => v.id === targetId);
  return normalizeState({ id: targetId }, meta);
}

export async function saveLocalOnlyElectionState(
  state: ElectionState,
  villageId?: string,
  options?: { skipBroadcast?: boolean }
): Promise<void> {
  if (typeof window === "undefined") return;
  const targetId = villageId || getActiveVillageId();
  const key = stateStorageKey(targetId);
  const payload: ElectionState = {
    ...state,
    id: key,
    updatedAt: Date.now(),
  };

  // Write synchronously to localStorage FIRST so an immediate F5/reload never loses data
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore quota error
  }

  try {
    const db = await getDB();
    await db.put(STORE_NAME, payload);
  } catch {
    // Fallback already persisted in localStorage
  }

  if (!options?.skipBroadcast && "BroadcastChannel" in window) {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type: "STATE_UPDATED", villageId: targetId, payload });
    ch.close();
  }
}

export async function checkInHouseholdsBatch(
  villageId: string,
  items: Array<{ householdId: string; checkedIn: boolean }>,
  options?: { keepalive?: boolean }
): Promise<void> {
  if (!isSupabaseConfigured() || items.length === 0) return;
  const res = await fetch(`/api/villages/${villageId}/checkin`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
    ...(options?.keepalive ? { keepalive: true } : {}),
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || "Không thể đồng bộ điểm danh lên máy chủ.");
  }
}

export async function checkInHouseholdAtomic(
  villageId: string,
  householdId: string,
  checkedIn: boolean
): Promise<void> {
  await checkInHouseholdsBatch(villageId, [{ householdId, checkedIn }]);
}

export async function addBallotsBatchApi(
  villageId: string,
  position: PositionType,
  ballots: BallotRecord[],
  options?: { keepalive?: boolean }
): Promise<void> {
  if (!isSupabaseConfigured() || ballots.length === 0) return;
  const res = await fetch(`/api/villages/${villageId}/ballots`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      position,
      ballots: ballots.map((b) => ({
        id: b.id,
        isValid: b.isValid,
        voteChoice: b.voteChoice,
        struckNumbers: b.struckNumbers,
        invalidReason: b.invalidReason,
        selectedCandidateIds: b.selectedCandidateIds,
      })),
    }),
    ...(options?.keepalive ? { keepalive: true } : {}),
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || "Không thể lưu phiếu bầu lên máy chủ.");
  }
}

export async function deleteBallotApi(
  villageId: string,
  payload: {
    position: PositionType;
    mode: "one" | "last" | "reset";
    ballotId?: string;
  }
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const res = await fetch(`/api/villages/${villageId}/ballots`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || "Không thể xóa phiếu bầu trên máy chủ.");
  }
}

export async function updateManualTallyApi(
  villageId: string,
  payload: {
    position: PositionType;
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
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const res = await fetch(`/api/villages/${villageId}/ballots`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || "Không thể cập nhật số liệu bàn giao.");
  }
}

export async function saveElectionState(
  state: ElectionState,
  villageId?: string,
  options?: { syncBallots?: boolean; allowEmptyHouseholds?: boolean }
): Promise<void> {
  if (typeof window === "undefined") return;
  const targetId = villageId || getActiveVillageId();
  const key = stateStorageKey(targetId);
  const payload: ElectionState = {
    ...state,
    id: key,
    updatedAt: Date.now(),
  };

  await saveLocalOnlyElectionState(payload, targetId);

  if (isSupabaseConfigured()) {
    void fetch(`/api/villages/${targetId}/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        ...(options?.syncBallots ? { syncBallots: true } : {}),
        ...(options?.allowEmptyHouseholds ? { allowEmptyHouseholds: true } : {}),
      }),
    }).catch(() => {});
  }
}

export function subscribeElectionState(
  onUpdate: (state: ElectionState) => void,
  villageId?: string
): () => void {
  if (typeof window === "undefined") return () => {};
  const targetId = villageId || getActiveVillageId();

  let ch: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (evt) => {
      if (
        evt.data?.type === "STATE_UPDATED" &&
        evt.data.payload &&
        (!evt.data.villageId || evt.data.villageId === targetId)
      ) {
        onUpdate(normalizeState(evt.data.payload as Partial<ElectionState>));
      }
    };
  }

  const unsubRealtime = subscribeVillageRealtime(targetId, () => {
    void loadElectionState(targetId).then(onUpdate);
  });

  const onStorage = (e: StorageEvent) => {
    if (e.key === stateStorageKey(targetId) && e.newValue) {
      try {
        onUpdate(normalizeState(JSON.parse(e.newValue) as Partial<ElectionState>));
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    ch?.close();
    unsubRealtime();
    window.removeEventListener("storage", onStorage);
  };
}
