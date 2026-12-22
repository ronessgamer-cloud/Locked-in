// ── ACCUEIL ──
const WEEK_PLAN={1:'UP',2:'LO',4:'PU',5:'PL',6:'LE'};
const PLAN_SIZE=Object.keys(WEEK_PLAN).length;

function dayAt(ts,n){const d=new Date(ts);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);}
function dayName(d){return d.toLocaleDateString('fr-FR',{weekday:'long'});}
// Séance commencée et pas encore enregistrée. Des séries cochées sans poids restent dans le brouillon après
// l'enregistrement : une séance déjà enregistrée aujourd'hui ne compte donc plus comme en cours.
function freshDraft(){
  const today=localDay(Date.now()),saved=new Set(getAllHist().filter(e=>localDay(e.date)===today).map(e=>e.sessionKey));
  const d=getDrafts(),k=Object.keys(d).filter(k=>SESSIONS[k]&&!saved.has(k)&&Date.now()-d[k].at<DRAFT_REOPEN_AGE).sort((a,b)=>d[b].at-d[a].at)[0];
  return k||null;
}
// Prochaine séance du programme, sans celles déjà faites cette semaine
function nextPlanned(){
  const monday=weekStart(Date.now(),1),did=new Set(sortedHist().filter(e=>Date.parse(e.date)>=weekStart(Date.now())).map(e=>e.sessionKey));
  for(let n=1;n<=14;n++){
    const d=dayAt(Date.now(),n),k=WEEK_PLAN[d.getDay()];
    if(k&&!(d<monday&&did.has(k)))return{k,when:n===1?'demain':dayName(d)};
  }
}
function setCount(k){return SESSIONS[k].exercises.reduce((a,ex)=>a+visibleSets(ex),0);}

// Ce que l'accueil met en avant : la séance commencée, celle déjà faite, celle du jour, ou le repos
function homeState(){
  const today=localDay(Date.now()),done=sortedHist().filter(e=>localDay(e.date)===today),draft=freshDraft();
  const plan=WEEK_PLAN[new Date().getDay()],next=nextPlanned();
  const later=`Prochaine séance : ${SESSIONS[next.k].name}, ${next.when}`;
  if(draft){
    const n=SESSIONS[draft].exercises.reduce((a,ex)=>a+sd[draft][ex.id].sets.slice(0,visibleSets(ex)).filter(s=>s.done).length,0);
    return{k:draft,kick:'Séance en cours',title:SESSIONS[draft].name,sub:`${plural(n,'série')} sur ${setCount(draft)}`,part:n/Math.max(1,setCount(draft)),btn:'Reprendre'};
  }
  if(done.length){
    const k=SESSIONS[done[done.length-1].sessionKey]?done[done.length-1].sessionKey:cur;
    return{k,kick:'Séance faite',title:SESSIONS[k].name,sub:`${kgText(done.reduce((a,e)=>a+entryKg(e),0))} soulevés aujourd'hui. ${later}`,done:true,btn:'Voir mes stats'};
  }
  if(plan)return{k:plan,kick:'Séance du jour',title:SESSIONS[plan].name,sub:`${plural(SESSIONS[plan].exercises.length,'exercice')}, ${plural(setCount(plan),'série')}`,btn:'Commencer'};
  return{k:next.k,rest:true,kick:'Aujourd\'hui',title:'Repos',sub:later,btn:`Faire ${SESSIONS[next.k].name} quand même`};
}
function homeColor(){const s=homeState();return s.rest?'stats':SESSIONS[s.k].type;}

function openSession(k){switchSession(k);switchPage('workout');}
function homeGo(){const s=homeState();if(s.done)switchPage('stats');else openSession(s.k);}
function homeGoal(id){
  switchPage('stats');
  if(!id){openGoal();return;}
  document.getElementById('goalSec').scrollIntoView({block:'center'});
}

function weekStripHtml(){
  const from=weekStart(Date.now()),today=localDay(Date.now()),by={};
  sortedHist().forEach(e=>{if(Date.parse(e.date)>=from)by[localDay(e.date)]=e.sessionKey;});
  const n=Object.keys(by).length;
  return `<section class="sec"><h2>Ta semaine</h2><div class="panel">
    <div class="days">${[...'LMMJVSD'].map((l,i)=>{
      const d=dayAt(from,i),key=localDay(d),k=by[key],plan=WEEK_PLAN[d.getDay()],type=(SESSIONS[k]||SESSIONS[plan])?.type||'stats';
      const label=`${dayName(d)} : ${k?`${SESSIONS[k]?.name||'séance'} faite`:plan?SESSIONS[plan].name:'repos'}`;
      return `<div class="day${k?' did':plan?' plan':''}${key===today?' now':''}" data-c="${type}" role="img" aria-label="${label}"><span>${l}</span><div>${k?icon('check'):d.getDate()}</div></div>`;
    }).join('')}</div>
    <p class="days-sum">${n?`${plural(n,'séance')} sur ${PLAN_SIZE}${n>=PLAN_SIZE?', semaine pleine':''}`:'Ta première séance de la semaine t\'attend'}</p>
  </div></section>`;
}
function sessionsHtml(){
  const last={};
  sortedHist().forEach(e=>last[e.sessionKey]=e.date);
  const ago=t=>{const n=Math.round((dayAt(Date.now(),0)-dayAt(t,0))/DAY);return n<=0?'Faite aujourd\'hui':n===1?'Faite hier':`Il y a ${n} jours`;};
  return `<section class="sec"><h2>Tes séances</h2><div class="reel">${Object.keys(DEFAULT_SESSIONS).map(k=>`<button class="reel-card" data-c="${SESSIONS[k].type}" onclick="openSession('${k}')">
    <img src="assets/${SESSIONS[k].type}.webp" alt=""><b>${SESSIONS[k].name}</b><span>${last[k]?ago(last[k]):DAYS[k]}</span></button>`).join('')}</div></section>`;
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
