// Dice notation for the table tools: 2d6+3, d20, 4d6kh3, 2d20kl1, d%.
export interface Roll {
  expr: string;
  total: number;
  /** Each die group: what was rolled and which dice counted. */
  parts: { die: number; rolls: number[]; kept: boolean[] }[];
  mod: number;
}

export const d = (sides: number) => 1 + Math.floor(Math.random() * sides);

export function roll(expr: string): Roll | null {
  const clean = expr.replace(/\s+/g, '').toLowerCase();
  if (!clean || !/^[+-]?(\d*d(\d+|%)(k[hl]?\d+)?|\d+)([+-](\d*d(\d+|%)(k[hl]?\d+)?|\d+))*$/.test(clean)) return null;
  const out: Roll = { expr, total: 0, parts: [], mod: 0 };
  for (const m of clean.matchAll(/([+-]?)(?:(\d*)d(\d+|%)(?:k([hl]?)(\d+))?|(\d+))/g)) {
    const sign = m[1] === '-' ? -1 : 1;
    if (m[6]) {
      out.mod += sign * Number(m[6]);
      continue;
    }
    const n = Math.min(100, Number(m[2] || 1));
    const sides = m[3] === '%' ? 100 : Number(m[3]);
    if (!sides) return null;
    const rolls = Array.from({ length: n }, () => d(sides));
    let kept = rolls.map(() => true);
    if (m[5]) {
      const k = Number(m[5]);
      const order = rolls.map((r, i) => [r, i]).sort((a, b) => (m[4] === 'l' ? a[0] - b[0] : b[0] - a[0]));
      const keep = new Set(order.slice(0, k).map((x) => x[1]));
      kept = rolls.map((_, i) => keep.has(i));
    }
    out.total += sign * rolls.reduce((s, r, i) => s + (kept[i] ? r : 0), 0);
    out.parts.push({ die: sides, rolls, kept });
  }
  out.total += out.mod;
  return out;
}

export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const mod = (score: number) => Math.floor((score - 10) / 2);
