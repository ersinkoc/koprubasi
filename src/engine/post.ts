/** HDR son işlem zinciri: AO, hacimsel bulut, atmosferik sis, god ray, bloom, ACES, FXAA. */
import {
  Color, DepthTexture, HalfFloatType, LinearFilter, Matrix4, NearestFilter, NoBlending, ShaderMaterial, UnsignedByteType,
  UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three';
import type { FullScreen } from './fullscreen';
import { G, HASH, SKY, VERT_FS } from './glsl';

export interface CloudDef { base: number; top: number; cover: number; density: number; lit: number; shade: string; clear: number }
export interface FogDef { density: number; falloff: number; ref: number }
export interface GradeDef { exposure: number; bloom: number; rays: number; sat: number; tint: string; lift: string }

const RECON = /* glsl */ `
uniform sampler2D tDepth;uniform mat4 uInvP,uCamW;uniform vec3 uCam;uniform vec2 uNF;
float linZ(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 ray(vec2 uv){vec4 v=uInvP*vec4(uv*2.-1.,1.,1.);v.xyz/=v.w;v.xyz/=-v.z;return mat3(uCamW)*v.xyz;}
`;

const CLOUD = /* glsl */ `
precision highp float;precision highp sampler3D;varying vec2 vUv;
uniform sampler3D uVol;uniform vec2 uSlab,uWind;uniform float uCover,uDens,uLit,uClear;uniform vec3 uShade;uniform int uSteps;
${HASH}${SKY}${RECON}
float field(vec3 p,bool hi){
  float h=(p.y-uSlab.x)/(uSlab.y-uSlab.x);
  if(h>1.||h<0.)return -1.;
  vec3 q=p;q.xz+=uTime*uWind;
  float lo=texture(uVol,q*vec3(.0013,.0,.0013)+.37).b;
  float lo2=texture(uVol,q*vec3(.0041,.0,.0041)).b;
  float top=mix(.18,1.05,smoothstep(.32,.74,lo*.6+lo2*.4))*uCover;
  // köprünün etrafı açık kalsın
  float cl=smoothstep(uClear*2.6,uClear*.6,length(p.xz-vec2(0.,-45.)));
  top=mix(top,min(top,.3),cl);
  vec3 n=texture(uVol,q*.0088+vec3(0.,uTime*.0012,0.)).rgb;
  float f=(top-h)*3.1+(n.r-.56)*2.5;
  if(hi)f-=(1.-texture(uVol,q*.041-vec3(0.,uTime*.004,0.)).g)*.42*smoothstep(1.3,.1,f);
  return f;
}
float hg(float m,float g){float g2=g*g;return (1.-g2)/(12.566*pow(1.+g2-2.*g*m,1.5));}
void main(){
  float dz=texture(tDepth,vUv).r;
  vec3 rd=ray(vUv);float len=length(rd);float scene=dz>=1.?1e6:linZ(dz)*len;rd/=len;
  float t0=0.,t1=scene;
  float a=(uSlab.x-uCam.y)/rd.y,b=(uSlab.y-uCam.y)/rd.y;
  if(abs(rd.y)<1e-4){a=-1e6;b=1e6;if(uCam.y>uSlab.y||uCam.y<uSlab.x){gl_FragColor=vec4(0,0,0,1);return;}}
  t0=max(t0,min(a,b));t1=min(t1,max(a,b));
  float far=2600.;t1=min(t1,far);
  if(t1<=t0){gl_FragColor=vec4(0,0,0,1);return;}
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float mu=dot(rd,uSunDir);
  float phase=mix(hg(mu,.72),hg(mu,-.18),.55)*5.+.42;
  float thick=uSlab.y-uSlab.x;
  vec3 T=vec3(1.),L=vec3(0.);float tr=1.,t=t0,wd=0.,ws=0.;
  float st=max(1.1,t0*.012);t+=st*ign;
  vec3 skyA=mix(uZenith,uHorizon,.35)*1.25;
  for(int i=0;i<uSteps;i++){
    if(t>t1||tr<.015)break;
    vec3 p=uCam+rd*t;float f=field(p,t<700.);
    float ds=max(1.1,t*.0125);
    if(f<=0.){t+=max(ds,min(-f*thick*.16,30.));continue;}
    float dn=min(f,1.)*uDens;
    float od=0.;float ls=thick*.045;vec3 lp=p;
    for(int j=0;j<5;j++){lp+=uSunDir*ls;od+=max(field(lp,false),0.)*ls;ls*=1.75;}
    od=min(od,60.)*uDens;
    float ms=exp(-od*1.0)+.42*exp(-od*.28)+.16*exp(-od*.07);
    float pw=1.-.55*exp(-dn*22.);
    float h=clamp((p.y-uSlab.x)/thick,0.,1.);
    vec3 S=uSunCol*uLit*ms*phase*pw+mix(uShade,skyA,smoothstep(.0,.75,h))*(.55+.45*exp(-f*.9));
    float e=exp(-dn*ds);
    L+=tr*S*(1.-e);wd+=tr*(1.-e)*t;ws+=tr*(1.-e);tr*=e;
    t+=ds;
  }
  if(tr<.04)tr=0.;
  // uzaktaki bulut ufka karışsın
  float dist=ws>0.?wd/ws:t1;
  float fg=1.-exp(-pow(dist*.00105,1.35));
  vec3 fc=skyBase(normalize(vec3(rd.x,max(rd.y,.004),rd.z)));
  L=mix(L,fc*(1.-tr),fg);
  gl_FragColor=vec4(min(L,vec3(40.)),tr);
}`;

const AO = /* glsl */ `
precision highp float;varying vec2 vUv;uniform vec2 uPx;uniform float uProj;${RECON}
vec3 vp(vec2 uv){float d=texture(tDepth,uv).r;vec4 v=uInvP*vec4(uv*2.-1.,1.,1.);v.xyz/=v.w;v.xyz/=-v.z;return v.xyz*linZ(d);}
void main(){
  float d=texture(tDepth,vUv).r;if(d>=1.){gl_FragColor=vec4(1.);return;}
  vec3 p=vp(vUv);if(-p.z>260.){gl_FragColor=vec4(1.);return;}
  vec3 r=vp(vUv+vec2(uPx.x,0.))-p,l=p-vp(vUv-vec2(uPx.x,0.)),u=vp(vUv+vec2(0.,uPx.y))-p,b=p-vp(vUv-vec2(0.,uPx.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
  float R=max(.55,-p.z*.028);
  float rad=min(R*uProj/-p.z,.16);
  float ph=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float o=0.;
  for(int i=0;i<14;i++){
    float k=(float(i)+.5)/14.;float an=ph+float(i)*2.3999;
    vec2 uv=vUv+vec2(cos(an)*uPx.y/uPx.x*0.+cos(an),sin(an)*uPx.y/uPx.x)*sqrt(k)*rad;
    vec3 q=vp(uv)-p;float ql=length(q);
    o+=max(dot(n,q)/(ql+1e-3)-.12,0.)*smoothstep(R*1.6,R*.3,ql);
  }
  gl_FragColor=vec4(pow(clamp(1.-o/14.*2.3,0.,1.),1.3));
}`;

const COMP = /* glsl */ `
precision highp float;varying vec2 vUv;
uniform sampler2D tMain,tCloud,tAO;uniform vec2 uHalf;uniform float uAO,uCloudOn;uniform vec3 uFog;
${SKY}${RECON}
void main(){
  vec3 c=max(texture(tMain,vUv).rgb,0.);float d=texture(tDepth,vUv).r;float z=linZ(d);
  vec3 r=ray(vUv);float len=length(r);vec3 rd=r/len;
  // derinlik duyarlı büyütme
  vec2 g=vUv*uHalf-.5;vec2 f=fract(g);vec2 b=(floor(g)+.5)/uHalf;
  vec4 cl=vec4(0.);float ao=0.,w=0.;
  for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec2 uv=b+o/uHalf;
    float zz=linZ(texture(tDepth,uv).r);
    float k=((o.x>0.?f.x:1.-f.x)*(o.y>0.?f.y:1.-f.y)+.02)/(.003+abs(zz-z)/z);
    cl+=texture(tCloud,uv)*k;ao+=texture(tAO,uv).r*k;w+=k;}
  cl/=w;ao/=w;
  if(d<1.){
    c*=mix(1.,ao,uAO);
    float t=z*len;
    float k=uFog.y;float dy=rd.y;
    float base=uFog.x*exp(-k*(uCam.y-uFog.z));
    float x=k*dy*t;
    float od=base*t*(abs(x)<1e-3?1.:(1.-exp(-x))/x);
    vec3 fc=skyBase(normalize(vec3(rd.x,max(rd.y,.01),rd.z)));
    c=mix(fc,c,exp(-min(od,40.)));
  }
  if(uCloudOn>.5)c=c*cl.a+cl.rgb;
  gl_FragColor=vec4(c,cl.a);
}`;

const RAYS = /* glsl */ `
precision highp float;varying vec2 vUv;uniform sampler2D tDepth,tHdr;uniform vec2 uSun;uniform float uAsp;
void main(){
  vec2 s=(uSun-vUv)/44.;vec2 uv=vUv+s*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 a=vec3(0.);float w=1.;
  for(int i=0;i<44;i++){
    vec2 q=clamp(uv,.001,.999);
    float sky=step(1.,texture(tDepth,q).r);
    vec2 e=(q-uSun)*vec2(uAsp,1.);
    a+=min(texture(tHdr,q).rgb,vec3(3.))*sky*w*exp(-dot(e,e)*7.);w*=.968;uv+=s;}
  gl_FragColor=vec4(a/44.,1.);
}`;

const DOWN = /* glsl */ `
precision highp float;varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uPx;uniform float uFirst;
vec3 k(vec3 c){return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
void main(){
  vec3 c=k(texture(tSrc,vUv).rgb)*.125;
  for(int i=0;i<4;i++){vec2 o=vec2((i&1)*2-1,(i>>1)*2-1);
    c+=k(texture(tSrc,vUv+o*uPx).rgb)*.125;c+=k(texture(tSrc,vUv+o*uPx*2.).rgb)*.03125;
    vec2 q=i==0?vec2(2,0):i==1?vec2(-2,0):i==2?vec2(0,2):vec2(0,-2);c+=k(texture(tSrc,vUv+q*uPx).rgb)*.0625;}
  gl_FragColor=vec4(min(c,vec3(60.)),1.);
}`;
const UP = /* glsl */ `
precision highp float;varying vec2 vUv;uniform sampler2D tSrc,tAdd;uniform vec2 uPx;uniform float uMix;
void main(){vec3 c=texture(tSrc,vUv).rgb*4.;
  for(int i=0;i<4;i++){vec2 q=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);c+=texture(tSrc,vUv+q*uPx).rgb*2.;
  c+=texture(tSrc,vUv+vec2((i&1)*2-1,(i>>1)*2-1)*uPx).rgb;}
  gl_FragColor=vec4(mix(texture(tAdd,vUv).rgb,c/16.,uMix),1.);}`;

const FINAL = /* glsl */ `
precision highp float;varying vec2 vUv;
uniform sampler2D tHdr,tBloom,tRays;uniform float uExp,uBloom,uRays,uSat,uVeil,uTime,uAsp,uHurt;uniform vec3 uTint,uLift,uVeilCol;
${HASH}
vec3 aces(vec3 v){
  v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;
  v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
void main(){
  vec2 q=vUv-.5;float r2=dot(q,q);
  vec2 ca=q*r2*.007;
  vec3 c=vec3(texture(tHdr,vUv+ca).r,texture(tHdr,vUv).g,texture(tHdr,vUv-ca).b);
  c=mix(c,texture(tBloom,vUv).rgb,uBloom);
  c+=texture(tRays,vUv).rgb*uRays;
  c*=uExp*uTint;
  c*=1.-smoothstep(.12,.75,r2)*.55;
  float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,uSat),0.);
  c=aces(c*1.35);
  c=pow(c,vec3(1./2.2));
  c+=uLift*(1.-c)*(1.-c);
  if(uVeil>0.){
    vec2 p=vec2(vUv.x*uAsp,vUv.y);
    float n=fbm2(p*2.2+vec2(uTime*.12,-uTime*.35))*.75+fbm2(p*6.-uTime*.3)*.25;
    float e=uVeil*2.1-.55;
    float a=smoothstep(n*.9+vUv.y*.35+.16,n*.9+vUv.y*.35-.28,e*-1.+1.);
    vec3 vc=uVeilCol*(.8+.35*n);
    c=mix(c,vc,clamp(max(a,smoothstep(.9,1.,uVeil)),0.,1.));
  }
  c+=(h12(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.013;
  gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));
}`;

const FXAA = /* glsl */ `
precision highp float;varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uPx;
void main(){
  vec4 m=texture(tSrc,vUv);
  float a=texture(tSrc,vUv+vec2(-1,-1)*uPx).a,b=texture(tSrc,vUv+vec2(1,-1)*uPx).a,c=texture(tSrc,vUv+vec2(-1,1)*uPx).a,d=texture(tSrc,vUv+vec2(1,1)*uPx).a;
  float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
  if(hi-lo<max(.035,hi*.1)){gl_FragColor=vec4(m.rgb,1.);return;}
  vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d));
  float rd=max((a+b+c+d)*.03125,.0078);float rc=1./(min(abs(dir.x),abs(dir.y))+rd);
  dir=clamp(dir*rc,-8.,8.)*uPx;
  vec3 A=.5*(texture(tSrc,vUv+dir*(1./3.-.5)).rgb+texture(tSrc,vUv+dir*(2./3.-.5)).rgb);
  vec4 B0=texture(tSrc,vUv-dir*.5),B1=texture(tSrc,vUv+dir*.5);
  vec3 B=A*.5+.25*(B0.rgb+B1.rgb);float lb=dot(B,vec3(.299,.587,.114));
  gl_FragColor=vec4(lb<lo||lb>hi?A:B,1.);
}`;

const mat = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
  new ShaderMaterial({ vertexShader: VERT_FS, fragmentShader, uniforms, blending: NoBlending, depthTest: false, depthWrite: false });

const hdr = (samples = 0) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: samples >= 0 && samples !== 0, samples: Math.max(samples, 0) });

export class Post {
  main: WebGLRenderTarget;
  private cloud = hdr();
  private ao = new WebGLRenderTarget(4, 4, { type: UnsignedByteType, depthBuffer: false });
  private comp = hdr();
  private rays = hdr();
  private ldr = new WebGLRenderTarget(4, 4, { type: UnsignedByteType, depthBuffer: false });
  private down: WebGLRenderTarget[] = [];
  private up: WebGLRenderTarget[] = [];
  private mCloud; private mAO; private mComp; private mRays; private mDown; private mUp; private mFinal; private mFx;
  veil = 0;
  veilColor = new Color(1, 1, 1);
  cloudSteps = 64;
  cloudScale = 0.5;
  private cloudsOn = true;
  private size = new Vector2();
  private tmp = new Vector3();

  constructor(private r: WebGLRenderer, private fs: FullScreen, samples: number) {
    this.main = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples });
    this.main.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = NearestFilter;
    for (let i = 0; i < 7; i++) { this.down.push(hdr()); this.up.push(hdr()); }
    for (const t of [this.cloud, this.comp, this.rays, this.ldr, this.ao, ...this.down, ...this.up]) t.texture.minFilter = t.texture.magFilter = LinearFilter;
    this.cloud.texture.minFilter = this.cloud.texture.magFilter = NearestFilter;
    this.ao.texture.minFilter = this.ao.texture.magFilter = NearestFilter;

    const cam = {
      tDepth: { value: this.main.depthTexture }, uInvP: { value: new Matrix4() }, uCamW: { value: new Matrix4() },
      uCam: { value: new Vector3() }, uNF: { value: new Vector2() },
    };
    this.mCloud = mat(CLOUD, {
      ...G, ...cam, uSlab: { value: new Vector2() }, uCover: { value: 1 }, uDens: { value: 0.1 }, uLit: { value: 1 },
      uClear: { value: 50 }, uShade: { value: new Color() }, uSteps: { value: 64 },
    });
    this.mAO = mat(AO, { ...cam, uPx: { value: new Vector2() }, uProj: { value: 1 } });
    this.mComp = mat(COMP, {
      ...G, ...cam, tMain: { value: this.main.texture }, tCloud: { value: this.cloud.texture }, tAO: { value: this.ao.texture },
      uHalf: { value: new Vector2() }, uAO: { value: 0.85 }, uCloudOn: { value: 1 }, uFog: { value: new Vector3() },
    });
    this.mRays = mat(RAYS, { tDepth: cam.tDepth, tHdr: { value: this.comp.texture }, uSun: { value: new Vector2() }, uAsp: { value: 1 } });
    this.mDown = mat(DOWN, { tSrc: { value: null }, uPx: { value: new Vector2() }, uFirst: { value: 0 } });
    this.mUp = mat(UP, { tSrc: { value: null }, tAdd: { value: null }, uPx: { value: new Vector2() }, uMix: { value: 0.6 } });
    this.mFinal = mat(FINAL, {
      uTime: G.uTime, tHdr: { value: this.comp.texture }, tBloom: { value: this.up[0]!.texture }, tRays: { value: this.rays.texture },
      uExp: { value: 1 }, uBloom: { value: 0.1 }, uRays: { value: 0.5 }, uSat: { value: 1 }, uVeil: { value: 0 }, uAsp: { value: 1 },
      uHurt: { value: 0 }, uTint: { value: new Color(1, 1, 1) }, uLift: { value: new Color(0, 0, 0) }, uVeilCol: { value: this.veilColor },
    });
    this.mFx = mat(FXAA, { tSrc: { value: this.ldr.texture }, uPx: { value: new Vector2() } });
  }

  resize(w: number, h: number): void {
    this.size.set(w, h);
    this.main.setSize(w, h);
    this.comp.setSize(w, h);
    this.ldr.setSize(w, h);
    const s = this.cloudScale;
    const cw = Math.max(2, Math.ceil(w * s)), ch = Math.max(2, Math.ceil(h * s));
    this.cloud.setSize(cw, ch);
    this.ao.setSize(cw, ch);
    this.mComp.uniforms.uHalf!.value.set(cw, ch);
    this.mAO.uniforms.uPx!.value.set(1 / cw, 1 / ch);
    this.rays.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    let a = w, b = h;
    for (let i = 0; i < 7; i++) {
      a = Math.max(2, a >> 1); b = Math.max(2, b >> 1);
      this.down[i]!.setSize(a, b); this.up[i]!.setSize(a, b);
    }
    this.mFx.uniforms.uPx!.value.set(1 / w, 1 / h);
    this.mFinal.uniforms.uAsp!.value = this.mRays.uniforms.uAsp!.value = w / h;
  }

  setEnv(cloud: CloudDef | null, fog: FogDef, g: GradeDef): void {
    this.cloudsOn = !!cloud;
    if (cloud) {
      const u = this.mCloud.uniforms;
      u.uSlab!.value.set(cloud.base, cloud.top); u.uCover!.value = cloud.cover; u.uDens!.value = cloud.density;
      u.uLit!.value = cloud.lit; u.uShade!.value.set(cloud.shade); u.uClear!.value = cloud.clear;
    }
    this.mComp.uniforms.uFog!.value.set(fog.density, fog.falloff, fog.ref);
    const f = this.mFinal.uniforms;
    f.uExp!.value = g.exposure; f.uBloom!.value = g.bloom; f.uSat!.value = g.sat;
    this.raysAmt = g.rays;
    f.uTint!.value.set(g.tint).convertLinearToSRGB(); f.uLift!.value.set(g.lift).convertLinearToSRGB();
  }
  private raysAmt = 0.5;

  render(scene: Scene, cam: PerspectiveCamera): void {
    const { r, fs, size } = this;
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    const cu = this.mComp.uniforms;
    cu.uInvP!.value.copy(cam.projectionMatrixInverse); cu.uCamW!.value.copy(cam.matrixWorld);
    cu.uCam!.value.setFromMatrixPosition(cam.matrixWorld); cu.uNF!.value.set(cam.near, cam.far);

    this.mAO.uniforms.uProj!.value = cam.projectionMatrix.elements[0]! * 0.5;
    fs.render(r, this.mAO, this.ao);
    cu.uCloudOn!.value = this.cloudsOn ? 1 : 0;
    if (this.cloudsOn) { this.mCloud.uniforms.uSteps!.value = this.cloudSteps; fs.render(r, this.mCloud, this.cloud); }
    fs.render(r, this.mComp, this.comp);

    // güneş ekranda mı
    const v = this.tmp.copy(G.uSunDir.value).multiplyScalar(1000).add(cu.uCam!.value).project(cam);
    const fwd = -(cam.matrixWorld.elements[8]! * G.uSunDir.value.x + cam.matrixWorld.elements[9]! * G.uSunDir.value.y + cam.matrixWorld.elements[10]! * G.uSunDir.value.z);
    const off = Math.max(Math.abs(v.x), Math.abs(v.y));
    const amt = fwd > 0 ? this.raysAmt * Math.max(0, Math.min(1, (1.7 - off) / 0.8)) : 0;
    this.mFinal.uniforms.uRays!.value = amt;
    if (amt > 0) { this.mRays.uniforms.uSun!.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); fs.render(r, this.mRays, this.rays); }

    let src = this.comp, w = size.x, h = size.y;
    this.down.forEach((d, i) => {
      const u = this.mDown.uniforms;
      u.tSrc!.value = src.texture; u.uPx!.value.set(1 / w, 1 / h); u.uFirst!.value = i ? 0 : 1;
      fs.render(r, this.mDown, d);
      src = d; w = d.width; h = d.height;
    });
    for (let i = 5; i >= 0; i--) {
      const u = this.mUp.uniforms, s = i === 5 ? this.down[6]! : this.up[i + 1]!;
      u.tSrc!.value = s.texture; u.tAdd!.value = this.down[i]!.texture; u.uPx!.value.set(1 / s.width, 1 / s.height);
      fs.render(r, this.mUp, this.up[i]!);
    }
    this.mFinal.uniforms.uVeil!.value = this.veil;
    fs.render(r, this.mFinal, this.ldr);
    fs.render(r, this.mFx, null);
  }
}
