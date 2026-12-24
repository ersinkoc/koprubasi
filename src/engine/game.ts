/** Yürüyüş fiziği. Köprünün kendisi (World) kuralları koyar. */
import { Vector3 } from 'three';
import type { World } from '../worlds/world';
import type { Sfx } from './audio';
import type { Pose, Walker } from './walker';
import { get, set, type Hud, type Outcome } from '../store';
import { damp } from './rand';

export interface Input { forward: boolean; jump: boolean; lean: number }

export class Game {
  s = 0; y = 0; vy = 0; speed = 0; lean = 0; leanV = 0; time = 0;
  grounded = true; locked = false; sitting = false;
  phase: 'run' | 'fall' | 'done' = 'run';
  pos = new Vector3(); dir = new Vector3(0, 0, -1);
  shake = 0;
  private coyote = 0; private fallT = 0; private fallBase = 0; private toastId = 0; private stun = 0;
  constructor(public world: World, public sfx: Sfx, private walker: Walker) { this.reset(); }

  reset(): void {
    this.s = this.world.startS; this.y = this.vy = this.speed = this.lean = this.leanV = this.time = this.shake = 0;
    this.grounded = true; this.locked = this.sitting = false; this.phase = 'run'; this.stun = 0; this.fallT = 0;
    this.world.reset();
    this.world.place(this.s, this.pos, this.dir);
  }
  toast(key: string): void { set({ toast: { id: ++this.toastId, key } }); }
  hud(h: Hud | null): void {
    if (h?.balance !== undefined) h.balance = Math.round(h.balance * 50) / 50;
    const c = get().hud;
    if (c?.label !== h?.label || c?.value !== h?.value || c?.danger !== h?.danger || c?.balance !== h?.balance) set({ hud: h });
  }
  finish(o: Outcome): void {
    if (this.phase === 'done') return;
    this.phase = 'done';
    if (o === 'win' || o === 'loop') this.sfx.win(); else this.sfx.sad();
    set({ mode: 'result', outcome: o, hud: null });
  }
  drop(): void {
    if (this.phase !== 'run') return;
    this.phase = 'fall'; this.fallT = 0; this.vy = Math.min(this.vy, 0); this.fallBase = this.pos.y; this.sfx.fall();
  }
  stumble(key: string): void { this.speed = -4.5; this.stun = 0.55; this.shake = 0.35; this.sfx.bump(); this.toast(key); }

  tick(dt: number, inp: Input): void {
    this.time += dt;
    this.shake = damp(this.shake, 0, 5, dt);
    let pose: Pose = 'stand';
    if (this.phase === 'run') {
      this.stun = Math.max(0, this.stun - dt);
      const target = inp.forward && !this.locked ? this.world.speed : 0;
      if (this.stun <= 0) this.speed = damp(this.speed, target, this.grounded ? 9 : 2.5, dt);
      else this.speed = damp(this.speed, 0, 5, dt);
      this.s = Math.max(this.world.startS, this.s + this.speed * dt);
      if (inp.jump && !this.locked && this.coyote > 0) { this.vy = 6.4; this.grounded = false; this.coyote = 0; this.sfx.jump(); }
      if (!this.grounded) { this.vy -= 17.5 * dt; this.y += this.vy * dt; }
      const solid = this.world.solid(this.s);
      if (this.y <= 0 && solid) { if (!this.grounded && this.vy < -2) this.world.land(this); this.y = 0; this.vy = 0; this.grounded = true; this.coyote = 0.09; }
      else if (this.grounded && !solid) this.grounded = false;
      this.coyote -= dt;
      if (!solid && this.y < -0.35) this.drop();
      this.world.tick(this, dt, inp);
      pose = this.sitting ? 'sit' : !this.grounded ? 'air' : Math.abs(this.speed) > 0.35 ? 'run' : 'stand';
      this.world.place(this.s, this.pos, this.dir);
      this.pos.y += this.y;
      const p = Math.round(100 * Math.min(1, Math.max(0, this.world.progress(this)))) / 100;
      if (p !== get().progress) set({ progress: p });
    } else if (this.phase === 'fall') {
      this.fallT += dt;
      this.vy -= 13 * dt; this.pos.y += this.vy * dt; this.pos.addScaledVector(this.dir, Math.max(this.speed, 0.6) * dt * 0.6);
      pose = 'fall';
      if (this.pos.y < this.world.splashY && this.vy < 0) { this.world.splash(this); this.vy = -1.5; if (this.fallT < 9) this.fallT = 9; }
      if (this.fallT > 9.7 || (this.fallT < 9 && (this.fallT > 2.5 || this.pos.y < this.fallBase - 34))) this.finish(this.world.fallOutcome);
    } else { pose = this.sitting ? 'sit' : this.pos.y < -4 ? 'fall' : 'stand'; if (pose === 'fall') { this.vy = Math.max(this.vy - 13 * dt, -30); this.pos.y = Math.max(this.pos.y + this.vy * dt, -400); } }
    const w = this.walker.root;
    w.position.copy(this.pos);
    w.rotation.y = Math.atan2(this.dir.x, this.dir.z);
    this.walker.update(dt, pose, Math.abs(this.speed), this.lean, this.time);
  }
}
