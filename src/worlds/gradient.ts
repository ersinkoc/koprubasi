/** 5. Mor gradyan köprüsü. Bütün yapay zeka siteleri burada birleşir. */
import { CanvasTexture, Color, Group, InstancedBufferAttribute, InstancedMesh, MeshPhysicalMaterial, Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { World, type EnvDef, type Shot } from './world';
import { cliff, cliffTop, cyl, dreamGate, FONT, forSale, grass, instanced, merge, mesh, motes, textTexture, type CliffOpts } from '../engine/build';
import { surface } from '../engine/materials';
import { rng } from '../engine/rand';
import type { Game } from '../engine/game';

const PITCH = 2.6, N = 36, L = N * PITCH;
const CARDS: [string, string, string, string][] = [
  ['Başla', 'Ücretsiz dene', 'Get started', 'Try it free'], ['10.000+ mutlu müşteri', 'Hepsi Lorem Ipsum', 'Trusted by 10,000+', 'All named Lorem Ipsum'],
  ['Yapay zeka destekli', 'Ne yaptığı belirsiz', 'AI powered', 'Nobody knows how'], ['Pro plan 19,99', 'En popüler', 'Pro plan 19.99', 'Most popular'],
  ['Işık hızında', 'Yükleniyor...', 'Blazingly fast', 'Loading...'], ['Yarını bugünden kur', 'Bugünü yarına bırak', 'Build the future', 'Maybe tomorrow'],
  ['Hayalini büyüt', 'Köşeleri yuvarla', 'Scale your dreams', 'Round the corners'], ['Kod gerekmez', 'Kod gerekti', 'No code needed', 'Code was needed'],
];
function spark(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}
export class GradientBridge extends World {
  length = L;
  override speed = 5.8;
  override stepSound = 'glass' as const;
  override shadow = 56;
  env: EnvDef = {
    sun: [-70, 24], sunColor: '#ffd3e2', sunPower: 5, glow: '#ff8fb0', glowPower: 0.6,
    zenith: '#1a1f78', horizon: '#f0a9d8', haze: '#9b8ae0', skyPower: 1.15, fall: 3.6, stars: 2.2, cirrus: 0.7,
    ibl: 0.95, veil: '#d9b4f5', wind: [2.6, 0.9],
    clouds: { base: -58, top: -8, cover: 0.95, density: 0.08, lit: 0.62, shade: '#6a62cc', clear: 62 },
    fog: { density: 0.0007, falloff: 0.012, ref: 0 },
    grade: { exposure: 0.95, bloom: 0.17, rays: 0.42, sat: 1.12, tint: '#fdf4ff', lift: '#0c0620' },
  };
  shot: Shot = { target: [1, 1.8, -28], az: -33, el: 12, dist: 50, fov: 42, mDist: 1.5 };
  private tiles!: InstancedMesh; private st = new Float32Array(N); private hit = new Set<number>(); private bugs = 0;
  private rand = rng(77); private o = new Object3D(); private press = new Float32Array(N);
  private floats: { g: Group; y: number; k: number }[] = [];

  private atlas(): CanvasTexture {
    return textTexture(2048, 1536, (c, w, h, l) => CARDS.forEach((k, i) => {
      const cw = w / 2, ch = h / 4, x = (i % 2) * cw, y = Math.floor(i / 2) * ch;
      const g = c.createLinearGradient(x, y, x + cw, y + ch);
      const p = [['#6d3bff', '#ff5fb7'], ['#4f46ff', '#b05cff'], ['#8a2be8', '#ff7ac0'], ['#5b5bff', '#e05cff']][i % 4]!;
      g.addColorStop(0, p[0]!); g.addColorStop(1, p[1]!); c.fillStyle = g; c.fillRect(x, y, cw, ch);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
      const a = l === 'tr' ? k[0] : k[2], b = l === 'tr' ? k[1] : k[3];
      c.font = `900 100px ${FONT}`; const fs = Math.min(100, (100 * (cw - 150)) / c.measureText(a).width);
      c.font = `900 ${fs}px ${FONT}`; c.fillText(a, x + 70, y + 190);
      c.globalAlpha = 0.82; c.font = `600 48px ${FONT}`; c.fillText(b, x + 70, y + 262); c.globalAlpha = 1;
      spark(c, x + cw - 105, y + 92, 46); spark(c, x + cw - 58, y + 142, 22);
      c.globalAlpha = 0.3; c.beginPath(); c.roundRect(x + 70, y + 296, 210, 46, 23); c.fill(); c.globalAlpha = 1;
    }));
  }
  build(): void {
    const map = this.atlas();
    const mk = () => {
      const m = new MeshPhysicalMaterial({ map, emissive: new Color('#fff'), emissiveMap: map, emissiveIntensity: 0.42, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.8, iridescenceIOR: 1.5 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
          .replace('#include <uv_vertex>', `#include <uv_vertex>
           vec2 cu=abs(normal.y)>.6?vec2(position.x/4.4+.5,.5-position.z/2.3):vec2(.5,.02);cu=clamp(cu,.01,.99);
           cu=(cu+vec2(mod(aCell,2.),3.-floor(aCell/2.)))*vec2(.5,.25);vMapUv=cu;vEmissiveMapUv=cu;`);
      };
      m.customProgramCacheKey = () => 'card';
      return m;
    };
    const card = new RoundedBoxGeometry(4.4, 0.22, 2.3, 6, 0.11), cell = (g: typeof card, n: number, k: number) => g.setAttribute('aCell', new InstancedBufferAttribute(new Float32Array(n).map((_, i) => (i * k) % 8), 1));
    this.tiles = instanced(card, mk(), N, () => undefined); cell(card, N, 3); this.tiles.frustumCulled = false;
    this.group.add(this.tiles);
    // etrafta uçuşan kartlar
    const r = rng(12);
    for (let i = 0; i < 22; i++) {
      const g = card.clone(); g.setAttribute('aCell', new InstancedBufferAttribute(new Float32Array([i % 8]), 1));
      const s = i % 2 ? 1 : -1, im = instanced(g, mk(), 1, () => undefined), h = new Group();
      const x = s * (10 + r() * 24) - (s < 0 ? 8 : 0), z = -3 - (i / 22) * (L + 22), y = s < 0 ? -9 + r() * 5 : 2.5 + r() * 14;
      im.rotation.set(Math.PI / 2 - 0.12 + r() * 0.2, 0, 0); h.add(im); h.position.set(x, y, z); h.rotation.y = -s * (0.35 + r() * 0.4); h.scale.setScalar(0.75 + r() * 1.5);
      this.floats.push({ g: h, y, k: r() * 6 }); this.group.add(h);
    }
    const rock = surface({ color: '#6f74b4', dark: '#1c1d44', roughness: 0.75, scale: 0.12, bump: 0.5, mix: [0.55, 0.6, 0.06], variance: 1, strata: { color: '#d58ae8', freq: 0.8, amount: 0.45 }, cover: { color: '#6a3fae', color2: '#e08be0', min: 0.6, max: 0.86, rough: 0.8 }, fadeY: [-12, -110] });
    const A: CliffOpts = { rx: 15, rz: 13, h: 110, seed: 7.4, rough: 0.28, flare: -0.1, corridor: 2.8, topAmp: 1.5, ledge: 1.6 };
    const B: CliffOpts = { ...A, rx: 19, rz: 16, seed: 5.5 };
    const a = this.edgeCliff(A, rock, 1, 0.2), b = this.edgeCliff(B, rock, -1, -L - 0.2);
    const far = [1, 2, 3].map((i) => cliff({ rx: 14, rz: 12, h: 120, seed: i * 9.1, seg: 110, rows: 80, rough: 0.36, flare: -0.15, flute: 3.6, ledge: 2, topAmp: 2.4 }));
    this.pillars(far, rock, [[-46, -75, 6, 0.9], [44, -110, 15, 1.2], [-75, -160, 24, 1.6], [75, -30, 0, 1.1], [25, -210, 14, 1.3], [-20, -330, 34, 2.4], [130, -260, 40, 2.4], [-190, -290, 46, 2.8], [220, -430, 66, 3.6], [-90, -470, 60, 3.4]].map(([x, z, y, s]) => ({ x: x!, y: y!, z: z!, s: s! })), 5);
    const scat = (o: CliffOpts, c: number) => (q: () => number): [number, number, number] | null => { const x = (q() - 0.5) * o.rx * 1.7, z = (q() - 0.5) * o.rz * 1.7; return Math.abs(x) < 2.6 || (x / o.rx) ** 2 + (z / o.rz) ** 2 > 0.72 ? null : [x, cliffTop(o, x, z), z + c]; };
    const gc = ['#c77be0', '#8a55d0', '#f0a0d8'];
    this.group.add(grass({ n: 3800, seed: 14, h: 0.6, colors: gc, at: scat(A, a.position.z) }), grass({ n: 2600, seed: 15, h: 0.6, colors: gc, at: scat(B, b.position.z) }));
    // kristaller
    const cr = merge([cyl(0.36, 0.22, 2, 0, 1, 0, 6), cyl(0, 0.36, 0.9, 0, 2.45, 0, 6)]); cr.computeVertexNormals();
    const cm = new MeshPhysicalMaterial({ color: '#d9a0ff', emissive: '#8a3bff', emissiveIntensity: 0.9, roughness: 0.08, clearcoat: 1, iridescence: 1, flatShading: true });
    this.group.add(instanced(cr, cm, 70, (o, i) => { const p = i < 34 ? scat(A, a.position.z)(r) : scat(B, b.position.z)(r); if (!p || Math.abs(p[0]) < 4) { o.scale.setScalar(0); return; } o.position.set(p[0], p[1] - 0.5, p[2]); o.rotation.set((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9); o.scale.setScalar(0.4 + r() * 0.85); }));
    this.group.add(mesh(new RoundedBoxGeometry(3, 0.16, 2.6, 5, 0.08).translate(0, -0.08, 1.1), new MeshPhysicalMaterial({ color: '#7b4cff', roughness: 0.2, clearcoat: 1 })));
    const gate = dreamGate(); gate.position.set(0, -0.1, -L - 8);
    const s = forSale({ tr: 'Yuvarlak köşe tapulu', en: 'Rounded corners included' }); s.position.set(-3.6, 0, 3); s.rotation.y = 0.35;
    this.group.add(gate, s, motes(700, [46, 28, 46], '#ffb3f0', 30, -0.25, 0.4, 2.4));
    this.reset();
  }
  override reset(): void { this.st.fill(0); this.press.fill(0); this.hit.clear(); this.bugs = 0; this.st[6] = this.st[14] = -1; }
  override solid(s: number): boolean { if (s < 0 || s > L) return true; const i = Math.min(N - 1, Math.floor(s / PITCH)), f = s - i * PITCH; return this.st[i] === 0 || (f < 0.18 && i > 0 && this.st[i - 1] === 0); }
  override place(s: number, p: Parameters<World['place']>[1], d: Parameters<World['place']>[2]): void { super.place(s, p, d); p.y = 0.02; }
  override tick(g: Game, dt: number): void {
    super.tick(g, dt, { forward: false, jump: false, lean: 0 });
    if (g.s < 0 || g.s >= L || !g.grounded) return;
    const i = Math.floor(g.s / PITCH);
    this.press[i] = 1;
    if (!this.hit.has(i)) {
      this.hit.add(i);
      if (i > 1 && this.st[i - 2] === 0) this.st[i - 2] = 0.001;
      if (i % 2 === 0) for (let tries = 0; tries < 12; tries++) {
        const j = i + 3 + Math.floor(this.rand() * 5);
        if (j < N - 1 && this.st[j] === 0 && this.st[j - 1] === 0 && this.st[j + 1] === 0) { this.st[j] = 0.001; this.bugs++; g.sfx.glitch(); if (this.bugs % 2) g.toast('bugs'); break; }
      }
      g.hud({ label: 'bugs', value: String(this.bugs * 3 + 2), danger: this.bugs > 5 });
    }
  }
  override animate(t: number, dt: number): void {
    const o = this.o;
    for (let i = 0; i < N; i++) {
      const v = this.st[i]!; if (v > 0) this.st[i] = v + dt;
      this.press[i]! *= Math.exp(-5 * dt);
      o.position.set(0, -0.11 - this.press[i]! * 0.06 + (v === 0 ? Math.sin(t * 1.2 + i * 0.6) * 0.025 : 0), -(i + 0.5) * PITCH); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      if (v < 0) o.scale.setScalar(0.0001);
      if (v > 0) { const k = Math.max(0, v - 0.22), q = Math.floor(v * 28); if (k === 0) { o.position.x += ((q * 7) % 3 - 1) * 0.3; } o.position.y -= 7 * k * k; o.rotation.set(k * 1.6, 0, k * (i % 2 ? 2 : -2)); if (k > 4) o.scale.setScalar(0.0001); }
      o.updateMatrix(); this.tiles.setMatrixAt(i, o.matrix);
    }
    this.tiles.instanceMatrix.needsUpdate = true;
    for (const f of this.floats) { f.g.position.y = f.y + Math.sin(t * 0.5 + f.k) * 0.5; f.g.rotation.z = Math.sin(t * 0.4 + f.k) * 0.05; }
  }
}
