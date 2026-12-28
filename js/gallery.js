import {GROUPS,VENUES} from '../venues/js/venues/index.js';
export function gallery(open,current){
  const dialog=document.querySelector('#gallery');
  const cards=[],room=document.querySelector('#chooseRoom');
  for(const [type,label] of GROUPS){
    const section=document.createElement('section'),title=document.createElement('h3');
    title.textContent=label;
    section.append(title);
    for(const v of VENUES.filter(v=>v.group===type)){
      const b=document.createElement('button');
      b.dataset.room=v.id;
      b.innerHTML='<img loading="lazy" alt=""><b></b><small></small>';
      b.querySelector('img').src='venues/previews/'+v.id+'.webp';
      b.querySelector('b').textContent=v.name;
      b.querySelector('small').textContent=v.short||v.place;
      b.onclick=()=>{dialog.close();open(v.id);};
      section.append(b);cards.push(b);
    }
    document.querySelector('#rooms').append(section);
  }
  const refresh=()=>{
    const v=current();
    room.querySelector('img').src='venues/previews/'+v.id+'.webp';
    room.querySelector('span').textContent=v.name;
    for(const card of cards)card.setAttribute('aria-current',card.dataset.room===v.id);
  };
  room.onclick=document.querySelector('#browse').onclick=()=>{
    refresh();dialog.showModal();dialog.scrollTop=0;
  };
  document.querySelector('#dismiss').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  };
  return refresh;
}
