import { describe, expect, it } from "vitest";
import {
  canAccessNav,
  canAccessVillage,
  canChangePhase,
  canCheckInHouseholds,
  canEditElectionData,
  canExportMeetingReport,
  canExportPositionReport,
  canLockSystem,
  canManageHouseholds,
  canManageUsers,
  canManageVillages,
  canResetOrRestore,
  canTallyPosition,
  canUnmaskCccd,
  canUnlockSystem,
  isProtectedAdminUser,
  isSuperAdmin,
} from "./permissions";
import { SystemUser } from "@/types/election";

const adminUser: SystemUser = {
  id: "u-1",
  fullName: "NGUYỄN VĂN A",
  email: "tobaucu.antrach@hoatien.gov.vn",
  phone: "0905628031",
  role: "ADMIN",
  scope: "all",
  status: "active",
};

const managerUser: SystemUser = {
  id: "u-mgr",
  fullName: "TRẦN THỊ B",
  email: "manager@hoatien.gov.vn",
  phone: "0905000001",
  role: "MANAGER",
  scope: "all",
  status: "active",
};

const editorTT: SystemUser = {
  id: "u-ed-tt",
  fullName: "LÊ VĂN C",
  email: "ed1@hoatien.gov.vn",
  phone: "0905000002",
  role: "EDITOR",
  scope: "truong_thon",
  status: "active",
};

const editorBttnd: SystemUser = {
  id: "u-ed-bt",
  fullName: "PHẠM THỊ D",
  email: "ed2@hoatien.gov.vn",
  phone: "0905000003",
  role: "EDITOR",
  scope: "bttnd",
  status: "active",
};

const viewerUser: SystemUser = {
  id: "u-view",
  fullName: "HOÀNG VĂN E",
  email: "viewer@hoatien.gov.vn",
  phone: "0905000004",
  role: "VIEWER",
  scope: "all",
  status: "active",
};

describe("RBAC permissions matrix", () => {
  it("restricts user management, reset/restore, and unlock to ADMIN", () => {
    expect(canManageUsers(adminUser)).toBe(true);
    expect(canResetOrRestore(adminUser)).toBe(true);
    expect(canUnlockSystem(adminUser)).toBe(true);

    expect(canManageUsers(managerUser)).toBe(false);
    expect(canResetOrRestore(managerUser)).toBe(false);
    expect(canUnlockSystem(managerUser)).toBe(false);
    expect(canLockSystem(managerUser)).toBe(true);

    expect(canLockSystem(editorTT)).toBe(false);
    expect(canLockSystem(viewerUser)).toBe(false);
  });

  it("allows MANAGER and ADMIN to manage election data, phase, and households", () => {
    expect(canAccessNav(managerUser, "data")).toBe(true);
    expect(canAccessNav(managerUser, "system")).toBe(true);
    expect(canEditElectionData(managerUser, false)).toBe(true);
    expect(canChangePhase(managerUser, false)).toBe(true);
    expect(canManageHouseholds(managerUser, false)).toBe(true);
    expect(canUnmaskCccd(managerUser)).toBe(true);

    expect(canAccessNav(editorTT, "data")).toBe(false);
    expect(canAccessNav(editorTT, "system")).toBe(false);
    expect(canChangePhase(editorTT, false)).toBe(false);
    expect(canManageHouseholds(editorTT, false)).toBe(false);
    expect(canCheckInHouseholds(editorTT, false)).toBe(true);
    expect(canUnmaskCccd(editorTT)).toBe(false);
  });

  it("enforces scoped tally and export permissions for EDITOR", () => {
    expect(canTallyPosition(editorTT, "truong_thon", false)).toBe(true);
    expect(canTallyPosition(editorTT, "bttnd", false)).toBe(false);
    expect(canExportPositionReport(editorTT, "truong_thon")).toBe(true);
    expect(canExportPositionReport(editorTT, "bttnd")).toBe(false);
    expect(canExportMeetingReport(editorTT)).toBe(false);

    expect(canTallyPosition(editorBttnd, "bttnd", false)).toBe(true);
    expect(canTallyPosition(editorBttnd, "truong_thon", false)).toBe(false);
    expect(canExportPositionReport(editorBttnd, "bttnd")).toBe(true);
  });

  it("keeps VIEWER strictly read-only", () => {
    expect(canAccessNav(viewerUser, "dashboard")).toBe(true);
    expect(canAccessNav(viewerUser, "households")).toBe(true);
    expect(canAccessNav(viewerUser, "results")).toBe(true);
    expect(canAccessNav(viewerUser, "tally")).toBe(false);
    expect(canAccessNav(viewerUser, "data")).toBe(false);
    expect(canAccessNav(viewerUser, "system")).toBe(false);
    expect(canCheckInHouseholds(viewerUser, false)).toBe(false);
    expect(canTallyPosition(viewerUser, "truong_thon", false)).toBe(false);
    expect(canExportPositionReport(viewerUser, "truong_thon")).toBe(false);
    expect(canExportMeetingReport(viewerUser)).toBe(false);
  });

  it("blocks all mutations when systemLocked is true and protects root ADMIN", () => {
    expect(canChangePhase(adminUser, true)).toBe(false);
    expect(canEditElectionData(adminUser, true)).toBe(false);
    expect(canManageHouseholds(adminUser, true)).toBe(false);
    expect(canCheckInHouseholds(editorTT, true)).toBe(false);
    expect(canTallyPosition(adminUser, "truong_thon", true)).toBe(false);

    expect(isProtectedAdminUser(adminUser, [adminUser, managerUser])).toBe(true);
    expect(isProtectedAdminUser(managerUser, [adminUser, managerUser])).toBe(
      false
    );
  });

  it("isolates village access and restricts village management to SUPER_ADMIN", () => {
    const superAdmin: SystemUser = {
      id: "sa-1",
      fullName: "PHẠM CÔNG TUÂN",
      email: "pctuanit@gmail.com",
      phone: "0916199945",
      role: "SUPER_ADMIN",
      scope: "all",
      status: "active",
    };
    const villageAUser: SystemUser = { ...adminUser, villageId: "village-a" };

    expect(isSuperAdmin(superAdmin)).toBe(true);
    expect(canManageVillages(superAdmin)).toBe(true);
    expect(canManageVillages(villageAUser)).toBe(false);

    expect(canAccessVillage(superAdmin, "village-a")).toBe(true);
    expect(canAccessVillage(superAdmin, "village-b")).toBe(true);
    expect(canAccessVillage(villageAUser, "village-a")).toBe(true);
    expect(canAccessVillage(villageAUser, "village-b")).toBe(false);
  });

  it("grants documents hub access to ADMIN, MANAGER, and EDITOR but not VIEWER", () => {
    expect(canAccessNav(adminUser, "documents")).toBe(true);
    expect(canAccessNav(managerUser, "documents")).toBe(true);
    expect(canAccessNav(editorTT, "documents")).toBe(true);
    expect(canAccessNav(editorBttnd, "documents")).toBe(true);
    const viewer = { ...adminUser, id: "u-v", role: "VIEWER" as const };
    expect(canAccessNav(viewer, "documents")).toBe(false);
    expect(canAccessNav(viewer, "guide")).toBe(true);
    expect(canAccessNav(adminUser, "guide")).toBe(true);
  });
});
