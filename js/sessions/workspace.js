import {newProject} from './loop.js';
import {recorder} from './recorder.js';
import {lesson} from './lesson.js';
import {INSTRUMENTS as library} from '../instruments.js';

export async function workspace({stage,sound,show,camera,cam,you,drums,held,options,tags,voices},kind,config){
  const $=s=>document.querySelector(s),root=$('#tools'),learning=kind==='learn';
  const lessonKit=learning&&library[config.instrument].sound.drums?config.instrument:null;
  const now=()=>sound.ctx.currentTime;
  const clicks=new Set();
  function hush(){
    for(const click of clicks)click.disconnect();
    clicks.clear();
    for(const m of held.keys())you.off(m);
    you.down.clear();sound.hush();show.notes.clear();
  }
  function animate(id,n,t,d){
    const list=(show.notes.get(id)||[]).filter(x=>x.t+x.d>now()-2);
    const x={...n,t,d};
    list.push(x);show.notes.set(id,list.sort((a,b)=>a.t-b.t));
    return x;
  }
  function keyboard(m,hint=true,force=false){
    if(lessonKit)return drums.hint(m,hint);
    if(m!=null&&(force||m<you.octave||m>=you.octave+18))you.octave=Math.floor(m/12)*12;
    you.refresh();
    const keys=$('#ivories').children;
    for(let i=0;i<keys.length;i++)keys[i].classList.toggle('target',hint&&m===you.octave+i);
    return keys[m-you.octave]?.textContent;
  }
  async function arrange(ids){
    hush();
    await stage.arrange(ids.map((instrument,i)=>({
      id:learning?'you':'take'+i,name:(i+1)+' · '+library[instrument].name,
      info:library[instrument],instrument,station:!learning,tone:{},plays:[instrument],
      look:{style:'short',hair:'#392316',shirt:['#cf5d42','#519a95','#af679f','#c78c32','#6093bd','#a2ac50'][i]}
    })));
    tags();await voices();
  }
  function places(){return stage.places(stage.list);}
  const api={
    root,library,options,now,keyboard,hush,arrange,
    save(p){
      try{localStorage.setItem('musicWorld.public.loop',JSON.stringify(p));return true;}
      catch{return false;}
    },
    play(i,n,t,sec){
      const id=stage.list[i].id;
      sound.play(id,n,t,sec);animate(id,n,t,n.d*sec);
    },
    click(t,strong){
      const ctx=sound.ctx,o=ctx.createOscillator(),g=ctx.createGain();
      clicks.add(o);o.onended=()=>clicks.delete(o);
      o.frequency.value=strong?1280:850;
      g.gain.setValueAtTime(.13,t);g.gain.exponentialRampToValueAtTime(.0001,t+.055);
      o.connect(g).connect(sound.out);o.start(t);o.stop(t+.06);
    },
    walk(enabled){cam.fly=!enabled;cam.go=null;},
    focus(i,walk){
      if(!walk)return camera.go('front');
      const q=places().get(stage.list[i].id);
      cam.go=null;cam.fly=false;cam.p.set(q.x+1.55*Math.sin(q.face),q.y+1.65,q.z+1.55*Math.cos(q.face));
      cam.yaw=q.face;cam.pitch=-.26;cam.fov=72;
    },
    near(){
      let best=1.95,track=-1;
      const at=places();
      stage.list.forEach(({id},i)=>{
        const q=at.get(id),d=Math.hypot(cam.p.x-q.x,cam.p.z-q.z);
        if(d<best){best=d;track=i;}
      });
      return track;
    }
  };
  camera.follow=false;camera.on=false;
  if(learning){
    await arrange([config.instrument]);
    camera.firstPerson(true);
  }
  const session=learning?lesson(api,config.item,config.instrument):recorder(api,config.project||newProject(),config.mode);
  return {
    lessonKit,
    instrument: () => stage.list[session.current()]?.instrument,
    tick:session.tick,
    press(m,v){
      const i=session.current();
      if(i<0)return;
      const id=stage.list[i].id;
      if(lessonKit){
        const time=now();
        session.press(m,v);
        api.play(i,{m,v,drum:true,d:.12},time,1);
        drums.flash(m);
        return;
      }
      sound.live(id,m,v,true);
      held.set(m,{id,x:animate(id,{m,v},now(),9),t:performance.now()});
      session.press(m,v);you.refresh();
    },
    release:session.release,
    dispose(){
      session.dispose();camera.firstPerson(false);keyboard(null);root.replaceChildren();
    }
  };
}
