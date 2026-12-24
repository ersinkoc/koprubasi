/** Sarı yağmurluklu hayalperest. Laptop'u hiç elinden bırakmaz. */
import {
  BoxGeometry, CapsuleGeometry, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, SphereGeometry, Vector2, DoubleSide,
} from 'three';
import { mesh, merge, xf, box, textTexture, FONT } from './build';
import { damp } from './rand';

export type Pose = 'stand' | 'run' | 'air' | 'fall' | 'sit';

export class Walker {
  root = new Group();
  private body = new Group();
  private hips: Group[] = [];
  private knees: Group[] = [];
  private arms: Group[] = [];
  private laptop = new Group();
  private phase = 0;
  private light = new PointLight('#7fd4ff', 1.6, 4, 2);
  onStep: (() => void) | null = null;

  constructor() {
    const coat = new MeshPhysicalMaterial({ color: '#f6ae00', roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.28, side: DoubleSide });
    const dark = new MeshStandardMaterial({ color: '#1b2233', roughness: 0.8 });
    const boot = new MeshPhysicalMaterial({ color: '#b3261e', roughness: 0.35, clearcoat: 0.8 });
    const prof = [[0.375, 0.5], [0.36, 0.52], [0.335, 0.66], [0.285, 0.9], [0.262, 1.05], [0.25, 1.2], [0.215, 1.33], [0.14, 1.41], [0.1, 1.45]].map(([x, y]) => new Vector2(x, y));
    const lathe = new LatheGeometry(prof, 40);
    const p = lathe.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 7) * 0.035 * Math.max(0, (1.1 - y) * 1.8);
      p.setX(i, x * k); p.setZ(i, z * k * 0.86);
    }
    lathe.computeVertexNormals();
    this.body.add(mesh(lathe, coat));
    const hood = new SphereGeometry(0.205, 32, 24);
    const hp = hood.attributes.position!;
    for (let i = 0; i < hp.count; i++) { const z = hp.getZ(i), y = hp.getY(i); if (z < 0 && y > 0) hp.setZ(i, z * (1 + y * 1.6)); }
    hood.computeVertexNormals();
    this.body.add(mesh(xf(hood, 0, 1.585, -0.01, -0.12), coat));
    this.body.add(mesh(xf(new SphereGeometry(0.17, 24, 18), 0, 1.575, 0.062), dark));
    const eyes = new MeshStandardMaterial({ color: '#000', emissive: '#8fe0ff', emissiveIntensity: 3 });
    this.body.add(mesh(merge([xf(new SphereGeometry(0.03, 12, 10), -0.065, 1.59, 0.222), xf(new SphereGeometry(0.03, 12, 10), 0.065, 1.59, 0.222)]), eyes, false));
    const pack = new MeshStandardMaterial({ color: '#24406b', roughness: 0.75 });
    this.body.add(mesh(merge([box(0.34, 0.42, 0.17, 0, 1.13, -0.29), box(0.26, 0.2, 0.07, 0, 1.03, -0.4), box(0.36, 0.06, 0.19, 0, 1.35, -0.29)]), pack));
    const roll = new MeshStandardMaterial({ color: '#c94f2e', roughness: 0.9 });
    this.body.add(mesh(xf(new CapsuleGeometry(0.075, 0.32, 6, 14), 0, 1.45, -0.29, 0, 0, Math.PI / 2), roll));

    for (const s of [-1, 1]) {
      const hip = new Group(); hip.position.set(s * 0.115, 0.74, 0);
      hip.add(mesh(xf(new CapsuleGeometry(0.078, 0.26, 6, 12), 0, -0.17, 0), dark));
      const knee = new Group(); knee.position.y = -0.36;
      knee.add(mesh(xf(new CapsuleGeometry(0.064, 0.2, 6, 12), 0, -0.13, 0), dark));
      knee.add(mesh(merge([xf(new CapsuleGeometry(0.08, 0.12, 6, 14), 0, -0.24, 0), xf(new CapsuleGeometry(0.07, 0.13, 6, 12), 0, -0.315, 0.07, Math.PI / 2)]), boot));
      hip.add(knee);
      this.hips.push(hip); this.knees.push(knee);
      this.body.add(hip);
      const arm = new Group(); arm.position.set(s * 0.235, 1.28, 0.02);
      arm.add(mesh(xf(new CapsuleGeometry(0.072, 0.27, 6, 14), 0, -0.17, 0), coat));
      const fore = new Group(); fore.position.y = -0.33; fore.rotation.set(-0.75, 0, -s * 0.42);
      fore.add(mesh(xf(new CapsuleGeometry(0.062, 0.2, 6, 14), 0, -0.12, 0), coat), mesh(xf(new SphereGeometry(0.055, 12, 10), 0, -0.27, 0), dark));
      arm.add(fore);
      this.arms.push(arm);
      this.body.add(arm);
    }
    const alu = new MeshStandardMaterial({ color: '#c9ced6', metalness: 0.9, roughness: 0.3 });
    this.laptop.add(mesh(new BoxGeometry(0.44, 0.018, 0.3), alu));
    const lid = new Group(); lid.position.set(0, 0.01, 0.15); lid.rotation.x = 0.42;
    lid.add(mesh(xf(new BoxGeometry(0.44, 0.3, 0.014), 0, 0.15, 0), alu));
    const scr = textTexture(256, 176, (c, w, h) => {
      c.fillStyle = '#0a1622'; c.fillRect(0, 0, w, h);
      c.font = `700 19px ${FONT}`; c.fillStyle = '#9fe4ff';
      c.fillText('> make GTA 7', 14, 34); c.fillStyle = '#ffd36b'; c.fillText('> no bugs pls', 14, 64);
      c.fillStyle = '#5d7a90'; for (let i = 0; i < 4; i++) c.fillRect(14, 86 + i * 19, 80 + ((i * 67) % 120), 9);
    });
    const face = new Mesh(new PlaneGeometry(0.41, 0.27), new MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: scr, emissiveIntensity: 2.4 }));
    face.position.set(0, 0.15, -0.009); face.rotation.y = Math.PI;
    lid.add(face);
    this.laptop.add(lid);
    this.laptop.position.set(0, 1.0, 0.47);
    this.light.position.set(0, 1.25, 0.42);
    this.body.add(this.laptop, this.light);
    this.root.add(this.body);
  }

  update(dt: number, pose: Pose, speed: number, lean: number, t: number): void {
    const run = pose === 'run', prev = this.phase;
    if (run) this.phase += dt * (3.2 + speed * 1.32);
    if (run && Math.floor(this.phase / Math.PI) !== Math.floor(prev / Math.PI)) this.onStep?.();
    const k = run ? Math.min(1, speed / 4) : 0, b = this.body;
    this.hips.forEach((h, i) => {
      const f = this.phase + i * Math.PI;
      let hr = -Math.sin(f) * 0.95 * k, kr = Math.max(0, Math.sin(f - 2.1)) * 1.5 * k;
      if (pose === 'air') { hr = i ? -0.95 : 0.55; kr = i ? 1.1 : 0.8; }
      if (pose === 'fall') { hr = Math.sin(t * 17 + i * 3) * 1.1 - 0.3; kr = 0.8 + Math.sin(t * 19 + i) * 0.6; }
      if (pose === 'sit') { hr = -1.45; kr = 0.35 + i * 0.25; }
      h.rotation.x = damp(h.rotation.x, hr, 22, dt); this.knees[i]!.rotation.x = damp(this.knees[i]!.rotation.x, kr, 22, dt);
    });
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      const up = pose === 'fall' ? -2.7 + Math.sin(t * 21 + i * 2) * 0.5 : pose === 'air' ? -1.0 : -0.52;
      const out = pose === 'fall' ? s * 0.7 : s * (0.1 + Math.abs(lean) * 1.1);
      a.rotation.x = damp(a.rotation.x, up, 14, dt); a.rotation.z = damp(a.rotation.z, out, 14, dt);
    });
    const y = pose === 'sit' ? -0.62 : Math.abs(Math.sin(this.phase)) * 0.065 * k + Math.sin(t * 2) * 0.006;
    b.position.y = damp(b.position.y, y, 20, dt);
    b.rotation.x = damp(b.rotation.x, pose === 'fall' ? 0.9 : k * 0.16, 7, dt);
    b.rotation.z = damp(b.rotation.z, -lean * 0.55 + (run ? Math.sin(this.phase) * 0.035 : 0), 14, dt);
    this.laptop.position.y = 1.0 + (pose === 'air' ? 0.1 : 0) + (pose === 'fall' ? 0.5 : 0);
  }
}
