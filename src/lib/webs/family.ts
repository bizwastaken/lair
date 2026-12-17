// Family trees from relationships. A relationship on page A to page B with a
// label like "mother" means B is A's mother (the label describes B).

import type { Relation } from '../types';

export type Kin = 'parent' | 'child' | 'spouse' | 'sibling' | 'kin';

export function kinOf(label: string): Kin {
  const l = label.toLowerCase();
  if (/\b(mother|father|mum|mom|dad|parent|step-?(mother|father))\b/.test(l)) return 'parent';
  if (/\b(son|daughter|child|kid|heir)\b/.test(l)) return 'child';
  if (/\b(wife|husband|spouse|partner|married|betrothed|fianc)/.test(l)) return 'spouse';
  if (/\b(sister|brother|sibling|twin)\b/.test(l)) return 'sibling';
  if (/\b(grandmother|grandfather|grandparent|aunt|uncle|cousin|niece|nephew|grandson|granddaughter)\b/.test(l)) return 'kin';
  return 'kin';
}

export const isFamily = (r: Relation) =>
  r.attitude === 'family' || /\b(mother|father|mum|mom|dad|parent|son|daughter|child|wife|husband|spouse|sister|brother|sibling|twin|married|cousin|aunt|uncle)\b/i.test(r.label);

/** Edge from `x` to `y` in kin terms: y is x's <kin>. */
export interface KinEdge {
  a: string;
  b: string;
  kin: Kin; // b relative to a
  label: string;
}

export function kinEdges(rels: Relation[]): KinEdge[] {
  return rels.filter(isFamily).map((r) => ({ a: r.a, b: r.b, kin: kinOf(r.label), label: r.label }));
}

const flip: Record<Kin, Kin> = { parent: 'child', child: 'parent', spouse: 'spouse', sibling: 'sibling', kin: 'kin' };

export interface TreeLayout {
  nodes: { id: string; x: number; y: number; gen: number }[];
  links: { from: string; to: string; kind: 'parent' | 'spouse' | 'sibling' | 'kin'; label: string }[];
  width: number;
  height: number;
}

export const CARD_W = 190;
export const CARD_H = 56;
const GAP_X = 40;
const GAP_Y = 110;

/** Lay out the family connected to `focus` by generation (parents above, children below). */
export function layoutFamily(focus: string, edges: KinEdge[]): TreeLayout {
  const adj = new Map<string, { to: string; kin: Kin; label: string }[]>();
  const push = (x: string, to: string, kin: Kin, label: string) => adj.set(x, [...(adj.get(x) ?? []), { to, kin, label }]);
  for (const e of edges) {
    push(e.a, e.b, e.kin, e.label);
    push(e.b, e.a, flip[e.kin], e.label);
  }
  const gen = new Map<string, number>([[focus, 0]]);
  const order: string[] = [focus];
  const queue = [focus];
  while (queue.length) {
    const x = queue.shift()!;
    for (const { to, kin } of adj.get(x) ?? []) {
      if (gen.has(to)) continue;
      const g = gen.get(x)! + (kin === 'parent' ? -1 : kin === 'child' ? 1 : 0);
      gen.set(to, g);
      order.push(to);
      queue.push(to);
    }
  }
  // Rows by generation; keep spouses next to each other.
  const rows = new Map<number, string[]>();
  for (const id of order) {
    const g = gen.get(id)!;
    const row = rows.get(g) ?? [];
    const spouse = (adj.get(id) ?? []).find((n) => n.kin === 'spouse' && row.includes(n.to));
    if (spouse) row.splice(row.indexOf(spouse.to) + 1, 0, id);
    else row.push(id);
    rows.set(g, row);
  }
  const gens = [...rows.keys()].sort((a, b) => a - b);
  const widest = Math.max(...[...rows.values()].map((r) => r.length));
  const width = widest * (CARD_W + GAP_X) - GAP_X;
  const nodes: TreeLayout['nodes'] = [];
  gens.forEach((g, gi) => {
    const row = rows.get(g)!;
    const rowW = row.length * (CARD_W + GAP_X) - GAP_X;
    row.forEach((id, i) => nodes.push({ id, gen: g, x: (width - rowW) / 2 + i * (CARD_W + GAP_X), y: gi * (CARD_H + GAP_Y) }));
  });
  const seen = new Set<string>();
  const links: TreeLayout['links'] = [];
  for (const e of edges) {
    if (!gen.has(e.a) || !gen.has(e.b)) continue;
    const key = [e.a, e.b].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    if (e.kin === 'parent') links.push({ from: e.b, to: e.a, kind: 'parent', label: e.label });
    else if (e.kin === 'child') links.push({ from: e.a, to: e.b, kind: 'parent', label: e.label });
    else links.push({ from: e.a, to: e.b, kind: e.kin, label: e.label });
  }
  return { nodes, links, width: Math.max(width, CARD_W), height: gens.length * (CARD_H + GAP_Y) - GAP_Y };
}
