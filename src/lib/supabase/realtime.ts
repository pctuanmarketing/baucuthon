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
      onRemoteChange
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "households",
        filter: `village_id=eq.${villageId}`,
      },
      onRemoteChange
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "ballots",
        filter: `village_id=eq.${villageId}`,
      },
      onRemoteChange
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "manual_tallies",
        filter: `village_id=eq.${villageId}`,
      },
      onRemoteChange
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
