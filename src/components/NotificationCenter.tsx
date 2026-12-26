import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronRight,
  Clock,
  AlertTriangle,
  Award,
  CheckSquare,
  Megaphone,
  MessageSquare,
  Wallet,
  CalendarDays,
  HelpCircle,
  X,
} from 'lucide-react';
import { formatReadableDate } from '../utils/format';

export type AppNotificationKind =
  | 'certificate'
  | 'task'
  | 'notice'
  | 'chat'
  | 'fee'
  | 'schedule'
  | 'quiz'
  | 'alert';

export interface AppNotificationItem {
  id: string;
  kind: AppNotificationKind;
  priority: 'urgent' | 'important' | 'normal';
  title: string;
  message: string;
  date?: string;
  tag?: string;
  onSelect?: () => void;
}

function getKindMeta(kind: AppNotificationKind) {
  switch (kind) {
    case 'certificate':
      return {
        icon: Award,
        bg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
        border: 'border-emerald-300 dark:border-emerald-700',
      };
    case 'task':
      return {
        icon: CheckSquare,
        bg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
        border: 'border-teal-300 dark:border-teal-700',
      };
    case 'chat':
      return {
        icon: MessageSquare,
        bg: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
        border: 'border-blue-200 dark:border-blue-800',
      };
    case 'fee':
      return {
        icon: Wallet,
        bg: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
        border: 'border-amber-200 dark:border-amber-800',
      };
    case 'schedule':
      return {
        icon: CalendarDays,
        bg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
        border: 'border-indigo-200 dark:border-indigo-800',
      };
    case 'quiz':
      return {
        icon: HelpCircle,
        bg: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
        border: 'border-violet-200 dark:border-violet-800',
      };
    case 'alert':
      return {
        icon: AlertTriangle,
        bg: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
        border: 'border-rose-200 dark:border-rose-800',
      };
    default:
      return {
        icon: Megaphone,
        bg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
        border: 'border-sky-200 dark:border-sky-800',
      };
  }
}

function loadReadIds(storageKey: string): string[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveReadIds(storageKey: string, ids: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(ids.slice(-200)));
  } catch {
    // ignore storage errors
  }
}

export function NotificationBell({
  panelKey,
  items,
  label = 'Notifications',
}: {
  panelKey: string;
  items: AppNotificationItem[];
  label?: string;
}) {
  const storageKey = `ctl_notif_read_${panelKey}`;
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => loadReadIds(storageKey));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setReadIds(loadReadIds(storageKey));
  }, [storageKey]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => items.filter((item) => !readSet.has(item.id)).length,
    [items, readSet]
  );

  function markRead(id: string) {
    if (readSet.has(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    saveReadIds(storageKey, next);
  }

  function markAllRead() {
    const next = Array.from(new Set([...readIds, ...items.map((i) => i.id)]));
    setReadIds(next);
    saveReadIds(storageKey, next);
  }

  return (
    <div ref={containerRef} className="relative no-print">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={label}
        className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-full sm:mt-2 w-[calc(100vw-24px)] sm:w-[360px] max-h-[75vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col z-50">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-900">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#2186F5] shrink-0" />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {label}
              </span>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#2186F5] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-1.5">
                <Bell className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  All caught up
                </p>
                <p className="text-[11px] text-slate-400">
                  No active notifications right now.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const meta = getKindMeta(item.kind);
                const Icon = meta.icon;
                const isUnread = !readSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markRead(item.id);
                      setOpen(false);
                      item.onSelect?.();
                    }}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 ${
                      isUnread ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.bg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-1">
                          {item.title}
                        </p>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#2186F5] shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                      <div className="flex items-center gap-2 pt-0.5 text-[10px] text-slate-400">
                        {item.tag && (
                          <span
                            className={`font-semibold ${
                              item.priority === 'urgent'
                                ? 'text-rose-600 dark:text-rose-400'
                                : item.priority === 'important'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.tag}
                          </span>
                        )}
                        {item.date && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="w-2.5 h-2.5" />
                            {formatReadableDate(item.date)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardNotificationStrip({
  panelTitle = 'Notifications',
  items,
  maxItems = 3,
}: {
  panelTitle?: string;
  items: AppNotificationItem[];
  maxItems?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const urgentCount = items.filter((i) => i.priority === 'urgent').length;
  const shown = expanded ? items : items.slice(0, maxItems);

  return (
    <section className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-blue-50/80 via-white to-teal-50/60 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/60">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#2186F5]/10 text-[#2186F5] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {panelTitle}
          </h3>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
            {items.length}
          </span>
          {urgentCount > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
              {urgentCount} urgent
            </span>
          )}
        </div>
        {items.length > maxItems && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] font-semibold text-[#2186F5] hover:underline whitespace-nowrap"
          >
            {expanded ? 'Show less' : `View all (${items.length})`}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 p-3">
        {shown.map((item) => {
          const meta = getKindMeta(item.kind);
          const Icon = meta.icon;
          const borderClass =
            item.priority === 'urgent'
              ? 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20'
              : item.priority === 'important'
              ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/30 dark:bg-amber-950/15'
              : `${meta.border} bg-slate-50/50 dark:bg-slate-800/40`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => item.onSelect?.()}
              className={`group text-left rounded-xl border p-3 transition-all hover:shadow-sm flex items-start gap-2.5 ${borderClass} ${
                item.onSelect ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.bg}`}>
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-start justify-between gap-1.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {item.title}
                  </p>
                  {item.onSelect && (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#2186F5] shrink-0 mt-0.5 transition-colors" />
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                  {item.message}
                </p>
                <div className="flex items-center gap-2 pt-0.5 text-[10px] text-slate-400">
                  {item.tag && <span className="font-semibold">{item.tag}</span>}
                  {item.date && <span className="font-mono">{formatReadableDate(item.date)}</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
