/** 1. Tek prompt'luk asma köprü. Geçtiğin tahta arkandan gider. */
import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { World, LiveTube, type EnvDef, type Shot } from './world';
import { birds, box, cliff, cliffTop, cyl, dreamGate, FONT, forest, forSale, grass, instanced, merge, mesh, motes, textTexture, tube, type CliffOpts } from '../engine/build';
import { surface, swaying, wood } from '../engine/materials';
import { clamp, rng } from '../engine/rand';
import type { Game } from '../engine/game';

const L = 62, PITCH = 0.46, N = Math.floor(L / PITCH);
const FLAGS: [string, string, string][] = [
  ['hatasız olsun', 'no bugs pls', '#c8352b'], ['GTA gibi ama iyi', 'GTA but better', '#e8b021'], ['para kazandırsın', 'make it earn', '#2d7a4f'], ['tek seferde yap', 'one shot it', '#2b62a8'],
  ['multiplayer ekle', 'add multiplayer', '#d9692a'], ['daha modern yap', 'make it pop', '#efe6d2'], ['olmadı, düzelt', 'broken, fix it', '#8a2f5c'], ['bir daha dene', 'try again', '#2a8f94'],
];

export class PromptBridge extends World {
  length = L;
  override stepSound = 'wood' as const;
  env: EnvDef = {
    sun: [-74, 24], sunColor: '#ffd9ab', sunPower: 6.6, glow: '#ffa35c', glowPower: 0.75,
    zenith: '#2a6bb8', horizon: '#f3cfae', haze: '#d8b6a6', skyPower: 1.15, fall: 6.5, stars: 0, cirrus: 0.85,
    ibl: 0.62, veil: '#f6dcc2', wind: [2.2, 0.8],
    clouds: { base: -62, top: -9, cover: 0.92, density: 0.085, lit: 0.62, shade: '#8c93bd', clear: 60 },
    fog: { density: 0.00085, falloff: 0.010, ref: 0 },
    grade: { exposure: 0.92, bloom: 0.1, rays: 0.42, sat: 1.22, tint: '#fff6ee', lift: '#0a0a14' },
  };
  shot: Shot = { target: [1.5, 0.2, -18], az: -34, el: 9, dist: 41, fov: 43, mDist: 1.95 };
  override introShot: Shot = { target: [0, 2.5, -30], az: -12, el: 5, dist: 50, fov: 46, mDist: 1.3 };

  private state = new Float32Array(N); // 0 sağlam, >0 düşüyor, -1 hiç yok
  private wait = new Float32Array(N);
  private planks!: InstancedMesh;
  private hang!: InstancedMesh;
  private ropes: { t: LiveTube; x: number; hand: boolean }[] = [];
  private gs = -99;
  private o = new Object3D();
  private jit = Array.from({ length: N }, ((r) => () => [r() - 0.5, r() - 0.5, r() - 0.5, r()] as const)(rng(8)));

  private deck(s: number, t: number, p: Vector3): number {
    const u = clamp(s / L), e = Math.sin(u * Math.PI);
    const dip = Math.exp(-((s - this.gs) ** 2) / 16) * 0.32 * Math.min(1, e * 3);
    p.set(Math.sin(t * 0.8 + u * 4) * 0.17 * e, -11.5 * u * (1 - u) * 0.9 + Math.sin(t * 1.3 + u * 9) * 0.07 * e - dip, -s);
    return Math.sin(t * 0.8 + u * 4 + 0.6) * 0.045 * e;
  }

  build(): void {
    const rock = surface({
      color: '#c98f63', dark: '#5b3526', roughness: 0.95, scale: 0.11, bump: 0.5, mix: [0.6, 0.5, 0.06], variance: 0.95,
      strata: { color: '#e9c39a', freq: 1.0, amount: 0.65 }, cover: { color: '#5e6b2c', color2: '#a08a3f', min: 0.62, max: 0.86, rough: 0.95 }, fadeY: [-10, -110],
    });
    const A: CliffOpts = { rx: 17, rz: 15, h: 120, seed: 4.2, rough: 0.28, flare: 0.25, corridor: 2.2, topAmp: 1.5, ledge: 1.4, ledgeH: 8 };
    const B: CliffOpts = { ...A, rx: 21, rz: 18, seed: 9.7 };
    const a = this.edgeCliff(A, rock, 1, 0.4), b = this.edgeCliff(B, rock, -1, -L - 0.4);
    const far = [1, 2, 3].map((i) => cliff({ rx: 13, rz: 11, h: 130, seed: i * 7.3, seg: 110, rows: 80, rough: 0.35, flare: 0.05, flute: 3.4, ledge: 1.8, topAmp: 2.4 }));
    const r = rng(21), list = [];
    const spots = [[-38, -48, 7, 0.8], [36, -78, 15, 1.1], [-62, -105, 24, 1.5], [70, -130, 6, 1.4], [-30, -150, 2, 1.0], [42, -205, 32, 2.1], [-105, -190, 40, 2.4], [112, -60, 20, 1.7], [-85, -20, -4, 1.3], [0, -290, 26, 2.2], [150, -240, 52, 3], [-190, -320, 60, 3.4], [90, -390, 48, 3.2], [-60, -420, 66, 3.6], [240, -400, 70, 4], [-300, -160, 55, 3.4]] as const;
    for (const [x, z, y, s] of spots) list.push({ x, y, z, s: s * (0.9 + r() * 0.2), sy: Math.max(1, s * 0.9) });
    this.pillars(far, rock, list);

    const onA = (r2: () => number, keep: number): [number, number, number] | null => {
      const x = (r2() - 0.5) * 34, z = (r2() - 0.5) * 30;
      if ((x / 15) ** 2 + (z / 13) ** 2 > 0.82 || Math.abs(x) < keep) return null;
      return [x, cliffTop(A, x, z) + a.position.y, z + a.position.z];
    };
    const onB = (r2: () => number, keep: number): [number, number, number] | null => {
      const x = (r2() - 0.5) * 42, z = (r2() - 0.5) * 36;
      if ((x / 18) ** 2 + (z / 15) ** 2 > 0.85 || Math.abs(x) < keep) return null;
      return [x, cliffTop(B, x, z), z + b.position.z];
    };
    const gc = ['#b59a4a', '#8d8f3d', '#c9ad62', '#6f7d34'];
    this.group.add(grass({ n: 5200, seed: 1, h: 0.5, colors: gc, at: (q) => onA(q, 0.9 + q() * 0.8) }), grass({ n: 3600, seed: 2, h: 0.55, colors: gc, at: (q) => onB(q, 1.1 + q() * 0.8) }));
    this.group.add(forest(16, 5, '#5f7a35', (q) => { const p = onA(q, 6); return p && p[2] > a.position.z - 2 && p[0] > 0 ? p : null; }, 0.5), forest(26, 6, '#5f7a35', (q) => onB(q, 5.5), 0.85));
    this.group.add(instanced(cliff({ rx: 0.5, rz: 0.42, h: 0.5, seed: 3, seg: 26, rows: 10, rough: 0.4, flute: 0.02, ledge: 0.02, topAmp: 0.1 }), rock, 34, (o) => {
      const p = onA(r, 2.4) ?? [0, -5, 9]; o.position.set(p[0], p[1] + 0.12, p[2]); o.rotation.y = r() * 6; o.scale.setScalar(0.4 + r() * 1.5);
    }));

    // köprü
    const timber = wood('#a9794c', '#3b2415'), post = wood('#7b5434', '#2a1a10', 'y');
    const hemp = surface({ color: '#c9a56b', dark: '#6b4d2a', roughness: 0.95, scale: 3, bump: 0.006, variance: 0.8 });
    this.planks = instanced(box(1.75, 0.065, 0.36), timber, N, () => undefined);
    this.planks.frustumCulled = false;
    this.hang = instanced(cyl(0.012, 0.012, 1, 0, 0.5, 0, 5), hemp, 92, () => undefined);
    this.hang.frustumCulled = false;
    for (const x of [-0.78, 0.78]) {
      this.ropes.push({ t: new LiveTube(90, 7, 0.036, hemp), x, hand: false }, { t: new LiveTube(90, 7, 0.03, hemp), x: x * 1.18, hand: true });
    }
    this.group.add(this.planks, this.hang, ...this.ropes.map((q) => q.t.mesh));
    const posts = [];
    for (const z of [0.5, -L - 0.5]) for (const x of [-1.05, 1.05]) posts.push(cyl(0.13, 0.17, 5.6, x, 1.9, z, 12), cyl(0.09, 0.09, 0.5, x * 0.99, 3.9, z, 10, Math.PI / 2));
    for (const z of [0.5, -L - 0.5]) posts.push(cyl(0.1, 0.1, 3, 0, 4.25, z, 10, 0, Math.PI / 2));
    this.group.add(mesh(merge(posts), post));
    const plat = [];
    for (let i = 0; i < 12; i++) for (const [z0, d] of [[0.2, 1], [-L - 0.2, -1]] as const) plat.push(box(2.2 + (i % 3) * 0.12, 0.09, 0.4, 0, -0.045, z0 + d * i * 0.43));
    this.group.add(mesh(merge(plat), timber));

    // istek bayrakları
    const atlas = textTexture(2048, 1024, (c, w, h, l) => FLAGS.forEach(([tr, en, col], i) => {
      const cw = w / 4, ch = h / 2, x = (i % 4) * cw, y = Math.floor(i / 4) * ch;
      c.fillStyle = col; c.fillRect(x, y, cw, ch);
      c.fillStyle = 'rgba(255,255,255,.1)'; for (let k = 0; k < 40; k++) c.fillRect(x, y + k * 13, cw, 3);
      c.fillStyle = i === 5 ? '#3a2b20' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const words = (l === 'tr' ? tr : en).split(' '), lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : words;
      c.font = `900 ${lines.length > 2 ? 90 : 96}px ${FONT}`;
      const mw = Math.max(...lines.map((q) => c.measureText(q).width));
      const fs = Math.min(110, (96 * cw * 0.84) / mw);
      c.font = `900 ${fs}px ${FONT}`;
      lines.forEach((q, k) => c.fillText(q, x + cw / 2, y + ch / 2 + (k - (lines.length - 1) / 2) * fs * 1.05 + 8));
    }));
    const fm = swaying({ map: atlas, roughness: 0.85, side: DoubleSide }, `
      float fp=float(gl_InstanceID)*1.7;float fd=(.5-uv.y)+.5;
      transformed.z+=(sin(uTime*2.6+fp+position.x*4.)*.09+sin(uTime*4.7+fp*2.)*.04+.1)*fd;
      transformed.y+=fd*fd*.07*sin(uTime*2.+fp);`, 'flag');
    const base = fm.onBeforeCompile;
    fm.onBeforeCompile = (s, rr) => {
      base(s, rr);
      s.vertexShader = s.vertexShader.replace('uniform float uTime;', 'uniform float uTime;attribute float aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv=(uv+vec2(mod(aCell,4.),1.-floor(aCell/4.)))*vec2(.25,.5);');
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec2 fu=vMapUv;if(!gl_FrontFacing)fu.x=(2.*floor(fu.x*4.)+1.)*.25-fu.x;
        diffuseColor*=texture2D(map,fu);`);
    };
    const fg = new PlaneGeometry(0.86, 0.62, 10, 8);
    fg.translate(0, -0.31, 0);
    const line = (u: number, x: number) => new Vector3(x * (1.0 + Math.sin(u * Math.PI) * 0.9), 4.35 - 12.4 * u * (1 - u), -0.5 - u * (L - 0.2) + 0.9);
    const n = 44, cells = new Float32Array(n);
    const flags = instanced(fg, fm, n, (o, i) => {
      const side = i % 2 ? 1 : -1, u = (Math.floor(i / 2) + 0.8) / (n / 2 + 0.6), p = line(u, side), q = line(u + 0.01, side);
      cells[i] = (i * 5 + (i >> 3)) % 8;
      o.position.copy(p); o.rotation.y = Math.PI / 2 + Math.atan2(q.x - p.x, q.z - p.z) + (side > 0 ? Math.PI : 0); o.rotation.z = 0;
    });
    fg.setAttribute('aCell', new InstancedBufferAttribute(cells, 1));
    this.group.add(flags);
    for (const x of [-1, 1]) this.group.add(mesh(tube(Array.from({ length: 30 }, (_, i) => line(i / 29, x)), 0.016, 90, 5), hemp));

    const g = dreamGate(); g.position.set(0, -0.1, -L - 8.5);
    const s = forSale({ tr: 'Manzaralı, acil', en: 'Great view, urgent' }); s.position.set(-3.3, 0.1, 2.9); s.rotation.y = 0.32;
    this.group.add(g, s, birds(11, [6, 10, -95], 34), motes(420, [46, 26, 46], '#ffd9a0', 34, 0.12, 0.8, 1.6));
    this.reset();
  }

  override reset(): void { this.state.fill(0); this.wait.fill(0); this.gs = -99; for (const u of [0.2, 0.37, 0.5, 0.66, 0.82]) for (let k = 0; k < 4; k++) this.state[Math.round(u * N) + k] = -1; }
  override place(s: number, p: Vector3, d: Vector3): void { if (s < 0 || s > L) { p.set(0, 0, -s); } else this.deck(s, this.time, p); d.set(0, 0, -1); }
  private time = 0;
  override solid(s: number): boolean { if (s < 0 || s > L - 0.3) return true; const i = clamp(Math.floor(s / PITCH), 0, N - 1); return this.state[i] === 0; }
  override tick(g: Game, dt: number): void {
    super.tick(g, dt, { forward: false, jump: false, lean: 0 });
    this.gs = g.grounded ? g.s : this.gs;
    if (g.s < 0) return;
    const i = Math.floor(g.s / PITCH);
    for (let k = 0; k <= Math.min(i, N - 1); k++) {
      if (this.state[k] !== 0) continue;
      this.wait[k]! += dt * (k < i - 1 ? 2.6 : g.grounded ? 0.75 : 0);
      if (this.wait[k]! > 1) { this.state[k] = 0.001; if (k % 3 === 0) g.sfx.crack(); if (k > i - 2) g.shake = 0.3; }
    }
  }
  override animate(t: number, dt: number): void {
    this.time = t;
    const o = this.o, p = o.position, q = new Quaternion();
    for (let i = 0; i < N; i++) {
      const s = (i + 0.5) * PITCH, j = this.jit[i]!, roll = this.deck(s, t, p), st = this.state[i]!;
      if (st > 0) this.state[i] = st + dt;
      const u = s / L;
      o.scale.set(0.94 + j[3] * 0.1, 1, 0.9 + j[3] * 0.16);
      o.rotation.set(-Math.atan(11.5 * 0.9 * (1 - 2 * u) / L) + j[0] * 0.05, j[1] * 0.07, roll + j[2] * 0.05);
      p.x += j[0] * 0.05;
      if (st < 0) { // tek halattan sarkan kırık tahta
        if (i % 4 === 1) { o.rotation.z = 1.35 + Math.sin(t * 1.4 + i) * 0.1; p.x -= 0.72; p.y -= 0.72; o.scale.x *= 0.8; } else o.scale.setScalar(0.0001);
      } else if (st > 0) {
        p.y -= 5 * st * st; p.x += j[0] * st * 1.4; o.rotation.x += j[1] * st * 9; o.rotation.z += j[0] * st * 8;
        if (st > 5) o.scale.setScalar(0.0001);
      }
      o.updateMatrix(); this.planks.setMatrixAt(i, o.matrix);
    }
    this.planks.instanceMatrix.needsUpdate = true;
    const hand = (u: number, x: number, v: Vector3) => { const s = u * L, roll = this.deck(s, t, v); v.y += 1.02 - 0.12 * Math.sin(u * Math.PI) + x * roll + 0.55 * Math.pow(Math.abs(u * 2 - 1), 6); v.x += x; v.z += u < 0.01 ? 0.5 : u > 0.99 ? -0.5 : 0; };
    const foot = (u: number, x: number, v: Vector3) => { const roll = this.deck(u * L, t, v); v.y += x * roll - 0.06; v.x += x; v.z += u < 0.01 ? 0.5 : u > 0.99 ? -0.5 : 0; };
    for (const r of this.ropes) r.t.update((u, v) => (r.hand ? hand : foot)(u, r.x, v));
    const a = new Vector3(), b = new Vector3(), up = new Vector3(0, 1, 0), h = this.hang.count;
    for (let i = 0; i < h; i++) {
      const x = i % 2 ? 0.78 : -0.78, u = (Math.floor(i / 2) + 0.7) / (h / 2 + 0.4);
      foot(u, x, a); hand(u, x * 1.18, b); b.sub(a);
      const len = b.length(); q.setFromUnitVectors(up, b.normalize());
      o.position.copy(a); o.quaternion.copy(q); o.scale.set(1, len, 1); o.updateMatrix(); this.hang.setMatrixAt(i, o.matrix);
    }
    this.hang.instanceMatrix.needsUpdate = true;
  }
}
