/** Paylaşılan GLSL parçaları ve tüm sahnelerin ortak uniform'ları. */
import { Color, Vector2, Vector3, type Texture, type Data3DTexture } from 'three';

export const G = {
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(0, 1, 0) },
  uSunCol: { value: new Color(1, 1, 1) },
  uZenith: { value: new Color() },
  uHorizon: { value: new Color() },
  uHaze: { value: new Color() },
  uGlow: { value: new Color() },
  uSkyFall: { value: 4 },
  uStars: { value: 0 },
  uCirrus: { value: 0.5 },
  uMoon: { value: 0 },
  uWind: { value: new Vector2(3, 1) },
  uDetail: { value: null as Texture | null },
  uVol: { value: null as Data3DTexture | Texture | null },
};

export const HASH = /* glsl */ `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;

export const SKY = /* glsl */ `
uniform vec3 uSunDir,uSunCol,uZenith,uHorizon,uHaze,uGlow;
uniform float uSkyFall,uStars,uCirrus,uTime,uMoon;
vec3 skyBase(vec3 d){
  float mu=max(dot(d,uSunDir),0.);
  float h=max(d.y,0.);
  vec3 c=mix(uHorizon,uZenith,1.-exp(-h*uSkyFall));
  float band=exp(-h*5.);
  c+=uGlow*(pow(mu,3.)*.28*band+pow(mu,18.)*.45+pow(mu,160.)*1.3);
  return mix(c,mix(uHaze,uHorizon,.35)+uGlow*pow(mu,6.)*.25,smoothstep(.015,-.14,d.y));
}
`;

export const SKY_FULL = /* glsl */ `
vec3 skyFull(vec3 d){
  vec3 c=skyBase(d);
  float mu=max(dot(d,uSunDir),0.);
  if(d.y>.0){
    if(uStars>0.){
      vec3 q=d*210.;vec3 id=floor(q);vec3 r=h33(id);
      float s=step(.988,r.x)*smoothstep(.42,.0,length(fract(q)-.5-(r-.5)*.4));
      float tw=.6+.4*sin(uTime*(1.+r.y*3.)+r.z*40.);
      c+=mix(vec3(.6,.75,1.),vec3(1.,.85,.65),r.z)*s*tw*uStars*(.5+3.*pow(r.y,5.))*smoothstep(.0,.25,d.y);
      vec2 mw=vec2(dot(d,normalize(vec3(.5,.35,-.8))),dot(d,normalize(vec3(.75,-.5,.2))));
      float band=exp(-mw.y*mw.y*18.);
      c+=band*pow(fbm2(d.xz*5.+d.y*4.),2.2)*uStars*vec3(.16,.17,.32)*smoothstep(.0,.4,d.y);
    }
    vec2 p=d.xz/(d.y+.09);
    p=p*.55+uTime*vec2(.004,.0015);
    float w=fbm2(p*.9+3.);
    float a=fbm2(vec2(p.x*.55+w*1.6,p.y*1.9+w*1.1));
    float b=fbm2(p*vec2(2.2,5.)+w*3.);
    float ci=smoothstep(.46,.86,a*.78+b*.3)*smoothstep(.0,.2,d.y)*uCirrus;
    vec3 cc=mix(uHorizon*1.15+uZenith*.25,uSunCol*.33,.45)+uGlow*pow(mu,5.)*1.6;
    c=mix(c,cc,ci*.8);
  }
  return c;
}
vec3 sunDisc(vec3 d){
  float mu=dot(d,uSunDir);
  float r=uMoon>.5?.99955:.99985;
  float s=smoothstep(r,r+.00012,mu);
  if(uMoon>.5){
    vec3 t=normalize(cross(vec3(0,1,0),uSunDir));vec3 b=cross(uSunDir,t);
    vec2 m=vec2(dot(d,t),dot(d,b))/.03;
    float cr=fbm2(m*3.+4.);
    return vec3(1.,.96,.88)*s*(5.+6.*cr);
  }
  return uSunCol*s*22.;
}
`;

export const VERT_FS = /* glsl */ `
varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
