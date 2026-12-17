import {organism} from "./organism.tsx";
import {code,type Genome} from "./mutant.ts";
import { flowerCell } from "./botanical.ts";
import * as T from "three";
import type { PlantFx } from "./plant-anatomy.ts";

// Eye centers and radii in 160-unit sprite cells, measured from the top left.
// Each lid uses its species' face pigment rather than flattening the portrait.
const eyelids = [
  [93, 73, 12, 8, 119, 69, 5, 8, 0xff8035],
  [254, 65, 12, 7, 282, 61, 5, 7, 0xb6dafa],
  [418, 64, 13, 8, 445, 59, 5, 7, 0xe6ed41],
  [575, 63, 10, 6, 600, 61, 5, 6, 0xc99154],
  [737, 83, 12, 7, 760, 82, 4, 6, 0xd387d6],
  [885, 67, 11, 9, 911, 62, 5, 8, 0xffce62],
  [96, 201, 12, 6, 123, 198, 4, 5, 0xb3d744],
  [251, 227, 11, 7, 278, 222, 5, 7, 0xfca6d7],
  [430, 240, 11, 8, 454, 236, 4, 7, 0xa34aaf],
  [587, 228, 12, 8, 608, 220, 4, 5, 0xf98733],
  [746, 240, 11, 8, 770, 237, 4, 7, 0x8fe2dd],
  [900, 243, 13, 9, 926, 237, 5, 9, 0xff8121],
  [92, 401, 10, 6, 112, 398, 4, 6, 0xc7df47],
  [259, 403, 12, 8, 283, 400, 4, 7, 0xd1d6ff],
  [421, 404, 11, 8, 444, 400, 4, 7, 0xc5df51],
  [584, 399, 11, 8, 607, 395, 4, 7, 0xe0ee48],
  [741, 393, 10, 7, 763, 389, 4, 6, 0xd39958],
  [894, 396, 12, 7, 917, 391, 4, 7, 0x9aa8ef],
  [109, 553, 12, 8, 133, 549, 4, 7, 0xf36fa1],
  [262, 551, 12, 8, 286, 546, 4, 7, 0xcb89f2],
  [416, 555, 12, 8, 438, 551, 4, 7, 0xffcb67],
  [580, 554, 12, 8, 604, 550, 4, 7, 0xda8ded],
].map(([a, b, c, d, e, f, g, h, color]) => ({
  left: new T.Vector4(a % 160, b % 160, c, d),
  right: new T.Vector4(e % 160, f % 160, g, h),
  color: new T.Color(color),
}));

// The card grid and the battlefield share the same row-major seed order.
export function blooms(scene: T.Scene) {

  let custom:T.CanvasTexture|undefined,signature=""
  const hybrids = new T.TextureLoader().load("./bloom/hybrids.webp");
  hybrids.colorSpace = T.SRGBColorSpace;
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
        leftEye: { value: null },
        rightEye: { value: null },
        pigment: { value: null },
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
 tex=cell.x==9.?uv:(vec2(cell.x<0.?-cell.x-1.:cell.x,cell.y)+clamp(uv,.006,.994))/(cell.x<0.?vec2(3.,2.):vec2(6.,4.));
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
 uniform vec4 leftEye, rightEye;
 uniform vec3 pigment;
 void closeEye(inout vec3 rgb, vec4 eye){
 vec2 p=(vec2(local.x,1.-local.y)*160.-eye.xy)/eye.zw;
 float rim=1.-smoothstep(.92,1.14,length(p));
 float edge=mix(-1.3,.24,light.w)-.34*p.x*p.x;
 float lid=1.-smoothstep(edge-.08,edge+.08,p.y);
 float lash=1.-smoothstep(.11,.31,abs(p.y-edge));
 vec3 skin=pigment*(.78-.32*p.y);
 rgb=mix(rgb,mix(skin,vec3(.035,.009,.018),lash),rim*max(max(lid,lash),smoothstep(.65,1.,light.w)));
 }
 void main(){
 vec4 ink=texture2D(atlas,tex);
 float id=light.x,t=light.y;
 if(light.w>0.){closeEye(ink.rgb,leftEye);closeEye(ink.rgb,rightEye);}
 if(id==22.) ink.rgb=vec3(ink.b*.74,ink.r,ink.g);
 if(id==23.) ink.rgb=vec3(ink.g,ink.r*.7,ink.b);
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
      fx: PlantFx & { genes?:Genome|undefined;variant?: number } = {},
    ) {
      const sprite = pool[used] ?? (pool[used] = create());
      used++;
      sprite.visible = true;
      const scale = u * (0.99 + Math.min(5, growth) * 0.009);
      sprite.position.set(x, y - 0.04 * scale, z);
      sprite.scale.setScalar(scale);
      const uniforms = sprite.material.uniforms;
      const tile = flowerCell(i);
      const variant = hybrids.image ? (fx.variant ?? -1) : -1;
      uniforms.atlas!.value = variant >= 0 ? hybrids : map;
      if (variant >= 0) uniforms.cell!.value.set(-1 - (variant % 3), 1 - Math.floor(variant / 3));
      else uniforms.cell!.value.set(tile % 6, 3 - Math.floor(tile / 6));
      if(i===24&&fx.genes){
        const key=code(fx.genes)
        if(signature!==key){
          signature=key;custom?.dispose();custom=undefined
          void organism(fx.genes).then(img=>{if(signature===key){custom=new T.CanvasTexture(img);custom.colorSpace=T.SRGBColorSpace}})
        }
        if(!custom){sprite.visible=false;return}
        uniforms.atlas!.value=custom;uniforms.cell!.value.set(9,0)
      }
      const phase = t * (2.1 + (i % 5) * 0.17) + x * 5 + i + z;
      const progress = kick;
      uniforms.motion!.value.set(phase, fx.hurt ?? 0, Math.sin(Math.PI * progress), fx.fade ?? 0);
      const eyes = eyelids[tile]??eyelids[0]!;
      uniforms.leftEye!.value = eyes.left;
      uniforms.rightEye!.value = eyes.right;
      uniforms.pigment!.value = eyes.color;
      const offset = Math.abs(Math.sin(x * 12.9898 + z * 3.7 + i * 8.3));
      const elapsed = (t + offset * 3.1) % (3.4 + offset * 1.6);
      const blink = Math.max(0, Math.min(1, elapsed / 0.075, (0.23 - elapsed) / 0.11));
      uniforms.light!.value.set(i, t + x + z, 0.025 * rank, variant >= 0 || i===24 ? 0 : blink);
    },
  };
}
