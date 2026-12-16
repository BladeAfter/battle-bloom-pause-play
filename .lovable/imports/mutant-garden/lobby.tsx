import React from "react";
const paths = {
  profile: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10M3 22v-3Q3 14 12 14T21 19v3Z",
  lab: "M8 2h8M10 2v7L3 20q0 2 2 2h14q2 0 2-2L14 9V2M7 14h10M10 18h1",
  friends: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2Q2 14 9 14T16 19v2H2M16 4a4 4 0 0 1 0 8M18 15q5 0 4 6h-3",
  map: "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15",
  leaf: "M3 22Q4 16 14 10M6 17Q-1 5 21 3Q23 24 6 17Z",
  gear: "M9 2h6l.5 3 2 1L21 5l2 5-3 2v2l2 2-3 5-3-1-2 2H9l-1-3-4 1-2-5 2-2v-2L1 9l3-5 3 1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  dna: "M4 2C4 14 20 10 20 22M20 2C20 14 4 10 4 22M5 5h14M5 19h14M8 8h8M8 16h8",
  play: "M6 3L21 12 6 21Z",
};
export function Icon({id}:{id:keyof typeof paths}) {
 return <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" fill={id==='play'?'currentColor':'none'}><path d={paths[id]}/></svg>;
}
export function Art({id}:{id:number}) {
 return <span aria-hidden="true" className="game-art" style={{backgroundPosition:`${(id%4)*100/3}% ${Math.floor(id/4)*50}%`}}/>;
}
export function Lobby({go,name,dna,income,stage,title,low,level,wins,account,coins,crystals}:{go:(v:string)=>void;name:string;dna:number;income:number;stage:number;title:string;low:boolean;level:number;wins:number;account:boolean;coins:number;crystals:number}) {
 const [motion,setMotion]=React.useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [greeting,setGreeting]=React.useState(false);
 return <main className={`lobby premium-lobby ${motion&&!low?'world-moving':'world-still'}`}>
  <img className="world-picture" src="WORLD_URL" width="1672" height="941" fetchPriority="high" alt=""/>
  <div className="world-shade"/>
  <div className="sunbeam"/>
  {motion&&!low&&<div className="pollen" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{left:((i*47)%100)+'%',animationDelay:-i*1.21+'s',animationDuration:5+i%6+'s'}}/>)}</div>}
  <div className="status premium-status">
   <button className="user" onClick={()=>go('profile')} aria-label="Meu perfil"><span className="face"/><div><b>{name}</b><small>Fase {level+1} · {wins} vitórias</small><span className="profile-track"><i style={{width:`${Math.min(100,(level%10+1)*10)}%`}}/></span></div></button>
   <div className="resources"><button className={`resource ${account?'':'unconfigured'}`} onClick={()=>go('store')} aria-label="Biomoedas"><Art id={8}/><b>{account?coins.toLocaleString('pt-BR'):'—'}</b><small>BIOMOEDAS</small></button><button className="resource" onClick={()=>go('green')} aria-label={`${dna} DNA`}><Art id={9}/><b>{dna}</b><small>DNA</small></button><button className={`resource ${account?'':'unconfigured'}`} onClick={()=>go('store')} aria-label="Cristais de Mutação"><Art id={10}/><b>{account?crystals:'—'}</b><small>CRISTAIS</small></button></div>
   <button className="settings-orb" aria-label="Ajustes" onClick={()=>go('settings')}><Art id={11}/></button>
   <button className="account-entry" onClick={()=>go('account')}>{account?'LABORATÓRIO':'ENTRAR'}</button>
  </div>
  <div className="world-title"><small>THE LAST HARVEST</small><div>MUTANT <em>GARDEN</em></div><span>Um jardim. Uma última esperança.</span></div>
  <nav className="side-menu side-left" aria-label="Exploração">{[[0,'Loja','store'],[1,'Campanha','campaign'],[2,'Missões','missions'],[3,'Eventos','events']].map(([id,label,target])=><button key={String(target)} className="world-shortcut" onClick={()=>go(String(target))}><Art id={Number(id)}/><span>{String(label)}</span></button>)}</nav>
  <div className="guardian-stage"><button className={`guardian-touch ${greeting?'guardian-greeting':''}`} onClick={()=>setGreeting(!greeting)} aria-label="Cumprimentar Brasa"><img src="GUARDIAN_URL" width="1349" height="1166" alt="Brasa, guardião do jardim" fetchPriority="high"/></button>{greeting&&<div className="guardian-speech">O jardim conta com você!</div>}<span className="guardian-name">BRASA <small>GUARDIÃO DO JARDIM</small></span></div>
  <nav className="side-menu side-right" aria-label="Seu jardim">{[[4,'Laboratório','lab'],[5,'Estufa','green'],[6,'Amigos','friends'],[7,'Convites','invites']].map(([id,label,target])=><button key={String(target)} className="world-shortcut" onClick={()=>go(String(target))}><Art id={Number(id)}/><span>{String(label)}</span>{target==='green'&&income>0&&<sup>{income}</sup>}</button>)}</nav>
  <div className="launch premium-launch"><button onClick={()=>go('campaign')} className="chapter-select"><small>CAMPANHA · FASE {stage+1} · SETOR {Math.floor(stage/10)+1}</small><strong>{title}</strong><span className="chapter-track">{Array.from({length:10},(_,i)=><i key={i} className={Math.floor(stage/10)*10+i<=level?'unlocked':''}/>)}</span></button><button className="fight" onClick={()=>go('play')}><Icon id="play"/> BATALHAR</button><div className="battle-reward"><Art id={9}/><span>{account?'Vitória validada':'Vitória solo'} <b>{account?'+ recursos':'+2 DNA'}</b></span><span className="solo-label">{account?'CONTA GENÉTICA':'EDIÇÃO SOLO'}</span></div></div>
  <button className="motion-switch" onClick={()=>setMotion(!motion)} aria-pressed={motion}>{motion?'Pausar cenário':'Animar cenário'}</button>
 </main>;
}
