import {SONGS} from '../../data/originals.js';
import {BANDS} from '../../data/bands.js';
import {STYLES} from '../mind/styles.js';
import studios from '../../venues/js/venues/studios.js';

export function menu({run,options,preview,draft}){
  const $=s=>document.querySelector(s),page=$('#setup'),home=$('#home');
  function screen(content){
    $('#doors').hidden=$('#extras').hidden=!!content;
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
  $('#launch').onclick=()=>open('watch');
  function setup(learn){
    const list=learn?SONGS:BANDS;
    const title=learn?'Learning studio':'Performance session';
    const songs=list.map((item,i)=>`<option value="${i}">${learn?item.title+' · '+(STYLES[item.style].name||item.style):item.name}</option>`).join('');
    screen(`<h1>${title}</h1><label>Instrument<select data-inst>${options()}</select></label>
      <label>${learn?'Song':'Band'}<select data-item>${songs}</select></label>
      ${learn?'':'<label>Venue<select data-room-choice>'+studios.map(v=>'<option value="'+v.id+'">'+v.name+'</option>').join('')+'</select></label>'}
      <p>${learn?'Listen to one bar at a time. Play the highlighted notes on screen, with the letter keys or with MIDI.':'You’ll start on stage looking down at your instrument. Use the You tab to follow a part or connect MIDI.'}</p>
      <button class="begin">${learn?'Start learning':'Join the band'} ↗</button>`);
    $('.begin').onclick=()=>open(learn?'learn':'perform',{instrument:$('[data-inst]').value,item:list[+$('[data-item]').value],room:$('[data-room-choice]')?.value});
  }
  $('#learn').onclick=()=>setup(true);
  $('#perform').onclick=()=>setup(false);
  $('#record').onclick=()=>{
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
    ['hands','Learn a melody','Pick a song and instrument. Hear bar demonstrates the phrase. Play the lit keys in order, then hide the hints and try from memory.','learn'],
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
    $('[data-try]').onclick=()=>$('#'+action).click();
    if(i)page.querySelector('[data-prev]').onclick=()=>tour(i-1);
  }
  $('#walkthrough').onclick=()=>tour(0);
  return reset;
}
