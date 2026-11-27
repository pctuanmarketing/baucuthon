import { openDB, IDBPDatabase } from "idb";
import { ElectionState } from "@/types/election";
import { createDefaultElectionState } from "@/lib/election-rules";

const DB_NAME = "bau-cu-thon-db";
const STORE_NAME = "elections";
const STATE_KEY = "current-election";
const CHANNEL_NAME = "bau_cu_thon_sync";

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

function normalizeState(raw: Partial<ElectionState>): ElectionState {
  const defaults = createDefaultElectionState();
  const households = Array.isArray(raw.households)
    ? raw.households
    : defaults.households;

  // Migrate legacy states that didn't have syncIssuedWithVoters yet to default syncFromRoster = true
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

export async function loadElectionState(): Promise<ElectionState> {
  if (typeof window === "undefined") {
    return createDefaultElectionState();
  }
  try {
    const db = await getDB();
    const record = await db.get(STORE_NAME, STATE_KEY);
    if (record) {
      return normalizeState(record as Partial<ElectionState>);
    }
  } catch {
    // Fallback to localStorage if IndexedDB is blocked
    const raw = window.localStorage.getItem(STATE_KEY);
    if (raw) {
      try {
        return normalizeState(JSON.parse(raw) as Partial<ElectionState>);
      } catch {
        // ignore parse error
      }
    }
  }
  return createDefaultElectionState();
}

export async function saveElectionState(state: ElectionState): Promise<void> {
  if (typeof window === "undefined") return;
  const payload: ElectionState = {
    ...state,
    id: STATE_KEY,
    updatedAt: Date.now(),
  };

  try {
    const db = await getDB();
    await db.put(STORE_NAME, payload);
  } catch {
    // Fallback
  }

  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota error
  }

  broadcastElectionState(payload);
}

export function broadcastElectionState(state: ElectionState) {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.postMessage({ type: "STATE_UPDATE", payload: state });
  channel.close();
}

export function subscribeElectionState(
  onUpdate: (state: ElectionState) => void
): () => void {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
    return () => {};
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  const handler = (event: MessageEvent) => {
    if (event.data?.type === "STATE_UPDATE" && event.data?.payload) {
      onUpdate(event.data.payload as ElectionState);
    }
  };
  channel.addEventListener("message", handler);
  return () => {
    channel.removeEventListener("message", handler);
    channel.close();
  };
}
