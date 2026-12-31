/** Mock dates are relative to today, so the demo never looks out of date. */
const DAY = 86_400_000;

export function daysAgo(days: number, hour = 10, minute = 0): string {
  const date = new Date(Date.now() - days * DAY);
  date.setHours(hour, minute, 0, 0);
  // Never in the future: "today at 16:00" seen at 09:00 becomes a few minutes ago.
  return new Date(Math.min(date.getTime(), Date.now() - 5 * 60_000)).toISOString();
}

export function daysAhead(days: number): string {
  const date = new Date(Date.now() + days * DAY);
  date.setHours(9, 0, 0, 0);
  return date.toISOString();
}

export function daysSince(iso: string): number {
  const start = new Date(iso);
  const now = new Date();
  start.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((now.getTime() - start.getTime()) / DAY));
}

export function daysUntil(iso: string): number {
  const end = new Date(iso);
  const now = new Date();
  end.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - now.getTime()) / DAY);
}

export function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * DAY).toISOString();
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ago(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const days = daysSince(iso);
  if (days === 0) return `${Math.round(minutes / 60)} h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return shortDate(iso);
}

/** "2027-01-14", for date inputs. */
export function inputDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
