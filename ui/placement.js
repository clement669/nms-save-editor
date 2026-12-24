/* Placement des technologies : regrouper une même famille et viser les cases surchargées.
   Le calcul est une estimation, pas la formule exacte du jeu. */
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
