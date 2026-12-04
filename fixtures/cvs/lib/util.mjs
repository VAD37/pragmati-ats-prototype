import { createHash } from 'node:crypto';

export const SEED = 20261204;

export function hash32(s) {
  const h = createHash('sha256').update(String(s)).digest();
  return h.readUInt32LE(0);
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class Rng {
  constructor(key) { this.r = mulberry32(hash32(key) ^ SEED); }
  next() { return this.r(); }
  int(a, b) { return a + Math.floor(this.r() * (b - a + 1)); }
  chance(p) { return this.r() < p; }
  pick(arr) { return arr[Math.floor(this.r() * arr.length)]; }
  weighted(pairs) { let t = pairs.reduce((s, p) => s + p[1], 0), x = this.r() * t; for (const [v, w] of pairs) { if ((x -= w) <= 0) return v; } return pairs[pairs.length - 1][0]; }
  shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  hex(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(this.r() * 16).toString(16); return s; }
  digits(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(this.r() * 10); return s; }
}

export function stripDia(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}
export function slug(s) { return stripDia(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
export function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const norm = (s) => s.replace(/\s+/g, ' ').trim();
