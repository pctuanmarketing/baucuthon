import { openDB, IDBPDatabase } from "idb";
import { ElectionState, VillageTenant } from "@/types/election";
import { createDefaultElectionState } from "@/lib/election-rules";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { subscribeVillageRealtime } from "@/lib/supabase/realtime";

const DB_NAME = "bau-cu-thon-db";
const STORE_NAME = "elections";
const LEGACY_STATE_KEY = "current-election";
const VILLAGES_STORAGE_KEY = "bau_cu_thon_villages_v1";
const ACTIVE_VILLAGE_KEY = "bau_cu_thon_active_village_v1";
const CHANNEL_NAME = "bau_cu_thon_sync";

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

  const syncedTotal =
    syncFromRoster && households.length > 0
      ? households.length
      : raw.config?.totalHouseholds ?? defaults.config.totalHouseholds;
  const syncedAttending =
    syncFromRoster && households.length > 0
      ? households.filter((h) => h.checkedIn).length
      : raw.config?.attendingHouseholds ?? defaults.config.attendingHouseholds;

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

export async function loadElectionState(
  villageId?: string
): Promise<ElectionState> {
  const targetId = villageId || getActiveVillageId();
  if (typeof window === "undefined") {
    return createDefaultElectionState();
  }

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
          return normalizeState(json.state);
        }
      }
    } catch {
      // Fallback to local IndexedDB when offline
    }
  }

  const key = stateStorageKey(targetId);
  try {
    const db = await getDB();
    const record = await db.get(STORE_NAME, key);
    if (record) {
      return normalizeState(record as Partial<ElectionState>);
    }
  } catch {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      try {
        return normalizeState(JSON.parse(raw) as Partial<ElectionState>);
      } catch {
        // ignore parse error
      }
    }
  }

  const villages = await loadVillagesRegistry();
  const meta = villages.find((v) => v.id === targetId);
  return normalizeState({ id: targetId }, meta);
}

export async function saveElectionState(
  state: ElectionState,
  villageId?: string
): Promise<void> {
  if (typeof window === "undefined") return;
  const targetId = villageId || getActiveVillageId();
  const key = stateStorageKey(targetId);
  const payload: ElectionState = {
    ...state,
    id: key,
    updatedAt: Date.now(),
  };

  try {
    const db = await getDB();
    await db.put(STORE_NAME, payload);
  } catch {
    // Fallback
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore quota error
  }

  if ("BroadcastChannel" in window) {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type: "STATE_UPDATED", villageId: targetId, payload });
    ch.close();
  }

  if (isSupabaseConfigured()) {
    void fetch(`/api/villages/${targetId}/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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
