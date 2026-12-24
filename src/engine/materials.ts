import {
  BackSide, Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, ShaderMaterial, Vector2, Vector3, type MeshPhysicalMaterialParameters,
} from 'three';
import { G, HASH, SKY, SKY_FULL } from './glsl';

export interface SurfaceOpts extends MeshPhysicalMaterialParameters {
  /** detay dokusunun metre başına tekrarı */
  scale?: number;
  bump?: number;
  /** taban, çatlak, tane ağırlıkları */
  mix?: [number, number, number];
  /** detay uzayını esnet (ahşap damarı için) */
  stretch?: [number, number, number];
  /** albedo'nun koyu ucu */
  dark?: string;
  variance?: number;
  strata?: { color: string; freq: number; amount: number };
  /** yukarı bakan yüzeylere örtü: kar, çimen, yosun */
  cover?: { color: string; color2: string; min: number; max: number; rough: number };
  brick?: [number, number];
  /** aşağı indikçe karart */
  fadeY?: [number, number];
  physical?: boolean;
}

/** Dokusuz, triplanar, prosedürel PBR yüzey. */
export function surface(o: SurfaceOpts): MeshStandardMaterial {
  const { scale = 0.25, bump = 0.05, mix = [0.6, 0.4, 0.1], stretch = [1, 1, 1], dark, variance = 0.6, strata, cover, brick, fadeY, physical, ...std } = o;
  const m = physical ? new MeshPhysicalMaterial(std) : new MeshStandardMaterial(std);
  const u: Record<string, { value: unknown }> = {
    uDetail: G.uDetail,
    uDs: { value: scale }, uBump: { value: bump }, uMix: { value: new Vector3(...mix) }, uStr: { value: new Vector3(...stretch) },
    uDark: { value: new Color(dark ?? '#000') }, uVar: { value: variance },
    uStrC: { value: new Color(strata?.color ?? '#000') }, uStrP: { value: new Vector2(strata?.freq ?? 0, strata?.amount ?? 0) },
    uCovA: { value: new Color(cover?.color ?? '#000') }, uCovB: { value: new Color(cover?.color2 ?? '#000') },
    uCovP: { value: new Vector3(cover?.min ?? 0, cover?.max ?? 1, cover?.rough ?? 1) },
    uBrick: { value: new Vector2(...(brick ?? [1, 1])) }, uFade: { value: new Vector2(...(fadeY ?? [0, -1])) },
  };
  m.defines = { ...m.defines };
  if (strata) m.defines.D_STRATA = '';
  if (cover) m.defines.D_COVER = '';
  if (brick) m.defines.D_BRICK = '';
  if (fadeY) m.defines.D_FADE = '';
  if (dark) m.defines.D_DARK = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vDP;varying vec3 vDN;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vDP=position;vDN=normal;
#ifdef USE_INSTANCING
 vDP*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vDP+=fract(vec3(float(gl_InstanceID))*vec3(.731,.377,.519))*37.;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDP;varying vec3 vDN;
uniform sampler2D uDetail;uniform float uDs,uBump,uVar;uniform vec3 uMix,uStr,uDark,uStrC,uCovA,uCovB,uCovP;uniform vec2 uStrP,uBrick,uFade;
vec4 dTri(vec3 p,vec3 w){return texture2D(uDetail,p.zy)*w.x+texture2D(uDetail,p.xz)*w.y+texture2D(uDetail,p.xy)*w.z;}
float dBrick(vec3 p,vec3 w,out float id){
  vec2 q=(w.y>w.x&&w.y>w.z)?p.xz:(w.x>w.z?p.zy:p.xy);q/=uBrick;q.x+=.5*mod(floor(q.y),2.);
  vec2 f=fract(q);id=fract(sin(dot(floor(q),vec2(12.99,78.23)))*43758.5);
  vec2 e=min(f,1.-f)*uBrick;return smoothstep(.0,.045,min(e.x,e.y));}
float dH(vec3 p,vec3 w){vec3 q=p*uDs*uStr;vec4 a=dTri(q,w),b=dTri(q*4.7+.31,w);
  float h=dot(a.rgb,uMix)+dot(b.rgb,uMix)*.22;
#ifdef D_BRICK
  float id;h=h*.5+dBrick(p,w,id)*(.8+.25*id);
#endif
  return h;}
vec3 dBump(vec3 sp,vec3 sn,vec2 dh,float fd){vec3 sx=dFdx(sp),sy=dFdy(sp);vec3 r1=cross(sy,sn),r2=cross(sn,sx);float det=dot(sx,r1)*fd;
  vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*sn-g);}
vec4 dA;float dCov=0.;vec3 dW;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ dW=pow(abs(normalize(vDN)),vec3(5.));dW/=dW.x+dW.y+dW.z;
  dA=dTri(vDP*uDs*uStr,dW);vec4 dB=dTri(vDP*uDs*uStr*.19+.7,dW);
  float v=clamp(dot(dA.rgb,uMix)/(uMix.x+uMix.y+uMix.z)*.65+dB.r*.25+dB.a*.35-.1,0.,1.);
#ifdef D_DARK
  diffuseColor.rgb=mix(uDark,diffuseColor.rgb,mix(1.,smoothstep(.15,.75,v),uVar));
#else
  diffuseColor.rgb*=mix(1.,.35+1.2*v,uVar);
#endif
#ifdef D_STRATA
  float sy=vDP.y+dB.a*5.+dA.r*1.2;float sb=texture2D(uDetail,vec2(sy*uStrP.x*.021,.37)).r+.35*texture2D(uDetail,vec2(sy*uStrP.x*.11,.71)).r;
  diffuseColor.rgb=mix(diffuseColor.rgb,uStrC*(.55+.9*v),smoothstep(.55,.95,sb)*uStrP.y);
#endif
#ifdef D_BRICK
  float bid;float bk=dBrick(vDP,dW,bid);diffuseColor.rgb*=mix(.45,1.,bk)*(.78+.44*bid);
#endif
#ifdef D_COVER
  vec3 wn=inverseTransformDirection(normalize(vNormal),viewMatrix);
  dCov=smoothstep(uCovP.x,uCovP.y,wn.y+(dA.r-.5)*.55+(dB.r-.5)*.5-(1.-dA.g)*.05);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(uCovA,uCovB,clamp(dB.a*1.1+dA.b*.5-.35,0.,1.)),dCov);
#endif
#ifdef D_FADE
  diffuseColor.rgb*=mix(.35,1.,smoothstep(uFade.y,uFade.x,vDP.y));
#endif
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor*(1.18-.36*dA.r-.12*dA.b),.03,1.);
#ifdef D_COVER
roughnessFactor=mix(roughnessFactor,uCovP.z,dCov);
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float h0=dH(vDP,dW);vec2 dh=vec2(dH(vDP+dFdx(vDP),dW)-h0,dH(vDP+dFdy(vDP),dW)-h0)*uBump*(1.-.75*dCov);
  normal=dBump(-vViewPosition,normal,dh,faceDirection); }`);
  };
  m.customProgramCacheKey = () => 'surf' + Object.keys(m.defines ?? {}).join();
  return m;
}

export const metal = (color: string, roughness = 0.3, scale = 0.6): MeshStandardMaterial =>
  surface({ color, metalness: 1, roughness, scale, bump: 0.002, variance: 0.18, mix: [0.5, 0.2, 0.4] });

export const wood = (color: string, dark: string, axis: 'x' | 'y' | 'z' = 'x'): MeshStandardMaterial =>
  surface({
    color, dark, roughness: 0.82, scale: 0.9, bump: 0.018, variance: 0.95, mix: [0.45, 0.75, 0.25],
    stretch: axis === 'x' ? [0.09, 1.3, 1.3] : axis === 'y' ? [1.3, 0.09, 1.3] : [1.3, 1.3, 0.09],
  });

export function glow(color: string, power: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: power, roughness: 0.4 });
}

export function skyMaterial(disc: boolean): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: { ...G }, toneMapped: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `precision highp float;varying vec3 vD;${HASH}${SKY}${SKY_FULL}
void main(){vec3 d=normalize(vD);vec3 c=skyFull(d);${disc ? 'c+=sunDisc(d);' : 'c=min(c,vec3(6.));'}gl_FragColor=vec4(c,1.);}`,
  });
}

/** Rüzgarda sallanan çimen/kumaş için köşe hareketi eklenmiş malzeme. */
export function swaying(params: MeshPhysicalMaterialParameters, body: string, key: string): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ side: DoubleSide, ...params });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = G.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
