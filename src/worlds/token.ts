/** 4. Token geçiş köprüsü. Her gişe biraz daha akıllı, biraz daha pahalı. */
import { BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Object3D, Shape } from 'three';
import { World, type EnvDef, type Shot } from './world';
import { birds, board, box, cliff, cliffTop, cyl, dreamGate, fitText, forSale, grass, instanced, merge, mesh, motes, xf, type CliffOpts } from '../engine/build';
import { glow, metal, surface } from '../engine/materials';
import { damp, rng } from '../engine/rand';
import type { Game } from '../engine/game';
import { get } from '../store';

const L = 120, SPAN = 15, GATES = [13, 37, 61, 85], START = 200_000;
export class TokenTollway extends World {
  length = L;
  override speed = 6.6;
  override follow = { back: 7, up: 3, side: 1.7, ahead: 6, look: 1.5 };
  override shadow = 70;
  env: EnvDef = {
    sun: [-68, 19], sunColor: '#ffcfa8', sunPower: 6.2, glow: '#ff7a5c', glowPower: 0.75,
    zenith: '#33489e', horizon: '#f7b699', haze: '#b98fae', skyPower: 1.2, fall: 4, stars: 0.5, cirrus: 1,
    ibl: 0.7, veil: '#f3c7b2', wind: [2, 1],
    clouds: { base: -80, top: -24, cover: 0.9, density: 0.075, lit: 0.6, shade: '#8078b8', clear: 80 },
    fog: { density: 0.0008, falloff: 0.011, ref: 0 },
    grade: { exposure: 0.92, bloom: 0.12, rays: 0.42, sat: 1.2, tint: '#fff4f0', lift: '#0c0816' },
  };
  shot: Shot = { target: [0, -5, -44], az: -52, el: 5, dist: 78, fov: 40, mDist: 1.45 };
  private tokens = START; private arms: Group[] = []; private open: number[] = []; private coins!: InstancedMesh; private taken = new Set<number>(); private wait = 0; private refilled = false; private lastHud = -1;

  build(): void {
    const stone = surface({ color: '#e0b592', dark: '#8a5a45', roughness: 0.88, scale: 0.3, bump: 0.045, mix: [0.6, 0.5, 0.2], variance: 0.75, brick: [1.5, 0.62], fadeY: [-8, -75] });
    const smoothS = surface({ color: '#edc7a4', dark: '#a37457', roughness: 0.8, scale: 0.4, bump: 0.02, variance: 0.6 });
    const arch = (h: number, w: number, top: number, pier: number): Shape => {
      const s = new Shape(), r = w / 2, c = SPAN / 2, yc = top - pier - r;
      s.moveTo(0, top); s.lineTo(0, -h); s.lineTo(c - r, -h); s.lineTo(c - r, yc); s.absarc(c, yc, r, Math.PI, 0, true); s.lineTo(c + r, -h); s.lineTo(SPAN, -h); s.lineTo(SPAN, top); s.closePath();
      return s;
    };
    const ext = (s: Shape, d: number) => { const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 28 }); g.rotateY(Math.PI / 2); g.translate(-d / 2, 0, 0); return g; };
    const pieces: BufferGeometry[] = [];
    for (let i = 0; i < L / SPAN; i++) {
      const up = ext(arch(20, 10.8, -1.1, 1.8), 5.2); up.translate(0, 0, -i * SPAN);
      const lo = ext(arch(70, 9.6, -21, 2.0), 6.6); lo.translate(0, 0, -i * SPAN);
      pieces.push(up, lo);
    }
    this.group.add(mesh(merge(pieces), stone));
    const trim: BufferGeometry[] = [box(6.4, 0.5, L + 6, 0, -0.85, -L / 2), box(6, 0.6, L + 4, 0, -0.3, -L / 2), box(7.4, 0.55, L + 4, 0, -20.4, -L / 2)];
    for (const x of [-2.85, 2.85]) {
      trim.push(box(0.34, 0.16, L + 2, x, 1.02, -L / 2));
      for (let s = 0; s <= L; s += 5) trim.push(box(0.52, 1.3, 0.52, x, 0.6, -s), box(0.64, 0.12, 0.64, x, 1.28, -s), cyl(0.01, 0.2, 0.34, x, 1.5, -s, 4));
    }
    this.group.add(mesh(merge(trim), smoothS));
    const bal: BufferGeometry = xf(new CylinderGeometry(0.06, 0.1, 0.9, 9), 0, 0.5, 0), nb = (L / 0.62) | 0;
    this.group.add(instanced(bal, smoothS, nb * 2, (o, i) => o.position.set(i % 2 ? 2.85 : -2.85, 0, -((i >> 1) + 0.5) * 0.62)));
    this.group.add(mesh(box(5.3, 0.05, L + 3, 0, 0.0, -L / 2), surface({ color: '#caa083', dark: '#7a5444', roughness: 0.85, scale: 0.5, bump: 0.03, brick: [0.9, 0.55], variance: 0.7 })));
    const lampM = glow('#ffb163', 11);
    this.group.add(instanced(xf(new CylinderGeometry(0.09, 0.07, 0.24, 8), 0, 1.86, 0), lampM, (L / 10) * 2, (o, i) => o.position.set(i % 2 ? 2.85 : -2.85, 0, -(i >> 1) * 10), false),
      instanced(merge([cyl(0.025, 0.025, 0.3, 0, 1.6, 0, 6), cyl(0.02, 0.14, 0.09, 0, 2.02, 0, 8), cyl(0.1, 0.1, 0.03, 0, 1.73, 0, 8)]), metal('#6d5130', 0.4), (L / 10) * 2, (o, i) => o.position.set(i % 2 ? 2.85 : -2.85, 0, -(i >> 1) * 10)));

    // gişeler
    const blue = surface({ color: '#0b4ea2', roughness: 0.4, metalness: 0.2, scale: 0.6, bump: 0.003 }), brass = metal('#f2bd62', 0.2);
    GATES.forEach((s, i) => {
      const g = new Group(); g.position.z = -s;
      g.add(mesh(merge([box(0.45, 4.1, 0.6, -2.35, 2.05, 0), box(0.45, 4.1, 0.6, 2.35, 2.05, 0), box(5.8, 0.34, 1.3, 0, 4.2, 0), box(5.2, 1.1, 0.35, 0, 4.95, 0)]), blue));
      g.add(mesh(merge([box(5.9, 0.07, 1.4, 0, 4.04, 0), box(0.55, 0.12, 0.7, -2.35, 0.1, 0), box(0.55, 0.12, 0.7, 2.35, 0.1, 0), box(0.55, 0.08, 0.7, -2.35, 3.4, 0), box(0.55, 0.08, 0.7, 2.35, 3.4, 0)]), brass));
      const sign = board(4.9, 0.95, (c, w, h, l) => {
        c.fillStyle = '#081a10'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffb325';
        fitText(c, (l === 'tr' ? ['Merhaba dedin: 25.000 token', 'Düşünüyor: 25.000 token', 'Bağlam sıkıştırma: 25.000 token', 'Özür diledi: 25.000 token'] : ['You said hi: 25,000 tokens', 'Thinking: 25,000 tokens', 'Compacting: 25,000 tokens', 'It apologised: 25,000 tokens'])[i]!, w / 2, h / 2 + 6, w * 0.93, h * 0.52, 800);
        c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);
      }, 220, { emissive: 1.9 });
      sign.position.set(0, 4.95, 0.21); g.add(sign);
      const arm = new Group(); arm.position.set(-2.05, 1.05, 0.1);
      const a: BufferGeometry[] = [], b: BufferGeometry[] = []; for (let k = 0; k < 8; k++) (k % 2 ? a : b).push(box(0.5, 0.13, 0.06, 0.3 + k * 0.5, 0, 0));
      arm.add(mesh(merge(a), surface({ color: '#d0161f', roughness: 0.4 })), mesh(merge(b), surface({ color: '#f5f5f0', roughness: 0.4 })), mesh(cyl(0.16, 0.16, 0.2, 0, 0, 0, 16, Math.PI / 2), brass));
      g.add(arm, mesh(box(0.12, 0.12, 0.05, 2.35, 2.9, 0.32), glow('#38ff7a', 9), false));
      this.arms.push(arm); this.open.push(0); this.group.add(g);
    });
    // jetonlar
    this.coins = instanced(merge([xf(new CylinderGeometry(0.3, 0.3, 0.06, 32), 0, 0, 0, Math.PI / 2), xf(new CylinderGeometry(0.21, 0.21, 0.085, 32), 0, 0, 0, Math.PI / 2)]), Object.assign(metal('#ffc24d', 0.18), { emissive: new Color('#ff9a1f'), emissiveIntensity: 0.55 }), 28, () => undefined);
    this.coins.frustumCulled = false;
    this.group.add(this.coins);

    const rock = surface({ color: '#b9745a', dark: '#4b2630', roughness: 0.95, scale: 0.1, bump: 0.5, mix: [0.6, 0.5, 0.06], variance: 0.95, strata: { color: '#e6ab84', freq: 1.4, amount: 0.7 }, cover: { color: '#7a6240', color2: '#b08a5a', min: 0.66, max: 0.88, rough: 0.95 }, fadeY: [-20, -120] });
    const A: CliffOpts = { rx: 20, rz: 15, h: 120, seed: 6.1, rough: 0.28, flare: 0.3, corridor: 3.4, topAmp: 1.6, ledge: 2, ledgeH: 6 };
    const B: CliffOpts = { ...A, rx: 24, rz: 18, seed: 1.9 };
    const a = this.edgeCliff(A, rock, 1, 1), b = this.edgeCliff(B, rock, -1, -L - 1);
    const far = [1, 2, 3].map((i) => cliff({ rx: 24, rz: 17, h: 120, seed: i * 3.7, seg: 130, rows: 90, rough: 0.35, flare: 0.25, flute: 3, ledge: 3.6, ledgeH: 10, topAmp: 1.6 }));
    this.pillars(far, rock, [[-75, -140, 8, 1], [80, -90, 16, 1.2], [-150, -230, 28, 1.7], [130, -260, 30, 1.8], [30, -270, 14, 1.3], [-60, -380, 44, 2.4], [250, -420, 60, 3], [-300, -350, 54, 2.9], [-110, -30, -10, 1], [140, 0, 4, 1.4], [70, -520, 66, 3.2], [-220, -600, 80, 3.8]].map(([x, z, y, s]) => ({ x: x!, y: y!, z: z!, s: s! })), 8);
    const gc = ['#c79a5b', '#a97c46', '#8d7a45'];
    const scat = (o: CliffOpts, c: number) => (q: () => number): [number, number, number] | null => { const x = (q() - 0.5) * o.rx * 1.7, z = (q() - 0.5) * o.rz * 1.7; return Math.abs(x) < 3 || (x / o.rx) ** 2 + (z / o.rz) ** 2 > 0.72 ? null : [x, cliffTop(o, x, z), z + c]; };
    this.group.add(grass({ n: 3200, seed: 4, h: 0.55, colors: gc, at: scat(A, a.position.z) }), grass({ n: 2200, seed: 5, h: 0.55, colors: gc, at: scat(B, b.position.z) }));
    // selviler
    const cy: BufferGeometry[] = []; const cr = rng(2);
    for (let i = 0; i < 160; i++) { const t = cr(), an = cr() * 6.28, rad = Math.sin(Math.min(1, t * 1.25 + 0.12) * 3) * 0.75 * (1 - t * 0.35); cy.push(xf(new CylinderGeometry(0, 0.34, 1.3, 5), Math.cos(an) * rad * 0.8, 0.8 + t * 6.6, Math.sin(an) * rad * 0.8, Math.sin(an) * 0.22, cr() * 3, -Math.cos(an) * 0.22)); }
    const cg = merge(cy), cm = surface({ color: '#44562f', dark: '#141c10', roughness: 0.95, scale: 1.2, bump: 0.12, variance: 1 });
    for (const [o, c, n] of [[A, a.position.z, 16], [B, b.position.z, 22]] as const) this.group.add(instanced(cg, cm, n, (ob) => { const p = scat(o, c)(cr); if (!p || Math.abs(p[0]) < 5.5) { ob.scale.setScalar(0); return; } ob.position.set(...p); ob.scale.setScalar(0.5 + cr() * 0.7); }));
    const gate = dreamGate(); gate.position.set(0, 0, -L - 9);
    const s = forSale({ tr: 'HGS, OGS, API key geçerli', en: 'Cash, card, API key accepted' }); s.position.set(-4.4, 0, 3.4); s.rotation.y = 0.35;
    this.group.add(gate, s, birds(13, [-20, 9, -70], 50, '#2a1c26'), motes(380, [50, 26, 50], '#ffb58a', 32, 0.05, 1, 1.5));
    this.reset();
  }
  override reset(): void { this.tokens = START; this.open.fill(0); this.taken.clear(); this.wait = 0; this.refilled = false; this.sunShift = 0; this.lastHud = -1; }
  private fmt(n: number): string { return Math.max(0, Math.round(n / 100) * 100).toLocaleString(get().lang === 'tr' ? 'tr-TR' : 'en-US'); }
  private coinS(i: number): number { return 5 + i * 4.05 + (i % 3) * 0.2; }
  override tick(g: Game, dt: number): void {
    if (this.wait > 0) {
      this.wait -= dt; g.locked = g.sitting = true;
      this.sunShift = (1 - this.wait / 7) * 360;
      const m = Math.max(0, Math.round((this.wait / 7) * 300)), h = Math.floor(m / 60);
      g.hud({ label: 'reset', value: `${h}:${String(m % 60).padStart(2, '0')}`, danger: true });
      if (this.wait <= 0) { this.sunShift = 0; g.locked = g.sitting = false; this.tokens = START; this.refilled = true; g.toast('refill'); g.sfx.coin(); }
      return;
    }
    if (g.s > 0 && g.speed > 0) this.tokens -= g.speed * dt * 1150;
    GATES.forEach((s, i) => { if (!this.open[i] && g.s > s - 3.2) { this.open[i] = 0.01; this.tokens -= 25_000; g.sfx.toll(); } });
    for (let i = 0; i < 28; i++) if (!this.taken.has(i) && Math.abs(g.s - this.coinS(i)) < 0.5 && Math.abs(g.y + 0.9 - this.coinY(i)) < 0.95) { this.taken.add(i); this.tokens += 300; g.sfx.coin(); }
    if (this.tokens <= 0 && !this.refilled && g.grounded) { this.wait = 7; g.toast('limit'); g.sfx.sad(); }
    const k = Math.round(this.tokens / 500);
    if (k !== this.lastHud) { this.lastHud = k; g.hud({ label: 'tokens', value: this.fmt(this.tokens), danger: this.tokens < 40_000 }); }
    if (g.s > L + 2.5) g.finish('limit');
  }
 
  private coinY(i: number): number { return i % 4 === 2 ? 1.9 : 1.0; }
  override animate(t: number, dt: number): void {
    this.arms.forEach((a, i) => { const o = this.open[i]! > 0 ? 1 : 0; a.rotation.z = damp(a.rotation.z, o * 1.45, 9, dt); });
    const o = new Object3D();
    for (let i = 0; i < 28; i++) { o.position.set(0, this.coinY(i) + Math.sin(t * 2 + i) * 0.07, -this.coinS(i)); o.rotation.y = t * 2.4 + i * 0.5; o.scale.setScalar(this.taken.has(i) ? 0.0001 : 1); o.updateMatrix(); this.coins.setMatrixAt(i, o.matrix); }
    this.coins.instanceMatrix.needsUpdate = true;
  }
}
