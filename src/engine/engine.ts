import {
  Color, DirectionalLight, HemisphereLight, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, SphereGeometry, Timer, Vector3, WebGLRenderer, NoToneMapping, type Texture,
} from 'three';
import { FullScreen } from './fullscreen';
import { G } from './glsl';
import { skyMaterial } from './materials';
import { Post } from './post';
import { bakeTextures } from './textures';
import { Walker } from './walker';
import { Game, type Input } from './game';
import { Sfx } from './audio';
import { clamp, damp, lerp } from './rand';
import type { Shot, World } from '../worlds/world';
import { makeWorlds } from '../worlds';
import { get, set } from '../store';

type Tier = 'low' | 'high' | 'ultra';
const TIERS: Record<Tier, { dpr: number; steps: number; cloud: number; shadow: number }> = {
  low: { dpr: 0.85, steps: 40, cloud: 0.4, shadow: 1024 },
  high: { dpr: 1.35, steps: 64, cloud: 0.5, shadow: 2048 },
  ultra: { dpr: 2, steps: 110, cloud: 0.6, shadow: 4096 },
};

export class Engine {
  readonly input: Input = { forward: false, jump: false, lean: 0 };
  readonly sfx = new Sfx();
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 5000);
  private scene = new Scene();
  private post: Post;
  private worlds = makeWorlds();
  private built = new Set<World>();
  private envs = new Map<World, Texture>();
  private world!: World;
  private game: Game | null = null;
  private walker = new Walker();
  private sun = new DirectionalLight('#fff', 3);
  private hemi = new HemisphereLight('#fff', '#888', 0.0);
  private timer = new Timer();
  private pmrem: PMREMGenerator;
  private skyScene = new Scene();
  private tier: Tier;
  private small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private rig = { az: 0, el: 0, daz: 0, del: 0, zoom: 1.25, mx: 0, my: 0, shift: 0, shiftY: 0 };
  private camPos = new Vector3(); private look = new Vector3(); private snap = true;
  private drag: { x: number; y: number } | null = null;
  private pending: number | null = null;
  private lastShift = 0; private hold = 0.3;
  private busy = false; private veilT = 1;
  private frames = 0; private samples: number[] = []; private next: Tier | null = null; private t = 0;
  manual = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: true });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.setPixelRatio(1);
    this.tier = this.small ? 'low' : 'high';
    const fs = new FullScreen();
    this.post = new Post(this.renderer, fs, this.small ? 2 : 4);
    bakeTextures(this.renderer, fs, this.small ? 48 : 80);
    this.pmrem = new PMREMGenerator(this.renderer);
    const sky = new Mesh(new SphereGeometry(100, 48, 32), skyMaterial(true));
    sky.frustumCulled = false; sky.renderOrder = -10;
    const sky2 = new Mesh(new SphereGeometry(50, 48, 32), skyMaterial(false));
    this.skyScene.add(sky2);
    this.sun.castShadow = true;
    this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 2.2;
    this.scene.add(sky, this.sun, this.sun.target, this.hemi, this.walker.root);
    this.walker.onStep = () => { if (this.game?.grounded) this.sfx.step(this.world.stepSound); };
    this.timer.connect(document);
    this.bind();
    this.applyTier();
  }

  async start(): Promise<void> {
    await this.enter(0);
    // ilk çizim bütün gölgelendiricileri derler; yükleme ekranı dururken olsun
    if (!this.manual) { this.step(0); this.draw(); }
    set({ ready: true });
    if (!this.manual) this.renderer.setAnimationLoop(this.frame);
  }

  /* ------------------------------------------------ sahne */
  private async enter(i: number): Promise<void> {
    const w = this.worlds[i]!;
    if (this.world) this.scene.remove(this.world.group);
    this.world = w;
    this.applyEnv(w);
    if (!this.built.has(w)) { w.build(); this.built.add(w); }
    w.reset();
    this.scene.add(w.group);
    if (!this.envs.has(w)) this.envs.set(w, this.pmrem.fromScene(this.skyScene, 0, 0.1, 200).texture);
    this.scene.environment = this.envs.get(w)!;
    this.scene.environmentIntensity = w.env.ibl;
    this.game = null;
    this.walker.root.visible = true;
    this.parkWalker();
    this.hold = 0.3; this.frames = 0; this.samples = [];
    this.rig.daz = this.rig.del = 0; this.rig.zoom = 1.22; this.snap = true;
    w.animate(this.t, 0, null);
    this.renderer.setRenderTarget(this.post.main);
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch { /* senkron derlenir */ }
  }
  private parkWalker(): void {
    const d = new Vector3();
    this.world.place(this.world.startS + 2.2, this.walker.root.position, d);
    this.walker.root.rotation.y = Math.atan2(d.x, d.z);
  }
  private applyEnv(w: World): void {
    const e = w.env, k = e.skyPower;
    G.uZenith.value.set(e.zenith).multiplyScalar(k); G.uHorizon.value.set(e.horizon).multiplyScalar(k); G.uHaze.value.set(e.haze).multiplyScalar(k);
    G.uGlow.value.set(e.glow).multiplyScalar(e.glowPower); G.uSkyFall.value = e.fall; G.uStars.value = e.stars; G.uCirrus.value = e.cirrus;
    G.uMoon.value = e.moon ? 1 : 0; G.uWind.value.set(...e.wind);
    G.uSunCol.value.set(e.sunColor).multiplyScalar(e.sunPower);
    this.sun.color.set(e.sunColor); this.sun.intensity = e.sunPower;
    this.post.setEnv(e.clouds, e.fog, e.grade);
    this.post.veilColor.copy(new Color(e.veil)).convertLinearToSRGB();
    this.setSun(w);
  }
  private setSun(w: World): void {
    const a = MathUtils.degToRad(w.env.sun[0] + w.sunShift), l = MathUtils.degToRad(Math.max(2, w.env.sun[1] + Math.sin(MathUtils.degToRad(w.sunShift * 0.5)) * 30));
    G.uSunDir.value.set(Math.sin(a) * Math.cos(l), Math.sin(l), -Math.cos(a) * Math.cos(l));
  }

  /* ------------------------------------------------ dışarıdan */
  go(i: number): void {
    const n = this.worlds.length, k = ((i % n) + n) % n;
    if (this.busy || get().moving || (k === get().index && get().mode === 'tour')) return;
    this.pending = k; this.sfx.whoosh();
    set({ moving: true, index: k, outcome: null, hud: null, progress: 0, mode: 'tour' });
  }
  begin(): void {
    this.sfx.unlock();
    this.game = new Game(this.world, this.sfx, this.walker);
    this.input.forward = this.input.jump = false; this.input.lean = 0;
    this.camPos.copy(this.camera.position); this.snap = false;
    set({ mode: 'walk', outcome: null, hud: null, progress: 0, toast: null });
  }
  leave(): void {
    this.game = null; this.world.reset(); this.world.sunShift = 0; this.setSun(this.world);
    this.parkWalker(); this.walker.root.visible = true; this.rig.zoom = 1.15; this.snap = true;
    set({ mode: 'tour', outcome: null, hud: null, progress: 0, toast: null });
  }
  setQuality(q: 'auto' | Tier): void {
    set({ quality: q });
    this.tier = q === 'auto' ? (this.small ? 'low' : 'high') : q;
    this.frames = 0; this.samples = []; this.trial = null; this.next = null; this.topped = this.capped = false;
    this.applyTier();
  }
  snapshot(): HTMLCanvasElement { return this.canvas; }

  private applyTier(): void {
    const q = TIERS[this.tier];
    this.post.cloudSteps = q.steps; this.post.cloudScale = q.cloud;
    if (this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.resize();
  }
  resize = (): void => {
    const w = innerWidth, h = innerHeight, d = Math.min(TIERS[this.tier].dpr, Math.max(devicePixelRatio, this.tier === 'ultra' ? 1.25 : 1)) * (this.tier === 'low' ? Math.min(1, 1.1) : 1);
    const W = Math.round(w * d), H = Math.round(h * d);
    this.renderer.setSize(W, H, false);
    this.post.resize(W, H);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };
  private bind(): void {
    addEventListener('resize', this.resize);
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY }; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      this.rig.mx = (e.clientX / innerWidth) * 2 - 1; this.rig.my = (e.clientY / innerHeight) * 2 - 1;
      if (this.drag && get().mode !== 'walk') {
        this.rig.daz = clamp(this.rig.daz - (e.clientX - this.drag.x) * 0.0035, -1.1, 1.1);
        this.rig.del = clamp(this.rig.del + (e.clientY - this.drag.y) * 0.0025, -0.25, 0.6);
        this.drag = { x: e.clientX, y: e.clientY };
      }
    });
    const end = () => { this.drag = null; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  }

  /* ------------------------------------------------ kare */
  private frame = (ms: number): void => {
    this.timer.update(ms);
    const raw = this.timer.getDelta();
    // kademe çizimden önce değişmeli, yoksa boyutlanan tuval bir kare boş kalır
    if (this.next) { this.tier = this.next; this.next = null; this.applyTier(); }
    this.step(Math.min(raw, 0.05));
    this.draw();
    if (get().quality === 'auto' && !this.busy && this.veilT === 0 && document.visibilityState === 'visible' && raw < 0.4) this.adapt(raw);
  };

  /**
   * Otomatik kalite. Kademe değiştirip sonucu ölçer: düşürmek kareyi hızlandırmıyorsa sorun ekran kartı değil
   * ekranın ya da tarayıcının kare sınırıdır, eski kademeye döner. Yükseltmek yavaşlatıyorsa geri alır.
   */
  private adapt(raw: number): void {
    if (++this.frames <= 12) return; // geçiş takılmalarını sayma
    this.samples.push(raw);
    if (this.frames < 90) return;
    // medyan: tek tük takılma kararı bozmasın
    const avg = this.samples.sort((a, b) => a - b)[this.samples.length >> 1]!, tr = this.trial;
    this.frames = 0; this.samples = []; this.trial = null;
    const to = (t: Tier) => { this.next = t; };
    if (tr?.dir === 1) { if (avg > tr.avg * 1.15) { to(tr.from); this.topped = true; } return; }
    if (tr?.dir === -1 && avg > tr.avg * 0.88) { to(tr.from); this.capped = true; return; }
    if (avg > 0.024 && this.tier !== 'low' && !this.capped) { this.trial = { from: this.tier, avg, dir: -1 }; this.topped = true; to(this.tier === 'ultra' ? 'high' : 'low'); }
    else if (avg < 0.0178 && this.tier === 'high' && !this.small && !this.topped) { this.trial = { from: 'high', avg, dir: 1 }; to('ultra'); }
  }
  private trial: { from: Tier; avg: number; dir: 1 | -1 } | null = null;
  private topped = false; private capped = false;

  step(dt: number): void {
    this.t += dt;
    G.uTime.value = this.t;
    // bulut perdesi
    if (this.pending !== null) {
      this.veilT = Math.min(1, this.veilT + dt / 0.65);
      if (this.veilT >= 1 && !this.busy) {
        this.busy = true;
        const i = this.pending;
        void this.enter(i).finally(() => { this.busy = false; this.pending = null; set({ moving: false }); });
      }
    } else if (this.hold > 0) this.hold -= dt; // ilk kareler perdenin arkasında çizilsin
    else if (get().ready) this.veilT = Math.max(0, this.veilT - dt / 1.15);
    this.post.veil = this.veilT;
    if (this.busy) return;

    const g = this.game;
    if (g) {
      g.tick(dt, this.input);
      this.input.jump = false;
      if (this.world.sunShift !== this.lastShift) { this.lastShift = this.world.sunShift; this.setSun(this.world); }
    } else this.walker.update(dt, 'stand', 0, 0, this.t);
    this.world.animate(this.t, dt, g);
    this.sfx.setWind(g ? clamp(Math.abs(g.phase === 'fall' ? g.vy / 14 : g.speed / 30)) : 0);
    this.moveCamera(dt, g);
    this.moveSun(g);
  }

  private moveCamera(dt: number, g: Game | null): void {
    const c = this.camera, r = this.rig, w = this.world, m = get().mode;
    let fov: number;
    const portrait = innerWidth < innerHeight;
    if (g) {
      const f = w.follow, right = new Vector3(-g.dir.z, 0, g.dir.x);
      const p = new Vector3().copy(g.pos).addScaledVector(g.dir, -f.back * (portrait ? 1.25 : 1)).addScaledVector(right, f.side * (portrait ? 0.3 : 1));
      p.y = g.pos.y - g.y * 0.6 + f.up;
      const l = new Vector3().copy(g.pos).addScaledVector(g.dir, f.ahead); l.y = g.pos.y - g.y * 0.6 + f.look;
      const over = g.s > w.length + 1.5 && g.pos.y > -4;
      if (over) { p.addScaledVector(g.dir, 2.6); p.y -= 0.3; }
      if (g.phase === 'run' || (g.phase === 'done' && g.pos.y > -4)) {
        if (this.snap) { this.camPos.copy(p); this.look.copy(l); this.snap = false; }
        const k = 1 - Math.exp(-6 * dt);
        this.camPos.lerp(p, k); this.look.lerp(l, 1 - Math.exp(-8 * dt));
      } else if (g.phase === 'fall') {
        this.look.lerp(g.pos, 1 - Math.exp(-7 * dt));
        this.camPos.y = damp(this.camPos.y, Math.max(this.camPos.y + 1, g.pos.y + 7), 0.8, dt);
      }
      c.position.copy(this.camPos);
      if (g.shake > 0.01 && !this.calm) { c.position.x += Math.sin(this.t * 71) * g.shake * 0.12; c.position.y += Math.sin(this.t * 93) * g.shake * 0.12; }
      c.lookAt(this.look);
      fov = 56 + clamp(g.speed / 12) * 5;
      if (portrait) fov += 8;
    } else {
      const s: Shot = m === 'intro' && w.introShot ? w.introShot : w.shot;
      r.zoom = damp(r.zoom, 1, 1.3, dt);
      const drift = this.calm ? 0 : 1;
      if (!this.drag) { r.daz = damp(r.daz, 0, 0.35, dt); r.del = damp(r.del, 0, 0.35, dt); }
      const ta = MathUtils.degToRad(s.az) + r.daz + Math.sin(this.t * 0.07) * 0.075 * drift - r.mx * 0.035 * drift;
      const te = MathUtils.degToRad(s.el) + r.del + Math.sin(this.t * 0.09 + 1) * 0.018 * drift + r.my * 0.02 * drift;
      if (this.snap) { r.az = ta; r.el = te; this.snap = false; this.look.set(...s.target); this.camPos.x = s.dist; }
      r.az = damp(r.az, ta, 3, dt); r.el = damp(r.el, te, 3, dt);
      this.look.lerp(new Vector3(...s.target), 1 - Math.exp(-2 * dt));
      this.camPos.x = damp(this.camPos.x, s.dist, 2, dt);
      const D = this.camPos.x * r.zoom * (portrait ? s.mDist ?? 1.35 : 1);
      c.position.set(this.look.x + Math.sin(r.az) * Math.cos(r.el) * D, this.look.y + Math.sin(r.el) * D, this.look.z + Math.cos(r.az) * Math.cos(r.el) * D);
      c.lookAt(this.look);
      fov = s.fov;
    }
    // tabelaya yer aç
    const panel = !g && !portrait && innerWidth > 900 ? 0.13 : 0, up = !g && portrait ? 0.17 : 0;
    r.shift = damp(r.shift, panel, 3, dt || 9); r.shiftY = damp(r.shiftY, up, 3, dt || 9);
    c.fov = this.snap ? fov : damp(c.fov, fov, 4, dt);
    c.setViewOffset(1000, 1000 / c.aspect, -r.shift * 1000, (r.shiftY * 1000) / c.aspect, 1000, 1000 / c.aspect);
    c.updateMatrixWorld();
  }
  private moveSun(g: Game | null): void {
    const h = g ? 30 : this.world.shadow, cam = this.sun.shadow.camera;
    if (cam.right !== h) { cam.left = cam.bottom = -h; cam.right = cam.top = h; cam.near = 1; cam.far = 420; cam.updateProjectionMatrix(); }
    const f = this.sun.target.position;
    if (g) f.copy(g.pos).addScaledVector(g.dir, 14); else f.set(0, 0, -this.world.length * 0.35).lerp(this.look, 0.5);
    const tx = (h * 2) / this.sun.shadow.mapSize.x * 8;
    f.set(Math.round(f.x / tx) * tx, Math.round(f.y / tx) * tx, Math.round(f.z / tx) * tx);
    this.sun.position.copy(f).addScaledVector(G.uSunDir.value, 200);
    this.sun.target.updateMatrixWorld();
  }
  draw(): void { if (!this.busy) this.post.render(this.scene, this.camera); }

  /** Yalnızca geliştirme: tek kare, sabit zaman */
  debug = { warp: async (i: number) => { this.pending = null; this.veilT = 0; await this.enter(i); set({ index: i, mode: 'tour', moving: false }); }, game: () => this.game, world: () => this.world, lerp };
}
