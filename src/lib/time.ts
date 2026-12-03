const MIN = 60_000;
const HOUR = 60 * MIN;

const timeFmt = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
const weekdayFmt = new Intl.DateTimeFormat("zh-CN", { weekday: "short" });
const dateFmt = new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric" });
const dateYearFmt = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

export type DueState = "none" | "overdue" | "soon" | "later";

export function dueState(at: number | null, now: number): DueState {
  if (at == null) return "none";
  if (at < now) return "overdue";
  if (at - now <= HOUR) return "soon";
  return "later";
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function endOfToday(now: number): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** Short relative description of a due time, e.g. "in 25 min", "Tomorrow 9:00 AM". */
export function formatDue(at: number, now: number): string {
  const diff = at - now;
  const abs = Math.abs(diff);
  if (abs < MIN) return "刚刚";
  if (abs < HOUR) {
    const m = Math.round(abs / MIN);
    return diff > 0 ? `${m} 分钟后` : `${m} 分钟前`;
  }
  const days = Math.round((startOfDay(at) - startOfDay(now)) / 86_400_000);
  const time = timeFmt.format(at);
  if (days === 0) {
    if (abs < 6 * HOUR) {
      const h = Math.round(abs / HOUR);
      return diff > 0 ? `${h} 小时后` : `${h} 小时前`;
    }
    return `今天 ${time}`;
  }
  if (days === 1) return `明天 ${time}`;
  if (days === -1) return `昨天 ${time}`;
  if (days > 1 && days < 7) return `${weekdayFmt.format(at)} ${time}`;
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return `${(sameYear ? dateFmt : dateYearFmt).format(at)} ${time}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** ms -> value for <input type="datetime-local"> (local time). */
export function toLocalInput(ms: number | null): string {
  if (ms == null) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value of <input type="datetime-local"> -> ms, or null if empty/invalid. */
export function fromLocalInput(v: string): number | null {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}

export interface SnoozePreset {
  /** Same ids the toast dropdown uses (`snooze.rs`). */
  id: "10m" | "1h" | "evening" | "tomorrow";
  label: string;
  until: number;
}

/** 10 min · 1 hour · This evening (18:00, or tomorrow's once past) · Tomorrow 09:00. */
export function snoozePresets(now: number): SnoozePreset[] {
  const evening = new Date(now);
  evening.setHours(18, 0, 0, 0);
  if (evening.getTime() <= now) evening.setDate(evening.getDate() + 1);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  return [
    { id: "10m", label: "10 分钟", until: now + 10 * MIN },
    { id: "1h", label: "1 小时", until: now + HOUR },
    { id: "evening", label: "今晚", until: evening.getTime() },
    { id: "tomorrow", label: "明天早上", until: tomorrow.getTime() },
  ];
}

/** Clock time of a snooze target, e.g. "18:00" or "明天 09:00". */
export function snoozeHint(until: number, now: number): string {
  const t = timeFmt.format(until);
  const days = Math.round((startOfDay(until) - startOfDay(now)) / 86_400_000);
  return days <= 0 ? t : `明天 ${t}`;
}
