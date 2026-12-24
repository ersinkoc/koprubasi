import { Group, InstancedMesh, Object3D, Vector3, type BufferGeometry, type Material } from 'three';
import type { Game, Input } from '../engine/game';
import type { CloudDef, FogDef, GradeDef } from '../engine/post';
import type { Outcome } from '../store';
import { cliff, instanced, type CliffOpts } from '../engine/build';
import { fbm3, rng } from '../engine/rand';

export interface EnvDef {
  /** azimut (0 = köprünün ucu yönü), yükseklik; derece */
  sun: [number, number]; sunColor: string; sunPower: number; glow: string; glowPower: number;
  zenith: string; horizon: string; haze: string; skyPower: number; fall: number; stars: number; cirrus: number; moon?: boolean;
  ibl: number; veil: string; wind: [number, number];
  clouds: CloudDef | null; fog: FogDef; grade: GradeDef;
}
export interface Shot { target: [number, number, number]; az: number; el: number; dist: number; fov: number; mDist?: number }

export abstract class World {
  group = new Group();
  abstract env: EnvDef;
  abstract shot: Shot;
  abstract length: number;
  introShot: Shot | null = null;
  startS = -6;
  speed = 5.6;
  stepSound: 'wood' | 'stone' | 'glass' = 'stone';
  follow = { back: 6.6, up: 2.7, side: 1.5, ahead: 5, look: 1.2 };
  shadow = 46;
  splashY = -1e9;
  fallOutcome: Outcome = 'fall';
  /** güneşi derece olarak kaydır (zaman atlaması) */
  sunShift = 0;

  abstract build(): void;
  place(s: number, p: Vector3, d: Vector3): void { p.set(0, 0, -s); d.set(0, 0, -1); }
  solid(_s: number): boolean { return true; }
  progress(g: Game): number { return g.s / this.length; }
  reset(): void { /* köprüye özel */ }
  /** her karede; g yalnızca yürüyüşte dolu */
  animate(_t: number, _dt: number, _g: Game | null): void { /* köprüye özel */ }
  tick(g: Game, _dt: number, _i: Input): void { if (g.s > this.length + 5) g.finish('win'); }
  land(g: Game): void { g.sfx.step(this.stepSound); }
  splash(_g: Game): void { /* yalnızca su */ }

  /** Tepesinin kenarı tam z'ye gelen uçurum. side: +1 başlangıç, -1 varış */
  protected edgeCliff(o: CliffOpts, mat: Material, side: 1 | -1, z: number): Object3D {
    const a = side > 0 ? -1 : 1;
    const out = 1 + (fbm3(5, a * 1.4 + 5, o.seed, 4) - 0.5) * 2 * (o.rough ?? 0.3);
    const m = new InstancedMesh(cliff(o), mat, 1);
    m.position.z = z + side * o.rz * out;
    m.setMatrixAt(0, new Object3D().matrix);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    return m;
  }
  /** Ufka doğru serpiştirilmiş sütunlar */
  protected pillars(geos: BufferGeometry[], mat: Material, list: { x: number; y: number; z: number; s: number; sy?: number }[], seed = 3): void {
    const r = rng(seed);
    geos.forEach((g, k) => {
      const mine = list.filter((_, i) => i % geos.length === k);
      if (!mine.length) return;
      const im = instanced(g, mat, mine.length, (o, i) => {
        const p = mine[i]!;
        o.position.set(p.x, p.y, p.z); o.scale.set(p.s, p.sy ?? p.s, p.s); o.rotation.y = r() * 6.28;
      });
      im.frustumCulled = false;
      this.group.add(im);
    });
  }
}
/** Canlı güncellenen ip/halat */
export { LiveTube } from './livetube';
