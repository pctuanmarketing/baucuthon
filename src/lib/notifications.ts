import { ElectionState, SystemUser } from "@/types/election";
import {
  checkMeetingQuorum,
  computePositionResult,
  evaluateElectionSchedule,
  validatePersonnelConflict,
} from "@/lib/election-rules";
import { AppNavKey, canAccessNav, canManageUsers } from "@/lib/permissions";

export type NotificationSeverity = "critical" | "warning" | "info";

export interface VillageNotification {
  id: string;
  severity: NotificationSeverity;
  category: string;
  title: string;
  message: string;
  targetNav?: AppNavKey;
  actionLabel?: string;
}

export interface BuildNotificationsInput {
  state: ElectionState;
  currentUser: SystemUser;
  checkInSyncError?: string | null;
  ballotSyncError?: string | null;
  checkInPendingCount?: number;
  ballotPendingCount?: number;
}

const SEVERITY_ORDER: Record<NotificationSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

export function buildVillageNotifications({
  state,
  currentUser,
  checkInSyncError,
  ballotSyncError,
  checkInPendingCount = 0,
  ballotPendingCount = 0,
}: BuildNotificationsInput): VillageNotification[] {
  const items: VillageNotification[] = [];
  const { config, households, ballots, manualTally, tallyMode } = state;

  // 1. Sync errors (Critical)
  if (checkInSyncError) {
    items.push({
      id: `sync-checkin-err:${checkInSyncError}`,
      severity: "critical",
      category: "Đồng bộ",
      title: "Lỗi đồng bộ điểm danh",
      message: checkInSyncError,
      targetNav: canAccessNav(currentUser, "households")
        ? "households"
        : undefined,
      actionLabel: "Kiểm tra điểm danh",
    });
  }

  if (ballotSyncError) {
    items.push({
      id: `sync-ballot-err:${ballotSyncError}`,
      severity: "critical",
      category: "Đồng bộ",
      title: "Lỗi đồng bộ kiểm phiếu",
      message: ballotSyncError,
      targetNav: canAccessNav(currentUser, "tally") ? "tally" : undefined,
      actionLabel: "Kiểm tra kiểm phiếu",
    });
  }

  if (checkInPendingCount > 0 || ballotPendingCount > 0) {
    items.push({
      id: `sync-pending:${checkInPendingCount}:${ballotPendingCount}`,
      severity: "info",
      category: "Đồng bộ",
      title: "Đang đồng bộ dữ liệu lên máy chủ",
      message: `Còn ${checkInPendingCount} lượt điểm danh và ${ballotPendingCount} phiếu bầu đang chờ xác nhận lưu.`,
    });
  }

  // 2. System lock status
  if (config.systemLocked) {
    items.push({
      id: "system-locked",
      severity: "warning",
      category: "Bảo mật",
      title: "Hệ thống đã khóa chốt dữ liệu",
      message:
        "Mọi thao tác sửa danh sách hộ, điểm danh và kiểm phiếu đều đang khóa. Chỉ Quản trị viên (ADMIN) mới có thể mở khóa.",
      targetNav: canAccessNav(currentUser, "system") ? "system" : undefined,
      actionLabel: "Tới Hệ thống",
    });
  }

  // 3. Pending user approvals (ADMIN only)
  if (canManageUsers(currentUser)) {
    const pendingUsers = (config.systemUsers ?? []).filter(
      (u) => u.status === "pending"
    );
    if (pendingUsers.length > 0) {
      items.push({
        id: `pending-users:${pendingUsers.length}`,
        severity: "warning",
        category: "Nhân sự",
        title: `${pendingUsers.length} tài khoản chờ phê duyệt`,
        message:
          "Có cán bộ/thành viên mới đăng ký tham gia Tổ bầu cử đang chờ kích hoạt.",
        targetNav: "system",
        actionLabel: "Duyệt tài khoản",
      });
    }
  }

  // 4. Personnel conflict & missing candidates
  const conflicts = validatePersonnelConflict(config);
  if (conflicts.length > 0) {
    items.push({
      id: `personnel-conflict:${conflicts.length}`,
      severity: "critical",
      category: "Pháp lý",
      title: `Phát hiện ${conflicts.length} xung đột nhân sự bầu cử`,
      message: conflicts[0],
      targetNav: canAccessNav(currentUser, "data") ? "data" : undefined,
      actionLabel: "Xem Dữ liệu bầu cử",
    });
  }

  const missingPositions: string[] = [];
  if (config.positions.truong_thon.candidates.length === 0) {
    missingPositions.push("Trưởng thôn");
  }
  if (config.positions.bttnd.candidates.length === 0) {
    missingPositions.push("Ban TTND");
  }
  if (missingPositions.length > 0) {
    items.push({
      id: `missing-candidates:${missingPositions.join(",")}`,
      severity: "warning",
      category: "Chuẩn bị",
      title: "Chưa có danh sách ứng cử viên",
      message: `Mục ${missingPositions.join(" và ")} chưa có ứng cử viên nào.`,
      targetNav: canAccessNav(currentUser, "data") ? "data" : undefined,
      actionLabel: "Bổ sung ứng viên",
    });
  }

  // 5. Meeting quorum check
  const effectiveTotal =
    households.length > 0 && config.syncFromRoster
      ? households.length
      : config.totalHouseholds;
  const effectiveAttending =
    households.length > 0 && config.syncFromRoster
      ? households.filter((h) => h.checkedIn).length
      : config.attendingHouseholds;
  const quorum = checkMeetingQuorum(effectiveTotal, effectiveAttending);

  if (effectiveTotal === 0) {
    items.push({
      id: "empty-households",
      severity: "warning",
      category: "Chuẩn bị",
      title: "Chưa có danh sách cử tri hộ gia đình",
      message: "Vui lòng nhập hoặc tải file Excel danh sách hộ gia đình.",
      targetNav: canAccessNav(currentUser, "households")
        ? "households"
        : undefined,
      actionLabel: "Nhập danh sách hộ",
    });
  } else if (!quorum.isValid) {
    const missing = Math.max(0, quorum.requiredMin - effectiveAttending);
    items.push({
      id: `quorum-not-met:${effectiveAttending}:${quorum.requiredMin}`,
      severity: "warning",
      category: "Túc số",
      title: `Chưa đạt túc số >50% (${effectiveAttending}/${effectiveTotal} hộ)`,
      message: `Cần thêm tối thiểu ${missing} hộ tham dự nữa (đạt ${quorum.requiredMin} hộ) để đủ điều kiện hợp lệ.`,
      targetNav: canAccessNav(currentUser, "households")
        ? "households"
        : undefined,
      actionLabel: "Điểm danh hộ",
    });
  } else {
    items.push({
      id: `quorum-met:${quorum.requiredMin}`,
      severity: "info",
      category: "Túc số",
      title: `Đã đạt túc số hợp lệ (${quorum.percentage}%)`,
      message: `Có ${effectiveAttending}/${effectiveTotal} hộ đã điểm danh tham dự (yêu cầu tối thiểu ${quorum.requiredMin} hộ).`,
      targetNav: canAccessNav(currentUser, "households")
        ? "households"
        : undefined,
      actionLabel: "Xem điểm danh",
    });
  }

  // 6. Voting/Tally schedule status
  const schedule = evaluateElectionSchedule(config, new Date(), households);
  if (schedule.allVotersCompleted) {
    items.push({
      id: `schedule-100pct:${effectiveTotal}`,
      severity: "info",
      category: "Tiến độ",
      title: "100% cử tri đã bỏ phiếu — Đã tự động mở Kiểm phiếu",
      message: `Toàn bộ ${effectiveTotal}/${effectiveTotal} hộ gia đình đã điểm danh bỏ phiếu. Tổ kiểm phiếu có thể tiến hành kiểm phiếu ngay.`,
      targetNav: canAccessNav(currentUser, "tally") ? "tally" : undefined,
      actionLabel: "Mở Kiểm phiếu",
    });
  } else if (schedule.stage === "during_voting" && !schedule.canTally) {
    items.push({
      id: `schedule-voting:${config.electionEndTime}`,
      severity: "info",
      category: "Lịch trình",
      title: "Đang trong giờ bỏ phiếu",
      message: `Điểm danh cử tri đang mở. Phân hệ Kiểm phiếu tạm khóa đến ${
        config.electionEndTime || "11:30"
      }.`,
      targetNav: canAccessNav(currentUser, "households")
        ? "households"
        : undefined,
      actionLabel: "Tới Điểm danh",
    });
  } else if (schedule.stage === "after_closing" && !schedule.canCheckIn) {
    items.push({
      id: `schedule-after-closing:${config.electionEndTime}`,
      severity: "info",
      category: "Lịch trình",
      title: "Đã hết giờ bỏ phiếu — Sẵn sàng kiểm phiếu",
      message:
        "Điểm danh cử tri đã tự động khóa theo giờ kết thúc. Tổ kiểm phiếu có thể tiến hành kiểm phiếu.",
      targetNav: canAccessNav(currentUser, "tally") ? "tally" : undefined,
      actionLabel: "Mở Kiểm phiếu",
    });
  }

  // 7. Tally validation errors & completion status
  for (const pos of ["truong_thon", "bttnd"] as const) {
    const posLabel = pos === "truong_thon" ? "Trưởng thôn" : "Ban TTND";
    const res = computePositionResult(
      pos,
      config,
      ballots[pos],
      manualTally[pos],
      tallyMode[pos],
      households
    );

    if (res.validationErrors.length > 0) {
      items.push({
        id: `tally-err:${pos}:${res.validationErrors[0]}`,
        severity: "critical",
        category: "Kiểm phiếu",
        title: `Sai lệch số liệu ${posLabel}`,
        message: res.validationErrors[0],
        targetNav: canAccessNav(currentUser, "tally") ? "tally" : undefined,
        actionLabel: "Sửa kiểm phiếu",
      });
    } else if (res.status === "dat_ket_qua") {
      items.push({
        id: `tally-done:${pos}:${res.collectedBallots}`,
        severity: "info",
        category: "Kết quả",
        title: `Đã có kết quả bầu ${posLabel}`,
        message: `Đã kiểm ${res.collectedBallots}/${res.issuedBallots} phiếu. Đạt chỉ tiêu ${res.electedCandidateIds.length}/${res.quota} người trúng cử.`,
        targetNav: "results",
        actionLabel: "Xem Kết quả",
      });
    } else if (res.status === "bang_phieu") {
      items.push({
        id: `tally-tie:${pos}:${res.collectedBallots}`,
        severity: "warning",
        category: "Kết quả",
        title: `Phát hiện bằng phiếu tại ngưỡng (${posLabel})`,
        message:
          "Có từ 2 ứng cử viên trở lên bằng phiếu nhau ở vị trí xét trúng cử cuối cùng.",
        targetNav: "results",
        actionLabel: "Xem chi tiết",
      });
    }
  }

  return items.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
  );
}
