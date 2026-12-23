// ── PERSONNAGES ANIMÉS ──
// Chaque exercice est décrit par deux positions, a (départ) et b (fin). Les articulations sont
// calculées entre les deux, puis le tout est rendu en SVG, figé (vignette) ou animé (démonstration).
// Angles en degrés : 0 = vers le bas, 90 = vers l'avant (droite), 180 = vers le haut.
const Figures=(()=>{
  const TORSO=44,UPPER=22,FORE=21,THIGH=32,SHIN=31,STEPS=14;
  const FLOOR='<path class="f-gear" d="M14 137H186"/>';
  const STAND={hip:[100,72],tor:180,foot:[100,134]};
  const line=(...p)=>`<path class="f-gear" d="M${p.join(' ')}"/>`;
  const pad=(...p)=>`<path class="f-pad" d="M${p.join(' ')}"/>`;
  const BENCH=pad(50,102,126,102)+line(64,106,64,136)+line(112,106,112,136);
  const MAST=x=>`<path class="f-gear" d="M${x} -26V136"/>`;

  // eb / kn : sens de pliure du coude et du genou. hl : segments mis en couleur. load : ce que tient la main.
  const F={
    bench:{bg:BENCH,a:{hip:[114,91],tor:-90,hand:[76,73],foot:[142,134]},b:{hand:[71,50]},eb:1,kn:-1,load:'plate',hl:'chest ua'},
    incline:{bg:pad(76,84,108,116)+pad(112,116,132,116)+line(100,118,100,136),a:{hip:[118,106],tor:-135,hand:[96,58],foot:[148,134]},b:{hand:[90,33]},eb:1,kn:-1,load:'db',hl:'chest ua'},
    ohp:{a:{...STAND,hand:[110,24]},b:{hand:[102,-13]},eb:-1,load:'plate',hl:'sho ua'},
    lateral:{front:true,a:{ua:10,fa:6},b:{ua:88,fa:84},load:'db',hl:'sho'},
    fly:{front:true,a:{ua:88,fa:80},b:{ua:48,fa:-95},cable:[88,-18],bg:MAST(12)+MAST(188),load:'grip',hl:'chest'},
    row:{bg:pad(66,117,98,117)+line(82,120,82,136)+pad(112,58,112,80)+line(112,82,112,136),a:{hip:[84,107],tor:176,hand:[128,70],foot:[126,132]},b:{tor:180,hand:[93,78]},eb:1,kn:-1,cable:[182,74],load:'grip',hl:'back ua'},
    cableRow:{bg:pad(56,118,94,118)+line(76,121,76,136)+line(141,96,141,136)+MAST(184),a:{hip:[76,108],tor:168,hand:[126,80],foot:[136,116]},b:{tor:186,hand:[86,84]},eb:1,kn:-1,cable:[184,86],load:'grip',hl:'back ua'},
    pulldown:{bg:pad(76,117,108,117)+line(92,120,92,136)+pad(108,92,122,92),a:{hip:[90,107],tor:182,hand:[104,24],foot:[124,134]},b:{tor:188,hand:[101,60]},eb:-1,kn:-1,cable:[104,-28],load:'lat',hl:'back ua'},
    facepull:{bg:MAST(184),a:{...STAND,tor:182,hand:[139,28]},b:{tor:186,hand:[108,16]},eb:1,cable:[184,30],load:'grip',hl:'sho back'},
    curl:{a:{...STAND,ua:2,fa:12},b:{ua:14,fa:146},load:'db',hl:'ua'},
    curlBar:{a:{...STAND,ua:2,fa:14},b:{ua:14,fa:144},load:'small',hl:'ua'},
    hammer:{a:{...STAND,ua:2,fa:12},b:{ua:10,fa:138},load:'hammer',hl:'ua fa'},
    pushdown:{bg:MAST(150),a:{...STAND,tor:172,ua:2,fa:112},b:{ua:4,fa:12},cable:[136,-22],load:'grip',hl:'ua'},
    skull:{bg:BENCH,a:{hip:[114,91],tor:-90,ua:184,fa:282,foot:[142,134]},b:{ua:180,fa:180},kn:-1,load:'small',hl:'ua'},
    overhead:{bg:MAST(20),a:{hip:[96,73],tor:168,ua:160,fa:285,foot:[100,134]},b:{ua:154,fa:146},cable:[20,108],load:'grip',hl:'ua'},
    squat:{a:{...STAND,hand:[106,36]},b:{hip:[80,104],tor:146,hand:[111,74]},eb:-1,kn:-1,load:'shoulder',hl:'thigh glute'},
    hack:{bg:line(56,16,118,136)+line(116,134,150,118),a:{hip:[90,68],tor:206,hand:[84,40],foot:[126,116]},b:{hip:[104,96],hand:[98,68]},eb:-1,kn:-1,load:'back',hl:'thigh glute'},
    legpress:{bg:pad(40,68,66,116)+pad(66,118,88,118)+line(66,122,66,136),a:{hip:[76,108],tor:208,hand:[84,112],foot:[116,78]},b:{foot:[104,88]},b0:1,eb:1,kn:-1,load:'plate-form',hl:'thigh glute'},
    legcurl:{bg:pad(44,99,118,99)+line(58,103,58,136)+line(108,103,108,136),a:{hip:[104,89],tor:-90,hand:[56,122],th:88,sh:92},b:{th:90,sh:192},eb:1,load:'ankle',hl:'thigh'},
    legext:{bg:pad(66,117,104,117)+pad(58,64,66,112)+line(84,120,84,136),a:{hip:[78,106],tor:190,hand:[86,110],th:86,sh:2},b:{th:90,sh:82},eb:1,load:'ankle',hl:'thigh'},
    calf:{bg:pad(98,134,130,134)+line(134,136,134,48),a:{hip:[100,74],tor:180,hand:[131,58],foot:[99,135],toe:[111,130]},b:{hip:[102,62],hand:[131,46],foot:[102,123]},eb:1,hl:'shin'},
    dips:{bg:line(92,60,150,60)+line(146,60,146,136),a:{hip:[96,62],tor:172,hand:[106,60],th:20,sh:-60},b:{hip:[90,82],tor:158},eb:-1,hl:'chest ua'},
    pullup:{bg:line(70,-20,130,-20)+line(126,-20,126,136),a:{hip:[96,66],tor:180,hand:[102,-20],th:10,sh:-50},b:{hip:[92,42],tor:188},eb:-1,hl:'back ua'},
    rdl:{a:{...STAND,hand:[107,70]},b:{hip:[84,76],tor:104,hand:[116,108]},eb:-1,kn:-1,load:'plate',hl:'thigh glute'},
    thrust:{bg:pad(48,92,72,92)+line(60,96,60,136),a:{hip:[100,118],tor:-122,hand:[92,104],foot:[136,134]},b:{hip:[104,92],tor:-92,hand:[100,80]},eb:-1,kn:-1,load:'plate',hl:'thigh glute'},
    crunch:{a:{hip:[96,126],tor:-92,ua:200,fa:-60,foot:[136,134]},b:{tor:-128,ua:160,fa:-100},kn:-1,hl:'chest'}
  };

  const BY_NAME={'Bench Press':'bench','Diverging Seated Row':'row','Overhead Press':'ohp','Lat Pulldown':'pulldown','Curl Haltères':'curl','Triceps Pushdown':'pushdown','Squat':'squat','Leg Curl Couché':'legcurl','Leg Press':'legpress','Calf Raises':'calf','Incline Bench Haltères':'incline','Cable Fly':'fly','Lateral Raises':'lateral','Skull Crushers':'skull','Triceps Overhead Cable':'overhead','Machine Row':'row','Cable Row':'cableRow','Face Pull':'facepull','Curl EZ Bar':'curlBar','Curl Marteau':'hammer','Hack Squat':'hack','Leg Extension':'legext','Oiseau Haltères':'lateral','Soulevé de Terre':'rdl','Soulevé de Terre Roumain':'rdl'};
  // Exercices ajoutés ou renommés : on devine d'après le nom, puis d'après les muscles
  const GUESS=[[/hack/,'hack'],[/thrust|pont fess/,'thrust'],[/crunch|abdo|sit.?up/,'crunch'],[/dips/,'dips'],[/traction|pull.?up|chin.?up/,'pullup'],[/deadlift|soulev/,'rdl'],[/leg ?curl|ischio/,'legcurl'],[/leg ?ext/,'legext'],[/presse|leg ?press/,'legpress'],[/mollet|calf/,'calf'],[/squat|fente|lunge|quad|fessier|jambe/,'squat'],[/face ?pull/,'facepull'],[/lat[ée]ral|oiseau/,'lateral'],[/fly|[ée]cart|pec ?deck/,'fly'],[/inclin/,'incline'],[/militaire|overhead ?press|shoulder|[ée]paule/,'ohp'],[/pulldown|tirage vert/,'pulldown'],[/row|tirage|rowing|dos/,'row'],[/skull|barre au front/,'skull'],[/pushdown|tricep/,'pushdown'],[/marteau|hammer/,'hammer'],[/curl|bicep/,'curl'],[/bench|d[ée]velopp|pompe|push.?up|pec/,'bench']];
  function keyFor(ex){
    if(BY_NAME[ex.name])return BY_NAME[ex.name];
    for(const text of[ex.name,ex.muscles]){const hit=GUESS.find(([re])=>re.test(String(text||'').toLowerCase()));if(hit)return hit[1];}
    return 'curl';
  }

  const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
  const go=(p,deg,len)=>[p[0]+Math.sin(deg*Math.PI/180)*len,p[1]+Math.cos(deg*Math.PI/180)*len];
  // Articulation intermédiaire (coude, genou) entre deux points, à longueurs constantes
  function joint(p,q,l1,l2,side){
    const dx=q[0]-p[0],dy=q[1]-p[1],raw=Math.hypot(dx,dy)||.01,d=Math.min(raw,l1+l2-.1);
    const ux=dx/raw,uy=dy/raw,m=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-m*m))*side;
    return{mid:[p[0]+ux*m-uy*h,p[1]+uy*m+ux*h],end:[p[0]+ux*d,p[1]+uy*d]};
  }
  function pose(f,t){
    const v=k=>f.a[k]===undefined?undefined:mix(f.a[k],f.b[k]===undefined?f.a[k]:f.b[k],t),P={};
    if(f.front){
      P.sho=[86,42];P.elb=go(P.sho,-v('ua'),UPPER);P.hand=go(P.elb,-v('fa'),FORE);
      return P;
    }
    P.hip=v('hip');P.sho=go(P.hip,v('tor'),TORSO);P.head=go(P.sho,v('tor'),17);
    if(f.a.ua!==undefined){P.elb=go(P.sho,v('ua'),UPPER);P.hand=go(P.elb,v('fa'),FORE);}
    else{const j=joint(P.sho,v('hand'),UPPER,FORE,f.eb||1);P.elb=j.mid;P.hand=j.end;}
    if(f.a.th!==undefined){P.knee=go(P.hip,v('th'),THIGH);P.foot=go(P.knee,v('sh'),SHIN);P.toe=go(P.foot,v('sh')+90,9);}
    else{const j=joint(P.hip,v('foot'),THIGH,SHIN,f.kn||-1);P.knee=j.mid;P.foot=j.end;P.toe=v('toe')||[P.foot[0]+11,P.foot[1]+1];}
    return P;
  }
  const n=v=>+v.toFixed(1);
  const seg=(...p)=>'M'+p.map(q=>n(q[0])+' '+n(q[1])).join('L');
  const disc=(p,r)=>`M${n(p[0]-r)} ${n(p[1])}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;

  function svg(key,demo,animated=demo){
    const f=F[key]||F.curl,hl=(f.hl||'').split(' '),c=s=>hl.includes(s)?' f-on':'';
    const ts=Array.from({length:STEPS+1},(_,i)=>(1-Math.cos(2*Math.PI*i/STEPS))/2);
    const poses=(animated?ts:[f.front||f.b0?.75:.35]).map(t=>pose(f,t));
    const el=(cls,fn)=>{
      const d=poses.map(fn);
      return animated?`<path class="${cls}" d="${d[0]}"><animate attributeName="d" dur="2.8s" repeatCount="indefinite" values="${d.join(';')}"/></path>`:`<path class="${cls}" d="${d[0]}"/>`;
    };
    const load=()=>{switch(f.load){
      case'plate':return el('f-plate',P=>disc(P.hand,14))+el('f-hub',P=>disc(P.hand,3));
      case'small':return el('f-plate',P=>disc(P.hand,9))+el('f-hub',P=>disc(P.hand,2.5));
      case'shoulder':return el('f-plate',P=>disc([P.sho[0]-3,P.sho[1]-3],15))+el('f-hub',P=>disc([P.sho[0]-3,P.sho[1]-3],3));
      case'db':return el('f-db',P=>f.front?seg([P.hand[0]-7,P.hand[1]],[P.hand[0]+7,P.hand[1]]):disc(P.hand,5));
      case'hammer':return el('f-db',P=>{const s=Math.atan2(P.hand[0]-P.elb[0],P.hand[1]-P.elb[1])*180/Math.PI+90;return seg(go(P.hand,s,8),go(P.hand,s,-8));});
      case'grip':return el('f-grip',P=>disc(P.hand,3.5));
      case'lat':return el('f-grip',P=>seg([P.hand[0]-9,P.hand[1]-1],[P.hand[0]+9,P.hand[1]-1]));
      case'ankle':return el('f-plate',P=>disc(P.foot,7));
      case'back':return el('f-pad',P=>seg(go(go(P.hip,206,-4),116,-11),go(go(P.sho,206,4),116,-11)));
      case'plate-form':return el('f-pad',P=>seg([P.foot[0]-5,P.foot[1]-20],[P.foot[0]+17,P.foot[1]+14]))+el('f-plate',P=>disc([P.foot[0]+22,P.foot[1]-10],12));
      default:return '';
    }};
    let g=FLOOR+(f.bg||'');
    if(f.front){
      const arm=cable=>(f.cable?el('f-cable',P=>seg([100-f.cable[0],f.cable[1]],P.hand)):'')+el('f-ua'+c('ua'),P=>seg(P.sho,P.elb))+el('f-fa',P=>seg(P.elb,P.hand))+load()+`<circle class="f-joint${c('sho')}" cx="86" cy="42" r="6.5"/>`;
      g+='<path class="f-th" d="M93 80L90 106M107 80L110 106"/><path class="f-sh" d="M90 106L88 133M110 106L112 133"/>'
        +'<path class="f-body" d="M85 40H115L108 80H92Z"/><circle class="f-head" cx="100" cy="21" r="9.5"/>'
        +(c('chest')?'<path class="f-muscle" d="M88 46H98V56Q91 57 88 46M112 46H102V56Q109 57 112 46"/>':'')
        +arm()+`<g transform="matrix(-1 0 0 1 200 0)">${arm()}</g>`;
    }else{
      const back=['shoulder','back','plate-form'].includes(f.load);
      const up=q=>P=>{const o=go([0,0],Math.atan2(P.sho[0]-P.hip[0],P.sho[1]-P.hip[1])*180/Math.PI+90,q);return seg(mix(P.sho,P.hip,.12).map((v,i)=>v+o[i]),mix(P.sho,P.hip,.5).map((v,i)=>v+o[i]));};
      g+=(f.cable?el('f-cable',P=>seg(f.cable,P.hand)):'')+(back?load():'')
        +`<g class="f-far" transform="translate(-5 -2)">${el('f-th',P=>seg(P.hip,P.knee))+el('f-sh',P=>seg(P.knee,P.foot))+el('f-ua',P=>seg(P.sho,P.elb))+el('f-fa',P=>seg(P.elb,P.hand))}</g>`
        +el('f-tor',P=>seg(P.hip,P.sho))+(c('chest')?el('f-strip',up(-4)):'')+(c('back')?el('f-strip',up(4)):'')
        +el('f-head',P=>disc(P.head,9.5))
        +el('f-th'+c('thigh'),P=>seg(P.hip,P.knee))+el('f-sh'+c('shin'),P=>seg(P.knee,P.foot))+el('f-foot',P=>seg(P.foot,P.toe))
        +(c('glute')?el('f-joint f-on',P=>disc(P.hip,7)):'')
        +(back?'':load())
        +el('f-ua'+c('ua'),P=>seg(P.sho,P.elb))+el('f-fa'+c('fa'),P=>seg(P.elb,P.hand))
        +(c('sho')?el('f-joint f-on',P=>disc(P.sho,6)):'');
    }
    return `<svg class="fig" viewBox="${demo?'0 -34 200 176':'32 0 140 140'}" aria-hidden="true">${g}</svg>`;
  }
  return{keyFor,svg,keys:Object.keys(F)};
})();
