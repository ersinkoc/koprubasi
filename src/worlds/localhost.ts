/** 2. Localhost Boğaz Köprüsü. Senin makinende bitmiş, başka kimsede yok. */
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { World, type EnvDef, type Shot } from './world';
import { board, box, cliff, cliffTop, cyl, fitText, FONT, forSale, grass, instanced, merge, mesh, motes, rod, textTexture, tube, type CliffOpts } from '../engine/build';
import { glow, surface } from '../engine/materials';
import { G, HASH, SKY } from '../engine/glsl';
import { rng } from '../engine/rand';
import type { Game } from '../engine/game';

const L = 260, CUT = 132, T1 = 62, T2 = 198, H = 38, W = 5.2, SEA = -24;
const cableY = (s: number): number => {
  if (s < T1) { const u = s / T1; return 2.4 + (H - 2.4) * Math.pow(u, 1.45); }
  if (s > T2) { const u = (L - s) / (L - T2); return 2.4 + (H - 2.4) * Math.pow(u, 1.45); }
  const u = (s - T1) / (T2 - T1); return H - (H - 3.2) * 4 * u * (1 - u);
};
const CONES = [26, 46, 72, 92, 110];

export class LocalhostBridge extends World {
  length = CUT;
  override speed = 7.4;
  override fallOutcome = 'end' as const;
  override splashY = SEA;
  override shadow = 80;
  override follow = { back: 7.4, up: 3, side: 1.9, ahead: 7, look: 1.7 };
  env: EnvDef = {
    sun: [-78, 20], sunColor: '#a9c4ff', sunPower: 1.7, glow: '#6b8fd8', glowPower: 0.32,
    zenith: '#050b1f', horizon: '#2b4a80', haze: '#16264a', skyPower: 0.9, fall: 3.2, stars: 2.6, cirrus: 0.35, moon: true,
    ibl: 1.15, veil: '#1b2a4a', wind: [1, 0.4],
    clouds: null, fog: { density: 0.0011, falloff: 0.016, ref: 0 },
    grade: { exposure: 1.35, bloom: 0.17, rays: 0.25, sat: 1.12, tint: '#f2f6ff', lift: '#060a18' },
  };
  shot: Shot = { target: [0, 11, -150], az: 42, el: 5, dist: 172, fov: 44, mDist: 1.45 };
  private water!: ShaderMaterial;
  private splashT = -1;
  private ring!: Mesh;

  build(): void {
    const steel = surface({ color: '#b3301f', dark: '#5f150e', roughness: 0.42, metalness: 0.25, scale: 0.35, bump: 0.006, variance: 0.5 });
    const cableM = surface({ color: '#c94a30', roughness: 0.5, metalness: 0.4, scale: 1, bump: 0.003 });
    const parts: BufferGeometry[] = [], cab: BufferGeometry[] = [];
    // kule
    const tower = (s: number): BufferGeometry[] => {
      const g: BufferGeometry[] = [];
      for (const x of [-W - 0.5, W + 0.5]) {
        g.push(box(2.2, 22, 2.8, x, SEA + 11, -s), box(1.7, 22, 2.3, x, 9, -s), box(1.4, 21, 1.9, x, 29, -s), box(1.9, 0.7, 2.5, x, 20, -s), box(1.9, 0.9, 2.4, x, 39.6, -s), box(0.35, 40, 2.5, x, 19, -s), box(1.9, 40, 0.35, x, 19, -s));
      }
      for (const y of [-3.4, 13, 24, 35.4]) g.push(box(2 * W + 1, 1.7, 1.5, 0, y, -s), box(2 * W + 1, 0.3, 1.9, 0, y + 0.9, -s), box(2 * W + 1, 0.3, 1.9, 0, y - 0.9, -s));
      for (const [y0, y1] of [[14, 23], [25, 34.5]] as const) for (const d of [-1, 1]) g.push(rod(new Vector3(-W * d, y0, -s), new Vector3(W * d, y1, -s), 0.26, 8));
      return g;
    };
    parts.push(...tower(T1));
    const deckTo = (a: number, b: number, g: BufferGeometry[]) => {
      for (let s = a; s < b; s += 5) {
        const e = Math.min(5, b - s), m = -(s + e / 2);
        for (const x of [-W, W]) {
          g.push(box(0.34, 0.42, e, x, -0.35, m), box(0.3, 0.36, e, x, -2.9, m), box(0.2, 2.5, 0.2, x, -1.6, -s));
          g.push(rod(new Vector3(x, -0.4, -s), new Vector3(x, -2.9, -s - e / 2), 0.09), rod(new Vector3(x, -2.9, -s - e / 2), new Vector3(x, -0.4, -s - e), 0.09));
          g.push(box(0.08, 0.09, e, x * 0.965, 1.12, m), box(0.05, 0.05, e, x * 0.965, 0.72, m));
          for (let k = 0; k < 4; k++) g.push(box(0.045, 1.05, 0.045, x * 0.965, 0.6, -(s + k * 1.25)));
        }
        g.push(box(2 * W, 0.3, 0.3, 0, -0.5, -s), box(2 * W, 0.22, 0.22, 0, -2.9, -s), rod(new Vector3(-W, -2.9, -s), new Vector3(W, -2.9, -s - e), 0.08), rod(new Vector3(W, -2.9, -s), new Vector3(-W, -2.9, -s - e), 0.08));
      }
    };
    deckTo(0, CUT, parts);
    for (const x of [-W, W]) {
      const pts = []; for (let s = -6; s <= CUT + 1.2; s += 3) pts.push(new Vector3(x, s < 0 ? 2.4 + s * 0.4 : cableY(s), -s));
      cab.push(tube(pts, 0.2, 160, 10));
      for (let s = 5; s < CUT; s += 5) cab.push(rod(new Vector3(x, -0.2, -s), new Vector3(x, cableY(s), -s), 0.045, 6));
    }
    // kopuk uç: inşaat demirleri
    const r = rng(4), bars: BufferGeometry[] = [];
    for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 2 * W, y = -0.18 - r() * 0.3, l = 0.6 + r() * 2.4; bars.push(rod(new Vector3(x, y, -CUT + 0.4), new Vector3(x + (r() - 0.5) * 0.8, y - r() * 0.9 + 0.25, -CUT - l), 0.022, 5)); }
    this.group.add(mesh(merge(parts), steel), mesh(merge(cab), cableM), mesh(merge(bars), surface({ color: '#6d4a35', metalness: 0.6, roughness: 0.8, scale: 2 })));
    // yol
    const road = surface({ color: '#3c4048', dark: '#1d2026', roughness: 0.62, scale: 0.5, bump: 0.008, mix: [0.3, 0.2, 0.9], variance: 0.8 });
    const slab: BufferGeometry[] = [box(2 * W - 0.3, 0.26, CUT + 8, 0, -0.13, -CUT / 2 + 4)];
    for (let i = 0; i < 9; i++) slab.push(box(0.5 + r() * 0.9, 0.24, 0.6 + r() * 1.7, -W + 0.7 + i * 1.12, -0.14, -CUT - 0.2, (r() - 0.5) * 0.08, (r() - 0.5) * 0.5, 0));
    this.group.add(mesh(merge(slab), road));
    const lines: BufferGeometry[] = []; for (let s = -6; s < CUT - 1; s += 6) lines.push(box(0.16, 0.012, 3, 0, 0.004, -s - 1.5));
    for (const x of [-W + 0.75, W - 0.75]) lines.push(box(0.13, 0.012, CUT + 6, x, 0.004, -CUT / 2 + 3));
    this.group.add(mesh(merge(lines), surface({ color: '#e9ecef', roughness: 0.6, scale: 1.4, bump: 0.004, variance: 0.7 }), false));
    // lambalar
    const lampPos: Vector3[] = []; for (let s = 6; s < CUT - 4; s += 14) for (const x of [-W + 0.15, W - 0.15]) lampPos.push(new Vector3(x, 0, -s - (x > 0 ? 7 : 0)));
    const poleG = merge([cyl(0.05, 0.08, 5, 0, 2.5, 0, 8), box(1.3, 0.07, 0.1, 0.6, 5, 0), box(0.5, 0.09, 0.2, 1.15, 4.96, 0)]);
    const put = (o: Object3D, i: number) => { o.position.copy(lampPos[i]!); o.rotation.y = o.position.x > 0 ? Math.PI : 0; };
    this.group.add(instanced(poleG, surface({ color: '#3a3f47', roughness: 0.5, metalness: 0.7 }), lampPos.length, put), instanced(box(0.46, 0.04, 0.17, 1.15, 4.9, 0), glow('#ffb35c', 16), lampPos.length, put, false));
    const pool = new PlaneGeometry(9, 9); pool.rotateX(-Math.PI / 2); pool.translate(1.4, 0.02, 0);
    const pm = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: 'varying vec2 v;varying float x;void main(){v=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);x=w.x;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec2 v;varying float x;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(vec3(1.,.62,.28)*pow(max(0.,1.-d),2.2)*.42*step(abs(x),${(W - 0.1).toFixed(2)}),1.);}`,
    });
    const pools = instanced(pool, pm, lampPos.length, put, false); pools.receiveShadow = false;
    this.group.add(pools);
    const bulbs: Vector3[] = []; for (let s = 2; s < CUT; s += 2.5) for (const x of [-W, W]) bulbs.push(new Vector3(x, cableY(s) + 0.28, -s));
    this.group.add(instanced(new BoxGeometry(0.13, 0.13, 0.13), glow('#ffd9a0', 14), bulbs.length, (o, i) => o.position.copy(bulbs[i]!), false));
    const red = mesh(merge([box(0.3, 0.4, 0.3, -W - 0.5, 40.4, -T1), box(0.3, 0.4, 0.3, W + 0.5, 40.4, -T1)]), glow('#ff2a1a', 26), false);
    this.group.add(red);

    // engeller
    const cone = merge([cyl(0.04, 0.24, 0.72, 0, 0.4, 0, 18), box(0.56, 0.05, 0.56, 0, 0.025, 0)]);
    const cones: Vector3[] = []; for (const s of CONES) for (const x of [-1.5, -0.5, 0.5, 1.5]) cones.push(new Vector3(x + (r() - 0.5) * 0.2, 0, -s + (r() - 0.5) * 0.15));
    const pc = (o: Object3D, i: number) => o.position.copy(cones[i]!);
    this.group.add(instanced(cone, new MeshStandardMaterial({ color: '#ff5a12', roughness: 0.5, emissive: '#ff4a00', emissiveIntensity: 0.12 }), cones.length, pc),
      instanced(merge([cyl(0.105, 0.155, 0.16, 0, 0.47, 0, 18)]), new MeshStandardMaterial({ color: '#fff', roughness: 0.3, emissive: '#fff', emissiveIntensity: 0.25 }), cones.length, pc));
    for (const [i, x] of [-2.6, 0, 2.6].entries()) {
      const bd = board(2.3, 0.62, (c, w, h, l) => {
        for (let k = -1; k < 12; k++) { c.fillStyle = k % 2 ? '#ffcb05' : '#14161a'; c.beginPath(); c.moveTo(k * 60, h); c.lineTo(k * 60 + 60, h); c.lineTo(k * 60 + 110, 0); c.lineTo(k * 60 + 50, 0); c.fill(); }
        c.fillStyle = '#ffcb05'; c.fillRect(w * 0.1, h * 0.17, w * 0.8, h * 0.66); c.fillStyle = '#14161a'; c.textAlign = 'center'; c.textBaseline = 'middle';
        fitText(c, l === 'tr' ? ['TODO: devamı', 'npm run build', 'yarın bitecek'][i]! : ['TODO: the rest', 'npm run build', 'done tomorrow'][i]!, w / 2, h / 2 + 4, w * 0.72, 74);
      }, 256, { emissive: 0.45 });
      bd.position.set(x * 1.35, 0.75, -CUT + 3.4); bd.rotation.y = (r() - 0.5) * 0.35; if (i !== 1) this.group.add(bd);
    }

    // hologram devam
    const lp: number[] = [], seg = (a: Vector3, b: Vector3) => { const n = Math.max(1, Math.ceil(a.distanceTo(b) / 3)); for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, i / n), q = a.clone().lerp(b, (i + 1) / n); lp.push(p.x, p.y, p.z, q.x, q.y, q.z); } };
    for (const x of [-W, W]) for (let s = CUT + 2; s < L; s += 5) {
      const e = Math.min(L, s + 5);
      seg(new Vector3(x, cableY(s), -s), new Vector3(x, cableY(e), -e)); seg(new Vector3(x, 0, -s), new Vector3(x, cableY(s), -s));
      seg(new Vector3(x, 0, -s), new Vector3(x, 0, -e)); seg(new Vector3(x, -2.9, -s), new Vector3(x, -2.9, -e)); seg(new Vector3(x, 0, -s), new Vector3(x, -2.9, -s)); seg(new Vector3(x, 0, -s), new Vector3(x, -2.9, -e));
      seg(new Vector3(x, 1.1, -s), new Vector3(x, 1.1, -e));
      if (x > 0) { seg(new Vector3(-W, 0, -s), new Vector3(W, 0, -s)); seg(new Vector3(0, 0, -s), new Vector3(0, 0, -s - 2.5)); }
    }
    for (const x of [-W - 0.5, W + 0.5]) for (const dx of [-0.8, 0.8]) for (const dz of [-1.1, 1.1]) seg(new Vector3(x + dx, SEA, -T2 + dz), new Vector3(x + dx, 40, -T2 + dz));
    for (const y of [-3.4, 13, 24, 35.4, 40]) for (const dz of [-1.1, 1.1]) seg(new Vector3(-W - 0.5, y, -T2 + dz), new Vector3(W + 0.5, y, -T2 + dz));
    const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(lp, 3));
    const holo = new LineSegments(lg, new ShaderMaterial({
      uniforms: { uTime: G.uTime }, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `uniform float uTime;varying float a;varying vec3 w;${HASH}
        void main(){vec3 p=position;float row=floor(p.y*.7);float g=step(.965,h12(vec2(row,floor(uTime*9.))));p.x+=g*(h12(vec2(row,uTime))-.5)*5.;
        w=p;float d=clamp((-p.z-${CUT.toFixed(1)})/${(L - CUT).toFixed(1)},0.,1.);a=mix(1.,.28,d)*(.72+.28*sin(uTime*2.+p.z*.12));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uTime;varying float a;varying vec3 w;void main(){float s=.55+.45*step(.35,fract(w.y*1.4-uTime*1.3));float sw=exp(-pow(fract(-w.z*.008-uTime*.13)*9.,2.));gl_FragColor=vec4(vec3(.25,.8,1.)*a*s*(1.5+5.*sw),1.);}`,
    }));
    holo.frustumCulled = false;
    this.group.add(holo);
    const eTex = textTexture(1024, 360, (c, w, h, l) => {
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
      c.font = `900 170px ${FONT}`; c.fillText('404', w / 2, h * 0.34);
      c.font = `700 62px ${FONT}`; c.fillText(l === 'tr' ? 'karşı kıyı bulunamadı' : 'other side not found', w / 2, h * 0.76);
    });
    const e404 = new Mesh(new PlaneGeometry(15, 5.3), new MeshBasicMaterial({ map: eTex, transparent: true, depthWrite: false, blending: AdditiveBlending, color: new Color(0.7, 2.4, 3.4) }));
    e404.position.set(0, 8.4, -CUT - 26);
    this.group.add(e404);

    // kıyı
    const rock = surface({ color: '#6d7480', dark: '#20242c', roughness: 0.92, scale: 0.13, bump: 0.45, mix: [0.6, 0.5, 0.06], variance: 0.95, cover: { color: '#1f2d1d', color2: '#33422a', min: 0.6, max: 0.85, rough: 0.95 } });
    const A: CliffOpts = { rx: 34, rz: 24, h: 34, seed: 2.6, rough: 0.3, flare: 0.35, corridor: 5.5, topAmp: 2.6, flute: 1.8 };
    const a = this.edgeCliff(A, rock, 1, 1);
    this.group.add(grass({ n: 2600, seed: 7, h: 0.5, colors: ['#4c5b33', '#3d4a2c'], at: (q) => { const x = (q() - 0.5) * 54, z = (q() - 0.5) * 34; return Math.abs(x) < 6 || (x / 28) ** 2 + (z / 19) ** 2 > 0.8 ? null : [x, cliffTop(A, x, z), z + a.position.z]; } }));
    this.group.add(instanced(cliff({ rx: 9, rz: 7, h: 30, seed: 6, seg: 110, rows: 60, rough: 0.4, flare: 0.5 }), rock, 9, (o) => { const s = r() > 0.5 ? 1 : -1; o.position.set(s * (45 + r() * 130), SEA + 1 + r() * 5, -20 - r() * 170); o.rotation.y = r() * 6; o.scale.setScalar(0.5 + r() * 0.9); }));

    // hayal şehri
    const cg = new BoxGeometry(1, 1, 1); cg.translate(0, 0.5, 0);
    const cm = new ShaderMaterial({
      uniforms: { ...G }, vertexShader: 'varying vec3 p,n,w;varying float id;void main(){vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));p=position*s;n=normal;id=float(gl_InstanceID);vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec3 p,n,w;varying float id;${HASH}${SKY}
        void main(){vec2 q=abs(n.x)>.5?p.zy:p.xy;q/=vec2(2.6,3.2);vec2 c=floor(q),f=fract(q);float r=h12(c+id*17.3);float on=step(.6+.3*h12(vec2(id,3.)),r)*step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.8)*step(abs(n.y),.5);
        vec3 col=mix(vec3(1.,.66,.3),vec3(.75,.88,1.),step(.72,h12(vec2(id,9.))));vec3 b=mix(uHaze*.35,uHorizon*.25,n.y*.5+.5);gl_FragColor=vec4(b+col*on*(.7+2.*fract(r*31.)),1.);}`,
    });
    const nb = 330, city = instanced(cg, cm, nb, (o) => {
      const x = (r() - 0.5) * 620, near = 1 - Math.min(1, Math.abs(x) / 310);
      o.position.set(x, SEA + 1, -450 - r() * 230); const w = 12 + r() * 16; o.scale.set(w, 14 + (r() ** 3) * 120 * (0.15 + near) + r() * 20, 12 + r() * 12);
    }, false);
    city.frustumCulled = false;
    this.group.add(city);
    this.group.add(mesh(cliffLow(), rock));
    const hTex = textTexture(1024, 300, (c, w, h, l) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `900 250px ${FONT}`; c.fillText(l === 'tr' ? 'HAYAL' : 'DREAM', w / 2, h / 2 + 18); });
    const sign = new Mesh(new PlaneGeometry(92, 27), new MeshBasicMaterial({ map: hTex, transparent: true, depthWrite: false, blending: AdditiveBlending, color: new Color(9, 4.4, 1.6) }));
    sign.position.set(-60, 74, -425);
    this.group.add(sign);

    // deniz
    const sh = {
      name: 'BridgeWater', uniforms: { ...G, color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vW;void main(){vR=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform sampler2D tDiffuse,uDetail;varying vec4 vR;varying vec3 vW;${SKY}
        vec2 grad(vec2 p,float s,vec2 d){vec2 q=p*s+d*uTime;float e=.012;float a=texture2D(uDetail,q).r;return vec2(texture2D(uDetail,q+vec2(e,0.)).r-a,texture2D(uDetail,q+vec2(0.,e)).r-a);}
        void main(){vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;
          vec2 g=grad(vW.xz,.012,vec2(.006,.004))*1.0+grad(vW.xz,.041,vec2(-.012,.009))*.8+grad(vW.xz,.13,vec2(.02,-.026))*.55*smoothstep(260.,20.,dist);
          vec3 n=normalize(vec3(-g.x*1.9,1.,-g.y*1.9));
          float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);
          vec2 uv=vR.xy/vR.w+n.xz*vec2(.16,.34)*clamp(14./dist*3.,.12,1.);
          vec3 r=min(texture2D(tDiffuse,clamp(uv,.002,.998)).rgb,vec3(14.));
          vec3 h=normalize(v+uSunDir);float sp=pow(max(dot(n,h),0.),420.)*13.+pow(max(dot(n,h),0.),60.)*.28;
          vec3 deep=mix(vec3(.004,.02,.034),uHorizon*.2,.5);
          gl_FragColor=vec4(deep+r*mix(f,1.,.12)+uSunCol*sp*f*1.6,1.);}`,
    };
    const wat = new Reflector(new PlaneGeometry(2600, 2600), { textureWidth: 1024, textureHeight: 1024, multisample: 4, shader: sh, clipBias: 0.02 });
    wat.rotation.x = -Math.PI / 2; wat.position.set(0, SEA, -300);
    this.water = wat.material as ShaderMaterial;
    this.water.uniforms.uTime = G.uTime; this.water.uniforms.uDetail = G.uDetail; this.water.uniforms.uSunDir = G.uSunDir; this.water.uniforms.uSunCol = G.uSunCol;
    for (const k of ['uZenith', 'uHorizon', 'uHaze', 'uGlow', 'uSkyFall', 'uStars', 'uCirrus', 'uMoon'] as const) this.water.uniforms[k] = G[k];
    this.group.add(wat);
    this.ring = new Mesh(new PlaneGeometry(14, 14), new ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float uA;void main(){float d=length(v-.5)*2.;float r=uA*.45;gl_FragColor=vec4(vec3(.6,.8,1.)*(exp(-pow((d-r)*16.,2.))+.6*exp(-pow((d-r*.55)*18.,2.)))*max(0.,1.-uA*.5)*1.6,1.);}' }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false;
    this.group.add(this.ring);
    const s = forSale({ tr: 'Yarısı hazır, yarısı yarın', en: 'Half ready, half tomorrow' }); s.position.set(-4.2, 0, 1.2); s.rotation.y = 0.25;
    this.group.add(s, motes(160, [50, 26, 50], '#9fc4ff', 26, 0.05, 0.6, 0.8));
  }
  override solid(s: number): boolean { return s < CUT + 0.4; }
  override progress(g: Game): number { return (g.s / CUT) * 0.5; }
  override tick(g: Game): void {
    g.hud({ label: 'where', value: g.s < CUT * 0.93 ? 'localhost:3000' : '404' });
    for (const c of CONES) if (Math.abs(g.s - c) < 0.42 && g.y < 0.62 && g.speed > 0) { g.s = c - 0.45; g.stumble('conflict'); }
    if (g.s > CUT - 6 && g.s < CUT - 5.5) g.toast('edge');
  }
  override splash(g: Game): void { if (this.splashT < 0) { g.sfx.splash(); this.splashT = 0; this.ring.visible = true; this.ring.position.set(g.pos.x, SEA + 0.05, g.pos.z); } }
  override reset(): void { this.splashT = -1; if (this.ring) this.ring.visible = false; }
  override animate(_t: number, dt: number): void {
    if (this.splashT >= 0) { this.splashT += dt; (this.ring.material as ShaderMaterial).uniforms.uA!.value = this.splashT; }
  }
}
function cliffLow(): BufferGeometry { const g = cliff({ rx: 340, rz: 110, h: 20, seed: 12, seg: 160, rows: 30, rough: 0.12, topAmp: 3 }); g.translate(0, SEA + 3, -540); return g; }
