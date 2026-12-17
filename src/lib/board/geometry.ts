// Board geometry: anchors, curved edges, bounds. Coordinates are world units
// (JSON Canvas pixels); the view maps them to the screen with pan and zoom.

import type { CanvasEdge, CanvasNode } from '../types';

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Pt = { x: number; y: number };

/** JSON Canvas preset colours, tuned for a dark board. */
export const PRESETS: Record<string, string> = {
  '1': '#e0685a',
  '2': '#e39a4f',
  '3': '#e0c45a',
  '4': '#7fbf73',
  '5': '#5fb8c4',
  '6': '#a585d6',
};
export const colorOf = (c?: string) => (c ? (PRESETS[c] ?? c) : '');

export function anchor(n: CanvasNode, side: Side): Pt {
  switch (side) {
    case 'top':
      return { x: n.x + n.width / 2, y: n.y };
    case 'bottom':
      return { x: n.x + n.width / 2, y: n.y + n.height };
    case 'left':
      return { x: n.x, y: n.y + n.height / 2 };
    case 'right':
      return { x: n.x + n.width, y: n.y + n.height / 2 };
  }
}

const NORMAL: Record<Side, Pt> = { top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** The side of `n` facing point `p`. */
export function facing(n: CanvasNode, p: Pt): Side {
  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  const dx = (p.x - cx) / Math.max(1, n.width);
  const dy = (p.y - cy) / Math.max(1, n.height);
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'bottom' : 'top';
}

const center = (n: CanvasNode): Pt => ({ x: n.x + n.width / 2, y: n.y + n.height / 2 });

export function curve(a: Pt, sa: Side, b: Pt, sb: Side | null) {
  const d = Math.max(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.35);
  const c1 = { x: a.x + NORMAL[sa].x * d, y: a.y + NORMAL[sa].y * d };
  const c2 = sb ? { x: b.x + NORMAL[sb].x * d, y: b.y + NORMAL[sb].y * d } : b;
  const path = `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
  // Midpoint of the cubic for the label.
  const mid = {
    x: 0.125 * a.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * b.x,
    y: 0.125 * a.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * b.y,
  };
  return { path, mid };
}

export function edgeGeometry(e: CanvasEdge, from: CanvasNode, to: CanvasNode) {
  const sa = (e.fromSide as Side) ?? facing(from, center(to));
  const sb = (e.toSide as Side) ?? facing(to, center(from));
  return curve(anchor(from, sa), sa, anchor(to, sb), sb);
}

export function bounds(nodes: CanvasNode[]) {
  if (!nodes.length) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const n of nodes) {
    x1 = Math.min(x1, n.x);
    y1 = Math.min(y1, n.y);
    x2 = Math.max(x2, n.x + n.width);
    y2 = Math.max(y2, n.y + n.height);
  }
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

export const inside = (n: CanvasNode, g: CanvasNode) =>
  n.id !== g.id && n.x >= g.x && n.y >= g.y && n.x + n.width <= g.x + g.width && n.y + n.height <= g.y + g.height;

export const hit = (n: CanvasNode, p: Pt) => p.x >= n.x && p.y >= n.y && p.x <= n.x + n.width && p.y <= n.y + n.height;

export const isImage = (file = '') => /^data:image\//.test(file) || /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(file);

export const nid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6);
