/** Doku dosyası yok: yüzey detayı ve hacimsel bulut gürültüsü açılışta GPU'da pişiriliyor. */
import {
  FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NoBlending, RepeatWrapping, RGBAFormat, ShaderMaterial,
  UnsignedByteType, WebGL3DRenderTarget, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { FullScreen } from './fullscreen';
import { G, VERT_FS } from './glsl';

const PERIODIC = /* glsl */ `
precision highp float;varying vec2 vUv;
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
vec3 hh(ivec3 p){uint n=pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z))));uint a=pcg(n),b=pcg(a),c=pcg(b);return vec3(a,b,c)/4294967295.;}
ivec3 md(ivec3 p,int m){return ((p%m)+m)%m;}
float gn(vec3 p,int m){ivec3 i=ivec3(floor(p));vec3 f=fract(p);vec3 u=f*f*f*(f*(f*6.-15.)+10.);
 float r=0.;for(int k=0;k<8;k++){ivec3 o=ivec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=normalize(hh(md(i+o,m))*2.-1.+1e-4);
 vec3 w=mix(1.-u,u,vec3(o));r+=w.x*w.y*w.z*dot(g,f-vec3(o));}return r*1.5;}
float wo(vec3 p,int m){ivec3 i=ivec3(floor(p));vec3 f=fract(p);float d=9.;
 for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ivec3 o=ivec3(x,y,z);vec3 q=vec3(o)+hh(md(i+o,m))-f;d=min(d,dot(q,q));}
 return clamp(1.-sqrt(d),0.,1.);}
`;

const DETAIL = PERIODIC + /* glsl */ `
float f(vec2 u,int p,int o,float z){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*gn(vec3(u*float(p),z),p);p*=2;a*=.5;}return s;}
void main(){
 vec2 u=vUv;
 float base=f(u,5,7,.5)*.9+.5;
 vec2 wu=u+vec2(f(u,4,4,3.5),f(u,4,4,7.5))*.06;
 float r=0.,a=.55;int p=4;for(int i=0;i<6;i++){float n=1.-abs(gn(vec3(wu*float(p),11.5),p))*2.2;r+=a*n*n;a*=.5;p*=2;}
 float grain=f(u,64,4,5.5)*.9+.5;
 float stain=f(u+f(u,3,3,9.5)*.12,3,5,1.5)*1.1+.5;
 gl_FragColor=vec4(base,r,grain,stain);
}`;

const VOLUME = PERIODIC + /* glsl */ `
uniform float uZ;
void main(){
 vec3 p=vec3(vUv,uZ);
 float per=0.,a=.55;int m=4;for(int i=0;i<4;i++){per+=a*gn(p*float(m),m);m*=2;a*=.5;}
 float w=wo(p*4.,4)*.6+wo(p*8.,8)*.27+wo(p*16.,16)*.13;
 float d=wo(p*10.,10)*.6+wo(p*20.,20)*.28+wo(p*40.,40)*.12;
 float low=gn(p*2.+.3,2)*.65+gn(p*5.,5)*.35+.5;
 gl_FragColor=vec4(clamp(mix(w,per+.5,.38),0.,1.),d,low,1.);
}`;

export function bakeTextures(renderer: WebGLRenderer, fs: FullScreen, volSize: number): void {
  const rt = new WebGLRenderTarget(1024, 1024, {
    type: HalfFloatType, format: RGBAFormat, depthBuffer: false,
    wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8,
  });
  const m = new ShaderMaterial({ vertexShader: VERT_FS, fragmentShader: DETAIL, blending: NoBlending, depthTest: false });
  fs.render(renderer, m, rt);
  G.uDetail.value = rt.texture;

  const vol = new WebGL3DRenderTarget(volSize, volSize, volSize, { type: UnsignedByteType, format: RGBAFormat, depthBuffer: false });
  vol.texture.minFilter = vol.texture.magFilter = LinearFilter;
  vol.texture.wrapS = vol.texture.wrapT = vol.texture.wrapR = RepeatWrapping;
  const v = new ShaderMaterial({ vertexShader: VERT_FS, fragmentShader: VOLUME, uniforms: { uZ: { value: 0 } }, blending: NoBlending, depthTest: false });
  for (let i = 0; i < volSize; i++) {
    v.uniforms.uZ!.value = (i + 0.5) / volSize;
    fs.render(renderer, v, vol, i);
  }
  G.uVol.value = vol.texture;
  m.dispose();
  v.dispose();
}
export const DEPTH_TYPE = FloatType;
