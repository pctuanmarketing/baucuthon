import {
  PositionType,
  SystemUser,
  UserRole,
  UserScope,
} from "@/types/election";

export type AppNavKey =
  | "dashboard"
  | "data"
  | "households"
  | "tally"
  | "results"
  | "documents"
  | "guide"
  | "system"
  | "profile"
  | "help";

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    badgeCls: string;
    summary: string;
  }
> = {
  SUPER_ADMIN: {
    label: "Quản trị cấp Xã (SUPER_ADMIN)",
    shortLabel: "Cấp Xã (SUPER_ADMIN)",
    badgeCls: "bg-amber-100 text-amber-800",
    summary:
      "Quản lý danh sách các Thôn trực thuộc, duyệt Admin từng thôn và giám sát tổng hợp tiến độ, kết quả toàn Xã (không sửa phiếu của thôn).",
  },
  ADMIN: {
    label: "Quản trị hệ thống (ADMIN)",
    shortLabel: "Quản trị (ADMIN)",
    badgeCls: "bg-rose-100 text-rose-700",
    summary:
      "Toàn quyền hệ thống: duyệt/cấp quyền tài khoản, cấu hình dữ liệu bầu cử, điều hành, kiểm phiếu, mở khóa & sao lưu/khôi phục.",
  },
  MANAGER: {
    label: "Quản lý điều hành (MANAGER)",
    shortLabel: "Quản lý (MANAGER)",
    badgeCls: "bg-indigo-100 text-indigo-700",
    summary:
      "Quản lý nghiệp vụ bầu cử: chuyển giai đoạn hội nghị, quản lý ứng cử viên, cử tri hộ, điểm danh, kiểm phiếu cả 2 vị trí & xuất biên bản.",
  },
  EDITOR: {
    label: "Kiểm phiếu viên (EDITOR)",
    shortLabel: "Kiểm phiếu (EDITOR)",
    badgeCls: "bg-sky-100 text-sky-700",
    summary:
      "Điểm danh cử tri hộ và nhập kiểm phiếu, xuất biên bản Mẫu 02 đúng theo mục bầu cử được phân công.",
  },
  VIEWER: {
    label: "Giám sát / Chỉ xem (VIEWER)",
    shortLabel: "Chỉ xem (VIEWER)",
    badgeCls: "bg-slate-200 text-slate-700",
    summary:
      "Theo dõi tiến độ hội nghị, danh sách cử tri hộ (che CCCD), bảng xếp hạng & trình chiếu kết quả; không chỉnh sửa dữ liệu.",
  },
};

export const SCOPE_LABELS: Record<UserScope, string> = {
  all: "Cả 2 vị trí (Trưởng thôn & BTTND)",
  truong_thon: "Chỉ mục Trưởng thôn",
  bttnd: "Chỉ mục Ban Thanh tra ND",
};

export function canAccessNav(user: SystemUser, nav: AppNavKey): boolean {
  switch (nav) {
    case "dashboard":
    case "households":
    case "results":
    case "guide":
    case "profile":
    case "help":
      return true;
    case "data":
      return user.role === "ADMIN" || user.role === "MANAGER";
    case "tally":
    case "documents":
      return (
        user.role === "ADMIN" ||
        user.role === "MANAGER" ||
        user.role === "EDITOR"
      );
    case "system":
      return user.role === "ADMIN" || user.role === "MANAGER";
    default:
      return false;
  }
}

export function isSuperAdmin(user: SystemUser | undefined): boolean {
  return user?.role === "SUPER_ADMIN";
}

export function canManageVillages(user: SystemUser | undefined): boolean {
  return user?.role === "SUPER_ADMIN";
}

export function canAccessVillage(
  user: SystemUser | undefined,
  villageId: string
): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN") return true;
  if (!user.villageId) return true;
  return user.villageId === villageId;
}

export function canManageUsers(user: SystemUser): boolean {
  return user.role === "ADMIN" || user.role === "SUPER_ADMIN";
}

export function canResetOrRestore(user: SystemUser): boolean {
  return user.role === "ADMIN";
}

export function canLockSystem(user: SystemUser): boolean {
  return user.role === "ADMIN" || user.role === "MANAGER";
}

export function canUnlockSystem(user: SystemUser): boolean {
  return user.role === "ADMIN";
}

export function canConfigureSchedule(user: SystemUser): boolean {
  return user.role === "ADMIN" || user.role === "MANAGER";
}

export function canChangePhase(
  user: SystemUser,
  systemLocked?: boolean
): boolean {
  if (systemLocked) return false;
  return user.role === "ADMIN" || user.role === "MANAGER";
}

export function canEditElectionData(
  user: SystemUser,
  systemLocked?: boolean
): boolean {
  if (systemLocked) return false;
  return user.role === "ADMIN" || user.role === "MANAGER";
}

export function canManageHouseholds(
  user: SystemUser,
  systemLocked?: boolean
): boolean {
  if (systemLocked) return false;
  return user.role === "ADMIN" || user.role === "MANAGER";
}

export function canCheckInHouseholds(
  user: SystemUser,
  systemLocked?: boolean
): boolean {
  if (systemLocked) return false;
  return (
    user.role === "ADMIN" ||
    user.role === "MANAGER" ||
    user.role === "EDITOR"
  );
}

export function canUnmaskCccd(user: SystemUser): boolean {
  return user.role === "ADMIN" || user.role === "MANAGER";
}

export function canTallyPosition(
  user: SystemUser | undefined,
  position: PositionType,
  systemLocked?: boolean
): boolean {
  if (!user || systemLocked) return false;
  if (user.role === "ADMIN" || user.role === "MANAGER") return true;
  if (user.role === "EDITOR") {
    return user.scope === "all" || user.scope === position;
  }
  return false;
}

export function canExportPositionReport(
  user: SystemUser | undefined,
  position: PositionType
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN" || user.role === "MANAGER") return true;
  if (user.role === "EDITOR") {
    return user.scope === "all" || user.scope === position;
  }
  return false;
}

export function canExportMeetingReport(user: SystemUser | undefined): boolean {
  if (!user) return false;
  return (
    user.role === "ADMIN" ||
    user.role === "MANAGER" ||
    (user.role === "EDITOR" && user.scope === "all")
  );
}

export function isProtectedAdminUser(
  user: SystemUser,
  allUsers: SystemUser[]
): boolean {
  if (user.role !== "ADMIN") return false;
  const activeAdmins = allUsers.filter(
    (u) => u.status === "active" && u.role === "ADMIN"
  );
  return (
    user.id === "u-1" ||
    user.email.toLowerCase() === "pctuanit@gmail.com" ||
    activeAdmins.length <= 1
  );
}
