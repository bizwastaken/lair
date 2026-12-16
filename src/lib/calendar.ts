// Custom in-world calendars (months, weekdays, moons, eras), compatible with
// Calendarium's settings. Dates are stored as "YYYY-MM-DD" with 1-based months,
// the same as Calendarium's fc-date.

export interface Calendar {
  name: string;
  weekdays: string[];
  months: { name: string; length: number }[];
  moons: { name: string; cycle: number; offset: number }[];
  /** Era labels: `format` may use {{year}} or {{abs_year}}; `start` is the first year of the era. */
  eras: { name: string; format: string; start: number }[];
  firstWeekDay: number;
  /** Weeks run on across month ends (true) or restart each month (false). */
  overflow: boolean;
}

export interface GDate {
  year: number;
  month: number; // 0-based
  day: number; // 1-based
}

export const DEFAULT_CALENDAR: Calendar = {
  name: 'Standard',
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  months: [
    ['January', 31], ['February', 28], ['March', 31], ['April', 30], ['May', 31], ['June', 30],
    ['July', 31], ['August', 31], ['September', 30], ['October', 31], ['November', 30], ['December', 31],
  ].map(([name, length]) => ({ name: name as string, length: length as number })),
  moons: [],
  eras: [],
  firstWeekDay: 0,
  overflow: true,
};

const mod = (a: number, n: number) => ((a % n) + n) % n;

export const daysPerYear = (c: Calendar) => c.months.reduce((s, m) => s + m.length, 0);

export function parseDate(s: unknown): GDate | null {
  if (typeof s !== 'string') return null;
  const m = /^\s*(-?\d{1,6})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (!m) return null;
  return { year: +m[1], month: +m[2] - 1, day: +m[3] };
}

export const fmtIso = (d: GDate) => `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;

/** Days since the start of year 1 (negative before it). */
export function absDay(c: Calendar, d: GDate): number {
  let before = 0;
  for (let i = 0; i < d.month && i < c.months.length; i++) before += c.months[i].length;
  return (d.year - 1) * daysPerYear(c) + before + d.day - 1;
}

export function fromAbs(c: Calendar, n: number): GDate {
  const dpy = daysPerYear(c);
  const year = Math.floor(n / dpy) + 1;
  let rest = mod(n, dpy);
  let month = 0;
  while (month < c.months.length - 1 && rest >= c.months[month].length) rest -= c.months[month++].length;
  return { year, month, day: rest + 1 };
}

export const addDays = (c: Calendar, d: GDate, n: number) => fromAbs(c, absDay(c, d) + n);

export function weekday(c: Calendar, d: GDate): number {
  const w = c.weekdays.length || 7;
  return c.overflow ? mod(c.firstWeekDay + absDay(c, d), w) : mod(c.firstWeekDay + d.day - 1, w);
}

export function yearLabel(c: Calendar, year: number): string {
  const era = [...c.eras].sort((a, b) => b.start - a.start).find((e) => year >= e.start) ?? c.eras[0];
  if (!era) return String(year);
  // Calendarium counts the years before year 1 down: year 0 is 1 AU, -1 is 2 AU.
  return era.format.replace('{{year}}', String(year)).replace('{{abs_year}}', String(year <= 0 ? 1 - year : year));
}

export const fmtLong = (c: Calendar, d: GDate) =>
  `${d.day} ${c.months[d.month]?.name ?? `Month ${d.month + 1}`} ${yearLabel(c, d.year)}`;

const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
const PHASE_ICONS = ['●', '◔', '◑', '◕', '○', '◕', '◐', '◔'];

export function moonPhase(c: Calendar, d: GDate, moon = c.moons[0]) {
  if (!moon) return null;
  const f = mod(absDay(c, d) + moon.offset, moon.cycle) / moon.cycle;
  const i = Math.round(f * 8) % 8;
  return { name: moon.name, phase: PHASES[i], icon: PHASE_ICONS[i], index: i };
}

export function sameDay(a: GDate | null, b: GDate | null) {
  return !!a && !!b && a.year === b.year && a.month === b.month && a.day === b.day;
}

/** "New" or "Full" when a moon turns on this exact day, for marking calendars. */
export function moonMark(c: Calendar, d: GDate) {
  const n = absDay(c, d);
  for (const m of c.moons) {
    const p = mod(n + m.offset, m.cycle);
    if (p < 1) return { icon: '●', title: `${m.name}: New moon` };
    if (p >= m.cycle / 2 && p < m.cycle / 2 + 1) return { icon: '○', title: `${m.name}: Full moon` };
  }
  return null;
}
