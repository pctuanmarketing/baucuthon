"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Download,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { ElectionState, SystemUser, UserRole, UserScope } from "@/types/election";
import { evaluateElectionSchedule } from "@/lib/election-rules";
import {
  ROLE_META,
  canLockSystem,
  canManageUsers,
  canResetOrRestore,
  canUnlockSystem,
  isProtectedAdminUser,
} from "@/lib/permissions";

interface SystemPanelProps {
  state: ElectionState;
  currentUser: SystemUser;
  onChange: (next: ElectionState) => void;
  onReset: () => void;
  onImportJson: (file: File) => void;
  onExportJson: () => void;
}

export function SystemPanel({
  state,
  currentUser,
  onChange,
  onReset,
  onImportJson,
  onExportJson,
}: SystemPanelProps) {
  const { config } = state;
  const users: SystemUser[] = config.systemUsers ?? [];
  const pendingUsers = users.filter((u) => u.status === "pending");
  const activeUsers = users.filter((u) => u.status === "active");

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userDraft, setUserDraft] = useState<Omit<SystemUser, "id">>({
    fullName: "",
    email: "",
    phone: "",
    role: "EDITOR",
    scope: "all",
    status: "active",
  });

  const updateConfig = (patch: Partial<typeof config>) => {
    onChange({
      ...state,
      config: { ...config, ...patch },
    });
  };

  const openAddUser = () => {
    setEditingUserId(null);
    setUserDraft({
      fullName: "",
      email: "",
      phone: "",
      role: "EDITOR",
      scope: "all",
      status: "active",
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: SystemUser) => {
    setEditingUserId(u.id);
    setUserDraft({
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role,
      scope: u.scope,
      status: u.status,
    });
    setUserModalOpen(true);
  };

  const isProtectedAdmin = (u: SystemUser) => isProtectedAdminUser(u, users);
  const allowUserMgmt = canManageUsers(currentUser);
  const allowResetRestore = canResetOrRestore(currentUser);
  const allowLock = canLockSystem(currentUser);
  const allowUnlock = canUnlockSystem(currentUser);

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userDraft.fullName.trim()) return;
    const upperName = userDraft.fullName.trim().toUpperCase();

    const nextUsers = editingUserId
      ? users.map((u) => {
          if (u.id !== editingUserId) return u;
          if (isProtectedAdmin(u)) {
            return {
              ...u,
              ...userDraft,
              fullName: upperName,
              role: "ADMIN" as const,
              scope: "all" as const,
            };
          }
          return { ...u, ...userDraft, fullName: upperName };
        })
      : [
          ...users,
          {
            id: `u-${Date.now()}`,
            ...userDraft,
            fullName: upperName,
          },
        ];

    updateConfig({ systemUsers: nextUsers });
    setUserModalOpen(false);
  };

  const handleDeleteUser = (id: string) => {
    const target = users.find((u) => u.id === id);
    if (target && isProtectedAdmin(target)) {
      return;
    }
    updateConfig({ systemUsers: users.filter((u) => u.id !== id) });
  };

  const handleApproveUser = (id: string) => {
    updateConfig({
      systemUsers: users.map((u) =>
        u.id === id ? { ...u, status: "active" } : u
      ),
    });
  };

  const isSystemLocked = Boolean(config.systemLocked);
  const disableWindow = config.disableVotingWindow !== false;
  const schedule = evaluateElectionSchedule(config, new Date(), state.households);

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-blue-600">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
              Quản trị hệ thống &amp; Phân quyền người dùng
            </h2>
            <p className="text-xs text-slate-500">
              Quản lý thêm/sửa/xóa cán bộ Tổ bầu cử, khóa chốt dữ liệu, khung
              giờ bỏ phiếu và sao lưu
            </p>
          </div>
        </div>

        {allowUserMgmt && (
          <button
            type="button"
            onClick={openAddUser}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold uppercase text-white shadow-sm hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Thêm người dùng mới
          </button>
        )}
      </div>

      {!allowUserMgmt && (
        <div className="flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
          <span>
            Bạn đang đăng nhập với quyền <strong>Quản lý (MANAGER)</strong>: có
            thể khóa chốt dữ liệu, cấu hình khung giờ bỏ phiếu và xuất sao lưu
            JSON. Chức năng duyệt/cấp quyền tài khoản, khôi phục JSON và làm mới
            dữ liệu chỉ dành cho <strong>Quản trị viên (ADMIN)</strong>.
          </span>
        </div>
      )}

      {/* Pending Accounts Card (ADMIN only) */}
      {allowUserMgmt && (
      <>
      <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-slate-900">
            <Clock className="h-4 w-4 text-amber-500" />
            Danh sách yêu cầu đăng ký tài khoản chờ duyệt ({pendingUsers.length})
          </h3>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-700">
            Duyệt → Kích hoạt quyền truy cập Tổ bầu cử
          </span>
        </div>

        {pendingUsers.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Không có yêu cầu đăng ký tài khoản nào đang chờ duyệt.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {pendingUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{u.fullName}</div>
                  <div className="text-[11px] text-slate-500">
                    {u.email} • {u.phone || "Chưa có SĐT"}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={u.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      updateConfig({
                        systemUsers: users.map((item) =>
                          item.id === u.id
                            ? {
                                ...item,
                                role: nextRole,
                                scope: nextRole === "EDITOR" ? item.scope : "all",
                              }
                            : item
                        ),
                      });
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <option value="EDITOR">EDITOR (Kiểm phiếu)</option>
                    <option value="MANAGER">MANAGER (Quản lý)</option>
                    <option value="VIEWER">VIEWER (Chỉ xem)</option>
                    <option value="ADMIN">ADMIN (Quản trị)</option>
                  </select>

                  {u.role === "EDITOR" && (
                    <select
                      value={u.scope}
                      onChange={(e) =>
                        updateConfig({
                          systemUsers: users.map((item) =>
                            item.id === u.id
                              ? {
                                  ...item,
                                  scope: e.target.value as SystemUser["scope"],
                                }
                              : item
                          ),
                        })
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <option value="truong_thon">Chỉ Trưởng thôn</option>
                      <option value="bttnd">Chỉ Ban Thanh tra ND</option>
                      <option value="all">Cả 2 vị trí</option>
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handleApproveUser(u.id)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                  >
                    Duyệt &amp; Cấp quyền
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteUser(u.id)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Từ chối
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Accounts Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-slate-900">
            <Users className="h-4 w-4 text-emerald-600" />
            Danh sách tài khoản đã kích hoạt trên hệ thống ({activeUsers.length})
          </h3>
          <button
            type="button"
            onClick={openAddUser}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Thêm tài khoản
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3 text-center">Điện thoại</th>
                <th className="px-4 py-3 text-center">Quyền hạn</th>
                <th className="px-4 py-3 text-center">Vị trí phụ trách</th>
                <th className="px-4 py-3 text-center">Trạng thái</th>
                <th className="px-4 py-3 text-center">Thao tác Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-extrabold uppercase text-slate-900">
                    {u.fullName}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.email || "—"}</td>
                  <td className="px-4 py-3 text-center font-mono text-slate-600">
                    {u.phone || "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`rounded-md px-2.5 py-1 text-[10px] font-extrabold ${ROLE_META[u.role].badgeCls}`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <select
                      disabled={isProtectedAdmin(u) || u.role !== "EDITOR"}
                      value={u.role === "EDITOR" ? u.scope : "all"}
                      onChange={(e) =>
                        updateConfig({
                          systemUsers: users.map((item) =>
                            item.id === u.id
                              ? {
                                  ...item,
                                  scope: e.target.value as UserScope,
                                }
                              : item
                          ),
                        })
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50/60 px-2.5 py-1 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <option value="all">Tất cả 2 vị trí</option>
                      <option value="truong_thon">Trưởng thôn</option>
                      <option value="bttnd">Ban Thanh tra ND</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      ● Đã kích hoạt
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="rounded-lg border border-sky-200 p-1.5 text-sky-600 hover:bg-sky-50"
                        title="Sửa tài khoản"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {!isProtectedAdmin(u) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.id)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-500 hover:bg-rose-50"
                          title="Xóa tài khoản"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* 2 Side-by-Side Cards: Lock System & Backup/Restore */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: System Lock */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-slate-900">
                <ShieldCheck className="h-4 w-4 text-sky-600" />
                Khóa hệ thống bầu cử
              </h3>
              <span
                className={`rounded-full px-3 py-0.5 text-[10px] font-extrabold uppercase ${
                  isSystemLocked
                    ? "bg-rose-100 text-rose-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {isSystemLocked ? "Đã khóa chốt" : "Hoạt động"}
              </span>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              Khi bật tính năng <strong>Khóa hệ thống</strong>, tất cả dữ liệu
              hộ gia đình, phiếu bầu và cấu hình sẽ ngừng chỉnh sửa để phục vụ
              chốt biên bản bầu cử (vẫn cho phép xem Kết quả và Xuất Word/Excel).
            </p>
          </div>

          <button
            type="button"
            disabled={isSystemLocked ? !allowUnlock : !allowLock}
            onClick={() => updateConfig({ systemLocked: !isSystemLocked })}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
              isSystemLocked
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {isSystemLocked ? (
              <>
                <Unlock className="h-4 w-4" />
                {allowUnlock
                  ? "Mở khóa hệ thống bầu cử"
                  : "Đã khóa chốt (Chỉ ADMIN được mở khóa)"}
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                Kích hoạt khóa chốt dữ liệu
              </>
            )}
          </button>
        </div>

        {/* Right: Backup & Restore */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-slate-900">
              <Download className="h-4 w-4 text-blue-600" />
              Sao lưu dữ liệu (Backup &amp; Restore)
            </h3>
            <p className="mt-1 mb-4 text-xs text-slate-500">
              Tải xuống tệp sao lưu toàn bộ dữ liệu định dạng JSON hoặc khôi phục
              từ tệp đã lưu.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onExportJson}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-blue-800"
            >
              <Download className="h-4 w-4" />
              Tải sao lưu (.json)
            </button>
            {allowResetRestore && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                Khôi phục (.json)
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportJson(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Làm mới dữ liệu
              </button>
            </div>
            )}
          </div>
        </div>
      </div>

      {/* Voting Window & Tally Unlock Configuration */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase text-slate-900">
              <Clock className="h-4 w-4 text-blue-600" />
              Cấu hình khung giờ mở / đóng hòm phiếu bầu cử
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Giới hạn thời gian đại diện hộ được phép điểm danh bỏ phiếu chính
              thức và mở khóa bàn kiểm phiếu
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSystemLocked}
              onClick={() => {
                const nextDisable = !disableWindow;
                updateConfig({
                  disableVotingWindow: nextDisable,
                  // When enabling strict voting window, automatically lock cross-module tally
                  allowTallyAnytime: nextDisable ? config.allowTallyAnytime : false,
                });
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
                disableWindow
                  ? "border-slate-300 bg-slate-100 text-slate-800"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  disableWindow ? "bg-slate-400" : "bg-emerald-500"
                }`}
              />
              {disableWindow
                ? "Đang tắt giới hạn giờ (Chế độ tự do)"
                : "Đang bật khóa chéo theo khung giờ"}
            </button>

            <button
              type="button"
              disabled={isSystemLocked}
              onClick={() =>
                updateConfig({ allowTallyAnytime: !config.allowTallyAnytime })
              }
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
                config.allowTallyAnytime
                  ? "border-amber-400 bg-amber-50 text-amber-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  config.allowTallyAnytime ? "bg-amber-500" : "bg-slate-400"
                }`}
              />
              🔓 Mở khóa cả 2 phân hệ (Thực hành)
            </button>
          </div>
        </div>

        {/* Live status of Check-in & Tally modules */}
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
              schedule.canCheckIn && !isSystemLocked
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>Phân hệ Cử tri hộ (Điểm danh)</span>
            <span>
              {schedule.canCheckIn && !isSystemLocked ? "🟢 Đang mở" : "🔒 Đang khóa"}
            </span>
          </div>
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
              schedule.canTally && !isSystemLocked
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>Phân hệ Kiểm phiếu bầu cử</span>
            <span>
              {schedule.canTally && !isSystemLocked ? "🟢 Đang mở" : "🔒 Đang khóa"}
            </span>
          </div>
        </div>

        {disableWindow ? (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>ĐÃ TẮT KHUNG GIỜ (MẶC ĐỊNH CHO THỬ NGHIỆM / CHẠY THƯỜNG):</strong>{" "}
              Cho phép cán bộ điểm danh hộ gia đình vào{" "}
              <strong>bất kỳ thời điểm nào</strong> mà không bị chặn thời gian.
            </span>
          </div>
        ) : (
          <div
            className={`mb-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
              schedule.stage === "practice_off_day"
                ? "border-sky-200 bg-sky-50 text-sky-900"
                : schedule.stage === "during_voting"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : schedule.stage === "after_closing"
                ? "border-indigo-200 bg-indigo-50 text-indigo-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              {schedule.stage === "practice_off_day" && (
                <>
                  <strong>NGOÀI NGÀY BẦU CỬ CHÍNH THỨC ({config.electionDate}):</strong>{" "}
                  Tổ bầu cử được mở toàn quyền điểm danh &amp; kiểm phiếu để{" "}
                  <strong>thực hành, chạy thử nghiệm</strong>.
                </>
              )}
              {schedule.stage === "before_opening" && (
                <>
                  <strong>NGÀY CHÍNH THỨC — CHƯA ĐẾN GIỜ KHAI MẠC ({config.electionTime}):</strong>{" "}
                  Hệ thống đang tạm khóa điểm danh và kiểm phiếu.
                </>
              )}
              {schedule.stage === "during_voting" && (
                <>
                  <strong>NGÀY CHÍNH THỨC — ĐANG TRONG GIỜ BỎ PHIẾU ({config.electionTime} - {config.electionEndTime}):</strong>{" "}
                  Cho phép điểm danh hộ bỏ phiếu; <strong>tự động khóa phân hệ Kiểm phiếu</strong> đến hết {config.electionEndTime}.
                </>
              )}
              {schedule.stage === "after_closing" && (
                <>
                  <strong>NGÀY CHÍNH THỨC — ĐÃ KẾT THÚC GIỜ BỎ PHIẾU ({config.electionEndTime}):</strong>{" "}
                  Hòm phiếu đã đóng, <strong>tự động mở khóa phân hệ Kiểm phiếu</strong>.
                </>
              )}
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase text-slate-500">
              Giờ mở hòm phiếu (Bắt đầu):
            </label>
            <input
              type="time"
              value={config.electionTime}
              onChange={(e) => updateConfig({ electionTime: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase text-slate-500">
              Giờ đóng hòm phiếu (Kết thúc):
            </label>
            <input
              type="time"
              value={config.electionEndTime}
              onChange={(e) =>
                updateConfig({ electionEndTime: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase text-slate-500">
              Ngày tổ chức bầu cử:
            </label>
            <input
              type="date"
              value={config.electionDate}
              onChange={(e) => updateConfig({ electionDate: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Legal Basis Reference Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase text-slate-900">
          <BookOpen className="h-4 w-4 text-blue-600" />
          Căn cứ pháp lý áp dụng (Cập nhật tháng 11/2026)
        </h3>
        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
          <li>
            <strong>Luật Thực hiện dân chủ ở cơ sở 2022</strong> (Luật số
            10/2022/QH15) &amp;{" "}
            <strong>Luật Thực hiện dân chủ ở cơ sở (sửa đổi)</strong> thông qua
            ngày 20/11/2026 (hiệu lực 01/03/2027).
          </li>
          <li>
            <strong>Nghị định số 59/2023/NĐ-CP</strong> (14/8/2023): Quy trình
            họp cộng đồng dân cư, biểu mẫu{" "}
            <strong>Mẫu số 02 (Biên bản kiểm phiếu)</strong> &amp;{" "}
            <strong>Mẫu số 03 (Biên bản cuộc họp)</strong>.
          </li>
          <li>
            <strong>Nghị định số 185/2026/NĐ-CP</strong> (26/5/2026): Thống nhất
            nhiệm kỳ Trưởng thôn <strong>05 năm</strong>, bổ sung tiêu chuẩn
            chuyển đổi số &amp; công nghệ thông tin.
          </li>
        </ul>
      </div>

      {/* Add / Edit User Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveUser}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingUserId
                  ? "Cập nhật tài khoản cán bộ"
                  : "Thêm tài khoản Tổ bầu cử mới"}
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={userDraft.fullName}
                  onChange={(e) =>
                    setUserDraft({ ...userDraft, fullName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Email
                </label>
                <input
                  type="email"
                  value={userDraft.email}
                  onChange={(e) =>
                    setUserDraft({ ...userDraft, email: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={userDraft.phone}
                  onChange={(e) =>
                    setUserDraft({ ...userDraft, phone: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Quyền hạn
                  </label>
                  <select
                    value={userDraft.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setUserDraft({
                        ...userDraft,
                        role: nextRole,
                        scope: nextRole === "EDITOR" ? userDraft.scope : "all",
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="ADMIN">ADMIN (Quản trị)</option>
                    <option value="MANAGER">MANAGER (Quản lý)</option>
                    <option value="EDITOR">EDITOR (Kiểm phiếu)</option>
                    <option value="VIEWER">VIEWER (Chỉ xem)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Vị trí phụ trách
                  </label>
                  <select
                    disabled={userDraft.role !== "EDITOR"}
                    value={userDraft.role === "EDITOR" ? userDraft.scope : "all"}
                    onChange={(e) =>
                      setUserDraft({
                        ...userDraft,
                        scope: e.target.value as UserScope,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="all">Tất cả 2 vị trí</option>
                    <option value="truong_thon">Trưởng thôn</option>
                    <option value="bttnd">Ban Thanh tra ND</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Lưu tài khoản
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
