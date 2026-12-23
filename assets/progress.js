// ── BILAN DE LA SEMAINE, OBJECTIFS ET BADGES ──
// Seuls les objectifs sont stockés (li_goals). Le bilan et les badges sont recalculés depuis l'historique,
// ils restent donc justes après un import ou une réinitialisation.
const KEY_GOALS='li_goals';
const DAY=864e5,TREND_DAYS=84;

function getGoals(){return JSON.parse(localStorage.getItem(KEY_GOALS)||'[]');}
function setGoals(g){localStorage.setItem(KEY_GOALS,JSON.stringify(g));}
function kgs(s){return parseFloat(s.w)||0;}
function entryTop(e){return Math.max(0,...e.sets.map(kgs));}
function entryKg(e){return e.sets.reduce((a,s)=>a+kgs(s)*(parseFloat(s.r)||0),0);}
function sortedHist(){return getAllHist().sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));}
function allExercises(){return Object.values(SESSIONS).flatMap(s=>s.exercises);}
function sameName(a,b){return a.trim().toLowerCase()===b.trim().toLowerCase();}

// ── SEMAINES (du lundi au dimanche, heure locale) ──
function weekStart(d,shift=0){
  const x=new Date(d);
  return new Date(x.getFullYear(),x.getMonth(),x.getDate()-(x.getDay()+6)%7+7*shift).getTime();
}
function localDay(d){return new Date(d).toDateString();}

// ── MUSCLES ──
const MUSCLES=['Pecs','Dos','Épaules','Biceps','Triceps','Quads','Ischios','Fessiers','Mollets'];
// L'ordre compte : « Abdos » contient « dos », « Épaules latérales » contient « lat »
const MUSCLE_RE=[
  ['Abdos',/abdo|gainage|oblique|core/],['Épaules',/[ée]paule|delto/],['Pecs',/pec|poitrine/],['Triceps',/tricep/],
  ['Biceps',/bicep|brachi/],['Quads',/quad/],['Ischios',/ischio/],['Fessiers',/fess/],['Mollets',/mollet/],['Dos',/\bdos\b|dorsa|trap|lombaire/]
];
// « Pecs · Épaules » : le premier muscle compte une série entière, les suivants une demie
function muscleShares(text){
  const out={};
  String(text||'').toLowerCase().split(/[·,;/+&]/).forEach(part=>{
    const hit=MUSCLE_RE.find(([,re])=>re.test(part));
    if(hit&&!out[hit[0]])out[hit[0]]=Object.keys(out).length?.5:1;
  });
  return out;
}

// ── RECORDS ──
// Une charge plus lourde que toutes les précédentes sur le même exercice. La première fois ne compte pas.
function getRecords(hist){
  const best={},out=[];
  hist.forEach(e=>{
    const top=entryTop(e),prev=best[e.exId]||0;
    if(prev&&top>prev)out.push({exId:e.exId,t:Date.parse(e.date),kg:top,gain:top-prev});
    if(top>prev)best[e.exId]=top;
  });
  return out;
}

// ── BILAN ──
const WEEK_SETS_LOW=5,WEEK_RECORDS=3;
let weekShift=null;
function weekData(shift){
  const from=weekStart(Date.now(),shift),to=weekStart(Date.now(),shift+1);
  const all=sortedHist(),inWeek=t=>t>=from&&t<to;
  const hist=all.filter(e=>inWeek(Date.parse(e.date))),sets={},exos=allExercises();
  hist.forEach(e=>{
    const share=muscleShares(exos.find(x=>x.id===e.exId)?.muscles);
    Object.keys(share).forEach(m=>sets[m]=(sets[m]||0)+share[m]*e.sets.length);
  });
  const records={};
  getRecords(all).filter(r=>inWeek(r.t)).forEach(r=>{
    const ex=exos.find(x=>x.id===r.exId),name=ex?.name||r.exId,old=records[name];
    records[name]={ex:ex||{name,muscles:''},name,kg:Math.max(r.kg,old?.kg||0),gain:r.gain+(old&&old.exId===r.exId?old.gain:0),exId:r.exId};
  });
  return{from,to,days:new Set(hist.map(e=>localDay(e.date))).size,kg:hist.reduce((a,e)=>a+entryKg(e),0),sets,records:Object.values(records).sort((a,b)=>b.gain/b.kg-a.gain/a.kg)};
}
function weekLabel(w,shift){
  if(!shift)return 'Cette semaine';
  if(shift===-1)return 'Semaine dernière';
  return `${curveDate(w.from)} au ${curveDate(w.to-DAY/2)}`;
}
function listFr(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' et '+a[a.length-1];}
function kgText(kg){return kg>=10000?`${fmt((kg/1000).toFixed(1).replace('.0',''))} t`:`${Math.round(kg).toLocaleString('fr-FR')} kg`;}

function weekHtml(){
  const hist=getAllHist();
  if(!hist.length)return `<h2>Bilan de la semaine</h2><div class="panel empty">Enregistre une séance et ton bilan s'affichera ici</div>`;
  // Un lundi matin, la semaine en cours est vide : on ouvre sur la précédente
  if(weekShift===null)weekShift=!weekData(0).days&&weekData(-1).days?-1:0;
  const w=weekData(weekShift),before=weekData(weekShift-1),live=!weekShift;
  const first=weekStart(Math.min(...hist.map(e=>Date.parse(e.date))));
  const rows=MUSCLES.concat(w.sets.Abdos?['Abdos']:[]).map(m=>[m,w.sets[m]||0]);
  const scale=Math.max(10,...rows.map(r=>r[1]));
  const none=rows.filter(r=>!r[1]).map(r=>r[0]),low=rows.filter(r=>r[1]&&r[1]<WEEK_SETS_LOW).map(r=>r[0]);
  let advice='';
  if(!w.days)advice=live?'Aucune séance pour le moment cette semaine.':'Aucune séance cette semaine-là.';
  else if(live)advice=none.length?`Encore à travailler cette semaine : ${listFr(none)}.`:'Tous tes muscles ont travaillé cette semaine.';
  else if(none.length||low.length)advice=[none.length&&`Oublié : ${listFr(none)}.`,low.length&&`Un peu léger : ${listFr(low)}.`].filter(Boolean).join(' ');
  else advice='Aucun muscle négligé, belle semaine.';
  // La semaine en cours n'est pas finie, la comparer à une semaine complète serait trompeur
  const diff=!live&&w.kg&&before.kg?Math.round((w.kg/before.kg-1)*100):null;
  const vs=diff===null?'soulevés':`soulevés, ${diff>0?'+':diff<0?'−':''}${Math.abs(diff)} %`;
  return `<div class="week-head"><h2>${weekLabel(w,weekShift)}</h2>
      <button class="step" aria-label="Semaine précédente" ${w.from<=first?'disabled':''} onclick="moveWeek(-1)">${icon('chev')}</button>
      <button class="step next" aria-label="Semaine suivante" ${live?'disabled':''} onclick="moveWeek(1)">${icon('chev')}</button>
    </div>
    <div class="panel">
      <div class="week-nums">
        <div><div class="big">${w.days}</div><div class="lbl">${w.days>1?'séances':'séance'}</div></div>
        <div><div class="big">${kgText(w.kg)}</div><div class="lbl">${vs}</div></div>
        <div><div class="big">${w.records.length}</div><div class="lbl">${w.records.length>1?'records':'record'}</div></div>
      </div>
      <div class="lbl">Séries par muscle</div>
      <div class="mus">${rows.map(([m,v],i)=>`<div class="mus-row${v?'':' off'}"><span>${m}</span><div class="mus-bar">${v?`<i style="width:${v/scale*100}%;--n:${i}"></i>`:''}</div><b>${fmt(v)}</b></div>`).join('')}</div>
      <p class="advice">${advice}</p>
    </div>
    ${w.records.length?`<div class="rows" style="margin-top:8px">${w.records.slice(0,WEEK_RECORDS).map(r=>`<div class="row"><div class="ex-thumb">${thumb(r.ex)}</div>
      <div class="row-main">${esc(r.name)}<small>Record battu, +${fmt(+r.gain.toFixed(2))} kg</small></div><div class="row-val up">${fmt(r.kg)} kg</div></div>`).join('')}${w.records.length>WEEK_RECORDS?`<div class="news-more">Et ${w.records.length-WEEK_RECORDS>1?`${w.records.length-WEEK_RECORDS} autres records`:'un autre record'}</div>`:''}</div>`:''}
    <div class="hint">Le muscle principal d'un exercice compte une série, les autres une demi-série.</div>`;
}
function moveWeek(n){weekShift=Math.min(0,weekShift+n);document.getElementById('weekSec').innerHTML=weekHtml();}

// ── OBJECTIFS ──
// Le même exercice peut exister dans deux séances (Overhead Press) : les deux comptent
function goalExercise(g){return allExercises().find(x=>x.id===g.exId)||{id:g.exId,name:g.name,muscles:''};}
function goalHist(ex,hist){
  const ids=new Set([ex.id,...allExercises().filter(x=>sameName(x.name,ex.name)).map(x=>x.id)]);
  return hist.filter(e=>ids.has(e.exId));
}
function bestKg(hist){return Math.max(0,...hist.map(entryTop));}

// Droite de tendance sur les charges max des douze dernières semaines
function goalForecast(hist,kg){
  const days={},now=Date.now();
  hist.forEach(e=>{const t=Date.parse(e.date),v=entryTop(e),d=localDay(t);if(v&&t>now-TREND_DAYS*DAY&&(!days[d]||v>days[d].v))days[d]={t,v};});
  const p=Object.values(days),n=p.length;
  if(n<3||p[n-1].t-p[0].t<10*DAY)return{text:'Date estimée après quelques séances de plus'};
  const mt=p.reduce((a,x)=>a+x.t,0)/n,mv=p.reduce((a,x)=>a+x.v,0)/n;
  const slope=p.reduce((a,x)=>a+(x.t-mt)*(x.v-mv),0)/p.reduce((a,x)=>a+(x.t-mt)**2,0);
  if(slope*30*DAY<.1)return{text:'Charge stable en ce moment, pas de date estimée'};
  const t=now+(kg-bestKg(hist))/slope;
  if(t-now>730*DAY)return{text:'À ton rythme, dans plus de deux ans'};
  const d=new Date(t),far=t-now>60*DAY;
  return{t,text:far?`À ton rythme, vers ${d.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}`:`À ton rythme, vers le ${d.toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`};
}
function goalState(g,hist){
  const ex=goalExercise(g),h=goalHist(ex,hist),hit=h.find(e=>entryTop(e)>=g.kg);
  return{g,ex,best:bestKg(h),done:!!hit,at:hit&&Date.parse(hit.date),hist:h};
}
function goalsHtml(){
  const hist=sortedHist(),list=getGoals().filter(g=>!g.hidden).map(g=>goalState(g,hist)).sort((a,b)=>a.done-b.done);
  return `<h2>Objectifs</h2>
    <div class="rows">${list.map(s=>`<button class="row goal${s.done?' done':''}" onclick="openGoal('${s.g.id}')">
      <div class="ex-thumb">${thumb(s.ex)}<div class="ex-tick">${icon('check')}</div></div>
      <div class="row-main">${esc(s.ex.name)}<div class="meter"><i style="width:${Math.min(100,s.best/s.g.kg*100)}%"></i></div>
        <small>${s.done?`Atteint le ${curveDate(s.at)}`:s.best?goalForecast(s.hist,s.g.kg).text:'Pas encore de charge enregistrée'}</small></div>
      <div class="row-val">${s.done?'':`<span class="goal-now">${fmt(s.best)} / </span>`}${fmt(s.g.kg)} kg</div>
    </button>`).join('')}
    ${list.length?'':`<div class="panel empty">Choisis une charge à atteindre, par exemple 100 kg au développé couché</div>`}
    <button class="btn btn-soft" onclick="openGoal()">${icon('plus')}Nouvel objectif</button></div>`;
}

let goalId=null;
function openGoal(id=null){
  const hist=sortedHist(),g=getGoals().find(x=>x.id===id),st=g&&goalState(g,hist);
  goalId=id;
  const seen=[],exos=activeExercises().filter(x=>!seen.some(n=>sameName(n,x.name))&&seen.push(x.name));
  document.getElementById('goalTitle').textContent=st?.done?'Objectif atteint':g?'Modifier l\'objectif':'Nouvel objectif';
  document.getElementById('goalBody').innerHTML=st
    ?`<p style="margin-bottom:14px">${esc(st.ex.name)}${st.done?`, ${fmt(g.kg)} kg le ${curveDate(st.at)}. Bien joué.`:''}</p>`
    :`<label class="lbl" for="goalEx">Exercice</label><div class="select"><select class="field" id="goalEx" onchange="goalHints()">${exos.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>${icon('chev')}</div>`;
  if(!st?.done)document.getElementById('goalBody').innerHTML+=`<label class="lbl" for="goalKg">Charge à soulever (kg)</label>
    <input class="field goal-kg" id="goalKg" type="number" inputmode="decimal" step="0.5" value="${g?g.kg:''}">
    <div class="presets" id="goalPresets"></div>`;
  document.getElementById('goalActions').innerHTML=(st?.done?'':`<button class="btn btn-main" onclick="saveGoal()">${g?'Enregistrer':'Créer l\'objectif'}</button>`)
    +(g?`<button class="btn btn-danger" onclick="removeGoal()">${st.done?'Retirer de la liste':'Supprimer l\'objectif'}</button>`:'')
    +`<button class="btn btn-soft" onclick="closeModal('goalModal')">${st?.done?'Fermer':'Annuler'}</button>`;
  if(!st?.done)goalHints();
  document.getElementById('goalModal').classList.add('open');
}
function pickedExercise(){
  const g=getGoals().find(x=>x.id===goalId);
  return g?goalExercise(g):allExercises().find(x=>x.id===document.getElementById('goalEx').value);
}
// Trois charges rondes au-dessus du record actuel
function goalHints(){
  const best=bestKg(goalHist(pickedExercise(),getAllHist())),step=best>=60?10:best>=20?5:2.5,box=document.getElementById('goalPresets');
  const from=(Math.floor(best/step)+1)*step;
  box.innerHTML=best?[0,1,2].map(i=>from+i*step).map(v=>`<button class="preset" onclick="document.getElementById('goalKg').value=${v}">${fmt(v)} kg</button>`).join(''):'';
  document.getElementById('goalKg').placeholder=best?`Ton record : ${fmt(best)} kg`:'Ex : 100';
}
function saveGoal(){
  const ex=pickedExercise(),kg=parseFloat(document.getElementById('goalKg').value),goals=getGoals();
  if(!ex)return;
  if(!(kg>0&&kg<=1000)){showToast('Entre une charge valide','alert');return;}
  if(bestKg(goalHist(ex,getAllHist()))>=kg){showToast('Déjà soulevé, vise plus haut','alert');return;}
  const g=goals.find(x=>x.id===goalId);
  if(g)g.kg=kg;else goals.push({id:'g_'+Date.now(),exId:ex.id,name:ex.name,kg,date:new Date().toISOString()});
  setGoals(goals);closeModal('goalModal');renderGoals();
  showToast(g?'Objectif modifié':'Objectif créé');
}
function removeGoal(){
  const hist=sortedHist();
  // Un objectif atteint est seulement masqué : il compte toujours pour son badge
  setGoals(getGoals().flatMap(g=>g.id!==goalId?[g]:goalState(g,hist).done?[{...g,hidden:true}]:[]));
  closeModal('goalModal');renderGoals();showToast('Objectif retiré','trash');
}
function renderGoals(){const el=document.getElementById('goalSec');if(el)el.innerHTML=goalsHtml();}

// ── BADGES ──
const STEADY_WEEK=3;
const BADGES=[
  {k:'seances',c:'upper',name:'Assiduité',steps:[1,10,25,50,100,200],unit:n=>plural(n,'séance'),about:'Le nombre total de séances enregistrées.'},
  {k:'tonnes',c:'lower',name:'Tonnage',steps:[10,50,100,250,500,1000],unit:n=>plural(n,'tonne'),about:'Tout le poids soulevé, répétition après répétition.'},
  {k:'records',c:'push',name:'Records',steps:[1,10,25,50,100],unit:n=>plural(n,'record'),about:'Chaque fois que tu dépasses ta charge max sur un exercice.'},
  {k:'regularite',c:'pull',name:'Régularité',steps:[2,4,8,12,26,52],unit:n=>plural(n,'semaine')+' de suite',about:`Ta plus longue série de semaines avec au moins ${STEADY_WEEK} séances, ou toutes celles prévues si ton programme en a moins.`},
  {k:'complete',c:'legs',name:'Semaine pleine',steps:[1,4,10,25,52],unit:n=>n>1?`${n} semaines pleines`:'1 semaine pleine',about:'Les semaines où tu as fait toutes les séances prévues par ton programme.'},
  {k:'objectifs',c:'stats',name:'Objectifs',steps:[1,3,5,10,20],unit:n=>n>1?`${n} objectifs atteints`:'1 objectif atteint',about:'Les objectifs de charge que tu as atteints.'}
];
function badgeValues(hist=sortedHist()){
  const weeks={};
  hist.forEach(e=>{const w=weekStart(e.date);(weeks[w]=weeks[w]||{days:new Set(),done:new Set()});weeks[w].days.add(localDay(e.date));weeks[w].done.add(localDay(e.date)+e.sessionKey);});
  let run=0,longest=0,prev=null;
  Object.keys(weeks).map(Number).sort((a,b)=>a-b).filter(w=>weeks[w].days.size>=Math.min(STEADY_WEEK,weekTarget(w))).forEach(w=>{
    run=prev!==null&&weekStart(prev,1)===w?run+1:1;prev=w;longest=Math.max(longest,run);
  });
  return{
    seances:getStreak(),tonnes:Math.floor(hist.reduce((a,e)=>a+entryKg(e),0)/1000),records:getRecords(hist).length,regularite:longest,
    complete:Object.keys(weeks).filter(w=>weeks[w].done.size>=weekTarget(+w)).length,objectifs:getGoals().filter(g=>goalState(g,hist).done).length
  };
}
function badgeLevel(b,v){return b.steps.filter(s=>v>=s).length;}
function medal(b){return `<img class="medal" src="assets/medals/${b.k}.webp" alt="" width="420" height="420">`;}
function badgesHtml(){
  const vals=badgeValues();
  return `<h2>Badges</h2><div class="badges">${BADGES.map(b=>{
    const lv=badgeLevel(b,vals[b.k]);
    return `<button class="badge${lv?'':' locked'}" data-c="${b.c}" onclick="openBadge('${b.k}')">${medal(b)}<b>${b.name}</b>
      <span>${lv?b.unit(b.steps[lv-1]):'À débloquer'}</span><div class="pips">${b.steps.map((_,i)=>`<i class="${i<lv?'on':''}"></i>`).join('')}</div></button>`;
  }).join('')}</div>`;
}
function openBadge(k){
  const b=BADGES.find(x=>x.k===k),v=badgeValues()[k],lv=badgeLevel(b,v),next=b.steps[lv];
  document.getElementById('badgeSheet').dataset.c=b.c;
  document.getElementById('badgeBody').innerHTML=`<div class="badge-big${lv?'':' locked'}">${medal(b)}</div>
    <h2>${b.name}</h2><p>${b.about}</p>
    <div class="badge-next"><b>${lv?`Niveau ${lv} sur ${b.steps.length}`:'Pas encore débloqué'}</b><span>${fmt(v)}${next?` / ${next}`:''}</span></div>
    <div class="meter"><i style="width:${next?v/next*100:100}%"></i></div>
    <p style="margin-top:10px">${next?`Prochain niveau : ${b.unit(next)}.`:'Niveau maximum atteint.'}</p>`;
  document.getElementById('badgeModal').classList.add('open');
}

// ── FIN DE SÉANCE ──
// Photo de l'état avant l'enregistrement, comparée ensuite pour annoncer ce qui vient d'être gagné
function progressSnapshot(){
  const hist=sortedHist(),vals=badgeValues(hist);
  return{goals:getGoals().filter(g=>goalState(g,hist).done).map(g=>g.id),levels:BADGES.map(b=>badgeLevel(b,vals[b.k]))};
}
function partyNews(before){
  const now=progressSnapshot(),goals=getGoals().filter(g=>now.goals.includes(g.id)&&!before.goals.includes(g.id));
  const news=goals.map(g=>({b:BADGES[5],title:'Objectif atteint',text:`${esc(goalExercise(g).name)}, ${fmt(g.kg)} kg`}));
  BADGES.forEach((b,i)=>{if(now.levels[i]>before.levels[i])news.push({b,title:'Badge débloqué',text:`${b.name}, ${b.unit(b.steps[now.levels[i]-1])}`});});
  const more=news.length-2;
  return news.slice(0,2).map(n=>`<div class="news" data-c="${n.b.c}">${medal(n.b)}<div><b>${n.title}</b><span>${n.text}</span></div></div>`).join('')
    +(more>0?`<div class="news-more">Et ${more} autre${more>1?'s':''} dans tes stats</div>`:'');
}
