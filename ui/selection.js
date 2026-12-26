/* Déplacer une ou plusieurs cases. Rien ici ne connaît la page : on donne des inventaires et des numéros de cases, qui sont modifiés sur place. */
/* v accepte-t-il de laisser partir s, et w de le recevoir ? */
const accepte=(s,v,w)=>w.t===v.t&&(v.t?w.cats.includes(obj(s.id)[6]):!s.abime&&s.q!=null&&!!CAT[s.id]);
/* Envoie les cases idx de v vers w. partis = les objets partis en entier, coupes = les cases dont une partie seulement est partie,
   restes = [case, raison] : refus, trois (déjà trois modules), deja (déjà installé), decol (second décollage), place, grande (pile trop grande). */
function transferer(v,w,idx){
  const r={partis:[],coupes:[],restes:[]},non=(i,p)=>{r.restes.push([i,p])};
  // Un objet venu d'un autre inventaire garde son origine, sauf s'il y revient.
  const poser=(i,j)=>{const s=v.a[i];v.a[i]=null;w.a[j]=s;if(s.de!=null){s.dou??=v.ou;if(s.dou===w.ou)delete s.dou}r.partis.push(s)};
  const vont=idx.filter(i=>v.a[i]&&(accepte(v.a[i],v,w)||non(i,'refus')));
  if(v.t){
    const ont=w.a.flatMap(s=>s?[s.id]:[]),G=new Map;
    for(const i of vont){const id=v.a[i].id,m=moduleDe(id);
      if(m&&ont.filter(x=>moduleDe(x)===m).length>=3){non(i,'trois');continue}
      if(!m&&ont.includes(id)){non(i,'deja');continue}
      if(DECOL.includes(id)&&ont.some(x=>DECOL.includes(x))){non(i,'decol');continue}
      ont.push(id);const f=famille(id),g=divers(f)?i:f;G.has(g)?G.get(g).push(i):G.set(g,[i])}
    // Une même famille arrive groupée si la place le permet, la technologie avant ses modules.
    for(const l of G.values()){l.sort((x,y)=>!!moduleDe(v.a[x].id)-!!moduleDe(v.a[y].id));
      const c=groupe(w,l.map(i=>v.a[i]));if(c){l.forEach((i,k)=>poser(i,c[k]));continue}
      for(const i of l){const j=groupe(w,[v.a[i]])?.[0];j==null?non(i,'place'):poser(i,j)}}
    return r;
  }
  for(const i of vont)for(const s=v.a[i],max=pileFixe(s.id)?s.max:maxi(s.id,w.g);;){
    const pile=w.a.find(y=>y&&memePile(y,s)&&!y.abime&&y.q+s.q<=pileMax(y));if(pile){pile.q+=s.q;v.a[i]=null;r.partis.push(s);break}
    const j=w.a.findIndex((y,j)=>!y&&w.on[j]);if(j<0){non(i,'place');break}
    if(s.q<=max){s.max=max;poser(i,j);break}
    if(s.num){non(i,'grande');break}
    // Trop grande pour tenir en une pile là-bas : elle s'y range en plusieurs, tant qu'il y a la place.
    w.a[j]={id:s.id,q:max,max};s.q-=max;if(!r.coupes.includes(i))r.coupes.push(i);
  }
  return r;
}
/* Où arriveraient les cases idx si celle de départ allait sur la case vers, en gardant leur disposition. Rien si l'une sort de la grille ou tombe sur une case fermée. */
function decaler(v,idx,depart,vers){
  const w=v.w,dx=vers%w-depart%w,dy=(vers/w|0)-(depart/w|0),l=idx.map(i=>{const x=i%w+dx,j=i+dy*w+dx;return x>=0&&x<w&&j>=0&&j<v.a.length&&v.on[j]?j:-1});
  return l.includes(-1)?null:l;
}
/* Déplace un groupe dans son inventaire. Les objets qui étaient sur le chemin prennent les cases libérées. Rend les nouvelles places, ou rien si c'est impossible. */
function deplacerLot(v,idx,depart,vers){
  const l=decaler(v,idx,depart,vers);if(!l)return null;
  const pris=new Set(l),dans=new Set(idx),chasses=l.filter(j=>v.a[j]&&!dans.has(j)),libres=idx.filter(i=>!pris.has(i)&&v.on[i]);if(chasses.length>libres.length)return null;
  const s=idx.map(i=>v.a[i]),c=chasses.map(j=>v.a[j]);idx.forEach(i=>v.a[i]=null);l.forEach((j,k)=>v.a[j]=s[k]);c.forEach((x,k)=>v.a[libres[k]]=x);
  return l;
}
