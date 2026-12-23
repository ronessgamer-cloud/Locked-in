// ── PERSONNALISATION ET CONFORT ──
// Tout est dans une seule clé, li_prefs, reprise par l'export, l'import et la réinitialisation.
// rest : repos propre à un exercice, en secondes, par identifiant d'exercice.
const KEY_PREFS='li_prefs',NAME_MAX=20;
const ACCENTS=[['citron','Citron'],['or','Or'],['glace','Glace'],['violet','Violet'],['rose','Rose'],['blanc','Blanc']];
const STEPS=[.5,1,1.25,2,2.5,5],SOUNDS=[['off','Aucun'],['bip','Bip'],['ring','Cloche']];

// Ne garde que ce qui est valable : le contenu peut venir d'un fichier importé
function cleanPrefs(p){
  p=p&&typeof p==='object'?p:{};
  const rest=p.rest&&typeof p.rest==='object'?Object.entries(p.rest):[];
  return{
    name:typeof p.name==='string'?p.name.trim().slice(0,NAME_MAX):'',
    accent:ACCENTS.some(a=>a[0]===p.accent)?p.accent:'citron',
    step:STEPS.includes(p.step)?p.step:2.5,
    sound:SOUNDS.some(s=>s[0]===p.sound)?p.sound:'off',
    auto:p.auto!==false,
    chain:p.chain!==false,
    rest:Object.fromEntries(rest.filter(([id,s])=>/^[\w-]+$/.test(id)&&Number.isInteger(s)&&s>0&&s<=3600))
  };
}
function loadPrefs(){try{return cleanPrefs(JSON.parse(localStorage.getItem(KEY_PREFS)));}catch(e){return cleanPrefs();}}
let prefs=loadPrefs();
function setPref(k,v){prefs[k]=v;localStorage.setItem(KEY_PREFS,JSON.stringify(prefs));}
// Les réglages importés passent devant, sans effacer un prénom ou un repos que le fichier n'a pas
function mergePrefs(p){const n=cleanPrefs(p);return{...n,name:n.name||prefs.name,rest:{...prefs.rest,...n.rest}};}
function applyPrefs(){
  document.documentElement.dataset.accent=prefs.accent;
  document.getElementById('homeHello').textContent=prefs.name?`Salut ${prefs.name}`:'LockIn';
}

// ── SAISIE RAPIDE ──
// Ce qui est proposé dans une case vide : la dernière séance, décalée si la charge a changé aujourd'hui
// (80 puis 85 la dernière fois, 82,5 à la première série : 87,5 est proposé à la deuxième).
function ghost(exId,i,last=getLast(exId)){
  const sets=sd[cur][exId].sets,then=last?.sets||[];
  let j=i-1;
  while(j>=0&&!sets[j].w)j--;
  const typed=j<0?NaN:parseFloat(sets[j].w),was=parseFloat(then[i]?.w),ref=parseFloat(then[j]?.w);
  let w=then[i]?.w??'';
  if(!isNaN(typed))w=isNaN(was)||isNaN(ref)?typed:Math.max(0,+(was+typed-ref).toFixed(2));
  return{w:String(w),r:String(then[i]?.r||sets.slice(0,i).findLast(s=>s.r)?.r||'')};
}
function setInputs(exId,i){return document.querySelectorAll(`#row-${exId}-${i} .set-inp`);}
function refreshGhosts(exId){
  const last=getLast(exId);
  sd[cur][exId].sets.forEach((_,i)=>{
    const g=ghost(exId,i,last),[w,r]=setInputs(exId,i);
    if(w){w.placeholder=fmt(g.w)||'—';r.placeholder=g.r||'—';}
  });
}
function typeSet(exId,i,f,v){sd[cur][exId].sets[i][f]=v;saveDraft();refreshGhosts(exId);}
// Valider une série vide reprend ce qui est affiché en gris
function fillSet(exId,i){
  const set=sd[cur][exId].sets[i],g=ghost(exId,i),[w,r]=setInputs(exId,i);
  if(!set.w&&g.w)w.value=set.w=g.w;
  if(!set.r&&g.r)r.value=set.r=g.r;
  refreshGhosts(exId);
}
function bumpSet(exId,i,f,dir){
  const set=sd[cur][exId].sets[i],by=f==='w'?prefs.step:1;
  const v=Math.max(0,+((parseFloat(set[f]||ghost(exId,i)[f])||0)+dir*by).toFixed(2));
  setInputs(exId,i)[f==='w'?0:1].value=v;
  typeSet(exId,i,f,String(v));
}
// Les boutons + et − suivent la série à faire, ou celle qu'on touche
function showSteps(exId,i=sd[cur][exId].sets.findIndex(s=>!s.done)){
  document.querySelectorAll(`#body-${exId} .bumps`).forEach((b,n)=>b.classList.toggle('open',n===i));
}
function bumpsHtml(exId,i,open){
  const b=(f,dir)=>`<button class="bump" data-bump="${exId}|${i}|${f}|${dir}" aria-label="${dir>0?'Ajouter':'Enlever'} ${f==='w'?fmt(prefs.step)+' kg':'une rep'}, série ${i+1}">${dir>0?'+':'−'}${f==='w'?fmt(prefs.step):1}</button>`;
  return `<div class="fold bumps${open?' open':''}"><div><div class="bump-row"><div>${b('w',-1)}${b('w',1)}</div><div>${b('r',-1)}${b('r',1)}</div></div></div></div>`;
}
// Un appui change d'un cran, un appui long fait défiler
let holdTimer=null,held=false;
function bumpFrom(btn){const[id,i,f,dir]=btn.dataset.bump.split('|');bumpSet(id,+i,f,+dir);}
function stopHold(){clearTimeout(holdTimer);holdTimer=null;}
document.addEventListener('pointerdown',e=>{
  const btn=e.target.closest('.bump');
  held=false;stopHold();
  if(!btn)return;
  const again=()=>{
    if(!btn.isConnected)return;
    held=true;bumpFrom(btn);holdTimer=setTimeout(again,95);
  };
  holdTimer=setTimeout(again,420);
});
['pointerup','pointercancel','blur'].forEach(t=>addEventListener(t,stopHold));
document.addEventListener('visibilitychange',stopHold);
document.addEventListener('click',e=>{
  const btn=e.target.closest('.bump');
  if(btn&&!held)bumpFrom(btn);
  held=false;
});
document.addEventListener('contextmenu',e=>{if(e.target.closest('.bump'))e.preventDefault();});

// Exercice fini : il se referme et le suivant s'ouvre
function chainFrom(exId){
  const k=cur,next=nextSet()?.ex.id;
  if(!prefs.chain||!next||next===exId)return;
  if(sd[k][exId].open)toggleEx(exId);
  if(!sd[k][next].open)toggleEx(next);
  // Une fois les cartes à leur taille finale, la série à faire arrive au milieu de l'écran
  setTimeout(()=>{if(cur===k&&!editMode)document.querySelector(`#body-${next} .bumps.open`)?.previousElementSibling.scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'});},460);
}

// ── REPOS PAR EXERCICE ──
let restEx=null;
function defaultRest(){return parseInt(localStorage.getItem(KEY_TIMER)||'120');}
function restFor(exId){return prefs.rest[exId]||defaultRest();}
function restLabel(exId){return mmss(restFor(exId));}
function openExRest(exId){
  restEx=exId;
  document.getElementById('exRestSub').textContent=SESSIONS[cur].exercises.find(e=>e.id===exId).name;
  document.getElementById('exRestPresets').innerHTML=presetButtons(prefs.rest[exId],'setExRest');
  const def=document.getElementById('exRestDef');
  def.textContent=`Comme les autres (${mmss(defaultRest())})`;
  def.classList.toggle('sel',!prefs.rest[exId]);
  document.getElementById('exRestModal').classList.add('open');
}
function setExRest(s){
  const rest={...prefs.rest};
  if(s)rest[restEx]=s;else delete rest[restEx];
  setPref('rest',rest);
  document.getElementById('restval-'+restEx).textContent=restLabel(restEx);
  closeModal('exRestModal');
}

// ── SON DE FIN DE REPOS ──
// iOS n'accepte le son qu'après un appui : il est préparé quand une série est validée.
// « transient » se pose par-dessus la musique au lieu de la couper.
let audio=null,audioOff=null;
function armSound(){
  if(prefs.sound==='off')return;
  try{
    if(navigator.audioSession)navigator.audioSession.type='transient';
    audio??=new(window.AudioContext||window.webkitAudioContext)();
    clearTimeout(audioOff);
    if(audio.state!=='running')audio.resume().catch(()=>{});
  }catch(e){console.warn('Son indisponible',e);}
}
function quietSound(){clearTimeout(audioOff);if(audio)audioOff=setTimeout(()=>audio.suspend().catch(()=>{}),3000);}
function note(freq,at,len,vol){
  const t=audio.currentTime+at,o=audio.createOscillator(),g=audio.createGain();
  o.frequency.value=freq;
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(vol,t+.006);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g).connect(audio.destination);
  o.start(t);o.stop(t+len);
}
function playTick(){if(prefs.sound!=='off'&&audio?.state==='running')note(660,0,.1,.25);}
function playEnd(){
  if(prefs.sound==='off'||audio?.state!=='running')return;
  if(prefs.sound==='bip')[0,.17,.34].forEach((t,i)=>note(i<2?880:1320,t,i<2?.13:.45,.4));
  // Une cloche de ring : trois coups, avec les harmoniques désaccordées du métal
  else [0,.32,.64].forEach(t=>[[1,.26,1.5],[2.02,.16,1],[2.74,.12,.7],[4.1,.08,.4]].forEach(([m,v,l])=>note(620*m,t,l,v)));
  quietSound();
}

// ── PAGE RÉGLAGES ──
function choice(list,sel,fn){return list.map(([v,l])=>`<button class="preset${v===sel?' sel':''}" aria-pressed="${v===sel}" onclick="${fn}(${typeof v==='string'?`'${v}'`:v},this)">${l}</button>`).join('');}
function pickOne(btn){[...btn.parentElement.children].forEach(b=>{b.classList.toggle('sel',b===btn);b.setAttribute('aria-pressed',b===btn);});}
function switchHtml(k,title,text){
  return `<button class="row switch" role="switch" aria-checked="${prefs[k]}" onclick="flipPref('${k}',this)"><div class="row-main">${title}<small>${text}</small></div><i></i></button>`;
}
function prefsHtml(){
  return `<section class="sec"><h2>Ton appli</h2><div class="panel">
      <label class="lbl" for="prefName">Ton prénom</label>
      <input class="field" id="prefName" maxlength="${NAME_MAX}" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="Affiché sur l'accueil" value="${esc(prefs.name)}" oninput="saveName(this.value)" onkeydown="if(event.key==='Enter')this.blur()">
      <div class="lbl">Couleur</div>
      <div class="swatches" role="group" aria-label="Couleur">${ACCENTS.map(([k,l])=>`<button class="swatch${k===prefs.accent?' sel':''}" data-accent="${k}" aria-pressed="${k===prefs.accent}" onclick="saveAccent('${k}',this)"><i>${icon('check')}</i>${l}</button>`).join('')}</div>
    </div></section>
    <section class="sec"><h2>Pendant ta séance</h2>
      <div class="rows">
        ${switchHtml('auto','Repos automatique','Le chrono part quand tu valides une série')}
        ${switchHtml('chain','Exercice suivant','Il s\'ouvre tout seul quand tu finis le précédent')}
      </div>
      <div class="lbl sub">Boutons + et − du poids, en kg</div>
      <div class="presets" style="margin:0">${choice(STEPS.map(s=>[s,fmt(s)]),prefs.step,'saveStep')}</div>
      <div class="lbl sub">Son de fin de repos</div>
      <div class="presets" style="margin:0">${choice(SOUNDS,prefs.sound,'saveSound')}</div>
      <div class="hint">Le son marche quand l'appli est ouverte à l'écran.</div>
    </section>`;
}
function saveName(v){setPref('name',v.trim().slice(0,NAME_MAX));applyPrefs();}
function saveStep(v,btn){setPref('step',v);pickOne(btn);renderWorkout();}
function saveSound(v,btn){setPref('sound',v);pickOne(btn);armSound();if(v!=='off')audio?.resume().then(playEnd).catch(()=>{});}
function flipPref(k,btn){setPref(k,!prefs[k]);btn.setAttribute('aria-checked',prefs[k]);}
// La nouvelle couleur s'étend depuis la pastille touchée
function saveAccent(k,btn){
  if(k===prefs.accent)return;
  const b=btn.firstChild.getBoundingClientRect(),root=document.documentElement;
  const go=()=>{setPref('accent',k);pickOne(btn);applyPrefs();};
  if(!document.startViewTransition||calm.matches){go();return;}
  root.style.setProperty('--vx',`${b.left+b.width/2}px`);
  root.style.setProperty('--vy',`${b.top+b.height/2}px`);
  document.startViewTransition(go);
}
