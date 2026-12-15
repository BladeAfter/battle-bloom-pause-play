import React from "react";
const titles=['Jardim dos Sobreviventes','Bosque da Meia-Noite','Serra Congelada'];
export function Campaign({level,stage,onChoose}:{level:number;stage:number;onChoose:(i:number)=>void}) {
 const surface=React.useRef<HTMLDivElement>(null);
 const plane=React.useRef<HTMLDivElement>(null);
 const state=React.useRef({z:1,x:0,y:0});
 const pointers=React.useRef(new Map<number,{x:number;y:number}>());
 const pinch=React.useRef(0);
 function update(z:number,px:number,py:number) {
  const old=state.current;const next=Math.max(1,Math.min(2.4,z));const k=next/old.z;
  const w=surface.current?.clientWidth??0,h=surface.current?.clientHeight??0;
  state.current={z:next,x:Math.max(w*(1-next),Math.min(0,px-(px-old.x)*k)),y:Math.max(h*(1-next),Math.min(0,py-(py-old.y)*k))};
  const s=state.current;if(plane.current)plane.current.style.transform=`translate(${s.x}px,${s.y}px) scale(${s.z})`;
 }
 React.useEffect(()=>{
  const el=surface.current;if(!el)return;
  const wheel=(e:WheelEvent)=>{e.preventDefault();const r=el.getBoundingClientRect();update(state.current.z*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)*.0015),e.clientX-r.left,e.clientY-r.top)};
  el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);
 },[]);
 return <div className="campaign-board">
  <div className="map-surface" ref={surface} onPointerDown={e=>{if((e.target as HTMLElement).closest('button'))return;pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});e.currentTarget.setPointerCapture(e.pointerId);pinch.current=0}} onPointerMove={e=>{const previous=pointers.current.get(e.pointerId);if(!previous)return;pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const list=[...pointers.current.values()];if(list.length===2){const a=list[0]!,b=list[1]!,d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch.current){const r=e.currentTarget.getBoundingClientRect();update(state.current.z*d/pinch.current,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top)}pinch.current=d}else if(state.current.z>1){const s=state.current;s.x+=e.clientX-previous.x;s.y+=e.clientY-previous.y;update(s.z,0,0)}}} onPointerUp={e=>{pointers.current.delete(e.pointerId);pinch.current=0}} onPointerCancel={e=>{pointers.current.delete(e.pointerId);pinch.current=0}}>
   <div className="map-plane" ref={plane}><img src="CAMPAIGN_URL" alt="Trilha do jardim até a floresta noturna e as montanhas geladas" width="1104" height="1472" loading="lazy" decoding="async"/>{titles.map((title,i)=><button key={title} className={`map-node node-${i} ${i>level?'locked':''} ${i===stage?'selected':''}`} disabled={i>level} onClick={()=>onChoose(i)} aria-label={`${title}${i>level?' — bloqueado':''}`}><b>{i>level?'◇':i+1}</b><span>{title}<small>{i>level?'Vença o território anterior':i===stage?'TERRITÓRIO SELECIONADO':'+2 DNA por vitória'}</small></span></button>)}</div>
  </div>
  <div className="map-tools"><button aria-label="Diminuir mapa" onClick={()=>update(state.current.z/1.2,(surface.current?.clientWidth??0)/2,(surface.current?.clientHeight??0)/2)}>−</button><span>Explore a trilha</span><button aria-label="Ampliar mapa" onClick={()=>update(state.current.z*1.2,(surface.current?.clientWidth??0)/2,(surface.current?.clientHeight??0)/2)}>+</button></div>
 </div>;
}
