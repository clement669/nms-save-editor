/* Règles d'assemblage des corvettes, sans affichage. CV vient de corvette.json, tiré des fichiers du jeu :
   n = noms des prises, r = orientations, s = [prises, cellules occupées], o = pièce → [prises, module installé, pièce symétrique], k = catalogue, i = habitacle → où s'y posent fenêtres, meubles muraux et escaliers, base = petite corvette de départ.
   Deux pièces tiennent ensemble quand la sortie de l'une et l'entrée de même nom de l'autre se touchent, dans le même sens. */
/* NMSE: these rules are read from the game's placement scenes, not guessed. They hold on the six corvettes I could check:
   every part ends up in one connected set, and no socket is ever used twice. */
let CV=null;
async function chargerCorvette(){if(!CV)CV=await fetch('corvette.json').then(r=>r.json())}
const croix=(u,a)=>[u[1]*a[2]-u[2]*a[1],u[2]*a[0]-u[0]*a[2],u[0]*a[1]-u[1]*a[0]];
/* Matrice 3 × 4 d'une pièce : p = position, u = haut, a = avant. */
const matrice=({p,u,a})=>{const r=croix(u,a);return[r[0],u[0],a[0],p[0],r[1],u[1],a[1],p[1],r[2],u[2],a[2],p[2]]};
const produit=(a,b)=>[0,4,8].flatMap(i=>[0,1,2,3].map(j=>a[i]*b[j]+a[i+1]*b[4+j]+a[i+2]*b[8+j]+(j===3?a[i+3]:0)));
const point=(m,[x,y,z])=>[0,4,8].map(i=>m[i]*x+m[i+1]*y+m[i+2]*z+m[i+3]);
/* L'inverse d'une matrice sans agrandissement. */
const inverse=m=>{const r=[m[0],m[4],m[8],m[1],m[5],m[9],m[2],m[6],m[10]],t=[0,3,6].map(i=>-(r[i]*m[3]+r[i+1]*m[7]+r[i+2]*m[11]));return[r[0],r[1],r[2],t[0],r[3],r[4],r[5],t[1],r[6],r[7],r[8],t[2]]};
const net=x=>{const r=Math.round(x),q=Math.abs(x-r)<2e-3?r:Math.round(x*2)/2;return(Math.abs(x-q)<2e-3?q:Math.round(x*1e4)/1e4)+0};
const poser=(m,x)=>{const n=produit(m,matrice(x));return{...x,p:[net(n[3]),net(n[7]),net(n[11])],u:[net(n[1]),net(n[5]),net(n[9])],a:[net(n[2]),net(n[6]),net(n[10])]}};
const ident=[1,0,0,0,0,1,0,0,0,0,1,0],lieuP=q=>q.map(x=>Math.round(x*4)+0).join();
const connue=x=>!!CV.o[x.id];
/* Les prises d'une pièce, là où elle est posée. */
function prises(x){
  const o=CV.o[x.id];if(!o)return[];const m=matrice(x);
  return CV.s[o[0]][0].map(([n,s,a,b,c,r])=>{const R=CV.r[r],w=produit(m,[R[0],R[1],R[2],a,R[3],R[4],R[5],b,R[6],R[7],R[8],c]),t=[w[3],w[7],w[11]];
    return{n,s,t,w,cle:n+'|'+lieuP(t)+'|'+[0,1,2,4,5,6,8,9,10].map(i=>Math.round(w[i])+0).join('')}});
}
const cellules=x=>{const o=CV.o[x.id];if(!o)return[];const m=matrice(x);return CV.s[o[0]][1].map(c=>point(m,c).map(v=>Math.round(v/1.5)+0).join())};
/* L'état d'un assemblage : entrées et sorties par endroit, cellules occupées, voisins de chaque pièce. */
function reseau(P){
  const E=new Map,O=new Map,C=new Map,V=P.map(()=>new Set),T=P.map(prises),add=(M,k,i)=>M.has(k)?M.get(k).push(i):M.set(k,[i]);
  P.forEach((x,i)=>{for(const t of T[i])add(t.s?O:E,t.cle,i);for(const c of cellules(x))add(C,c,i)});
  for(const [k,l] of E)for(const i of l)for(const j of O.get(k)||[])if(i!==j){V[i].add(j);V[j].add(i)}
  return{E,O,C,V,T};
}
const TRAIN=/^B_(LND|LAN)_/,racine=P=>{const o=P.findIndex(x=>TRAIN.test(x.id)&&x.p.every(v=>Math.abs(v)<.1));return o>=0?o:P.findIndex(x=>/^B_COK/.test(x.id))};
/* Les pièces encore reliées au train d'origine quand on retire celles de « sans ». */
function reliees(P,R,sans=new Set){const r=racine(P),vu=new Set;if(r<0||sans.has(r))return vu;const f=[r];vu.add(r);while(f.length)for(const j of R.V[f.pop()])if(!vu.has(j)&&!sans.has(j)){vu.add(j);f.push(j)}return vu}
/* Ce qui est rangé à l'intérieur (meubles, cloisons, escaliers…) suit la pièce habitable qui le contient. */
const dedans=x=>!connue(x)&&x.id!=='U_PARAGON'||/^B_(WALL|STAIRS)/.test(x.id);
function contenu(P,G){
  const V=P.flatMap((x,i)=>{const o=CV.o[x.id],m=matrice(x);return o?CV.s[o[0]][1].map(c=>[i,point(m,c)]):[]}),g=new Set(G);
  const ou=q=>V.find(([,c])=>Math.abs(q[0]-c[0])<=3&&Math.abs(q[1]-c[1])<=1.5&&Math.abs(q[2]-c[2])<=3)?.[0];
  // d'abord juste devant l'objet (une cloison regarde l'intérieur), sinon ce sur quoi il est posé
  return P.flatMap((x,i)=>{if(!dedans(x))return[];const q=(a,u)=>x.p.map((v,k)=>v+x.a[k]*a+x.u[k]*u),h=ou(q(.6,.6))??ou(q(0,-.6))??ou(q(-.6,0));return g.has(h)?[i]:[]});
}
/* ---- Aménagement intérieur ----
   Fenêtres (F), meubles muraux (M) et escaliers (S) n'ont pas de prise comme les autres pièces : ils se posent sur une paroi ou au sol d'un habitacle.
   Un meuble ne va que sur les parois gauche et droite, une fenêtre sur toutes celles qui donnent dehors, un escalier sous un autre habitacle. */
/* NMSE: same source, the Int*_In and StairsT*_In sockets of the room scenes. Checked on a furnished corvette: every piece sits on one of them. */
const genreI=id=>/^B_WALL_WIND/.test(id)?'F':/^B_WALL_/.test(id)?'M':/^B_STAIRS/.test(id)?'S':'';
/* Chaque porte-bagages ouvre un coffre précis : le jeu n'en accepte qu'un de chaque par corvette. */
const unique=id=>/^B_WALL_CARG/.test(id),coffreC=id=>+id.at(-1);
const paroi=(p,a)=>lieuP(p)+'|'+a.map(v=>Math.round(v)+0).join();
/* Les endroits libres pour ce genre d'aménagement : position au ras du sol et orientation, face vers l'intérieur. */
function logis(P,genre){
  const pris=new Set,occupe=new Set(P.flatMap(cellules)),haut=new Set,L=[],cel=(p,a,k)=>p.map((v,i)=>Math.round((v+a[i]*k+(i===1?1.5:0))/1.5)+0).join();
  for(const x of P){const g=genreI(x.id);if(g)pris.add(g==='S'?lieuP(x.p):paroi(x.p,x.a))}
  for(const x of P){const l=CV.i[x.id];if(!l)continue;const m=matrice(x);
    for(const [k,a,b,c,r] of l){const R=CV.r[r],w=produit(m,[R[0],R[1],R[2],a,R[3],R[4],R[5],b,R[6],R[7],R[8],c]).map(net);
      if(k==='S')haut.add(lieuP([w[3],w[7],w[11]]));if(k===(genre==='S'?'S':'E')||k==='N'&&genre==='F')L.push(w)}}
  return L.filter(w=>{const p=[w[3],w[7],w[11]],a=[w[2],w[6],w[10]];
    if(genre==='S'){const y=d=>lieuP([p[0],p[1]+d,p[2]]);return haut.has(y(3))&&![-3,0,3].some(d=>pris.has(y(d)))}
    return!pris.has(paroi(p,a))&&!(genre==='F'&&occupe.has(cel(p,a,-3)))});
}
const libresI=P=>{const M={};return x=>{const g=genreI(x.id);M[g]??=new Set(logis(P,g).map(w=>paroi([w[3],w[7],w[11]],[w[2],w[6],w[10]])));return M[g].has(paroi(x.p,x.a))}};
function placesI(P,G,v){
  const o=G.find(x=>genreI(x.id));if(!o)return[];const inv=inverse(matrice(o)),libre=libresI(P),g=genreI(o.id);
  return logis(P,g).flatMap(w=>{const m=produit(w,inv).map(net),N=G.map(x=>poser(m,x));if(!N.every(x=>!genreI(x.id)||libre(x)))return[];
    const k=g==='F'?-1:g==='M'?1:0;return[{v,m,N,t:[w[3],w[7]+1.5,w[11]],n:[w[2]*k,0,w[10]*k]}]});
}
/* L'habitacle qui porte cette fenêtre ou ce meuble, ou -1. */
const hoteI=(P,x)=>P.findIndex(y=>{const l=CV.i[y.id];if(!l)return false;const m=matrice(y);return l.some(([k,a,b,c])=>k!=='S'&&lieuP(point(m,[a,b,c]))===lieuP(x.p))&&contient(y,x)});
/* Une paroi commune à deux habitacles : c'est celui vers lequel regarde l'objet qui le porte. */
const contient=(y,x)=>{const m=matrice(y),q=x.p.map((v,i)=>v+x.a[i]*1.5+(i===1?1.5:0));return CV.s[CV.o[y.id][0]][1].some(c=>point(m,c).every((v,i)=>Math.abs(v-q[i])<3.1))};
/* Un escalier sans habitacle au-dessus ne mène plus nulle part. */
const escaliersPerdus=P=>{const h=new Set(P.flatMap(x=>{const m=matrice(x);return(CV.i[x.id]||[]).filter(l=>l[0]==='S').map(l=>lieuP(point(m,l.slice(1,4))))}));return P.filter(x=>genreI(x.id)==='S'&&!h.has(lieuP([x.p[0],x.p[1]+3,x.p[2]])))};
/* D'un groupe, ce qui peut bouger ensemble : l'aménagement d'une pièce qui reste ne suit pas. */
const ensemble=(P,G)=>{const pieces=G.filter(i=>connue(P[i]));if(!pieces.length)return G;const c=new Set(contenu(P,pieces));return G.filter(i=>!dedans(P[i])||c.has(i))};
/* Les niveaux où l'on marche, du plus bas au plus haut. */
const niveaux=P=>[...new Set(P.filter(x=>CV.i[x.id]).map(x=>net(Math.round(x.p[1]*4)/4)))].sort((a,b)=>a-b);
/* Les plantes posées sur un mur végétal partent avec lui. */
const PLANTES=[[-.68,.31,1.02],[.68,.31,1.02]];
const plantees=(P,G)=>G.filter(i=>P[i].id==='B_WALL_PLAN0').flatMap(i=>{const m=matrice(P[i]);return PLANTES.flatMap(q=>{const t=point(m,q);return P.flatMap((x,j)=>dedans(x)&&!genreI(x.id)&&Math.hypot(...x.p.map((v,k)=>v-t[k]))<.3?[j]:[])})});
/* Une pièce emmène ce qu'elle contient et ce qui ne tenait que par elle. */
function grappe(P,sel){
  const R=reseau(P),G=new Set(sel),tout=reliees(P,R),reste=reliees(P,R,G);
  if(racine(P)>=0&&!G.has(racine(P)))for(const i of tout)if(!reste.has(i))G.add(i);
  for(const i of contenu(P,G))G.add(i);for(const i of plantees(P,[...G]))G.add(i);return[...G].sort((a,b)=>a-b);
}
/* Armes, décorations, boucliers et propulseurs se fixent par leur base sur une autre pièce, jamais l'inverse ni l'un sur l'autre :
   c'est le cas dans toutes les corvettes vérifiées. Le jeu les garde droits dans la sauvegarde et bascule leur modèle contre la paroi. */
const POSEE=/^B_(TUR|DECO|SHL|TRU)_/;
/* Toutes les places possibles d'un groupe de pièces (souvent une seule) contre les autres. variantes = plusieurs groupes au choix. */
function places(P,variantes){
  const R=reseau(P),par=new Map,L=[],vus=new Set;
  P.forEach((x,i)=>POSEE.test(x.id)||R.T[i].forEach(t=>{if(!t.s&&R.O.has(t.cle))return;const k=t.n+'|'+t.s;par.has(k)?par.get(k).push(t):par.set(k,[t])}));
  variantes.forEach((G,v)=>{
    if(!G.some(connue))return L.push(...placesI(P,G,v));
    const S=G.flatMap(x=>prises(x).filter(t=>t.s||!POSEE.test(x.id))),I=new Map;for(const s of S){const inv=inverse(s.w);for(const t of par.get(s.n+'|'+(1-s.s))||[]){
      const m=produit(t.w,inv).map(net);if(m[5]<.9)continue; // le jeu garde toujours les pièces debout
      const k=v+'|'+m.join();if(vus.has(k))continue;vus.add(k);const N=G.map(x=>poser(m,x));if(tient(P,R,N))L.push({v,m,N,t:t.t,n:normale(t)})}}
  });
  return L;
}
const NORM={N:[0,0,-1],S:[0,0,1],E:[1,0,0],W:[-1,0,0],T:[0,1,0],B:[0,-1,0]};
/* Vers où regarde une entrée libre : la nouvelle pièce ira de ce côté. Une sortie porte le nom de la face d'en face. */
const normale=t=>{const n=NORM[CV.n[t.n].at(-1)]||[0,1,0],s=t.s?-1:1;return[0,4,8].map(i=>s*(t.w[i]*n[0]+t.w[i+1]*n[1]+t.w[i+2]*n[2]))};
/* Un groupe posé ne doit ni chevaucher une pièce, ni prendre une accroche déjà utilisée, ni passer sous le sol. */
function tient(P,R,N){
  const C=new Set,pris=new Map;
  for(const x of N){if(x.p[1]<-.05)return false;for(const c of cellules(x)){if(R.C.has(c)||C.has(c))return false;C.add(c)}}
  const T=N.map(prises);
  for(const l of T)for(const t of l)if(t.s&&R.E.has(t.cle)){if(R.O.has(t.cle)&&R.O.get(t.cle).some(i=>!R.E.get(t.cle).includes(i)))return false;pris.set(t.cle,(pris.get(t.cle)||0)+1)}
  for(const l of T)for(const t of l)if(!t.s&&(R.O.get(t.cle)||[]).length>1)return false;
  return[...pris.values()].every(n=>n<2);
}
/* La même pièce de l'autre côté du vaisseau, ou null si le jeu n'en a pas. */
function symetrique(x){const o=CV.o[x.id];if(o?o[2]===1:!genreI(x.id)||unique(x.id))return null;return{...x,id:o?.[2]||x.id,p:[-x.p[0]+0,x.p[1],x.p[2]],u:[-x.u[0]+0,x.u[1],x.u[2]],a:[-x.a[0]+0,x.a[1],x.a[2]]}}

/* ---- Ce que le jeu demande ---- */
const REQUIS=[['Cockpit',/^B_COK_/],['Habitacles',/^B_HAB1?_/],['Accès',/^B_ALK_/],['Trains d’atterrissage',/^B_(LND|LAN)_|^B_WNG_B(_R)?$/],['Moteurs',/^B_TRU_|^B_WNG_[ACDFHLNPSWXY](_|$)/],['Réacteurs',/^B_GEN_/],['Armes',/^B_TUR_|^B_DECO_I$/]];
/* Le compte du jeu : tout sauf les fenêtres. */
const compte=x=>x.id!=='U_PARAGON'&&genreI(x.id)!=='F';
function verifierCorvette(P){
  const err=[],av=[],R=reseau(P),ok=reliees(P,R),seules=P.flatMap((x,i)=>connue(x)&&!ok.has(i)?[i]:[]);
  for(const [n,re] of REQUIS)if(!P.some(x=>re.test(x.id)))err.push({manque:n});
  if(P.filter(x=>/^B_COK_/.test(x.id)).length>1)err.push({cockpits:true});
  if(!P.some(x=>TRAIN.test(x.id)&&x.p.every(v=>Math.abs(v)<.1)))err.push({train:true});
  if(seules.length)err.push({seules});
  const n=P.filter(compte).length;if(n>100)av.push({nombre:n});
  return{err,av};
}

/* ---- Modules installés par les pièces ---- */
const ARMES={CV_SGUN:'SHIPGUN1',CV_SROC:'SHIPROCKETS',CV_SSHOT:'SHIPSHOTGUN',CV_SLASR:'SHIPLAS1',CV_SMINI:'SHIPMINIGUN',CV_SBLOB:'SHIPPLASMA'};
const familleCV=m=>m.replace(/\d$/,'');
/* Le jeu retient les trois premières pièces de chaque famille, dans l'ordre de la liste (vérifié sur une vraie corvette : soute et propulsion). */
const plafond=f=>f==='CV_TRACT'?1:3;
function modulesDe(P){const f={};for(const x of P){const m=CV.o[x.id]?.[1];if(!m)continue;const l=f[familleCV(m)]??=[];if(l.length<plafond(familleCV(m)))l.push(m)}return f}
/* Les réseaux du jeu, avec ses mots. Un réseau est à sa limite quand il compte déjà tous ses modules : une pièce de plus n'est que décorative. */
const RESEAUX={CV_PULSE:'moteurs principaux',CV_LAUN:'systèmes de décollage',CV_HYP:'noyau de distorsion',CV_S_SHL:'système de blindage',CV_FIT:'systèmes de contrôle de vol',CV_SCI:'systèmes de navigation',CV_TRA:'systèmes de défense',CV_INV:'systèmes de cargaison',CV_TRACT:'système de récupération de matériaux',CV_SGUN:'réseau de canons à photons',CV_SLASR:'réseau de défenses laser',CV_SSHOT:'réseau d’éjecteurs à positrons',CV_SMINI:'réseau d’accélérateurs d’infra-couteau',CV_SBLOB:'réseau de défenses cyclotron',CV_SROC:'batteries de fusées'};
const aLaLimite=(m,M)=>!!m&&(M[familleCV(m)]?.length||0)>=plafond(familleCV(m));

/* ---- Ce que les modules apportent ----
   Le plus petit et le plus grand bonus de chaque module, lus dans la table du jeu. La valeur exacte vient d'un tirage
   propre à chaque module : on montre donc le milieu, comme une estimation.
   v turbo, m manœuvrabilité, h années-lumière, b bouclier, d économie au décollage, s cases de soute. */
const APPORTS={CV_PULSE2:{v:[10,15],m:[1,12]},CV_PULSE3:{v:[10,20],m:[5,16]},CV_LAUN2:{v:[2,5],d:[10,15]},CV_LAUN3:{v:[5,8],d:[15,20]},
  CV_FIT1:{v:[1,10],m:[1,7.5]},CV_FIT2:{v:[10,15],m:[1,12]},CV_FIT3:{v:[10,20],m:[5,16]},CV_FIT4:{v:[10,25],m:[5,18]},
  CV_HYP2:{h:[115,165]},CV_HYP3:{h:[165,220]},CV_S_SHL2:{b:[5,10]},CV_S_SHL3:{b:[10,20]},CV_TRA1:{b:[5,10]},CV_TRA2:{b:[5,10]},CV_TRA3:{b:[10,20]},CV_TRA4:{b:[20,20]},
  CV_SCI1:{d:[5,10]},CV_SCI2:{d:[10,15]},CV_SCI3:{d:[15,20]},CV_SCI4:{d:[20,20]},CV_INV1:{s:[1,1]},CV_INV2:{s:[3,3]},CV_INV3:{s:[6,6]},CV_INV4:{s:[8,8]}};
const CARACT=[['v','Turbo'],['m','Manœuvrabilité'],['b','Puissance du bouclier'],['h','Portée hyperpropulsion'],['d','Coût de lancement'],['s','Soute'],['a','Systèmes d’armement']];
function bilanC(M){
  const t={v:0,m:0,b:0,h:0,d:0,s:0,a:0};let reste=1;
  for(const [f,l] of Object.entries(M)){if(ARMES[f])t.a+=l.length;
    for(const m of l)for(const [k,[a,b]] of Object.entries(APPORTS[m]||{}))k==='d'?reste*=1-(a+b)/200:t[k]+=(a+b)/2}
  t.d=100*(1-reste);return t;
}
/* Le mieux que les pièces du jeu permettent : le meilleur module de chaque famille, autant de fois qu'il compte. */
let sommetCV=null;
function sommetC(){if(sommetCV)return sommetCV;const f={};for(const [,m] of Object.values(CV.o))if(m&&(!f[familleCV(m)]||m>f[familleCV(m)]))f[familleCV(m)]=m;
  return sommetCV=bilanC(Object.fromEntries(Object.entries(f).map(([k,m])=>[k,Array(plafond(k)).fill(m)])))}
/* Met en tête de liste, pour chaque famille, les pièces de meilleur rang. Rien d'autre ne bouge. */
function meilleursDabord(P){
  const f={};P.forEach((x,i)=>{const m=CV.o[x.id]?.[1];if(m)(f[familleCV(m)]??=[]).push(i)});const N=[...P];
  for(const l of Object.values(f)){const t=[...l].sort((a,b)=>CV.o[P[b].id][1].at(-1)-CV.o[P[a].id][1].at(-1)||a-b);l.forEach((i,k)=>N[i]=P[t[k]])}
  return N;
}
/* Accorde les technologies du vaisseau aux pièces. Seules les familles qui changent sont touchées. Rend le nombre de modules sans place. */
function accorder(avant,apres,v,origine){
  const A=modulesDe(avant),B=modulesDe(apres);let sans=0;
  const mettre=id=>{const rendu=origine?.a.findIndex(s=>s&&s.id===id&&!v.a.some(x=>x&&x.de===s.de))??-1;let k=rendu>=0&&!v.a[rendu]&&v.on[rendu]?rendu:v.a.findIndex((s,i)=>!s&&v.on[i]);if(k<0)return sans++;v.a[k]=rendu>=0?{...origine.a[rendu]}:{...neuf(id),auto:true}};
  for(const f of new Set([...Object.keys(A),...Object.keys(B)])){const a=A[f]||[],b=B[f]||[];if([...a].sort()+''===[...b].sort()+'')continue;
    const veut=[...b];v.a.forEach((s,i)=>{if(!s||!s.id.startsWith('CV_')||familleCV(s.id)!==f)return;const k=veut.indexOf(s.id);k<0?v.a[i]=null:veut.splice(k,1)});
    const arme=ARMES[f];if(arme){const k=v.a.findIndex(s=>s?.id===arme);if(b.length&&k<0)mettre(arme);else if(!b.length&&k>=0)v.a[k]=null}
    veut.forEach(mettre)}
  return sans;
}
