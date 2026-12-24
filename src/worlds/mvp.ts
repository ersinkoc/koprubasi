/** 3. MVP. Tek kalas. Kırmızı halısı, kadife ipi, pirinç levhası var; köprüsü yok. */
import { Mesh, MeshPhysicalMaterial, SphereGeometry, Vector3 } from 'three';
import { World, LiveTube, type EnvDef, type Shot } from './world';
import { birds, board, box, cliff, cliffTop, cyl, dreamGate, fitText, forest, forSale, merge, mesh, motes, xf, type CliffOpts } from '../engine/build';
import { metal, surface, wood } from '../engine/materials';
import { clamp, rng } from '../engine/rand';
import type { Game, Input } from '../engine/game';

const L = 15;
export class MvpPlank extends World {
  length = L;
  override speed = 1.75;
  override startS = -4.5;
  override stepSound = 'wood' as const;
  override shadow = 26;
  override follow = { back: 5, up: 2.2, side: 1.0, ahead: 4, look: 0.9 };
  env: EnvDef = {
    sun: [-76, 22], sunColor: '#ffdcc4', sunPower: 6, glow: '#ff9f90', glowPower: 0.6,
    zenith: '#1f5cb0', horizon: '#f2cfcd', haze: '#b9b3d6', skyPower: 1.12, fall: 6, stars: 0.35, cirrus: 0.6,
    ibl: 0.8, veil: '#f3e4ea', wind: [3.4, 1.6],
    clouds: { base: -95, top: -17, cover: 0.95, density: 0.07, lit: 0.62, shade: '#8297cc', clear: 34 },
    fog: { density: 0.0006, falloff: 0.009, ref: 0 },
    grade: { exposure: 0.86, bloom: 0.1, rays: 0.3, sat: 1.25, tint: '#fbf8ff', lift: '#080a16' },
  };
  shot: Shot = { target: [0.6, 0.5, -6.6], az: -44, el: 10, dist: 21, fov: 42, mDist: 1.6 };
  private plank!: Mesh; private rest!: Float32Array; private gs = -9; private side = 0; private dip = 0;
  private wind = 0;

  build(): void {
    const rock = surface({ color: '#77717a', dark: '#2a2730', roughness: 0.9, scale: 0.13, bump: 0.55, mix: [0.55, 0.6, 0.06], variance: 1, cover: { color: '#eef3fb', color2: '#ffffff', min: 0.42, max: 0.62, rough: 0.55 } });
    const A: CliffOpts = { rx: 6.8, rz: 5.6, h: 170, seed: 3.4, seg: 240, rows: 190, rough: 0.22, flare: 3.2, corridor: 1.2, topAmp: 0.7, flute: 2.4, ledge: 1.6, ledgeH: 5 };
    const B: CliffOpts = { ...A, rx: 8.5, rz: 7.5, seed: 8.8 };
    const a = this.edgeCliff(A, rock, 1, 0.5), b = this.edgeCliff(B, rock, -1, -L - 0.5);
    const peaks = [1, 2, 3].map((i) => cliff({ rx: 95, rz: 80, h: 170, seed: i * 5.1, seg: 220, rows: 170, rough: 0.35, spike: 0.985, flute: 7, ledge: 3, ledgeH: 14 }));
    const r = rng(9);
    this.pillars(peaks, rock, [[-120, -230, 38, 1.1], [95, -300, 62, 1.4], [-260, -420, 92, 1.8], [40, -520, 118, 2.2], [230, -260, 40, 1.2], [330, -520, 100, 2], [-60, -760, 150, 2.8], [-430, -260, 60, 1.6], [-480, -700, 140, 2.8], [230, -880, 170, 3.2], [190, -60, 5, 0.9], [-170, -60, 0, 0.8]].map(([x, z, y, s]) => ({ x: x!, y: y!, z: z!, s: s! * (0.95 + r() * 0.1) })), 4);
    const on = (o: CliffOpts, c: number, keep: number) => (q: () => number): [number, number, number] | null => { const x = (q() - 0.5) * o.rx * 1.7, z = (q() - 0.5) * o.rz * 1.7; return Math.abs(x) < keep || (x / o.rx) ** 2 + (z / o.rz) ** 2 > 0.7 ? null : [x, cliffTop(o, x, z), z + c]; };
    this.group.add(forest(9, 3, '#33523f', on(B, b.position.z, 3), 0.5), forest(7, 11, '#33523f', (q) => { const p = on(A, a.position.z, 3)(q); return p && p[2] > a.position.z ? p : null; }, 0.42));

    const segs = []; const n = 60, d = (L + 1.6) / n;
    for (let i = 0; i < n; i++) segs.push(box(0.36, 0.075, d, 0, -0.0375, 0.8 - (i + 0.5) * d));
    const pl = merge(segs);
    this.plank = mesh(pl, wood('#c79257', '#5e3a1d', 'z'));
    this.plank.frustumCulled = false;
    this.rest = (pl.attributes.position!.array as Float32Array).slice();
    this.group.add(this.plank);
    for (const z of [0.45, -L - 0.45]) this.group.add(mesh(box(0.9, 0.16, 0.5, 0, -0.155, z), wood('#7b5434', '#2a1a10')));

    // kırmızı halı, pirinç babalar, kadife ip
    const carpet = surface({ color: '#b3121f', dark: '#5c0610', roughness: 0.95, scale: 1.4, bump: 0.006, variance: 0.5 });
    this.group.add(mesh(box(1.5, 0.05, 6.2, 0, 0.0, 3.9), carpet), mesh(box(1.5, 0.05, 3, 0, 0.0, -L - 2.4), carpet));
    const brass = metal('#f0bc5e', 0.16), st = [];
    const zs = [0.9, 3.0, 5.1];
    for (const x of [-1, 1]) for (const z of zs) st.push(cyl(0.03, 0.03, 0.95, x, 0.48, z, 16), cyl(0.17, 0.19, 0.05, x, 0.04, z, 28), xf(new SphereGeometry(0.06, 20, 14), x, 1.0, z));
    this.group.add(mesh(merge(st), brass));
    const velvet = new MeshPhysicalMaterial({ color: '#7d0f1c', roughness: 0.75, sheen: 1, sheenColor: '#ff6a78', sheenRoughness: 0.4 });
    for (const x of [-1, 1]) for (let i = 0; i < 2; i++) {
      const t = new LiveTube(20, 10, 0.034, velvet), z0 = zs[i]!, z1 = zs[i + 1]!;
      t.update((u, v) => v.set(x, 0.92 - 4 * 0.3 * u * (1 - u), z0 + (z1 - z0) * u));
      this.group.add(t.mesh);
    }
    const plate = board(1.15, 0.72, (c, w, h, l) => {
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9a441'); gr.addColorStop(0.5, '#f8dc92'); gr.addColorStop(1, '#c48a2c'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#5d3d0c'; c.lineWidth = 4; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#3d2606'; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitText(c, 'MVP', w / 2, h * 0.35, w * 0.8, h * 0.42); fitText(c, l === 'tr' ? 'Köprü v0.0.1 (tahta)' : 'Bridge v0.0.1 (plank)', w / 2, h * 0.72, w * 0.82, h * 0.16, 700);
    }, 400, { rough: 0.25 });
    plate.position.set(1.75, 1.05, 1.1); plate.rotation.set(-0.35, -0.3, 0);
    this.group.add(plate, mesh(cyl(0.035, 0.035, 1.1, 1.75, 0.5, 1.08, 14), brass));
    const gate = dreamGate(); gate.position.set(0, -0.1, -L - 6.5); gate.scale.setScalar(0.8);
    const s = forSale({ tr: 'Az kullanılmış kalas', en: 'Lightly used plank' }); s.position.set(-2.7, -0.1, 2.6); s.rotation.y = 0.4;
    this.group.add(gate, s, birds(7, [-8, 6, -40], 30), motes(900, [34, 22, 34], '#ffffff', 26, 0.7, 2.4, 1.1));
  }
  override reset(): void { this.gs = -9; this.side = 0; this.dip = 0; this.wind = 0; }
  private bend(s: number): number { return s < -0.2 || s > L + 0.2 ? 0 : -Math.sin(clamp(s / L) * Math.PI) * (0.1 + this.dip * 0.55 * Math.sin(clamp(this.gs / L) * Math.PI)); }
  override place(s: number, p: Vector3, d: Vector3): void { p.set(this.side, s < 0 || s > L ? 0.03 : 0.01 + this.bend(s), -s); d.set(0, 0, -1); }
  override tick(g: Game, dt: number, i: Input): void {
    this.gs = g.s;
    if (g.s > 0 && g.s < L) {
      this.wind += dt;
      const gust = Math.sin(this.wind * 1.9) * 0.8 + Math.sin(this.wind * 3.7 + 1) * 0.6 + Math.sin(this.wind * 0.8 + 2) * 0.7;
      g.leanV += (g.lean * 3.4 + gust * 1.05 + i.lean * 5.6) * dt; g.leanV *= Math.exp(-1.5 * dt); g.lean += g.leanV * dt;
      this.side = clamp(g.lean, -1, 1) * 0.1;
      g.hud({ label: 'balance', value: '', balance: clamp(g.lean, -1, 1), danger: Math.abs(g.lean) > 0.62 });
      if (Math.abs(g.lean) >= 1) { g.pos.x += Math.sign(g.lean) * 0.5; g.drop(); return; }
    } else { g.lean *= Math.exp(-5 * dt); g.leanV = 0; this.side *= Math.exp(-5 * dt); g.hud(null); }
    if (g.s > L + 3) g.finish('win');
  }
  override animate(t: number, dt: number): void {
    const on = this.gs > 0 && this.gs < L ? 1 : 0;
    this.dip += (on - this.dip) * Math.min(1, dt * 4);
    const p = this.plank.geometry.attributes.position!, a = p.array as Float32Array, r = this.rest;
    for (let i = 0; i < a.length; i += 3) a[i + 1] = r[i + 1]! + this.bend(-r[i + 2]!) + Math.sin(t * 2.2) * 0.006;
    p.needsUpdate = true;
  }
}
