// ── ACCUEIL ──
// Le programme est une suite, pas des jours fixes : il est recalculé depuis l'historique.
// Un jour sans séance enregistrée est un repos, et la suite se décale. Sa composition vient de program.js.
// Séance choisie un jour de repos : {day,k}. Elle ne vaut que pour ce jour-là, donc elle n'est pas dans la sauvegarde.
const KEY_PICK='li_pick';

function dayAt(ts,n){const d=new Date(ts);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);}
function dayName(d){return d.toLocaleDateString('fr-FR',{weekday:'long'});}
// Séance commencée et pas encore enregistrée. Des séries cochées sans poids restent dans le brouillon après
// l'enregistrement : une séance déjà enregistrée aujourd'hui ne compte donc plus comme en cours.
function freshDraft(){
  const today=localDay(Date.now()),saved=new Set(getAllHist().filter(e=>localDay(e.date)===today).map(e=>e.sessionKey));
  const d=getDrafts(),k=Object.keys(d).filter(k=>sessionKeys().includes(k)&&!saved.has(k)&&Date.now()-d[k].at<DRAFT_REOPEN_AGE).sort((a,b)=>d[b].at-d[a].at)[0];
  return k||null;
}
function getPick(){
  try{const p=JSON.parse(localStorage.getItem(KEY_PICK));return p&&p.day===localDay(Date.now())&&sessionKeys().includes(p.k)?p.k:null;}catch(e){return null;}
}
// Avance d'une séance dans le programme. Une séance sautée reste à faire dans le même tour ;
// refaire une séance du tour en cours reprend le programme à partir d'elle. La même séance peut revenir
// plusieurs fois dans un tour, donc round et prev retiennent des places dans slots, pas des séances.
function nextSlot(st,slots){return slots.findIndex((_,i)=>!st.round.includes(i));}
function planStep(st,slots,k,day){
  if(st.prev===null||k!==slots[st.prev].k||k===slots[nextSlot(st,slots)].k){
    let at=slots.findIndex((s,i)=>s.k===k&&!st.round.includes(i));
    if(at<0)at=slots.findLastIndex(s=>s.k===k);
    st.round=st.prev===null||st.round.includes(at)?slots.slice(0,at+1).map((_,i)=>i):[...st.round,at];
    if(st.round.length===slots.length)st.round=[];
    st.prev=at;
  }
  st.day=day;
}
// Les séances à venir sur deux tours de programme, aujourd'hui compris s'il reste à faire : [{k,d,n}], n = jours d'attente
function getPlan(){
  const slots=planSlots(),st={round:[],prev:null,day:null},seen=new Set(),now=Date.now(),today=localDay(now),out=[],hist=sortedHist();
  hist.forEach(e=>{
    const day=localDay(e.date),id=day+e.sessionKey;
    if(Date.parse(e.date)<prog().since||!slots.some(s=>s.k===e.sessionKey)||seen.has(id))return;
    seen.add(id);planStep(st,slots,e.sessionKey,day);
  });
  const draft=freshDraft(),started=draft&&localDay(getDrafts()[draft].at)===today?draft:null;
  const trained=hist.some(e=>localDay(e.date)===today&&SESSIONS[e.sessionKey]);
  for(let n=trained?1:0;n<2*prog().cycle.length+2;n++){
    const d=dayAt(now,n),chosen=n?null:started||getPick();
    if(!chosen&&st.prev!==null&&Math.round((d-dayAt(st.day,0))/DAY)<=slots[st.prev].rest)continue;
    const k=chosen||slots[nextSlot(st,slots)].k;
    out.push({k,d,n});planStep(st,slots,k,localDay(d));
  }
  return out;
}
function planWhen(p){return !p?'plus tard':p.n===0?'aujourd\'hui':p.n===1?'demain':p.n<7?dayName(p.d):`dans ${p.n} jours`;}
function setCount(k){return SESSIONS[k].exercises.reduce((a,ex)=>a+visibleSets(ex),0);}

// Ce que l'accueil met en avant : la séance commencée, celle déjà faite, celle du jour, ou le repos
function homeState(){
  const today=localDay(Date.now()),done=sortedHist().filter(e=>localDay(e.date)===today),draft=freshDraft();
  const plan=getPlan(),todo=plan[0].n?null:plan[0].k,next=plan.find(p=>p.n);
  const later=`Prochaine séance : ${esc(SESSIONS[next.k].name)}, ${planWhen(next)}`;
  if(draft){
    const n=SESSIONS[draft].exercises.reduce((a,ex)=>a+sd[draft][ex.id].sets.slice(0,visibleSets(ex)).filter(s=>s.done).length,0);
    return{k:draft,kick:'Séance en cours',title:esc(SESSIONS[draft].name),sub:`${plural(n,'série')} sur ${setCount(draft)}`,part:n/Math.max(1,setCount(draft)),btn:'Reprendre'};
  }
  if(done.length){
    const k=SESSIONS[done[done.length-1].sessionKey]?done[done.length-1].sessionKey:cur;
    return{k,kick:'Séance faite',title:esc(SESSIONS[k].name),sub:`${kgText(done.reduce((a,e)=>a+entryKg(e),0))} soulevés aujourd'hui. ${later}`,done:true,btn:'Voir mes stats'};
  }
  if(todo)return{k:todo,kick:'Séance du jour',title:esc(SESSIONS[todo].name),sub:`${plural(SESSIONS[todo].exercises.length,'exercice')}, ${plural(setCount(todo),'série')}`,btn:'Commencer'};
  return{k:next.k,rest:true,kick:'Aujourd\'hui',title:'Repos',sub:later,btn:`Faire ${esc(SESSIONS[next.k].name)} quand même`};
}
function homeColor(){const s=homeState();return s.rest?'stats':SESSIONS[s.k].type;}

// Les onglets et le haut de la page Séance donnent le prochain jour de chaque séance
function updatePlanLabels(){
  const plan=getPlan(),today=localDay(Date.now()),next=k=>plan.find(p=>p.k===k);
  sessionKeys().forEach(k=>{const p=next(k);document.querySelector(`#tab-${k} span`).textContent=!p||p.n>6?(p?`J+${p.n}`:''):p.n?capital(p.d.toLocaleDateString('fr-FR',{weekday:'short'}).slice(0,3)):'Auj.';});
  const done=getAllHist().some(e=>e.sessionKey===cur&&localDay(e.date)===today),ex=SESSIONS[cur].exercises;
  document.getElementById('heroSub').textContent=`${done?'Faite aujourd\'hui':capital(planWhen(next(cur)))}, ${plural(ex.length,'exercice')}, ${plural(setCount(cur),'série')}`;
}
function openSession(k){switchSession(k);switchPage('workout');}
function homeGo(){
  const s=homeState();
  if(s.done){switchPage('stats');return;}
  if(s.rest){
    localStorage.setItem(KEY_PICK,JSON.stringify({day:localDay(Date.now()),k:s.k}));
    updatePlanLabels();
    showToast(`Jour de ${SESSIONS[s.k].name}, la suite est décalée`);
  }
  openSession(s.k);
}
function homeGoal(id){
  switchPage('stats');
  if(!id){openGoal();return;}
  document.getElementById('goalSec').scrollIntoView({block:'center'});
}

function weekStripHtml(){
  const from=weekStart(Date.now()),today=localDay(Date.now()),by={},plan=Object.fromEntries(getPlan().map(p=>[localDay(p.d),p.k]));
  sortedHist().forEach(e=>{if(Date.parse(e.date)>=from)by[localDay(e.date)]=e.sessionKey;});
  const n=Object.keys(by).length;
  return `<section class="sec"><h2>Ta semaine</h2><div class="panel">
    <div class="days">${[...'LMMJVSD'].map((l,i)=>{
      const d=dayAt(from,i),key=localDay(d),k=by[key],todo=k?null:plan[key],s=SESSIONS[k||todo],type=s?.type||'stats';
      const label=`${dayName(d)} : ${k?`${esc(SESSIONS[k]?.name||'séance')} faite`:todo?esc(s.name):'repos'}`;
      return `<div class="day${k?' did':todo?' plan':''}${key===today?' now':''}" data-c="${type}" role="img" aria-label="${label}"><span>${l}</span><div>${k?icon('check'):d.getDate()}</div><small>${s?esc(s.name):k?'Séance':'Repos'}</small></div>`;
    }).join('')}</div>
    <p class="days-sum">${n?`${plural(n,'séance')} sur ${weekGoal()}${n>=weekGoal()?', semaine pleine':''}`:'Ta première séance de la semaine t\'attend'}</p>
  </div></section>`;
}
function capital(t){return t[0].toUpperCase()+t.slice(1);}
function sessionsHtml(){
  const last={},plan=getPlan();
  sortedHist().forEach(e=>last[e.sessionKey]=e.date);
  const ago=t=>{const n=Math.round((dayAt(Date.now(),0)-dayAt(t,0))/DAY);return n<=0?'Faite aujourd\'hui':n===1?'Faite hier':`Il y a ${n} jours`;};
  return `<section class="sec"><h2>Tes séances</h2><div class="reel">${sessionKeys().map(k=>`<button class="reel-card" data-c="${SESSIONS[k].type}" onclick="openSession('${k}')">
    <img src="assets/${SESSIONS[k].type}.webp" alt=""><b>${esc(SESSIONS[k].name)}</b><span>${last[k]?ago(last[k]):capital(planWhen(plan.find(p=>p.k===k)))}</span></button>`).join('')}</div></section>`;
}
// L'objectif et le badge les plus proches d'être atteints
function reachHtml(){
  const hist=sortedHist(),vals=badgeValues(hist);
  const goal=getGoals().filter(g=>!g.hidden).map(g=>goalState(g,hist)).filter(s=>!s.done).sort((a,b)=>b.best/b.g.kg-a.best/a.g.kg)[0];
  const badge=BADGES.map(b=>({b,v:vals[b.k],next:b.steps[badgeLevel(b,vals[b.k])]})).filter(x=>x.next).sort((x,y)=>y.v/y.next-x.v/x.next)[0];
  return `<section class="sec"><h2>À portée</h2><div class="rows">
    ${goal?`<button class="row goal" onclick="homeGoal('${goal.g.id}')"><div class="ex-thumb">${thumb(goal.ex)}</div>
      <div class="row-main">${esc(goal.ex.name)}<div class="meter"><i style="width:${goal.best/goal.g.kg*100}%"></i></div><small>${goal.best?`Encore ${fmt(+(goal.g.kg-goal.best).toFixed(2))} kg à gagner`:'Pas encore de charge enregistrée'}</small></div>
      <div class="row-val">${fmt(goal.g.kg)} kg</div></button>`
    :`<button class="btn btn-soft" onclick="homeGoal()">${icon('plus')}Te fixer un objectif</button>`}
    ${badge?`<button class="row goal" data-c="${badge.b.c}" onclick="openBadge('${badge.b.k}')">${medal(badge.b)}
      <div class="row-main">Badge ${badge.b.name}<div class="meter"><i style="width:${badge.v/badge.next*100}%"></i></div><small>Prochain niveau : ${badge.b.unit(badge.next)}</small></div>
      <div class="row-val"><span class="goal-now">${fmt(badge.v)} / </span>${badge.next}</div></button>`:''}
  </div></section>`;
}
function renderHome(){
  const s=homeState();
  document.getElementById('homeImg').src=`assets/${s.rest?'stats':SESSIONS[s.k].type}.webp`;
  document.getElementById('homeText').innerHTML=`<div class="home-kick">${s.done?icon('check'):''}${s.kick}</div>
    <h1 class="hero-title">${s.title}</h1><div class="hero-sub">${s.sub}</div>
    ${s.part===undefined?'':`<div class="meter"><i style="width:${s.part*100}%;background:var(--done)"></i></div>`}
    <button class="btn btn-main" onclick="homeGo()">${s.btn}</button>`;
  document.getElementById('homeStreak').textContent=getStreak();
  document.getElementById('homeContent').innerHTML=weekStripHtml()+sessionsHtml()+reachHtml();
  setColor();
}

// ── INTRO ──
// L'animation est en CSS et démarre avant ce fichier. Ici on lance l'arrivée de l'accueil quand le logo s'ouvre, puis on enlève l'intro.
function runIntro(arrive){
  const el=document.getElementById('intro');
  if(!el){arrive();return;}
  let shown=false;
  const show=()=>{if(!shown){shown=true;arrive();}},end=()=>{show();el.remove();};
  if(getComputedStyle(el).visibility==='hidden'){end();return;}
  el.addEventListener('animationstart',e=>{if(e.animationName==='through')show();});
  el.addEventListener('animationend',e=>{if(e.animationName==='gone')end();});
  el.addEventListener('click',end);
}
