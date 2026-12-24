/** Ortak geometri üreticileri: kayalar, bitkiler, altın kapı, tabelalar, parçacıklar. */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute,
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial,
  SRGBColorSpace, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './glsl';
import { fbm3, noise3, ridge3, rng, smooth } from './rand';
import { metal, surface, swaying, wood } from './materials';
import { lang, onLang, type Lang } from '../store';

export type Bi = Record<Lang, string>;

export function mesh(g: BufferGeometry, m: Material, cast = true, recv = true): Mesh {
  const o = new Mesh(g, m);
  o.castShadow = cast;
  o.receiveShadow = recv;
  return o;
}
const Q = new Quaternion(), M = new Matrix4(), E = new Euler(), S = new Vector3(), P = new Vector3();
export function xf(g: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): BufferGeometry {
  return g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(1, 1, 1)));
}
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => xf(new BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
export const cyl = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, seg = 16, rx = 0, rz = 0) => xf(new CylinderGeometry(r0, r1, h, seg), x, y, z, rx, 0, rz);
/** a ve b noktaları arasına çubuk */
export function rod(a: Vector3, b: Vector3, r: number, seg = 6): BufferGeometry {
  const d = b.clone().sub(a), len = d.length();
  const g = new CylinderGeometry(r, r, len, seg, 1, true);
  g.applyMatrix4(M.compose(a.clone().addScaledVector(d, 0.5), Q.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), S.set(1, 1, 1)));
  return g;
}
export const tube = (pts: Vector3[], r: number, seg = 64, rad = 8) => new TubeGeometry(new CatmullRomCurve3(pts), seg, r, rad);
export const merge = (gs: BufferGeometry[]): BufferGeometry => {
  const same = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  const r = mergeGeometries(same);
  if (!r) throw new Error('geometri birleşmedi');
  return r;
};
export function instanced(g: BufferGeometry, m: Material, n: number, place: (o: Object3D, i: number) => void, cast = true): InstancedMesh {
  const im = new InstancedMesh(g, m, n);
  const o = new Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    place(o, i);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  }
  im.castShadow = cast;
  im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}

/* ---------------------------------------------------------------- kaya */
export interface CliffOpts {
  rx: number; rz: number; h: number; seed: number; seg?: number; rows?: number; rough?: number;
  /** aşağı indikçe genişleme (+) ya da daralma (-) */
  flare?: number; topAmp?: number; flute?: number; ledge?: number; ledgeH?: number;
  /** tepe düzlüğü boyunca düz bırakılacak yarı genişlik */
  corridor?: number;
  /** sivri tepe (0 düz, 1 iğne) */
  spike?: number;
}
export function cliffTop(o: CliffOpts, x: number, z: number): number {
  const amp = o.topAmp ?? 1.2;
  let y = (fbm3(x * 0.13 + o.seed, 1.7, z * 0.13, 4) - 0.42) * amp * 2.4 + (noise3(x * 0.7, o.seed, z * 0.7) - 0.5) * 0.14 * amp;
  if (o.corridor) y = (y + 0.2) * smooth(o.corridor, o.corridor + 4, Math.abs(x)) - 0.16;
  return y;
}
export function cliff(o: CliffOpts): BufferGeometry {
  const seg = o.seg ?? 200, rows = o.rows ?? 130, top = o.spike ? 4 : 34;
  const rough = o.rough ?? 0.3, flute = o.flute ?? 2.6, ledge = o.ledge ?? 1.2, lh = o.ledgeH ?? 7;
  const n = 1 + seg * (top + rows);
  const p = new Float32Array(n * 3);
  p[1] = o.spike ? 0 : cliffTop(o, 0, 0);
  const at = (r: number, a: number) => 1 + (r * seg + a) ;
  for (let a = 0; a < seg; a++) {
    const an = (a / seg) * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an);
    const out = 1 + (fbm3(ca * 1.4 + 5, sa * 1.4 + 5, o.seed, 4) - 0.5) * 2 * rough;
    for (let r = 0; r < top; r++) {
      const t = (r + 1) / top;
      const tk = out * t * (o.spike ? 1 - o.spike : 1), x = ca * o.rx * tk, z = sa * o.rz * tk;
      const i = at(r, a) * 3;
      p[i] = x; p[i + 2] = z;
      p[i + 1] = (o.spike ? -t * 0.4 : cliffTop(o, x, z)) - Math.pow(t, 14) * 0.5;
    }
    for (let r = 0; r < rows; r++) {
      const v = (r + 1) / rows;
      const y = -0.5 - Math.pow(v, o.spike ? 1.1 : 1.35) * o.h;
      let k = out * (1 + (o.flare ?? 0.15) * v);
      if (o.spike) k = out * (1 - o.spike + o.spike * Math.pow(v, 0.86) * 1.25);
      const bx = ca * o.rx * k, bz = sa * o.rz * k;
      const e = Math.min(1, v * 9) * Math.min(1, (k * Math.min(o.rx, o.rz)) / (o.flute === undefined ? 3 : o.flute * 2.4 + 0.1));
      let d = (ridge3(bx * 0.075 + o.seed, y * 0.018, bz * 0.075, 4) - 0.55) * flute * 3.2 * e;
      d += (fbm3(bx * 0.3, y * 0.24, bz * 0.3 + o.seed, 4) - 0.5) * 2.2 * e;
      const ly = y / lh + fbm3(bx * 0.05, y * 0.03, bz * 0.05 + o.seed, 2) * 2.2;
      const f = ly - Math.floor(ly);
      d += (Math.pow(f, 3) * -1 + 0.4) * ledge * e;
      const i = at(top + r, a) * 3;
      p[i] = bx + ca * d; p[i + 2] = bz + sa * d;
      p[i + 1] = y + (fbm3(bx * 0.2, y * 0.2, bz * 0.2, 2) - 0.5) * 1.4 * e;
    }
  }
  const idx: number[] = [];
  for (let a = 0; a < seg; a++) {
    const b = (a + 1) % seg;
    idx.push(0, at(0, b), at(0, a));
    for (let r = 0; r < top + rows - 1; r++) idx.push(at(r, a), at(r, b), at(r + 1, a), at(r, b), at(r + 1, b), at(r + 1, a));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------------- bitki */
function bladeTuft(blades: number, h: number, seed: number): BufferGeometry {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28, lean = 0.15 + r() * 0.5, hh = h * (0.55 + r() * 0.7), w = 0.013 + r() * 0.012;
    const ox = (r() - 0.5) * 0.22, oz = (r() - 0.5) * 0.22, ca = Math.cos(a), sa = Math.sin(a);
    const pt = (t: number, sd: number) => {
      const bend = lean * t * t * hh, ww = w * (1 - t * 0.92) * sd;
      return [ox + ca * bend - sa * ww, hh * t * (1 - lean * 0.25 * t), oz + sa * bend + ca * ww] as const;
    };
    for (let s = 0; s < 3; s++) {
      const t0 = s / 3, t1 = (s + 1) / 3;
      for (const [t, sd] of [[t0, -1], [t0, 1], [t1, -1], [t0, 1], [t1, 1], [t1, -1]] as const) {
        pos.push(...pt(t, sd)); nor.push(ca * 0.25, 1, sa * 0.25);
        const c = 0.25 + 0.75 * t; col.push(c, c, c * (0.7 + 0.3 * t));
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}
const SWAY = `
#ifdef USE_INSTANCING
 vec3 ip=instanceMatrix[3].xyz;
 float wv=sin(uTime*1.7+ip.x*.35+ip.z*.28)*.5+sin(uTime*3.9+ip.x*1.7+ip.z)*.18+.35;
 float bh=transformed.y*transformed.y;transformed.x+=wv*bh*1.1;transformed.z+=wv*bh*.5;
#endif`;
export function grass(o: { n: number; seed: number; colors: string[]; h: number; at: (r: () => number) => [number, number, number] | null }): InstancedMesh {
  const r = rng(o.seed), cols = o.colors.map((c) => new Color(c));
  const im = instanced(bladeTuft(9, o.h, o.seed), swaying({ vertexColors: true, roughness: 0.85 }, SWAY, 'grass'), o.n, (ob) => {
    const p = o.at(r);
    if (!p) { ob.scale.setScalar(0); return; }
    ob.position.set(...p); ob.rotation.y = r() * 6.28; ob.scale.setScalar(0.6 + r() * 0.9);
  }, false);
  const c = new Color();
  for (let i = 0; i < o.n; i++) im.setColorAt(i, c.copy(cols[Math.floor(r() * cols.length)]!).multiplyScalar(0.75 + r() * 0.5));
  return im;
}
export function coniferGeo(seed: number, h = 9): BufferGeometry {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], col: number[] = [];
  const tri = (a: number[], b: number[], c: number[], n: number[], ca: number, cb: number) => {
    pos.push(...a, ...b, ...c); nor.push(...n, ...n, ...n); col.push(ca, ca, ca, cb, cb, cb, cb, cb, cb);
  };
  const layers = 26;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1), y = h * (0.12 + 0.86 * t), len = (1 - t) ** 0.85 * h * 0.27 + 0.12;
    const cnt = Math.round(24 - t * 13);
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * 6.283 + i * 1.7 + r() * 0.4, l = len * (0.75 + r() * 0.5), ca = Math.cos(a), sa = Math.sin(a);
      const dr = l * (0.35 + r() * 0.25), w = l * 0.15;
      const root = [ca * 0.05, y, sa * 0.05];
      const tip = [ca * l, y - dr, sa * l];
      for (const s of [-1, 1]) {
        const m = [ca * l * 0.55 - sa * w * s, y - dr * 0.62 - w * 0.35, sa * l * 0.55 + ca * w * s];
        const n = [ca * 0.55 - sa * s * 0.35, 0.72, sa * 0.55 + ca * s * 0.35];
        tri(root, m, tip, n, 0.35 + 0.2 * t, 0.85 + 0.3 * r());
        const m2 = [ca * l * 0.3 - sa * w * 0.8 * s, y - dr * 0.7 - w * 0.9, sa * l * 0.3 + ca * w * 0.8 * s];
        tri(root, m2, m, n, 0.28, 0.6);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}
export function forest(n: number, seed: number, color: string, at: (r: () => number) => [number, number, number] | null, scale = 1): Group {
  const r = rng(seed), g = new Group();
  const place = (o: Object3D) => {
    const p = at(r);
    if (!p) { o.scale.setScalar(0); return; }
    o.position.set(p[0], p[1] - 0.2, p[2]); o.rotation.set((r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1);
    const s = (0.45 + r() * 0.75) * scale; o.scale.set(s, s * (0.9 + r() * 0.35), s);
  };
  const leaf = new MeshStandardMaterial({ color, vertexColors: true, roughness: 0.9, side: DoubleSide });
  const im = instanced(coniferGeo(seed), leaf, n, place);
  const tr = new InstancedMesh(cyl(0.04, 0.17, 8.4, 0, 4.2, 0, 7), wood('#6b4a33', '#2c1c12', 'y'), n);
  tr.instanceMatrix = im.instanceMatrix;
  tr.castShadow = true;
  tr.boundingSphere = im.boundingSphere;
  g.add(im, tr);
  return g;
}
export function palm(seed: number, h: number): Group {
  const r = rng(seed), g = new Group();
  const lx = (r() - 0.5) * 2.2, lz = (r() - 0.5) * 2.2;
  const top = new Vector3(lx, h, lz);
  const rings: BufferGeometry[] = [];
  const curve = new CatmullRomCurve3([new Vector3(0, -0.4, 0), new Vector3(lx * 0.15, h * 0.4, lz * 0.15), top]);
  for (let i = 0; i < 26; i++) {
    const p = curve.getPoint(i / 25), k = 0.21 - i * 0.0035;
    rings.push(xf(new CylinderGeometry(k * 1.16, k, h / 24, 9), p.x, p.y, p.z));
  }
  g.add(mesh(merge(rings), surface({ color: '#9a7c5c', dark: '#4a3526', roughness: 0.95, scale: 0.7, bump: 0.03 })));
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let f = 0; f < 17; f++) {
    const a = f * 2.4, up = 0.95 - (f / 17) * 1.35, len = 3.1 + r() * 0.8, ca = Math.cos(a), sa = Math.sin(a);
    const pt = (t: number) => new Vector3(ca * len * t * (1 - 0.12 * t), up * len * t * 0.55 - t * t * len * 0.62, sa * len * t * (1 - 0.12 * t)).add(top);
    for (let i = 1; i < 30; i++) {
      const t = i / 30, p = pt(t), q = pt(t + 0.03), w = Math.sin(Math.min(1, t * 1.15) * 3.0) * 0.72 + 0.08;
      for (const s of [-1, 1]) {
        const e = new Vector3(-sa * s, 0, ca * s).multiplyScalar(w).add(q).add(new Vector3(ca * 0.22, -w * 0.42, sa * 0.22));
        pos.push(p.x, p.y, p.z, q.x, q.y, q.z, e.x, e.y, e.z);
        for (let k = 0; k < 3; k++) { nor.push(-sa * s * 0.35, 0.9, ca * s * 0.35); const c = 0.55 + 0.45 * t + (k === 2 ? 0.15 : 0); col.push(c, c, c * 0.8); }
      }
    }
  }
  const lg = new BufferGeometry();
  lg.setAttribute('position', new Float32BufferAttribute(pos, 3));
  lg.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  lg.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.add(mesh(lg, new MeshStandardMaterial({ color: '#5f8f3a', vertexColors: true, roughness: 0.55, side: DoubleSide })));
  return g;
}

/* ---------------------------------------------------------------- yazılı yüzeyler */
export type Draw = (c: CanvasRenderingContext2D, w: number, h: number, l: Lang) => void;
/** Dil değişince kendini yeniden çizen tuval dokusu. */
export function textTexture(w: number, h: number, draw: Draw): CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const go = () => { c.clearRect(0, 0, w, h); draw(c, w, h, lang()); t.needsUpdate = true; };
  go();
  onLang(go);
  return t;
}
export const FONT = '"Overpass Variable", "Overpass", system-ui, sans-serif';
export function fitText(c: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, size: number, weight = 900): void {
  c.font = `${weight} ${size}px ${FONT}`;
  const w = c.measureText(s).width;
  if (w > maxW) c.font = `${weight} ${Math.floor((size * maxW) / w)}px ${FONT}`;
  c.fillText(s, x, y);
}
export function board(w: number, h: number, draw: Draw, res = 256, opts: { rough?: number; emissive?: number } = {}): Mesh {
  const map = textTexture(Math.round(w * res), Math.round(h * res), draw);
  const face = new MeshStandardMaterial({ map, roughness: opts.rough ?? 0.45, ...(opts.emissive ? { emissiveMap: map, emissive: '#fff', emissiveIntensity: opts.emissive } : {}) });
  const back = metal('#8d9499', 0.5);
  return mesh(new BoxGeometry(w, h, 0.05), [back, back, back, back, face, back] as unknown as Material);
}
/** Türkiye'nin en tanıdık tabelası. */
export function forSale(line: Bi): Group {
  const g = new Group();
  const b = board(2.3, 1.55, (c, w, h, l) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d3121b'; c.fillRect(0, 0, w, h * 0.53);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff'; fitText(c, l === 'tr' ? 'SATILIK' : 'FOR SALE', w / 2, h * 0.285, w * 0.88, h * 0.42);
    c.fillStyle = '#d3121b'; fitText(c, line[l], w / 2, h * 0.655, w * 0.88, h * 0.15, 800);
    c.fillStyle = '#15171a'; fitText(c, '0 (404) 404 40 40', w / 2, h * 0.86, w * 0.88, h * 0.17, 800);
  });
  b.position.set(0, 1.9, 0.05);
  g.add(b, mesh(merge([box(0.09, 2.9, 0.09, -0.95, 1.2, 0), box(0.09, 2.9, 0.09, 0.95, 1.2, 0)]), wood('#8a6a4b', '#3a281b', 'y')));
  return g;
}

/** Her köprünün ucundaki kapı. Hep bir köprü ötede. */
export function dreamGate(): Group {
  const g = new Group();
  const gold = metal('#ffc45a', 0.22);
  const parts: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(cyl(0.34, 0.4, 5.4, s * 2.5, 2.9, 0, 28), box(1.15, 0.35, 1.15, s * 2.5, 0.1, 0), box(0.95, 0.25, 0.95, s * 2.5, 0.36, 0), box(1, 0.28, 1, s * 2.5, 5.7, 0));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; parts.push(cyl(0.045, 0.055, 5, s * 2.5 + Math.cos(a) * 0.36, 2.9, Math.sin(a) * 0.36, 6)); }
  }
  parts.push(xf(new TorusGeometry(2.5, 0.26, 18, 60, Math.PI), 0, 5.8, 0), xf(new TorusGeometry(3.0, 0.1, 12, 60, Math.PI), 0, 5.8, 0));
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; parts.push(rod(new Vector3(Math.cos(a) * 2.6, 5.8 + Math.sin(a) * 2.6, 0), new Vector3(Math.cos(a) * 3, 5.8 + Math.sin(a) * 3, 0), 0.05)); }
  g.add(mesh(merge(parts.map((p) => { p.deleteAttribute('uv'); return p; })), gold));
  const tex = textTexture(1024, 320, (c, w, h, l) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.shadowColor = '#ff9a2e'; c.shadowBlur = 40; c.strokeStyle = '#ffb95e'; c.lineWidth = 13;
    c.font = `900 230px ${FONT}`;
    const s = l === 'tr' ? 'HAYAL' : 'DREAM';
    c.strokeText(s, w / 2, h / 2 + 14); c.shadowBlur = 0; c.strokeStyle = '#fff6e0'; c.lineWidth = 6; c.strokeText(s, w / 2, h / 2 + 14);
  });
  const neon = new Mesh(new PlaneGeometry(6.4, 2), new MeshBasicMaterial({ map: tex, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  (neon.material as MeshBasicMaterial).color.setScalar(7);
  neon.position.set(0, 9.9, 0);
  g.add(neon);
  const portal = new Mesh(new PlaneGeometry(4.5, 8.2), new ShaderMaterial({
    uniforms: { uTime: G.uTime }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float uTime;void main(){vec2 p=vec2(v.x-.5,v.y);float w=.5;
      float top=.68+sqrt(max(0.,.25-p.x*p.x))*.62;float m=smoothstep(top,top-.05,v.y)*smoothstep(.5,.44,abs(p.x));
      float r=.6+.25*sin(p.x*38.+uTime*.7)+.15*sin(p.x*71.-uTime*1.1);
      gl_FragColor=vec4(vec3(1.,.72,.32)*m*(.35+1.5*pow(1.-v.y,1.6))*(.6+.6*r)*1.5,1.);}`,
  }));
  portal.position.set(0, 4.1, 0);
  g.add(portal);
  const beam = new Mesh(new CylinderGeometry(1.4, 3.6, 170, 28, 1, true), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'varying float y;varying float f;void main(){y=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float y;varying float f;void main(){gl_FragColor=vec4(vec3(1.,.74,.4)*pow(clamp(f,0.,1.),2.4)*pow(clamp(1.-y,0.,1.),2.2)*.3,1.);}',
  }));
  beam.position.y = 85;
  g.add(beam);
  return g;
}

/* ---------------------------------------------------------------- hava */
export function motes(n: number, size: [number, number, number], color: string, px: number, fall: number, drift: number, power = 1): Points {
  const r = rng(n), p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = r();
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  const m = new ShaderMaterial({
    uniforms: { uTime: G.uTime, uBox: { value: new Vector3(...size) }, uCol: { value: new Color(color).multiplyScalar(power) }, uP: { value: new Vector3(px, fall, drift) } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime;uniform vec3 uBox,uP;varying float a;void main(){
      vec3 p=position;vec3 o=vec3(uTime*uP.z+sin(uTime*.7+p.y*40.)*.6,-uTime*uP.y,uTime*uP.z*.4+cos(uTime*.5+p.x*40.)*.6);
      vec3 w=mod(p*uBox+o-cameraPosition,uBox)-uBox*.5;vec4 v=viewMatrix*vec4(w+cameraPosition,1.);
      a=smoothstep(.5,.32,length(w/uBox))*(.35+.65*fract(p.x*91.))*smoothstep(.3,1.6,-v.z);
      gl_PointSize=min(uP.x*(.5+fract(p.z*57.))*projectionMatrix[1][1]/-v.z,40.);gl_Position=projectionMatrix*v;}`,
    fragmentShader: 'uniform vec3 uCol;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uCol,a*pow(max(0.,1.-d*2.),1.6));}',
  });
  const o = new Points(g, m);
  o.frustumCulled = false;
  return o;
}
export function birds(n: number, center: [number, number, number], radius: number, color = '#1c1f26'): InstancedMesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.16, 0.75, 0, -0.2, 0, 0, 0.3, -0.75, 0, -0.2, 0, 0, -0.16], 3));
  g.computeVertexNormals();
  const r = rng(n + 5);
  const m = swaying({ color, roughness: 1 }, `
   float sd=float(gl_InstanceID);float ap=sin(uTime*(6.+mod(sd,3.))+sd*2.)*smoothstep(-.2,.5,sin(uTime*.6+sd));
   transformed.y+=abs(transformed.x)*ap*.55;`, 'bird');
  const im = instanced(g, m, n, () => undefined, false);
  im.frustumCulled = false;
  const seeds = Array.from({ length: n }, () => [r(), r(), r()] as const), o = new Object3D();
  const fly = () => {
    const t = G.uTime.value;
    seeds.forEach(([a, b, c], i) => {
      const an = t * (0.1 + 0.03 * a) + a * 0.9 + 3.6, R = radius * (0.9 + b * 0.5);
      o.position.set(center[0] + Math.cos(an) * R, center[1] + c * 9 + Math.sin(t * 0.4 + a * 9) * 2, center[2] + Math.sin(an) * R);
      o.rotation.set(0, -an, 0.35); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  };
  im.onBeforeRender = fly;
  fly();
  return im;
}
