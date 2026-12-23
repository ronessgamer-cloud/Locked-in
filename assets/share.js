// ── CARTE DE SÉANCE À PARTAGER ──
// Une image au format story (1080 × 1920), dessinée sur le téléphone à partir de l'historique.
// Rien n'est stocké ni envoyé : l'image ne sort de l'appli que par la feuille de partage ou le téléchargement.
const CARD_W=1080,CARD_H=1920,CARD_M=72;
let cardFile=null,cardUrl=null,cardJob=0;

// Tout ce qui a été enregistré ce jour-là pour cette séance, même en deux fois
function cardData(day,key){
  const mine=e=>e.date.split('T')[0]===day&&e.sessionKey===key;
  const all=sortedHist(),hist=all.filter(mine),at=new Set(hist.map(e=>Date.parse(e.date))),exos=allExercises(),rows={};
  hist.forEach(e=>{
    const row=rows[e.exId]??={name:exos.find(x=>x.id===e.exId)?.name||e.name||e.exId,w:0,r:0,gain:0};
    e.sets.forEach(s=>{
      const w=kgs(s),r=parseFloat(s.r)||0;
      if(w>row.w||(w===row.w&&r>row.r)){row.w=w;row.r=r;}
    });
  });
  getRecords(all).filter(r=>at.has(r.t)&&rows[r.exId]).forEach(r=>rows[r.exId].gain+=r.gain);
  const list=Object.values(rows),sets=hist.reduce((a,e)=>a+e.sets.length,0),kg=hist.reduce((a,e)=>a+entryKg(e),0);
  const reps=hist.reduce((a,e)=>a+e.sets.reduce((b,s)=>b+(parseFloat(s.r)||0),0),0);
  return{
    name:SESSIONS[key]?.name||'Séance',type:SESSIONS[key]?.type||'upper',date:hist[0].date,
    records:list.filter(x=>x.gain).sort((a,b)=>b.gain/b.w-a.gain/a.w),others:list.filter(x=>!x.gain),
    nums:[[list.length,list.length>1?'exercices':'exercice'],[sets,sets>1?'séries':'série'],
      // Au poids du corps, il n'y a pas de kilos à montrer
      kg?[Math.round(kg).toLocaleString('fr-FR'),'kg soulevés']:[reps,'reps']]
  };
}

async function drawCard(d){
  // « expanded » vaut 125 %, la largeur des grands titres de l'appli
  const FONT={title:'850 expanded',strong:'800 semi-expanded',bold:'700',text:'550'};
  const img=new Image();
  img.src=`assets/${d.type}.webp`;
  await Promise.all([img.decode(),...Object.values(FONT).map(f=>document.fonts.load(`${f} 40px Archivo`))]);
  const css=getComputedStyle(document.documentElement),color=n=>css.getPropertyValue('--'+n).trim();
  const BG=color('bg'),TEXT=color('text'),MID=color('mid'),INK=color('ink'),ACCENT=color('done');
  const cv=document.createElement('canvas'),c=cv.getContext('2d'),R=CARD_W-CARD_M,WIDE=R-CARD_M;
  cv.width=CARD_W;cv.height=CARD_H;
  const font=(f,size)=>c.font=`${FONT[f]} ${size}px Archivo, sans-serif`;
  const width=t=>c.measureText(t).width;
  const text=(t,x,y,fill,align='left')=>{c.fillStyle=fill;c.textAlign=align;c.fillText(t,x,y);};
  const cut=(t,max)=>{
    if(width(t)<=max)return t;
    const a=[...t];
    while(a.length&&width(a.join('').trimEnd()+'…')>max)a.pop();
    return a.join('').trimEnd()+'…';
  };
  // La plus grande taille qui tient dans la largeur
  const fit=(t,f,max,size,min)=>{
    font(f,size);
    size=Math.max(min,Math.min(size,Math.floor(size*max/width(t))));
    font(f,size);
    return size;
  };

  c.fillStyle=BG;c.fillRect(0,0,CARD_W,CARD_H);
  const ih=1180,iw=img.naturalWidth*ih/img.naturalHeight;
  c.drawImage(img,(CARD_W-iw)/2,0,iw,ih);
  const fade=c.createLinearGradient(0,0,0,ih);
  [[0,0],[.3,0],[.55,.55],[.8,.92],[1,1]].forEach(([p,a])=>fade.addColorStop(p,`rgba(11,11,13,${a})`));
  c.fillStyle=fade;c.fillRect(0,0,CARD_W,ih+1);

  // De bas en haut : signature, chiffres, exercices, record, nom de la séance
  let y=1790;
  c.save();
  c.translate(CARD_M-11,y-61);c.scale(.17,.17);
  c.strokeStyle=c.fillStyle=ACCENT;c.lineWidth=42;c.lineJoin='round';
  c.stroke(new Path2D('M182 262 160 158Q152 112 198 112H314Q360 112 352 158L330 262'));
  c.fill(new Path2D('M256 206c74 0 126 50 126 114 0 36-16 62-38 82-6 5-12 6-20 6H188c-8 0-14-1-20-6-22-20-38-46-38-82 0-64 52-114 126-114zM256 262a31 31 0 0 1 17 57l9 41a7 7 0 0 1-7 8h-38a7 7 0 0 1-7-8l9-41a31 31 0 0 1 17-57z'),'evenodd');
  c.restore();
  font('strong',40);text('LockIn',CARD_M+70,y,TEXT);
  font('text',34);text(capital(new Date(d.date).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})),R,y,MID,'right');

  y=1650;
  const cols=d.nums.map(([v,l])=>{font('strong',84);const w=width(String(v));font('text',34);return Math.max(w,width(l));});
  const gap=(WIDE-cols.reduce((a,w)=>a+w,0))/2;
  let x=CARD_M;
  d.nums.forEach(([v,l],i)=>{
    font('strong',84);text(String(v),x,y-52,TEXT);
    font('text',34);text(l,x,y,MID);
    x+=cols[i]+gap;
  });

  const [star,...more]=d.records,list=[...more,...d.others],max=star?3:6,ROW=86;
  const rows=list.length>max?list.slice(0,max-1):list,left=list.length-rows.length;
  y-=170;
  if(left){font('text',36);text(`Et ${left} autres exercices`,CARD_M,y-28,MID);y-=ROW;}
  [...rows].reverse().forEach((r,i)=>{
    if(i||left){c.fillStyle='rgba(255,255,255,.13)';c.fillRect(CARD_M,y,WIDE,2);}
    const val=r.w?`${fmt(r.w)} kg${r.r?` × ${r.r}`:''}`:r.r?plural(r.r,'rep'):'',base=y-28;
    font('strong',40);text(val,R,base,r.gain?ACCENT:TEXT,'right');
    let end=R-width(val)-32;
    if(r.gain){
      c.save();c.translate(end-14,base-34);c.scale(1.6,1.6);
      c.strokeStyle=ACCENT;c.lineWidth=2.8;c.lineCap=c.lineJoin='round';
      c.stroke(new Path2D('M12 20V5M6 11l6-6 6 6'));c.restore();
      end-=34;
    }
    font('bold',40);text(cut(r.name,end-CARD_M),CARD_M,base,TEXT);
    y-=ROW;
  });

  if(star){
    const H=396,P=52,top=y-H-(list.length?14:0),kg=`${fmt(star.w)} kg`,gain=`+${fmt(+star.gain.toFixed(2))} kg`;
    c.fillStyle=ACCENT;c.beginPath();c.roundRect(CARD_M,top,WIDE,H,56);c.fill();
    font('bold',36);text('Record battu',CARD_M+P,top+80,INK);
    font('strong',36);
    const pill=width(gain)+48;
    c.fillStyle=INK;c.beginPath();c.roundRect(R-P-pill+12,top+36,pill,64,32);c.fill();
    text(gain,R-P-pill/2+12,top+81,ACCENT,'center');
    font('strong',52);text(cut(star.name,WIDE-2*P),CARD_M+P,top+146,INK);
    fit(kg,'title',WIDE-2*P,190,80);text(kg,CARD_M+P-6,top+H-62,INK);
    y=top;
  }
  const size=fit(d.name,'title',WIDE,220,80);
  // La place des jambages (p, g) dépend de la taille du titre
  text(cut(d.name,WIDE),CARD_M-6,y-Math.round(size*.2)-34,TEXT);

  const blob=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',.94));
  if(!blob)throw new Error('Image vide');
  return new File([blob],`lockin-${d.date.split('T')[0]}.jpg`,{type:'image/jpeg'});
}

// ── APERÇU ET PARTAGE ──
// Sur téléphone, la feuille de partage sert aussi à enregistrer : les téléchargements marchent mal dans une appli iOS installée
function canShareCard(){return matchMedia('(pointer:coarse)').matches&&!!navigator.canShare?.({files:[cardFile]});}
async function openCard(day,key){
  const job=++cardJob,box=document.getElementById('share'),img=document.getElementById('shareImg'),go=document.getElementById('shareGo');
  box.classList.remove('ready');
  go.disabled=true;
  box.classList.add('open');
  try{
    // L'image est prête avant l'appui sur Partager : iOS refuse le partage si on le fait attendre
    const d=cardData(day,key),file=await drawCard(d);
    if(job!==cardJob)return;
    cardFile=file;
    cardUrl=URL.createObjectURL(file);
    img.src=cardUrl;
    img.alt=`Carte de la séance ${d.name}`;
    await img.decode();
    if(job!==cardJob)return;
    const share=canShareCard();
    document.getElementById('shareLabel').textContent=share?'Partager':'Enregistrer l\'image';
    document.getElementById('shareHint').textContent=share?'Pour la garder dans tes photos, choisis «\u00a0Enregistrer l\'image\u00a0».':'';
    go.disabled=false;
    box.classList.add('ready');
  }catch(err){
    if(job!==cardJob)return;
    console.warn('Carte non créée',err);
    closeCard();
    showToast('La carte n\'a pas pu être créée','alert');
  }
}
// La séance qui vient d'être enregistrée est la dernière de l'historique
function openLastCard(){const e=getAllHist().at(-1);openCard(e.date.split('T')[0],e.sessionKey);}
function closeCard(){
  cardJob++;
  document.getElementById('share').classList.remove('open');
  if(cardUrl)URL.revokeObjectURL(cardUrl);
  cardUrl=cardFile=null;
}
async function shareCard(){
  if(!cardFile)return;
  if(canShareCard()){
    try{await navigator.share({files:[cardFile]});return;}
    // Feuille fermée, ou déjà ouverte par un double appui
    catch(err){if(['AbortError','InvalidStateError'].includes(err.name)||!cardFile)return;}
  }
  const a=document.createElement('a');
  a.href=cardUrl;a.download=cardFile.name;
  document.body.appendChild(a);a.click();a.remove();
  showToast('Image enregistrée');
}
function cardButtons(day,entries){
  const keys=[...new Set(entries.map(e=>e.sessionKey))];
  return keys.map(k=>`<button class="btn btn-soft hist-share" data-day="${esc(day)}" data-key="${esc(k)}" onclick="openCard(this.dataset.day,this.dataset.key)">${icon('share')}Carte à partager${keys.length>1?`, ${esc(SESSIONS[k]?.name||k)}`:''}</button>`).join('');
}
