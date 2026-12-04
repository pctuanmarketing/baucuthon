import { describe, expect, it } from "vitest";
import { createDefaultElectionState } from "./election-rules";
import { buildVillageNotifications } from "./notifications";
import { SystemUser } from "@/types/election";

const adminUser: SystemUser = {
  id: "u-admin",
  fullName: "Admin Thôn",
  email: "admin@example.com",
  phone: "0901",
  role: "ADMIN",
  scope: "all",
  status: "active",
};

const viewerUser: SystemUser = {
  ...adminUser,
  id: "u-viewer",
  role: "VIEWER",
};

describe("buildVillageNotifications", () => {
  it("prioritizes critical sync/conflict alerts before warnings and info", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 100;
    state.config.attendingHouseholds = 30;
    state.config.syncFromRoster = false;

    const list = buildVillageNotifications({
      state,
      currentUser: adminUser,
      checkInSyncError: "Mất kết nối máy chủ",
    });

    expect(list.length).toBeGreaterThan(1);
    expect(list[0].severity).toBe("critical");
    expect(list[0].id).toContain("sync-checkin-err");
    expect(list.some((n) => n.id.startsWith("quorum-not-met"))).toBe(true);
  });

  it("shows pending user approval notification only to ADMIN", () => {
    const state = createDefaultElectionState();
    state.config.systemUsers = [
      ...(state.config.systemUsers ?? []),
      {
        id: "u-pending",
        fullName: "Cán bộ mới",
        email: "new@example.com",
        phone: "0902",
        role: "EDITOR",
        scope: "all",
        status: "pending",
      },
    ];

    const adminNotifs = buildVillageNotifications({
      state,
      currentUser: adminUser,
    });
    const viewerNotifs = buildVillageNotifications({
      state,
      currentUser: viewerUser,
    });

    expect(adminNotifs.some((n) => n.id.startsWith("pending-users"))).toBe(
      true
    );
    expect(viewerNotifs.some((n) => n.id.startsWith("pending-users"))).toBe(
      false
    );
  });

  it("reports valid quorum info once >50% households attend", () => {
    const state = createDefaultElectionState();
    state.config.totalHouseholds = 100;
    state.config.attendingHouseholds = 60;
    state.config.syncFromRoster = false;

    const list = buildVillageNotifications({
      state,
      currentUser: adminUser,
    });

    expect(list.some((n) => n.id.startsWith("quorum-met"))).toBe(true);
    expect(list.some((n) => n.id.startsWith("quorum-not-met"))).toBe(false);
  });
});
