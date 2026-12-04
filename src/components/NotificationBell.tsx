"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCheck,
  Info,
  X,
} from "lucide-react";
import {
  NotificationSeverity,
  VillageNotification,
} from "@/lib/notifications";
import { AppNavKey } from "@/lib/permissions";

interface NotificationBellProps {
  villageId: string;
  notifications: VillageNotification[];
  onNavigate: (nav: AppNavKey) => void;
  onBeforeOpen?: () => void;
}

type FilterTab = "all" | "alerts" | "unread";

const SEVERITY_STYLE: Record<
  NotificationSeverity,
  {
    container: string;
    badge: string;
    iconCls: string;
    Icon: typeof AlertCircle;
  }
> = {
  critical: {
    container: "border-rose-200 bg-rose-50/70",
    badge: "bg-rose-100 text-rose-800",
    iconCls: "text-rose-600",
    Icon: AlertCircle,
  },
  warning: {
    container: "border-amber-200 bg-amber-50/60",
    badge: "bg-amber-100 text-amber-800",
    iconCls: "text-amber-600",
    Icon: AlertTriangle,
  },
  info: {
    container: "border-slate-200 bg-slate-50/70",
    badge: "bg-sky-100 text-sky-800",
    iconCls: "text-sky-600",
    Icon: Info,
  },
};

export function NotificationBell({
  villageId,
  notifications,
  onNavigate,
  onBeforeOpen,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const storageKey = `bau_cu_thon_read_notifs_${villageId}`;
  const [readIds, setReadIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const persistReadIds = (nextIds: string[]) => {
    // Keep only IDs that are still relevant or recent (cap at 100)
    const trimmed = nextIds.slice(-100);
    setReadIds(trimmed);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
    } catch {
      // ignore storage quota errors
    }
  };

  const markRead = (id: string) => {
    if (readSet.has(id)) return;
    persistReadIds([...readIds, id]);
  };

  const markAllRead = () => {
    const merged = Array.from(
      new Set([...readIds, ...notifications.map((n) => n.id)])
    );
    persistReadIds(merged);
  };

  const unreadList = useMemo(
    () => notifications.filter((n) => !readSet.has(n.id)),
    [notifications, readSet]
  );

  const alertList = useMemo(
    () =>
      notifications.filter(
        (n) => n.severity === "critical" || n.severity === "warning"
      ),
    [notifications]
  );

  const visibleList = useMemo(() => {
    if (filterTab === "unread") return unreadList;
    if (filterTab === "alerts") return alertList;
    return notifications;
  }, [alertList, filterTab, notifications, unreadList]);

  const hasUnreadCritical = unreadList.some((n) => n.severity === "critical");
  const hasUnreadWarning = unreadList.some((n) => n.severity === "warning");

  const badgeCls = hasUnreadCritical
    ? "bg-rose-600"
    : hasUnreadWarning
    ? "bg-amber-600"
    : "bg-blue-600";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const nextOpen = !open;
          if (nextOpen) onBeforeOpen?.();
          setOpen(nextOpen);
        }}
        className={`relative rounded-lg border p-2 transition ${
          open
            ? "border-[#1D4ED8] bg-[#E0ECFA] text-[#0F2C59]"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        }`}
        title={
          unreadList.length > 0
            ? `Trung tâm thông báo (${unreadList.length} chưa đọc)`
            : "Trung tâm thông báo (đã đọc hết)"
        }
        aria-label="Trung tâm thông báo"
      >
        <Bell className="h-4 w-4" />
        {unreadList.length > 0 && (
          <span
            className={`absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white shadow-xs ${badgeCls}`}
          >
            {unreadList.length > 99 ? "99+" : unreadList.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[340px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[390px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                Trung tâm Thông báo
              </div>
              <div className="text-[11px] text-slate-500">
                {unreadList.length > 0
                  ? `${unreadList.length} thông báo chưa đọc`
                  : "Tất cả thông báo đã được xem"}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {unreadList.length > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  title="Đánh dấu tất cả là đã đọc"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Đọc tất cả
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="Đóng thông báo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 border-b border-slate-100 px-3 py-2 text-[11px] font-bold">
            {[
              { id: "all" as const, label: `Tất cả (${notifications.length})` },
              { id: "alerts" as const, label: `Cảnh báo (${alertList.length})` },
              { id: "unread" as const, label: `Chưa đọc (${unreadList.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  filterTab === tab.id
                    ? "bg-[#0F2C59] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Notification Items */}
          <div className="max-h-[380px] space-y-2 overflow-y-auto p-3">
            {visibleList.map((item) => {
              const isRead = readSet.has(item.id);
              const style = SEVERITY_STYLE[item.severity];
              const Icon = style.Icon;

              return (
                <div
                  key={item.id}
                  onClick={() => markRead(item.id)}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    style.container
                  } ${isRead ? "opacity-65" : "shadow-xs"}`}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconCls}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}
                        >
                          {item.category}
                        </span>
                        {!isRead && (
                          <span className="h-2 w-2 rounded-full bg-blue-600" />
                        )}
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-900">
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                        {item.message}
                      </p>

                      {item.targetNav && item.actionLabel && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            markRead(item.id);
                            onNavigate(item.targetNav!);
                            setOpen(false);
                          }}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2C59] shadow-2xs ring-1 ring-slate-200 hover:bg-slate-50"
                        >
                          {item.actionLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {visibleList.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400">
                Không có thông báo nào trong mục này.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
