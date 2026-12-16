import * as T from "three";
import type { PlantFx } from "./plant-anatomy.ts";

// The card grid and the battlefield share the same row-major seed order.
export function blooms(scene: T.Scene) {
  const map = new T.TextureLoader().load("./bloom/plants.webp");
  map.colorSpace = T.SRGBColorSpace;
  const sheet = new T.PlaneGeometry(1, 1, 12, 16);
  const pool: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = [];
  let used = 0;
  function create() {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        atlas: { value: map },
        cell: { value: new T.Vector2() },
        motion: { value: new T.Vector4() },
        light: { value: new T.Vector4() },
      },
      vertexShader: `
 uniform vec2 cell;
 uniform vec4 motion;
 varying vec2 local;
 varying vec2 tex;
 void main(){
 local=uv;
 tex=(cell+clamp(uv,.006,.994))/vec2(6.,4.);
 float phase=motion.x, hit=motion.y, shot=motion.z, fade=motion.w;
 vec3 p=position;
 p.y+=.5;
 float crown=smoothstep(.1,.65,uv.y);
 float leaf=(1.-smoothstep(.12,.31,uv.y))*abs(p.x);
 p.y+=leaf*(.07*sin(phase*1.6+p.x*4.)+.1*shot);
 p.y*=1.+.028*sin(phase)-.09*hit-.065*shot-.65*fade;
 p.x+=crown*(.025*sin(phase+.7)+.055*hit*sin(hit*12.)-.095*shot-.32*fade);
 p.x*=1.+.05*shot-.014*sin(phase);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `
 uniform sampler2D atlas;
 uniform vec4 light;
 uniform vec4 motion;
 varying vec2 local;
 varying vec2 tex;
 void main(){
 vec4 ink=texture2D(atlas,tex);
 float id=light.x,t=light.y;
 ink.rgb*=1.+light.z+.35*motion.z;
 ink.rgb=mix(ink.rgb,vec3(1.,.24,.09),motion.y*.48);
 if(id==2.) ink.rgb+=vec3(.35,.38,.04)*pow(max(0.,sin(t*8.-local.y*5.)),5.)*ink.g;
 if(id==1.||id==7.||id==0.||id==5.){
 for(int j=0;j<6;j++){
 float n=float(j), age=fract(t*.52+n*.373);
 vec2 d=abs(local-vec2(.5+.44*sin(n*4.+age*1.3),id==1.?1.-age:age));
 float sparkle=(1.-smoothstep(.004,.027,min(d.x+d.y*2.,d.y+d.x*2.)))*sin(age*3.14159);
 ink.rgb=mix(ink.rgb,id==1.?vec3(.68,.96,1.):vec3(1.,.86,.4),sparkle);
 ink.a=max(ink.a,sparkle);
 }
 }
 gl_FragColor=vec4(ink.rgb,ink.a*(1.-motion.w));
 #include <colorspace_fragment>
 }`,
    });
    const sprite = new T.Mesh(sheet, material);
    scene.add(sprite);
    return sprite;
  }
  return {
    reset() {
      for (let i = 0; i < used; i++) pool[i].visible = false;
      used = 0;
    },
    plant(
      i: number,
      x: number,
      y: number,
      z: number,
      t: number,
      kick: number,
      u: number,
      growth = 0,
      rank = 0,
      fx: PlantFx = {},
    ) {
      const sprite = pool[used] ?? (pool[used] = create());
      used++;
      sprite.visible = true;
      const scale = u * (0.99 + Math.min(5, growth) * 0.009);
      sprite.position.set(x, y - 0.04 * scale, z);
      sprite.scale.setScalar(scale);
      const uniforms = sprite.material.uniforms;
      uniforms.cell!.value.set(i % 6, 3 - Math.floor(i / 6));
      const phase = t * (2.1 + (i % 5) * 0.17) + x * 5 + i + z;
      const progress = kick;
      uniforms.motion!.value.set(phase, fx.hurt ?? 0, Math.sin(Math.PI * progress), fx.fade ?? 0);
      uniforms.light!.value.set(i, t + x + z, 0.025 * rank, 0);
    },
  };
}
