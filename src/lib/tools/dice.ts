// Dice notation for the table tools: 2d6+3, d20, 4d6kh3, 2d20kl1, d%.
export interface Roll {
  expr: string;
  total: number;
  /** Each die group: what was rolled and which dice counted. */
  parts: { die: number; rolls: number[]; kept: boolean[] }[];
  mod: number;
  /** What it was for, such as "Goblin · Scimitar". */
  label?: string;
}

/** The same roll with advantage, disadvantage or a critical hit's extra dice. */
export function variant(expr: string, how: 'advantage' | 'disadvantage' | 'critical') {
  if (how === 'critical') return expr.replace(/(\d*)d(\d+)/gi, (_, n, die) => `${2 * Number(n || 1)}d${die}`);
  return expr.replace(/^\s*1?d20(?!\d)/i, how === 'advantage' ? '2d20kh1' : '2d20kl1');
}

/** 20 or 1 when that is the face a lone d20 landed on. */
export function natural(r: Roll) {
  const kept = r.parts.length === 1 && r.parts[0].die === 20 ? r.parts[0].rolls.filter((_, i) => r.parts[0].kept[i]) : [];
  return kept.length === 1 && (kept[0] === 20 || kept[0] === 1) ? kept[0] : undefined;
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
