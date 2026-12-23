// ── SAUVEGARDE EN LIGNE ──
// Facultative : sans compte, rien ne part du téléphone. Firebase, en appels directs (pas de bibliothèque à charger).
// Ces deux valeurs identifient le projet, ce ne sont pas des secrets : les accès sont protégés par firestore.rules.
// Tant qu'elles sont vides, la sauvegarde en ligne n'apparaît nulle part.
const CLOUD={key:'',project:''};

// Chaque compte a un document, backups/{uid}, qui contient la même chose que l'export, compressée.
// Le téléphone et le document sont réunis morceau par morceau (une séance faite, un objectif, un réglage...) :
// - séances faites et pesées : on ajoute ce qui manque, on n'enlève jamais rien ;
// - le reste : la modification la plus récente gagne, morceau par morceau. mt garde l'heure de chacune.
// li_cloud : {uid, email, rt, sig, mt, ver, at}. rt = jeton de connexion, sig = empreinte des morceaux au dernier
// passage (pour voir ce qui a changé), ver = version du document en ligne. Jamais dans l'export.
const KEY_CLOUD='li_cloud',CLOUD_SKIP=[KEY_CLOUD,'li_draft','li_rest','li_pick','li_welcome'];
const CLOUD_TICK=5000,CLOUD_RETRY=60000;
// Listes découpées par élément. keep = on n'enlève jamais un élément. Tout autre champ de l'export est
// gardé en ligne tel quel : pour le synchroniser, l'ajouter ici ou dans VALUES, et dans storeData().
const LISTS={
  hist:{p:'h',id:e=>e.exId+'|'+e.date,keep:true},
  bw:{p:'b',id:e=>e.date+'|'+e.w,keep:true},
  goals:{p:'g',id:e=>e.id},
  meas:{p:'m',id:e=>e.date+'|'+e.k}
};
const VALUES=['prog','timer','deload'];

let cloud=null,idToken=null,cloudState='',cloudRun=null,cloudSeen='',cloudNext=0,cloudWaits=false,cloudNoted='';
try{cloud=JSON.parse(localStorage.getItem(KEY_CLOUD));}catch(e){}

function cloudReady(){return !!CLOUD.key&&typeof CompressionStream==='function';}
function cloudOn(){return cloudReady()&&!!cloud?.rt;}
function saveCloud(){try{localStorage.setItem(KEY_CLOUD,JSON.stringify(cloud));}catch(e){console.warn('État de la sauvegarde en ligne non gardé',e);}}

// ── DÉCOUPAGE ET FUSION ──
function canon(v){
  if(Array.isArray(v))return '['+v.map(canon).join()+']';
  if(v&&typeof v==='object')return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join()+'}';
  return JSON.stringify(v)??'null';
}
function digest(v){
  let a=0xdeadbeef,b=0x41c6ce57;
  for(const ch of canon(v)){const c=ch.codePointAt(0);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
  a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);
  b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);
  return (b>>>0).toString(36)+(a>>>0).toString(36);
}
function toUnits(d){
  const u=new Map();
  Object.keys(d).forEach(f=>{
    if(d[f]===undefined)return;
    if(LISTS[f])d[f].forEach(e=>u.set(LISTS[f].p+':'+LISTS[f].id(e),e));
    else if(f==='sessions'||f==='prefs')Object.keys(d[f]).forEach(k=>u.set((f==='prefs'?'p:':'s:')+k,d[f][k]));
    else u.set((VALUES.includes(f)?'v:':'x:')+f,d[f]);
  });
  return u;
}
function fromUnits(u){
  const d={sessions:{},prefs:{},hist:[],bw:[],goals:[]};
  u.forEach((v,key)=>{
    const p=key[0],k=key.slice(2),list=Object.keys(LISTS).find(f=>LISTS[f].p===p);
    if(list)(d[list]??=[]).push(v);
    else if(p==='s')d.sessions[k]=v;
    else if(p==='p')d.prefs[k]=v;
    else d[k]=v;
  });
  Object.keys(LISTS).forEach(f=>d[f]?.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)));
  return d;
}
function kept(key){return key[0]==='h'||key[0]==='b';}
function sameUnits(a,b){return a.size===b.size&&[...a].every(([k,v])=>b.has(k)&&(kept(k)||canon(v)===canon(b.get(k))));}

// Note l'heure de ce qui a changé sur ce téléphone depuis le dernier passage
function stampChanges(d){
  const u=toUnits(d),old=cloud.sig,mt=cloud.mt,now=Date.now(),bump=k=>{mt[k]=Math.max(now,(mt[k]||0)+1);};
  cloud.sig={};
  u.forEach((v,k)=>{
    if(kept(k))return;
    cloud.sig[k]=digest(v);
    if(old&&old[k]!==cloud.sig[k])bump(k);
  });
  // Un objectif, une séance du programme ou une mesure qui a disparu a été supprimé. mt sans valeur = supprimé.
  if(old)Object.keys(old).forEach(k=>{
    if(!u.has(k)&&(k[0]==='g'||k[0]==='s'||k[0]==='m'&&d.meas))bump(k);
  });
  return u;
}
function mergeUnits(mine,mineAt,theirs,theirsAt){
  const u=new Map(),mt={...theirsAt};
  new Set([...theirs.keys(),...mine.keys(),...Object.keys(mineAt)]).forEach(k=>{
    if(kept(k)){u.set(k,mine.has(k)?mine.get(k):theirs.get(k));return;}
    const known=theirs.has(k)||k in theirsAt,a=mineAt[k]||0,b=theirsAt[k]||0;
    const useMine=(mine.has(k)||k in mineAt)&&(!known||a>b),from=useMine?mine:theirs;
    if(from.has(k))u.set(k,from.get(k));
    if(a||b)mt[k]=Math.max(a,b);
  });
  // Une séance supprimée d'un côté mais encore utilisée de l'autre est gardée
  const p=u.get('v:prog'),used=new Set([...(p?.cycle||[]),...(p?.custom||[])]);
  u.forEach((v,k)=>{if(k[0]==='h')used.add(v.sessionKey);});
  used.forEach(s=>{
    const k='s:'+s,v=mine.get(k)||theirs.get(k);
    if(s&&!u.has(k)&&v){u.set(k,v);mt[k]=Math.max(Date.now(),(mt[k]||0)+1);}
  });
  return{u,mt};
}

// ── ÉCHANGES AVEC FIREBASE ──
class CloudError extends Error{constructor(code){super(code);this.code=code;}}
async function cloudFetch(url,opt={}){
  let res;
  try{res=await fetch(url,{...opt,cache:'no-store',signal:AbortSignal.timeout(20000)});}
  catch(e){throw new CloudError('NETWORK');}
  const body=await res.json().catch(()=>null);
  if(res.ok)return body;
  if(res.status>=500)throw new CloudError('NETWORK');
  // identitytoolkit met le code dans message (« WEAK_PASSWORD : détail »), firestore dans status
  throw new CloudError(/firestore/.test(url)?body?.error?.status||String(res.status):String(body?.error?.message||res.status).split(' ')[0]);
}
function post(body){return{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};}
function authCall(what,body){return cloudFetch(`https://identitytoolkit.googleapis.com/v1/accounts:${what}?key=${CLOUD.key}`,post(body));}
function keepToken(token,seconds){idToken={v:token,end:Date.now()+(seconds-120)*1000};}
async function getToken(fresh=false){
  if(!fresh&&idToken?.end>Date.now())return idToken.v;
  const me=cloud;
  const r=await cloudFetch(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.key}`,{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:me.rt})});
  if(cloud!==me)throw new CloudError('STOPPED');
  me.rt=r.refresh_token;saveCloud();
  keepToken(r.id_token,+r.expires_in);
  return r.id_token;
}
function docsPath(){return `projects/${CLOUD.project}/databases/(default)/documents`;}
function docCall(path,token,opt={}){return cloudFetch(`https://firestore.googleapis.com/v1/${docsPath()}${path}`,{...opt,headers:{...opt.headers,Authorization:`Bearer ${token}`}});}
async function through(stream,bytes){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());}
async function pack(text){
  const bytes=await through(new CompressionStream('gzip'),text);
  let s='';
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
}
async function unpack(b64){return new TextDecoder().decode(await through(new DecompressionStream('gzip'),Uint8Array.from(atob(b64),c=>c.charCodeAt(0))));}

async function readRemote(me){
  let doc;
  try{doc=await docCall('/backups/'+me.uid,await getToken());}
  catch(e){
    if(e.code!=='NOT_FOUND')throw e;
    // Le document a disparu : si le compte a été supprimé ailleurs, le jeton est refusé et on ne recrée rien
    if(me.ver)await getToken(true);
    return null;
  }
  // Illisible, ou écrit par une version plus récente de l'appli : on s'arrête sans y toucher
  try{
    const text=await unpack(doc.fields.gz.bytesValue),mt=JSON.parse(text).mt;
    return{u:toUnits(parseBackup(text)),mt:mt&&typeof mt==='object'?mt:{},ver:doc.updateTime};
  }catch(e){throw new CloudError('UNREADABLE');}
}
async function writeRemote(me,u,mt,ver){
  const gz=await pack(JSON.stringify({app:'LockIn',version:BACKUP_VERSION,data:fromUnits(u),mt}));
  // N'écrit que si personne n'a écrit depuis notre lecture
  const r=await docCall(':commit',await getToken(),post({writes:[{
    update:{name:`${docsPath()}/backups/${me.uid}`,fields:{gz:{bytesValue:gz}}},
    currentDocument:ver?{updateTime:ver}:{exists:false}
  }]}));
  return r.writeResults[0].updateTime;
}

// ── SYNCHRO ──
function localRaw(){return Object.keys(localStorage).filter(k=>k.startsWith('li_')&&!CLOUD_SKIP.includes(k)).sort().map(k=>k+localStorage.getItem(k)).join('\n');}
// On ne change pas l'écran sous les doigts : les nouveautés d'un autre appareil attendent le prochain passage
function cloudBusy(){
  return !!freshDraft()||editMode||!!SU||!!document.querySelector('.modal-overlay.open,.party.open')||!!document.activeElement?.matches('input,textarea');
}
function cloudSync(force=false){
  if(!cloudOn())return Promise.resolve(false);
  if(cloudRun)return force?cloudRun.then(()=>cloudSync(true)):cloudRun;
  cloudRun=syncNow(force).finally(()=>{cloudRun=null;paintCloud();});
  paintCloud();
  return cloudRun;
}
async function syncNow(force){
  const me=cloud;
  noteChanges();
  try{
    for(let i=0;i<5;i++)if(await syncOnce(me,force)){
      cloudState='';cloudNext=0;
      me.at=Date.now();saveCloud();
      return true;
    }
    throw new CloudError('NETWORK');
  }catch(e){
    if(cloud!==me||e.code==='STOPPED')return false;
    if(!(e instanceof CloudError))console.error('Sauvegarde en ligne',e);
    cloudState=e.code||'UNREADABLE';
    cloudNext=Date.now()+CLOUD_RETRY;
    if(/^(TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN|INVALID_GRANT)/.test(cloudState)){
      delete me.rt;idToken=null;cloudState='SIGNED_OUT';saveCloud();
      showToast('Sauvegarde en ligne : reconnecte-toi','alert');
    }
    return false;
  }
}
// true = le téléphone et le document disent la même chose. false = quelqu'un a écrit entre-temps, à refaire.
async function syncOnce(me,force){
  const remote=await readRemote(me);
  if(cloud!==me)throw new CloudError('STOPPED');
  // D'ici à l'enregistrement sur le téléphone, rien n'attend : aucune saisie ne peut se glisser au milieu
  const seen=localRaw(),d=clone(buildBackup().data),first=!me.sig;
  me.mt??={};
  const mine=stampChanges(d);
  if(first&&remote)joinExercises(remote);
  const{u,mt}=mergeUnits(mine,me.mt,remote?.u||new Map(),remote?.mt||{});
  let next;
  try{next=parseBackup(JSON.stringify({app:'LockIn',version:BACKUP_VERSION,data:fromUnits(u)}));}
  catch(e){throw new CloudError('UNREADABLE');}
  next.prefs=cleanPrefs(next.prefs);
  // Ce que cette version de l'appli sait garder
  const mineToBe=Object.fromEntries(Object.keys(d).map(k=>[k,next[k]]));
  cloudSeen=seen;cloudWaits=false;
  if(sameUnits(toUnits(mineToBe),mine))me.mt=mt;
  else if(force||!cloudBusy()){
    if(!storeData(mineToBe))throw new CloudError('FULL');
    me.sig=null;me.mt=mt;stampChanges(clone(buildBackup().data));
    cloudSeen=localRaw();
  }else cloudWaits=true;
  if(remote)me.ver=remote.ver;
  saveCloud();
  if(remote&&!remote.joined&&sameUnits(u,remote.u)&&canon(mt)===canon(remote.mt))return true;
  try{me.ver=await writeRemote(me,u,mt,remote?.ver);saveCloud();return true;}
  catch(e){
    if(['FAILED_PRECONDITION','ALREADY_EXISTS','NOT_FOUND','ABORTED'].includes(e.code))return false;
    throw e;
  }
}
// Première connexion d'un téléphone déjà utilisé : ses exercices ajoutés rejoignent ceux du compte, comme à l'import
function joinExercises(remote){
  const theirs=fromUnits(remote.u).sessions,joined=mergeSessions(theirs);
  Object.keys(theirs).forEach(k=>{
    if(joined[k].exercises.length===theirs[k].exercises.length)return;
    remote.u.set('s:'+k,joined[k]);remote.mt['s:'+k]=Math.max(Date.now(),(remote.mt['s:'+k]||0)+1);
    remote.joined=true;
  });
}

// L'heure d'un changement est notée tout de suite, même sans réseau ou déconnecté. Notée seulement à la synchro,
// une vieille modification faite hors ligne passerait pour la plus récente.
function noteChanges(){
  const raw=localRaw();
  if(!cloud?.sig||raw===cloudNoted)return;
  stampChanges(clone(buildBackup().data));
  cloudNoted=raw;saveCloud();
}
function cloudTick(){
  noteChanges();
  if(document.hidden||!cloudOn()||cloudRun||!navigator.onLine||Date.now()<cloudNext)return;
  if(cloudState||localRaw()!==cloudSeen||cloudWaits&&!cloudBusy())cloudSync();
}
function cloudStart(){
  if(!cloudReady())return;
  cloudSync();
  setInterval(cloudTick,CLOUD_TICK);
  addEventListener('online',()=>cloudSync());
  document.addEventListener('visibilitychange',()=>{noteChanges();if(!document.hidden||localRaw()!==cloudSeen)cloudSync();});
}

// ── COMPTE ──
const CLOUD_ERRORS={
  EMAIL_EXISTS:'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  INVALID_LOGIN_CREDENTIALS:'E-mail ou mot de passe incorrect',INVALID_PASSWORD:'E-mail ou mot de passe incorrect',EMAIL_NOT_FOUND:'E-mail ou mot de passe incorrect',
  INVALID_EMAIL:'Cet e-mail n\'est pas valide',WEAK_PASSWORD:'Mot de passe trop court : 6 caractères minimum',
  PASSWORD_DOES_NOT_MEET_REQUIREMENTS:'Mot de passe trop simple',USER_DISABLED:'Ce compte est désactivé',
  TOO_MANY_ATTEMPTS_TRY_LATER:'Trop d\'essais. Réessaie dans quelques minutes.',NETWORK:'Pas de connexion. Réessaie avec du réseau.'
};
function cloudErrorText(e){if(!CLOUD_ERRORS[e.code])console.error('Sauvegarde en ligne',e);return CLOUD_ERRORS[e.code]||'Ça n\'a pas marché. Réessaie plus tard.';}

// L'heure des changements est gardée après une déconnexion, pour que ce qui a été fait entre-temps soit reconnu
async function linkCloud(r){
  cloud={...(cloud?.uid===r.localId?cloud:{}),uid:r.localId,email:r.email,rt:r.refreshToken};
  keepToken(r.idToken,+r.expiresIn);
  saveCloud();
  return cloudSync(true);
}
function unlinkCloud(){
  if(!cloud)return;
  cloud={...cloud};delete cloud.rt;
  idToken=null;cloudState='';saveCloud();
}
// Réinitialisation : ce téléphone oublie le compte, sinon l'effacement partirait aussi en ligne
function forgetCloud(){cloud=null;idToken=null;cloudState='';cloudSeen='';localStorage.removeItem(KEY_CLOUD);}

function cloudAgo(t){
  const m=Math.floor((Date.now()-t)/60000);
  return m<1?'à l\'instant':m<60?`il y a ${m} min`:m<1440?`il y a ${Math.floor(m/60)} h`:`il y a ${plural(Math.floor(m/1440),'jour')}`;
}
function cloudStatus(){
  if(cloudRun)return['Synchronisation en cours','busy'];
  if(cloudState==='UNREADABLE')return['En pause : mets l\'appli à jour en la fermant puis en la rouvrant','warn'];
  if(cloudState==='FULL')return['En pause : le stockage du téléphone est plein','warn'];
  if(cloudState&&cloudState!=='NETWORK')return[`En pause : le serveur a refusé (${cloudState})`,'warn'];
  if(!cloudState&&navigator.onLine&&localRaw()!==cloudSeen)return['Sauvegarde dans quelques secondes',''];
  if(cloudState||!navigator.onLine)return[`En attente de réseau${cloud.at?`, dernière sauvegarde ${cloudAgo(cloud.at)}`:''}`,''];
  return[`Sauvegardé ${cloudAgo(cloud.at)}`,''];
}
function cloudHtml(){return cloudReady()?`<section class="sec" id="cloudSec">${cloudInner()}</section>`:'';}
function cloudInner(){
  if(!cloudOn())return `<h2>Sauvegarde en ligne</h2><div class="panel">
      <div class="cloud-row"><div class="cloud-ic${cloudState==='SIGNED_OUT'?' warn':''}">${icon('cloud')}</div><div class="row-main">${cloudState==='SIGNED_OUT'?'Tu as été déconnecté':'Ne perds jamais tes séances'}<small>${cloudState==='SIGNED_OUT'?'Reconnecte-toi pour reprendre la sauvegarde':'Tu changes de téléphone ? Connecte-toi et tout revient.'}</small></div></div>
      <div class="stack">
        ${cloud?'':`<button class="btn btn-main" onclick="openCloud('up')">Créer mon compte</button>`}
        <button class="btn ${cloud?'btn-main':'btn-soft'}" onclick="openCloud('in')">${cloud?'Me reconnecter':'J\'ai déjà un compte'}</button>
      </div></div>
    <div class="hint">C'est facultatif. Ton historique et tes réglages sont alors copiés chez Google (Firebase). Les photos restent sur ton téléphone.</div>`;
  const[text,cls]=cloudStatus();
  return `<h2>Sauvegarde en ligne</h2><div class="panel">
      <div class="cloud-row"><div class="cloud-ic ${cls}">${icon('cloud')}</div><div class="row-main">${esc(cloud.email)}<small>${esc(text)}</small></div></div>
      <div class="stack">
        <button class="btn btn-soft" onclick="cloudNow()">Synchroniser maintenant</button>
        <button class="btn btn-soft" onclick="openCloud('manage')">Gérer mon compte</button>
      </div></div>
    <div class="hint">Tout se sauvegarde seul dès que tu as du réseau, sauf ta séance en cours et tes photos.</div>`;
}
function paintCloud(){const s=document.getElementById('cloudSec');if(s)s.innerHTML=cloudInner();}
async function cloudNow(){
  if(await cloudSync(true))showToast('Sauvegarde à jour');
  else if(cloudOn())showToast(cloudStatus()[0],'alert');
}

const CLOUD_VIEWS={
  up:['Crée ton compte','Les séances de ce téléphone y seront sauvegardées.','Créer mon compte'],
  in:['Connecte-toi','Les séances de ce téléphone et celles de ton compte sont réunies. Pour le programme et les réglages, ceux de ton compte passent devant.','Me connecter'],
  del:['Supprimer ton compte ?','Ta sauvegarde en ligne est effacée pour de bon. Les données de ce téléphone restent. Entre ton mot de passe pour confirmer.','Supprimer mon compte']
};
function openCloud(view,email=document.getElementById('cloudEmail')?.value??cloud?.email??''){
  const body=document.getElementById('cloudBody');
  if(view==='manage')body.innerHTML=`<h2 id="cloudTitle">Mon compte</h2><p>${esc(cloud.email)}</p><div class="stack">
      <button class="btn btn-soft" onclick="cloudSignOut(this)">Me déconnecter</button>
      <button class="btn btn-danger" onclick="openCloud('del')">Supprimer mon compte</button>
      <button class="btn btn-soft" onclick="closeModal('cloudModal')">Fermer</button></div>`;
  else{
    const[title,text,go]=CLOUD_VIEWS[view];
    body.innerHTML=`<h2 id="cloudTitle">${title}</h2><p style="margin-bottom:0">${text}</p>
      <form class="cloud-form" data-view="${view}" onsubmit="cloudSubmit(event)">
        <label class="lbl" for="cloudEmail">E-mail</label>
        <input class="field" id="cloudEmail" type="email" autocomplete="username" autocapitalize="off" required ${view==='del'?'readonly ':''}value="${esc(email)}">
        <label class="lbl" for="cloudPass">Mot de passe</label>
        <input class="field" id="cloudPass" type="password" autocomplete="${view==='up'?'new-password':'current-password'}" required${view==='up'?' minlength="6" placeholder="6 caractères minimum"':''}>
        <div class="cloud-err" id="cloudErr" role="alert"></div>
        <button class="btn ${view==='del'?'btn-danger':'btn-main'}" type="submit">${go}</button>
        ${view==='del'?`<button class="btn btn-soft" type="button" onclick="closeModal('cloudModal')">Annuler</button>`
          :view==='up'?`<button class="cloud-link" type="button" onclick="openCloud('in')">J'ai déjà un compte</button>`
          :`<button class="cloud-link" type="button" onclick="cloudForgot()">Mot de passe oublié</button><button class="cloud-link" type="button" onclick="openCloud('up')">Créer un compte</button>`}
      </form>`;
  }
  document.getElementById('cloudModal').classList.add('open');
}
async function cloudSubmit(ev){
  ev.preventDefault();
  const form=ev.target,view=form.dataset.view,btn=form.querySelector('[type=submit]'),err=document.getElementById('cloudErr');
  const email=document.getElementById('cloudEmail').value.trim(),password=document.getElementById('cloudPass').value;
  err.textContent='';btn.disabled=true;
  try{
    const r=await authCall(view==='up'?'signUp':'signInWithPassword',{email,password,returnSecureToken:true});
    if(view==='del'){await cloudDelete(r);closeModal('cloudModal');showToast('Compte supprimé','trash');return;}
    document.activeElement?.blur();
    const ok=await linkCloud({email,...r});
    closeModal('cloudModal');
    showToast(ok?'Sauvegarde en ligne activée':'Connecté. La sauvegarde partira dès que possible.');
  }catch(e){err.textContent=cloudErrorText(e);}
  finally{btn.disabled=false;paintCloud();}
}
async function cloudForgot(){
  const email=document.getElementById('cloudEmail'),err=document.getElementById('cloudErr');
  if(!email.value.trim()||!email.checkValidity()){err.textContent='Entre d\'abord ton e-mail';return;}
  // Même message si l'e-mail n'a pas de compte
  try{await authCall('sendOobCode',{requestType:'PASSWORD_RESET',email:email.value.trim()});}
  catch(e){if(e.code!=='EMAIL_NOT_FOUND'){err.textContent=cloudErrorText(e);return;}}
  err.textContent='';
  showToast('Si ce compte existe, un e-mail est parti. Regarde aussi les spams.');
}
async function cloudSignOut(btn){
  btn.disabled=true;
  await cloudSync(true);
  unlinkCloud();
  closeModal('cloudModal');paintCloud();showToast('Déconnecté');
}
async function cloudDelete(r){
  // Oublié d'abord : aucune synchro en cours ne doit recréer le document
  const before=cloud;
  forgetCloud();
  try{
    await cloudRun;
    await docCall('/backups/'+r.localId,r.idToken,{method:'DELETE'});
    await authCall('delete',{idToken:r.idToken});
  }catch(e){cloud=before;saveCloud();throw e;}
}
