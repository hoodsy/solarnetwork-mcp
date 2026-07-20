/** Date-string helpers. Tool dates are "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm". */

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

// date-only strings parse as UTC but date-time as local; normalize to one form
function toMillis(date: string): number {
  return Date.parse(date.includes("T") ? date : `${date}T00:00`);
}

/** Days spanned by [start, end); NaN if either side is unparseable. */
export function rangeDays(start: string, end: string): number {
  return (toMillis(end) - toMillis(start)) / 86_400_000;
}

export interface MonthWindow {
  start: string;
  end: string;
}

/** Last full calendar month before `localEndDate`'s month, as [start, end) date strings. */
export function lastFullMonthWindow(localEndDate: string): MonthWindow | undefined {
  const match = /^(\d{4})-(\d{2})/.exec(localEndDate);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    start: `${prevYear}-${pad(prevMonth)}-01`,
    end: `${year}-${pad(month)}-01`,
  };
}
