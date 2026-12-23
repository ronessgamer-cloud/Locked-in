// ── PROGRAMME ──
// Un programme est une suite de séances et de repos (null) qui tourne en boucle : [UP, LO, null, PU, PL, LE, null].
// SESSIONS garde toutes les séances déjà utilisées, même hors du programme : changer de split ne touche donc
// ni à l'historique ni aux exercices, et une séance retrouvée revient telle qu'on l'avait laissée.
// li_prog : {id, cycle, since, log, custom}. since = jour de départ du programme, custom = dernier programme perso,
// log = nombre de séances visées par semaine au fil du temps, pour que les badges déjà gagnés ne bougent pas.
const KEY_PROG='li_prog',CYCLE_MAX=14,TYPES=['upper','lower','push','pull','legs'];
const SPLITS=[
  {id:'ppl',name:'PPL',about:'Push, Pull, Legs, puis un jour de repos. Simple et efficace.',cycle:['PU','PL','LE',null]},
  {id:'ul',name:'Upper Lower',about:'Haut et bas du corps en alternance. Chaque muscle deux fois par semaine.',cycle:['UP','LO',null,'UP','LO',null,null]},
  {id:'ulppl',name:'ULPPL',about:'Upper Lower en début de semaine, PPL ensuite. Le mix des deux.',cycle:['UP','LO',null,'PU','PL','LE',null]},
  {id:'bro',name:'Bro split',about:'Un groupe musculaire par séance, à fond dessus.',cycle:['CH','BA','LE','SH','AR',null,null]},
  {id:'full',name:'Full body',about:'Tout le corps à chaque séance, un jour sur deux. Idéal avec peu de temps.',cycle:['FA',null,'FB',null,'FC',null,null]},
  {id:'arnold',name:'Arnold split',about:'Pecs et dos, épaules et bras, jambes, deux fois de suite. Gros volume.',cycle:['CB','SA','LE','CB','SA','LE',null]}
];
// Exercices en plus de ceux de DEFAULT_SESSIONS : [id, nom, séries, reps, muscles]
const MORE_EXOS=[
  ['x_dips','Dips',3,'8-12','Pecs · Triceps'],['x_pullup','Tractions',3,'6-10','Dos · Biceps'],
  ['x_rear','Oiseau Haltères',3,'12-15','Épaules arrière'],['x_dl','Soulevé de Terre',3,'5-6','Dos · Ischio · Fessiers'],
  ['x_rdl','Soulevé de Terre Roumain',3,'8-10','Ischio · Fessiers'],['x_thrust','Hip Thrust',3,'8-10','Fessiers · Ischio'],
  ['x_lunge','Fentes Bulgares',3,'8-10','Quads · Fessiers'],['x_crunch','Crunch',3,'12-15','Abdos']
];
// Séances des splits qui ne sont pas dans DEFAULT_SESSIONS : [nom de l'exercice, séries, reps]
const MORE_SESSIONS={
  CH:{name:'Pecs',type:'push',list:[['Bench Press',4,'6-8'],['Incline Bench Haltères',3,'8-10'],['Cable Fly',3,'10-12'],['Dips',3,'8-12']]},
  BA:{name:'Dos',type:'pull',list:[['Tractions',3,'6-10'],['Machine Row',3,'8-10'],['Lat Pulldown',3,'10-12'],['Cable Row',3,'8-10']]},
  SH:{name:'Épaules',type:'upper',list:[['Overhead Press',4,'6-8'],['Lateral Raises',4,'12-15'],['Oiseau Haltères',3,'12-15'],['Face Pull',3,'12-15']]},
  AR:{name:'Bras',type:'lower',list:[['Curl EZ Bar',3,'8-10'],['Skull Crushers',3,'8-10'],['Curl Marteau',3,'10-12'],['Triceps Pushdown',3,'10-12']]},
  FA:{name:'Full A',type:'upper',list:[['Squat',3,'6-8'],['Bench Press',3,'6-8'],['Machine Row',3,'8-10'],['Lateral Raises',3,'12-15'],['Curl Haltères',2,'10-12']]},
  FB:{name:'Full B',type:'lower',list:[['Soulevé de Terre Roumain',3,'8-10'],['Overhead Press',3,'8-10'],['Lat Pulldown',3,'10-12'],['Leg Extension',3,'10-12'],['Triceps Pushdown',2,'10-12']]},
  FC:{name:'Full C',type:'push',list:[['Leg Press',3,'10-12'],['Incline Bench Haltères',3,'8-10'],['Cable Row',3,'8-10'],['Leg Curl Couché',3,'10-12'],['Calf Raises',3,'12-15']]},
  CB:{name:'Torse',type:'upper',list:[['Bench Press',4,'6-8'],['Tractions',4,'6-10'],['Incline Bench Haltères',3,'8-10'],['Cable Row',3,'8-10'],['Cable Fly',3,'10-12']]},
  SA:{name:'Bras',type:'push',list:[['Overhead Press',4,'6-8'],['Lateral Raises',3,'12-15'],['Curl EZ Bar',3,'8-10'],['Skull Crushers',3,'8-10'],['Curl Marteau',3,'10-12'],['Triceps Pushdown',3,'10-12']]}
};

let PROG=null;
// Sans li_prog, c'est le programme d'origine de l'appli : ULPPL, 5 séances par semaine
function defaultProg(){return{id:'ulppl',cycle:[...SPLITS.find(s=>s.id==='ulppl').cycle],since:0,log:[{at:0,n:5}]};}
function validCycle(c,sessions){return Array.isArray(c)&&c.length<=CYCLE_MAX&&c.some(k=>k!==null)&&c.every(k=>k===null||typeof k==='string'&&Object.hasOwn(sessions,k));}
function validProg(p,sessions){
  return !!p&&(p.id==='custom'||SPLITS.some(s=>s.id===p.id))&&validCycle(p.cycle,sessions)&&Number.isFinite(p.since)
    &&Array.isArray(p.log)&&p.log.length>0&&p.log.every(l=>l&&Number.isFinite(l.at)&&Number.isInteger(l.n)&&l.n>0&&l.n<=7)
    &&(p.custom===undefined||validCycle(p.custom,sessions));
}
function prog(){
  if(!PROG){
    try{PROG=JSON.parse(localStorage.getItem(KEY_PROG));}catch(e){}
    if(!validProg(PROG,SESSIONS))PROG=defaultProg();
  }
  return PROG;
}
function progName(){return SPLITS.find(s=>s.id===prog().id)?.name||'Mon programme';}
function sessionKeys(){return[...new Set(prog().cycle.filter(k=>k))];}
function activeExercises(){return sessionKeys().flatMap(k=>SESSIONS[k].exercises);}
// Les séances du programme dans l'ordre, avec le nombre de repos qui suivent chacune
function planSlots(cycle=prog().cycle){
  const first=cycle.findIndex(k=>k),slots=[];
  [...cycle.slice(first),...cycle.slice(0,first)].forEach(k=>k?slots.push({k,rest:0}):slots[slots.length-1].rest++);
  return slots;
}
function weekGoal(cycle=prog().cycle){return Math.max(1,Math.min(7,Math.round(cycle.filter(k=>k).length*7/cycle.length)));}
// Séances visées une semaine passée. Si le programme a changé en cours de semaine, on garde le plus petit nombre.
function weekTarget(from){
  const to=weekStart(from,1),log=prog().log;
  return Math.min(...log.filter((l,i)=>l.at<to&&!(log[i+1]?.at<=from)).map(l=>l.n),7);
}
function isFirstLaunch(){
  return[KEY_PROG,KEY_SESSIONS].every(k=>localStorage.getItem(k)===null)&&!getAllHist().length&&!getBW().length&&!Object.keys(getDrafts()).length;
}

// ── EXERCICES ET SÉANCES ──
function clone(v){return JSON.parse(JSON.stringify(v));}
function freshId(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function catalog(sessions=SESSIONS){
  const out=[];
  [...Object.values(sessions).flatMap(s=>s.exercises),...Object.values(DEFAULT_SESSIONS).flatMap(s=>s.exercises),
    ...MORE_EXOS.map(([id,name,sets,reps,muscles])=>({id,name,sets,reps,muscles}))]
    .forEach(x=>{if(!out.some(o=>sameName(o.name,x.name)))out.push(x);});
  return out;
}
// Le même exercice garde le même identifiant d'une séance à l'autre : ses charges, records et courbes le suivent
function exIdFor(name,sessions,taken=[]){
  const all=Object.values(sessions).flatMap(s=>s.exercises),free=id=>!taken.some(x=>x.id===id);
  const ids=[...new Set(all.filter(x=>sameName(x.name,name)).map(x=>x.id))].filter(free);
  if(ids.length)return getAllHist().filter(e=>ids.includes(e.exId)).pop()?.exId||ids[0];
  const known=catalog({}).find(x=>sameName(x.name,name));
  return known&&free(known.id)&&!all.some(x=>x.id===known.id)?known.id:freshId('c_');
}
function ensureSession(k,sessions){
  if(sessions[k])return;
  if(DEFAULT_SESSIONS[k]){sessions[k]=clone(DEFAULT_SESSIONS[k]);return;}
  const{name,type,list}=MORE_SESSIONS[k],exercises=[];
  list.forEach(([n,sets,reps])=>exercises.push({id:exIdFor(n,sessions,exercises),name:n,sets,reps,muscles:catalog(sessions).find(x=>sameName(x.name,n)).muscles}));
  sessions[k]={name,type,exercises};
}
// Aligne la saisie en cours sur les séances, sans effacer ce qui est déjà tapé
function syncSD(){
  Object.keys(SESSIONS).forEach(k=>{
    initSD(k);
    SESSIONS[k].exercises.forEach(ex=>{
      const x=sd[k][ex.id];
      x.sets=Array.from({length:ex.sets},(_,i)=>x.sets[i]||{w:'',r:'',done:false});
    });
  });
}
function refreshProgram(){
  syncSD();
  if(!sessionKeys().includes(cur))cur=getPlan()[0].k;
  renderTabs();updateTabs();renderWorkout();renderHome();renderSettings();setColor();
}

// keep : on modifie le programme en cours, il continue là où il en est
function applyProgram(id,cycle,sessions,keep=false){
  const draft=freshDraft(),old=prog();
  if(draft&&!cycle.includes(draft)){showToast(`Enregistre d'abord ta séance ${SESSIONS[draft].name}`,'alert');return false;}
  const p={id,cycle,since:keep?old.since:dayAt(Date.now(),0).getTime(),log:old.log},n=weekGoal(cycle),custom=id==='custom'?cycle:old.custom;
  if(custom)p.custom=custom;
  if(!getAllHist().length)p.log=[{at:0,n}];
  else if(p.log[p.log.length-1].n!==n)p.log=[...p.log,{at:Date.now(),n}];
  // Une séance perso retirée et jamais faite n'a plus de raison d'être gardée
  const used=new Set([...cycle,...(custom||[]),...getAllHist().map(e=>e.sessionKey),...Object.keys(DEFAULT_SESSIONS),...Object.keys(MORE_SESSIONS)]);
  Object.keys(sessions).forEach(k=>{if(!used.has(k))delete sessions[k];});
  const before=localStorage.getItem(KEY_SESSIONS);
  try{localStorage.setItem(KEY_SESSIONS,JSON.stringify(sessions));localStorage.setItem(KEY_PROG,JSON.stringify(p));}
  catch(e){
    if(before===null)localStorage.removeItem(KEY_SESSIONS);else localStorage.setItem(KEY_SESSIONS,before);
    showToast('Enregistrement impossible : stockage plein','alert');return false;
  }
  localStorage.removeItem(KEY_PICK);
  SESSIONS=sessions;PROG=p;
  refreshProgram();
  return true;
}

// ── RÉGLAGES ──
function cycleHtml(cycle,sessions){
  return `<div class="cyc">${cycle.map(k=>`<div data-c="${k?sessions[k].type:'stats'}"${k?'':' class="off"'}><i></i><span>${k?esc(sessions[k].name):'Repos'}</span></div>`).join('')}</div>`;
}
function programHtml(){
  return `<section class="sec"><h2>Programme</h2><div class="panel">
    <div class="split-top"><b>${progName()}</b><span>${plural(weekGoal(),'séance')} par semaine</span></div>
    ${cycleHtml(prog().cycle,SESSIONS)}
    <div class="two" style="margin-top:16px"><button class="btn btn-soft" onclick="openSetup('edit')">${icon('pen')}Modifier</button><button class="btn btn-main" onclick="openSetup('list')">Changer</button></div>
  </div><div class="hint">Changer de programme garde ton historique, tes records et tes exercices.</div></section>`;
}

// ── ÉCRANS DE CHOIX ET DE CRÉATION ──
// SU est une copie de travail : rien n'est enregistré avant applyProgram
let SU=null;
const SU_BACK={list:'ask',edit:'list',lib:'edit',session:'edit',pick:'session'};
function openSetup(view,first=false){
  SU={view,first,root:view,sessions:clone(SESSIONS),cycle:view==='edit'?[...prog().cycle]:[],keep:view==='edit',dirty:false,key:null};
  renderSetup();
  document.getElementById('setup').classList.add('open');
}
function closeSetup(){
  document.getElementById('setup').classList.remove('open');
  closeModal('quitModal');SU=null;
}
function suGo(view){SU.view=view;renderSetup();}
function suBack(sure=false){
  if(SU.view==='edit'&&SU.dirty&&!sure){document.getElementById('quitModal').classList.add('open');return;}
  closeModal('quitModal');
  if(SU.view===SU.root){closeSetup();return;}
  if(SU.view==='edit'){SU.sessions=clone(SESSIONS);SU.dirty=false;suGo(SU.from||'list');return;}
  suGo(SU_BACK[SU.view]);
}
function renderSetup(arrive=true){
  const el=document.getElementById('setup'),[title,sub,html,foot='']=SU_VIEWS[SU.view]();
  el.dataset.c=SU.view==='session'||SU.view==='pick'?SU.sessions[SU.key].type:'stats';
  el.innerHTML=`<div class="su-in su-${SU.view}${arrive?' in':''}">
    ${SU.view==='ask'?'':`<div class="su-bar"><button class="su-back" aria-label="Retour" onclick="suBack()">${icon('chev')}</button></div>`}
    <h1>${title}</h1><p class="su-sub">${sub}</p>${html}</div>${foot?`<div class="su-foot"><div>${foot}</div></div>`:''}`;
  el.scrollTop=0;
}
// Redessine sans remonter en haut de l'écran
function suRefresh(){const el=document.getElementById('setup'),y=el.scrollTop;renderSetup(false);el.scrollTop=y;}
function moveBtns(fn,i,n,label){
  return `<button class="su-mv up" aria-label="Monter ${label}" ${i?'':'disabled'} onclick="${fn}(${i},-1)">${icon('chev')}</button><button class="su-mv" aria-label="Descendre ${label}" ${i<n-1?'':'disabled'} onclick="${fn}(${i},1)">${icon('chev')}</button>`;
}
function swap(a,i,d){[a[i],a[i+d]]=[a[i+d],a[i]];}
function exNames(s){return s.exercises.length?s.exercises.map(x=>x.name).join(', '):'Aucun exercice pour le moment';}

const SU_VIEWS={
  ask:()=>['On part sur quoi ?','Tu pourras changer quand tu veux dans Réglages.',`
    <button class="su-card" data-c="push" style="--n:0" onclick="suGo('list')"><img src="assets/push.webp" alt=""><b>Un split tout prêt</b><span>PPL, Upper Lower, ULPPL, bro split…</span></button>
    <button class="su-card" data-c="upper" style="--n:1" onclick="suCustom()"><img src="assets/upper.webp" alt=""><b>Mon programme</b><span>Tu choisis tes séances, tes exos et tes repos</span></button>
    <button class="btn btn-soft" onclick="pickImport()">${icon('load')}J'ai déjà une sauvegarde</button>`],

  list:()=>{
    const mine=prog().custom,now=SU.first?null:prog().id;
    const card=(id,name,about,cycle,sessions)=>`<div class="split${id===now?' now':''}">
      <button class="split-head" aria-expanded="false" onclick="suFold(this)"><div class="split-top"><b>${name}</b><span>${id===now?'En cours':`${weekGoal(cycle)} par semaine`}</span></div>
        <p>${about}</p>${cycleHtml(cycle,sessions)}</button>
      <div class="fold"><div><div class="split-more">
        ${[...new Set(cycle.filter(k=>k))].map(k=>`<div class="split-s" data-c="${sessions[k].type}"><b>${esc(sessions[k].name)}</b><span>${esc(exNames(sessions[k]))}</span></div>`).join('')}
        ${id===now?'':`<button class="btn btn-main" onclick="suChoose('${id}')">Choisir ce programme</button>`}
        <button class="btn btn-soft" onclick="suCustom('${id}')">${icon('pen')}${id===now?'Modifier':'Partir de là et modifier'}</button>
      </div></div></div></div>`;
    return['Choisis ton split','Touche un programme pour voir ses séances.',`<div class="rows">
      ${mine?card('custom','Mon programme','Celui que tu as composé.',mine,SU.sessions):''}
      ${SPLITS.map(s=>card(s.id,s.name,s.about,s.cycle,suSessions(s.cycle))).join('')}
      <button class="btn btn-soft" onclick="suCustom()">${icon('plus')}Créer le mien de zéro</button></div>`];
  },

  edit:()=>['Ton programme','Mets tes séances et tes repos dans l\'ordre. À la fin, ça recommence au début.',`
    ${SU.cycle.length?`<div class="rows">${SU.cycle.map((k,i)=>{
      const s=SU.sessions[k],name=k?esc(s.name):'le repos';
      return `<div class="su-row" data-c="${k?s.type:'stats'}">${k?`<button class="su-open" onclick="suSession('${k}')"><img src="assets/${s.type}.webp" alt=""><span><b>${name}</b><small>${plural(s.exercises.length,'exercice')}</small></span></button>`:`<div class="su-open off"><i></i><span><b>Repos</b></span></div>`}
        ${moveBtns('suMove',i,SU.cycle.length,name)}<button class="su-mv" aria-label="Retirer ${name}" onclick="suDrop(${i})">${icon('trash')}</button></div>`;
    }).join('')}</div>`:'<div class="panel empty">Ajoute ta première séance pour commencer</div>'}
    <div class="two" style="margin-top:12px"><button class="btn btn-soft" onclick="suAdd('lib')">${icon('plus')}Séance</button><button class="btn btn-soft" onclick="suAdd()">${icon('plus')}Repos</button></div>
    ${SU.cycle.some(k=>k)?`<div class="hint">Environ ${plural(weekGoal(SU.cycle),'séance')} par semaine. Touche une séance pour changer son nom, sa couleur et ses exercices.</div>`:''}`,
    `<button class="btn btn-main" onclick="suSave()">Enregistrer le programme</button>`],

  lib:()=>{
    Object.keys(MORE_SESSIONS).concat(Object.keys(DEFAULT_SESSIONS)).forEach(k=>ensureSession(k,SU.sessions));
    return['Ajouter une séance','Pars de zéro ou reprends une séance déjà prête.',`<div class="rows">
      <button class="btn btn-main" onclick="suNewSession()">${icon('plus')}Nouvelle séance</button>
      ${Object.entries(SU.sessions).map(([k,s])=>`<div class="su-row" data-c="${s.type}"><button class="su-open" onclick="suPickSession('${k}')"><img src="assets/${s.type}.webp" alt=""><span><b>${esc(s.name)}</b><small>${esc(exNames(s))}</small></span></button></div>`).join('')}</div>`];
  },

  session:()=>{
    const s=SU.sessions[SU.key],n=s.exercises.length;
    return['Ta séance','Son nom, sa couleur et ses exercices.',`
      <input class="field su-name" aria-label="Nom de la séance" maxlength="16" placeholder="Nom de la séance" value="${esc(s.name)}" oninput="suName(this.value)">
      <div class="su-types">${TYPES.map((t,i)=>`<button data-c="${t}" class="${t===s.type?'on':''}" aria-label="Couleur ${i+1}" aria-pressed="${t===s.type}" onclick="suType('${t}')"><img src="assets/${t}.webp" alt=""></button>`).join('')}</div>
      ${n?`<div class="rows">${s.exercises.map((x,i)=>`<div class="su-ex"><div class="su-ex-top"><div class="ex-thumb">${thumb(x)}</div><b>${esc(x.name)}</b>
        ${moveBtns('suMoveEx',i,n,esc(x.name))}<button class="su-mv" aria-label="Retirer ${esc(x.name)}" onclick="suDropEx(${i})">${icon('trash')}</button></div>
        <div class="two"><label class="su-f"><input class="field" type="number" inputmode="numeric" value="${x.sets}" onchange="suSets(${i},this)">séries</label><label class="su-f"><input class="field" maxlength="12" value="${esc(x.reps)}" onchange="suReps(${i},this)">reps</label></div></div>`).join('')}</div>`
      :'<div class="panel empty">Aucun exercice pour le moment</div>'}
      <button class="btn btn-soft" style="margin-top:12px" onclick="SU.q='';suGo('pick')">${icon('plus')}Ajouter des exercices</button>`,
      `<button class="btn btn-main" onclick="suBack()">Terminé</button>`];
  },

  pick:()=>['Exercices',`Touche pour ajouter ou retirer de ${esc(SU.sessions[SU.key].name)}.`,`
    <input class="field" type="search" aria-label="Chercher un exercice" placeholder="Chercher ou créer un exercice" oninput="SU.q=this.value;suResults()">
    <div id="suResults">${suResultsHtml()}</div>`,`<button class="btn btn-main" onclick="suBack()">Terminé</button>`]
};
function suSessions(cycle){const s=clone(SU.sessions);cycle.forEach(k=>k&&ensureSession(k,s));return s;}
function suFold(btn){
  const card=btn.parentElement,open=!card.classList.contains('open');
  document.querySelectorAll('.split').forEach(c=>{const on=c===card&&open;c.classList.toggle('open',on);c.querySelector('.fold').classList.toggle('open',on);c.firstElementChild.setAttribute('aria-expanded',on);});
}
function suCycle(id){return[...(id==='custom'?prog().custom:SPLITS.find(s=>s.id===id).cycle)];}
function suDone(){const first=SU.first;closeSetup();if(first)switchPage('home');}
function suChoose(id){
  const cycle=suCycle(id);
  if(!applyProgram(id,cycle,suSessions(cycle)))return;
  suDone();showToast(`C'est parti pour ${progName()}`);
}
// Sans id, on part d'un programme vide
function suCustom(id){
  SU.from=SU.view;SU.cycle=id?suCycle(id):[];SU.sessions=suSessions(SU.cycle);SU.keep=!SU.first&&id===prog().id;SU.dirty=false;
  suGo('edit');
}
function suSave(){
  const empty=SU.cycle.find(k=>k&&!SU.sessions[k].exercises.length),noName=SU.cycle.find(k=>k&&!SU.sessions[k].name.trim());
  if(!SU.cycle.some(k=>k)){showToast('Ajoute au moins une séance','alert');return;}
  if(noName){showToast('Donne un nom à chaque séance','alert');return;}
  if(empty){showToast(`Ajoute un exercice à ${SU.sessions[empty].name}`,'alert');return;}
  // Un split dont on n'a pas touché l'ordre garde son nom
  const same=c=>JSON.stringify(c)===JSON.stringify(SU.cycle),split=SPLITS.find(s=>same(s.cycle));
  if(!applyProgram(split?split.id:'custom',SU.cycle,SU.sessions,SU.keep))return;
  suDone();showToast('Programme enregistré');
}
function suEdit(fn){fn();SU.dirty=true;suRefresh();}
function suMove(i,d){suEdit(()=>swap(SU.cycle,i,d));}
function suDrop(i){suEdit(()=>SU.cycle.splice(i,1));}
function suAdd(view){
  if(SU.cycle.length>=CYCLE_MAX){showToast(`${CYCLE_MAX} jours maximum`,'alert');return;}
  if(view)suGo(view);else suEdit(()=>SU.cycle.push(null));
}
function suSession(k){SU.key=k;suGo('session');}
function suPickSession(k){SU.cycle.push(k);SU.dirty=true;suGo('edit');}
function suNewSession(){
  const k=freshId('S'),used=SU.cycle.filter(x=>x).map(x=>SU.sessions[x].type),count=t=>used.filter(x=>x===t).length;
  SU.sessions[k]={name:`Séance ${new Set(SU.cycle.filter(x=>x)).size+1}`,type:[...TYPES].sort((a,b)=>count(a)-count(b))[0],exercises:[]};
  SU.cycle.push(k);SU.dirty=true;suSession(k);
}
function suName(v){SU.sessions[SU.key].name=v;SU.dirty=true;}
function suType(t){suEdit(()=>SU.sessions[SU.key].type=t);}
function suMoveEx(i,d){suEdit(()=>swap(SU.sessions[SU.key].exercises,i,d));}
function suDropEx(i){suEdit(()=>SU.sessions[SU.key].exercises.splice(i,1));}
function suSets(i,el){const x=SU.sessions[SU.key].exercises[i];x.sets=Math.max(1,Math.min(20,parseInt(el.value)||x.sets));el.value=x.sets;SU.dirty=true;}
function suReps(i,el){const x=SU.sessions[SU.key].exercises[i];x.reps=el.value.trim()||x.reps;el.value=x.reps;SU.dirty=true;}

// ── CHOIX DES EXERCICES ──
function plain(t){return t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function suResultsHtml(){
  const q=plain(SU.q||''),list=catalog(SU.sessions),mine=SU.sessions[SU.key].exercises,groups={};
  list.forEach((x,i)=>{if(plain(x.name+' '+x.muscles).includes(q)){const m=Object.keys(muscleShares(x.muscles))[0]||'Autres';(groups[m]??=[]).push([x,i]);}});
  const typed=(SU.q||'').trim(),create=typed&&!list.some(x=>plain(x.name)===q);
  return `${create?`<div class="panel su-new"><b>Créer « ${esc(typed)} »</b><div class="select"><select class="field" id="suMuscle" aria-label="Muscle principal">${[...MUSCLES,'Abdos'].map(m=>`<option>${m}</option>`).join('')}</select>${icon('chev')}</div><button class="btn btn-main" onclick="suCreateEx()">${icon('plus')}Créer et ajouter</button></div>`:''}
    ${[...MUSCLES,'Abdos','Autres'].filter(m=>groups[m]).map(m=>`<h2>${m}</h2><div class="rows">${groups[m].map(([x,i])=>{
      const on=mine.some(e=>sameName(e.name,x.name));
      return `<button class="row su-pick${on?' on':''}" aria-pressed="${on}" onclick="suToggleEx(${i})"><div class="ex-thumb">${thumb(x)}</div><div class="row-main">${esc(x.name)}<small>${esc(x.muscles)}</small></div><span class="su-tick">${icon(on?'check':'plus')}</span></button>`;
    }).join('')}</div>`).join('')}`;
}
function suResults(){document.getElementById('suResults').innerHTML=suResultsHtml();}
function suAddEx({name,sets,reps,muscles}){
  const ex=SU.sessions[SU.key].exercises;
  ex.push({id:exIdFor(name,SU.sessions,ex),name,sets,reps,muscles});SU.dirty=true;
}
function suToggleEx(i){
  const x=catalog(SU.sessions)[i],s=SU.sessions[SU.key],at=s.exercises.findIndex(e=>sameName(e.name,x.name));
  if(at<0)suAddEx(x);
  else{s.exercises.splice(at,1);SU.dirty=true;}
  suResults();
}
function suCreateEx(){
  suAddEx({name:SU.q.trim().slice(0,60),sets:3,reps:'8-12',muscles:document.getElementById('suMuscle').value});
  showToast('Exercice ajouté');suResults();
}
