/* Placement des technologies : regrouper une même famille et viser les cases surchargées.
   Le calcul est une estimation, pas la formule exacte du jeu. */
/* NMSE: this file knows nothing about the page or the save, so it stands on its own.
   Give ranger() an inventory and a list of technologies, it returns the layout. It would port to C# without much trouble. */
const FA={};function preparerFamilles(){for(const g in DON.familles){const f=DON.familles[g];[...f.core,...f.unit].forEach(i=>FA[i]=g);if(f.mod)for(const r of '01234X')FA[f.mod+r]=g}}
const RNG={C:1,B:2,A:3,S:4,X:'X'},famille=id=>FA[id]||obj(id)[7]||'',divers=g=>!g||/misc$/.test(g),couleur=id=>{const g=famille(id);return divers(g)?'':DON.familles[g]?.c||DON.couleurs[g]||''};
const SEUL=new Set(['UT_SHIPDRIFT','LASER_XO']); // jamais ajoutés d'office
const DECOL=['LAUNCHER','LAUNCHER_SPEC'];
const neuf=(id,q)=>({id,q:q??null,max:q??0});
const PRIO={ship:{mix:{gun:3,shield:2.4,pulse:2.6,hyper:2,mini:2},war:{gun:4,mini:4,plasma:3,shield:3,pulse:1.5},far:{hyper:4.5,pulse:3,launch:2}},tool:{mix:{wlaser:3,wscan:2.4,wbolt:3},war:{wcannon:4,wsmg:3.4,wlaser:1.5},far:{wscan:4,wlaser:3}}};
const KITS={ship:{mix:[['gun','shield','pulse','hyper','launch','mini'],[]],war:[['gun','mini','plasma','shield','pulse'],['launch','hyper']],far:[['hyper','pulse','launch','shield'],['gun']]},tool:{mix:[['wlaser','wscan','wbolt'],[]],war:[['wcannon','wsmg'],['wlaser','wscan']],far:[['wscan','wlaser'],['wbolt']]}};
const DIVERS={ship:['SHIP_TELEPORT','SHIPSCAN_ECON'],tool:['SCANBINOC1','TERRAINEDITOR']};
const voisins=(w,n)=>Array.from({length:n},(_,i)=>[i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w].filter(j=>j>=0&&j<n));

function ranger(v,items,p){
  const n=v.a.length,NB=voisins(v.w,n),E=v.on.flatMap((x,i)=>x?[i]:[]),L=E.length,a=Array(n).fill(null);
  items.forEach((x,k)=>a[E[k]]=x);const F=new Map(items.map(x=>[x,famille(x.id)]));
  const val=i=>{const x=a[i];if(!x)return 0;const g=F.get(x);let s=-(i%v.w+(i/v.w|0)*2)*.012;if(!divers(g))for(const j of NB[i])if(a[j]&&F.get(a[j])===g)s+=2;if(v.sup[i])s+=(p[g]||0)*(obj(x.id)[2]?1.3:1);return s};
  // Les voisins comptent en double dans val : seule la différence avant et après l'échange est utilisée.
  let seed=7,cur=0,top=0,b=a.slice();const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let k=0,M=90000;k<M;k++){
    const T=2.2*(1-k/M)**2+.02,i=E[rnd()*L|0],j=E[rnd()*L|0];if(i===j||(!a[i]&&!a[j]))continue;
    const av=val(i)+val(j);[a[i],a[j]]=[a[j],a[i]];const d=val(i)+val(j)-av;
    if(d>=0||rnd()<Math.exp(d/T)){cur+=d;if(cur>top+1e-9){top=cur;b=a.slice()}}else[a[i],a[j]]=[a[j],a[i]];
  }
  return b;
}
/* Équipement conseillé : reprend d'abord ce qui est installé, ajoute ce qui manque, et garde le reste tant qu'il y a la place. */
function equiper(l,v,but){
  const reste=v.a.filter(Boolean),pris=[],prendre=id=>{const k=reste.findIndex(s=>s.id===id);pris.push(k<0?neuf(id):reste.splice(k,1)[0])};
  const [tout,leger]=KITS[l.k][but];
  for(const g of [...tout,...leger]){
    const f=DON.familles[g],core=g==='launch'?(DECOL.find(i=>reste.some(s=>s.id===i))||'LAUNCHER'):f.core[0];prendre(core);
    if(!leger.includes(g))f.unit.filter(i=>!SEUL.has(i)).forEach(prendre);
    // Trois modules par famille : un module X déjà installé est gardé, son effet peut dépasser celui d'un S.
    if(f.mod)for(let k=0;k<3;k++)prendre(reste.some(s=>s.id===f.mod+'X')?f.mod+'X':f.mod+4);
  }
  DIVERS[l.k].forEach(prendre);
  const mods=new Set([...tout,...leger].map(g=>DON.familles[g].mod).filter(Boolean)),place=v.on.filter(Boolean).length;
  if(pris.length>place)return{manque:pris.length,place};
  const retire=[],garde=reste.filter(s=>{const non=mods.has(s.id.slice(0,-1))||DECOL.includes(s.id);if(non)retire.push(s);return!non});
  while(pris.length+garde.length>place)retire.push(garde.pop());
  return{a:ranger(v,[...pris,...garde],PRIO[l.k][but]),retire};
}
/* Meilleur groupe de cases libres pour une technologie et ses modules. */
function groupe(v,liste){
  const n=v.a.length,NB=voisins(v.w,n),g=famille(liste[0].id),libre=i=>!v.a[i]&&v.on[i],pareil=j=>v.a[j]&&!divers(g)&&famille(v.a[j].id)===g;let top=null,ts=-1e9;
  for(let st=0;st<n;st++)if(libre(st)){const c=[st];
    while(c.length<liste.length){let bi=-1,bv=-1e9;for(const i of new Set(c.flatMap(x=>NB[x])))if(libre(i)&&!c.includes(i)){const q=NB[i].filter(j=>c.includes(j)).length+(v.sup[i]?1.6:0);if(q>bv){bv=q;bi=i}}if(bi<0)break;c.push(bi)}
    if(c.length<liste.length)continue;let q=-st*.01;for(const i of c)q+=NB[i].filter(j=>c.includes(j)||pareil(j)).length+(v.sup[i]?2:0);if(q>ts){ts=q;top=c}}
  return top&&top.sort((x,y)=>v.sup[x]-v.sup[y]);
}

/* ---- Optimiser et Overdrive : pour tous les équipements ---- */
/* Une famille : c = technologies de base, u = leurs améliorations, m = modules à rang, o = accessoires sans amélioration. */
const kitVaisseau=(R={})=>[...['shield','pulse','hyper','launch','gun','mini','plasma','laser','shot','rocket'].map(g=>{const f=DON.familles[g];return{c:[R[g]||f.core[0]],u:f.unit,m:f.mod?[f.mod]:[]}}),{o:DON.familles.misc.core}];
const kitOutil=()=>[...['wlaser','wscan','wbolt','wcannon','wsmg','wrail','wshot','wgren','wtgren'].map(g=>{const f=DON.familles[g];return{c:f.core,u:f.unit,m:f.mod?[f.mod]:[]}}),{o:DON.familles.wmisc.core}];
const AUTRES={
  Suit:[{c:['ENERGY'],u:['UT_ENERGY','UT_WATERENERGY'],m:['UP_ENGY']},{c:['JET1'],u:['UT_JET','UT_JUMP','UT_MIDAIR','UT_WATERJET'],m:['UP_JET']},{c:['PROTECT'],u:['UT_PROTECT','UT_HOT','UT_COLD','UT_TOX','UT_RAD','UT_WATER'],m:['UP_SHLD','UP_HOT','UP_COLD','UP_TOX','UP_RAD','UP_UNW']},{o:['SUIT_REFINER','POWERGLOVE','UT_TRANSLATE1','UT_TRANSLATE2','UT_TRANSLATE3','FOOD_UNIT','SUMMON_SUIT','SUIT_ROCKET','FISH_SKIFF']}],
  Freighter:[{c:['F_HYPERDRIVE'],u:['F_HDRIVEBOOST1','F_HDRIVEBOOST2','F_HDRIVEBOOST3','F_HACCESS1','F_HACCESS2','F_HACCESS3','F_HACCESS4'],m:['UP_FRHYP']},{c:[],u:[],m:['UP_FRSPE','UP_FRFUE','UP_FRCOM','UP_FREXP','UP_FRMIN','UP_FRTRA']},{o:['F_TELEPORT','F_SCANNER','F_MEGAWARP']}],
  Mech:[{c:['MECH_ENGINE'],u:['MECH_FUEL'],m:['UP_MCENG']},{c:['MECH_BOOST'],u:[],m:[]},{c:['MECH_LASER'],u:['MECH_LASER1'],m:['UP_MCLAS']},{c:['MECH_GUN'],u:[],m:['UP_MCGUN']},{o:['MECH_SCAN','MECH_PROT','MECH_MINER','MECH_PILOT','EXO_RECHARGE']}],
  Submarine:[{c:['SUB_ENGINE'],u:['SUB_RECHARGE'],m:['UP_EXSUB']},{c:['SUB_GUN'],u:[],m:['UP_SUGUN']},{o:['SUB_LASER','SUB_BINOCS']}],
  Exocraft:[{c:['VEHICLE_ENGINE'],u:['EXO_RECHARGE'],m:['UP_EXENG']},{c:['VEHICLE_BOOST'],u:[],m:['UP_BOOST']},{c:['VEHICLE_SCAN'],u:['VEHICLE_SCAN1','VEHICLE_SCAN2'],m:[]},{c:['VEHICLE_LASER'],u:['VEHICLE_LASER1'],m:['UP_EXLAS']},{c:['VEHICLE_GUN'],u:[],m:['UP_EXGUN']},{o:['EXO_PROT_HOT','EXO_PROT_COLD','EXO_PROT_TOX','EXO_PROT_RAD','EXO_REFINER','EXO_PLOUGH']}],
  AlienShip:[['SHIPJUMP_ALIEN','UA_PULSE'],['SHIELD_ALIEN','UA_S_SHL'],['WARP_ALIEN','UA_HYP'],['LAUNCHER_ALIEN','UA_LAUN'],['SHIPGUN_ALIEN','UA_SGUN'],['SHIPLAS_ALIEN','UA_SLASR']].map(([c,m])=>({c:[c],u:[],m:[m]})).concat({o:['CHARGER_ALIEN','CARGO_S_ALIEN','SHIPSCAN_ALIEN','WATERLAND_ALIEN','TELEPORT_ALIEN']})
};
const ROBOT={pulse:'SHIPJUMP_ROBO',launch:'LAUNCHER_ROBO',hyper:'HYPERDRIVE_ROBO',shield:'SHIPSHIELD_ROBO',gun:'SHIPGUN_ROBO'};
/* Ce qui peut s'installer ici. Rien pour les corvettes, dont les technologies viennent des pièces, ni pour un modèle inconnu. */
function kitDe(l,v){
  if(!v.t||['Corvette','Modèle inconnu'].includes(l.sous))return null;
  const k=l.k==='tool'?kitOutil():v.cats.includes('RobotShip')?kitVaisseau(ROBOT):v.cats.includes('Ship')?kitVaisseau():AUTRES[Object.keys(AUTRES).find(c=>v.cats.includes(c))];
  const va=id=>CAT[id]&&v.cats.includes(CAT[id][6])&&!SEUL.has(id)&&id!=='GRAVITYGUN';
  return k&&k.map(f=>f.o?{o:f.o.filter(va)}:{c:f.c.filter(va),u:f.u.filter(va),m:f.m.filter(m=>va(sommet(m)))});
}
const moduleDe=id=>obj(id)[2]?id.slice(0,-1):'',sommet=m=>['4','3','2','1'].map(r=>m+r).find(i=>CAT[i]?.[2])||m+'X';
/* NMSE: "Optimiser" keeps what the player installed and improves it; "Overdrive" below installs everything that fits. */
/* Chaque module passe au meilleur rang. Un module S ou X est gardé tel quel, avec ses effets. Ceux d'une corvette aussi (CV_) : leur rang vient de la pièce qui les apporte. Au-delà de trois par famille, le jeu les bloquerait tous. */
function ameliorer(items){
  const retire=[],n={};let mieux=0;
  const l=items.map(s=>{const m=moduleDe(s.id),r=obj(s.id)[2];if(!m||r==='S'||r==='X'||s.abime||s.id.startsWith('CV_'))return s;const b=sommet(m);if(b===s.id||!CAT[b])return s;mieux++;return neuf(b)});
  const tri=l.filter(s=>moduleDe(s.id)).sort((a,b)=>(a.de==null)-(b.de==null)),trop=new Set;for(const s of tri){const m=moduleDe(s.id);if((n[m]=(n[m]||0)+1)>3)trop.add(s)}
  return{l:l.filter(s=>!trop.has(s)||(retire.push(s),false)),retire,mieux};
}
/* Ce qui manque aux technologies déjà installées : leurs améliorations, puis de quoi avoir trois modules. */
function conseils(l,v,items){
  const a=id=>items.some(s=>s.id===id),r=[];
  for(const f of kitDe(l,v)||[]){if(f.o||f.c.length&&!f.c.some(a)&&!(f.c[0]==='LAUNCHER'&&a('LAUNCHER_SPEC')))continue;
    f.u.filter(i=>!a(i)).forEach(i=>r.push(i));for(const m of f.m)if(f.c.length||items.some(s=>moduleDe(s.id)===m))for(let k=items.filter(s=>moduleDe(s.id)===m).length;k<3;k++)r.push(sommet(m))}
  return r;
}
const poids=(l,items)=>{const p={};items.forEach(s=>p[famille(s.id)]=PRIO[l.k]?.mix[famille(s.id)]||1);return p},ouvertes=v=>v.on.filter(Boolean).length;
function optimiser(l,v,plus=[]){
  const {l:garde,retire,mieux}=ameliorer(v.a.filter(Boolean)),place=ouvertes(v),tout=[...garde,...plus.map(i=>neuf(i))];
  if(tout.length>place)return{manque:tout.length,place};
  return{a:ranger(v,tout,poids(l,tout)),retire,mieux,idees:plus.length?[]:conseils(l,v,garde),libre:place-garde.length};
}
function elargir(v,[w,h]){
  const m=(k,vide)=>{const n=Array(w*h).fill(vide);v[k].forEach((x,i)=>n[(i/v.w|0)*w+i%v.w]=x);return n},a=m('a',null),on=m('on',true),sup=m('sup',false);return Object.assign(v,{w,h,a,on,sup});
}
/* Tout ce qui peut s'installer, au meilleur rang, dans un inventaire entièrement ouvert. */
function overdrive(l,v0,taille){
  const v=structuredClone(v0);if(taille)elargir(v,taille);v.on.fill(true);
  const {l:reste,retire,mieux}=ameliorer(v.a.filter(Boolean)),pris=[],K=kitDe(l,v),place=v.a.length,avant=v0.a.filter(Boolean).length;let sans=0;
  const prendre=id=>{const k=reste.findIndex(s=>s.id===id);if(k<0&&pris.length>=place)return sans++;pris.push(k<0?neuf(id):reste.splice(k,1)[0])};
  for(const f of K.filter(f=>!f.o)){f.c.forEach(c=>prendre(c==='LAUNCHER'&&reste.some(s=>s.id==='LAUNCHER_SPEC')?'LAUNCHER_SPEC':c));f.u.forEach(prendre);
    for(const m of f.m)for(let k=0;k<3;k++)prendre(reste.find(s=>moduleDe(s.id)===m)?.id||sommet(m))}
  for(const f of K)if(f.o)f.o.forEach(prendre);
  for(const s of reste)(DECOL.includes(s.id)&&pris.some(x=>DECOL.includes(x.id)))?retire.push(s):pris.push(s);
  // Pas assez de place : ce qui est ajouté cède d'abord, en partant du moins utile, jamais ce qui était installé.
  for(let k=pris.length-1;k>=0&&pris.length>place;k--)if(pris[k].de==null){pris.splice(k,1);sans++}
  v.a=ranger(v,pris,poids(l,pris));
  return{v,retire,mieux,sans,plus:pris.length-avant+retire.length};
}
