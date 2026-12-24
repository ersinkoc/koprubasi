/** 6. Pasif gelir çevre yolu. Yatırımın geri döner, sen de. */
import { BufferAttribute, BufferGeometry, Group, LatheGeometry, MeshPhysicalMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { World, type EnvDef, type Shot } from './world';
import { birds, board, box, cliff, cliffTop, cyl, dreamGate, fitText, forSale, grass, instanced, merge, mesh, motes, palm, xf, type CliffOpts } from '../engine/build';
import { glow, metal, surface } from '../engine/materials';
import { fbm3, rng, smooth } from '../engine/rand';
import type { Game } from '../engine/game';

const R = 21, C = 2 * Math.PI * R;
export class PassiveLoop extends World {
  length = C * 2;
  override startS = 0;
  override speed = 8.4;
  override follow = { back: 7, up: 3.2, side: 2.4, ahead: 5, look: 1.4 };
  override shadow = 42;
  env: EnvDef = {
    sun: [92, 40], sunColor: '#fff0d8', sunPower: 5.6, glow: '#ffe6c0', glowPower: 0.45,
    zenith: '#0f62c8', horizon: '#9fdcf5', haze: '#a9cfe6', skyPower: 1.2, fall: 5, stars: 0, cirrus: 0.75,
    ibl: 0.85, veil: '#eef7fd', wind: [2.4, 1],
    clouds: { base: -72, top: -16, cover: 0.98, density: 0.085, lit: 0.62, shade: '#88a6cc', clear: 46 },
    fog: { density: 0.0011, falloff: 0.012, ref: 0 },
    grade: { exposure: 0.8, bloom: 0.08, rays: 0.12, sat: 1.28, tint: '#fffdf8', lift: '#04080e' },
  };
  shot: Shot = { target: [0, 2.6, 0], az: 30, el: 15, dist: 60, fov: 40, mDist: 1.55 };
  private lap = 0; private table!: Group;

  build(): void {
    const marble = surface({ physical: true, color: '#f4efe6', dark: '#b8a898', roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.15, scale: 0.1, bump: 0.004, mix: [0.2, 0.9, 0.05], variance: 0.55 });
    const gold = metal('#ffc659', 0.18);
    const v = (x: number, y: number) => new Vector2(x, y);
    const deck = new LatheGeometry([v(R - 2.3, 0), v(R - 2.3, -0.5), v(R - 1.6, -0.9), v(R - 0.6, -1.5), v(R + 0.6, -1.5), v(R + 1.6, -0.9), v(R + 2.3, -0.5), v(R + 2.3, 0), v(R - 2.3, 0)].reverse(), 240);
    const flat = deck.toNonIndexed(); flat.computeVertexNormals();
    this.group.add(mesh(flat, marble));
    const runner = new LatheGeometry([v(R - 0.95, 0.012), v(R + 0.95, 0.012)].reverse(), 240);
    this.group.add(mesh(runner, surface({ color: '#1f7a63', dark: '#0d3d33', roughness: 0.9, scale: 1.2, bump: 0.005, variance: 0.4 }), false));
    const t = (r: number, y: number, w: number) => xf(new TorusGeometry(r, w, 10, 240), 0, y, 0, Math.PI / 2);
    this.group.add(mesh(merge([t(R - 2.15, 1.06, 0.045), t(R + 2.15, 1.06, 0.045), t(R - 2.31, -0.25, 0.06), t(R + 2.31, -0.25, 0.06), t(R - 0.97, 0.012, 0.022), t(R + 0.97, 0.012, 0.022), t(R - 2.15, 0.16, 0.025), t(R + 2.15, 0.16, 0.025)]), gold));
    const posts = 96;
    this.group.add(instanced(merge([cyl(0.03, 0.045, 1.05, 0, 0.53, 0, 8), xf(new SphereGeometry(0.075, 14, 10), 0, 1.12, 0)]), gold, posts * 2, (o, i) => { const a = ((i >> 1) / posts) * 6.28318, r = i % 2 ? R - 2.15 : R + 2.15; o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); }));
    const glass = new MeshPhysicalMaterial({ color: '#cfeff2', roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 2 });
    for (const r of [R - 2.15, R + 2.15]) this.group.add(mesh(new LatheGeometry([v(r, 1), v(r, 0.2)], 200), Object.assign(glass, { side: 2 as const }), false, false));

    // ortadaki ada
    const rock = surface({ color: '#a89c8c', dark: '#4b443d', roughness: 0.92, scale: 0.15, bump: 0.4, mix: [0.6, 0.5, 0.08], variance: 0.95, cover: { color: '#4f7a2c', color2: '#86a844', min: 0.6, max: 0.82, rough: 0.95 }, fadeY: [-4, -40] });
    const I: CliffOpts = { rx: 11, rz: 11, h: 26, seed: 4.9, seg: 260, rows: 150, rough: 0.16, flare: -0.93, topAmp: 0.9, flute: 2.4, ledge: 1, ledgeH: 4 };
    const isle = new Group(); isle.add(mesh(cliff(I), rock)); isle.position.y = 0.3;
    const at = (keep: number) => (q: () => number): [number, number, number] | null => { const x = (q() - 0.5) * 20, z = (q() - 0.5) * 20, d = Math.hypot(x, z); return d > 9.3 || d < keep ? null : [x, cliffTop(I, x, z), z]; };
    isle.add(grass({ n: 5200, seed: 31, h: 0.42, colors: ['#6f9a35', '#8db54a', '#557f2c'], at: at(4) }));
    const fl = rng(3), fc = at(4.2);
    for (const [c, k] of [['#ff5d7a', 0], ['#ffd23f', 1], ['#ffffff', 2]] as const) isle.add(instanced(xf(new SphereGeometry(0.07, 8, 6), 0, 0.36 + k * 0.03, 0), surface({ color: c, roughness: 0.6, scale: 3 }), 90, (o) => { const p = fc(fl); if (!p) { o.scale.setScalar(0); return; } o.position.set(...p); o.scale.setScalar(0.6 + fl() * 0.8); }, false));
    for (const [x, z, h, s] of [[-7, 3, 7.6, 1], [-5.4, 5.6, 6.2, 2], [7.4, 2.2, 8.2, 3], [6.2, -5, 6.8, 4], [-6.2, -5.6, 8.6, 5], [1.5, 7.6, 5.4, 6]] as const) { const p = palm(s, h); p.position.set(x, cliffTop(I, x, z), z); isle.add(p); }
    // döner tabla ve örtülü araba
    this.table = new Group();
    this.table.add(mesh(cyl(3.2, 3.35, 0.34, 0, 0.17, 0, 72), marble), mesh(xf(new TorusGeometry(3.22, 0.045, 10, 90), 0, 0.33, 0, Math.PI / 2), gold), mesh(coveredCar(), new MeshPhysicalMaterial({ color: '#c01226', roughness: 0.36, sheen: 1, sheenColor: '#ff8a92', sheenRoughness: 0.3, clearcoat: 0.15, side: 2 })));
    this.table.position.y = 0.1; isle.add(this.table);
    const tag = board(1.7, 0.8, (c, w, h, l) => { c.fillStyle = '#ffcc00'; c.fillRect(0, 0, w, h); c.fillStyle = '#14161a'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, l === 'tr' ? 'Lambo (yakında)' : 'Lambo (soon)', w / 2, h * 0.38, w * 0.86, h * 0.34); fitText(c, l === 'tr' ? '2027 Q1, belki Q9' : 'Q1 2027, maybe Q9', w / 2, h * 0.72, w * 0.8, h * 0.2, 700); });
    tag.position.set(0, 0.75, 4.1); tag.rotation.x = -0.2; isle.add(tag);
    const gate = dreamGate(); gate.position.set(0, 0, -6.6); gate.scale.setScalar(0.72); isle.add(gate);
    this.group.add(isle);
    // tur kapısı
    const arch = new Group(); arch.position.set(R, 0, 0);
    arch.add(mesh(merge([box(0.3, 4.4, 0.3, -2.6, 1.9, 0), box(0.3, 4.4, 0.3, 2.6, 1.9, 0), box(5.8, 0.3, 0.42, 0, 4.2, 0)]), gold));
    const sign = board(4.6, 1.05, (c, w, h, l) => { c.fillStyle = '#04150d'; c.fillRect(0, 0, w, h); c.fillStyle = '#5dff9b'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, l === 'tr' ? 'PASİF GELİR: 0,00' : 'PASSIVE INCOME: 0.00', w / 2, h / 2 + 6, w * 0.9, h * 0.56); c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2); }, 220, { emissive: 1.8 });
    sign.position.set(0, 3.45, 0.1); arch.add(sign); this.group.add(arch);
    this.group.add(instanced(xf(new SphereGeometry(0.09, 12, 10), 0, 1.3, 0), glow('#ffe2a8', 4), 24, (o, i) => { const a = (i / 24) * 6.283 + 0.13; o.position.set(Math.cos(a) * (R + 2.15), 0, Math.sin(a) * (R + 2.15)); }, false));
    const far = [1, 2].map((i) => cliff({ rx: 14, rz: 13, h: 30, seed: i * 6.7, seg: 150, rows: 90, rough: 0.22, flare: -0.9, flute: 3, topAmp: 2.2 }));
    this.pillars(far, rock, [[-85, -70, 12, 1.1], [95, -110, 26, 1.7], [-150, -190, 38, 2.4], [40, -210, 6, 1.4], [170, -40, 2, 1.5], [-60, -330, 60, 2.6], [220, -300, 50, 3], [-240, -60, 24, 2]].map(([x, z, y, s]) => ({ x: x!, y: y!, z: z!, s: s! })), 2);
    const s = forSale({ tr: 'Girişi var, çıkışı yok', en: 'Has an entrance, no exit' }); s.position.set(R + 0.9, 0, 4.6); s.rotation.y = 0.2; s.scale.setScalar(0.72);
    this.group.add(s, birds(12, [0, 9, -10], 38, '#ffffff'), motes(180, [50, 26, 50], '#ffffff', 22, 0.05, 0.6, 1));
  }
  override place(s: number, p: Vector3, d: Vector3): void { const a = -s / R; p.set(Math.cos(a) * R, 0.02, Math.sin(a) * R); d.set(Math.sin(a), 0, -Math.cos(a)); }
  override progress(g: Game): number { return (g.s % C) / C; }
  override reset(): void { this.lap = 0; }
  override tick(g: Game): void {
    const l = Math.floor(g.s / C);
    if (l !== this.lap) { this.lap = l; g.sfx.coin(); if (l < 2) g.toast('lap'); }
    g.hud({ label: 'income', value: '0,00' });
    if (g.s >= C * 2) g.finish('loop');
  }
  override animate(_t: number, dt: number): void { this.table.rotation.y += dt * 0.22; }
}
/** İpek örtünün altında spor araba silüeti */
function coveredCar(): BufferGeometry {
  const nx = 130, nz = 80, p = new Float32Array((nx + 1) * (nz + 1) * 3), idx: number[] = [];
  const LEN = 4.7, WID = 2.0;
  const roof = (u: number): number => { // u: -1 ön, 1 arka
    const hood = 0.62 + 0.14 * smooth(-1, -0.3, u), cab = 0.5 * smooth(-0.42, 0.02, u) * (1 - 0.62 * smooth(0.25, 0.95, u));
    return hood + cab + 0.04 * smooth(0.8, 0.95, u);
  };
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const a = (i / nx) * 2 - 1, b = (j / nz) * 2 - 1;
    const x = a * (LEN / 2 + 0.55), z = b * (WID / 2 + 0.75);
    const ux = x / (LEN / 2), uz = z / (WID / 2);
    const d = Math.pow(Math.pow(Math.abs(ux), 5) + Math.pow(Math.abs(uz), 4), 0.22);
    const top = roof(Math.max(-1, Math.min(1, ux))) * (1 - 0.2 * Math.pow(Math.min(1, Math.abs(uz)), 3));
    let y = top * (1 - smooth(0.86, 1.16, d));
    const skirt = smooth(0.95, 1.2, d), an = Math.atan2(uz * 1.4, ux * 2.6);
    y += skirt * (0.05 + 0.06 * Math.sin(an * 21) * (1 - smooth(1.25, 1.5, d)));
    const fold = Math.sin(an * 21 + fbm3(x * 2, 1, z * 2) * 5) * 0.045 * smooth(0.8, 1.05, d) * (1 - smooth(1.2, 1.45, d));
    y += (fbm3(x * 1.6, 3, z * 1.6) - 0.5) * 0.05;
    const k = i * (nz + 1) + j;
    p[k * 3] = x * (1 + fold); p[k * 3 + 1] = 0.36 + Math.max(y, 0.012); p[k * 3 + 2] = z * (1 + fold);
    if (i < nx && j < nz) idx.push(k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
