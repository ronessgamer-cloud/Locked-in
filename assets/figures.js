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
  // Un coude se plie vers l'avant du corps, un genou vers l'arrière : eb:1 et kn:-1, sauf eb:-1 à plat ventre (prone).
  // via : point qui courbe le trajet de la main. elb : coude placé à la main, quand le bras part sur le côté.
  // arm : coude puis main accrochés au buste, chacun en [vers la tête, vers l'avant] depuis l'épaule.
  // rear : pied arrière puis sa pointe, quand les deux jambes ne font pas la même chose (fentes).
  // heel : angle du talon autour de la pointe du pied, qui reste posée. tall : vignette dézoomée.
  const F={
    bench:{bg:BENCH,a:{hip:[114,91],tor:-90,hand:[90,80],foot:[142,134]},b:{hand:[73,50]},eb:1,kn:-1,load:'plate',hl:'chest ua'},
    incline:{bg:pad(76,84,108,116)+pad(112,116,132,116)+line(100,118,100,136),a:{hip:[118,106],tor:-135,hand:[103,70],foot:[148,134]},b:{hand:[89,33]},eb:1,kn:-1,load:'db',hl:'chest ua'},
    ohp:{tall:1,a:{...STAND,hand:[113,26]},b:{hand:[101,-14]},via:[117,0],eb:1,load:'plate',hl:'sho ua'},
    lateral:{front:true,a:{ua:10,fa:6},b:{ua:88,fa:84},load:'db',hl:'sho'},
    reverse:{front:true,bent:1,a:{ua:3,fa:-6},b:{ua:92,fa:82},load:'db',hl:'sho'},
    fly:{front:true,a:{ua:98,fa:80},b:{ua:4,fa:-38},cable:[88,-18],bg:MAST(12)+MAST(188),load:'grip',hl:'chest'},
    row:{bg:pad(66,117,98,117)+line(82,120,82,136)+pad(101,60,101,82)+line(101,86,112,108,112,136),a:{hip:[84,107],tor:178,hand:[127,70],foot:[126,132]},b:{hand:[93,78]},eb:1,kn:-1,cable:[182,74],load:'grip',hl:'back ua'},
    cableRow:{bg:pad(56,118,94,118)+line(76,121,76,136)+line(143,98,143,136)+MAST(184),a:{hip:[76,108],tor:168,hand:[126,80],foot:[135,116],toe:[138,105]},b:{tor:186,hand:[86,84]},eb:1,kn:-1,cable:[184,86],load:'grip',hl:'back ua'},
    pulldown:{tall:1,bg:pad(76,117,108,117)+line(92,120,92,136)+pad(106,95,120,95),a:{hip:[90,107],tor:182,hand:[104,24],foot:[124,134]},b:{tor:190,hand:[103,64]},eb:1,kn:-1,cable:[104,-28],load:'lat',hl:'back ua'},
    facepull:{bg:MAST(184),a:{...STAND,tor:182,elb:[119,30],hand:[139,28]},b:{tor:186,elb:[85,28],hand:[101,14]},cable:[184,22],load:'grip',hl:'sho back'},
    curl:{a:{...STAND,ua:2,fa:12},b:{ua:14,fa:146},load:'db',hl:'ua'},
    curlBar:{a:{...STAND,ua:2,fa:14},b:{ua:14,fa:144},load:'small',hl:'ua'},
    hammer:{a:{...STAND,ua:2,fa:12},b:{ua:10,fa:138},load:'hammer',hl:'ua fa'},
    pushdown:{bg:line(128,-22,150,-22,150,136),a:{...STAND,tor:172,ua:2,fa:112},b:{ua:4,fa:12},cable:[128,-22],load:'grip',hl:'ua'},
    skull:{bg:BENCH,a:{hip:[114,91],tor:-90,ua:184,fa:282,foot:[142,134]},b:{ua:180,fa:180},kn:-1,load:'small',hl:'ua'},
    overhead:{tall:1,bg:MAST(20),a:{hip:[96,73],tor:168,ua:160,fa:285,foot:[100,134]},b:{ua:154,fa:158},cable:[20,108],load:'grip',hl:'ua'},
    squat:{a:{...STAND},b:{hip:[80,104],tor:146},arm:[[-17,-5],[1,-5]],kn:-1,load:'shoulder',hl:'thigh glute'},
    bulgarian:{bg:pad(38,114,62,114)+line(50,118,50,136),a:{hip:[98,76],tor:176,ua:2,fa:6,foot:[114,134]},b:{hip:[92,99],tor:166},rear:[[56,107],[47,108]],kn:-1,load:'db',hl:'thigh glute'},
    lunge:{a:{hip:[92,80],tor:178,ua:2,fa:6,foot:[118,134]},b:{hip:[91,100],tor:174},rear:[[60,126],[67,133]],kn:-1,load:'db',hl:'thigh glute'},
    hack:{bg:line(56,16,118,136)+line(116,134,150,118),a:{hip:[98,71],tor:206,foot:[128,123],toe:[138,118]},b:{hip:[112,98]},arm:[[-20,5],[-1,11]],kn:-1,load:'back',hl:'thigh glute'},
    legpress:{bg:pad(40,68,66,116)+pad(66,118,88,118)+line(66,122,66,136)+line(108,107,176,63,176,136),a:{hip:[76,108],tor:208,hand:[78,101],foot:[125,77],toe:[119,68]},b:{foot:[104,90],toe:[98,81]},b0:1,eb:1,kn:-1,load:'plate-form',hl:'thigh glute'},
    legcurl:{prone:1,bg:pad(44,99,118,99)+line(58,103,58,136)+line(108,103,108,136)+line(58,120,46,120),a:{hip:[104,89],tor:-90,hand:[48,120],th:88,sh:92},b:{th:90,sh:192},eb:-1,load:'ankle',hl:'thigh'},
    legext:{bg:pad(66,105,104,105)+pad(58,52,66,100)+line(84,108,84,136),a:{hip:[78,94],tor:190,hand:[83,89],th:86,sh:-4},b:{th:90,sh:82},eb:1,load:'ankle',hl:'thigh'},
    calf:{tall:1,bg:pad(108,134,130,134)+line(134,136,134,34),a:{hip:[100,69],tor:180,hand:[132,38],toe:[111,127],heel:-72},b:{hip:[101,57.5],heel:-130},eb:1,hl:'shin'},
    dips:{bg:line(92,60,150,60)+line(146,60,146,136),a:{hip:[96,62],tor:172,hand:[106,60],th:20,sh:-75},b:{hip:[93,84],tor:156},eb:1,hl:'chest ua'},
    pullup:{tall:1,bg:line(74,-8,134,-8)+line(130,-8,130,136),a:{hip:[96,78],tor:180,hand:[104,-8],th:10,sh:-65},b:{hip:[92,40],tor:190},eb:1,hl:'back ua'},
    rdl:{a:{...STAND,hand:[107,72]},b:{hip:[80,78],tor:112,hand:[110,105]},eb:1,kn:-1,load:'plate',hl:'thigh glute'},
    deadlift:{a:{...STAND,hand:[107,72]},b:{hip:[74,98],tor:118,hand:[108,121]},eb:1,kn:-1,load:'plate',hl:'thigh glute'},
    thrust:{bg:pad(46,113,64,113)+line(55,117,55,136),a:{hip:[102,122],tor:-120,hand:[104,111],foot:[140,133]},b:{hip:[108,101],tor:-91,hand:[104,90]},eb:1,kn:-1,load:'plate',hl:'thigh glute'},
    crunch:{a:{hip:[96,126],tor:-92,foot:[136,134]},b:{tor:-122},arm:[[9,15],[17,1]],kn:-1,hl:'chest'}
  };

  const BY_NAME={'Bench Press':'bench','Diverging Seated Row':'row','Overhead Press':'ohp','Lat Pulldown':'pulldown','Curl Haltères':'curl','Triceps Pushdown':'pushdown','Squat':'squat','Leg Curl Couché':'legcurl','Leg Press':'legpress','Calf Raises':'calf','Incline Bench Haltères':'incline','Cable Fly':'fly','Lateral Raises':'lateral','Skull Crushers':'skull','Triceps Overhead Cable':'overhead','Machine Row':'row','Cable Row':'cableRow','Face Pull':'facepull','Curl EZ Bar':'curlBar','Curl Marteau':'hammer','Hack Squat':'hack','Leg Extension':'legext','Oiseau Haltères':'reverse','Soulevé de Terre':'deadlift','Soulevé de Terre Roumain':'rdl'};
  // Exercices ajoutés ou renommés : on devine d'après le nom, puis d'après les muscles
  const GUESS=[[/hack/,'hack'],[/thrust|pont fess/,'thrust'],[/crunch|abdo|sit.?up/,'crunch'],[/dips/,'dips'],[/traction|pull.?up|chin.?up/,'pullup'],[/roumain|romanian|\brdl\b|jambes tendues/,'rdl'],[/deadlift|soulev/,'deadlift'],[/leg ?curl|ischio/,'legcurl'],[/leg ?ext/,'legext'],[/presse|leg ?press/,'legpress'],[/mollet|calf/,'calf'],[/bulgar|split squat/,'bulgarian'],[/fente|lunge/,'lunge'],[/squat|quad|fessier|jambe/,'squat'],[/face ?pull/,'facepull'],[/oiseau|reverse ?fly|rear ?delt/,'reverse'],[/lat[ée]ral/,'lateral'],[/fly|[ée]cart|pec ?deck/,'fly'],[/inclin/,'incline'],[/militaire|overhead ?press|shoulder|[ée]paule/,'ohp'],[/pulldown|tirage vert/,'pulldown'],[/row|tirage|rowing|dos/,'row'],[/skull|barre au front/,'skull'],[/pushdown|tricep/,'pushdown'],[/marteau|hammer/,'hammer'],[/curl|bicep/,'curl'],[/bench|d[ée]velopp|pompe|push.?up|pec/,'bench']];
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
      P.sho=[86,f.bent?62:42];P.elb=go(P.sho,-v('ua'),UPPER);P.hand=go(P.elb,-v('fa'),FORE);
      return P;
    }
    P.hip=v('hip');P.sho=go(P.hip,v('tor'),TORSO);P.head=go(P.sho,v('tor'),17);
    if(f.arm)[P.elb,P.hand]=f.arm.map(([up,fwd])=>go(go(P.sho,v('tor'),up),v('tor')-90,fwd));
    else if(f.a.elb){P.elb=v('elb');P.hand=v('hand');}
    else if(f.a.ua!==undefined){P.elb=go(P.sho,v('ua'),UPPER);P.hand=go(P.elb,v('fa'),FORE);}
    else{const h=f.via?mix(mix(f.a.hand,f.via,t),mix(f.via,f.b.hand,t),t):v('hand'),j=joint(P.sho,h,UPPER,FORE,f.eb||1);P.elb=j.mid;P.hand=j.end;}
    if(f.a.th!==undefined){P.knee=go(P.hip,v('th'),THIGH);P.foot=go(P.knee,v('sh'),SHIN);P.toe=go(P.foot,v('sh')+(f.prone?-90:90),9);}
    else{const j=joint(P.hip,f.a.heel?go(v('toe'),v('heel'),12.5):v('foot'),THIGH,SHIN,f.kn||-1);P.knee=j.mid;P.foot=j.end;P.toe=v('toe')||[P.foot[0]+11,P.foot[1]+1];}
    if(f.rear){P.toe2=f.rear[1];const j=joint(P.hip,f.rear[0],THIGH,SHIN,f.kn);P.knee2=j.mid;P.foot2=j.end;}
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
      case'ankle':return el('f-plate',P=>{const s=Math.atan2(P.foot[0]-P.knee[0],P.foot[1]-P.knee[1])*180/Math.PI;return disc(go(go(P.foot,s,-5),s+90,10),6);});
      case'back':return el('f-pad',P=>seg(go(go(P.hip,206,-4),116,-11),go(go(P.sho,206,4),116,-11)));
      case'plate-form':return el('f-pad',P=>seg([P.foot[0]-5,P.foot[1]-20],[P.foot[0]+17,P.foot[1]+14]))+el('f-plate',P=>disc([P.foot[0]+22,P.foot[1]-10],12));
      default:return '';
    }};
    let g=FLOOR+(f.bg||'');
    if(f.front){
      const arm=cable=>(f.cable?el('f-cable',P=>seg([100-f.cable[0],f.cable[1]],P.hand)):'')+el('f-ua'+c('ua'),P=>seg(P.sho,P.elb))+el('f-fa',P=>seg(P.elb,P.hand))+load()+`<circle class="f-joint${c('sho')}" cx="86" cy="${f.bent?62:42}" r="6.5"/>`;
      g+='<path class="f-th" d="M93 80L90 106M107 80L110 106"/><path class="f-sh" d="M90 106L88 133M110 106L112 133"/>'
        +(f.bent?'<path class="f-body" d="M85 60H115L108 82H92Z"/>':'<path class="f-body" d="M85 40H115L108 80H92Z"/><circle class="f-head" cx="100" cy="21" r="9.5"/>')
        +(c('chest')?'<path class="f-muscle" d="M88 46H98V56Q91 57 88 46M112 46H102V56Q109 57 112 46"/>':'')
        +arm()+`<g transform="matrix(-1 0 0 1 200 0)">${arm()}</g>`
        +(f.bent?'<circle class="f-head f-over" cx="100" cy="66" r="10.5"/>':'');
    }else{
      const back=['shoulder','back','plate-form'].includes(f.load);
      const up=q=>P=>{const o=go([0,0],Math.atan2(P.sho[0]-P.hip[0],P.sho[1]-P.hip[1])*180/Math.PI+90,q);return seg(mix(P.sho,P.hip,.12).map((v,i)=>v+o[i]),mix(P.sho,P.hip,.5).map((v,i)=>v+o[i]));};
      g+=(f.cable?el('f-cable',P=>seg(f.cable,P.hand)):'')+(back?load():'')
        +(f.rear?`<g class="f-far">${el('f-th',P=>seg(P.hip,P.knee2))+el('f-sh',P=>seg(P.knee2,P.foot2))+el('f-foot',P=>seg(P.foot2,P.toe2))}</g>`:'')
        +`<g class="f-far" transform="translate(-5 -2)">${(f.rear?'':el('f-th',P=>seg(P.hip,P.knee))+el('f-sh',P=>seg(P.knee,P.foot)))+el('f-ua',P=>seg(P.sho,P.elb))+el('f-fa',P=>seg(P.elb,P.hand))}</g>`
        +el('f-tor',P=>seg(P.hip,P.sho))+(c('chest')?el('f-strip',up(-4)):'')+(c('back')?el('f-strip',up(4)):'')
        +el('f-head',P=>disc(P.head,9.5))
        +el('f-th'+c('thigh'),P=>seg(P.hip,P.knee))+el('f-sh'+c('shin'),P=>seg(P.knee,P.foot))+el('f-foot',P=>seg(P.foot,P.toe))
        +(c('glute')?el('f-joint f-on',P=>disc(P.hip,7)):'')
        +(back?'':load())
        +el('f-ua'+c('ua'),P=>seg(P.sho,P.elb))+el('f-fa'+c('fa'),P=>seg(P.elb,P.hand))
        +(c('sho')?el('f-joint f-on',P=>disc(P.sho,6)):'');
    }
    return `<svg class="fig" viewBox="${demo?'0 -34 200 176':f.tall?'14 -34 172 172':'32 0 140 140'}" aria-hidden="true">${g}</svg>`;
  }
  return{keyFor,svg,keys:Object.keys(F)};
})();
