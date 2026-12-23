// ── CHRONO DE REPOS ──
// Il s'ouvre en plein écran quand une série est validée. La couleur de la séance se vide avec le temps.
// Le temps restant est calculé depuis l'heure de fin : il reste juste si le téléphone a été verrouillé,
// et l'heure de fin est gardée (li_rest) au cas où iOS ferme l'appli pendant le repos.
const KEY_REST='li_rest',REST_STEP=15,REST_GO=1900;
let timerInterval=null,restEnd=0,restTotal=0,restLast=null,restGo=null,wakeLock=null;
const restEl=id=>document.getElementById(id);

function restLeft(){return Math.max(0,Math.ceil((restEnd-Date.now())/1000));}
function restOpen(){return restEl('rest').classList.contains('open');}

// from : l'élément touché, d'où part l'ouverture
function runTimer(from,secs=timerSel){beginRest(Date.now()+secs*1000,secs,from);}
function beginRest(end,total,from){
  clearTimeout(restGo);clearInterval(timerInterval);
  restEnd=end;restTotal=total;restLast=null;
  localStorage.setItem(KEY_REST,JSON.stringify({end,total}));
  restEl('rest').classList.remove('over');
  restEl('rest').dataset.c=SESSIONS[cur].type;
  restEl('timerBanner').classList.add('visible');
  // Pas de transition : le niveau repart plein d'un coup
  setLevel(restLeft()/total,false);
  tick();timerInterval=setInterval(tick,200);
  openRest(from);
}
function restoreRest(){
  let r=null;
  try{r=JSON.parse(localStorage.getItem(KEY_REST));}catch(e){}
  if(r&&r.total>0&&r.end>Date.now()&&r.end-Date.now()<=r.total*1000)beginRest(r.end,r.total);
  else localStorage.removeItem(KEY_REST);
}

function tick(){
  const left=restLeft();
  if(left===restLast)return;
  if(!left){endRest();return;}
  if(left<=3)playTick();
  showSeconds(left);
}
function showSeconds(left){
  const text=left<60?String(left):mmss(left),old=restLast===null?'':restLast<60?String(restLast):mmss(restLast);
  restLast=left;
  // Seuls les chiffres qui changent bougent
  const same=old.length===text.length;
  restText('.rest-num',[...text].map((c,i)=>c===':'?'<i>:</i>':`<b${same&&old[i]!==c?' class="roll"':''}>${c}</b>`).join(''));
  document.querySelectorAll('.rest-num').forEach(n=>n.classList.toggle('short',left<60));
  restEl('rest').classList.toggle('soon',left<=5);
  setLevel((left-1)/restTotal,true);
  restEl('timerValue').textContent=mmss(left);
  restEl('timerRing').style.strokeDashoffset=1-left/restTotal;
  restEl('timerBanner').classList.toggle('soon',left<=5);
}
function restText(sel,html){document.querySelectorAll('#rest '+sel).forEach(el=>el.innerHTML=html);}
function setLevel(v,smooth){
  const r=restEl('rest');
  r.classList.toggle('jump',!smooth);
  r.style.setProperty('--gone',`${(1-Math.max(0,Math.min(1,v)))*100}%`);
  if(!smooth)void r.offsetWidth;
}

// Prochaine série à faire : d'abord dans le même exercice, puis dans les suivants
let restFrom=null;
function nextSet(){
  const exos=SESSIONS[cur].exercises,at=Math.max(0,exos.findIndex(e=>e.id===restFrom));
  for(const ex of [...exos.slice(at),...exos.slice(0,at)]){
    const n=visibleSets(ex),i=sd[cur][ex.id].sets.slice(0,n).findIndex(s=>!s.done);
    if(i>=0)return{ex,i,n};
  }
  return null;
}
function nextHtml(){
  const next=nextSet();
  if(!next)return '';
  const{ex,i,n}=next,set=sd[cur][ex.id].sets[i],g=ghost(ex.id,i),w=set.w||g.w,r=set.r||g.r;
  return `<span>Ensuite, série ${i+1} sur ${n}</span><strong>${esc(ex.name)}</strong>${w&&r?`<span>${set.w&&set.r?'':'Prévu : '}${esc(fmt(w))} kg × ${esc(r)}</span>`:''}`;
}

function openRest(from){
  const r=restEl('rest'),b=(from||restEl('timerBanner')).getBoundingClientRect();
  r.style.setProperty('--x',`${b.left+b.width/2}px`);
  r.style.setProperty('--y',`${b.top+b.height/2}px`);
  // Fixe le point de départ avant d'animer, sinon le cercle glisse depuis l'ancien
  r.style.transition='none';void r.offsetWidth;r.style.transition='';
  restText('.rest-next',nextHtml());
  r.classList.add('open');
  document.activeElement?.blur?.();
  keepAwake();
}
// Réduit le chrono : il continue dans le bandeau
function shrinkRest(){
  const r=restEl('rest'),b=restEl('timerBanner').getBoundingClientRect();
  r.style.setProperty('--x',`${b.left+40}px`);
  r.style.setProperty('--y',`${b.top+b.height/2}px`);
  r.classList.remove('open');
  letSleep();
}
function addRest(s){
  const left=restLeft()+s;
  if(!timerInterval)return;
  if(left<=0){stopTimer();return;}
  restEnd+=s*1000;restTotal=Math.max(restTotal,left);
  localStorage.setItem(KEY_REST,JSON.stringify({end:restEnd,total:restTotal}));
  tick();
}
function endRest(){
  const open=restOpen();
  clearInterval(timerInterval);timerInterval=null;
  localStorage.removeItem(KEY_REST);
  restEl('timerBanner').classList.remove('visible');
  navigator.vibrate?.([120,80,120]);
  playEnd();
  if(!open){showToast('Repos terminé, go !');return;}
  restText('.rest-num','<b>GO</b>');
  document.querySelectorAll('.rest-num').forEach(n=>n.classList.add('short'));
  restEl('rest').classList.remove('soon');
  restEl('rest').classList.add('over');
  restEl('rest').dataset.c='stats';
  setLevel(1,true);
  restGo=setTimeout(stopTimer,REST_GO);
}
function stopTimer(){
  clearTimeout(restGo);clearInterval(timerInterval);timerInterval=null;
  localStorage.removeItem(KEY_REST);
  quietSound();
  if(restOpen())shrinkRest();
  restEl('timerBanner').classList.remove('visible');
}

// L'écran reste allumé tant que le chrono est en grand
async function keepAwake(){
  if(wakeLock||!navigator.wakeLock)return;
  try{
    const lock=await navigator.wakeLock.request('screen');
    if(!restOpen()||wakeLock){lock.release();return;}
    wakeLock=lock;
    lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});
  }catch(e){}
}
function letSleep(){wakeLock?.release();wakeLock=null;}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!timerInterval)return;
  tick();
  if(restOpen())keepAwake();
});
