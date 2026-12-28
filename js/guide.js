import {NAMES} from './mind/theory.js';
const pitch=m=>NAMES[m%12]+(Math.floor(m/12)-1);
const step=m=>Math.floor(m/12)*7+'011223344556'[m%12]*1;
const ink='#29262b';
const escape=s=>String(s).replace(/[&<>]/g,c=>"&#"+c.charCodeAt(0)+";");
const text=(x,y,s,size=16)=>`<text fill="${ink}" x="${x}" y="${y}" font-size="${size}" text-anchor="middle">${escape(s)}</text>`;
const line=(a,b,c,d,color=ink)=>`<path stroke="${color}" d="M${a} ${b}L${c} ${d}"/>`;

// One bar, using the actual scheduled notes after orchestration, transposition and improvisation.
export function notation(notes,beats,mode){
  const out=[],bass=notes.length&&notes.reduce((s,n)=>s+n.m,0)/notes.length<58;
  const x=t=>55+530*t/beats;
  for(let i=0;i<beats;i++)out.push(line(x(i),6,x(i),98,'#d4cab9'));
  if(mode==='staff'){
    for(let i=0;i<5;i++)out.push(line(6,34+9*i,594,34+9*i));
    out.push(text(23,bass?64:68,bass?'𝄢':'𝄞',bass?48:56));
  }
  if(!notes.length)out.push(text(320,mode==='staff'?25:58,'Rest',17));
  const low=Math.min(...notes.map(n=>n.m)),high=Math.max(...notes.map(n=>n.m));
  const lanes=[];
  for(const {m,at,d} of notes){
    const u=x(Math.max(0,at));
    if(mode==='roll'){
      const y=85-72*(m-low)/Math.max(1,high-low);
      out.push(`<rect x="${u}" y="${y}" width="${Math.max(4,Math.min(598-u,530*d/beats))}" height="10" rx="3" fill="#28766b"/>`);
    }else if(mode==='names'){
      let row=lanes.findIndex(end=>end<u);
      if(row<0)row=lanes.length;
      lanes[row]=u+39;
      out.push(text(Math.min(u,578),21+row%5*18,pitch(m),17));
    }else{
      let y=70-(step(m)-step(bass?43:64))*4.5;
      if(y<10||y>94){
        const oct=Math.round((52-y)/31.5);
        y+=oct*31.5;
        out.push(text(u,oct>0?11:102,Math.abs(oct)>1?'15':'8',11));
      }
      for(let l=79;l<=y;l+=9)out.push(line(u-10,l,u+10,l));
      for(let l=25;l>=y;l-=9)out.push(line(u-10,l,u+10,l));
      const sign=NAMES[m%12][1];
      if(sign)out.push(text(u-12,y+4,sign,16));
      out.push(`<ellipse cx="${u}" cy="${y}" rx="5.6" ry="3.6" transform="rotate(-18 ${u} ${y})" stroke="${ink}" fill="${d>=1.8?'#fff8ea':ink}"/>`);
      const dir=y<52?1:-1,stem=u-dir*5;
      if(d<3.7)out.push(line(stem,y,stem,y+dir*24));
      for(let i=0;i<(d<.36?2:d<.78?1:0);i++){
        const end=y+dir*(24-i*5);
        out.push(line(stem,end,stem+7,end-dir*6));
      }
    }
  }
  return out.join('');
}

export function guide(show){
  const part=document.querySelector('#part'),mode=document.querySelector('#notation');
  const box=document.querySelector('#guide'),svg=box.querySelector('svg'),title=box.querySelector('div');
  let previous,players=[];
  function setup(cast){
    const before=part.value;
    players=cast;
    part.replaceChildren(new Option('Current lead',''),...cast.map(p=>new Option(p.name+' · '+p.info.name,p.id)));
    if(cast.some(p=>p.id===before))part.value=before;
    previous=null;
  }
  function update(active){
    const bar=show.bar();
    box.hidden=!(active&&bar&&show.playing&&mode.value!=='off');
    if(box.hidden)return;
    const id=part.value||(players.some(p=>p.id===bar.state.lead)?bar.state.lead:bar.parts.find(n=>!n.drum)?.who);
    const key=[bar.t,id,mode.value].join('|');
    if(previous!==key){
      previous=key;
      const chord=bar.state.chord||'';
      const player=players.find(p=>p.id===id);
      title.textContent=[mode.value==='chords'?'Harmony':player?.name||'Lead',Math.round(bar.bpm)+' bpm',mode.value==='chords'?'':chord].filter(Boolean).join('  ·  ');
      const notes=bar.parts.filter(n=>n.who===id).map(n=>({...n,m:Math.round(n.m),at:n.at-bar.at})).sort((a,b)=>a.at-b.at);
      svg.innerHTML=(mode.value==='chords'?text(300,69,chord||'—',48):notation(notes,bar.beats,mode.value))+
        '<path d="M0 3V101" stroke="#df5526" stroke-width="2.5"/>';
    }
    const fraction=Math.max(0,Math.min(1,(show.now()-bar.t)/bar.sec/bar.beats));
    svg.lastElementChild.setAttribute('transform','translate('+(55+530*fraction)+' 0)');
  }
  return {setup,update};
}
