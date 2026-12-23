// ── MENSURATIONS ET PHOTOS ──
// li_meas : [{date:'AAAA-MM-JJ', k:zone, v:cm}], une valeur par zone et par jour, reprise par l'export et l'import.
// Les photos sont trop lourdes pour localStorage : elles vont dans leur propre base (IndexedDB), pour ne jamais
// prendre la place de l'historique. Elles s'exportent dans un fichier à part.
const KEY_MEAS='li_meas',MEAS_MIN=10,MEAS_MAX=250;
const MEAS_ZONES=[['shoulders','Épaules'],['chest','Poitrine'],['arm','Bras'],['waist','Taille'],['hips','Hanches'],['thigh','Cuisse'],['calf','Mollet'],['neck','Cou']];
const POSES=[['front','Face'],['side','Profil'],['back','Dos']];

function getMeas(){return JSON.parse(localStorage.getItem(KEY_MEAS)||'[]');}
function isoDay(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function validDay(v){return typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v));}
function validMeas(m){return !!m&&validDay(m.date)&&MEAS_ZONES.some(z=>z[0]===m.k)&&typeof m.v==='number'&&m.v>=MEAS_MIN&&m.v<=MEAS_MAX;}
function signed(v,unit){const n=+v.toFixed(1);return n?`${n>0?'+':'−'}${fmt(Math.abs(n))} ${unit}`:`stable`;}

let measZone=null;
function measHtml(){
  const all=getMeas(),used=MEAS_ZONES.filter(([k])=>all.some(m=>m.k===k));
  const add=`<button class="btn ${used.length?'btn-soft':'btn-main'}" onclick="openMeas()">${icon('plus')}${used.length?'Nouvelles mesures':'Prendre mes mesures'}</button>`;
  if(!used.length)return `<h2>Mensurations</h2><div class="panel"><div class="empty">Bras, taille, cuisses : ce que la balance ne montre pas</div>${add}</div>`;
  if(!used.some(z=>z[0]===measZone))measZone=used[0][0];
  const of=k=>all.filter(m=>m.k===k),name=used.find(z=>z[0]===measZone)[1];
  return `<h2>Mensurations</h2><div class="panel">
    <div class="lbl meas-name">${name}</div>
    ${bwGraph(of(measZone).map(m=>({date:m.date,w:m.v})),'cm','mesure')}
    <div class="meas-grid">${used.map(([k,l])=>{
      const v=of(k),last=v[v.length-1].v;
      return `<button class="meas${k===measZone?' sel':''}" aria-pressed="${k===measZone}" onclick="pickMeas('${k}')"><span>${l}</span><b>${fmt(last)}<small> cm</small></b><span>${v.length>1?signed(last-v[0].v,'cm'):'première mesure'}</span></button>`;
    }).join('')}</div>
    ${add}
  </div>${all.length?'<div class="hint">L\'écart est calculé depuis ta première mesure. Mesure toujours le même côté, au même moment de la journée.</div>':''}`;
}
function renderMeas(){const el=document.getElementById('measSec');if(el)el.innerHTML=measHtml();}
function pickMeas(k){measZone=k;renderMeas();}

function openMeas(){
  const today=isoDay();
  document.getElementById('measBody').innerHTML=`<label class="lbl" for="measDate">Jour</label>
    <input class="field" id="measDate" type="date" max="${today}" value="${today}" onchange="fillMeas()">
    <div class="meas-form">${MEAS_ZONES.map(([k,l])=>`<label class="lbl">${l} (cm)<input class="field" type="number" inputmode="decimal" step="0.1" data-zone="${k}" oninput="this.dataset.typed=1"></label>`).join('')}</div>`;
  fillMeas();
  document.getElementById('measModal').classList.add('open');
}
// Un jour déjà rempli se corrige : ses valeurs reviennent dans les cases, sans écraser ce qui vient d'être tapé
function fillMeas(){
  const all=getMeas(),day=document.getElementById('measDate').value;
  document.querySelectorAll('#measBody [data-zone]').forEach(el=>{
    const mine=all.filter(m=>m.k===el.dataset.zone);
    if(!el.dataset.typed)el.value=mine.find(m=>m.date===day)?.v??'';
    el.placeholder=mine.length?fmt(mine[mine.length-1].v):'—';
  });
}
function saveMeas(){
  const day=document.getElementById('measDate').value,inputs=[...document.querySelectorAll('#measBody [data-zone]')];
  if(!validDay(day)||day>isoDay()){showToast('Choisis un jour valide','alert');return;}
  const list=inputs.filter(el=>el.value||el.validity.badInput).map(el=>({date:day,k:el.dataset.zone,v:parseFloat(el.value)}));
  const wrong=list.find(m=>!validMeas(m));
  if(wrong){showToast(`${MEAS_ZONES.find(z=>z[0]===wrong.k)[1]} : mesure invalide`,'alert');return;}
  const all=getMeas(),others=all.filter(m=>m.date!==day);
  if(!list.length&&others.length===all.length){showToast('Entre au moins une mesure','alert');return;}
  try{localStorage.setItem(KEY_MEAS,JSON.stringify([...others,...list].sort((a,b)=>a.date.localeCompare(b.date))));}
  catch(e){showToast('Stockage plein, mesures non enregistrées','alert');return;}
  closeModal('measModal');
  renderMeas();renderPhotos();
  showToast(list.length?'Mesures enregistrées':'Mesures du jour effacées');
}

// ── STOCKAGE DES PHOTOS ──
// meta : {id, date, pose, thumb} pour la liste. full : l'image en grand, lue seulement quand on la regarde.
const PHOTO_SIDE=1600,THUMB_SIDE=400;
let photoDB=null,photoList=[],photoFail=false;
function openPhotoDB(){
  return photoDB??=new Promise((ok,no)=>{
    const req=indexedDB.open('lockin-photos',1);
    req.onupgradeneeded=()=>{req.result.createObjectStore('meta',{keyPath:'id'});req.result.createObjectStore('full',{keyPath:'id'});};
    req.onsuccess=()=>{req.result.onclose=()=>{photoDB=null;};ok(req.result);};
    req.onerror=()=>no(req.error);
  }).catch(e=>{photoDB=null;throw e;});
}
// iOS peut couper la base quand l'appli passe en arrière-plan : on la rouvre et on réessaie une fois
async function photoTx(mode,fn){
  for(let retry=true;;retry=false){
    const db=await openPhotoDB();
    try{
      return await new Promise((ok,no)=>{
        const t=db.transaction(['meta','full'],mode),req=fn(t.objectStore('meta'),t.objectStore('full'));
        t.oncomplete=()=>ok(req?.result);
        t.onabort=()=>no(t.error||new Error('Transaction annulée'));
      });
    }catch(e){
      if(!retry||e?.name==='QuotaExceededError')throw e;
      db.close();photoDB=null;
    }
  }
}
function toUrl(buf){return URL.createObjectURL(new Blob([buf],{type:'image/jpeg'}));}
async function loadPhotos(){
  try{
    const list=await photoTx('readonly',meta=>meta.getAll());
    photoList.forEach(p=>URL.revokeObjectURL(p.url));
    photoList=list.map(({thumb,...p})=>({...p,url:toUrl(thumb)})).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
    photoFail=false;
  }catch(e){photoFail=true;console.warn('Photos indisponibles',e);}
  photoFile=null;
  renderPhotos();
}
function photoError(e){showToast(e?.name==='QuotaExceededError'?'Plus assez de place sur le téléphone':'La photo n\'a pas pu être enregistrée','alert');}

// Réduit l'image et la réécrit en JPEG, ce qui enlève aussi la position GPS que l'iPhone met dans ses photos
async function shrink(blob,sides){
  const url=URL.createObjectURL(blob),img=new Image();
  try{
    img.src=url;await img.decode();
    const out=[];
    for(const side of sides){
      const k=Math.min(1,side/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const small=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.85));
      c.width=c.height=0;
      if(!small)throw new Error('Image illisible');
      out.push(await small.arrayBuffer());
    }
    return out;
  }finally{URL.revokeObjectURL(url);}
}

// ── PHOTOS ──
// Floutées tant qu'on ne les demande pas : la page Stats s'ouvre aussi devant du monde
let photoShown=false,photoPose='front',photoPair={},fullUrls=new Map();
function hidePhotos(){photoShown=false;document.getElementById('photoSec')?.classList.add('veiled');}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hidePhotos();});
function showPhotos(){photoShown=true;renderPhotos();document.getElementById('cmp')?.classList.add('sweep');}
function photoDay(d){return curveDate(Date.parse(d+'T12:00'));}
// La valeur la plus proche de la photo, à dix jours près
function nearest(list,day){
  const gap=x=>Math.abs(Date.parse(x.date)-Date.parse(day)),best=list.reduce((a,b)=>!a||gap(b)<gap(a)?b:a,null);
  return best&&gap(best)<=10*DAY?best:null;
}
function pairText(a,b){
  const days=Math.round((Date.parse(b.date)-Date.parse(a.date))/DAY),out=[];
  if(days)out.push(days<60?plural(days,'jour'):`${Math.round(days/30.44)} mois`);
  [[getBW().map(p=>({date:p.date,v:p.w})),'kg',''],[getMeas().filter(m=>m.k==='waist'),'cm',' de taille']].forEach(([list,unit,of])=>{
    const x=nearest(list,a.date),y=nearest(list,b.date);
    if(x&&y&&x!==y&&(y.v-x.v).toFixed(1)*1)out.push(signed(y.v-x.v,unit)+of);
  });
  return out.join(' · ');
}
function photosHtml(){
  const add=`<button class="btn ${photoList.length?'btn-soft':'btn-main'}" onclick="document.getElementById('photoFile').click()">${icon('plus')}Ajouter une photo</button>`;
  const where=INSTALLED?'dans cette appli':'dans ce navigateur';
  if(photoFail)return '<h2>Photos</h2><div class="panel empty">Les photos ne sont pas disponibles ici. En navigation privée, le téléphone ne les garde pas.</div>';
  if(!photoList.length)return `<h2>Photos</h2><div class="panel"><div class="empty">Prends-en une aujourd'hui, ton avant/après se fera tout seul</div>${add}</div><div class="hint">Tes photos restent ${where}, elles ne sont jamais envoyées en ligne.</div>`;
  const poses=POSES.filter(([k])=>photoList.some(p=>p.pose===k));
  if(!poses.some(p=>p[0]===photoPose))photoPose=poses[0][0];
  const list=photoList.filter(p=>p.pose===photoPose),n=list.length;
  let a=list.findIndex(p=>p.id===photoPair.a),b=list.findIndex(p=>p.id===photoPair.b);
  if(b<1)b=n-1;
  if(a<0||a>=b)a=0;
  const before=list[a],after=list[b];
  const img=(p,cls,alt)=>`<img class="${cls}" src="${fullUrls.get(p.id)||p.url}" data-full="${p.id}" alt="${alt} du ${photoDay(p.date)}" draggable="false">`;
  const pick=(side,l,from,to,sel)=>`<div><label class="lbl" for="pick-${side}">${l}</label><div class="select"><select class="field" id="pick-${side}" onchange="pickPhoto('${side}',this.value)">${list.slice(from,to).map(p=>`<option value="${p.id}"${p===sel?' selected':''}>${photoDay(p.date)}</option>`).join('')}</select>${icon('chev')}</div></div>`;
  const text=n>1?pairText(before,after):'';
  return `<h2>Photos</h2><div class="panel">
    ${poses.length>1?`<div class="presets pose-tabs" style="--count:${poses.length}">${choice(poses,photoPose,'pickPose')}</div>`:''}
    <div class="cmp-box">
      ${n>1?`<div class="cmp" id="cmp" role="slider" tabindex="0" aria-label="Glisser entre avant et après" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
        ${img(after,'','Après, photo')}${img(before,'cmp-a','Avant, photo')}
        <i class="cmp-line"></i><span class="cmp-tag">Avant</span><span class="cmp-tag r">Après</span></div>`
      :`<div class="cmp one">${img(before,'','Photo')}</div>`}
      <button class="veil" onclick="showPhotos()">${icon('eye')}Afficher mes photos</button>
    </div>
    ${n>1?`${text?`<div class="cmp-text">${text}</div>`:''}<div class="two cmp-picks">${pick('a','Avant',0,b,before)}${pick('b','Après',a+1,n,after)}</div>`
      :`<div class="empty">Encore une photo de ${POSES.find(p=>p[0]===photoPose)[1].toLowerCase()} et ton avant/après s'affiche ici</div>`}
    <div class="strip">${list.toReversed().map(p=>`<button onclick="editPhoto('${p.id}')"><img src="${p.url}" alt="" loading="lazy"><span>${photoDay(p.date)}</span></button>`).join('')}</div>
    ${add}
  </div><div class="hint">Tes photos restent ${where}, elles ne sont jamais envoyées en ligne. Pour ne pas les perdre, exporte-les dans Réglages. Même endroit, même lumière, même distance : l'avant/après sera plus parlant.</div>`;
}
function renderPhotos(){
  const el=document.getElementById('photoSec');
  if(!el)return;
  el.classList.toggle('veiled',!photoShown);
  el.innerHTML=photosHtml();
  if(photoShown)sharpen(el);
}
// Remplace les miniatures par les images en grand, et libère celles qui ne sont plus à l'écran
async function sharpen(el){
  const imgs=[...el.querySelectorAll('[data-full]')],ids=imgs.map(i=>i.dataset.full);
  fullUrls.forEach((url,id)=>{if(!ids.includes(id)){URL.revokeObjectURL(url);fullUrls.delete(id);}});
  for(const img of imgs){
    const id=img.dataset.full;
    if(fullUrls.has(id))continue;
    try{
      const row=await photoTx('readonly',(_,full)=>full.get(id));
      if(!row||!img.isConnected||fullUrls.has(id))continue;
      const url=toUrl(row.data);
      fullUrls.set(id,url);img.src=url;
    }catch(e){console.warn('Photo illisible',e);}
  }
}
function pickPose(k){photoPose=k;renderPhotos();}
function pickPhoto(side,id){
  // L'autre côté est gardé, même s'il était choisi d'office
  photoPair={a:document.getElementById('pick-a').value,b:document.getElementById('pick-b').value,[side]:id};
  renderPhotos();
}

// Glisser d'un côté à l'autre
function moveCmp(el,x){
  x=Math.max(0,Math.min(100,x));
  el.classList.remove('sweep');
  el.style.setProperty('--x',x+'%');el.setAttribute('aria-valuenow',Math.round(x));
}
let cmpDrag=null;
function dragCmp(e){const r=cmpDrag.getBoundingClientRect();moveCmp(cmpDrag,(e.clientX-r.left)/r.width*100);}
document.addEventListener('pointerdown',e=>{cmpDrag=e.target.closest?.('#cmp');if(cmpDrag)dragCmp(e);});
document.addEventListener('pointermove',e=>{if(cmpDrag)dragCmp(e);});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{cmpDrag=null;}));
document.addEventListener('keydown',e=>{
  const dir={ArrowLeft:-5,ArrowRight:5}[e.key];
  if(dir&&e.target.id==='cmp'){e.preventDefault();moveCmp(e.target,+e.target.getAttribute('aria-valuenow')+dir);}
});

// ── AJOUTER, MODIFIER, SUPPRIMER ──
let photoEdit=null;
async function readPhoto(input){
  const file=input.files[0];
  input.value='';
  if(!file)return;
  let data,thumb;
  try{[data,thumb]=await shrink(file,[PHOTO_SIDE,THUMB_SIDE]);}
  catch(e){showToast('Cette image est illisible','alert');return;}
  openPhoto({id:freshId('ph'),date:isoDay(),pose:photoPose,data,thumb,isNew:true});
}
async function editPhoto(id){
  if(!photoShown){showPhotos();return;}
  try{
    const[meta,full]=await Promise.all([photoTx('readonly',m=>m.get(id)),photoTx('readonly',(_,f)=>f.get(id))]);
    openPhoto({...meta,data:full.data});
  }catch(e){showToast('Cette photo est illisible','alert');}
}
function openPhoto(p){
  if(photoEdit)URL.revokeObjectURL(photoEdit.view);
  photoEdit={...p,view:toUrl(p.data),busy:false};
  document.getElementById('photoTitle').textContent=p.isNew?'Nouvelle photo':'Ta photo';
  document.getElementById('photoBody').innerHTML=`<img class="photo-big" src="${photoEdit.view}" alt="">
    <div class="presets pose-tabs" style="--count:3">${choice(POSES,p.pose,'setPose')}</div>
    <label class="lbl" for="photoDate">Prise le</label>
    <input class="field" id="photoDate" type="date" max="${isoDay()}" value="${p.date}">`;
  document.getElementById('photoActions').innerHTML=`<button class="btn btn-main" onclick="savePhoto()">Enregistrer</button>
    ${p.isNew?'':'<button class="btn btn-danger" onclick="removePhoto(this)">Supprimer la photo</button>'}
    <button class="btn btn-soft" onclick="closeModal('photoModal')">Annuler</button>`;
  document.getElementById('photoModal').classList.add('open');
}
function setPose(k,btn){photoEdit.pose=k;pickOne(btn);}
async function savePhoto(){
  const{id,pose,data,thumb,busy,isNew}=photoEdit,date=document.getElementById('photoDate').value;
  if(busy)return;
  if(!validDay(date)||date>isoDay()){showToast('Choisis un jour valide','alert');return;}
  photoEdit.busy=true;
  try{await photoTx('readwrite',(meta,full)=>{meta.put({id,date,pose,thumb});if(isNew)full.put({id,data});});}
  catch(e){photoEdit.busy=false;photoError(e);return;}
  // Demande au téléphone de ne pas effacer les données de l'appli quand il manque de place
  navigator.storage?.persist?.().catch(()=>{});
  closeModal('photoModal');
  photoPose=pose;photoShown=true;
  if(isNew)photoPair={};
  await loadPhotos();
  showToast('Photo enregistrée');
}
async function removePhoto(btn){
  if(!btn.dataset.sure){btn.dataset.sure=1;btn.textContent='Toucher encore pour supprimer';return;}
  const{id}=photoEdit;
  try{await photoTx('readwrite',(meta,full)=>{meta.delete(id);full.delete(id);});}
  catch(e){showToast('La photo n\'a pas pu être supprimée','alert');return;}
  closeModal('photoModal');
  await loadPhotos();
  showToast('Photo supprimée','trash');
}

// ── EXPORT, IMPORT, REMISE À ZÉRO ──
let photoFile=null,photoBusy=false;
function toBase64(buf){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>no(r.error);r.readAsDataURL(new Blob([buf]));});}
async function buildPhotoFile(){
  const parts=['{"app":"LockIn","kind":"photos","version":1,"photos":['];
  for(const[i,{id,date,pose}]of photoList.entries()){
    const row=await photoTx('readonly',(_,full)=>full.get(id));
    // Un Blob par photo : le téléphone n'a pas à tenir tout le fichier en texte
    parts.push(new Blob([(i?',':'')+JSON.stringify({id,date,pose,img:await toBase64(row.data)})]));
  }
  return new File([...parts,']}'],`lockin-photos-${isoDay()}.json`,{type:'application/json'});
}
async function exportPhotos(){
  if(photoBusy)return;
  photoBusy=true;
  try{
    if(!photoFile){showToast('Préparation de tes photos…','clock');photoFile=await buildPhotoFile();}
    // Si la préparation a été longue, iOS refuse d'ouvrir le partage sans un nouvel appui
    await shareFile(photoFile,'Photos exportées',()=>showToast('C\'est prêt, touche encore Exporter mes photos'));
  }catch(e){showToast('Export des photos impossible','alert');console.warn(e);}
  finally{photoBusy=false;}
}
// Rend la liste des photos d'un fichier de photos, ou null si c'est un autre fichier
function parsePhotoFile(text){
  const b=JSON.parse(text);
  if(b?.app!=='LockIn'||b.kind!=='photos')return null;
  if(b.version!==1||!Array.isArray(b.photos)||!b.photos.every(p=>p&&typeof p.id==='string'&&/^[\w-]+$/.test(p.id)&&validDay(p.date)&&POSES.some(x=>x[0]===p.pose)&&typeof p.img==='string'))throw new Error('invalid photos');
  return b.photos;
}
// Ajoute les photos qui manquent, sans toucher à celles qui sont déjà là
async function importPhotos(photos){
  const known=new Set((await photoTx('readonly',meta=>meta.getAllKeys())));
  const missing=photos.filter(p=>!known.has(p.id));
  let done=0,bad=0,stop=null;
  if(missing.length)showToast(`Import de ${plural(missing.length,'photo')}…`,'clock');
  for(const{id,date,pose,img}of missing){
    let data,thumb;
    try{
      data=Uint8Array.from(atob(img),c=>c.charCodeAt(0)).buffer;
      [thumb]=await shrink(new Blob([data],{type:'image/jpeg'}),[THUMB_SIDE]);
    }catch(e){bad++;continue;}
    try{await photoTx('readwrite',(meta,full)=>{meta.put({id,date,pose,thumb});full.put({id,data});});done++;}
    catch(e){stop=e;break;}
  }
  await loadPhotos();
  if(document.body.dataset.page==='settings')renderSettings();
  if(stop)showToast(`${done} sur ${missing.length} importées, plus assez de place`,'alert');
  else if(bad)showToast(`${plural(done,'photo')} importée${done>1?'s':''}, ${bad} illisible${bad>1?'s':''}`,'alert');
  else showToast(missing.length?`${plural(done,'photo')} importée${done>1?'s':''}`:'Tes photos étaient déjà là');
}
function resetBody(){
  localStorage.removeItem(KEY_MEAS);
  photoTx('readwrite',(meta,full)=>{meta.clear();full.clear();}).then(()=>{
    fullUrls.forEach(url=>URL.revokeObjectURL(url));fullUrls.clear();
    return loadPhotos();
  }).then(()=>{if(document.body.dataset.page==='settings')renderSettings();})
    .catch(()=>{if(photoList.length)showToast('Tes photos n\'ont pas pu être effacées','alert');});
}
