/** Geometri için CPU tarafı gürültü ve tekrarlanabilir rastgelelik. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h = (x: number, y: number, z: number): number => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967295;
};
const s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const l = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 value noise */
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = s(x - i), v = s(y - j), w = s(z - k);
  return l(
    l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v),
    l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}
export function fbm3(x: number, y: number, z: number, o = 4): number {
  let a = 0.5, r = 0, n = 0;
  for (let i = 0; i < o; i++) { r += a * noise3(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 11.7; y = y * 2.03 + 3.1; z = z * 2.03 + 7.9; }
  return r / n;
}
export function ridge3(x: number, y: number, z: number, o = 4): number {
  let a = 0.5, r = 0, n = 0;
  for (let i = 0; i < o; i++) { const q = 1 - Math.abs(noise3(x, y, z) * 2 - 1); r += a * q * q; n += a; a *= 0.5; x = x * 2.1 + 5.2; y = y * 2.1 + 1.3; z = z * 2.1 + 9.4; }
  return r / n;
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = l;
export const damp = (a: number, b: number, k: number, dt: number) => l(a, b, 1 - Math.exp(-k * dt));
