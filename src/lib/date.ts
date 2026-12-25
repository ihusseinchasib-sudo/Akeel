const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Parses an ISO date string (YYYY-MM-DD) into a local midnight Date instance.
 */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

/**
 * Formats a Date instance into an ISO date string (YYYY-MM-DD) in local time.
 */
export function formatDateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's date as an ISO string (YYYY-MM-DD) in local time.
 */
export function getTodayISO(referenceDate: Date = new Date()): string {
  return formatDateToISO(referenceDate);
}

/**
 * Shifts an ISO date string by a given number of calendar days.
 */
export function addDaysISO(iso: string, deltaDays: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + deltaDays);
  return formatDateToISO(d);
}

/**
 * Returns the day-of-week index (0 = Sunday .. 6 = Saturday) for an ISO date string.
 */
export function getDayOfWeekFromISO(iso: string): number {
  return parseISODate(iso).getDay();
}

/**
 * Returns the number of calendar days between two ISO date strings (absolute difference).
 */
export function daysBetween(a: string, b: string): number {
  const dateA = parseISODate(a);
  const dateB = parseISODate(b);
  const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.abs(Math.round((utcB - utcA) / MS_PER_DAY));
}

/**
 * Computes the 7-day week range (Sunday to Saturday) containing todayISO.
 */
export function getWeekRange(todayISO: string): {
  startDate: string;
  endDate: string;
  dates: string[];
} {
  const current = parseISODate(todayISO);
  const dayOfWeek = current.getDay(); // 0..6 (Sunday..Saturday)
  const startDate = addDaysISO(todayISO, -dayOfWeek);
  const dates: string[] = [];

  for (let i = 0; i < 7; i++) {
    dates.push(addDaysISO(startDate, i));
  }

  return {
    startDate,
    endDate: dates[6],
    dates,
  };
}
