"use client";

import { getSupabaseBrowserClient } from "./client";

export function subscribeVillageRealtime(
  villageId: string,
  onRemoteChange: () => void
): () => void {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !villageId) {
    return () => {};
  }

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const triggerDebounced = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onRemoteChange();
    }, 400);
  };

  const channel = supabase
    .channel(`village-${villageId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "election_configs",
        filter: `village_id=eq.${villageId}`,
      },
      triggerDebounced
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "households",
        filter: `village_id=eq.${villageId}`,
      },
      triggerDebounced
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "ballots",
        filter: `village_id=eq.${villageId}`,
      },
      triggerDebounced
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "manual_tallies",
        filter: `village_id=eq.${villageId}`,
      },
      triggerDebounced
    )
    .subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    void supabase.removeChannel(channel);
  };
}
