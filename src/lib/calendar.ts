// Custom in-world calendars (months, weekdays, moons, eras), compatible with
// Calendarium's settings. Dates are stored as "YYYY-MM-DD" with 1-based months,
// the same as Calendarium's fc-date.

export interface Calendar {
  harptos?: boolean;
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

export const STANDARD_CALENDAR: Calendar = {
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

export const DEFAULT_CALENDAR:Calendar={
  name:'Calendar of Harptos', harptos:true,
  weekdays:Array.from({length:10},(_,i)=>String(i+1)),
  months:'Hammer Alturiak Ches Tarsakh Mirtul Kythorn Flamerule Eleasis Eleint Marpenoth Uktar Nightal'.split(' ').map(name=>({name,length:30})),
  moons:[],eras:[{name:'Dale Reckoning',start:1,format:'{{year}} DR'}],firstWeekDay:0,overflow:false,
};

// Keep numbered months stable in existing date fields. Festivals occupy the
// slots after day 30, outside the three tendays of their preceding month.
const festivals:Record<number,string>={0:'Midwinter',3:'Greengrass',6:'Midsummer',8:'Highharvestide',10:'Feast of the Moon'};
export function festival(c:Calendar,d:GDate){
  if(!c.harptos)return;
  if(d.day===31)return festivals[d.month];
  if(d.day===32&&d.month===6&&d.year%4===0)return 'Shieldmeet';
}
export function monthDays(c:Calendar,year:number,month:number){
  const base=c.months[month]?.length??30;
  return base+(c.harptos&&festivals[month]?1+Number(month===6&&year%4===0):0);
}
export function validDate(c:Calendar,d:GDate|null):d is GDate{
  return !!d&&d.month>=0&&d.month<c.months.length&&d.day>0&&d.day<=monthDays(c,d.year,d.month);
}
export function resolveCalendar(saved?:Partial<Calendar>):Calendar{
  return saved?{...STANDARD_CALENDAR,...saved}:DEFAULT_CALENDAR;
}
const mod = (a: number, n: number) => ((a % n) + n) % n;

export const daysPerYear = (c: Calendar) => c.months.reduce((s, m) => s + m.length, 0)+(c.harptos?5:0);

export function parseDate(s: unknown): GDate | null {
  if (typeof s !== 'string') return null;
  const m = /^\s*(-?\d{1,6})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (!m) return null;
  return { year: +m[1], month: +m[2] - 1, day: +m[3] };
}

/** A date that comes round every year, written as Calendarium does: *-10-16, *-03-[21-23], or [1990-*]-10-08 from a set year. */
export interface Yearly { from: number | null; to: number | null; month: number; day: number; last: number }
export function parseYearly(s: unknown): Yearly | null {
  if (typeof s !== 'string') return null;
  const m = /^\s*(?:\*|\[(-?\d{1,6})-(\*|-?\d{1,6})\])-(\d{1,2})-(?:(\d{1,2})|\[(\d{1,2})-(\d{1,2})\])\s*$/.exec(s);
  if (!m) return null;
  const day = +(m[4] ?? m[5]);
  return { from: m[1] ? +m[1] : null, to: m[2] && m[2] !== '*' ? +m[2] : null, month: +m[3] - 1, day, last: Math.max(day, +(m[6] ?? day)) };
}
/** When a yearly date falls in one year, or null when it doesn't. */
export function yearlyIn(c: Calendar, y: Yearly, year: number): { start: GDate; end: GDate | null } | null {
  if (y.from !== null && year < y.from || y.to !== null && year > y.to) return null;
  const start = { year, month: y.month, day: y.day };
  if (!validDate(c, start)) return null;
  const last = Math.min(y.last, monthDays(c, year, y.month));
  return { start, end: last > y.day ? { ...start, day: last } : null };
}
export function fmtYearly(c: Calendar, y: Yearly) {
  const days = y.last > y.day ? `${y.day} to ${y.last}` : String(y.day);
  const range = y.from === null ? '' : y.to === null ? `, from ${yearLabel(c, y.from)}` : `, ${yearLabel(c, y.from)} to ${yearLabel(c, y.to)}`;
  return `${days} ${c.months[y.month]?.name ?? `Month ${y.month + 1}`}, every year${range}`;
}
/** A stored date as people read it, or '' when it isn't one. */
export function fmtStored(c: Calendar, value: unknown) {
  const d = parseDate(value), y = parseYearly(value);
  return validDate(c, d) ? fmtLong(c, d) : y && c.months[y.month] ? fmtYearly(c, y) : '';
}
/** How long two dates cover, both days included, in the largest unit that reads well. */
export function fmtSpan(c: Calendar, start: GDate, end: GDate) {
  const some = (n: number, unit: string) => `${n.toLocaleString('en')} ${unit}${n === 1 ? '' : 's'}`;
  const after = addDays(c, end, 1), months = (after.year - start.year) * c.months.length + after.month - start.month - Number(after.day < start.day);
  const years = Math.floor(months / Math.max(1, c.months.length));
  return years >= 2 ? some(years, 'year') : months >= 2 ? some(months, 'month') : some(absDay(c, after) - absDay(c, start), 'day');
}

export const fmtIso = (d: GDate) => `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;

/** Days since the start of year 1 (negative before it). */
export function absDay(c: Calendar, d: GDate): number {
  let before = 0;
  for (let i = 0; i < d.month && i < c.months.length; i++) before += monthDays(c,d.year,i);
  return (d.year - 1) * daysPerYear(c) + (c.harptos?Math.floor((d.year-1)/4):0) + before + d.day - 1;
}

export function fromAbs(c: Calendar, n: number): GDate {
  const dpy = daysPerYear(c);
  const cycle = c.harptos?4*dpy+1:dpy;
  const offset=mod(n,cycle);
  const index=c.harptos?Math.min(3,Math.floor(offset/dpy)):0;
  const year=Math.floor(n/cycle)*(c.harptos?4:1)+index+1;
  let rest=offset-index*dpy;
  let month = 0;
  while (month < c.months.length - 1 && rest >= monthDays(c,year,month)) rest -= monthDays(c,year,month++);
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
  festival(c,d)?festival(c,d)+' '+yearLabel(c,d.year):
  `${d.day} ${c.months[d.month]?.name ?? `Month ${d.month + 1}`} ${yearLabel(c, d.year)}`;

export function fmtDay(c:Calendar,d:GDate){
  const label=c.harptos?(festival(c,d)?'':'Tenday '+Math.ceil(d.day/10)):c.weekdays[weekday(c,d)];
  return (label?label+', ':'')+fmtLong(c,d);
}

export interface Week { n: number; feast?: boolean; days: (GDate | null)[] }
/** A month as rows of days. When weeks run on, neighbouring months fill the ends; otherwise those places are null. Festivals between weeks get a row of their own. */
export function monthWeeks(c: Calendar, year: number, month: number): Week[] {
  const w = c.weekdays.length || 7, rows: Week[] = [], len = monthDays(c, year, month);
  const lead = weekday(c, { year, month, day: 1 });
  const newYear = weekday(c, { year, month: 0, day: 1 });
  const start = absDay(c, { year, month: 0, day: 1 }), first = absDay(c, { year, month, day: 1 });
  let before = 0;
  if (!c.overflow) for (let m = 0; m < month; m++) before += Math.ceil((lead + c.months[m].length) / w);
  let row: Week | null = null;
  for (let day = 1; day <= len; day++) {
    const d = { year, month, day };
    if (festival(c, d)) {
      rows.push({ n: 0, feast: true, days: [d] });
      row = null;
      continue;
    }
    const at = weekday(c, d);
    if (!row || at === 0) {
      row = { n: c.overflow ? Math.floor((first + day - 1 - start + newYear) / w) + 1 : before + rows.length + 1, days: Array(w).fill(null) };
      rows.push(row);
    }
    row.days[at] = d;
  }
  if (c.overflow) {
    for (let i = 0; i < lead; i++) rows[0].days[i] = fromAbs(c, first - lead + i);
    const end = rows[rows.length - 1].days;
    for (let i = end.lastIndexOf(null), n = first + len + (i - end.indexOf(null)); i >= 0 && !end[i]; i--, n--) end[i] = fromAbs(c, n);
  }
  return rows;
}
/** The row of the calendar one day is in. */
export const weekOf = (c: Calendar, d: GDate) => monthWeeks(c, d.year, d.month).find((r) => r.days.some((x) => sameDay(x, d)))!;

const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
const PHASE_ICONS = ['●', '◔', '◑', '◕', '○', '◕', '◐', '◔'];

export function moonPhase(c: Calendar, d: GDate, moon = c.moons[0]) {
  if (!moon) return null;
  const f = mod(absDay(c, d) + moon.offset, moon.cycle) / moon.cycle;
  const i = Math.round(f * 8) % 8;
  return { name: moon.name, phase: PHASES[i], icon: PHASE_ICONS[i], index: i, at: f };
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
