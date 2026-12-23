// ── CARTE DES MUSCLES ──
// Un corps en 3D (WebGL) coloré selon l'historique. Rien n'est stocké : tout est recalculé à l'affichage.
// body.bin : la moitié gauche du corps, l'autre est son reflet. [sommets, triangles] en uint32, puis position (int16 x3),
// place dans muscles.png (uint16 x2) et les triangles (uint16).
// muscles.png : la peau dépliée à plat. Rouge = distance au bord du muscle, vert = son numéro dans BODY_MUSCLES x 20 (11 = sans suivi).
// Le corps vient de MakeHuman (CC0), remodelé pour l'appli.
const BODY_FILES=document.currentScript.dataset;
const BODY_MUSCLES=['Pecs','Dos','Épaules','Biceps','Triceps','Quads','Ischios','Fessiers','Mollets','Abdos'];
const BODY_BACK=['Dos','Triceps','Ischios','Fessiers','Mollets'];

// ── ESTIMATION ──
// Repère simple, pas une mesure : 24 h de récupération, plus 6 h par série, 72 h au maximum.
// Un muscle retravaillé avant d'avoir récupéré garde la moitié du temps qui restait.
const HOUR=36e5,REST_BASE=24,REST_SET=6,REST_MAX=72,WORK_DAYS=7,WORK_FULL=10;
function bodyData(now=Date.now()){
  const out=Object.fromEntries(BODY_MUSCLES.map(m=>[m,{sets:0,last:null,from:0,end:0}])),exos=allExercises(),known=catalog(),days={};
  sortedHist().forEach(e=>{
    const t=Date.parse(e.date);
    if(t>now||t<now-3*WORK_DAYS*DAY)return;
    const ex=exos.find(x=>x.id===e.exId)||known.find(x=>x.id===e.exId||sameName(x.name,e.name||'')),share=muscleShares(ex?.muscles);
    Object.keys(share).forEach(m=>{
      const n=share[m]*e.sets.length,k=m+localDay(t);
      if(t>now-WORK_DAYS*DAY)out[m].sets+=n;
      // Les exercices d'une même journée s'additionnent en un seul effort
      const d=days[k]??={m,t,n:0};d.n+=n;d.t=t;
    });
  });
  Object.values(days).sort((a,b)=>a.t-b.t).forEach(({m,t,n})=>{
    const x=out[m],left=Math.max(0,x.end-t);
    x.last=t;x.from=t;x.end=t+Math.min(REST_MAX,REST_BASE+REST_SET*n)*HOUR+left/2;
  });
  Object.values(out).forEach(x=>x.ready=x.end<=now?1:Math.min(.99,(now-x.from)/(x.end-x.from)));
  return out;
}
function readyWhen(t){
  const n=Math.round((dayAt(t,0)-dayAt(Date.now(),0))/DAY),h=new Date(t).getHours();
  const part=h<5?'dans la nuit':h<12?'matin':h<18?'après-midi':'soir';
  if(h<5)return n?`dans la nuit de ${dayName(dayAt(t,-1))} à ${dayName(new Date(t))}`:'cette nuit';
  if(!n)return h<12?'ce matin':h<18?'cet après-midi':'ce soir';
  return `${n===1?'demain':dayName(new Date(t))} ${part}`;
}
function setsText(n){return `${fmt(n)} série${n>=2?'s':''}`;}

// ── AFFICHAGE ──
let bodyMode='rest',bodySel=null;
function bodyValue(x){return bodyMode==='rest'?x.ready:Math.min(1,x.sets/WORK_FULL);}
function bodyTint(v){
  if(bodyMode==='work')return `color-mix(in srgb,var(--c) ${Math.round(v?25+75*v:0)}%,#45454f)`;
  return v<.5?`color-mix(in srgb,var(--half) ${Math.round(v*200)}%,var(--tired))`:`color-mix(in srgb,var(--c) ${Math.round(v*200-100)}%,var(--half))`;
}
function bodyInfo(data){
  if(bodySel){
    const x=data[bodySel],rest=x.ready<1?`Récupéré à ${Math.floor(x.ready*100)} % environ, sans doute prêt ${readyWhen(x.end)}.`:x.last?'Récupéré, prêt à travailler.':'Pas travaillé récemment, prêt à travailler.';
    const n=x.last&&Math.round((dayAt(Date.now(),0)-dayAt(x.last,0))/DAY);
    const when=x.last?`Dernière fois ${n===0?'aujourd\'hui':n===1?'hier':`il y a ${n} jours`}.`:'';
    return `<b>${bodySel}</b><p>${rest} ${x.sets?`${setsText(x.sets)} en ${WORK_DAYS} jours.`:`Aucune série en ${WORK_DAYS} jours.`} ${when}</p>`;
  }
  if(bodyMode==='work'){
    const none=BODY_MUSCLES.filter(m=>m!=='Abdos'&&!data[m].sets),top=[...BODY_MUSCLES].sort((a,b)=>data[b].sets-data[a].sets)[0];
    return `<b>${data[top].sets?`${top} en tête`:'Rien en 7 jours'}</b><p>${!data[top].sets?'Enregistre une séance et tes muscles se colorent.':none.length?`Pas travaillé depuis 7 jours : ${listFr(none)}.`:'Tous tes muscles ont travaillé ces 7 derniers jours.'}</p>`;
  }
  const p=getPlan()[0],s=SESSIONS[p.k],used=[...new Set(s.exercises.flatMap(x=>Object.keys(muscleShares(x.muscles))))];
  // Pour une séance à venir, on regarde l'état prévu ce jour-là
  const at=p.n?dayAt(Date.now(),p.n).getTime()+12*HOUR:Date.now(),late=used.filter(m=>data[m].end>at);
  return `<b>${esc(s.name)}, ${planWhen(p)}</b><p>${!used.length?'Indique les muscles de tes exercices pour voir s\'ils sont prêts.':late.length?`Peut-être encore en récupération : ${listFr(late)}.`:p.n?'Tous les muscles de cette séance devraient être prêts.':'Tous les muscles de cette séance sont prêts.'}</p>`;
}
function bodyHtml(){
  return `<h2>Tes muscles</h2><div class="panel body-panel">
    <div class="body-tabs" role="group" aria-label="Affichage"><i></i><button onclick="setBodyMode('rest')">Récupération</button><button onclick="setBodyMode('work')">7 derniers jours</button></div>
    <div class="body-stage" id="bodyStage"><button class="body-flip" onclick="Body3D.flip()"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11c0-2.5 3.6-4.5 8-4.5s8 2 8 4.5-3.6 4.5-8 4.5M14.5 12.5l-3 3 3 3"/></svg><span>Dos</span></button></div>
    <div class="body-info" id="bodyInfo" aria-live="polite"></div>
    <div class="body-list" id="bodyList"></div>
  </div><div class="hint" id="bodyHint"></div>`;
}
function renderBody(){
  const sec=document.getElementById('bodySec');
  if(!sec)return;
  const data=bodyData();
  sec.querySelector('.body-tabs').style.setProperty('--i',bodyMode==='rest'?0:1);
  sec.querySelectorAll('.body-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',(bodyMode==='rest')===!i));
  document.getElementById('bodyInfo').innerHTML=bodyInfo(data);
  document.getElementById('bodyList').innerHTML=BODY_MUSCLES.map(m=>{
    const x=data[m],v=bodyValue(x);
    return `<button class="${m===bodySel?'sel':''}" aria-pressed="${m===bodySel}" onclick="pickMuscle('${m}',true)"><i style="background:${bodyTint(v)}"></i>${m}<b>${bodyMode==='rest'?(x.ready<1?Math.floor(x.ready*100)+' %':'Prêt'):fmt(x.sets)}</b></button>`;
  }).join('');
  document.getElementById('bodyHint').textContent=bodyMode==='rest'
    ?'Estimation d\'après ton nombre de séries : 24 à 72 h selon le volume, un peu plus si tu enchaînes. Sommeil, intensité et courbatures ne sont pas pris en compte, fie-toi d\'abord à tes sensations.'
    :`Nombre de séries sur ${WORK_DAYS} jours. La couleur est pleine à partir de ${WORK_FULL}. Le muscle principal d'un exercice compte une série, les autres une demi-série.`;
  Body3D.paint(BODY_MUSCLES.map(m=>bodyTint(bodyValue(data[m]))),BODY_MUSCLES.indexOf(bodySel));
}
function mountBody(){Body3D.mount(document.getElementById('bodyStage'));renderBody();}
function setBodyMode(m){bodyMode=m;renderBody();}
function pickMuscle(m,turn){
  bodySel=m===bodySel?null:m;
  if(turn&&bodySel)Body3D.face(BODY_BACK.includes(bodySel));
  renderBody();
}

// ── CORPS EN 3D ──
// Le même canvas est réutilisé à chaque affichage. Il ne redessine que quand quelque chose bouge.
const Body3D=(()=>{
  const VS=`#version 300 es
  layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 uv;
  uniform mat4 cam;uniform vec2 spin;uniform float flip;out vec3 N,P;out vec2 U;out float Y;
  vec3 turn(vec3 v){v.x*=flip;return vec3(v.x*spin.x+v.z*spin.y,v.y,v.z*spin.x-v.x*spin.y);}
  void main(){P=turn(p);N=turn(n);U=uv;Y=p.y;gl_Position=cam*vec4(P,1.);}`;
  const FS=`#version 300 es
  precision highp float;
  in vec3 N,P;in vec2 U;in float Y;
  uniform sampler2D map;uniform vec3 col[11];uniform float on[11];uniform vec3 eye;uniform float reveal;out vec4 o;
  // Lissage bicubique : la dérivée de la distance donne le relief, elle doit être continue
  float dist(vec2 u,vec2 size){
    vec2 x=u*size-.5,f=fract(x),i=x-f,f2=f*f,f3=f2*f;
    vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3;
    vec2 p=(i-.5+w1/a)/size,q=(i+1.5+w3/b)/size;
    return a.y*(a.x*texture(map,p).r+b.x*texture(map,vec2(q.x,p.y)).r)+b.y*(a.x*texture(map,vec2(p.x,q.y)).r+b.x*texture(map,q).r);
  }
  void main(){
    vec2 size=vec2(textureSize(map,0));
    int k=int(texelFetch(map,ivec2(clamp(U*size,vec2(0),size-1.)),0).g*255./20.+.5);
    float d=dist(U,size)*.7-.2;
    float w=max(fwidth(d),.004),in_=smoothstep(-w,w,d-.012),h=smoothstep(-.03,.1,d)*.02;
    vec3 n=normalize(N),dx=dFdx(P),dy=dFdy(P),r1=cross(dy,n),r2=cross(n,dx);
    float det=dot(dx,r1);
    n=normalize(abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));
    vec3 base=vec3(.13,.13,.155),c=base;float glow=0.;
    if(k>0&&k<11){
      float up=smoothstep(-.12,.0,reveal-Y),scan=smoothstep(.1,.0,abs(reveal-Y));
      c=mix(base,mix(base*1.25,col[k],on[k]),in_*up);glow=in_*on[k]*up*.1+scan*in_*.35;
    }else if(k==11)c=mix(base,base*1.35,in_);
    c*=mix(.42,1.,smoothstep(-.05,.05,d));
    vec3 v=normalize(eye-P),l=normalize(vec3(-.55,.75,.8)),l2=normalize(vec3(.9,.25,.35));
    float key=max(dot(n,l),0.),fill=max(dot(n,l2),0.),rim=pow(1.-max(dot(n,v),0.),3.);
    float spec=pow(max(dot(n,normalize(l+v)),0.),38.);
    vec3 lit=c*(.1+.95*key*key+.22*key+.3*fill+glow)+vec3(.16)*spec+(c*.8+vec3(.1,.1,.13))*rim*(.35+.65*smoothstep(-.4,.6,n.y+abs(n.x)*.6));
    o=vec4(pow(lit/(1.+lit*.18),vec3(1./2.2)),1.);
  }`;
  const canvas=document.createElement('canvas'),REST_Y=-.28,FOV=.36,FAR=5.85;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Corps en 3D, tes muscles colorés');
  let gl=null,U={},data=null,map=null,loading=null,ready=false,stage=null,seen=false,raf=0,last=0;
  let angle=REST_Y,speed=0,goal=null,reveal=-1.3,first=true,drag=null;
  // Couleur et mise en avant de chaque muscle, qui glissent vers leur cible
  const now={c:new Float32Array(33),on:new Float32Array(11).fill(1)},to={c:new Float32Array(33),on:new Float32Array(11).fill(1)};

  const ink=document.createElement('i');ink.style.setProperty('transition','none','important');
  const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function rgb(css){
    // Le navigateur calcule color-mix et les variables, puis le pixel donne la couleur
    ink.style.color=css;stage.append(ink);const v=getComputedStyle(ink).color;ink.remove();
    probe.canvas.width=probe.canvas.height=1;probe.fillStyle=v;probe.fillRect(0,0,1,1);
    return[...probe.getImageData(0,0,1,1).data].slice(0,3).map(x=>Math.pow(x/255,2.2));
  }
  function load(){
    return loading??=Promise.all([fetch(BODY_FILES.mesh).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}),
      new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=BODY_FILES.map;})]).then(([buf,img])=>{
      const[nv,nt]=new Uint32Array(buf,0,2),pos=new Int16Array(buf,8,nv*3),uv=new Uint16Array(buf,8+nv*6,nv*2);
      const tri=new Uint16Array(buf,8+nv*10,nt*3),nor=new Float32Array(nv*3);
      for(let t=0;t<tri.length;t+=3){
        const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3,x1=pos[b]-pos[a],y1=pos[b+1]-pos[a+1],z1=pos[b+2]-pos[a+2],x2=pos[c]-pos[a],y2=pos[c+1]-pos[a+1],z2=pos[c+2]-pos[a+2];
        const n=[y1*z2-z1*y2,z1*x2-x1*z2,x1*y2-y1*x2];
        [a,b,c].forEach(i=>{nor[i]+=n[0];nor[i+1]+=n[1];nor[i+2]+=n[2];});
      }
      for(let i=0;i<nor.length;i+=3){
        if(!pos[i])nor[i]=0; // au milieu du corps, les deux moitiés se rejoignent sans pli
        const l=Math.hypot(nor[i],nor[i+1],nor[i+2])||1;nor[i]/=l;nor[i+1]/=l;nor[i+2]/=l;
      }
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
      data={pos,uv,tri,nor};map={img,w:img.width,h:img.height,px:g.getImageData(0,0,img.width,img.height).data};
    }).catch(e=>{loading=null;throw e;});
  }
  function setup(){
    gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});
    if(!gl)throw new Error('WebGL2 indisponible');
    const prog=gl.createProgram();
    [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]].forEach(([t,src])=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(prog,s);});
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error([gl.getProgramInfoLog(prog),...gl.getAttachedShaders(prog).map(s=>gl.getShaderInfoLog(s))].join(' '));
    gl.useProgram(prog);
    U=Object.fromEntries(['cam','spin','flip','map','col','on','eye','reveal'].map(n=>[n,gl.getUniformLocation(prog,n)]));
    [[data.pos,3,gl.SHORT,true],[data.nor,3,gl.FLOAT,false],[data.uv,2,gl.UNSIGNED_SHORT,true]].forEach(([a,n,type,norm],i)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,0,0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.tri,gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map.img);
    [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(([k,v])=>gl.texParameteri(gl.TEXTURE_2D,k,v));
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
    ready=true;
  }
  function view(){
    const w=canvas.width,h=canvas.height,f=1/Math.tan(FOV/2),near=1,far=12;
    return{f,ax:f*h/w,near,far};
  }
  function draw(){
    const v=view();
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    // Projection en perspective, l'œil est en (0,0,FAR)
    const A=(v.far+v.near)/(v.near-v.far),B=2*v.far*v.near/(v.near-v.far);
    gl.uniformMatrix4fv(U.cam,false,[v.ax,0,0,0, 0,v.f,0,0, 0,0,A,-1, 0,0,-A*FAR+B,FAR]);
    gl.uniform2f(U.spin,Math.cos(angle),Math.sin(angle));gl.uniform3f(U.eye,0,0,FAR);gl.uniform1f(U.reveal,reveal);
    gl.uniform3fv(U.col,now.c);gl.uniform1fv(U.on,now.on);
    [1,-1].forEach(s=>{gl.uniform1f(U.flip,s);gl.frontFace(s>0?gl.CCW:gl.CW);gl.drawElements(gl.TRIANGLES,data.tri.length,gl.UNSIGNED_SHORT,0);});
  }
  function isBack(a=angle){return Math.cos(a)<0;}
  function frame(t){
    raf=0;
    if(!ready||!seen||!canvas.isConnected||document.hidden){last=0;return;}
    const dt=last?Math.min(.05,(t-last)/1000):1/60;last=t;
    let moving=false;
    if(calm.matches){reveal=1.3;if(goal!==null){angle=goal;goal=null;}speed=0;}
    if(reveal<1.3){reveal=Math.min(1.3,reveal+dt*1.7);moving=true;}
    if(goal!==null){
      const gap=goal-angle;angle+=gap*(1-Math.exp(-dt*4.2));
      if(Math.abs(gap)<.002){angle=goal;goal=null;}else moving=true;
    }else if(!drag&&Math.abs(speed)>.02){angle+=speed*dt;speed*=Math.exp(-dt*2.6);moving=true;}
    const k=calm.matches?1:1-Math.exp(-dt*9);
    ['c','on'].forEach(n=>to[n].forEach((v,i)=>{const g=v-now[n][i];if(Math.abs(g)<.003)now[n][i]=v;else{now[n][i]+=g*k;moving=true;}}));
    draw();label();
    if(moving)wake();else last=0;
  }
  function wake(){if(!raf)raf=requestAnimationFrame(frame);}
  function label(){const s=stage.querySelector('.body-flip span'),t=isBack(goal??angle)?'Face':'Dos';if(s.textContent!==t)s.textContent=t;}
  function size(){
    const r=Math.min(2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*r),h=Math.round(canvas.clientHeight*r);
    if(w&&h&&(canvas.width!==w||canvas.height!==h)){canvas.width=w;canvas.height=h;}
    wake();
  }
  // Tourne par le chemin le plus court jusqu'à la face ou au dos
  function face(back){
    const base=REST_Y+(back?Math.PI:0);
    goal=base+Math.round((angle-base)/(2*Math.PI))*2*Math.PI;speed=0;wake();
  }
  // Muscle sous le doigt : le triangle le plus proche de l'œil, puis sa place dans la carte
  function hit(cx,cy){
    const box=canvas.getBoundingClientRect(),v=view(),x=(cx-box.left)/box.width*2-1,y=1-(cy-box.top)/box.height*2;
    const{pos,uv,tri}=data,c=Math.cos(angle),s=Math.sin(angle),n=pos.length/3,X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n);
    let best=-9,at=null;
    [1,-1].forEach(f=>{
      for(let i=0;i<n;i++){
        const a=pos[i*3]/32767*f,b=pos[i*3+2]/32767,z=b*c-a*s,q=FAR-z;
        X[i]=(a*c+b*s)*v.ax/q;Y[i]=pos[i*3+1]/32767*v.f/q;Z[i]=z;
      }
      for(let t=0;t<tri.length;t+=3){
        const i=tri[t],j=tri[t+1],k=tri[t+2],d=(X[j]-X[i])*(Y[k]-Y[i])-(X[k]-X[i])*(Y[j]-Y[i]);
        if(d*f<=0)continue;
        const e=((x-X[i])*(Y[k]-Y[i])-(X[k]-X[i])*(y-Y[i]))/d,g=((X[j]-X[i])*(y-Y[i])-(x-X[i])*(Y[j]-Y[i]))/d,h=1-e-g;
        if(e<0||g<0||h<0)continue;
        const z=h*Z[i]+e*Z[j]+g*Z[k];
        if(z>best){best=z;at=[h*uv[i*2]+e*uv[j*2]+g*uv[k*2],h*uv[i*2+1]+e*uv[j*2+1]+g*uv[k*2+1]];}
      }
    });
    if(!at)return null;
    const px=Math.min(map.w-1,Math.floor(at[0]/65535*map.w)),py=Math.min(map.h-1,Math.floor(at[1]/65535*map.h));
    return BODY_MUSCLES[Math.round(map.px[(py*map.w+px)*4+1]/20)-1]||null;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!ready||!e.isPrimary)return;
    drag={x:e.clientX,y:e.clientY,at:e.clientX,t:e.timeStamp,moved:false};speed=0;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||!e.isPrimary)return;
    if(!drag.moved){
      if(Math.abs(e.clientX-drag.x)<6)return;
      drag.moved=true;goal=null;drag.at=e.clientX;try{canvas.setPointerCapture(e.pointerId);}catch(err){}
    }
    const turn=(e.clientX-drag.at)/canvas.clientWidth*4,dt=Math.max(1,e.timeStamp-drag.t)/1000;
    angle+=turn;speed=speed*.6+turn/dt*.4;drag.at=e.clientX;drag.t=e.timeStamp;wake();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||!e.isPrimary)return;
    const d=drag;drag=null;
    if(d.moved){if(e.timeStamp-d.t>80)speed=0;speed=Math.max(-9,Math.min(9,speed));wake();return;}
    if(Math.abs(e.clientY-d.y)>8)return;
    const m=hit(e.clientX,e.clientY);
    if(m||bodySel)pickMuscle(m||bodySel);
  });
  canvas.addEventListener('pointercancel',()=>{drag=null;speed=0;});
  // iOS peut reprendre la mémoire graphique quand l'appli est en arrière-plan
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;});
  canvas.addEventListener('webglcontextrestored',()=>{try{setup();wake();}catch(e){fail(e);}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake();});
  const watch=new IntersectionObserver(l=>{seen=l[l.length-1].isIntersecting;if(seen)wake();},{threshold:.15});
  const sizer=new ResizeObserver(size);
  watch.observe(canvas);sizer.observe(canvas);

  // Sans 3D, la liste des muscles suffit
  function fail(e){console.warn('Corps 3D indisponible',e);stage?.classList.add('off');}
  async function mount(el){
    stage=el;el.prepend(canvas);
    try{await load();if(!ready&&!gl?.isContextLost())setup();}catch(e){fail(e);return;}
    stage.classList.add('ready');
    if(first){first=false;angle=REST_Y-2*Math.PI*.75;goal=REST_Y;}
    size();
  }
  function paint(colors,sel){
    colors.forEach((css,i)=>{to.c.set(rgb(css),(i+1)*3);to.on[i+1]=sel<0||sel===i?1:.12;});
    if(first)now.c.set(to.c);
    wake();
  }
  return{mount,paint,face,flip:()=>face(!isBack(goal??angle)),get state(){return{ready,angle,goal,moving:!!raf};},hit};
})();
