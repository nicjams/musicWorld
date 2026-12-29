import {WILD} from '../../venues/js/venues/index.js';
import {SONGS} from '../../data/originals.js';
import {BANDS} from '../../data/bands.js';
import {STYLES} from '../mind/styles.js';
import studios from '../../venues/js/venues/studios.js';

export function menu({run,options,preview,draft}){
  const $=s=>document.querySelector(s),page=$('#setup'),home=$('#home');
  const player=$('#modePreview');
  function screen(content){
    player.hidden=$('#doors').hidden=$('#extras').hidden=!!content;
    $('#hall').toggleAttribute('data-covered',!content);
    page.hidden=!content;
    page.innerHTML=content?'<button data-back>‹ Main menu</button>'+content:'';
    $('#homeMessage').textContent='';
    home.scrollTop=0;
    if(content)$('[data-back]').onclick=reset;
  }
  function reset(){screen('');preview('front');}
  async function open(kind,config={}){
    home.inert=true;
    $('#homeMessage').textContent='Tuning up…';
    try{await run(kind,config);}
    catch(e){console.error(e);$('#homeMessage').textContent='Could not open this session. '+e.message;}
    finally{home.inert=false;}
  }
  // Five places with a band of their own. A picture starts the music there at once.
  $('#openWild').onclick=()=>{
    screen(`<h1>Ambient landscapes</h1><p>Each quartet learned to play from the place it lives in. Pick one to start listening.</p>
      <div id="wild">${WILD.map(v=>{const band=BANDS.find(b=>b.id===v.id);
        return `<button data-wild="${v.id}"><img src="venues/previews/${v.id}.webp" alt=""><b>${v.name}</b><span>${band.name}</span><small>${band.note.split('. ')[0]}.</small></button>`;}).join('')}</div>`);
    for(const b of page.querySelectorAll('[data-wild]'))b.onclick=()=>open('watch',{room:b.dataset.wild});
  };
  function setup(learn){
    const list=learn?SONGS:BANDS;
    const title=learn?'Learning studio':'Performance session';
    const songs=list.map((item,i)=>`<option value="${i}">${learn?item.title+' · '+(STYLES[item.style].name||item.style):item.name}</option>`).join('');
    screen(`<h1>${title}</h1><label>Instrument<select data-inst>${options()}</select></label>
      <label>${learn?'Song':'Band'}<select data-item>${songs}</select></label>
      ${learn?'':'<label>Venue<select data-room-choice>'+[...studios,...WILD].map(v=>'<option value="'+v.id+'">'+v.name+'</option>').join('')+'</select></label>'}
      <p>${learn?'Listen to the bar with the click, then count in for one measure. Play the bar in time on screen, with letter keys or with MIDI. Get it right to move on, or the bar repeats.':'You’ll start on stage looking down at your instrument. Use the You tab to follow a part or connect MIDI.'}</p>
      <button class="begin">${learn?'Start learning':'Join the band'} ↗</button>`);
    if(!learn)$('[data-item]').onchange=e=>{
      const room=list[+e.target.value].id;
      if([...studios,...WILD].some(v=>v.id===room))$('[data-room-choice]').value=room;
    };
    $('.begin').onclick=()=>open(learn?'learn':'perform',{instrument:$('[data-inst]').value,item:list[+$('[data-item]').value],room:$('[data-room-choice]')?.value});
  }
  function recording(){
    const project=draft();
    screen(`<h1>Recording session</h1>
      <p>${project?'Continue your saved loop.':'Start with four tracks.'} Switch methods anytime. This browser saves one MIDI project locally.</p>
      <button data-way="order">Live order<small>Plan one pass per instrument</small></button>
      <button data-way="grid">MIDI editor<small>Draw notes, set lengths and velocities</small></button>
      <button data-way="walk">Walk around<small>Move between instruments and overdub</small></button>
      ${project?'<label><input type="checkbox" data-fresh> Replace saved loop with a new project</label>':''}`);
    for(const b of page.querySelectorAll('[data-way]'))b.onclick=()=>open('record',{mode:b.dataset.way,project:$('[data-fresh]')?.checked?null:project});
  };
  const steps=[
    ['front','Meet the band','Watch a performance starts a live set with art that reacts to each note. Drag the scene to look around. Pick Follow the music to put the camera back on the soloist.','launch'],
    ['hands','Learn a melody','Pick a song and instrument. Hear one bar, count in, then play it back. Check your timing or hide the hints to play from memory.','learn'],
    ['stage','Join the group','Choose a band and take your place on stage. Type A through K for the white keys, W, E, T, Y and U for sharps. Z and X change octave.','perform'],
    ['wide','Build a loop','Set your tempo and track order. After four clicks, play one loop per track. Layer another part in Walk around, adjust notes in the MIDI editor, then export your loop.','record']
  ];
  function tour(i){
    const [view,title,body,action]=steps[i];
    preview(view);
    screen(`<p>Tour · ${i+1} / ${steps.length}</p><h1>${title}</h1><p>${body}</p>
      <button class="begin">${i===steps.length-1?'Finish tour':'Next →'}</button>
      <button data-try>${$('#'+action+' span').firstChild.textContent} ↗</button>${i?'<button data-prev>‹ Previous</button>':''}`);
    $('.begin').onclick=()=>i===steps.length-1?reset():tour(i+1);
    $('[data-try]').onclick=()=>modes[action].start();
    if(i)page.querySelector('[data-prev]').onclick=()=>tour(i-1);
  }
  const modes={
    walkthrough:{info:'Explore the rooms, instruments and session controls.',label:'Start tour',start:()=>tour(0)},
    launch:{info:'Glass Garden · Live band and reactive art',label:'Start performance',start:()=>open('watch')},
    learn:{info:'Pick a song and practice the melody one bar at a time.',label:'Choose a lesson',start:()=>setup(true)},
    perform:{info:'Choose your instrument and take the stage with a band.',label:'Set up performance',start:()=>setup(false)},
    record:{info:'Layer live takes, edit MIDI or walk between instruments.',label:'Open recording studio',start:recording}
  };
  const cards=[...$('#doors').querySelectorAll('button')];
  function select(card){
    const mode=modes[card.id];
    for(const button of cards)button.setAttribute('aria-pressed',button===card);
    player.querySelector('img').src=card.querySelector('img').src;
    player.querySelector('.previewTitle').textContent=card.querySelector('span').textContent;
    player.querySelector('.previewInfo').textContent=mode.info;
    player.querySelector('.previewAction').textContent=mode.label;
    player.dataset.mode=card.id;
    player.onclick=mode.start;
    $('#homeMessage').textContent='';
  }
  for(const card of cards)card.onclick=()=>select(card);
  select($('#launch'));
  return reset;
}
