{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),copy=x=>structuredClone(x);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),mots=q=>norm(q).split(/\s+/).filter(Boolean);
const quand=t=>new Date(t).toLocaleString(LG,{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
const rk=r=>r?`<span class="rk" style="--c:var(--${r==='?'?'Q':r})">${r}</span>`:'',
  /* Rang à montrer : celui d'un module, ou celui que le jeu affiche sur une technologie d'amélioration. Seul x[2] compte pour les règles des modules. */
  rangVu=x=>x[2]||x[3]==='T'&&x[8]||'';
// Icône : un morceau d'une planche de 32 × 32 images. Une planche n'est chargée que si on en a besoin.
window.icone=(ic,c='')=>ic<0?`<span class="ic inc ${c}" aria-hidden="true">?</span>`:`<span class="ic ${c}" style="background-image:url(icones-${ic>>10}.webp);background-position:${(ic&31)/31*100}% ${((ic&1023)>>5)/31*100}%"></span>`;
const RK='CBASX',B={ty:'Fighter',p:[0,0,0],c:'S',pair:true,dest:'',v:'',g:''},K={m:'classic',fam:'rifle',p:['STAFF_HEAD1','STAFF_CORE1','STAFF_POLE1'],g:'',c:'S',to:''};
let parties=[],pid=null,emp='',inf=null,S0=null,S=null,passe=[],futur=[],page='accueil',vu=0,onglet=0,sel=null,plan=null,but='mix',edite=-1,rangs=new Set,genreT='',flt={t:'',r:'',u:''},fresh=new Set,copies='',occupe=false,ask=null;

/* ---- Échanges avec l'éditeur ---- */
const cle=location.hash.slice(1);
async function api(u,corps){
  let r;try{r=await fetch('/api/'+u,{headers:{'X-Cle':cle},...(corps?{method:'POST',body:JSON.stringify(corps)}:{})})}catch{throw Error($t`L’éditeur ne répond plus. Ferme cette fenêtre et relance-le.`)}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Error($m(j.erreur)||$t`L’éditeur a refusé la demande.`);return j;
}
let tm;const dire=(m,ms=5000)=>{$('msg').textContent=m;$('msg').hidden=false;clearTimeout(tm);tm=setTimeout(()=>$('msg').hidden=true,ms)};
const place=p=>Math.ceil(p.numero/2),titrePartie=p=>p.nom||`${$t`Partie`} `+place(p),modifs=()=>S&&S0?changements(S0,S,inf):{ordres:[],texte:[]};

async function lister(){const j=await api('parties');parties=j.parties;copies=j.copies;jeu=j.jeu;libre=j.libre;bandeau();return j}
// Jeu ouvert : l'enregistrement reste bloqué, sauf si le joueur l'autorise pour s'en servir depuis l'écran titre.
let jeu=false,libre=false,redessiner=null;
const alerteJeu=()=>`<b>${$t`No Man’s Sky est ouvert.`}</b> ${libre?$t`Enregistre seulement si tu es sur l’écran titre. Si une partie est en cours, le jeu la garde en mémoire et effacera tes changements.`:$t`Ferme-le pour enregistrer, ou autorise l’enregistrement si tu restes sur l’écran titre.`}`;
const interrupteur=id=>`<label class="chk"><input type="checkbox" role="switch" id="${id}" data-libre ${libre?'checked':''}>${$t`Autoriser quand le jeu est ouvert`}</label>`;
/* Le bandeau complet tant que l'enregistrement n'est pas autorisé ; ensuite, une pastille de verre dans l'en-tête, qui garde l'explication et l'interrupteur. */
function bandeau(){
  $('btjeu').hidden=jeu||!S;$('btjeu').title=$t`Lancer No Man’s Sky`;$('btjeu').setAttribute('aria-label',$t`Lancer No Man’s Sky`);$('btjeu').innerHTML=`${ico('jouer')}<span>${$t`Jouer`}</span>`;
  const long=jeu&&!libre,court=jeu&&libre;if(!court)pastille(false);$('jeu').hidden=!long;$('pj').hidden=!court;
  $('jeu').innerHTML=long?`<span role="status">${alerteJeu()}</span>${interrupteur('jlibre')}`:'';
  if(court){$('pjb').innerHTML=`${ico('alerte')}<span>${$t`Jeu ouvert`}</span>`;$('pjb').title=$t`No Man’s Sky est ouvert. Clique pour lire l’explication.`;$('pjm').innerHTML=`<p>${alerteJeu()}</p>${interrupteur('jlibre')}`;verre($('pjb'))}else $('pjm').innerHTML='';
}
function pastille(o){$('pjm').hidden=!o;$('pjb').setAttribute('aria-expanded',o)}
async function autoriser(v){try{await api('jeu-ouvert',{libre:v});libre=v}catch(e){dire(e.message)}bandeau();if($('dlg').open&&redessiner){redessiner();$('dlibre')?.focus()}else $(jeu&&libre?'pjb':'jlibre')?.focus()}
const noteJeu=()=>`<div class="note non">${alerteJeu()}${interrupteur('dlibre')}</div>`,noteCopie=()=>`<p class="note">${$t`Une copie de sécurité de ta partie est faite avant toute écriture. Tu pourras la restaurer depuis « Copies de sécurité ».`}</p>`;
async function ouvrir(id,garder){
  const j=await api('partie/'+id),r=lire(j.donnees);
  const cle=garder&&S?.L[vu]&&cleLieu(S.L[vu]);
  pid=id;emp=j.empreinte;inf=r;S0=r.etat;S=copy(S0);passe=[];futur=[];plan=null;sel=null;edite=-1;ask=null;
  let n=cle?S.L.findIndex(l=>cleLieu(l)===cle):-1;B.dest=K.to='';
  if(n<0){n=Math.max(0,S.L.findIndex(l=>l.k==='ship'&&l.i===S.cur));onglet=0;if(!garder)page='accueil'}
  vu=n;document.body.classList.add('ouvert');$('sv').hidden=false;bandeau();dessiner();
}
function bloquer(t,p){document.body.classList.remove('ouvert');$('sv').hidden=$('foot').hidden=true;$('at').textContent=t;$('ap').textContent=p;$('re').hidden=false}
async function demarrer(){
  $('re').hidden=true;api('theme').then(j=>vetirPage(j.theme),()=>{});
  try{
    if(!DON.familles){[CAT,DON]=await Promise.all(['catalogue.json','donnees.json'].map(f=>fetch(f).then(r=>r.json())));HORS=new Set(DON.hors);VUES=await api('apercus').catch(()=>({}));await lireMemoires();await chargerLangue((await api('langue').catch(()=>({}))).langue);nommerModules();preparerFamilles();options();if(majErr)chercherMaj()}
    $('at').textContent=$t`Ouverture de ta partie`;$('ap').textContent='';
    const j=await lister();
    if(!j.dossiers)return bloquer($t`Aucune sauvegarde trouvée`,$t`Le dossier des sauvegardes de No Man’s Sky (version Steam) n’existe pas sur ce PC.`);
    if(!parties.length)return bloquer($t`Aucune sauvegarde trouvée`,$t`Le dossier des sauvegardes est vide. Lance le jeu et enregistre une partie, puis réessaie.`);
    await ouvrir(parties[0].id);
  }catch(e){bloquer($t`Impossible d’ouvrir la partie`,e.message)}
}
// Au retour dans la fenêtre : le jeu a peut-être été ouvert, fermé, ou a réécrit la partie.
async function verifier(){
  if(!S||occupe||$('dlg').open)return;
  try{const av=parties.find(p=>p.id===pid)?.date;await lister();const ap=parties.find(p=>p.id===pid);menuSauvegarde();
    if(ap&&ap.date!==av){if(!modifs().ordres.length){await ouvrir(pid,true);dire($t`Le jeu a enregistré ta partie : elle vient d’être relue.`)}else dire($t`Le jeu a modifié cette partie depuis son ouverture. Tes changements ne pourront pas être enregistrés : il faudra la rouvrir.`,9000)}
  }catch(e){dire(e.message)}
}
addEventListener('focus',verifier);

/* ---- Modifier et annuler ---- */
const L=()=>S.L[vu],I=()=>L().inv[Math.min(onglet,L().inv.length-1)];
function change(f){passe.push(S);futur=[];S=copy(S);plan=null;f();dessiner()}
// Ajouter un outil, ou l'annuler, décale les numéros des lieux : on retrouve celui qui était ouvert.
function garderLieu(f){const k=cleLieu(L());f();vu=S.L.findIndex(l=>cleLieu(l)===k);if(vu<0){vu=0;onglet=0;if(page==='lieu')page='outils';if(page==='atelier'){page='vaisseaux';pleinEcran(false)}}B.dest=''}
const listeA=()=>plan?plan.a:I().a;

/* ---- Affichage général ---- */
function menuSauvegarde(){
  const p=parties.find(x=>x.id===pid);if(!p)return;
  $('svb').innerHTML=`<b>${esc(inf.nom||titrePartie(p))}</b><span>${quand(p.date)}</span>`;
  $('svm').innerHTML=ask?`<p>${$t`Tu as des changements non enregistrés.`}</p><button class="it" data-sv="${ask}" data-f="1"><b>${$t`Changer sans enregistrer`}</b></button><button class="it" data-sv="${pid}"><b>${$t`Rester ici`}</b></button>`
    :parties.map((x,k)=>`<button class="it" data-sv="${x.id}" aria-pressed="${x.id===pid}"><b>${esc(titrePartie(x))}</b><span>${quand(x.date)}</span>${k?'':`<i>${$t`La plus récente`}</i>`}</button>`).join('');
}
const menu=o=>{if(!o)ask=null;$('svm').hidden=!o;$('svb').setAttribute('aria-expanded',o);if(S)menuSauvegarde()};
async function choisir(id,force){
  if(id===pid)return menu(false);if(modifs().ordres.length&&!force){ask=id;return menuSauvegarde()}
  menu(false);try{await ouvrir(id);$('main').scrollTop=0}catch(e){dire(e.message,8000)}
}
function dessiner(){
  menuSauvegarde();
  $('info').hidden=page==='accueil';$('info').innerHTML=[['unites',$t`${nb(S.M.unites)} unités`],['nanites',$t`${nb(S.M.nanites)} nanites`],['mercure',$t`${nb(S.M.mercure)} vif-argent`]].map(([k,n])=>`<button data-mon="${k}" title="${n}. ${$t`Clique pour modifier ce montant`}" aria-label="${n}">${icone(CAT[MONNAIES[k]][1])}${n.split(nb(S.M[k])).map(x=>x&&`<span class="mot">${x}</span>`).join(nb(S.M[k]))}</button>`).join('')+`<span>${ico('temps')}${$t`${nb(inf.heures)} h de jeu`}</span>`;
  for(const p of ['accueil','lieu','vaisseaux','outils','cherche','build','buildo','fregates','escadron','avoir','savoirs','compagnons','colonies','voyages','missions','etapes','recompenses','apparence','atelier','copies','version','apropos'])$('p_'+p).hidden=p!==page;
  const m=modifs(),n=m.ordres.length;touches=lieuxTouches(m.ordres);dMenu();
  $('foot').hidden=!passe.length&&!futur.length;$('cnt').textContent=n?$p(Math.max(1,m.texte.reduce((s,x)=>s+x[1].length,0)),$q`changement non enregistré`,$q`changements non enregistrés`):$t`Rien à enregistrer`;$('foot').querySelector('.go').disabled=!n;
  $('foot').querySelector('[data-a=annuler]').disabled=!passe.length;$('foot').querySelector('[data-a=retablir]').disabled=!futur.length;
  ({accueil:dAccueil,lieu:dLieu,vaisseaux:()=>dListe('ship'),outils:()=>dListe('tool'),cherche:dCherche,build:dBuild,buildo:dBuildO,fregates:dFregates,escadron:dEscadron,avoir:dAvoir,savoirs:dSavoirs,compagnons:dCompagnons,colonies:dColonies,voyages:dVoyages,missions:dMissions,etapes:dEtapes,recompenses:dRecompenses,apparence:dApparence,atelier:dAtelier,copies:dCopies,version:dVersion,apropos:dApropos})[page]();epingle();
}
/* Ce qui a changé depuis l'ouverture, d'après la liste des changements à enregistrer : des pages, et des lieux. */
let touches=new Set;
const PAGE_DE={monnaies:'avoir',reputation:'avoir',reputationSysteme:'avoir',connaissances:'savoirs',placesCompagnons:'compagnons',supprimerCompagnon:'compagnons',compagnon:'compagnons',colonie:'colonies',base:'voyages',supprimerTeleporteur:'voyages',teleporteur:'voyages',voyage:'voyages',combat:'voyages',etapes:'etapes',mission:'missions',recompenses:'recompenses',apparence:'apparence',titre:'apparence',supprimerFregate:'fregates',nouvelleFregate:'fregates',fregate:'fregates',pilote:'escadron',vaisseauActuel:'vaisseaux',supprimerVaisseau:'vaisseaux',outilActuel:'outils',supprimerOutil:'outils'},
  GENRE_DE={outil:'tool',nouvelOutil:'tool',vaisseau:'ship',nouvelleCorvette:'ship',corvette:'ship',vehicule:'veh',cargo:'cargo'};
function lieuxTouches(ordres){
  const t=new Set;for(const o of ordres){if(PAGE_DE[o.quoi]){t.add(PAGE_DE[o.quoi]);continue}
    const l=o.quoi==='inventaire'?S.L.find(l=>l.inv.some(v=>v.ou===o.ou)):S.L.find(l=>l.k===GENRE_DE[o.quoi]&&l.i===(o.i??0));if(l)t.add(cleLieu(l))}
  return t}
const point=o=>o?`<em class="pt" role="img" aria-label="${$t`Modifié`}" title="${$t`Modifié, pas encore enregistré`}"></em>`:'';
const aller=(p,n)=>{page=p;triOuv=false;reglages(false);$('atinfo').hidden=true;bulle();if(p!=='atelier')pleinEcran(false);if(n!=null){vu=n;onglet=0}grpOuv=groupeDe();sel=null;plan=null;edite=-1;$('q').value='';dessiner();$('main').scrollTop=0};

const compter=ids=>[...ids.reduce((m,i)=>m.set(i,(m.get(i)||0)+1),new Map)].map(([i,n])=>obj(i)[0]+(obj(i)[2]?' '+obj(i)[2]:'')+(n>1?` ${$t`(${n} fois)`}`:'')).join(', '),retires=(r,fait)=>r.length?`${fait?$t`Retirés :`:$t`Seront retirés :`} `+compter(r.map(s=>s.id))+'.':$t`Rien n’est retiré.`;
const classes=(l,n)=>l.k&&l.c?`<div class="seg cls" role="group" aria-label="${$t`Classe`}">${[...RANGS].map(r=>`<button data-cl="${r}" data-w="${n}" style="--c:var(--${r})" aria-pressed="${r===l.c}" aria-label="${$t`Classe ${r}`}">${r}</button>`).join('')}</div>`:rk(l.c);
const actuel=(l,n)=>l.k!=='ship'&&l.k!=='tool'?'':(l.k==='ship'?l.i===S.cur:l.i===S.tcur)?`<span class="now">${l.k==='ship'?$t`Vaisseau actuel`:$t`Outil actuel`}</span>`:`<button class="btn" data-cu="${n}">${l.k==='ship'?$t`Utiliser ce vaisseau`:$t`Utiliser cet outil`}</button>`;
const champNom=(l,n)=>`<form data-ren="${n}" style="display:flex;gap:8px;flex-wrap:wrap"><input id="nam" maxlength="40" value="${esc(l.nom)}" placeholder="${esc(l.sans)}" aria-label="${$t`Nom`}" autocomplete="off" style="border:1px solid var(--line);background:var(--bg);color:var(--ink)"><button class="btn go">${$t`Valider`}</button>${l.k==='veh'?'':boutonNom('nomhasard',n)}<button class="btn" type="button" data-a="sansnom">${$t`Annuler`}</button></form>`;
const boutonNom=(a,n,seul)=>`<button class="btn nomh" type="button" data-a="${a}" data-n="${n}" ${seul?`aria-label="${$t`Proposer un nom`}"`:''} title="${$t`Tire un nom au sort, avec les mots du jeu. Rien ne change tant que tu ne valides pas.`}">${ico('de')}${seul?'':`<span>${$t`Proposer un nom`}</span>`}</button>`;
/* Écrit une proposition dans un champ, sans rien enregistrer. */
const proposer=async(id,genre)=>{try{await chargerTirage()}catch{return dire($t`L’éditeur n’a pas pu lire les mots du jeu.`)}const e=$(id);if(e)e.value=tirerNom(genre,e.value)};
const viser=()=>{if(edite>=0&&document.activeElement!==$('nam')){$('nam')?.focus();$('nam')?.select()}};
/* On garde toujours un vaisseau et un multi-outil. Une corvette est aussi une base : seul le jeu sait la défaire. */
const supprimable=l=>(l.k==='ship'||l.k==='tool')&&(l.sous!=='Corvette'||l.creation)&&S.L.filter(x=>x.k===l.k).length>1;
/* ---- Petits aperçus des listes ----
   Chaque image est dessinée une seule fois par une vue 3D à part, l'une après l'autre, puis gardée jusqu'à la fermeture de l'éditeur. */
const VIG=new Map;let vigEnCours=false;
const exemple=ty=>DON.pieces[ty].map(l=>l.find(x=>!x.endsWith('EMP')));
/* Ce qu'il faut dessiner. ex = la sauvegarde ne dit pas la forme exacte : on ne montre qu'un exemple du modèle. */
function vueDe(l){
  if(l.k==='tool'){const m=l.look.modele;return m?{ty:m,ids:{pick:choixPieces(l.look),graine:l.look.graine},ex:VARIE.includes(m)||m==='staff'&&!l.look.pieces.length}:null}
  if(l.sous==='Corvette')return l.corv?.length?{ty:'Corvette',ids:l.corv}:null;
  if(SANS[l.sous])return{ty:l.spectre?'Spectre':SANS[l.sous],ids:choixForme(l.sous,CALMARS.some(x=>x[0]===l.mod.graine)?'calmar':'',l.mod.graine),teintes:teinteCalmar(l.mod.graine),ex:!l.spectre};
  const ty=COQUES[l.sous];if(!ty)return null;
  const r=lirePieces(ty,connues(l));return{ty,ids:r?r.map((j,k)=>DON.pieces[ty][k][j]):exemple(ty),teintes:l.look.teintes,ex:!r}}
const apercuListe=(v,t=[240,150])=>{if(!v)return`<span class="vig" aria-hidden="true">${ico('cube')}</span>`;
  const k=JSON.stringify([v.ty,v.ids,v.teintes,t]);if(!VIG.has(k))VIG.set(k,{v,t});const g=VIG.get(k);
  return`<span class="vig" data-vig="${esc(k)}" ${v.ex?`title="${$t`Le jeu calcule la forme exacte, que l’éditeur ne sait pas retrouver. L’image montre un exemple du même modèle.`}"`:'aria-hidden="true"'}>${dansVig(g)}${v.ex?`<small>${$t`Exemple`}</small>`:''}</span>`};
const dansVig=g=>g.url?`<img src="${g.url}" alt="">`:g.non?ico('cube'):'';
async function dessinerVignettes(){
  if(vigEnCours)return;vigEnCours=true;let vue=null;
  try{for(;;){
    // seulement ce qui est à l'écran : changer de page arrête la suite
    const e=[...document.querySelectorAll(':is(main,dialog) .vig[data-vig]:empty,:is(main,dialog) .vig[data-vig]>small:only-child')].map(x=>x.closest('.vig')).find(x=>x.offsetParent);if(!e)break;
    const g=VIG.get(e.dataset.vig),{ty,ids,teintes}=g.v;await new Promise(r=>setTimeout(r));
    try{vue??=creerVue();g.url=await vue.vignette(ty,ids,teintes,...g.t)}catch{g.non=true}
    document.querySelectorAll('.vig[data-vig]').forEach(x=>{if(x.dataset.vig===e.dataset.vig&&!x.querySelector('img,svg'))x.insertAdjacentHTML('afterbegin',dansVig(g))});
  }}finally{vigEnCours=false;vue?.fermer()}
}
/* Les actions plus rares d'une ligne, rangées derrière un bouton « … ». */
const menuLigne=(l,n)=>`<div class="plus"><button class="btn" data-plus aria-haspopup="true" aria-expanded="false" aria-label="${$t`Autres actions`} : ${esc(nomDe(l))}" title="${$t`Autres actions`}">${ico('points')}</button><div class="pm" hidden><button class="it" data-re="${n}">${ico('crayon')}${$t`Renommer`}</button><button class="it" data-a="racBasc" data-v="l${n}">${ico('epingle')}${rangR({l})<0?$t`Épingler à l’accueil`:$t`Retirer de l’accueil`}</button>${supprimable(l)?`<button class="it" data-a="supprimer" data-n="${n}">${ico('supprimer')}${$t`Supprimer`}</button>`:''}</div></div>`;
function menusLigne(sauf){document.querySelectorAll('.pm').forEach(m=>{const b=m.previousElementSibling,o=b===sauf&&m.hidden;m.hidden=!o;b.setAttribute('aria-expanded',o)})}
function dListe(k){
  $('l_'+k).innerHTML=(k==='tool'?`<div class="line"><button class="btn go" data-p="buildo">${ico('ajouter')}${$t`Construire un multi-outil`}</button><span>${$t`${S.libres.length?$p(S.libres.length,$q`place libre`,$q`places libres`):$t`Aucune place libre`} dans ta collection`}</span></div>`:`<div class="line"><button class="btn go" data-a="corvetteNeuve" ${S.libresV.length?'':'disabled'}>${ico('ajouter')}${$t`Créer une corvette`}</button><button class="btn" data-p="build">${ico('ajouter')}${$t`Construire un vaisseau`}</button><span>${S.libresV.length?$t`Elle démarre avec quelques pièces, et tu ajoutes les autres en 3D, sans rien acheter.`:$t`Les 12 places de vaisseau sont prises.`}</span></div>`)+S.L.map((l,n)=>l.k!==k?'':`<div class="shp${edite===n?'':' lig'}">${apercuListe(vueDe(l))}${edite===n?`<div class="nom">${champNom(l,n)}</div>`:`<div class="nom"><h2><button class="nl" data-l="${n}">${esc(nomDe(l))}${numero(l)}</button></h2><p>${$t`${$t(l.sous)}, ${l.inv.find(v=>v.t)?.a.filter(Boolean).length||0} technologies`}${l.corv?.length?', '+$p(l.corv.length,$q`pièce`,$q`pièces`):''}</p></div>`}${classes(l,n)}${actuel(l,n)}${edite===n?'':menuLigne(l,n)}</div>`).join('');viser();dessinerVignettes();
}

/* ---- Menu : peu de lignes, des groupes dont un seul est ouvert, une seule ligne pour les coffres ---- */
const GROUPES=()=>[
  {k:'outils',n:$t`Multi-outils`,p:['outils'],l:l=>l.k==='tool',plus:[['buildo',$t`Construire un multi-outil`]]},
  {k:'vaisseaux',n:$t`Vaisseaux`,p:['vaisseaux'],l:l=>l.k==='ship',plus:[['corvetteNeuve',$t`Créer une corvette`],['build',$t`Construire un vaisseau`]]},
  {k:'vehicules',n:$t`Véhicules`,p:[],l:l=>l.k==='veh'},
  {k:'cargo',n:$t`Cargo et flotte`,p:[],l:l=>l.k==='cargo',plus:[...S.F.length?[['fregates',$t`Frégates`]]:[],...S.E.length?[['escadron',$t`Escadron`]]:[]]},
  {k:'coffres',n:$t`Coffres`,p:[],l:estCoffre},
  {k:'personnage',n:$t`Personnage`,p:[],l:()=>false,plus:[['avoir',$t`Monnaies et réputation`],['apparence',$t`Apparence`],['savoirs',$t`Connaissances`],['missions',$t`Missions`],['etapes',$t`Étapes du voyage`],['recompenses',$t`Récompenses`]]},
  {k:'monde',n:$t`Bases et compagnons`,p:[],l:()=>false,plus:[['voyages',$t`Bases et voyages`],['colonies',$t`Colonies`],['compagnons',$t`Compagnons`]]}];
const estCoffre=l=>l.sous==='Rangement',CREER=['buildo','build','corvetteNeuve'];
let grpOuv='',coffreVu='',majVue='';
const surLieuPage=()=>page==='lieu'||page==='atelier';
const groupeDe=()=>GROUPES().find(g=>surLieuPage()?g.l(L()):g.p.includes(page)||g.plus?.some(x=>x[0]===page))?.k||'';
/* Deux vaisseaux ou outils de même nom, souvent sans nom, se distinguent par leur rang dans la liste. */
const numero=l=>{const r=l.k==='ship'||l.k==='tool'?rang(l,S.L):'';return r?` <small class="num">${r.trim().slice(1,-1)}</small>`:''};
const boutonLieu=(l,i,c='sub')=>{const act=l.k==='ship'&&l.i===S.cur||l.k==='tool'&&l.i===S.tcur;
  return`<button data-l="${i}" class="${c}" ${surLieuPage()&&i===vu?'aria-current="page"':''}>${l.k?rk(l.c):ico('exo')}<span>${esc(nomDe(l))}${numero(l)}</span>${act?`<i>${$t`Actuel`}</i>`:''}${point(touches.has(cleLieu(l)))}</button>`};
function dMenu(){
  if(surLieuPage()&&estCoffre(L()))coffreVu=cleLieu(L());
  const ici=groupeDe(),b=(k,n)=>k==='corvetteNeuve'?`<button class="sub creer" data-a="${k}">${ico('ajouter')}<span>${n}</span></button>`:`<button class="sub${CREER.includes(k)?' creer':''}" data-p="${k}" ${page===k?'aria-current="page"':''}>${ico(CREER.includes(k)?'ajouter':k)}<span>${n}</span>${point(touches.has(k))}</button>`;
  const y=$('nav').scrollTop,seuls=S.L.map((l,i)=>[l,i]).filter(([l])=>!l.k&&!estCoffre(l));
  $('nav').innerHTML=`<button class="cher" data-p="cherche" ${page==='cherche'?'aria-current="page"':''}>${ico('loupe')}<span>${$t`Rechercher`}</span><kbd>${$t`Ctrl K`}</kbd></button><button data-p="accueil" ${page==='accueil'?'aria-current="page"':''}>${ico('accueil')}<span>${$t`Accueil`}</span></button>`
    +seuls.map(([l,i])=>boutonLieu(l,i,'')).join('')
    +GROUPES().map(g=>{const M=S.L.map((l,i)=>[l,i]).filter(([l])=>g.l(l)),sous=[...M.map(([l,i])=>boutonLieu(l,i)),...(g.plus||[]).map(x=>b(...x))];if(!sous.length)return'';
      const co=g.k==='coffres',o=!co&&grpOuv===g.k,actif=ici===g.k&&(co||!o),
        pt=g.p.some(p=>touches.has(p))||!o&&(M.some(([l])=>touches.has(cleLieu(l)))||(g.plus||[]).some(x=>touches.has(x[0])));
      return`<div class="grp${o?' ouv':''}" data-grp="${g.k}"><button data-groupe="${g.k}" ${co?actif?'aria-current="page"':'':`${g.p.includes(page)?'aria-current="page" ':''}`+`aria-expanded="${o}"${actif?' class="ici"':''}`}>${ico(g.k)}<span>${g.n}</span>${point(pt)}${co?'':ico('chevron')}</button><div class="ss">${sous.join('')}</div></div>`}).join('')
    +`<button class="outm" data-a="outilMods" title="${$t`Ouvre Startuner, l’outil de réglage des mods, ou le ramène devant s’il est déjà ouvert.`}">${ico('lien')}<span>Startuner<small>${$t`Réglages des mods`}</small></span></button>`+liensBas();
  $('nav').scrollTop=y;
  dEntete();
}
function ouvrirGroupe(k){
  const g=GROUPES().find(g=>g.k===k);
  if(k==='coffres'){const n=S.L.findIndex(l=>estCoffre(l)&&cleLieu(l)===coffreVu);return aller('lieu',n<0?S.L.findIndex(estCoffre):n)}
  // Un groupe qui a sa propre page y mène d'abord ; il ne se replie qu'une fois dessus.
  if((grpOuv===k||groupeDe()===k)&&(!g.p.length||page===g.p[0])){grpOuv=grpOuv===k?'':k;dMenu()}
  else if(g.p.length)aller(g.p[0]);
  else{const n=S.L.findIndex(g.l);n<0?aller(g.plus[0][0]):aller('lieu',n)}
  $('nav').querySelector(`[data-groupe="${k}"]`)?.focus({preventScroll:true});
}
/* Les coffres se suivent en onglets, au-dessus du contenu de celui qui est ouvert. */
function dCoffres(l){
  const oui=estCoffre(l);$('coffres').hidden=!oui;$('tabs').classList.toggle('un',oui);if(!oui)return;
  $('coffres').innerHTML=S.L.map((l,i)=>{if(!estCoffre(l))return'';const v=l.inv[0],n=v.a.filter(Boolean).length,t=v.on.filter(Boolean).length;return`<button role="tab" data-l="${i}" aria-selected="${i===vu}" class="${n?'':'vide'}">${esc(nomDe(l))} <small>${n?$t`${n} sur ${t}`:$t`vide`}</small></button>`}).join('');
}

/* ---- En-tête : mise à jour et paramètres ---- */
function dEntete(){
  const n=!!maj?.nouvelle,t=n?$t`La version ${esc(maj.derniere)} est disponible`:$t`Version et mises à jour`;
  $('btmaj').hidden=$('btreg').hidden=false;$('btmaj').classList.toggle('neuf',n);$('btmaj').title=t;$('btmaj').setAttribute('aria-label',t);
  $('btmaj').innerHTML=ico('maj')+(n?`<span>${$t`Mise à jour`}</span>`:'');$('btreg').innerHTML=ico('reglages');$('btreg').title=$t`Paramètres`;$('btreg').setAttribute('aria-label',$t`Paramètres`);
  for(const [k,p] of[['btmaj','version'],['btreg','apropos'],['btcop','copies']])$(k).classList.toggle('ici',page===p);
  $('btcop').innerHTML=ico('copies');$('btcop').setAttribute('aria-label',$t`Copies de sécurité`);$('btcop').dataset.bulle=$t`Copies de sécurité`+'\n'+$t`Une copie est faite avant chaque enregistrement.`;
  if(n&&majVue!==maj.derniere&&page!=='version'){majVue=maj.derniere;dire($t`La version ${esc(maj.derniere)} est disponible : clique sur « Mise à jour », en haut de la fenêtre.`,9000)}
}
/* Clair, sombre, ou automatique : l'éditeur suit alors Windows. */
let theme='auto';
function vetirPage(t){theme=['clair','sombre'].includes(t)?t:'auto';const h=document.documentElement;if(theme==='auto')delete h.dataset.theme;else h.dataset.theme=theme==='clair'?'light':'dark'}
async function changerTheme(t){vetirPage(t);reglages(true);$('regm').querySelector(`[data-th="${theme}"]`).focus();try{await api('theme',{theme})}catch(e){dire(e.message)}}
function reglages(o){
  if(o)$('regm').innerHTML=`<h3>${$t`Paramètres`}</h3><label class="lg">${ico('langue')}<span>${$t`Langue`}</span><select id="lg">${Object.entries(LANGUES).map(([k,n])=>`<option value="${k}" ${k===LG?'selected':''}>${n}</option>`).join('')}</select></label><div class="lg">${ico(theme)}<span id="thl">${$t`Thème`}</span><div class="seg" role="group" aria-labelledby="thl">${Object.entries({clair:$t`Clair`,sombre:$t`Sombre`,auto:$t`Automatique`}).map(([k,n])=>`<button data-th="${k}" aria-pressed="${k===theme}" ${k==='auto'?`title="${$t`Suit le réglage de Windows`}"`:''}>${n}</button>`).join('')}</div></div><button class="it" data-p="version">${ico('maj')}<b>${$t`Version et mises à jour`}</b></button><button class="it" data-p="apropos">${ico('infos')}<b>${$t`À propos`}</b></button>`;
  $('regm').hidden=!o;$('btreg').setAttribute('aria-expanded',o);
}

/* ---- Recherche d'une page, d'un vaisseau ou d'un coffre, par son nom ou par ce qu'on y règle ---- */
const PAGES=()=>[
  ['accueil',$t`Accueil`,''],
  ['avoir',$t`Monnaies et réputation`,$t`argent unités nanites vif-argent guildes factions`],
  ['apparence',$t`Apparence`,$t`personnage tenue casque couleurs titre`],
  ['savoirs',$t`Connaissances`,$t`recettes plans technologies mots glyphes langues`],
  ['missions',$t`Missions`,$t`quête bloquée objectif étape traducteur`],
  ['etapes',$t`Étapes du voyage`,$t`statistiques compteurs médailles`],
  ['recompenses',$t`Récompenses`,$t`expéditions Twitch cadeaux`],
  ['voyages',$t`Bases et voyages`,$t`téléporteur portail planète adresse se déplacer`],
  ['colonies',$t`Colonies`,$t`ville population bonheur`],
  ['compagnons',$t`Compagnons`,$t`animaux créatures œufs`],
  ...S.F.length?[['fregates',$t`Frégates`,$t`flotte expéditions cargo`]]:[],...S.E.length?[['escadron',$t`Escadron`,$t`pilotes renfort combat`]]:[],
  ['vaisseaux',$t`Vaisseaux`,''],['outils',$t`Multi-outils`,''],
  ['corvetteNeuve',$t`Créer une corvette`,$t`construire vaisseau 3D pièces`],['build',$t`Construire un vaisseau`,$t`créer modifier apparence pièces exotique calmar vaisseau vivant`],['buildo',$t`Construire un multi-outil`,$t`créer arme pièces`],
  ['copies',$t`Copies de sécurité`,$t`restaurer annuler sauvegarde`],['version',$t`Version et mises à jour`,$t`télécharger nouveautés`],['apropos',$t`À propos`,$t`auteur crédits licence liens NMSE signaler un problème aide`]];
function trouverPages(w){
  if(!w.length)return'';const va=t=>{const n=norm(t);return w.every(q=>n.includes(q))};
  const P=PAGES().filter(p=>va(p[1]+' '+p[2])).map(([k,n])=>`<button class="btn" ${k==='corvetteNeuve'?'data-a':'data-p'}="${k}">${ico({version:'maj',apropos:'infos'}[k]||(CREER.includes(k)?'ajouter':k))}${n}</button>`),
    Q=S.L.map((l,i)=>va(nomDe(l)+' '+(l.sous?$t(l.sous):l.sec))?`<button class="btn" data-l="${i}">${esc(nomDe(l))}${numero(l)}</button>`:'').filter(Boolean);
  return[...P,...Q].slice(0,16).join('');
}

/* Pendant qu'on déplace une case, un groupe s'ouvre si l'on s'y arrête : on peut la déposer dans un lieu replié. */
let minuteur=0,survol='';
function survolerGroupe(e){
  const g=e.target.closest('.grp');if(g?.dataset.grp===survol)return;clearTimeout(minuteur);survol=g?.dataset.grp||'';
  if(g)minuteur=setTimeout(()=>$('nav').querySelectorAll('.grp').forEach(x=>x.classList.toggle('ouv',x===g)),350);
}
function finSurvol(){clearTimeout(minuteur);survol='';if(S)dMenu()}

/* ---- Un lieu : technologies, soute, caractéristiques ---- */
function dLieu(){
  const l=L(),stats=l.k&&Object.keys(l.st).length?1:0,corv=l.corv?.length?1:0;if(onglet>=l.inv.length+stats+corv)onglet=0;
  $('titre').innerHTML=(edite===vu?champNom(l,vu):`<h1>${esc(nomDe(l))}${numero(l)}</h1>`+(l.k?`<button class="btn" data-re="${vu}">${ico('crayon')}${$t`Renommer`}</button>${l.k==='veh'?'':boutonNom('nomhasard',vu,true)}`:''))+(l.sous&&!nomDe(l).startsWith($t(l.sous))?`<p>${$t(l.sous)}</p>`:'')+classes(l,vu)+actuel(l,vu)+(corv?`<button class="btn" data-a="atelier">${$t`Modifier les pièces`}</button>`:'')+(formable(l)?`<button class="btn" data-a="modifier">${$t`Modifier l’apparence`}</button>`:'');dHero(l);
  dCoffres(l);
  const O=l.inv.map(v=>[v.nom,$t`${v.a.filter(Boolean).length} sur ${v.on.filter(Boolean).length}`,v.t?'puce':'coffres']);if(stats)O.push([$t`Caractéristiques`,'','stats']);if(corv)O.push([$t`Pièces`,l.corv.length,'cube']);
  $('tabs').innerHTML=O.map(([n,c,ic],i)=>`<button role="tab" data-o="${i}" aria-selected="${i===onglet}">${ico(ic)}${n} <small>${c}</small></button>`).join('');
  const pi=corv&&onglet===l.inv.length+stats,st=!pi&&onglet>=l.inv.length;$('inv').hidden=st||pi;$('stats').hidden=!st;$('corv').hidden=!pi;if(st||pi)$('alerte').innerHTML='';if(pi)dCorvette(l);else if(st)dStats();else dGrille();viser();
}
/* Pièces d'une corvette, en lecture seule : le jeu en déduit une partie de ses technologies. */
function dCorvette(l){
  const n={};l.corv.forEach(x=>n[x.id]=(n[x.id]||0)+1);const vus=new Set,G=Object.entries(DON.corvette).map(([g,ids])=>[g,ids.filter(i=>n[i]&&vus.add(i))]);
  G.at(-1)[1].push(...Object.keys(n).filter(i=>!vus.has(i)));
  $('corv').innerHTML=`<p class="hint">${$t`Voici les pièces qui composent ta corvette.`}</p><div class="corv">${G.filter(g=>g[1].length).map(([g,ids])=>`<section class="sbox"><div class="sh"><h2>${$t(g)}</h2><small>${ids.reduce((s,i)=>s+n[i],0)}</small></div><ul>${ids.map(i=>`<li>${CAT[i]?icone(CAT[i][1]):''}<span>${esc(CAT[i]?obj(i)[0]:i)}</span>${n[i]>1?`<b>× ${n[i]}</b>`:''}</li>`).join('')}</ul></section>`).join('')}</div>`;
}
/* Aperçu 3D en tête de page, seulement quand la sauvegarde dit quelles pièces montrer. */
const formable=l=>l.k==='ship'?!!COQUES[l.sous]:l.k==='tool'&&!!l.look.modele;
function dHero(l){
  const ty=l.k==='ship'?COQUES[l.sous]:'',r=ty&&connues(l).length?lirePieces(ty,connues(l)):null,ids=r&&r.map((j,k)=>DON.pieces[ty][k][j]),dit=ids&&!l.look.pieces.length,outil=l.k==='tool'&&l.look.modele&&!VARIE.includes(l.look.modele)&&(l.look.modele!=='staff'||l.look.pieces.length);
  $('hship').hidden=!ids&&!outil&&!l.corv?.length&&!l.spectre;$('hship').classList.toggle('haut',!!l.corv);if($('hship').hidden)return;
  if(l.corv){$('hnom').innerHTML=`<p>${$t`Couleurs approchées. Fais glisser pour tourner autour.`}</p>`;view3d($('hero3d'),'Corvette',l.corv);return}
  if(l.spectre){$('hnom').innerHTML=`<p>${$t`Spectre. Les teintes en jeu peuvent différer de l’aperçu.`}</p>`;view3d($('hero3d'),'Spectre',{});return}
  $('hnom').innerHTML=`<p>${esc(ids?ids.map(x=>obj(x)[0]).join(', ')+(dit?`. ${$t`Pièces indiquées par toi, couleurs supposées.`}`:''):l.look.modele==='staff'?piecesBaton(l.look).map(x=>obj(x)[0]).join(', '):$t(l.sous))}</p>`;
  if(ids)view3d($('hero3d'),ty,ids,l.look.teintes);else view3d($('hero3d'),l.look.modele,{pick:choixPieces(l.look),graine:l.look.graine});
}
function dGrille(){
  if(!multi.has(sel)||multi.ou!==I().ou)multi.clear();
  const l=L(),v=plan?.v||I(),a=listeA(),T=v.t,n=a.length,NB=voisins(v.w,n);
  const deux=l.k==='ship'&&T&&!plan&&DECOL.every(k=>a.some(s=>s?.id===k)),nx=new Set;
  // Soute, vol, navigation et défense d'une corvette ne comptent pas parmi les trois modules d'une famille.
  if(T&&!plan){const c={};a.forEach((s,i)=>{if(s&&obj(s.id)[2]&&obj(s.id)[6]!=='Corvette'&&famille(s.id)){const g=famille(s.id);(c[g]??=[]).push(i)}});Object.values(c).filter(x=>x.length>3).flat().forEach(i=>nx.add(i))}
  $('alerte').innerHTML=v.fige?`<div class="alert"><p><b>${$t`Inventaire en lecture seule.`}</b> ${$t`Il a une forme que l’éditeur ne sait pas encore réécrire sans risque.`}</p></div>`
    :plan?`<div class="alert"><p><b>${$t`Aperçu.`}</b> ${$t`${$p(a.filter(Boolean).length,$q`case occupée`,$q`cases occupées`)}, au lieu de ${I().a.filter(Boolean).length}. ${esc(plan.note)}`}</p><button class="btn go" data-a="appliquer">${$t`Appliquer`}</button><button class="btn" data-a="revenir">${$t`Revenir`}</button>${plan.idees?.length?`<p class="idees"><b>${$t`Améliorations possibles :`}</b> ${esc(compter(plan.idees))}.</p><button class="btn" data-a="conseiller">${$t`Ajouter aussi ${plan.idees.length>1?$t`ces ${plan.idees.length} améliorations`:$t`cette amélioration`}`}</button>`:''}</div>`
    :deux?`<div class="alert"><p><b>${$t`Ce vaisseau risque de ne plus décoller.`}</b> ${$t`Deux systèmes de décollage sont installés en même temps.`}</p><button class="btn" data-a="decol">${$t`Retirer le système avancé`}</button></div>`
    :nx.size?`<div class="alert"><p><b>${$t`Plus de trois modules d’une même famille.`}</b> ${$t`Le jeu les bloque alors tous : retires-en pour revenir à trois.`}</p></div>`:'';
  const kit=l.k==='tool'||l.k==='ship'&&!['Vaisseau vivant','Intercepteur sentinelle','Corvette','Modèle inconnu'].includes(l.sous),ro=v.fige;
  $('outils').innerHTML=ro?'':T?(kit?`<div class="seg" role="group" aria-label="${$t`Priorité`}">${Object.entries({mix:$t`Équilibré`,war:$t`Combat`,far:l.k==='tool'?$t`Exploration`:$t`Distance`}).map(([k,x])=>`<button data-g="${k}" aria-pressed="${k===but}">${x}</button>`).join('')}</div><button class="btn go" data-a="equiper" title="${$t`Installe les technologies et les modules S conseillés pour la priorité choisie à gauche, puis montre un aperçu avant de valider`}">${ico('mieux')}${$t`Équiper au mieux`}</button>`:'')+`<button class="btn" data-a="optimiser" title="${l.sous==='Corvette'?$t`Place les technologies au mieux. Les modules apportés par les pièces gardent leur rang.`:$t`Garde tes équipements, passe leurs modules au meilleur rang et les place au mieux`}">${ico('cle')}${$t`Optimiser`}</button>${kitDe(l,v)?`<button class="btn od" data-a="overdrive" title="${$t`Installe tout ce qui peut l’être, au meilleur rang, et met les caractéristiques au maximum`}">${ico('feu')}${$t`Overdrive`}</button>`:''}<button class="btn" data-a="ranger" title="${$t`Regroupe ce qui va ensemble et vise les cases surchargées, sans rien ajouter ni retirer`}">${ico('ordre')}${$t`Tout ranger`}</button>${sourcesC().length?`<button class="btn" data-a="copierDepuis" title="${$t`Reprend ici les technologies et les modules d’un autre, avec un aperçu avant de valider`}">${ico('copier')}${$t`Copier depuis…`}</button>`:''}${boutonWiki('Technology',$t`Technologies`)}`:`${boutonTri()}<button class="btn" data-a="piles">${$t`Remplir les piles`}</button>`;
  const on=v.on.filter(Boolean).length,su=v.sup.filter((x,i)=>x&&v.on[i]).length,G=grand(v);
  $('cells').innerHTML=plan||ro?'':`${G?`<button class="btn" data-a="agrandir">${$t`Agrandir à ${G[0]} × ${G[1]}`}</button>`:''}<button class="btn" data-a="ouvrir" title="${$t`Rend utilisables toutes les cases de cet inventaire`}" ${on<n?'':'disabled'}>${ico('debloquer')}${$t`Activer tous les emplacements`}</button>`+(T?`<button class="btn" data-a="surtout" title="${$t`Une case surchargée renforce la technologie ou le module qu’elle contient`}" ${su<n?'':'disabled'}>${ico('eclair')}${$t`Surcharger tous les emplacements`}</button>`+(a.some(casse)?`<button class="btn" data-a="toutreparer">${$t`Tout réparer`}</button>`:''):'')+`<span>${$t`${on} actifs sur ${n}${T?', '+su+` ${$t`surchargés`}`:''}`}</span>`;
  $('grid').style.setProperty('--w',v.w);bulle();
  $('grid').innerHTML=a.map((s,i)=>{const x=s&&obj(s.id),c=s&&T&&couleur(s.id),g=s&&famille(s.id),lk=c&&NB[i].some(j=>a[j]&&famille(a[j].id)===g),t=s?esc(x[0])+(rangVu(x)?' '+rangVu(x):'')+(s.q!=null?', '+nb(s.q):''):v.on[i]?$t`Case vide`:$t`Case désactivée`,sp=v.sup[i]&&(v.on[i]||s);
    return `<button class="slot${s?'':' vide'}${v.on[i]||s?'':' off'}${sp?' sup':''}${lk?' link':''}${multi.has(i)?' choi':i===sel?' sel':''}${fresh.has(i)?' new':''}${s?.abime||nx.has(i)||deux&&s&&DECOL.includes(s.id)?' bad':''}" data-i="${i}" ${s&&!ro&&!plan?'draggable="true"':''} ${lk?`style="--l:${c}"`:''} aria-label="${t}${sp?$t`, surchargée`:''}" ${multi.has(i)?'aria-pressed="true"':''} ${s?`data-obj="${esc(s.id)}" data-n="${s.num||''}"`:''}>${s?icone(x[1])+rk(rangVu(x))+(s.q!=null?`<em>${nb(s.q)}</em>`:''):''}</button>`}).join('');
  fresh=new Set;
  $('hint').textContent=ro?'':T?$t`Glisse une case pour la déplacer, ou dépose-la sur un lieu du menu pour l’y envoyer. Les cases dorées sont surchargées. Un contour coloré relie les modules voisins d’une même famille.`:$t`Glisse une pile pour la déplacer, ou dépose-la sur un lieu du menu pour l’y envoyer.`;
  if(!ro)$('hint').textContent+=' '+$t`Clic droit : toutes les actions. Pour choisir plusieurs cases : Ctrl + clic, Maj + clic, ou trace un cadre autour d’elles.`;
  const c={};if(T)a.forEach(s=>{if(s&&couleur(s.id)){const g=famille(s.id);(c[g]??=[couleur(s.id),DON.familles[g]?.n||obj(s.id)[0],0])[2]++}});
  $('sum').innerHTML=Object.values(c).sort((x,y)=>y[2]-x[2]).map(([k,x,q])=>`<div style="--l:${k}"><i></i>${esc(x)}<b>${q}</b></div>`).join('');
  dDetail();dAjout();
}
/* ---- Trier : les quatre tris du jeu, trois autres, et la réunion des piles. Le calcul est dans tri.js. ---- */
let triOuv=false;
const LISTE_TRI=()=>[[$t`Comme dans le jeu`,[['nom',$t`Nom`,$t`De A à Z`],['type',$t`Type`,$t`Matières premières, composants, consommables, marchandises…`],['valeur',$t`Valeur`,$t`L’objet le plus cher d’abord, au prix de l’unité`],['couleur',$t`Couleur`,$t`Selon la couleur de fond de l’objet`]]],
  [$t`En plus`,[['rarete',$t`Rareté`,$t`Du plus rare au plus commun`],['quantite',$t`Quantité`,$t`Ce que tu as en plus grand nombre d’abord`],['utilite',$t`Utilité`,$t`Ce qui sert à fabriquer, puis à recharger, puis à raffiner`]]]];
function boutonTri(){
  const it=(d,n,x)=>`<button class="it" ${d}><b>${n}</b><span>${x}</span></button>`;
  return`<div id="tri"><button class="btn" id="btri" data-a="tri" aria-haspopup="true" aria-expanded="${triOuv}" aria-controls="trim">${$t`Trier`}${ico('bas')}</button><div id="trim" ${triOuv?'':'hidden'}>${LISTE_TRI().map(([t,l])=>`<h3>${t}</h3>`+l.map(([k,n,x])=>it(`data-tri="${k}"`,n,x)).join('')).join('')}<hr>${it('data-a="reunir"',$t`Réunir les piles`,$t`Sans déplacer le reste`)}<p>${$t`Trier réunit aussi les piles d’un même objet, sans dépasser la limite du jeu.`}</p></div></div>`;
}
function menuTri(o){triOuv=o;if($('trim')){$('trim').hidden=!o;$('btri').setAttribute('aria-expanded',o)}}
async function trierPar(k){
  menuTri(false);const l=vu,o=onglet;try{await chargerTri()}catch{return dire($t`L’éditeur n’a pas pu lire les données du tri.`)}if(page!=='lieu'||l!==vu||o!==onglet||plan||I().fige||I().t)return;
  const v=I(),r=trier(v,k),n=LISTE_TRI().flatMap(x=>x[1]).find(x=>x[0]===k)[1];if(!r)return dire($t`Il y a plus d’objets que de cases actives.`);
  if(r.a.every((s,i)=>s?.id===v.a[i]?.id&&s?.num===v.a[i]?.num&&s?.q===v.a[i]?.q))return dire($t`Cet inventaire est déjà trié ainsi.`);
  change(()=>{inv().a=r.a;sel=null});dire(`${$t`Inventaire trié : ${n}.`} ${r.n?$p(r.n,$q`pile réunie`,$q`piles réunies`)+'. ':''}${$t`« Annuler » remet tout comme avant.`}`);
}
// Un inventaire ne peut que grandir, jusqu'à la taille normale du jeu.
function grand(v){if(v.fige||/_Cargo$/.test(v.ou)||!/^(Inventory|ShipOwnership|Multitools)/.test(v.ou))return null;const W=10,H=/(^|\.)Inventory$/.test(v.ou)?12:6;return v.w<W||v.h<H?[Math.max(v.w,W),Math.max(v.h,H)]:null}
const rangsDe=s=>`<div class="ranks" role="group" aria-label="${$t`Changer le rang`}">${[...RK].map(r=>[r,modele(moduleDe(s.id),r)]).filter(q=>q[1]).map(([r,id])=>`<button data-rg="${id}" style="--c:var(--${r})" aria-pressed="${r===obj(s.id)[2]}" aria-label="${$t`Rang ${r}`}">${r}</button>`).join('')}</div>`;
function dDetail(){
  if(multi.size)return dDetailLot();
  const v=I(),s=sel!=null&&listeA()[sel],x=s&&obj(s.id),non=plan||v.fige,fam=x&&x[2]&&s.id.slice(0,-1);
  const c=sel==null||non?'':v.on[sel]?(v.t?`<button class="btn" data-a="sur">${v.sup[sel]?$t`Ne plus surcharger`:$t`Surcharger`}</button>`:'')+(s?'':`<button class="btn" data-a="case">${$t`Désactiver`}</button>`):`<button class="btn" data-a="case">${$t`Activer la case`}</button>`;
  $('det').innerHTML=s?`${icone(x[1],'g')}<div><h2>${esc(x[0])} ${rk(rangVu(x))}</h2><p>${s.abime?`${$t`À réparer.`} `:''}${s.q!=null?nb(s.q)+' sur '+nb(Math.max(s.max,s.q)):s.de==null?$t`Sera ajouté à l’enregistrement.`:$t`Technologie installée.`}</p></div>${non?'':`<div class="acts">${fam?rangsDe(s):''}${s.q!=null&&Math.max(s.max,s.q)>1?`<input type="number" id="qty" min="1" max="${Math.max(s.max,s.q)}" value="${s.q}" aria-label="${$t`Quantité`}" style="width:120px">`:''}<button class="btn" data-a="retirer">${$t`Retirer`}</button>${CAT[s.id]?etoileF(s.id):''}${c}${envoi([s],v)}</div>`}`
    :`<div class="ic g"></div><div><h2>${sel==null?$t`Aucune case choisie`:v.on[sel]?$t`Case vide`:$t`Case désactivée`}</h2><p>${sel==null?$t`Clique sur une case, ou ajoute directement : une place est trouvée pour toi.`:v.sup[sel]?$t`Surchargée : idéale pour un module puissant.`:v.on[sel]?$t`Choisis ce que tu veux y mettre.`:''}</p></div>${c?`<div class="acts">${c}</div>`:''}`;
}
/* Envoyer des objets ailleurs : seulement vers un inventaire qui en accepte au moins un et qui a une case libre. Le calcul est dans selection.js. */
const cibles=(ss,v)=>S.L.flatMap((l,i)=>l.inv.flatMap((w,o)=>w.ou===v.ou||w.fige||!ss.some(s=>accepte(s,v,w))||!w.on.some(Boolean)?[]:[{k:i+'.'+o,l,v:w,n:nomLong(l,w,S.L),libre:w.a.filter((x,j)=>!x&&w.on[j]).length}]));
const placesDe=x=>x.libre?$p(x.libre,$q`case libre`,$q`cases libres`):$t`plein`;
const envoi=(ss,v)=>{const l=cibles(ss,v);return l.length?`<select id="vers" aria-label="${$t`Envoyer vers un autre inventaire`}"><option value="">${$t`Envoyer vers…`}</option>${l.map(x=>`<option value="${x.k}" ${x.libre?'':'disabled'}>${esc(x.n)} (${placesDe(x)})</option>`).join('')}</select>`:''};
function envoyerVers(l,k){
  const v=I(),c=cibles(l.map(i=>v.a[i]),v).find(x=>x.k===k);if(!c)return;
  const x=obj(v.a[l[0]].id),nom=x[0]+(x[2]?' '+x[2]:''),un=l.length===1,q=v.a[l[0]].q,essai=copy(v),r=transferer(essai,copy(c.v),l),n=r.partis.length,p=r.restes[0]?.[1];
  if(!n&&!r.coupes.length)return dire(un||r.restes.every(y=>y[1]===p)&&p==='place'?{trois:$t`Trois modules de cette famille y sont déjà : un quatrième les bloquerait tous.`,deja:x[0]+` ${$t`y est déjà installé.`}`,
    decol:$t`Un système de décollage y est déjà installé : un second clouerait le vaisseau au sol.`,place:$t`Aucune case active n’est libre là-bas.`,grande:$t`Cette pile est trop grande pour cet inventaire.`}[p]:$t`Aucun de ces objets ne peut aller là-bas.`);
  change(()=>{const [li,o]=k.split('.').map(Number);transferer(inv(),S.L[li].inv[o],l);sel=null;if(!un)retenir(r.restes.map(y=>y[0]))});
  if(un)return dire($t`${nom} envoyé vers ${c.n}.${n?'':` ${$t`Il en reste ${nb(essai.a[l[0]].q)} ici, faute de place là-bas.`}`}`);
  const place=r.restes.filter(y=>y[1]==='place').length,autres=r.restes.length-place;
  dire([$t`${$p(n,$q`objet envoyé`,$q`objets envoyés`)} vers ${c.n}.`,place&&$t`Faute de place, ${$p(place,$q`élément reste`,$q`éléments restent`)} de côté.`,autres&&$p(autres,$q`objet ne peut pas y aller`,$q`objets ne peuvent pas y aller`)+'.'].filter(Boolean).join(' '),r.restes.length?8000:5000);
}

/* ---- Choisir plusieurs cases, et le menu du clic droit ----
   sel est la case active ; multi, s'il n'est pas vide, contient toutes les cases choisies, sel comprise. dGrille le vide dès que sel ou l'inventaire change. */
let multi=new Set,ancre=null;
const choisies=()=>multi.has(sel)?[...multi].sort((a,b)=>a-b):sel==null?[]:[sel],pleines=()=>choisies().filter(i=>I().a[i]);
const retenir=(l,i)=>{multi=new Set(l.length>1?l:[]);multi.ou=I().ou;sel=l.includes(i)?i:l[0]??null},viserCase=()=>$('grid').children[sel]?.focus({preventScroll:true});
const marquer=(l,i)=>{retenir(l,i);dGrille();viserCase()};
/* Ctrl ajoute ou retire une case. Maj prend tout, dans l'ordre de lecture, depuis la dernière case cliquée sans Maj. */
function cliquerCase(i,e){
  const l=plan?[]:choisies();
  if(e.shiftKey&&l.length){const a=l.includes(ancre)?ancre:sel,[x,y]=a<i?[a,i]:[i,a];ancre=a;return marquer([...new Set([...e.ctrlKey?l:[],...Array.from({length:y-x+1},(_,k)=>x+k)])],i)}
  ancre=i;marquer(e.ctrlKey||e.metaKey?l.includes(i)?l.filter(x=>x!==i):[...l,i]:[i],i);
}
const reparerCases=l=>{const a=inv().a;l.forEach(i=>{const s=a[i];if(!casse(s))return;if(/SLOT_DMG/.test(s.id))a[i]=null;else{s.abime=false;s.repare=true}})};
/* Ce qu'on peut faire des cases choisies : [action, icône, texte, touche]. */
function actionsCases(){
  const v=I(),l=choisies(),p=pleines(),un=l.length===1,on=l.filter(i=>v.on[i]),A=[];
  if(un&&!p.length&&on.length)A.push(['ici','ajouter',$t`Ajouter un objet ici`]);
  if(p.some(i=>v.a[i].q!=null&&v.a[i].q<v.a[i].max))A.push(['remplir','coffres',p.length>1?$t`Remplir les piles`:$t`Remplir la pile`]);
  if(p.some(i=>casse(v.a[i])))A.push(['repcases','cle',$t`Réparer`]);
  if(v.t&&on.length)A.push(['sur','eclair',on.every(i=>v.sup[i])?$t`Ne plus surcharger`:$t`Surcharger`]);
  if(on.length<l.length)A.push(['case','debloquer',un?$t`Activer la case`:$t`Activer les cases`]);else if(p.length<l.length)A.push(['case','interdire',un?$t`Désactiver`:$t`Désactiver les cases vides`]);
  if(p.length)A.push(['retirer','supprimer',$t`Retirer`,$t`Suppr`]);
  return A;
}
function dDetailLot(){
  const v=I(),p=pleines(),n=multi.size,ss=p.map(i=>v.a[i]);
  $('det').innerHTML=`<div class="ic g nbc">${n}</div><div><h2>${$p(n,$q`case choisie`,$q`cases choisies`)}</h2><p class="lot">${p.length?esc(compter(ss.map(s=>s.id))):$t`Aucun objet dans ces cases.`}</p></div><div class="acts">${p.length?envoi(ss,v):''}${actionsCases().map(([a,,t])=>`<button class="btn" data-a="${a}">${t}</button>`).join('')}<button class="btn" data-a="personne">${$t`Ne plus rien choisir`}</button></div>`;
}
let ctxXY=[0,0],ctxY=0;
function fermerCtx(retour){if($('ctx').hidden)return;$('ctx').hidden=true;if(retour)viserCase()}
function menuCases(vers){
  const v=I(),l=choisies(),p=pleines(),ss=p.map(i=>v.a[i]),s=l.length===1&&ss[0],x=s&&obj(s.id),e=$('ctx'),it=(a,ic,t,k='',m='')=>`<button class="it" role="menuitem" data-a="${a}">${ico(ic)}<span>${t}</span>${k?`<kbd>${k}</kbd>`:''}${m?ico(m):''}</button>`;
  if(vers){const G=new Map;cibles(ss,v).forEach(c=>G.has(c.l.sec)?G.get(c.l.sec).push(c):G.set(c.l.sec,[c]));
    e.innerHTML=it('ctxRetour','retour',$t`Envoyer vers…`)+[...G].map(([n,c])=>`<h3>${n}</h3>`+c.map(c=>`<button class="it" role="menuitem" data-vers="${c.k}" ${c.libre?'':'disabled'}><span>${esc(c.n)}</span><small>${placesDe(c)}</small></button>`).join('')).join('')}
  else{
    const tete=s?`${esc(x[0])} ${rk(rangVu(x))}`:l.length>1?$p(l.length,$q`case choisie`,$q`cases choisies`):v.on[sel]?$t`Case vide`:$t`Case désactivée`,A=actionsCases(),bout=A.at(-1)?.[0]==='retirer'?A.pop():null;
    e.innerHTML=`<p class="ct">${tete}</p>${s&&moduleDe(s.id)?rangsDe(s):''}`+(ss.length&&cibles(ss,v).length?it('ctxVers','envoyer',$t`Envoyer vers…`,'','chevron'):'')+A.map(a=>it(...a)).join('')+(s&&CAT[s.id]?`<button class="it" role="menuitem" data-a="favori" data-v="${s.id}">${ico('etoile')}<span>${estFavori(s.id)?$t`Retirer des favoris`:$t`Mettre en favori`}</span></button>`:'')+(bout?it(...bout):'')
      +(v.a.some(Boolean)?`<hr>${s&&v.a.filter(y=>y?.id===s.id).length>1?it('memes','coffres',$t`Choisir les mêmes objets`):''}${it('tout','selection',$t`Tout choisir`,'Ctrl+A')}`:'')}
  e.hidden=false;e.scrollTop=0;ctxY=$('main').scrollTop;bulle();
  // Près du pointeur, sans sortir de la fenêtre.
  const [X,Y]=ctxXY,r=e.getBoundingClientRect();e.style.left=Math.max(8,Math.min(X,innerWidth-r.width-8))+'px';e.style.top=Math.max(8,Math.min(Y,innerHeight-r.height-8))+'px';
  e.querySelector('.it:not(:disabled)')?.focus({preventScroll:true});
}
const actCases={
  ctxVers(){menuCases(true)},ctxRetour(){menuCases()},personne(){marquer([])},ici(){$('q').focus()},
  tout(){const l=I().a.flatMap((s,i)=>s?[i]:[]);if(l.length)marquer(l,sel)},memes(){const id=I().a[sel].id;marquer(I().a.flatMap((s,i)=>s?.id===id?[i]:[]),sel)},
  remplir(){change(()=>pleines().forEach(i=>{const s=inv().a[i];if(s.q!=null)s.q=Math.max(s.q,s.max)}))},
  repcases(){change(()=>reparerCases(choisies()));dire($t`Technologies réparées. Il reste à enregistrer.`)},
  case(){change(()=>{const v=inv(),l=choisies(),off=l.filter(i=>!v.on[i]),o=off.length>0;(o?off:l.filter(i=>!v.a[i])).forEach(i=>{v.on[i]=o;if(!o)v.sup[i]=false})})},
  sur(){change(()=>{const v=inv(),l=choisies().filter(i=>v.on[i]),o=!l.every(i=>v.sup[i]);l.forEach(i=>v.sup[i]=o)})},
  retirer(){const l=pleines();change(()=>l.forEach(i=>inv().a[i]=null));if(l.length>1)dire(`${$p(l.length,$q`objet retiré`,$q`objets retirés`)}. ${$t`« Annuler » remet tout comme avant.`}`)}
};
$('grid').addEventListener('contextmenu',e=>{const b=e.target.closest('.slot');e.preventDefault();if(!b||plan||I().fige)return;
  const i=+b.dataset.i,r=b.getBoundingClientRect();if(!choisies().includes(i)){ancre=i;marquer([i])}ctxXY=e.clientX||e.clientY?[e.clientX,e.clientY]:[r.left+r.width/2,r.top+r.height/2];menuCases()});
$('ctx').addEventListener('contextmenu',e=>e.preventDefault());
$('ctx').addEventListener('keydown',e=>{const l=[...$('ctx').querySelectorAll('button:not(:disabled)')],i=l.indexOf(document.activeElement),n={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:l.length-1}[e.key];
  if(n!=null){e.preventDefault();l.at(n%l.length).focus()}else if(e.key==='ArrowRight'&&document.activeElement.dataset.a==='ctxVers'){e.preventDefault();menuCases(true)}else if(e.key==='ArrowLeft'&&$('ctx').querySelector('[data-a=ctxRetour]')){e.preventDefault();menuCases()}else if(e.key==='Tab'){e.preventDefault();fermerCtx(true)}});
addEventListener('blur',()=>fermerCtx());addEventListener('resize',()=>fermerCtx());$('main').addEventListener('scroll',()=>{if(Math.abs($('main').scrollTop-ctxY)>2)fermerCtx()});
/* Le cadre : il part d'une case vide ou du bord de la grille, car une case pleine se glisse. Avec Ctrl ou Maj, il s'ajoute à ce qui est choisi. */
$('grid').parentNode.addEventListener('pointerdown',e=>{
  const g=e.currentTarget;if(e.button||e.pointerType==='touch'||plan||I().fige||e.target.closest('[draggable=true]')||e.clientY>g.getBoundingClientRect().top+g.clientHeight)return;
  const x0=e.clientX,y0=e.clientY,avant=e.ctrlKey||e.shiftKey?choisies():[],C=[...$('grid').children];let cadre=null,l=[];
  const bouger=e=>{
    if(!cadre){if(Math.hypot(e.clientX-x0,e.clientY-y0)<6)return;cadre=document.createElement('div');cadre.id='cadre';document.body.append(cadre);bulle()}
    const [a,b,c,d]=[Math.min(x0,e.clientX),Math.min(y0,e.clientY),Math.max(x0,e.clientX),Math.max(y0,e.clientY)];Object.assign(cadre.style,{left:a+'px',top:b+'px',width:c-a+'px',height:d-b+'px'});
    l=C.flatMap((s,i)=>{const r=s.getBoundingClientRect(),o=avant.includes(i)||r.left<c&&r.right>a&&r.top<d&&r.bottom>b;s.classList.toggle('choi',o);s.classList.remove('sel');return o?[i]:[]})};
  const fin=e=>{removeEventListener('pointermove',bouger);removeEventListener('pointerup',fin);removeEventListener('pointercancel',fin);if(!cadre)return;cadre.remove();
    // Le clic qui suit le relâchement ne doit pas défaire le choix.
    const avaler=e=>e.stopPropagation();addEventListener('click',avaler,true);setTimeout(()=>removeEventListener('click',avaler,true));
    if(e.type==='pointercancel'||page!=='lieu')return dGrille();ancre=l[0]??null;marquer(l)};
  addEventListener('pointermove',bouger);addEventListener('pointerup',fin);addEventListener('pointercancel',fin);
});
const modele=(fam,r)=>[fam+(RANGS.indexOf(r)+1),fam+r].find(i=>CAT[i]&&CAT[i][2]===r);
const TYP=['Composant','Consommable','Marchandise','Curiosité','Matière première','Pièce de vaisseau','Technologie à installer','Autre'],RAR=['Commun','Peu commun','Rare'],USA=['Fabrication','Recharge','Raffinage'];
/* Entrées du jeu qui ne se rangent dans aucun inventaire (gains, réputation, titres…), ou qui ont besoin d'un numéro : jamais proposées. */
let HORS=new Set;
/* Une technologie va dans cet inventaire si sa catégorie est la bonne. Les modules CV_ viennent des pièces d'une corvette : ils ne vont pas ailleurs. */
const installable=(id,v)=>CAT[id][3]==='T'&&v.cats.includes(CAT[id][6])&&(!id.startsWith('CV_')||v.cats.includes('Corvette'));
const sorte=x=>$t(TYP[x[8]])+', '+bas($t(RAR[x[9]]));
const passeFiltre=x=>(flt.t===''||x[8]===+flt.t)&&(flt.r===''||x[9]===+flt.r)&&(flt.u===''||x[10]&+flt.u);
function options(){$('flt').innerHTML=[['t',$t`Tous les types`,TYP.map((n,i)=>[i,$t(n)])],['r',$t`Toutes les raretés`,RAR.map((n,i)=>[i,$t(n)])],['u',$t`Toutes les utilités`,USA.map((n,i)=>[1<<i,$t(n)])]].map(([k,n,l])=>`<select data-flt="${k}" aria-label="${n}"><option value="">${n}</option>${l.map(([i,x])=>`<option value="${i}">${x}</option>`).join('')}</select>`).join('')}
function dAjout(){
  const v=I(),T=v.t,w=mots($('q').value),dit=T?w.filter(x=>/^[cbasx]$/.test(x)).map(x=>x.toUpperCase()):[],W=T?w.filter(x=>!/^[cbasx]$/.test(x)):w,R=new Set([...rangs,...dit]);
  // Une technologie n'a pas de rang : choisir un rang ne trie que les modules.
  $('genre').hidden=$('chips').hidden=$('autoL').hidden=!T;if(genreT==='t'&&T)$('chips').hidden=true;$('flt').hidden=T;$('q').placeholder=T?$t`Nom, ou nom et rang : bouclier S`:$t`Nom de l’objet`;if(!PRIO[L().k])$('autoL').hidden=true;
  $('genre').innerHTML=[['',$t`Tout`],['t',$t`Technologies`],['m',$t`Modules`]].map(([k,n])=>`<button data-genre="${k}" aria-pressed="${genreT===k}">${n}</button>`).join('');
  $('chips').innerHTML=[...RK].map(r=>`<button data-chip="${r}" style="--c:var(--${r})" aria-pressed="${rangs.has(r)}" aria-label="${$t`Rang ${r}`}">${r}</button>`).join('');
  if(v.fige||plan){$('res').innerHTML='';return}
  const M=new Map;
  for(const id in CAT){const x=CAT[id];if(HORS.has(id)||(T?!installable(id,v)||x[5]&&!x[2]||genreT&&(genreT==='m')!==!!x[2]:x[3]==='T'||!passeFiltre(x)))continue;
    const g=famille(id),cherche=norm(x[0]+' '+(DON.familles[g]?.n||'')+' '+id);if(T?!W.every(k=>cherche.includes(k)):!trouve(W,x,id))continue;
    const k=x[2]?id.slice(0,-1):id;if(!M.has(k))M.set(k,{id,x,r:[],g});if(x[2])M.get(k).r.push([x[2],id])}
  const mod=m=>m.x[2]?1:0,l=[...M.values()].filter(m=>!m.x[2]||!R.size||m.r.some(q=>R.has(q[0]))).sort((a,b)=>estFavori(b.id)-estFavori(a.id)||T&&(mod(a)-mod(b)||(DON.familles[a.g]?0:1)-(DON.familles[b.g]?0:1))||a.x[0].localeCompare(b.x[0],LG));
  const unF=l.some(m=>estFavori(m.id)),part=m=>estFavori(m.id)?$t`Favoris`:T&&!genreT?mod(m)?$t`Modules`:$t`Technologies`:unF?$t`Tout le reste`:'',titre=(m,i)=>{const p=part(m);return p&&(!i||part(l[i-1])!==p)?`<h3>${p}</h3>`:''};
  $('res').innerHTML=l.slice(0,120).map((m,i)=>`${titre(m,i)}<div class="row" data-obj="${m.id}">${icone(m.x[1])}<div><b>${esc(m.x[0])}${T&&!m.r.length?' '+rk(rangVu(m.x)):''}</b><small>${T?m.r.length?$t`Module à rang`:$t`Technologie`:sorte(m.x)}</small></div>${m.r.length?`<div class="ranks">${m.r.filter(q=>!R.size||R.has(q[0])).sort((a,b)=>RK.indexOf(a[0])-RK.indexOf(b[0])).map(([r,id])=>`<button data-add="${id}" data-obj="${id}" style="--c:var(--${r})" aria-label="${$t`Ajouter ${esc(m.x[0])} de rang ${r}`}">${r}</button>`).join('')}</div>`:`<button class="btn" data-add="${m.id}">${$t`Ajouter`}</button>`}${etoileF(m.id)}</div>`).join('')+(l.length>120?`<p class="hint">${$t`Et ${l.length-120} autres. Précise ta recherche.`}</p>`:'')||`<p class="hint">${$t`Rien ne correspond. Essaie un mot plus court ou retire un filtre.`}</p>`;
}
function ajouter(id){
  const l=L(),v=I(),x=obj(id),ou=()=>S.L[vu].inv[onglet];
  if(!v.t){const i=sel!=null&&!v.a[sel]&&v.on[sel]?sel:v.a.findIndex((s,k)=>!s&&v.on[k]);if(i<0)return dire($t`Aucune case active n’est libre ici.`);
    const m=maxi(id,v.g);return change(()=>{ou().a[i]={id,q:m,max:m};sel=i;fresh=new Set([i])})}
  const ont=k=>v.a.some(s=>s?.id===k),g=famille(id),F=DON.familles[g],mod=x[2]?id.slice(0,-1):F?.mod,nbm=k=>v.a.filter(s=>s&&obj(s.id)[2]&&s.id.slice(0,-1)===k).length;
  if(x[2]&&nbm(mod)>=3)return dire($t`Trois modules de cette famille sont déjà installés : un quatrième les bloquerait tous.`);
  if(!x[2]&&ont(id))return dire(x[0]+` ${$t`est déjà installé.`}`);
  if(DECOL.includes(id)&&DECOL.some(ont))return dire($t`Un système de décollage est déjà installé : un second clouerait le vaisseau au sol.`);
  const l1=[neuf(id)];
  if(PRIO[l.k]&&F?.core.includes(id)&&!divers(g)&&$('auto').checked){if(mod)for(let k=nbm(mod);k<3;k++)l1.push(neuf(mod+4));F.unit.filter(u=>!SEUL.has(u)&&!ont(u)).forEach(u=>l1.push(neuf(u)))}
  const c=l1.length===1&&sel!=null&&!v.a[sel]&&v.on[sel]?[sel]:groupe(v,l1);if(!c)return dire(l1.length>1?$t`Pas assez de cases libres côte à côte. « Tout ranger » peut en regrouper.`:$t`Aucune case active n’est libre ici.`);
  change(()=>{c.forEach((i,k)=>ou().a[i]=l1[k]);fresh=new Set(c);sel=c[0]});if(l1.length>1)dire($t`${x[0]} : ${$p(l1.length-1,$q`amélioration ajoutée`,$q`améliorations ajoutées`)}.`);
}

/* ---- Au survol ou au clavier, la description de l'objet, celle du jeu ---- */
// Les textes, un demi-mégaoctet par langue, ne sont lus qu'au premier besoin.
let TXTO=null,txtLu=null,bulleB=null,bulleT=0;
const lireTextes=()=>txtLu??=Promise.all(['objets.json','langues/objets-'+LG+'.json'].map(f=>fetch(f).then(r=>r.json()))).then(([n,t])=>{const m={};Object.keys(CAT).forEach((id,i)=>{if(t[n[i]])m[id]=t[n[i]]});TXTO=m}).catch(()=>{txtLu=null});
function bulle(b){clearTimeout(bulleT);bulleB=b||null;if(!b||!$('ctx').hidden){$('obinfo').hidden=true;return}lireTextes().then(()=>{if(bulleB===b)bulleT=setTimeout(()=>dBulle(b),$('obinfo').hidden?180:0)})}
function dBulle(b){
  const e=$('obinfo');if(!b.isConnected){e.hidden=true;return}
  const id=b.dataset.obj,num=b.dataset.n,x=obj(id),d=TXTO?.[id]||'',connu=!!CAT[id];
  e.innerHTML=`<b>${esc(x[0])}</b> ${rk(rangVu(x))}<small>${!connu?'':x[3]==='T'?x[2]?$t`Module à rang`:$t`Technologie`:sorte(x)}</small>${d.split('\n').filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('')}`
    +(connu?'':`<p>${$t`L’éditeur ne connaît pas cet objet. Il vient peut-être d’un mod ou d’une version plus récente du jeu. Il est gardé tel quel.`}</p>`)
    +(num&&id.startsWith('PROC_')?`<p class="apport">${$t`Objet unique : le jeu tire son nom, son aspect et sa valeur de son numéro, ${esc(num)}. L’éditeur le garde.`}</p>`:'');
  e.hidden=false;const r=b.getBoundingClientRect(),g=(b.closest('aside')||b).getBoundingClientRect(),l=e.offsetWidth,h=e.offsetHeight,droite=g.right+10;
  e.style.left=(droite+l<innerWidth?droite:Math.max(8,g.left-l-10))+'px';e.style.top=Math.max(8,Math.min(r.top,innerHeight-h-8))+'px';
}

/* ---- Type et numéro d'un vaisseau ou du cargo ---- */
const opts=(o,v)=>o.map(([k,n])=>`<option value="${k}" ${k===v?'selected':''}>${esc($t(n))}</option>`).join('');
function dModele(l){
  if(!l.mod||l.sous==='Corvette')return'';const cargo=l.k==='cargo',libre=cargo||TYPES_LIBRES.includes(l.sous);
  return`<section class="sbox"><div class="sh"><h2>${$t`Modèle`}</h2></div>
    ${libre?`<div class="line"><label for="mtype">${$t`Type`}</label><select id="mtype">${cargo?(l.mod.type?'':`<option value="" selected>${$t`Modèle inconnu`}</option>`)+opts(Object.entries(TYPESC),l.mod.type):opts(TYPES_LIBRES.map(x=>[x,x]),l.sous)}</select></div>`:''}
    ${cargo&&l.mod.race?`<div class="line"><label for="mrace">${$t`Capitaine`}</label><select id="mrace">${opts(Object.entries(RACEF),l.mod.race)}</select></div>`:''}
    <div class="line"><label for="mgr">${$t`Numéro d’apparence`}</label><input id="mgr" value="${esc(l.mod.graine)}" autocomplete="off" spellcheck="false"><button class="btn" data-a="mhasard">${$t`Au hasard`}</button></div>
    <p class="hint">${cargo?$t`Le jeu tire la forme du cargo de son type et de ce numéro. Ta base à bord n’est pas modifiée.`:l.look?.pieces.length?$t`Ce vaisseau est assemblé pièce par pièce : c’est « Modifier l’apparence » qui change sa forme. Changer de type efface ses pièces.`:l.spectre?$t`Ce vaisseau vivant a toujours la même forme, quel que soit son numéro.`:$t`Le jeu tire la forme et les couleurs du vaisseau de ce numéro. Tu peux coller celui d’un vaisseau qui te plaît, du même type.`}</p></section>`;
}
const changerGraine=g=>change(()=>{const l=S.L[vu];l.mod.graine=g;if(l.look)l.look={...l.look,graine:g}});

/* ---- Caractéristiques de base ---- */
const FAMT={pistol:'Pistolet',rifle:'Fusil',experimental:'Expérimental',alien:'Alien'};
function dStats(){
  const l=L(),B=limites(l),connu=B.some(q=>q[2]!=null),max=B.every(([k,,b])=>b==null||l.st[k]>=b);
  $('stats').innerHTML=`<section class="sbox"><div class="sh"><h2>${$t`Caractéristiques de base`}</h2>${connu?`<button class="btn go" data-a="statsmax" ${max?'disabled':''}>${$t`Mettre au max`}</button>`:''}</div>
  ${l.sous==='Classique'?`<div class="line"><label for="sfam">${$t`Type d’outil`}</label><select id="sfam">${Object.entries(FAMT).map(([k,n])=>`<option value="${k}" ${l.fam===k?'selected':''}>${$t(n)}</option>`).join('')}</select><small style="color:var(--soft)">${$t`La sauvegarde ne le dit pas : choisis celui affiché en jeu, il fixe les limites ci-dessous.`}</small></div>`:''}
  ${B.map(([k,a,b])=>{const v=l.st[k],lib=b==null;return`<div class="st"><label for="n_${k}">${$t(STATS[k])}</label><input type="range" data-st="${k}" min="${lib?0:a}" max="${lib?200:b}" step="1" value="${v}" ${a===b&&!lib?'disabled':''} aria-label="${$t(STATS[k])}"><span class="nu">+<input type="number" id="n_${k}" data-st="${k}" min="0" max="999" step="any" value="${+v.toFixed(1)}">%</span><small ${!lib&&v>b?'class="trop"':''}>${lib?$t`Limites du jeu inconnues pour ce modèle`:v>b?$t`Au-delà du maximum du jeu, ${b} % en classe ${l.c}`:v<a?$t`En dessous de la classe ${l.c} : de ${a} à ${b} %`:b?$t`De ${a} à ${b} % en classe ${l.c}`:$t`Ce type n’a normalement pas ce bonus`}</small></div>`}).join('')}</section>
  ${dModele(l)}<p class="hint">${$t`Les effets propres à chaque module ne se règlent pas encore dans cette version.`}</p>`;
}

/* ---- Recherche dans toute la partie ---- */
// Une lettre seule est un rang (« bouclier S »), ou un mot du nom (« réacteur de classe A »).
const trouve=(w,x,id)=>{const n=norm(x[0]+' '+(DON.familles[famille(id)]?.n||'')+' '+id);return w.every(q=>/^[cbasx]$/.test(q)?x[2]?x[2].toLowerCase()===q:norm(x[0]).split(/[\s'’]+/).includes(q):n.includes(q))};
function dCherche(){
  const w=mots($('qo').value),M=new Map;
  S.L.forEach((l,i)=>l.inv.forEach((v,o)=>v.a.forEach((s,k)=>{if(!s)return;const x=obj(s.id);if(!trouve(w,x,s.id))return;
    const m=M.get(s.id)||{s,x,ou:new Map};const c=i+'.'+o;if(!m.ou.has(c))m.ou.set(c,[i,o,k,0]);m.ou.get(c)[3]+=s.q??1;M.set(s.id,m)})));
  const l=[...M.values()].sort((a,b)=>a.x[0].localeCompare(b.x[0],LG));$('nbr').textContent=$p(l.length,$q`objet`,$q`objets différents`);
  const pg=trouverPages(w);$('respg').innerHTML=pg;$('respg').hidden=!pg;
  $('reso').innerHTML=l.map(m=>`<div class="row">${icone(m.x[1])}<div><b>${esc(m.x[0])} ${rk(m.x[2])}</b><div class="ou">${[...m.ou.values()].map(([i,o,k,q])=>`<button data-l="${i}" data-oo="${o}" data-k="${k}">${esc(nomDe(S.L[i]))}${numero(S.L[i])}${m.s.q!=null||q>1?` <small>× ${nb(q)}</small>`:''}</button>`).join('')}</div></div></div>`).join('')||(pg?'':`<p class="hint">${$t`Rien ne correspond dans cette partie.`}</p>`);
}

/* ---- Constructeur de vaisseau ---- */
const TY={Fighter:['Chasseur',['Fuselage','Propulseur','Ailes']],Dropship:['Transporteur',['Cockpit','Propulseur','Ailes']],Scientific:['Explorateur',['Coque','Aile gauche','Aile droite']],Sail:['Solaire',['Fuselage','Voile','Ailes']],Royal:['Exotique'],Alien:['Vaisseau vivant']};
/* Vaisseaux sans pièces détachées : le jeu tire leur forme de leur numéro d'apparence. Nom du modèle 3D de chacun. */
const SANS={'Exotique':'Exotique','Vaisseau vivant':'Vivant'},DEPART_V=['SHIPJUMP1','LAUNCHER','HYPERDRIVE','SHIPSHIELD','SHIPGUN1'],DEPART_A=['SHIPJUMP_ALIEN','LAUNCHER_ALIEN','WARP_ALIEN','SHIELD_ALIEN','SHIPGUN_ALIEN','SHIPLAS_ALIEN'];
/* Numéros de calmars partagés par des joueurs (nmseeds.club, forum Steam) : la règle du jeu qui donne un calmar n'est pas connue. Les couleurs sont celles qu'ils décrivent. */
const CALMARS=[['0xDA3074098E00F8B0','Rouge','#b3261e'],['0x29543CE926BB00D6','Orange','#d9701e'],['0xC17136C3592BCEB5','Jaune','#e0b32a'],['0x89CA4E880170B6BD','Vert clair','#8ecb7a'],['0x7BE30332B0F24AB2','Vert foncé','#2f5d3a'],['0x7FFCD688A74DBA3D','Turquoise','#3fb8b0'],['0xDA41E8FEF4EC8FA1','Bleu','#2f62b5'],['0x682846EF55AB253B','Violet','#6b3fa0'],['0xDA3B84F0FB0D3458','Beige','#cbb48c'],['0x7855F72BBDEC03B7','Blanc','#e9e9e6']];
const teinteCalmar=g=>{const c=CALMARS.find(x=>x[0]===g);return c&&{x_squidsclass_trim:c[2]}};
const choixForme=(sous,v,graine)=>({pick:sous==='Exotique'?{_SCLASSSHIP_:v==='calmar'?'_SCLASSSHIP_SQUIDXRARE':'_SCLASSSHIP_ROYAL'}:{},graine});
window.DATA={get ships(){return DON.pieces}};
const pieces=()=>DON.pieces[B.ty].map((l,i)=>l[B.p[i]]),court=n=>n.replace(/^(Fuselage|Cockpit|Coque|Ailes?|Voile solaire|Moteurs?)\s+(de |en (?=[a-z]{2}))?/,'').replace(/\ben ([a-z])\b/i,(_,c)=>'en '+c.toUpperCase()).replace(/^./,c=>c.toUpperCase());
const coques=()=>S.L.filter(l=>l.k==='ship'&&COQUES[l.sous]),coqueVisee=()=>B.dest[0]==='s'?coques().find(l=>'s'+l.i===B.dest):null;
/* Aile de chasseur, avec ou sans l'aileron central quand le jeu a les deux. */
const ailette=oui=>{const F=DON.pieces.Fighter[2],n=F[B.p[2]].replace(/_FI$/,'');B.p[2]=Math.max(F.indexOf(n),oui?F.indexOf(n+'_FI'):-1)};
const soutes=()=>S.L.flatMap((l,i)=>l.inv.flatMap((v,o)=>v.t||v.fige?[]:[{k:i+'.'+o,l,v,n:nomDe(l)+rang(l,S.L)+(l.inv.length>2||v.nom===$t`Cargaison`?', '+bas(v.nom):''),libre:v.a.filter((s,j)=>!s&&v.on[j]).length}])).filter(x=>x.v.on.some(Boolean));
const dTypes=()=>{$('types').innerHTML=Object.entries(TY).map(([k,[n]])=>`<button data-ty="${k}" aria-pressed="${k===B.ty}">${$t(n)}</button>`).join('')+`<button data-a="corvetteNeuve">${$t`Corvette`}</button>`};
/* Ce que devient le vaisseau : un nouveau dans la collection, des pièces détachées, ou la forme d'un vaisseau déjà là. */
const choixDevenir=(m,V,D)=>{const place=S.libresV.length>0;
  $('bmode').innerHTML=[['neuf',$t`Ajouter à ma collection`,place],['pieces',$t`Recevoir les pièces`,D],['modif',$t`Modifier un vaisseau`,V]].map(([k,n,ok])=>`<button data-bm="${k}" aria-pressed="${k===m}" ${ok||k===m?'':'disabled'}>${n}</button>`).join('');
  $('bdest').hidden=m==='neuf';$('bnom').hidden=m!=='neuf'};
const placesV=()=>{const n=S.L.filter(l=>l.k==='ship').length;return S.libresV.length?$t`Tu as ${n} vaisseaux sur ${n+S.libresV.length}.`:$t`Les 12 places de vaisseau sont prises. Supprime un vaisseau pour en libérer une.`};
const classesV=()=>`<div><h2>${$t`Classe`}</h2><div class="seg cls" role="group" aria-label="${$t`Classe`}" style="margin-top:8px">${[...RANGS].map(r=>`<button data-co="${r}" style="--c:var(--${r})" aria-pressed="${r===B.c}" aria-label="${$t`Classe ${r}`}">${r}</button>`).join('')}</div></div>`;
/* Exotiques et vaisseaux vivants : un modèle, un numéro, et la collection pour seule destination. */
function dBuildS(){
  const ex=B.ty==='Royal',V=ex?[['royal',$t`Royal`],['calmar',$t`Calmar`]]:[['vivant',$t`Vaisseau vivant`],['spectre',$t`Spectre`]];if(!V.some(x=>x[0]===B.v)){B.v=V[0][0];B.g=''}
  B.dest='neuf';B.g||=B.v==='calmar'?CALMARS[0][0]:graineSort();const fixe=B.v==='spectre',calmar=B.v==='calmar',sous=TY[B.ty][0];
  view3d($('stage'),fixe?'Spectre':SANS[sous],fixe?{}:choixForme(sous,B.v,B.g),calmar?teinteCalmar(B.g):undefined);dTypes();choixDevenir('neuf',false,false);
  $('names').innerHTML=`<h2 style="font-size:20px">${$t`${V.find(x=>x[0]===B.v)[1]}, classe ${'S'}`}</h2>`;$('btitre').textContent=$t`Construire un vaisseau`;
  $('bgo').textContent=$t`Ajouter à ma collection`;$('bgo').dataset.a='creerVaisseau';$('bgo').disabled=!S.libresV.length;$('borig').hidden=$('bvue').hidden=true;$('bhas').hidden=fixe;
  $('bnote').textContent=placesV()+` ${$t`Le jeu ne vend pas ces vaisseaux en pièces détachées : ils rejoignent directement ta collection, avec leurs caractéristiques maximales, toutes leurs cases ouvertes et leurs technologies de départ.`} `
    +(fixe?$t`Les teintes en jeu peuvent différer de l’aperçu.`:calmar?$t`L’aperçu montre la forme d’un calmar, avec une couleur approchée. En jeu, les couleurs viennent du numéro.`:$t`Pour ce modèle, le jeu calcule la forme et les couleurs à partir du numéro d’apparence. L’aperçu montre donc un exemple : le résultat en jeu sera différent.`);
  $('parts').innerHTML=`<div><h2>${$t`Modèle`}</h2><div class="pick formes">${V.map(([k,n])=>`<button data-bv="${k}" aria-pressed="${k===B.v}">${n}</button>`).join('')}</div>${ex?'':`<p class="hint">${$t`Le Spectre est le vaisseau vivant offert par une expédition. Il a toujours la même forme.`}</p>`}</div>`
    +(calmar?`<div><h2>${$t`Couleur`}</h2><div class="pick teintes">${CALMARS.map(([g,n,c])=>`<button data-bg="${g}" aria-pressed="${g===B.g}"><i style="background:${c}"></i>${$t(n)}</button>`).join('')}</div><p class="hint">${$t`Ces numéros sont partagés par des joueurs, qui décrivent ainsi leur couleur. L’éditeur ne peut pas les vérifier.`}</p></div>`:'')
    +(fixe?'':`<div><h2><label for="bgr">${$t`Numéro d’apparence`}</label></h2><input id="bgr" value="${B.g.slice(2)}" maxlength="18" autocomplete="off" spellcheck="false"><p class="hint">${$t`Tu peux coller ici le numéro d’un vaisseau du même type qui te plaît, trouvé sur un site de partage.`}</p></div>`)
    +`<div><h2>${$t`Classe`}</h2><p class="hint">${$t`Toujours S pour ces vaisseaux.`}</p></div>`;
}
function dBuild(){
  if(!DON.pieces[B.ty])return dBuildS();
  const cv=coqueVisee();if(cv&&COQUES[cv.sous]!==B.ty)B.dest='';const cible=coqueVisee(),sci=B.ty==='Scientific',p=pieces().map(obj),memes=sci&&B.p[1]===B.p[2],D=soutes();
  view3d($('stage'),B.ty,pieces(),coqueVisee()?.look.teintes);
  if(!cible&&!(B.dest==='neuf'&&S.libresV.length)&&!D.some(x=>x.k===B.dest&&x.libre>=4))B.dest=S.libresV.length?'neuf':(D.find(x=>x.libre>=4&&x.l.k==='ship'&&x.l.i===S.cur)||D.find(x=>x.libre>=4))?.k||'';
  const V=coques().filter(l=>COQUES[l.sous]===B.ty),neuf=B.dest==='neuf';dTypes();choixDevenir(neuf?'neuf':cible?'modif':'pieces',V.length>0,D.some(x=>x.libre>=4));$('bhas').hidden=false;
  $('names').innerHTML=`<h2 style="font-size:20px">${esc((memes?[p[0][0],p[1][0]+` ${$t`des deux côtés`}`]:p.map(x=>x[0])).join(', '))}${cible?'':neuf?$t`, classe ${B.c}`:`${$t`, réacteur`} `+B.c}</h2>`;
  $('btitre').textContent=cible?`${$t`Modifier`} `+nomDe(cible):$t`Construire un vaisseau`;$('bgo').textContent=cible?$t`Appliquer à ce vaisseau`:neuf?$t`Ajouter à ma collection`:$t`Ajouter les 4 pièces`;$('bgo').dataset.a=cible?'reformer':neuf?'creerVaisseau':'envoyer';$('borig').hidden=!cible?.look.pieces.length;$('bvue').hidden=!cible||!!cible.look.pieces.length;
  $('bnote').textContent=cible?(cible.look.pieces.length?'':`${$t`La sauvegarde ne dit pas quelles pièces ce vaisseau porte aujourd’hui. Pour le voir sur sa page, choisis les mêmes pièces qu’en jeu, puis « Aperçu seulement » : ta sauvegarde ne change pas. « Appliquer à ce vaisseau » change au contraire sa forme en jeu.`} `)+$t`Son nom, sa classe, son équipement et sa soute sont gardés. « Forme du numéro », disponible ensuite, efface les pièces : le jeu calcule alors la forme à partir du numéro du vaisseau. À éviter pour un vaisseau assemblé par toi, qui perdrait ses pièces. Les teintes en jeu peuvent différer de l’aperçu.`:neuf?placesV()+` ${$t`Le vaisseau est prêt à voler, sans rien assembler en jeu. Il reçoit les caractéristiques maximales de sa classe, toutes ses cases ouvertes et cinq technologies de départ.`} ${$t`Les teintes en jeu peuvent différer de l’aperçu.`}`:$t`Les 4 pièces sont le fuselage, ses éléments et le réacteur de la classe choisie. Tu assembles ensuite le vaisseau en jeu, au fabricateur d’une station spatiale. Les détails de l’aperçu viennent du jeu, mais les teintes peuvent différer.`;
  $('dest').innerHTML=(cible?V.map(l=>`<option value="s${l.i}">${esc(nomDe(l)+rang(l,S.L))}</option>`):D.map(x=>`<option value="${x.k}" ${x.libre<4?'disabled':''}>${esc(x.n)} (${$p(x.libre,$q`case libre`,$q`cases libres`)})</option>`)).join('');$('dest').value=B.dest;$('bgo').disabled=!B.dest;
  const y=[...$('parts').querySelectorAll('.pick')].map(e=>e.scrollTop),ordre=B.ty==='Sail'?[0,1,2]:sci?(B.pair?[0,1]:[0,1,2]):[0,2,1];
  const FI=B.ty==='Fighter'&&DON.pieces.Fighter[2],aile=FI&&FI[B.p[2]].replace(/_FI$/,'');
  $('parts').innerHTML=ordre.map(i=>`<div><h2>${sci&&B.pair&&i?$t`Ailes`:$t(TY[B.ty][1][i])}</h2>${sci&&i===1?`<label class="chk"><input type="checkbox" id="pair" ${B.pair?'checked':''}><span>${$t`La même aile des deux côtés`}</span></label>`:''}${FI&&i===2?`<label class="chk"><input type="checkbox" id="fin" ${FI[B.p[2]].endsWith('_FI')?'checked':''} ${FI.includes(aile+'_FI')?'':'disabled'}><span>${$t`Avec un aileron central`}</span></label>`:''}<div class="pick">${DON.pieces[B.ty][i].map((x,j)=>FI&&x.endsWith('_FI')?'':`<button data-pi="${i}" data-j="${j}" aria-pressed="${FI&&i===2?x===aile:B.p[i]===j}" title="${esc(obj(x)[0])}">${icone(obj(x)[1])}${esc(court(obj(x)[0]))}</button>`).join('')}</div></div>`).join('')
    +(cible?'':neuf?classesV():`<div><h2>${$t`Réacteur`}</h2><div class="cores">${[...RANGS].map(r=>`<button data-co="${r}" aria-pressed="${B.c===r}" aria-label="${$t`Classe ${r}`}">${icone(obj('SHIP_CORE_'+r)[1])}</button>`).join('')}</div><p class="hint">${$t`Classe ${B.c}. Il fixe la classe du vaisseau.`}</p></div>`);
  $('parts').querySelectorAll('.pick').forEach((e,k)=>e.scrollTop=y[k]||0);
}

/* ---- Constructeur de multi-outil ---- */
/* Pièces des bâtons : l'objet du jeu, puis le numéro que la sauvegarde utilise pour la même pièce. */
const BATON=[['Tête','HEAD',{STAFF_HEAD1:'2',STAFF_HEAD2:'3',STAFF_PART_C:'1',STAFF_HEAD4A:'5',STAFF_HEAD4B:'5A',STAFF_HEAD5:'6',STAFF_HEAD6:'7'}],
  ['Cœur','CORE',{STAFF_CORE1:'2',STAFF_CORE2:'3',STAFF_PART_B:'1',STAFF_CORE4:'5',STAFF_CORE5:'6',STAFF_CORE6:'7'}],
  ['Manche','POLE',{STAFF_POLE1:'2',STAFF_POLE2:'3',STAFF_PART_A:'1',STAFF_POLE4:'5',STAFF_POLE5:'6',STAFF_POLE6:'7'}]];
const VARIE=['classic','atlas','sentinel','royal'],DEPART=['LASER','SCAN1','SCANBINOC1','BOLT','TERRAINEDITOR'];
const graineLue=t=>{const m=t.trim().toUpperCase().match(/^(?:0X)?([1-9A-F][0-9A-F]{0,15})$/);return m&&'0x'+m[1]};
const auSort=l=>l[Math.random()*l.length|0],graineSort=()=>'0x'+[...crypto.getRandomValues(new Uint8Array(8))].map((x,i)=>(i?x:x|16).toString(16).padStart(2,'0')).join('').toUpperCase();
const piecesBaton=look=>BATON.map(([,n,P])=>{const v=look.pieces.find(x=>x.startsWith('STAFF_'+n+'_'))?.slice(n.length+7);return Object.keys(P).find(k=>P[k]===v)||Object.keys(P)[0]});
/* Reprend dans le constructeur les pièces du vaisseau choisi, quand elles sont connues. */
const viserCoque=()=>{const l=coqueVisee();if(!l)return;B.ty=COQUES[l.sous];const r=lirePieces(B.ty,connues(l));if(r){B.p=r;B.fin=B.ty==='Fighter'&&DON.pieces.Fighter[2][r[2]].endsWith('_FI');B.pair=r[1]===r[2]}};
const outilsL=()=>S.L.filter(l=>l.k==='tool'),outilVise=()=>outilsL().find(l=>l.i+''===K.to);
const allure=()=>({modele:K.m,graine:K.g,pieces:K.m==='staff'?K.p.map((x,i)=>`STAFF_${BATON[i][1]}_${BATON[i][2][x]}`):[],...(K.m==='classic'?{grand:K.fam!=='rifle'}:{})});
const choixPieces=look=>Object.fromEntries(look.pieces.map(x=>{const [,g,n]=x.match(/^STAFF_([A-Z]+)_(\w+)$/)||[];return['_STAFF'+g+'_','_STAFF'+g+'_'+n]}));
function dBuildO(){
  K.g||=graineSort();const T=outilsL(),place=S.libres.length>0,baton=K.m==='staff',look=allure();
  if(!outilVise()&&(K.to!=='neuf'||!place))K.to=place?'neuf':T[0]?.i+'';const l=outilVise();
  view3d($('stageo'),K.m,{pick:choixPieces(look),graine:K.g});
  $('nameso').innerHTML=`<h2 style="font-size:20px">${$t`${$t(MODELES[K.m][1])}${K.m==='classic'?', '+bas($t(FAMT[K.fam])):''}, classe ${K.c}`}</h2>`+(baton?`<p style="margin:4px 0 0;color:var(--soft)">${esc(K.p.map(x=>obj(x)[0]).join(', '))}</p>`:'');
  $('kto').innerHTML=`<option value="neuf" ${place?'':'disabled'}>${$t`Un nouvel outil dans ma collection (${T.length} sur ${T.length+S.libres.length} places)`}</option>`+T.map(x=>`<option value="${x.i}">${$t`Changer l’apparence de : ${esc(nomDe(x))}`}</option>`).join('');$('kto').value=K.to;
  $('ktitre').textContent=l?`${$t`Modifier`} `+nomDe(l):$t`Construire un multi-outil`;$('knom').hidden=!!l;$('kgo').textContent=l?$t`Appliquer à cet outil`:$t`Ajouter à ma collection`;
  $('knote').textContent=(l?$t`Son nom, ses technologies et ses cases sont gardés. Ses caractéristiques s’adaptent au modèle et à la classe choisis.`:$t`Tes autres outils ne changent pas. Le nouveau reçoit les caractéristiques maximales de sa classe, 60 cases ouvertes et cinq technologies de départ.`)
    +(VARIE.includes(K.m)?` ${$t`Pour ce modèle, le jeu calcule la forme et les couleurs à partir du numéro d’apparence. L’aperçu montre donc un exemple : le résultat en jeu sera différent.`}`:` ${$t`Les teintes en jeu peuvent différer de l’aperçu.`}`);
  const y=[...$('partso').querySelectorAll('.pick')].map(e=>e.scrollTop);
  $('partso').innerHTML=`<div><h2>${$t`Modèle`}</h2><div class="pick modeles">${Object.entries(MODELES).map(([k,[,n]])=>`<button data-km="${k}" aria-pressed="${k===K.m}"><img src="vig-${k}.webp" alt="">${$t(n)}</button>`).join('')}</div></div>`
    +(baton?BATON.map(([n,,P],i)=>`<div><h2>${$t(n)}</h2><div class="pick">${Object.keys(P).map(x=>`<button data-kp="${i}" data-j="${x}" aria-pressed="${K.p[i]===x}">${icone(obj(x)[1])}${esc(obj(x)[0])}</button>`).join('')}</div></div>`).join(''):'')
    +(K.m==='classic'?`<div><h2>${$t`Type`}</h2><select id="kfam" aria-label="${$t`Type d’outil`}">${Object.entries(FAMT).map(([k,n])=>`<option value="${k}" ${K.fam===k?'selected':''}>${$t(n)}</option>`).join('')}</select><p class="hint">${$t`Il fixe les limites des caractéristiques.`}</p></div>`:'')
    +(VARIE.includes(K.m)?`<div><h2><label for="kgr">${$t`Numéro d’apparence`}</label></h2><input id="kgr" value="${K.g.slice(2)}" maxlength="18" autocomplete="off" spellcheck="false"><p class="hint">${$t`Tu peux coller ici le numéro d’un outil qui te plaît, trouvé sur un site de partage.`}</p></div>`:'')
    +`<div><h2>${$t`Classe`}</h2><div class="seg cls" role="group" aria-label="${$t`Classe`}" style="margin-top:8px">${[...RANGS].map(r=>`<button data-kc="${r}" style="--c:var(--${r})" aria-pressed="${r===K.c}" aria-label="${$t`Classe ${r}`}">${r}</button>`).join('')}</div></div>`;
  $('partso').querySelectorAll('.pick').forEach((e,k)=>e.scrollTop=y[k]||0);$('kde').hidden=!baton&&!VARIE.includes(K.m);
}

/* ---- Frégates ---- */
let fr=0,nf={type:$t`Exploration`,race:'Explorers'};
const optT=(f,k)=>{const dispo=traitsDe(f.type).filter(([id])=>id===f.tr[k]||!f.tr.includes(id)).sort((a,b)=>b[1][3]-a[1][3]||a[1][1]-b[1][1]||b[1][5]-a[1][5]),act=f.tr[k],o=([id,t])=>`<option value="${id}" ${id===act?'selected':''}>${esc(t[0])} (${effetT(t)})</option>`;
  return`<option value="" ${act?'':'selected'}>${$t`Aucun trait`}</option>`+(act&&!dispo.some(x=>x[0]===act)?o([act,trait(act)||[act,0,0,1]]):'')+`<optgroup label="${$t`Bons traits`}">${dispo.filter(x=>x[1][3]).map(o).join('')}</optgroup><optgroup label="${$t`Défauts`}">${dispo.filter(x=>!x[1][3]).map(o).join('')}</optgroup>`};
function dFregates(){
  if(fr>=S.F.length)fr=S.F.length-1;const {min,max}=DON.fregates,place=30-S.F.length;
  $('l_fr').innerHTML=S.F.map((f,n)=>{const libre=!!DON.fregates.depart[f.type]&&!fixes(f.type),ouv=n===fr;return`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${rk(f.c)} ${esc(nomF(f))}</h2><p>${$t`${TYPEF[f.type]?$t(TYPEF[f.type]):esc(f.type)}, équipage ${RACEF[f.race]?$t(RACEF[f.race]):esc(f.race)}, ${$p(f.exp,$q`expédition`,$q`expéditions`)}${f.abime?`. <b>${$t`Endommagée`}</b>`:''}`}</p></div><span style="color:var(--soft)">${STATF.slice(0,4).map((x,k)=>`${$t(x)} ${f.st[k]}`).join(', ')}</span>${f.abime?`<button class="btn" data-a="reparer" data-n="${n}">${$t`Réparer`}</button>`:''}<button class="btn" data-fr="${n}" aria-expanded="${ouv}">${ouv?$t`Fermer`:$t`Modifier`}</button>
    ${!ouv?'':!f.ok?`<p class="hint">${$t`Cette frégate a une forme que l’éditeur ne connaît pas : elle n’est pas modifiable.`}</p>`:`<div class="fre"><div class="sbox"><div class="sh"><h2>${$t`Statistiques`}</h2><button class="btn go" data-a="fmax" ${f.st.slice(0,4).every(x=>x>=max)?'disabled':''}>${$t`Mettre au max`}</button></div>
      <div class="line"><label for="fnom">${$t`Nom`}</label><input id="fnom" maxlength="40" value="${esc(f.nom)}" placeholder="${$t`Nom choisi par le jeu`}" autocomplete="off"><button class="btn go" id="fnomok" data-a="fnomok" hidden>${$t`Valider`}</button>${boutonNom('nomFregate',n,true)}</div>
      ${DON.fregates.depart[f.type]?`<div class="line" style="flex-wrap:wrap"><label for="ftype">${$t`Type`}</label><select id="ftype">${opts(Object.keys(DON.fregates.depart).map(k=>[k,TYPEF[k]]),f.type)}</select><label for="frace">${$t`Équipage`}</label><select id="frace">${opts(Object.entries(RACEF),f.race)}</select></div>`:''}
      ${STATF.map((x,k)=>`<div class="st"><label for="f_${k}">${$t(x)}</label><input type="range" data-fs="${k}" min="${Math.min(0,f.st[k])}" max="${max}" step="1" value="${f.st[k]}" aria-label="${$t(x)}"><span class="nu"><input type="number" id="f_${k}" data-fs="${k}" min="${min}" max="${max}" step="1" value="${f.st[k]}"></span>${k===4?`<small>${$t`Plus il est bas, mieux c’est`}</small>`:''}</div>`).join('')}
      <p class="hint">${$t`Le jeu limite chaque statistique à ${max}. L’effet des traits est déjà compté dedans.`}</p></div>
      <div class="sbox"><div class="sh"><h2>${$t`Traits`}</h2>${libre?`<button class="btn go" data-a="ftraits" ${[...f.tr.slice(1)].sort()+''===meilleurs(f).sort()+''?'disabled':''}>${$t`Meilleurs traits`}</button>`:''}</div>
      <p style="margin:0"><b>${esc(trait(f.tr[0])?.[0]||$t`Aucun`)}</b><br><small style="color:var(--soft)">${$t`Spécialité, fixée par le type${trait(f.tr[0])?' ('+effetT(trait(f.tr[0]))+')':''}`}</small></p>
      ${[1,2,3,4].map(k=>libre?`<select data-ft="${k}" aria-label="${$t`Trait ${k+1}`}">${optT(f,k)}</select>`:`<p style="margin:0">${esc(trait(f.tr[k])?.[0]||$t`Aucun`)}</p>`).join('')}
      <p class="hint">${libre?$t`La classe dépend des traits : cinq bons traits donnent la classe S, quatre la A, trois la B. Un défaut en annule un bon.`:$t`Cette frégate est unique : ses traits ne changent pas.`}</p>
      <div class="line" style="flex-wrap:wrap"><button class="btn" data-a="fallure">${$t`Autre apparence`}</button><button class="btn" data-a="fsupprimer" ${S.F.length<2||f.part?'disabled':''}>${$t`Retirer de ma flotte`}</button></div>${f.part?`<p class="hint">${$t`Elle est en expédition : attends son retour pour la retirer.`}</p>`:''}</div></div>`}</div>`}).join('')
    +`<div class="sbox"><div class="sh"><h2>${$t`Ajouter une frégate`}</h2></div><div class="line" style="flex-wrap:wrap"><label for="ntype">${$t`Type`}</label><select id="ntype">${Object.keys(DON.fregates.depart).map(k=>`<option value="${k}" ${nf.type===k?'selected':''}>${$t(TYPEF[k])}</option>`).join('')}</select><label for="nrace">${$t`Équipage`}</label><select id="nrace">${Object.entries(RACEF).map(([k,n])=>`<option value="${k}" ${nf.race===k?'selected':''}>${$t(n)}</option>`).join('')}</select><button class="btn go" data-a="ajouterF" ${place>0?'':'disabled'}>${$t`Ajouter à ma flotte`}</button></div><p class="hint">${$t`Elle arrive en classe S, avec les meilleures statistiques de départ du jeu et les meilleurs traits. Son apparence est tirée au hasard. ${place>0?`${$t`${$p(place,$q`place libre`,$q`places libres`)} sur 30.`}`:$t`Ta flotte est complète.`}`}</p></div>`;
}

/* ---- Escadron ---- */
const piloteNeuf=()=>({la:true,race:auSort(Object.keys(RACEF)),type:auSort(TYPES_LIBRES),graineP:graineSort(),graineV:graineSort(),c:'S',traits:1+Math.floor(Math.random()*9e15)});
function dEscadron(){
  $('l_es').innerHTML=S.E.map((e,n)=>`<div class="shp">${e.la?apercuListe(COQUES[e.type]?{ty:COQUES[e.type],ids:exemple(COQUES[e.type]),ex:true}:SANS[e.type]?{ty:SANS[e.type],ids:choixForme(e.type,'',e.graineV),ex:true}:null):''}<div class="nom" style="padding-left:8px"><h2>${e.la?rk(e.c)+' ':''}${$t`Pilote ${n+1}`}</h2><p>${!e.ouvert?$t`Emplacement verrouillé`:e.la?$t`${$t(RACEF[e.race]||'Modèle inconnu')}, ${bas($t(e.type))}`:$t`Place libre`}</p></div>
    ${!e.ouvert?`<button class="btn" data-a="eouvrir" data-n="${n}">${$t`Débloquer`}</button>`:!e.la?`<button class="btn go" data-a="erecruter" data-n="${n}">${$t`Recruter un pilote`}</button>`:`<div class="seg cls" role="group" aria-label="${$t`Classe`}">${[...RANGS].map(r=>`<button data-ec="${r}" data-n="${n}" style="--c:var(--${r})" aria-pressed="${r===e.c}" aria-label="${$t`Classe ${r}`}">${r}</button>`).join('')}</div>
    <select data-en="${n}" data-ek="race" aria-label="${$t`Pilote ${n+1}`}">${opts([...(RACEF[e.race]?[]:[['','Modèle inconnu']]),...Object.entries(RACEF)],e.race)}</select><select data-en="${n}" data-ek="type" aria-label="${$t`Type de vaisseau`}">${opts([...(TYPES_LIBRES.includes(e.type)?[]:[[e.type,e.type]]),...TYPES_LIBRES.map(x=>[x,x])],e.type)}</select>
    <button class="btn" data-a="eallure" data-n="${n}">${$t`Autre apparence`}</button><button class="btn" data-a="erenvoyer" data-n="${n}">${$t`Renvoyer`}</button>`}</div>`).join('');dessinerVignettes();
}

/* ---- Monnaies et réputation ---- */
const embleme=k=>{const c=CAT[(k==='PIRATE_STAND'?'PIR_STAND':k)+'_UP'];return c?`<span class="emb">${icone(c[1])}</span>`:''};
function dAvoir(){
  const ids=Object.keys(S.R),plein=ids.every(k=>S.R[k]>=paliers(k).at(-1));
  $('av_c').innerHTML=`<div class="sbox"><div class="sh"><h2>${$t`Monnaies`}</h2></div>${Object.entries(MONNAIES).map(([k,id])=>`<div class="mon"><label for="m_${k}">${icone(CAT[id][1])}${esc(obj(id)[0])}</label><input type="number" id="m_${k}" data-mo="${k}" min="0" max="${MONNAIE_MAX}" step="1" value="${S.M[k]}"><button class="btn" data-a="mplein" data-n="${k}" aria-label="${$t`Mettre au max`} : ${esc(obj(id)[0])}" ${S.M[k]>=MONNAIE_MAX?'disabled':''}>${$t`Mettre au max`}</button></div>`).join('')}<p class="hint">${$t`Le jeu ne peut pas compter au-delà de ${nb(MONNAIE_MAX)}.`}</p></div>
    <div class="sbox"><div class="sh"><h2>${$t`Réputation`}</h2>${ids.length?`<button class="btn go" data-a="rmax" ${plein?'disabled':''}>${$t`Mettre au max`}</button>`:''}</div>
    ${ids.map(k=>{const v=S.R[k],p=paliers(k),suite=p.find(x=>x>v),n=$t(FACTIONS[k]);return`<div class="st"><label for="r_${k}">${embleme(k)}${n}</label><input type="range" data-re="${k}" min="${p[0]}" max="${p.at(-1)}" step="1" value="${v}" aria-label="${n}"><span class="nu"><input type="number" id="r_${k}" data-re="${k}" min="${p[0]}" max="${p.at(-1)}" step="1" value="${v}"></span><small>${suite==null?$t`Dernier palier atteint`:$t`Prochain palier à ${suite}`}</small></div>`}).join('')||`<p>${$t`Cette partie n’a pas encore de réputation enregistrée.`}</p>`}
    <p class="hint">${$t`C’est ta réputation générale. En dessous de 0, une faction se méfie de toi.`}</p></div>`+dLocale();
}
/* La réputation d'un seul système : le système actuel est choisi d'office. */
let sy=0;
const pretY=y=>Object.keys(y.v).every(k=>y.v[k]>=LOCALES[k]);
function dLocale(){
  if(!S.Y.length)return'';if(!S.Y[sy])sy=0;const y=S.Y[sy];
  return`<div class="sbox loc"><div class="sh"><h2>${$t`Réputation locale`}</h2><button class="btn go" data-a="ydirecteur" ${pretY(y)?'disabled':''}>${$t`Atteindre le niveau de directeur`}</button></div>
    <p class="hint">${$t`Chaque système visité a sa propre réputation. C’est elle qui compte pour devenir directeur de sa station.`}</p>
    <div class="line"><label for="ysys">${$t`Système`}</label><select id="ysys">${S.Y.map((x,n)=>`<option value="${n}" ${n===sy?'selected':''}>${esc(nomY(x))}${x.ici?` (${$t`système actuel`})`:''}</option>`).join('')}</select>${glyphes(y.ad)}</div>
    ${Object.keys(y.v).map(k=>{const v=y.v[k],[a,b]=paliersL(k),n=nomL(k);return`<div class="st"><label for="y_${k}">${embleme(k)}${n}</label><input type="range" data-ye="${k}" min="${a}" max="${b}" step="1" value="${v}" aria-label="${n}"><span class="nu"><input type="number" id="y_${k}" data-ye="${k}" min="${a}" max="${b}" step="1" value="${v}"></span><small>${v>=LOCALES[k]?$t`Suffisant d’ordinaire pour diriger la station`:$t`D’ordinaire, la station demande ${LOCALES[k]}`}</small></div>`}).join('')}
    <p class="hint">${$t`Seuls comptent le peuple qui vit dans ce système et la guilde présente dans sa station. Le noyau de la station affiche les conditions exactes et le prix en unités, 1 milliard d’ordinaire. Une station qui a déjà un directeur ne peut pas être prise.`}</p></div>`;
}

/* ---- Connaissances ---- */
let sv='t',svf='',svm=false,svn=200;
const FILTRES={p:{c:'Construction',f:'Fabrication'},r:{0:'Raffinage',1:'Cuisine'},m:RACEM};
const sait=(k,id)=>S.K[k][id]??inf.sait[k].has(id);
/* À appeler dans change() : une connaissance qui revient à son état de départ n'est plus une différence. */
const apprendre=(k,id,oui)=>{if(inf.sait[k].has(id)===oui)delete S.K[k][id];else S.K[k][id]=oui};
const savoirs=k=>k==='t'?SAV.t.map(id=>[id,'']):k==='p'?[...SAV.f.map(id=>[id,'f']),...SAV.c.map(id=>[id,'c'])]:k==='r'?SAV.r.map(r=>[r[0],r[4]+'']):Object.entries(SAV.m).map(([id,m])=>[id,m[0]+'']);
const detailR=r=>r[3].map(([id,n])=>obj(id)[0]+(n>1?' × '+n:'')).join(' + ');
/* Ce que montrent la recherche et les filtres, trié par nom. */
function savoirsVus(){
  const M=mots($('qs').value),R=sv==='r'&&new Map(SAV.r.map(r=>[r[0],r]));
  return savoirs(sv).filter(([,g])=>!svf||g===svf).map(([id,g])=>({id,g,n:nomSavoir2(id,R),d:R?detailR(R.get(id)):sv==='m'?$t(RACEM[g]):''}))
    .filter(x=>(!svm||!sait(sv,x.id))&&(!M.length||(t=>M.every(m=>t.includes(m)))(norm(x.n+' '+x.d)))).sort((a,b)=>a.n.localeCompare(b.n,LG));
}
const nomSavoir2=(id,R)=>R?obj(R.get(id)[1])[0]+(R.get(id)[2]>1?' × '+R.get(id)[2]:''):nomSavoir(sv,id);
async function dSavoirs(){
  if(!SAV){try{await chargerSavoirs()}catch{return dire($t`L’éditeur ne répond plus. Ferme cette fenêtre et relance-le.`)}if(page!=='savoirs')return}
  const n16=S.K.g.toString(2).replaceAll('0','').length,O=Object.entries(SAVOIRS).map(([k,n])=>{const l=savoirs(k);return[k,$t(n),$t`${nb(l.filter(x=>sait(k,x[0])).length)} sur ${nb(l.length)}`]});O.push(['g',$t`Glyphes`,$t`${n16} sur ${16}`]);
  $('sv_o').innerHTML=O.map(([k,n,c])=>`<button role="tab" data-sk="${k}" aria-selected="${k===sv}">${n} <small>${c}</small></button>`).join('');
  $('sv_b').hidden=sv==='g';
  if(sv==='g'){
    $('sv_l').innerHTML=`<div class="bar"><button class="btn go" data-a="gtous" ${n16>15?'disabled':''}>${$t`Tout apprendre`}</button></div><div class="gly">${Array.from({length:16},(_,i)=>`<button data-gl="${i}" aria-pressed="${!!(S.K.g>>i&1)}" aria-label="${$t`Glyphe ${i+1}`}" title="${$t`Glyphe ${i+1}`}"><span style="background-position:${i/15*100}% 0"></span></button>`).join('')}</div><p class="hint">${$t`Les glyphes composent l’adresse des portails. Avec les seize, tu peux aller partout.`}</p>`;return}
  $('sv_f').innerHTML=FILTRES[sv]?`<select id="svf" aria-label="${$t`Filtrer`}">${opts([['','Tout'],...Object.entries(FILTRES[sv])],svf)}</select>`:'';$('svm2').checked=svm;
  const l=savoirsVus(),reste=l.filter(x=>!sait(sv,x.id)).length,tri=svf||$('qs').value.trim();
  $('sv_t').innerHTML=`<button class="btn go" data-a="stout" ${reste?'':'disabled'}>${tri?$t`Apprendre ces résultats`:$t`Tout apprendre`}${reste?` (${nb(reste)})`:''}</button>`;
  $('sv_l').innerHTML=(l.length?`<div class="sav">${l.slice(0,svn).map(x=>{const o=sait(sv,x.id);return`<button data-sa="${esc(x.id)}" aria-pressed="${o}">${sv==='m'?'':icone(obj(sv==='r'?SAV.r.find(r=>r[0]===x.id)[1]:x.id)[1])}<span><b>${esc(x.n)}</b>${x.d?`<small>${esc(x.d)}</small>`:''}</span><i>${o?$t`Connu`:$t`Inconnu`}</i></button>`}).join('')}</div>`:`<p>${$t`Aucun résultat.`}</p>`)
    +(l.length>svn?`<button class="btn" data-a="splus" style="margin-top:14px">${$t`Afficher la suite (${nb(l.length-svn)})`}</button>`:'')
    +`<p class="hint">${{t:$t`Une technologie connue peut être fabriquée et installée en jeu.`,p:$t`Un plan connu permet de fabriquer un objet ou de construire un élément de base. Les éléments de base de la boutique vif-argent en font partie.`,r:$t`Une recette connue apparaît dans le catalogue du raffineur ou de la cuisine.`,m:$t`Un mot connu est traduit quand un extraterrestre te parle.`}[sv]}</p>`;
}

/* ---- Missions en cours ---- */
async function dMissions(){
  if(!MIS){try{await chargerMissions()}catch{return dire($t`L’éditeur ne répond plus. Ferme cette fenêtre et relance-le.`)}if(page!=='missions')return}
  const autre=inf.missions.version!==MIS.version,l=inf.missions.l.filter(m=>etapeM(m.id,m.p)).map(m=>{const p=S.Q[m.i]??m.p;return{...m,ici:p,saut:autre?0:etapeM(m.id,p).saut,change:p!==m.p}});
  // Celles qu'on peut débloquer d'abord, puis la mission suivie.
  const rang=m=>m.change||m.saut?0:m.id===inf.missions.suivie?1:2;l.sort((a,b)=>rang(a)-rang(b));
  $('mi_l').innerHTML=(autre?`<p>${$t`Le jeu a changé ses missions depuis cette version de l’éditeur. Elles restent verrouillées en attendant une mise à jour.`}</p>`:'')
    +(l.map(m=>`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${esc(titreM(m.id))}</h2><p>${esc(objectifM(m.id,m.ici))}</p>${m.saut&&!m.change?'':`<p><small>${m.change?$t`Étape passée. Il reste à enregistrer, puis à recharger la partie dans le jeu.`:$t`Verrouillée : cette étape se joue dans le jeu. Elle mène à un lieu, donne quelque chose ou prépare la suite.`}</small></p>`}</div>${m.id===inf.missions.suivie?`<span class="now">${$t`Mission suivie`}</span>`:''}${m.change?`<button class="btn" data-a="mremettre" data-n="${m.i}">${$t`Remettre comme avant`}</button>`:''}${m.saut?`<button class="btn" data-a="mpasser" data-n="${m.i}">${m.saut>1?$t`Passer ces ${m.saut} étapes`:$t`Passer cette étape`}</button>`:''}</div>`).join('')||`<p>${$t`Aucune mission en cours.`}</p>`);
}
const missionDe=b=>inf.missions.l.find(m=>m.i===+b.dataset.n);

/* ---- Étapes du voyage ---- */
const parcoursPret=async p=>{if(!PAR){try{await chargerParcours()}catch{dire($t`L’éditeur ne répond plus. Ferme cette fenêtre et relance-le.`);return false}}return page===p};
const PAGES_E=['Étapes','Peuples','Guildes','Autres compteurs'],STAT_MAX=2147483647,EN_SECONDES=['TIME','LONGEST_LIFE','LONGEST_LIFE_EX'];let ep=0;
const compteur=id=>S.J[id]??inf.stats[id],monterA=(id,v)=>{if(v===inf.stats[id])delete S.J[id];else S.J[id]=v};
const dernier=id=>PAR.niveaux[id]?.[0].at(-1);
/* Une partie récente peut ne pas connaître tous les compteurs : seuls ceux qu'elle contient sont montrés. */
function etapesVues(){const M=mots($('qe').value);return PAR.stats.filter(s=>inf.stats[s[0]]!=null&&(M.length?(t=>M.every(m=>t.includes(m)))(norm(TXT[s[3]]+' '+TXT[s[2]])):s[1]===ep))}
function palierE(id){const n=PAR.niveaux[id];if(!n)return EN_SECONDES.includes(id)?$t`En secondes`:'';
  const v=compteur(id),k=Math.max(0,n[0].findLastIndex(x=>v>=x)),suite=n[0][k+1],nom=n[1]?` · ${TXT[n[1][k]]}`:'';
  return esc($t`Palier ${k} sur ${n[0].length-1}`+nom)+(suite==null?'':`<br>${$t`Suivant à ${nb(suite)}`}`)+(EN_SECONDES.includes(id)?` ${$t`secondes`}`:'')}
async function dEtapes(){
  if(!await parcoursPret('etapes'))return;const q=$('qe').value.trim();
  $('et_o').innerHTML=PAGES_E.map((n,k)=>`<button role="tab" data-ep="${k}" aria-selected="${!q&&k===ep}">${$t(n)}</button>`).join('');
  const G=new Map;for(const s of etapesVues())G.has(s[2])?G.get(s[2]).push(s):G.set(s[2],[s]);
  $('et_l').innerHTML=[...G].map(([g,l])=>{const hauts=l.filter(s=>dernier(s[0])),faits=hauts.every(s=>compteur(s[0])>=dernier(s[0]));
    return`<div class="sbox eta"><div class="sh"><h2>${esc(TXT[g])}</h2>${hauts.length?`<button class="btn" data-a="emax" data-n="${g}" ${faits?'disabled':''}>${$t`Atteindre les derniers paliers`}</button>`:''}</div><div class="etl">${l.map(([id,,,n])=>`<label><span>${esc(TXT[n])}<small>${palierE(id)}</small></span><input type="number" data-ej="${id}" min="0" max="${STAT_MAX}" step="1" value="${compteur(id)}"></label>`).join('')}</div></div>`}).join('')||`<p>${$t`Aucun résultat.`}</p>`;
}

/* ---- Récompenses ---- */
let rc='s',rcf='',rcm=false,rcn=200;
const recu=(k,id)=>inf.recu[k].has(id),debloque=(k,id)=>recu(k,id)||!!S.G[k+':'+id];
function recompensesVues(){const M=mots($('qr').value);
  return PAR.rec[rc].filter(r=>!rcf||rc!=='s'||r[3]===+rcf).map(r=>({id:r[0],p:r[1],n:obj(r[1])[0],d:r[3]?$t`Expédition ${r[3]}`:''})).filter(x=>(!rcm||!debloque(rc,x.id))&&(!M.length||(t=>M.every(m=>t.includes(m)))(norm(x.n+' '+x.d))))}
async function dRecompenses(){
  if(!await parcoursPret('recompenses'))return;
  $('rc_o').innerHTML=Object.entries(RECOMPENSES).map(([k,n])=>`<button role="tab" data-rt="${k}" aria-selected="${k===rc}">${$t(n)} <small>${$t`${nb(PAR.rec[k].filter(r=>debloque(k,r[0])).length)} sur ${nb(PAR.rec[k].length)}`}</small></button>`).join('');
  const E=[...new Set(PAR.rec.s.map(r=>r[3]))];
  $('rc_f').innerHTML=rc==='s'?`<select id="rcf" aria-label="${$t`Filtrer`}"><option value="">${$t`Toutes les expéditions`}</option>${E.map(n=>`<option value="${n}" ${n==rcf?'selected':''}>${$t`Expédition ${n}`}</option>`).join('')}</select>`:'';$('rcm').checked=rcm;
  const l=recompensesVues(),reste=l.filter(x=>!debloque(rc,x.id)).length,tri=rc==='s'&&rcf||$('qr').value.trim();
  $('rc_t').innerHTML=`<button class="btn go" data-a="rtout" ${reste?'':'disabled'}>${tri?$t`Débloquer ces résultats`:$t`Tout débloquer`}${reste?` (${nb(reste)})`:''}</button>`;
  $('rc_l').innerHTML=(l.length?`<div class="sav">${l.slice(0,rcn).map(x=>{const o=debloque(rc,x.id);return`<button data-gain="${esc(x.id)}" aria-pressed="${o}" ${recu(rc,x.id)?'disabled':''}>${icone(obj(x.p)[1])}<span><b>${esc(x.n)}</b>${x.d?`<small>${x.d}</small>`:''}</span><i>${o?$t`Débloqué`:$t`À débloquer`}</i></button>`}).join('')}</div>`:`<p>${$t`Aucun résultat.`}</p>`)
    +(l.length>rcn?`<button class="btn" data-a="rplus" style="margin-top:14px">${$t`Afficher la suite (${nb(l.length-rcn)})`}</button>`:'')
    +`<p class="hint">${{s:$t`Les récompenses des expéditions passées, sans refaire l’expédition.`,t:$t`Les récompenses des diffusions Twitch.`,q:$t`Les objets de la boutique vif-argent, sans les payer. Ses éléments de base sont dans Connaissances, avec les plans.`,a:$t`Pièces d’apparence et objets spéciaux qui se gagnent autrement.`}[rc]} ${$t`Elles sont débloquées dans cette partie seulement, pas dans tes autres sauvegardes.`}</p>`;
}

/* ---- Apparence ---- */
let apc='';
const teinte=c=>c?`rgb(${c.map(x=>Math.round(x*255)).join()})`:'transparent',verrou=p=>p&&!inf.recu.q.has(p);
function couleurs(l){return l.map(([k,n])=>{const c=S.A.c[k],ouv=apc===k;return`<button class="tnt" data-ac="${k}" aria-expanded="${ouv}"><i style="background:${teinte(c)}"></i>${esc(TXT[n])}</button>${ouv?`<div class="pal" role="group" aria-label="${esc(TXT[n])}">${PAR.pal.map((p,j)=>`<button data-at="${j}" aria-pressed="${p+''===c+''}" aria-label="${$t`Couleur ${j+1}`}" style="background:${teinte(p)}"></button>`).join('')}</div>`:''}`}).join('')}
let pv='';
/* L'aperçu 3D du personnage. Si ses modèles manquent ou si la 3D est indisponible, la page reste utilisable sans lui. */
async function apercuP(a=S.A){
  const r=a&&peuple(a);$('ap_v').hidden=!r;if(!r)return;
  try{await view3d.personnage($('stagep'),a,r,pv)}catch(e){console.warn(e);$('ap_v').hidden=true}
}
async function dApparence(){
  if(!await parcoursPret('apparence'))return;const a=S.A;
  if(!a){$('ap_c').innerHTML=`<p style="margin-top:16px">${$t`Cette sauvegarde n’a pas la structure attendue.`}</p>`;apercuP();return}
  const r=peuple(a),looks=PAR.looks[r]||[],visage=PAR.races.find(x=>x[0]===r)?.[2],corps=a.o.BODYSHAPE??0,manque=aDebloquer(a,inf.recu.q);
  $('ap_c').innerHTML=`<div class="app"><div class="sbox"><div class="sh"><h2>${$t`Personnage`}</h2></div>
    <div class="chp"><label for="apr">${$t`Peuple`}</label><select id="apr">${r?'':`<option value="">${$t`À choisir`}</option>`}${opts(Object.entries(PEUPLES),r)}</select></div>
    ${r?`<div class="chp"><span>${$t`Tenues toutes prêtes`}</span><div class="lks">${looks.map((_,j)=>`<button class="btn" data-al="${j}" aria-label="${$t`Tenue ${j+1}`}">${j+1}</button>`).join('')}</div></div>
    ${ligne('apb',$t`Corpulence`,'data-ao="BODYSHAPE"',pc(corps),0,100,'',25)}${visage?ligne('apv',$t`Forme du visage`,'data-ao="HEADPOSE"',pc(a.o.HEADPOSE??0),0,90,'',10):''}
    <p class="hint">${$t`Changer de peuple ou de tenue remplace toute l’apparence. Ce sont les tenues que le jeu propose lui-même.`}</p>`:`<p class="hint">${$t`Cette partie n’a pas encore d’apparence personnalisée : choisis un peuple pour commencer.`}</p>`}</div>
   <div class="sbox"><div class="sh"><h2>${$t`Titre`}</h2></div><select id="apt" aria-label="${$t`Titre`}">${titreDe(S.B)?'':`<option value="" selected>${$t`Titre inconnu`}</option>`}${PAR.titres.map(x=>[x[0],nomTitre(x),x[1]<0]).sort((x,y)=>y[2]-x[2]||x[1].localeCompare(y[1],LG)).map(([k,n])=>`<option value="${k}" ${k===S.B?'selected':''}>${esc(n)}</option>`).join('')}</select>
    <p class="hint">${$t`Il s’affiche avec ton nom. Beaucoup de titres se gagnent en jeu : le jeu peut refuser un titre que tu n’as pas encore obtenu.`}</p></div>
   ${zones(a).map(z=>{const p=portee(a,z),T=p?.[3]||[],C=[...z[3],...(p?.[4]||[])];return`<div class="sbox"><div class="sh"><h2>${$t(ZONES[z[0]])}</h2></div>
    <select data-az="${z[0]}" aria-label="${$t(ZONES[z[0]])}">${p?'':`<option value="">${$t`Pièce inconnue`}</option>`}${z[2].map(x=>`<option value="${x[0]}" ${x===p?'selected':''}>${esc(nomPiece(x))}${verrou(x[2])?` (${$t`à débloquer`})`:''}</option>`).join('')}</select>
    ${T.map((k,j)=>`<div class="chp"><label for="ax_${k}">${T.length>1?$t`Motif ${j+1}`:$t`Motif`}</label><select id="ax_${k}" data-ax="${k}">${PAR.tex[k].map(([o,n],i)=>`<option value="${o}" ${o===a.t[k]?'selected':''}>${esc(n<0?$t`Motif ${i+1}`:TXT[n])}</option>`).join('')}</select></div>`).join('')}
    ${C.length?`<div class="tns">${couleurs(C)}</div>`:''}${z[0]==='BACKPACK'&&a.g.some(x=>/^CAPE_(?!NULL)/.test(x))?`<p class="hint">${$t`Avec une cape, le jeu remplace le sac à dos par un petit propulseur.`}</p>`:''}</div>`}).join('')}</div>
   ${manque.length?`<p class="hint">${$t`Cette tenue contient des pièces que tu n’as pas encore. Elles seront débloquées à l’enregistrement : ${manque.map(x=>obj(x)[0]).join(', ')}.`}</p>`:''}`;
  apercuP();
}

/* ---- Compagnons et œufs ---- */
let co='';
const ligne=(id,nom,data,v,min,max,note='',pas=1)=>`<div class="st"><label for="${id}">${nom}</label><input type="range" ${data} min="${min}" max="${max}" step="${pas}" value="${v}" aria-label="${nom}"><span class="nu"><input type="number" id="${id}" ${data} min="${min}" max="${max}" step="${pas}" value="${v}"></span>${note?`<small>${note}</small>`:''}</div>`;
const compagnon=()=>S.C.l.find(c=>c.o+c.i===co);
function dCompagnons(){
  const C=S.C,n=o=>C.l.filter(c=>c.o===o).length;
  $('l_co').innerHTML=(C.max?`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${$t`Emplacements`}</h2><p>${$t`${C.places} débloqués sur ${C.max}, ${n('Pets')} occupés`}</p></div><button class="btn" data-a="cplace" ${C.places<C.max?'':'disabled'}>${$t`Débloquer une place`}</button><button class="btn" data-a="cplaces" ${C.places<C.max?'':'disabled'}>${$t`Tout débloquer`}</button></div>`:'')
    +(C.l.map(c=>{const k=c.o+c.i,ouv=k===co,oeuf=c.o==='Eggs';return`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${esc(nomC(c))}</h2><p>${$t(LISTES_C[c.o])}${DON.climats[c.climat]?`, ${$t`climat d’origine : ${bas(DON.climats[c.climat])}`}`:''}${oeuf&&c.jour?`. <b>${$t`Prêt à éclore`}</b>`:''}</p></div>${oeuf&&!c.jour?`<button class="btn" data-a="ceclore" data-n="${k}">${$t`Rendre prêt à éclore`}</button>`:''}<button class="btn" data-co2="${k}" aria-expanded="${ouv}">${ouv?$t`Fermer`:$t`Modifier`}</button>
      ${!ouv?'':`<div class="fre"><div class="sbox"><div class="sh"><h2>${$t`Caractère`}</h2><button class="btn go" data-a="caime" ${c.conf>=100&&!c.hu.some(x=>x>0)?'disabled':''}>${$t`Heureux et confiant`}</button></div>
        <div class="line"><label for="cnom">${$t`Nom`}</label><input id="cnom" maxlength="30" value="${esc(c.nom)}" placeholder="${$t`Nom choisi par le jeu`}" autocomplete="off"></div>
        ${ligne('c_conf',$t`Confiance`,'data-cc="conf"',c.conf,0,100,$t`Elle grandit quand tu t’occupes de lui.`)}
        ${TRAITS_C.map((x,j)=>ligne('c_tr'+j,$t(x),`data-cc="tr${j}"`,c.tr[j],-100,100)).join('')}
        ${HUMEURS_C.map((x,j)=>ligne('c_hu'+j,$t(x),`data-cc="hu${j}"`,c.hu[j],0,100,j?'':$t`Plus c’est bas, mieux il se sent.`)).join('')}</div>
        <div class="sbox"><div class="sh"><h2>${$t`Apparence`}</h2></div>
        <div class="line"><label for="ctaille">${$t`Taille`}</label><input type="number" id="ctaille" min="0.2" max="5" step="0.05" value="${Math.round(c.taille*100)/100}" style="max-width:110px"></div><p class="hint">${$t`1 est la taille normale. Une très grande créature peut se coincer dans le décor.`}</p>
        <div class="line" style="flex-wrap:wrap"><button class="btn" data-a="ccouleur">${$t`Autres couleurs`}</button><button class="btn" data-a="crelacher">${$t`Relâcher`}</button></div></div></div>`}</div>`}).join('')
    ||`<p>${$t`Cette partie n’a ni compagnon ni œuf. Adopte une créature en jeu, enregistre, et elle apparaîtra ici.`}</p>`);
}

/* ---- Colonies ---- */
let cl=0;
function dColonies(){
  if(cl>=S.O.length)cl=0;
  $('l_cl').innerHTML=S.O.map((c,n)=>{const ouv=n===cl,mieux=STATS_O.every(([,a,b,h],k)=>h?c.st[k]>=b:c.st[k]<=Math.max(0,a))&&(c.pop==null||c.pop>=c.st[0]),place=c.atouts.length<ATOUTS_MAX;return`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${esc(c.nom||$t`Colonie`)}</h2><p>${[RACEF[c.race]||c.race==='Builders'?$t(RACEF[c.race]||'Autophages'):'',c.pop==null?'':$p(c.pop,$q`habitant`,$q`habitants`)].filter(Boolean).join(', ')}</p></div>${S.O.length>1?`<button class="btn" data-cl2="${n}" aria-expanded="${ouv}">${ouv?$t`Fermer`:$t`Modifier`}</button>`:''}
    ${!ouv?'':`<div class="fre"><div class="sbox"><div class="sh"><h2>${$t`Statistiques`}</h2><button class="btn go" data-a="omieux" ${mieux?'disabled':''}>${$t`Mettre au mieux`}</button></div>
      <div class="line"><label for="onom">${$t`Nom`}</label><input id="onom" maxlength="40" value="${esc(c.nom)}" autocomplete="off"></div>
      ${c.pop==null?'':ligne('o_pop',$t`Population`,'data-os="pop"',c.pop,0,Math.max(c.pop,c.st[0]))}
      ${STATS_O.map(([x,a,b,h],k)=>ligne('o_'+k,$t(x),`data-os="${k}"`,c.st[k],Math.min(a,c.st[k]),Math.max(b,c.st[k]),h?'':$t`Plus il est bas, mieux c’est`)).join('')}</div>
      <div class="sbox"><div class="sh"><h2>${$t`Particularités`}</h2></div>${c.atouts.map((x,k)=>{const a=atout(x);return`<div class="atout ${a&&!a[2]?'non':''}"><span><b>${esc(nomAtout(x))}</b>${a&&nomAtout(x)!==a[1]&&!a[1].includes('%')?`<small>${esc(a[1])}</small>`:''}</span><button class="btn" data-a="oretirer" data-n="${k}" aria-label="${$t`Retirer`} : ${esc(nomAtout(x))}">${$t`Retirer`}</button></div>`}).join('')||`<p style="margin:0">${$t`Aucune.`}</p>`}
      ${place?`<select id="oplus" aria-label="${$t`Ajouter une particularité`}"><option value="">${$t`Ajouter une particularité`}</option>${Object.entries(DON.perks).filter(([id,a])=>a[2]&&!a[3]&&!c.atouts.includes(id)).sort((a,b)=>a[1][0].localeCompare(b[1][0],LG)).map(([id,a])=>`<option value="${id}">${esc(a[0])} (${esc(bas(a[1]))})</option>`).join('')}</select>`:''}
      <p class="hint">${$t`Une colonie en a ${ATOUTS_MAX} au maximum. En jeu, elles viennent de tes décisions.`}</p></div></div>`}</div>`}).join('')
    ||`<p>${$t`Tu ne diriges aucune colonie dans cette partie. Prends-en une en charge en jeu, enregistre, et elle apparaîtra ici.`}</p>`;
}

/* ---- Bases, téléporteurs et voyage ---- */
let vg={g:null,t:''};
const glyphes=(a,c='')=>`<span class="adr ${c}" role="img" aria-label="${enGlyphes(a)}" title="${enGlyphes(a)}">${[...enGlyphes(a)].map(x=>`<span style="background-position:${parseInt(x,16)/15*100}% 0"></span>`).join('')}</span>`;
const partir=(ad,nom)=>{change(()=>S.V.vers={...ad,p:0,nom});dire($t`Destination choisie. Tu y seras au prochain chargement de la partie, une fois l’enregistrement fait.`,7000)};
const yAller=(ad,d)=>memeSysteme(ad,S.V.vers||inf.ici)?`<span class="now">${S.V.vers?$t`Destination`:$t`Tu es dans ce système`}</span>`:`<button class="btn" ${d}>${$t`Y aller`}</button>`;
function dVoyages(){
  if(vg.g==null)vg.g=inf.ici.g;const but=deGlyphes(vg.t,vg.g),v=S.V.vers;
  $('vo_c').innerHTML=`<div class="sbox"><div class="sh"><h2>${$t`Voyage rapide`}</h2>${v?`<button class="btn" data-a="vrester">${$t`Rester où je suis`}</button>`:''}</div>
     <p style="margin:0">${v?$t`Destination, galaxie ${DON.galaxies[v.g]}`:$t`Tu es ici, galaxie ${DON.galaxies[inf.ici.g]}`}</p>${glyphes(v||inf.ici)}
     <h3>${$t`Aller à une adresse de portail`}</h3><div class="gly pet">${Array.from({length:16},(_,i)=>`<button data-vg="${i.toString(16).toUpperCase()}" ${vg.t.length>11?'disabled':''} aria-label="${$t`Glyphe ${i+1}`}"><span style="background-position:${i/15*100}% 0"></span></button>`).join('')}</div>
     <div class="line" style="flex-wrap:wrap"><input id="vcode" value="${vg.t}" maxlength="12" spellcheck="false" autocomplete="off" aria-label="${$t`Adresse en 12 signes`}" placeholder="${$t`Ou colle ses 12 signes`}"><button class="btn" data-a="veffacer" ${vg.t?'':'disabled'}>${$t`Effacer`}</button></div>
     <div class="line" style="flex-wrap:wrap"><label for="vgal">${$t`Galaxie`}</label><select id="vgal">${DON.galaxies.map((x,i)=>`<option value="${i}" ${i===vg.g?'selected':''}>${i+1}. ${x}</option>`).join('')}</select><button class="btn go" data-a="valler" ${but?'':'disabled'}>${$t`Y aller`}</button></div>
     <p class="hint">${$t`Prends une adresse trouvée en jeu ou donnée par un autre joueur : une adresse inventée peut ne mener nulle part. Tu arrives aux commandes de ton vaisseau, dans l’espace.`}</p></div>
    <div class="sbox"><div class="sh"><h2>${$t`Combat spatial`}</h2><button class="btn" data-a="vcombat" ${inf.combat||S.V.combat?'disabled':''}>${$t`Provoquer un combat`}</button></div><p style="margin:0">${inf.combat||S.V.combat?$t`Un combat peut éclater dès ta prochaine distorsion.`:$t`Le jeu attend trois heures et cinq distorsions entre deux combats. Ce bouton supprime l’attente.`}</p></div>`;
  $('l_ba').innerHTML=S.Z.map((b,n)=>`<div class="shp"><div class="nom" style="padding-left:8px"><form data-ba="${n}" class="line" style="flex-wrap:wrap"><input value="${esc(b.nom)}" maxlength="40" aria-label="${$t`Nom de la base`}" autocomplete="off"></form><p>${$p(b.n,$q`élément construit`,$q`éléments construits`)}, ${$t`galaxie ${DON.galaxies[b.ad.g]}`}</p></div>${glyphes(b.ad,'pt')}${yAller(b.ad,`data-vb="${n}"`)}</div>`).join('')||`<p>${$t`Aucune base sur une planète.`}</p>`;
  $('l_te').innerHTML=S.T.map((x,n)=>`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${esc(x.nom||$t(TYPES_T[x.type]||'Destination'))}</h2><p>${$t(TYPES_T[x.type]||'Destination')}, ${$t`galaxie ${DON.galaxies[x.ad.g]||'?'}`}</p></div>${glyphes(x.ad,'pt')}<button class="btn" data-a="tfav" data-n="${n}" aria-pressed="${x.fav}">${x.fav?$t`Favori`:$t`Mettre en favori`}</button>${yAller(x.ad,`data-vt="${n}"`)}${/^Spacestation/.test(x.type)?`<button class="btn" data-a="tretirer" data-n="${n}">${$t`Retirer`}</button>`:''}</div>`).join('')||`<p>${$t`Aucune destination.`}</p>`;
}

/* ---- Langue ---- */
async function changerLangue(l){
  if(modifs().ordres.length){dire($t`Enregistre ou annule d’abord tes changements : changer de langue recharge la page.`,7000);return dessiner()}
  try{await api('langue',{langue:l});location.reload()}catch(e){dire(e.message);dessiner()}
}

/* ---- Mises à jour ---- */
let maj=null,majErr='',etape='';
async function chercherMaj(){majErr='';try{maj=await api('version')}catch(e){maj=null;majErr=e.message}if(S)dessiner()}
function dVersion(){
  $('vers_c').innerHTML=etape?`<h2>${esc(etape)}</h2><p>${$t`Laisse cette fenêtre ouverte : elle se rechargera toute seule.`}</p>`
    :majErr?`<h2>${$t`Recherche impossible`}</h2><p>${esc(majErr)}</p><button class="btn" data-a="chercherMaj">${$t`Réessayer`}</button>`
    :!maj?`<h2>${$t`Recherche en cours`}</h2>`
    :maj.nouvelle?`<h2>${$t`La version ${esc(maj.derniere)} est disponible`}</h2><p>${$t`Tu utilises la ${esc(maj.actuelle)}. Le téléchargement pèse ${nb(maj.taille/1e6)} Mo, et l’éditeur redémarre tout seul.`}</p>${maj.notes?`<div class="notes">${maj.notes.split(/\r?\n/).filter(x=>x.trim()).map(x=>`<p>${esc(x.replace(/^#+\s*|\*\*/g,'').replace(/^[-*]\s+/,'• '))}</p>`).join('')}</div>`:''}<button class="btn go" data-a="installerMaj">${$t`Installer et redémarrer`}</button>`
    :`<h2>${$t`L’éditeur est à jour`}</h2><p>${$t`Tu utilises la version ${esc(maj.actuelle)}.`}</p><button class="btn" data-a="chercherMaj">${$t`Chercher une mise à jour`}</button>`;
}
/* ---- À propos ---- */
const JEU_TESTE='7.16',GH='https://github.com/',DEPOT=GH+'clement669/nms-save-editor',AUTRE=GH+'clement669/nms-mod-config-menu';let numVersion='';
async function dApropos(){
  if(!numVersion){try{numVersion=(await api('ici')).actuelle}catch(e){return dire(e.message)}if(page!=='apropos')return}
  const lien=(u,n,d)=>`<a class="btn" href="${u}" target="_blank" rel="noopener">${n}${ico('lien')}</a>${d?`<span>${d}</span>`:''}`,lisez=LG==='fr'?'README.fr.md':'README.md';
  $('apr_c').innerHTML=`<div class="sbox"><div class="sh"><h2>Starwright ${esc(numVersion)}</h2><button class="btn" data-a="copierVersion">${$t`Copier la version`}</button></div>
     <p>${$t`Éditeur de sauvegarde`} · No Man’s Sky</p>
     <p>${$t`Créé par ${'Clément Gagnot (clement669)'}, avec le moteur open source de NMSE, de vectorcmdr.`}</p>
     <p>${$t`Testé avec la version ${JEU_TESTE} de No Man’s Sky. Code relu et retesté conjointement par le développeur lui-même ainsi que par l’IA Claude (Opus 5.6) en complément.`}</p>
     <p>${$t`Une copie de ta sauvegarde est faite avant chaque enregistrement. Comme tout logiciel libre, il est fourni sans garantie.`}</p></div>
    <div class="sbox"><h2>${$t`Merci à NMSE`}</h2><p>${$t`Lire et écrire correctement les sauvegardes de No Man’s Sky, c’est le plus difficile, et ce travail est celui de vectorcmdr. Un immense merci pour l’avoir fait, et pour l’avoir partagé.`}</p>
     <div class="liens">${lien(GH+'vectorcmdr/NMSE','NMSE (No Man’s Save Editor)')}${lien(GH+'vectorcmdr',$t`Profil GitHub de vectorcmdr`)}</div></div>
    <div class="sbox"><h2>${$t`Liens utiles`}</h2><div class="liens">${lien(DEPOT+'/issues',$t`Signaler un problème`)}${lien(DEPOT+'/blob/main/'+lisez,$t`Mode d’emploi`)}${lien(DEPOT+'/releases/latest',$t`Dernière version`)}${lien(DEPOT,$t`Code source`)}${lien(DEPOT+'/blob/main/LICENSE',$t`Licence AGPL v3`)}</div>
     <h3>${$t`Mon autre outil`}</h3><div class="liens">${lien(AUTRE+'/releases/latest','Startuner',$t`Un menu de réglages pour tes mods.`)}</div></div>
    <div class="sbox"><h2>${$t`Mentions`}</h2><p>${$t`Projet non officiel, sans lien avec Hello Games. No Man’s Sky, ses icônes et ses modèles appartiennent à Hello Games.`}</p>
     <p>${$t`© 2026 Clément Gagnot. L’éditeur est sous licence AGPL v3, comme NMSE.`}</p><p>${$t`Polices : Red Hat Display et Red Hat Text, sous licence SIL Open Font License. 3D : three.js, sous licence MIT.`} ${$t`Icônes : Tabler Icons, sous licence MIT.`}</p></div>`;
}
/* L'outil de réglage des mods : ouvert ou ramené devant. S'il est introuvable, on propose sa page. */
async function outilMods(){
  let e;try{e=(await api('outil-mods',{})).etat}catch(x){return dire(x.message)}
  if(e==='lance')dire($t`Startuner s’ouvre.`);
  if(e==='absent')dialogue($t`Régler tes mods`,`<p>${$t`Startuner change les réglages de tes mods sans que tu aies à ouvrir leurs fichiers. Il est gratuit, mais introuvable sur ce PC.`}</p><p>${$t`Tu l’as déjà ? Mets-le à jour et ouvre-le une fois : ce bouton l’ouvrira ensuite directement.`}</p>`,`<button class="btn" data-a="fermer">${$t`Fermer`}</button><a class="btn go" href="${AUTRE}/releases/latest" target="_blank" rel="noopener">${$t`Télécharger`}</a>`);
}
async function copierVersion(){const t=`Starwright ${numVersion}, No Man's Sky ${JEU_TESTE}`;try{await navigator.clipboard.writeText(t);dire($t`Copié : ${t}`)}catch{dire(t,9000)}}

async function installerMaj(){
  if(modifs().ordres.length)return dire($t`Enregistre ou annule d’abord tes changements : le redémarrage les ferait perdre.`,7000);
  const avant=maj.actuelle;etape=$t`Téléchargement et installation`;dessiner();
  try{await api('version',{})}catch(e){etape='';majErr=e.message;return dessiner()}
  etape=$t`Redémarrage`;dessiner();
  for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,500));try{if((await api('ici')).actuelle!==avant)return location.reload()}catch{}}
  etape='';majErr=$t`La nouvelle version est installée, mais ne répond pas. Ferme cette fenêtre, puis relance l’éditeur.`;dessiner();
}

/* ---- Copies de sécurité ---- */
let lc=null;
const RESUMES=new Map;let lecture=false;
/* L'essentiel d'une partie, pour comparer une copie à la partie actuelle. */
const resumer=r=>({h:r.heures,M:r.etat.M,L:r.etat.L.filter(l=>l.k==='ship'||l.k==='tool').map(l=>({k:l.k,n:nomDe(l),q:[l.k,l.i,l.sous,l.look?.graine||l.mod?.graine]+''}))});
const nomMonnaie=k=>obj(MONNAIES[k])[0],heuresDe=h=>$t`${nb1(h)} h`;
function resumeCopie(c){
  const r=RESUMES.get(c.nom);if(!r)return'<span class="sq" aria-hidden="true"></span>';if(r.erreur)return`<p>${$t`Le contenu de cette copie n’a pas pu être lu.`}</p>`;
  const n=k=>r.L.filter(l=>l.k===k).length,puce=(i,t,x='')=>`<li>${i}<span>${t}</span>${x}</li>`,vers=(a,b)=>a===b?`<b>${a}</b>`:`<b class="ec">${a} → ${b}</b>`;
  // d'un autre emplacement de sauvegarde : rien à comparer, on dit seulement ce qu'elle contient
  const ici=parties.find(p=>p.id===pid)?.fichier===c.fichier,a=ici?resumer({heures:inf.heures,etat:S0}):r,manque=(x,y,k)=>x.L.filter(l=>l.k===k&&!y.L.some(z=>z.q===l.q)).map(l=>esc(l.n)).join(', ');
  const E=[a.h.toFixed(1)!==r.h.toFixed(1)&&puce(ico('temps'),$t`Temps de jeu`,vers(heuresDe(a.h),heuresDe(r.h))),...Object.keys(MONNAIES).map(k=>a.M[k]!==r.M[k]&&puce(icone(CAT[MONNAIES[k]][1]),esc(nomMonnaie(k)),vers(nb(a.M[k]),nb(r.M[k])))),
    ...[['ship','vaisseaux',$t`Vaisseaux qui reviendraient`,$t`Vaisseaux qui disparaîtraient`],['tool','outils',$t`Multi-outils qui reviendraient`,$t`Multi-outils qui disparaîtraient`]].flatMap(([k,i,plus,moins])=>[[manque(r,a,k),plus],[manque(a,r,k),moins]].map(([l,t])=>l&&puce(ico(i),t,`<b class="ec">${l}</b>`)))].filter(Boolean);
  if(ici)return E.length?`<p>${$t`Si tu la restaures, par rapport à ta partie enregistrée :`}</p><ul class="ecarts">${E.join('')}</ul>`:`<p>${$t`Mêmes monnaies, vaisseaux, multi-outils et temps de jeu que ta partie enregistrée.`}</p>`;
  return`<ul class="ecarts">${puce(ico('temps'),$t`Temps de jeu`,`<b>${heuresDe(r.h)}</b>`)}${puce(ico('vaisseaux'),$t`Vaisseaux`,`<b>${n('ship')}</b>`)}${puce(ico('outils'),$t`Multi-outils`,`<b>${n('tool')}</b>`)}${Object.keys(MONNAIES).map(k=>puce(icone(CAT[MONNAIES[k]][1]),esc(nomMonnaie(k)),`<b>${nb(r.M[k])}</b>`)).join('')}</ul>`;
}
/* Une copie pèse plusieurs mégaoctets : on ne lit que celles qui sont à l'écran, l'une après l'autre. */
async function lireCopies(){
  if(lecture)return;lecture=true;
  try{for(;;){
    const h=$('main').getBoundingClientRect(),e=page==='copies'&&[...$('l_cop').querySelectorAll('[data-res]')].find(x=>{const r=x.getBoundingClientRect();return!RESUMES.has(x.dataset.res)&&r.bottom>h.top&&r.top<h.bottom});if(!e)break;
    const n=e.dataset.res;try{RESUMES.set(n,resumer(lire((await api('copies/'+encodeURIComponent(n))).donnees)))}catch{RESUMES.set(n,{erreur:true})}
    const z=[...$('l_cop').querySelectorAll('[data-res]')].find(x=>x.dataset.res===n),c=lc.find(x=>x.nom===n);if(z&&c)z.innerHTML=resumeCopie(c);
  }}finally{lecture=false}
}
$('main').addEventListener('scroll',()=>page==='copies'&&lireCopies());
async function dCopies(){
  $('oucop').textContent=`${$t`Elles sont rangées dans`} `+copies+'.';
  const d=()=>{$('l_cop').innerHTML=!lc?'':lc.map(c=>{const p=parties.find(x=>x.fichier===c.fichier),[,j,h]=c.nom.match(/^(\S+) (\S+)/)||[];return`<div class="shp"><div class="nom" style="padding-left:8px"><h2>${esc(p?titrePartie(p):c.fichier)}</h2><p>${$t`Copie du ${quand(j+'T'+h.replaceAll('-',':'))}`}</p></div><button class="btn" data-cop="${esc(c.nom)}">${ico('restaurer')}${$t`Restaurer`}</button><div class="res-c" data-res="${esc(c.nom)}">${resumeCopie(c)}</div></div>`}).join('')||`<p>${$t`Aucune copie pour l’instant.`}</p>`;lireCopies()};
  d();try{lc=await api('copies');if(page==='copies')d()}catch(e){dire(e.message)}
}

/* ---- Accueil : la partie d'un coup d'œil ---- */
let vueP=null;
function dAccueil(){
  const p=parties.find(x=>x.id===pid),v=S.L.findIndex(l=>l.k==='ship'&&l.i===S.cur),o=S.L.findIndex(l=>l.k==='tool'&&l.i===S.tcur),V=S.L[v],O=S.L[o],
    leg=(l,n,t)=>`<div class="nom"><small>${t}</small><h2>${rk(l.c)}<button class="nl" data-l="${n}">${esc(nomDe(l))}${numero(l)}</button></h2>${l.sous&&!nomDe(l).startsWith($t(l.sous))?`<p>${$t(l.sous)}</p>`:''}</div>${ico('chevron')}`;
  $('ac_t').innerHTML=`<h1>${esc(inf.nom||titrePartie(p))}</h1><p>${$t`Enregistrée le ${quand(p.date)}`}, ${$t`${nb(inf.heures)} h de jeu`}</p>`;
  $('ac_m').innerHTML=Object.keys(MONNAIES).map(k=>`<button data-mon="${k}" title="${$t`Clique pour modifier ce montant`}">${icone(CAT[MONNAIES[k]][1])}<span><b>${nb(S.M[k])}</b><small>${esc(nomMonnaie(k))}</small></span></button>`).join('');
  $('ac_v').hidden=!V;$('ac_o').hidden=!O;const vv=V&&vueDe(V);
  if(V){$('ac_vl').innerHTML=leg(V,v,$t`Vaisseau actuel`);$('ac_ex').hidden=!vv?.ex;if(vv)view3d($('ac_v3'),vv.ty,vv.ids,vv.teintes);else $('ac_v3').innerHTML=`<span class="sil fixe">${ico('vaisseaux')}</span>`}
  if(O){$('ac_ol').innerHTML=leg(O,o,$t`Outil actuel`);const h=apercuListe(vueDe(O),[640,400]);if(dAccueil.o!==h||!$('ac_o3').firstChild){$('ac_o3').innerHTML=h;dAccueil.o=h}}
  $('ac_pl').innerHTML=`<div class="nom"><small>${$t`Personnage`}</small><h2><button class="nl" data-p="apparence">${$t`Apparence`}</button></h2></div>${ico('chevron')}`;
  dRaccourcis();dConseils();dDepuis(true);dBilan();
  // le vaisseau d'abord ; le personnage et l'outil se dessinent ensuite, sans retarder l'affichage
  clearTimeout(dAccueil.t);dAccueil.t=setTimeout(async()=>{if(page!=='accueil')return;await apercuAccueil();if(page!=='accueil')return;dessinerVignettes();dDepuis()},60);
}
async function apercuAccueil(){
  const b=$('ac_p3'),non=()=>b.innerHTML=`<span class="sil fixe">${ico('personnage')}</span>`;if(!b.firstChild)b.innerHTML=silhouette('personnage');
  try{await chargerParcours();const a=S.A,r=a&&peuple(a);if(!r)return non();await(vueP??=creerVue()).personnage(b,a,r)}catch(e){console.warn(e);non()}
}

/* ---- Raccourcis épinglés sur l'accueil ----
   Un raccourci : p = une page, a = une action, ou l = un lieu (vaisseau, outil, coffre…) ; nom, ic et co = nom, icône et couleur choisis par le joueur.
   Un vaisseau ou un outil n'existe que dans une partie : m = son emplacement de sauvegarde, g = son numéro d'apparence, s = son type, pour le retrouver. */
let RAC=[],RE=null,qr='';
const RAC_DEPART=['cherche','corvetteNeuve','savoirs','missions','voyages','copies'].map(p=>({p}));
const RAC_ICONES=['etoile','coeur','drapeau','couronne','diamant','trophee','epees','cible','crane','feuille','fantome','nuit','alien','feu','eclair','mieux','cle','vaisseaux','outils','escadron','fregates','cargo','vehicules','coffres','exo','personnage','monde','voyages','colonies','compagnons','avoir','savoirs','missions','recompenses','loupe','ajouter'];
const RAC_COULEURS={mer:'#1d7f78',bleu:'#2a6fb8',violet:'#7d49ad',rose:'#b03f78',rouge:'#b53a36',orange:'#b85a14',or:'#94690f',vert:'#35804f',gris:'#53676c'};
const pagesR=()=>[['cherche',$t`Rechercher un objet`],...PAGES().filter(x=>x[0]!=='accueil')],iconeP=p=>({cherche:'loupe',version:'maj',apropos:'infos'})[p]||(CREER.includes(p)?'ajouter':p);
const couleurP=p=>({cherche:'bleu',corvetteNeuve:'vert',build:'vert',buildo:'vert',vaisseaux:'bleu',outils:'violet',avoir:'or',recompenses:'or',missions:'orange',savoirs:'violet',voyages:'rouge',copies:'mer'})[p]||'gris';
const propre=l=>l.k==='ship'||l.k==='tool',graineDe=l=>l.look?.graine||l.mod?.graine||'',emplacement=()=>{const p=parties.find(x=>x.id===pid);return p?place(p)+'':''};
const nouveauR=({p,a,l})=>p?{p}:a?{a}:{l:cleLieu(l),...propre(l)?{m:emplacement(),g:graineDe(l),s:l.sous||''}:{}};
/* Ce que vise un raccourci dans la partie ouverte. Un vaisseau peut avoir changé de place, ou d'apparence, mais pas les deux. */
function viseR(r){
  if(r.a){const x=GESTES()[r.a];return x?{a:r.a,n:x[0]}:null}
  if(r.p){const x=pagesR().find(x=>x[0]===r.p);return x?{p:r.p,n:x[1]}:null}
  if(r.m&&r.m!==emplacement())return null;
  const la=S.L.find(l=>cleLieu(l)===r.l),l=!r.m?la:la&&r.g&&graineDe(la)===r.g?la:r.g&&S.L.find(l=>r.l.startsWith(l.k||'?')&&graineDe(l)===r.g)||(la?.sous===r.s?la:null);
  return l?{l}:null}
const rangR=c=>RAC.findIndex(r=>{const v=viseR(r);return!!v&&(c.p?v.p===c.p:c.a?v.a===c.a:v.l===c.l)}),cibleR=k=>k[0]==='p'?{p:k.slice(1)}:k[0]==='a'?{a:k.slice(1)}:{l:S.L[+k.slice(1)]};
const iconeL=l=>({ship:'vaisseaux',tool:'outils',veh:'vehicules',cargo:'cargo'})[l.k]||(estCoffre(l)?'coffres':'exo'),couleurL=l=>({ship:'bleu',tool:'violet',veh:'orange',cargo:'rouge'})[l.k]||'mer';
const imageR=v=>v.l&&propre(v.l)?vueDe(v.l):null,iconeR=v=>v.a?GESTES()[v.a][1]:v.p?iconeP(v.p):iconeL(v.l),couleurR=(r,v)=>RAC_COULEURS[r.co]?r.co:v.a?GESTES()[v.a][2]:v.p?couleurP(v.p):couleurL(v.l);
const nomR=v=>v.l?esc(nomDe(v.l))+numero(v.l):v.n;
const vignetteR=(r,v)=>{const w=!RAC_ICONES.includes(r.ic)&&imageR(v);return`<span class="rci" style="--rc:${RAC_COULEURS[couleurR(r,v)]}">${w?apercuListe(w):ico(RAC_ICONES.includes(r.ic)?r.ic:iconeR(v))}</span>`};
const sousR=(r,v)=>{const t=[v.a&&!r.nom&&$t`Action`,r.nom&&nomR(v),v.l&&v.l.sous&&!estCoffre(v.l)&&!nomDe(v.l).startsWith($t(v.l.sous))&&$t(v.l.sous)].filter(Boolean).join(', '),c=v.l?.k&&v.l.c?rk(v.l.c):'';return t||c?`<p>${c}${t}</p>`:''};
const visiblesR=()=>RAC.map((r,i)=>({r,i,v:viseR(r)})).filter(x=>x.v||x.r.m&&x.r.m===emplacement());
function dRaccourcis(){
  const V=visiblesR(),it=(a,i,ic,t)=>`<button class="it" data-a="${a}" data-n="${i}">${ico(ic)}${t}</button>`;
  $('ac_r').innerHTML=V.map(({r,i,v},k)=>{const n=v?r.nom?esc(r.nom):nomR(v):esc(r.nom||$t`Introuvable`),b=!v?n:`<button class="nl" ${v.p==='corvetteNeuve'?'data-a="corvetteNeuve"':v.a?`data-a="geste" data-v="${v.a}"`:v.p?`data-p="${v.p}"`:`data-l="${S.L.indexOf(v.l)}"`}>${n}</button>`;
    return`<div class="rac lig${v?'':' perdu'}" role="listitem" data-rac="${i}" draggable="true">${v?vignetteR(r,v):`<span class="rci" style="--rc:${RAC_COULEURS.gris}">${ico('alerte')}</span>`}<div class="nom"><h3>${b}</h3>${v?sousR(r,v):`<p>${$t`N’est plus dans cette partie.`}</p>`}</div><div class="plus"><button class="btn" data-plus aria-haspopup="true" aria-expanded="false" aria-label="${$t`Autres actions`} : ${n.replace(/<[^>]*>/g,'')}" title="${$t`Autres actions`}">${ico('points')}</button><div class="pm" hidden>${v?it('racPerso',i,'palette',$t`Personnaliser`):''}${k?it('racAvant',i,'avant',$t`Déplacer avant`):''}${k<V.length-1?it('racApres',i,'apres',$t`Déplacer après`):''}${it('racRetirer',i,'supprimer',$t`Retirer de l’accueil`)}</div></div></div>`}).join('')
    +`<div role="listitem" style="display:grid"><button class="rac neuf" data-a="racAjouter">${ico('epingle')}<span>${$t`Épingler un raccourci`}</span></button></div>`;
}
/* Les raccourcis sont gardés à côté de l'éditeur, tout de suite, sans toucher à la sauvegarde. */
function garderR(N){
  const av=RAC;RAC=N;if(['accueil','vaisseaux','outils'].includes(page))dessiner();else epingle();
  return garderM('raccourcis',N).catch(e=>{if(RAC===N){RAC=av;dessiner()}dire(e.message)})}
/* Le bouton en forme de punaise, à droite du titre de chaque page. */
function epingle(){
  $('epb')?.remove();$('p_'+page).querySelector('.head>.wik')?.remove();const lieu=page==='lieu',h=$('p_'+page).querySelector('.head');if(!h||!lieu&&!pagesR().some(x=>x[0]===page))return;
  const o=rangR(lieu?{l:L()}:{p:page})>=0,t=o?$t`Retirer de l’accueil`:$t`Épingler à l’accueil`;
  const w=wikiDe();if(w)h.insertAdjacentHTML('beforeend',boutonWiki(w,lieu&&$t(L().sous||L().sans||'')||h.querySelector('h1').textContent));
  h.insertAdjacentHTML('beforeend',`<button class="btn epb" id="epb" data-a="racBasc" data-v="${lieu?'l'+vu:'p'+page}" aria-pressed="${o}" aria-label="${$t`Épingler à l’accueil`}" title="${t}">${ico('epingle')}</button>`)}
const deplacerR=(de,vers,apres)=>{if(de===vers)return;const N=[...RAC],[x]=N.splice(de,1);N.splice(vers-(de<vers)+(apres?1:0),0,x);garderR(N);const i=RAC.indexOf(x);$('ac_r').querySelector(`[data-rac="${i}"] [data-plus]`)?.focus({preventScroll:true})};
const voisinR=(b,d)=>{const V=visiblesR(),k=V.findIndex(x=>x.i===+b.dataset.n);if(V[k+d])deplacerR(V[k].i,V[k+d].i,d>0)};
function listeR(){
  const w=mots(qr),va=t=>{const n=norm(t);return w.every(q=>n.includes(q))},ligne=(v,cle)=>{const o=rangR(v)>=0;return`<button class="it" data-a="racBasc" data-v="${cle}" aria-pressed="${o}">${vignetteR({},v)}<b>${nomR(v)}</b>${v.l?.k&&v.l.c?rk(v.l.c):''}${ico('epingle')}</button>`};
  const lieux=f=>S.L.map((l,i)=>f(l)&&va(nomDe(l)+' '+(l.sous?$t(l.sous):''))?ligne({l},'l'+i):'').join('');
  const G=[[$t`Actions en un clic`,Object.entries(GESTES()).filter(x=>va(x[1][0])).map(([a,x])=>ligne({a,n:x[0]},'a'+a)).join('')],[$t`Pages`,pagesR().filter(x=>va(x[1]+' '+(x[2]||''))).map(x=>ligne({p:x[0],n:x[1]},'p'+x[0])).join('')],[$t`Vaisseaux`,lieux(l=>l.k==='ship')],[$t`Multi-outils`,lieux(l=>l.k==='tool')],[$t`Autres inventaires`,lieux(l=>!propre(l))]].filter(g=>g[1]);
  const e=$('rl'),y=e.scrollTop;e.innerHTML=G.map(([n,h])=>`<h3>${n}</h3>${h}`).join('')||`<p class="hint">${$t`Rien ne porte ce nom.`}</p>`;e.scrollTop=y;dessinerVignettes();
}
/* La fenêtre où l'on choisit le nom, l'icône et la couleur. */
function dPersoR(){
  const v=viseR(RE),img=imageR(v),ic=RAC_ICONES.includes(RE.ic)?RE.ic:'',def=iconeR(v),co=couleurR(RE,v),I=RAC_ICONES.includes(def)?RAC_ICONES:[def,...RAC_ICONES];
  $('rx').innerHTML=vignetteR(RE,v)+`<div class="nom"><h3>${RE.nom?esc(RE.nom):nomR(v)}</h3>${sousR(RE,v)}</div>`;
  $('ri').innerHTML=(img?`<button type="button" data-a="racIcone" data-v="" aria-pressed="${!ic}" aria-label="${$t`Image`}" title="${$t`Image`}">${vignetteR({co:RE.co},v)}</button>`:'')+I.map((k,i)=>`<button type="button" data-a="racIcone" data-v="${k}" aria-pressed="${ic?ic===k:!img&&k===def}" aria-label="${$t`Icône ${i+1}`}">${ico(k)}</button>`).join('');
  $('rt').innerHTML=Object.entries(RAC_COULEURS).map(([k,c],i)=>`<button type="button" data-a="racTeinte" data-v="${k}" aria-pressed="${k===co}" aria-label="${$t`Teinte ${i+1}`}"><i style="--rc:${c}"></i></button>`).join('');dessinerVignettes();
}
const refocus=(a,v)=>$('dlg').querySelector(`[data-a="${a}"][data-v="${v}"]`)?.focus({preventScroll:true});
const actRaccourcis={
  racAjouter(){qr='';redessiner=null;dialogue($t`Épingler un raccourci`,`<p>${$t`Clique sur une ligne pour l’épingler à l’accueil, ou l’en retirer.`}</p><input type="search" id="rq" placeholder="${$t`Chercher`}" aria-label="${$t`Chercher`}" autocomplete="off"><div id="rl"></div>`,`<button class="btn go" data-a="fermer">${$t`Terminé`}</button>`);
    $('rq').oninput=e=>{qr=e.target.value;listeR();$('rl').scrollTop=0};listeR();$('rq').focus()},
  racBasc(b){const v=b.dataset.v,c=cibleR(v),i=rangR(c),dlg=$('dlg').open,tete=b.id==='epb';
    garderR(i<0?[...RAC,nouveauR(c)]:RAC.filter((_,j)=>j!==i));if(dlg){listeR();refocus('racBasc',v)}else{dire(i<0?$t`Épinglé à l’accueil.`:$t`Retiré de l’accueil.`);if(tete)$('epb')?.focus()}},
  racRetirer(b){garderR(RAC.filter((_,j)=>j!==+b.dataset.n));dire($t`Retiré de l’accueil.`)},
  racAvant(b){voisinR(b,-1)},racApres(b){voisinR(b,1)},
  racPerso(b){const r=RAC[+b.dataset.n],v=viseR(r);if(!v)return;RE={...r};RE.de=r;redessiner=null;
    dialogue($t`Personnaliser ce raccourci`,`<form id="rf"><div class="rac essai" id="rx"></div><h3><label for="rn">${$t`Nom`}</label></h3><input type="text" id="rn" maxlength="40" autocomplete="off" value="${esc(r.nom||'')}" placeholder="${v.l?esc(nomDe(v.l)):v.n}"><h3>${$t`Icône`}</h3><div class="rcg" id="ri" role="group" aria-label="${$t`Icône`}"></div><h3>${$t`Couleur`}</h3><div class="rcg tns" id="rt" role="group" aria-label="${$t`Couleur`}"></div></form>`,`<button class="btn go" data-a="racOk">${$t`Valider`}</button><button class="btn" data-a="fermer">${$t`Annuler`}</button>`);
    $('rn').oninput=e=>{RE.nom=e.target.value.trim();$('rx').querySelector('.nom').innerHTML=`<h3>${RE.nom?esc(RE.nom):nomR(v)}</h3>${sousR(RE,v)}`};dPersoR()},
  racIcone(b){RE.ic=b.dataset.v;dPersoR();refocus('racIcone',RE.ic)},racTeinte(b){RE.co=b.dataset.v;dPersoR();refocus('racTeinte',RE.co)},
  racOk(){const{de,...r}=RE;for(const k of['nom','ic','co'])if(!r[k])delete r[k];fermer();garderR(RAC.map(x=>x===de?r:x))}
};
/* Glisser un raccourci pour le changer de place. */
{ let tire=null;const z=$('ac_r'),net=()=>z.querySelectorAll('.ins-av,.ins-ap').forEach(x=>x.classList.remove('ins-av','ins-ap')),sur=e=>{const t=e.target.closest('[data-rac]');if(!t)return null;const r=t.getBoundingClientRect();return{t,i:+t.dataset.rac,ap:e.clientX>r.left+r.width/2}};
  z.addEventListener('dragstart',e=>{const t=e.target.closest?.('[data-rac]');if(!t)return;tire=+t.dataset.rac;menusLigne();e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text','x');t.classList.add('tire')});
  z.addEventListener('dragover',e=>{if(tire==null)return;e.preventDefault();net();const s=sur(e);if(s&&s.i!==tire)s.t.classList.add(s.ap?'ins-ap':'ins-av')});
  z.addEventListener('dragleave',e=>{if(!z.contains(e.relatedTarget))net()});
  z.addEventListener('drop',e=>{if(tire==null)return;e.preventDefault();const s=sur(e),d=tire;tire=null;net();if(s)deplacerR(d,s.i,s.ap)});
  z.addEventListener('dragend',()=>{tire=null;net();z.querySelector('.tire')?.classList.remove('tire')}) }

/* ---- Ce que l'éditeur retient sur ce PC : raccourcis, favoris, conseils masqués, bilan ---- */
let FAV=new Set,MASQ=new Set,BIL=null,fileM=Promise.resolve();
const garderM=(nom,valeur)=>{const p=fileM.then(()=>api('memoire/'+nom,{valeur}));fileM=p.catch(()=>{});return p};
async function lireMemoires(){
  const lu=n=>api('memoire/'+n).then(j=>j.valeur,()=>null),[r,f,c,b]=await Promise.all(['raccourcis','favoris','conseils','bilan'].map(lu)),textes=l=>Array.isArray(l)?l.filter(x=>typeof x==='string'):[];
  RAC=Array.isArray(r)?r.filter(x=>x&&typeof x==='object'&&(x.p||x.a||x.l)&&Object.values(x).every(y=>typeof y==='string')):RAC_DEPART;FAV=new Set(textes(f));MASQ=new Set(textes(c));
  BIL=b&&Number.isFinite(Date.parse(b.depuis))&&b.n&&typeof b.n==='object'?b:{depuis:new Date().toISOString(),n:{}};
}

/* ---- Objets favoris : en tête de la liste « Ajouter ». Un module y est avec tous ses rangs. ---- */
const cleFav=id=>obj(id)[2]?id.slice(0,-1):id,estFavori=id=>FAV.has(cleFav(id));
const etoileF=id=>{const o=estFavori(id),n=o?$t`Retirer des favoris`:$t`Mettre en favori`;return`<button class="fav" data-a="favori" data-v="${id}" aria-pressed="${o}" aria-label="${$t`Favori`} : ${esc(obj(id)[0])}" title="${n}">${ico('etoile')}</button>`};
function basculerFavori(id){
  const k=cleFav(id);FAV.has(k)?FAV.delete(k):FAV.add(k);garderM('favoris',[...FAV]).catch(e=>dire(e.message));
  if(page==='lieu'&&!$('inv').hidden){const y=$('res').scrollTop;dDetail();dAjout();$('res').scrollTop=y}}

/* ---- Copier l'équipement d'un autre ---- */
/* Un module copié garde son numéro, donc ses bonus. Les pièces d'une corvette apportent leurs propres modules (CV_) : ils ne se copient pas. */
const copiables=(l,v)=>(l.inv.find(w=>w.t)?.a||[]).filter(s=>s&&!s.abime&&CAT[s.id]?.[3]==='T'&&CAT[s.id][4]>=0&&!s.id.startsWith('CV_')&&v.cats.includes(CAT[s.id][6]));
const sourcesC=()=>{const l=L(),v=I();return!l.k||!v.t||v.fige?[]:S.L.map((x,n)=>({x,n,q:x.k===l.k&&x!==l?copiables(x,v).length:0})).filter(x=>x.q)};
function copierDe(n){
  const l=L(),v=I(),x=S.L[n],reste=v.a.filter(Boolean),garde=reste.filter(s=>s.id.startsWith('CV_')||!CAT[s.id]||/SLOT_DMG/.test(s.id)),libre=reste.filter(s=>!garde.includes(s));
  const pris=copiables(x,v).map(s=>{const k=libre.findIndex(y=>y.id===s.id&&!y.abime&&(y.num||'')===(s.num||''));return k<0?{...neuf(s.id),...(s.num?{num:s.num}:{})}:libre.splice(k,1)[0]}),tout=[...garde,...pris];
  fermer();if(tout.length>ouvertes(v))return dire($t`Il faut ${tout.length} cases actives, il y en a ${ouvertes(v)}.`);
  plan={a:ranger(v,tout,poids(l,tout)),note:$t`Équipement copié de ${nomDe(x)}.`+' '+retires(libre)};apercu();
}

/* ---- Actions en un clic : elles changent la partie ouverte, et rien n'est écrit avant d'enregistrer ---- */
const ANN=()=>$t`« Annuler » remet tout comme avant.`,moiL=()=>S.L.find(l=>!l.k&&!estCoffre(l)),vaisseauL=()=>S.L.find(l=>l.k==='ship'&&l.i===S.cur),outilL=()=>S.L.find(l=>l.k==='tool'&&l.i===S.tcur),portes=()=>[moiL(),vaisseauL(),outilL()].filter(Boolean);
const GESTES=()=>({unites:[$t`Unités au maximum`,'avoir','or',()=>gMonnaie('unites')],nanites:[$t`Nanites au maximum`,'avoir','violet',()=>gMonnaie('nanites')],mercure:[$t`Vif-argent au maximum`,'avoir','bleu',()=>gMonnaie('mercure')],
  optiV:[$t`Optimiser mon vaisseau actuel`,'cle','bleu',()=>gOptimiser(vaisseauL())],optiO:[$t`Optimiser mon multi-outil actuel`,'cle','violet',()=>gOptimiser(outilL())],optiE:[$t`Optimiser mon exocombinaison`,'cle','mer',()=>gOptimiser(moiL())],
  piles:[$t`Remplir les piles de mon exocombinaison`,'coffres','vert',gPiles],reparer:[$t`Réparer tout ce que je porte`,'mieux','orange',gReparer],cases:[$t`Ouvrir tous mes emplacements`,'debloquer','rouge',gCases],jeu:[$t`Lancer No Man’s Sky`,'jouer','mer',()=>act.jouer()]});
const gMonnaie=k=>{if(S.M[k]>=MONNAIE_MAX)return dire($t`C’est déjà au maximum.`);change(()=>S.M[k]=MONNAIE_MAX);dire(`${nomMonnaie(k)} : ${nb(MONNAIE_MAX)}. ${ANN()}`)};
/* Applique f à chaque inventaire voulu ; f rend le nombre de choses changées. */
function gPartout(lieux,f,rien,un,des){
  const essai=copy(S);let n=0;const av=S;S=essai;lieux().forEach(l=>l.inv.forEach(v=>{if(!v.fige)n+=f(v)}));S=av;if(!n)return dire(rien);
  change(()=>lieux().forEach(l=>l.inv.forEach(v=>{if(!v.fige)f(v)})));dire(`${$p(n,un,des)}. ${ANN()}`)}
function gOptimiser(l){
  const v=l?.inv.find(v=>v.t&&!v.fige);if(!v)return dire($t`Rien à optimiser ici.`);const r=optimiser(l,v);if(r.manque)return dire($t`Il y a plus d’objets que de cases actives.`);
  if(!r.mieux&&!r.retire.length)return dire(`${nomDe(l)} : ${$t`Tes modules sont déjà au meilleur rang.`}`);
  const k=S.L.indexOf(l),o=l.inv.indexOf(v);change(()=>S.L[k].inv[o].a=r.a);dire(`${nomDe(l)} : ${$t`${$p(r.mieux,$q`module passe`,$q`modules passent`)} au meilleur rang.`} ${r.retire.length?retires(r.retire,true)+' ':''}${ANN()}`,8000)}
function gPiles(){gPartout(()=>[moiL()],v=>v.t?0:v.a.reduce((n,s)=>s&&s.q!=null&&s.q<s.max?(s.q=s.max,n+1):n,0),$t`Tes piles sont déjà pleines.`,$q`pile remplie`,$q`piles remplies`)}
const casse=s=>s&&(/SLOT_DMG/.test(s.id)||s.abime&&s.q==null&&s.de!=null);
function gReparer(){gPartout(portes,v=>v.t?v.a.reduce((n,s,i)=>{if(!casse(s))return n;if(/SLOT_DMG/.test(s.id))v.a[i]=null;else{s.abime=false;s.repare=true}return n+1},0):0,$t`Rien n’est abîmé.`,$q`technologie réparée`,$q`technologies réparées`)}
function gCases(){gPartout(portes,v=>{const n=v.on.filter(x=>!x).length;v.on.fill(true);return n},$t`Tous tes emplacements sont déjà ouverts.`,$q`emplacement ouvert`,$q`emplacements ouverts`)}

/* ---- À voir : quelques conseils tirés de la partie, chacun menant au bon endroit ---- */
/* Les familles qui ont plus de trois modules : le jeu les bloque. */
const enTrop=v=>{const c={};for(const s of v.a)if(s&&obj(s.id)[2]&&obj(s.id)[6]!=='Corvette'&&famille(s.id))c[famille(s.id)]=(c[famille(s.id)]||0)+1;return Object.values(c).some(n=>n>3)};
let AVIS=[],toutVoir=false;
function conseilsA(){
  const R=[],dit=(c,ic,co,t,x,ou)=>R.push({c:emplacement()+':'+c,ic,co,t,x,ou});
  for(const l of portes()){const n=S.L.indexOf(l),o=l.inv.findIndex(v=>v.t),v=l.inv[o],k=l.k?l.k+(graineDe(l)||l.i):'exo',nom=esc(nomDe(l));if(!v||v.fige)continue;
    if(l.k==='ship'&&DECOL.every(i=>v.a.some(s=>s?.id===i)))dit(k+'decol','alerte','rouge',$t`Ce vaisseau risque de ne plus décoller.`,nom,[n,o]);
    if(enTrop(v))dit(k+'trop','alerte','rouge',$t`Plus de trois modules d’une même famille : le jeu les bloque.`,nom,[n,o]);
    const a=v.a.filter(casse).length;if(a)dit(k+'abime','cle','orange',$p(a,$q`technologie à réparer`,$q`technologies à réparer`),nom,[n,o]);
    const m=ameliorer(v.a.filter(Boolean)).mieux;if(m)dit(k+'rang','mieux','bleu',$t`${$p(m,$q`module peut passer`,$q`modules peuvent passer`)} au meilleur rang`,nom,[n,o]);
    l.inv.forEach((w,i)=>{const f=w.on.filter(x=>!x).length;if(f&&!w.fige)dit(k+'cases'+i,'debloquer','gris',$p(f,$q`emplacement encore fermé`,$q`emplacements encore fermés`),nom+(l.inv.length>1?', '+bas(w.nom):''),[n,i])})}
  const moi=moiL(),so=moi?.inv.filter(v=>!v.t)||[];if(so.length&&so.every(v=>v.on.every((x,i)=>!x||v.a[i])))dit('pleine','coffres','orange',$t`Ta soute est pleine`,esc(nomDe(moi)),[S.L.indexOf(moi),moi.inv.indexOf(so[0])]);
  const fa=S.F.filter(f=>f.abime).length;if(fa)dit('fregates','fregates','orange',$p(fa,$q`frégate à réparer`,$q`frégates à réparer`),'','fregates');
  if(MIS&&inf.missions.version===MIS.version){const M=inf.missions.l.filter(m=>(S.Q[m.i]??m.p)===m.p&&etapeM(m.id,m.p)?.saut);
    if(M.length)dit('missions'+M.map(m=>m.id+m.p).sort().join(),'missions','violet',$p(M.length,$q`mission a une étape qui peut être passée`,$q`missions ont une étape qui peut être passée`),esc(M.slice(0,2).map(m=>titreM(m.id)).join(', '))+(M.length>2?'…':''),'missions')}
  const ordre=['rouge','orange','violet','bleu','gris'];return R.sort((a,b)=>ordre.indexOf(a.co)-ordre.indexOf(b.co));
}
function dConseils(){
  if(!MIS)chargerMissions().then(()=>page==='accueil'&&dConseils(),()=>{});
  const T=conseilsA(),caches=T.filter(x=>MASQ.has(x.c)).length;AVIS=T.filter(x=>!MASQ.has(x.c));const V=toutVoir?AVIS:AVIS.slice(0,4),reste=AVIS.length-V.length;
  $('ac_c').innerHTML=`<h2>${$t`À voir dans ta partie`}</h2>`+(V.length?`<ul class="avis">${V.map((x,i)=>`<li><span class="rci" style="--rc:${RAC_COULEURS[x.co]}">${ico(x.ic)}</span><div><button class="nl" data-a="voirAvis" data-n="${i}">${x.t}</button>${x.x?`<p>${x.x}</p>`:''}</div><button class="cache" data-a="masquerAvis" data-n="${i}" aria-label="${$t`Ne plus montrer ce conseil`}" title="${$t`Ne plus montrer ce conseil`}">${ico('non')}</button></li>`).join('')}</ul>`:`<p>${$t`Rien à signaler sur ce que tu portes en ce moment.`}</p>`)
    +(reste?`<button class="txt" data-a="toutAvis">${$p(reste,$q`autre conseil`,$q`autres conseils`)}</button>`:'')+(caches?`<button class="txt" data-a="remontrerAvis">${$t`Revoir les conseils masqués (${caches})`}</button>`:'');
}

/* ---- Depuis la dernière copie de sécurité ---- */
let depuisN=0;
async function dDepuis(vite){
  const e=$('ac_d'),n=++depuisN,poser=h=>{if(n===depuisN&&page==='accueil')e.innerHTML=`<h2>${$t`Depuis ta dernière copie`}</h2>`+h};
  const p=parties.find(x=>x.id===pid),num=f=>+(f.match(/\d+/)?.[0]||1);
  if(!vite||lc)try{if(!vite)lc=await api('copies')}catch{return poser(`<p>${$t`Le contenu de cette copie n’a pas pu être lu.`}</p>`)}
  const c=lc?.find(x=>place({numero:num(x.fichier)})===place(p));if(!lc||vite&&c&&!RESUMES.has(c.nom))return poser('<span class="sq" aria-hidden="true"></span>');
  if(!c)return poser(`<p>${$t`Aucune copie pour l’instant.`} ${$t`Une copie est faite avant chaque enregistrement.`}</p>`);
  if(!RESUMES.has(c.nom))try{RESUMES.set(c.nom,resumer(lire((await api('copies/'+encodeURIComponent(c.nom))).donnees)))}catch{RESUMES.set(c.nom,{erreur:true})}
  const r=RESUMES.get(c.nom);if(r.erreur)return poser(`<p>${$t`Le contenu de cette copie n’a pas pu être lu.`}</p>`);
  const a=resumer({heures:inf.heures,etat:S0}),[,j,h]=c.nom.match(/^(\S+) (\S+)/)||[],plus=(v,f)=>`<b>${v>0?'+':'−'}${f(Math.abs(v))}</b>`,puce=(i,t,x)=>`<li>${i}<span>${t}</span>${x}</li>`,manque=(x,y,k)=>x.L.filter(l=>l.k===k&&!y.L.some(z=>z.q===l.q)).map(l=>esc(l.n)).join(', ');
  const E=[Math.abs(a.h-r.h)>=.05&&puce(ico('temps'),$t`Temps de jeu`,plus(a.h-r.h,heuresDe)),...Object.keys(MONNAIES).map(k=>a.M[k]!==r.M[k]&&puce(icone(CAT[MONNAIES[k]][1]),esc(nomMonnaie(k)),plus(a.M[k]-r.M[k],nb))),
    ...[['ship','vaisseaux',$t`Nouveaux vaisseaux`,$t`Vaisseaux partis`],['tool','outils',$t`Nouveaux multi-outils`,$t`Multi-outils partis`]].flatMap(([k,i,x,y])=>[[manque(a,r,k),x],[manque(r,a,k),y]].map(([l,t])=>l&&puce(ico(i),t,`<b>${l}</b>`)))].filter(Boolean);
  poser(`<p>${$t`Copie du ${quand(j+'T'+h.replaceAll('-',':'))}`}</p>`+(E.length?`<ul class="ecarts">${E.join('')}</ul>`:`<p>${$t`Mêmes monnaies, vaisseaux, multi-outils et temps de jeu que ta partie enregistrée.`}</p>`));
}

/* ---- Bilan : ce que l'éditeur a fait sur ce PC, toutes parties confondues. Compté à chaque enregistrement réussi. ---- */
const BILAN=()=>[['modifs','crayon',$q`modification apportée`,$q`modifications apportées`],['savoirs','savoirs',$q`connaissance apprise`,$q`connaissances apprises`],['techs','cle',$q`technologie installée`,$q`technologies installées`],['corvettes','vaisseaux',$q`vaisseau créé`,$q`vaisseaux créés`],['outils','outils',$q`multi-outil créé`,$q`multi-outils créés`],['fregates','fregates',$q`frégate recrutée`,$q`frégates recrutées`],['recompenses','recompenses',$q`récompense débloquée`,$q`récompenses débloquées`],['etapes','missions',$q`étape de mission passée`,$q`étapes de mission passées`],['fois','disquette',$q`enregistrement`,$q`enregistrements`]];
function compterBilan(){
  const m=modifs(),neufs=k=>S.L.filter(l=>l.creation&&l.k===k).length;
  return{fois:1,modifs:Math.max(1,m.texte.reduce((s,x)=>s+x[1].length,0)),savoirs:['t','p','r','m'].reduce((s,k)=>s+Object.values(S.K[k]||{}).filter(x=>x===true).length,0),techs:S.L.reduce((s,l)=>s+l.inv.reduce((s,v)=>s+(v.t?v.a.filter(x=>x&&x.de==null).length:0),0),0),
    corvettes:neufs('ship'),outils:neufs('tool'),fregates:S.F.filter(f=>!S0.F.some(o=>o.i===f.i)).length,recompenses:Object.keys(S.G).length,etapes:Object.entries(S.Q).reduce((s,[i,p])=>s+Math.max(0,p-inf.missions.l.find(m=>m.i===+i).p),0)}}
function noterBilan(f){for(const k in f)if(f[k])BIL.n[k]=(Number.isFinite(BIL.n[k])?BIL.n[k]:0)+f[k];garderM('bilan',BIL).catch(()=>{})}
function dBilan(){
  const l=BILAN().filter(([k])=>BIL.n[k]>0);
  $('ac_b').innerHTML=`<h2>${$t`Ton bilan avec l’éditeur`}</h2>`+(l.length?`<p>${$t`Depuis le ${new Date(BIL.depuis).toLocaleDateString(LG,{day:'numeric',month:'long',year:'numeric'})}, toutes parties confondues.`}</p><ul class="ecarts">${l.map(([k,i,un,des])=>`<li>${ico(i)}<b>${$p(BIL.n[k],un,des)}</b></li>`).join('')}</ul>`:`<p>${$t`Tes chiffres apparaîtront ici après ton premier enregistrement. Ils restent sur ce PC.`}</p>`);
}

/* ---- Liens vers l'extérieur. L'éditeur connaît les adresses (Ouvrir.cs) : la page ne donne qu'un nom. ---- */
const LIENS=()=>[['nexus','nexus','Nexus Mods',$t`Les mods de No Man’s Sky, à installer avec Vortex ou à la main.`],['wiki','wiki',$t`Wiki du jeu`,$t`L’encyclopédie écrite par les joueurs, en anglais.`],['steam','steam','Steam',$t`La page du jeu. Elle s’ouvre dans Steam s’il est installé.`],['nouveautes','nouveautes',$t`Mises à jour du jeu`,$t`Les notes de version officielles de Hello Games, en anglais.`],['coordonnees','reddit','NMS Coordinate Exchange',$t`Sur Reddit, les joueurs partagent l’adresse de leurs trouvailles : vaisseaux, multi-outils, planètes. En anglais.`],['assistant','assistant','NMS Assistant',$t`Une application web de joueurs : recettes, portails, guides.`]];
const liensBas=()=>`<div class="liensx" role="group" aria-label="${$t`Liens utiles`}">${LIENS().map(([k,i,n])=>`<button data-a="lien" data-v="${k}" aria-label="${n}">${ico(i)}</button>`).join('')}</div>`;
const infoLien=b=>{const e=$('atinfo'),x=b&&LIENS().find(x=>x[0]===b.dataset.v);if(!x||!b.isConnected){e.hidden=true;return}e.innerHTML=`<b>${x[2]}</b><p>${x[3]}</p>`;e.hidden=false;const r=b.getBoundingClientRect();e.style.left=Math.max(8,Math.min(r.left,innerWidth-e.offsetWidth-8))+'px';e.style.top=r.top-e.offsetHeight-10+'px'};
for(const [z,f] of[['pointerover',e=>e.pointerType!=='touch'],['focusin',e=>e.target.matches(':focus-visible')]])$('nav').addEventListener(z,e=>{if(f(e))infoLien(e.target.closest('.liensx button'))});
for(const z of['pointerleave','focusout'])$('nav').addEventListener(z,()=>infoLien());
/* La page du wiki qui explique ce que l'on regarde. */
const WIKI={vaisseaux:'Starship',build:'Starship',outils:'Multi-Tool',buildo:'Multi-Tool',fregates:'Frigate',avoir:'Currency',savoirs:'Blueprint',missions:'Missions',etapes:'Journey_Milestones',recompenses:'Expeditions',voyages:'Portal',colonies:'Planetary_Settlement',apparence:'Appearance_Modifier'};
const wikiDe=()=>{if(page!=='lieu')return WIKI[page];const l=L();return l.sous==='Corvette'?'Corvette':({ship:'Starship',tool:'Multi-Tool',veh:'Exocraft',cargo:'Freighter'})[l.k]||(estCoffre(l)?'Storage_Container':'Exosuit')};
const boutonWiki=(w,n)=>{const t=$t`Wiki du jeu, en anglais : ${n}`;return`<button class="wik" type="button" data-a="lien" data-v="wiki" data-w="${w}" aria-label="${esc(t)}" title="${esc(t)}">?</button>`};

const actAccueil={
  favori(b){const v=b.dataset.v,la=b.closest('#res')?'res':'det';basculerFavori(v);$(la)?.querySelector(`.fav[data-v="${v}"]`)?.focus({preventScroll:true})},
  copierDepuis(){redessiner=null;dialogue($t`Copier l’équipement de…`,`<p>${$t`Ses technologies et ses modules, avec les mêmes bonus, remplacent ceux de ${esc(nomDe(L()))}. Tu verras le résultat avant de valider.`}</p><div class="src">${sourcesC().map(({x,n,q})=>`<button class="it" data-a="copierDe" data-n="${n}">${propre(x)?apercuListe(vueDe(x)):''}<div><b>${esc(nomDe(x))}${numero(x)}</b><small>${$t(x.sous)}, ${$p(q,$q`technologie`,$q`technologies`)}</small></div>${x.c?rk(x.c):''}</button>`).join('')}</div>`,`<button class="btn" data-a="fermer">${$t`Annuler`}</button>`);dessinerVignettes()},
  copierDe(b){copierDe(+b.dataset.n)},
  geste(b){const v=b.dataset.v;GESTES()[v]?.[3]();if(page==='accueil'&&!$('dlg').open)$('ac_r').querySelector(`[data-a=geste][data-v=${v}]`)?.focus({preventScroll:true})},
  voirAvis(b){const o=AVIS[+b.dataset.n].ou;if(typeof o==='string')return aller(o);aller('lieu',o[0]);onglet=o[1];dessiner()},
  masquerAvis(b){MASQ.add(AVIS[+b.dataset.n].c);garderM('conseils',[...MASQ].slice(-300)).catch(e=>dire(e.message));dConseils();($('ac_c').querySelectorAll('.cache')[+b.dataset.n]||$('ac_c').querySelector('.txt'))?.focus()},
  toutAvis(){toutVoir=true;dConseils();$('ac_c').querySelectorAll('.nl')[4]?.focus()},
  remontrerAvis(){for(const x of conseilsA())MASQ.delete(x.c);garderM('conseils',[...MASQ]).catch(e=>dire(e.message));dConseils();$('ac_c').querySelector('.nl')?.focus()},
  async lien(b){infoLien();try{await api('ouvrir',{lien:b.dataset.v,page:b.dataset.w||''})}catch(e){dire(e.message)}},
  jouer(){redessiner=null;if(!modifs().ordres.length)return act.jouerVite();dialogue($t`Lancer le jeu sans enregistrer ?`,`<p>${$t`Tes changements ne sont pas encore dans ta partie. Enregistre-les d’abord : une fois le jeu ouvert, ce sera plus délicat.`}</p>`,`<button class="btn go" data-a="revoir">${$t`Enregistrer`}</button><button class="btn" data-a="jouerVite">${$t`Lancer quand même`}</button><button class="btn" data-a="fermer">${$t`Revenir`}</button>`)},
  async jouerVite(){if($('dlg').open)fermer();try{await api('jouer',{});dire($t`No Man’s Sky démarre avec Steam. Cela peut prendre un moment.`,8000)}catch(e){dire(e.message)}}
};

/* ---- Verre ----
   Chaque élément .gl est une lentille : plate au centre, bombée sur les bords. Une carte dit, pixel par pixel, de combien
   l'image de derrière est déviée (loi de Snell sur un bord arrondi) ; un filtre SVG l'applique. Le rouge, le vert et le bleu
   ne sont pas déviés tout à fait autant, d'où le fin liseré coloré du vrai verre. Les reflets sont dans la feuille de style.
   Une carte ne dépend que de la taille et de l'arrondi : les éléments de même forme la partagent. */
const VERRES=new Map;
/* Déviation, de 0 à 1, selon la distance au bord (0 au bord, 1 là où le verre devient plat). */
const LENTILLE=(()=>{const h=t=>(1-(1-t)**4)**.25,L=Array.from({length:65},(_,i)=>{const t=Math.max(.012,i/64),p=(h(Math.min(1,t+.002))-h(t-.002))/.004,a=Math.atan(p),b=Math.asin(Math.sin(a)/1.5);return Math.tan(a-b)*(.35+h(t))}),m=Math.max(...L);return t=>t>=1?0:L[Math.round(t*64)]/m})();
function verre(e){
  const w=e.offsetWidth,h=e.offsetHeight,r=Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius)||0,w/2,h/2);if(!w||!h)return;
  const cle=[w,h,Math.round(r)]+'';let id=VERRES.get(cle);
  if(!id){
    id='verre'+(verre.n=(verre.n||0)+1);
    const c=document.createElement('canvas'),bord=Math.min(22,w/2.2,h/2.2),q=w*h>5e4?2:1,W=c.width=Math.ceil(w/q),H=c.height=Math.ceil(h/q),x=c.getContext('2d'),D=x.createImageData(W,H),fort=bord*3;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      // distance au bord arrondi, et direction vers le centre
      const X=(i+.5)*q-w/2,Y=(j+.5)*q-h/2,a=Math.abs(X)-w/2+r,b=Math.abs(Y)-h/2+r,A=Math.max(a,0),B=Math.max(b,0),l=Math.hypot(A,B),d=r-l-Math.min(Math.max(a,b),0),f=LENTILLE(Math.max(0,d/bord));
      let nx=0,ny=0;if(l>0){nx=A/l;ny=B/l}else if(a>b)nx=1;else ny=1;
      const o=(j*W+i)*4;D.data[o]=128-127*f*nx*Math.sign(X);D.data[o+1]=128-127*f*ny*Math.sign(Y);D.data[o+2]=128;D.data[o+3]=255}
    x.putImageData(D,0,0);
    const voie=(n,k,m)=>`<feDisplacementMap in="SourceGraphic" in2="carte" scale="${(fort*k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${m} 0 0 0 1 0" result="${n}"/>`;
    $('verres').insertAdjacentHTML('beforeend',`<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feImage preserveAspectRatio="none" result="carte" x="0" y="0" width="${w}" height="${h}" href="${c.toDataURL()}"/>${voie('r',.93,'1 0 0 0 0 0 0 0 0 0 0 0 0 0 0')}${voie('v',1,'0 0 0 0 0 0 1 0 0 0 0 0 0 0 0')}${voie('b',1.07,'0 0 0 0 0 0 0 0 0 0 0 0 1 0 0')}<feBlend in="r" in2="v" mode="screen" result="rv"/><feBlend in="rv" in2="b" mode="screen"/></filter>`);
    VERRES.set(cle,id);
    // les formes les plus anciennes s'en vont, sauf celles qui servent encore
    if(VERRES.size>60)for(const [k,v] of VERRES){if(VERRES.size<=40)break;if(v===id||[...document.querySelectorAll('.gl')].some(g=>g.style.getPropertyValue('--lentille').includes(`#${v})`)))continue;document.getElementById(v)?.remove();VERRES.delete(k)}
  }
  e.style.setProperty('--lentille',`url(#${id})`);
}
const verrerie=new ResizeObserver(l=>l.forEach(x=>verre(x.target)));
/* Le reflet suit doucement la souris, comme une lumière posée devant l'écran. */
$('p_atelier').addEventListener('pointermove',e=>{if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const a=$('p_atelier').firstElementChild,b=a.getBoundingClientRect();a.style.setProperty('--lum',Math.round(135+50*((e.clientX-b.left)/b.width-.5)-30*((e.clientY-b.top)/b.height-.5))+'deg')},{passive:true});

/* ---- L'atelier de corvettes : poser, déplacer, peindre et retirer des pièces en 3D. Les règles sont dans corvette.js, l'affichage dans vue3d.js. ---- */
const AT={cat:0,sel:[],pose:null,sym:true,teinte:null,vue:null,lieu:'',ferme:false,ouvre:'',aide:true,masque:false,vise:null,jauges:innerHeight>=760,repere:{nombre:100,mod:null},dedans:false,etage:0,portee:''};
/* Icônes de l'atelier, dessinées sur une grille de 24. */
const IC={ajouter:'<path d="M12 5v14M5 12h14"/>',chevron:'<path d="m9 6 6 6-6 6"/>',loupe:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',maj:'<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 19.5h15"/>',
  reglages:'<circle cx="12" cy="12" r="2.9"/><path d="M10.4 5.5L10.4 2.7L13.6 2.7L13.6 5.5L15.5 6.3L17.4 4.3L19.7 6.6L17.7 8.5L18.5 10.4L21.3 10.4L21.3 13.6L18.5 13.6L17.7 15.5L19.7 17.4L17.4 19.7L15.5 17.7L13.6 18.5L13.6 21.3L10.4 21.3L10.4 18.5L8.5 17.7L6.6 19.7L4.3 17.4L6.3 15.5L5.5 13.6L2.7 13.6L2.7 10.4L5.5 10.4L6.3 8.5L4.3 6.6L6.6 4.3L8.5 6.3z"/>',flip:'<path d="M12 3v2.5M12 9v2M12 14.5v2M12 20v1"/><path d="M8.5 7v10L3 17zM15.5 7v10l5.5 0z"/>',cadre:'<path d="M4 8.5V5a1 1 0 0 1 1-1h3.5M15.5 4H19a1 1 0 0 1 1 1v3.5M20 15.5V19a1 1 0 0 1-1 1h-3.5M8.5 20H5a1 1 0 0 1-1-1v-3.5"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  plein:'<path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/>',reduit:'<path d="M20 10h-6V4M14 10l6.5-6.5M4 14h6v6M10 14l-6.5 6.5"/>',tiroir:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>',retour:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
  aide:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M12 16.7v.1"/>',alerte:'<path d="M12 4 2.8 19.5h18.4zM12 10v4.5M12 17v.1"/>',cube:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  couleurs:'<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 1.9-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10z"/><path d="M7.5 12v.1M9.5 7.7v.1M14.5 7.7v.1" stroke-width="2.6"/>',puce:'<rect x="6.5" y="6.5" width="11" height="11" rx="2"/><path d="M10 3v3.5M14 3v3.5M10 17.5V21M14 17.5V21M3 10h3.5M3 14h3.5M17.5 10H21M17.5 14H21"/>',
  echange:'<path d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19"/>',tourner:'<path d="M19.5 12a7.5 7.5 0 1 1-2.5-5.6M17.5 2.8v4h-4"/>',fini:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',non:'<path d="M6 6l12 12M18 6 6 18"/>',bouger:'<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>',copier:'<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 5.5V5a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5v8.5A1.5 1.5 0 0 0 5.5 15"/>',jeter:'<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13M10 11v5.5M14 11v5.5"/>',
  suppr:'<path d="M3 6h11.5l6.5 6-6.5 6H3zM7 9.5l5 5M12 9.5l-5 5"/>',
  oeil:'<path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5"/><path d="M8.5 20v-5.5h4V20M15 13h1.5"/>',haut:'<path d="m6 14.5 6-6 6 6"/>',bas:'<path d="m6 9.5 6 6 6-6"/>',
  sgauche:'<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 3v7M6.5 10h11"/><path d="M7.3 9.3V8.5A4.7 4.7 0 0 1 11.2 4v5.3z" fill="currentColor"/>',sdroite:'<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 3v7M6.5 10h11"/><path d="M16.7 9.3V8.5A4.7 4.7 0 0 0 12.8 4v5.3z" fill="currentColor"/>',molette:'<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 6.5v4" stroke-width="3"/>'};
Object.assign(IC,ICONES);
IC.de='<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5v.1M15.5 8.5v.1M12 12v.1M8.5 15.5v.1M15.5 15.5v.1" stroke-width="2.4"/>';
const ico=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
for(const [a,n] of[['annuler','annuler'],['retablir','retablir'],['revoir','disquette']])$('foot').querySelector(`[data-a=${a}]`).insertAdjacentHTML('afterbegin',ico(n));
let plein=false;
/* Plein écran : la fenêtre de l'éditeur s'en charge. Dans Edge, c'est le navigateur, à qui l'on demande de nous laisser Échap. */
function pleinEcran(oui){if(oui===plein)return;plein=oui;document.body.classList.toggle('plein',oui);
  if(hote)hote.postMessage(oui?'plein':'fenetre');else if(oui)document.documentElement.requestFullscreen?.().then(()=>plein?navigator.keyboard?.lock?.(['Escape']):document.exitFullscreen(),()=>{});else if(document.fullscreenElement)document.exitFullscreen();
  if(page==='atelier'){dOutilsC();AT.vue?.peindre()}}
document.addEventListener('fullscreenchange',()=>{if(!hote&&!document.fullscreenElement&&plein){plein=false;document.body.classList.remove('plein');if(page==='atelier'){dOutilsC();AT.vue?.peindre()}}});
const piecesC=()=>L().corv,FINITIONS=['Brillante','Brillante inversée','Patinée','Métallique'];
const nomPieceC=id=>CAT[id]?obj(id)[0]:id,moduleC=id=>CV.o[id]?.[1]||'';
/* Ce que rapporte un module, en clair. */
const ROLES={CV_PULSE:'Vitesse',CV_LAUN:'Décollage',CV_HYP:'Hyperpropulsion',CV_S_SHL:'Bouclier',CV_TRA:'Bouclier renforcé',CV_FIT:'Vitesse et maniabilité',CV_SCI:'Recharge automatique du décollage',CV_INV:'Soute'};
const roleC=m=>{const f=familleCV(m);return ROLES[f]?$t(ROLES[f]):ARMES[f]?obj(ARMES[f])[0]:f==='CV_TRACT'?obj('CV_TRACT1')[0]:$t`Module`};
/* Le jeu ne donne qu'un nom anglais à certains modules de corvette : on les nomme par leur rôle. */
function nommerModules(){for(const id in CAT)if(id.startsWith('CV_')&&/-Class Upgrade$/.test(CAT[id][0]))CAT[id][0]=$t`Module de corvette : ${bas(roleC(id))}`}
const teinteCourante=()=>{if(AT.teinte!=null)return AT.teinte;const n={};for(const x of piecesC())if(connue(x))n[x.c]=(n[x.c]||0)+1;return+(Object.entries(n).sort((a,b)=>b[1]-a[1])[0]?.[0]??99)};

/* Ce qui a une couleur à soi. */
const peinteC=x=>connue(x)||!!genreI(x.id);

/* Chaque geste passe par là : les pièces changent, et les technologies suivent. */
function refaire(N,sel=[]){
  let sans=0;change(()=>{const l=L(),av=l.corv,v=l.inv.find(v=>v.t),o=S0.L.find(x=>cleLieu(x)===cleLieu(l))?.inv.find(x=>x.t);l.corv=N;if(v&&!v.fige)sans=accorder(av,N,v,o);AT.sel=sel});
  if(sans)dire($t`Pas assez de cases de technologie libres. Modules non installés : ${sans}.`,8000);
}
const memePlace=(x,y)=>x.id===y.id&&x.p.every((v,i)=>Math.abs(v-y.p[i])<.05)&&x.a.every((v,i)=>Math.abs(v-y.a[i])<.05)&&x.u.every((v,i)=>Math.abs(v-y.u[i])<.05);
/* Ajoute la pièce d'en face quand elle existe, qu'elle a la place et qu'elle tient à quelque chose. */
function enMiroir(reste,N){
  const M=N.map(symetrique);if(M.some(x=>!x)||M.every(x=>N.some(y=>memePlace(x,y))))return N;
  const P=[...reste,...N];if(!N.some(connue)){const l=libresI(P);return M.every(x=>!genreI(x.id)||l(x))?[...N,...M]:N}
  const R=reseau(P);if(!tient(P,R,M)||!M.some(x=>prises(x).some(t=>(t.s?R.E:R.O).has(t.cle))))return N;
  return[...N,...M];
}
function commencer(variantes,reste,garde){
  const L2=places(reste,variantes);if(!L2.length)return dire($t`Aucun endroit libre ne convient à cette pièce.`);
  const par=new Map;L2.forEach(l=>{const q=l.t.map((v,i)=>v+l.n[i]*.35),k=lieuP(q);par.has(k)?par.get(k).l.push(l):par.set(k,{q,l:[l]})});
  // à chaque endroit, l'orientation d'origine d'abord
  for(const x of par.values())x.l.sort((a,b)=>b.m[0]-a.m[0]||a.v-b.v);
  // l'aménagement se pose de l'intérieur, tout le reste de l'extérieur ; les fenêtres, des deux côtés
  const g=variantes[0].some(connue)?'':genreI(variantes[0].find(x=>genreI(x.id)).id);if(g!=='F')AT.dedans=!!g;
  const tous=[...par.values()];if(AT.dedans){const Y=etagesC(reste).filter(y=>tous.some(x=>auNiveau(x,y)));if(Y.length&&!Y.includes(AT.etage))AT.etage=pres(Y,AT.etage)}
  AT.pose={variantes,reste,garde,tous,pts:tous,i:-1,tour:AT.pose?.garde?0:AT.pose?.tour||0,fin:null};AT.sel=[];AT.aide=false;dAtelier();
}
/* ---- La vue de l'intérieur : un étage à la fois, sans plafond ---- */
const etagesC=P=>niveaux(P),pres=(Y,y)=>Y.reduce((a,b)=>Math.abs(b-y)<Math.abs(a-y)?b:a),auNiveau=(x,y)=>Math.abs(x.l[0].N.find(z=>genreI(z.id)).p[1]-y)<.5;
function changerEtage(d){const Y=etagesC(AT.pose?.reste||piecesC()),i=Y.indexOf(pres(Y,AT.etage))+d;if(!AT.dedans||!Y[i]&&Y[i]!==0)return;AT.etage=Y[i];if(AT.pose)AT.pose.i=-1;else AT.sel=[];dAtelier()}
const porteBagages=(P,id)=>unique(id)&&P.some(x=>x.id===id);
const ajouterPiece=ids=>{if(porteBagages(piecesC(),ids[0]))return dire($t`Ce porte-bagages est déjà dans la corvette : un seul de chaque.`);AT.pose=null;AT.ids=ids;commencer(ids.map(id=>[{id,p:[0,0,0],u:[0,1,0],a:[0,0,1],c:teinteCourante()}]),piecesC())};
function arreter(){AT.pose=null;AT.ids=null;dAtelier()}
function fantome(){
  const o=AT.pose,x=o?.pts[o.i];if(!x){o&&(o.fin=null);AT.vue.fantome(null)}
  else{const l=x.l[o.tour%x.l.length];o.fin=AT.sym&&!o.garde?enMiroir(o.reste,l.N):l.N;AT.vue.fantome(o.fin,o.reste)}
  AT.vue.peindre();dJauges();const vb=$('at_vue'),f=o?.fin?.find(x=>genreI(x.id)==='F');if(vb){vb.innerHTML=f?vueBouchee(f,o.reste):'';vitrer()}const c=$('at_n');if(c){const seul=x?.l.length===1;c.classList.toggle('warn',seul);c.innerHTML=(seul?ico('alerte'):x?ico('tourner'):ico('sgauche'))+`<span>${x?seul?$t`Une seule orientation ici`:$t`Orientation ${o.tour%x.l.length+1} sur ${x.l.length}`:$t`Approche la souris d’un point`}</span>`}
}
const tournerPiece=()=>{if(AT.pose){AT.pose.tour++;fantome()}};
const suivi={
  /* Place prise à gauche, en bas et à droite : la corvette se centre dans le reste. */
  clicDroit(x,y){if(AT.vue.sous(x,y)<0)renoncer()},
  sorte:x=>CV.i[x.id]?'piece':/^B_(COK|ALK)_/.test(x.id)?'acces':genreI(x.id)==='S'?'escalier':genreI(x.id)?'meuble':'dehors',
  zone:()=>innerWidth<820?[0,60,0]:[AT.ferme?0:258,60,150],
  survol(x,y){const o=AT.pose;if(!o)return;let b=-1,m=80,z=9;
    if(x>=0){const E=o.pts.map(p=>AT.vue.ecran(p.q)),d=E.map(e=>Math.hypot(e[0]-x,e[1]-y)),min=Math.min(...d);if(min<m)d.forEach((v,i)=>{if(v<min+12&&E[i][2]<z){z=E[i][2];b=i}})}
    if(b<0&&x>=0)return;if(b!==o.i){o.i=b;fantome()}},
  clic(x,y,plus){const o=AT.pose;
    if(o){suivi.survol(x,y);if(!o.fin)return;const N=[...o.reste,...o.fin],n=o.fin.length;
      if(o.garde){AT.pose=null;refaire(N,Array.from({length:n},(_,i)=>o.reste.length+i));return}
      AT.pose=null;const suite=o.variantes;if(suite[0].some(x=>unique(x.id))){AT.ids=null;return refaire(N,[o.reste.length])}refaire(N);const t=o.tour;if(page==='atelier'){commencer(suite,piecesC());if(AT.pose){AT.pose.tour=t;suivi.survol(x,y)}}return}
    const i=AT.vue.sous(x,y);if(i>=0&&!plus&&AT.sel.includes(i)){actAtelier.at_deplacer();return suivi.survol(x,y)}
    if(AT.portee==='tout'||i<0)AT.portee='';AT.sel=i<0?[]:plus?AT.sel.includes(i)?AT.sel.filter(j=>j!==i):[...AT.sel,i]:[i];if(AT.sel.length)AT.aide=false;const c=i>=0&&piecesC()[i];if(c&&/[MS]/.test(genreI(c.id))&&!AT.dedans){AT.dedans=true;AT.etage=c.p[1]}dAtelier()}};

/* Annule la pose en cours, sinon oublie la sélection. Rend false quand il n'y a rien à annuler. */
function renoncer(){if(AT.pose)arreter();else if(AT.sel.length){AT.sel=[];AT.portee='';dAtelier()}else return false;return true}
const pieceNeuve=([id,p,u,a])=>({id,p:p.map(net),u:u.map(net),a:a.map(net),c:teinteCourante()});
const actAtelier={
  async corvetteNeuve(){
    if(!S.libresV.length)return dire($t`Les 12 places de vaisseau sont prises.`);try{await chargerCorvette()}catch{return dire($t`Les modèles 3D des corvettes n’ont pas pu être chargés.`)}
    const i=S.libresV[0];AT.teinte=99;
    change(()=>{const l=corvetteNeuve(i,'','C'),v=l.inv[0];['LAUNCHER','SHIPJUMP1','HYPERDRIVE','SHIPSHIELD'].forEach((id,j)=>v.a[j]=neuf(id));
      const P=[...l.corv,...CV.base.filter(x=>x[0]!=='U_PARAGON').map(pieceNeuve)];accorder([],P,v,null);l.corv=P;
      S.libresV=S.libresV.filter(x=>x!==i);const n=S.L.findLastIndex(x=>x.k==='ship');S.L.splice(n+1,0,l);vu=n+1;onglet=0;grpOuv='vaisseaux'});
    act.atelier();dire($t`Voici une petite corvette complète. Ajoute, déplace et repeins ses pièces, puis enregistre.`,8000)},
  at_tiroir(){AT.ferme=!AT.ferme;dOutilsC();dTitreC();AT.vue.peindre()},at_plein(){pleinEcran(!plein)},at_sym(){AT.sym=!AT.sym;dOutilsC();if(AT.pose)fantome()},at_aide(){},
  at_dedans(){const P=piecesC(),Y=etagesC(P);if(!Y.length)return dire($t`Il faut d’abord un habitacle.`);AT.dedans=!AT.dedans;
    const c=P[AT.sel[0]];if(AT.dedans){AT.etage=pres(Y,c?c.p[1]:AT.etage);if(AT.pose&&AT.pose.variantes[0].some(connue))AT.pose=AT.ids=null;AT.sel=c&&suivi.sorte(c)==='dehors'?[]:AT.sel}
    if(AT.pose)AT.pose.i=-1;dAtelier()},
  at_haut(){changerEtage(1)},at_bas(){changerEtage(-1)},
  at_couleurs(){AT.ouvre=AT.ouvre==='c'?'':'c';AT.portee='';dAtelier()},at_tout(){AT.portee='tout';dAtelier()},at_choisies(){AT.portee='sel';dAtelier()},at_modules(){AT.ouvre=AT.ouvre==='m'?'':'m';dAtelier()},at_jauges(){AT.jauges=!AT.jauges;dAtelier()},at_autres(){AT.ouvre=AT.ouvre==='r'?'':'r';dAtelier()},
  atelier(){page='atelier';AT.aide=true;AT.sel=[];AT.pose=null;AT.ids=null;AT.dedans=false;dessiner();$('main').scrollTop=0},
  fiche(){page='lieu';AT.pose=null;pleinEcran(false);dessiner()},
  at_tourner:tournerPiece,at_stop:arreter,
  at_deplacer(){const P=piecesC(),G=ensemble(P,grappe(P,AT.sel));if(G.includes(racine(P)))return dire($t`Le train d’atterrissage du départ reste en place : la corvette est construite autour de lui.`,7000);const g=new Set(G);commencer([G.map(i=>P[i])],P.filter((_,i)=>!g.has(i)),true)},
  at_copier(){const P=piecesC(),G=ensemble(P,AT.sel).filter(i=>!unique(P[i].id));if(!G.length)return dire($t`Un porte-bagages ne se duplique pas : un seul de chaque par corvette.`);commencer([G.map(i=>{const {de,...x}=P[i];return x})],P)},
  at_retirer(){const P=piecesC(),G=new Set(grappe(P,AT.sel)),r=racine(P);if(G.has(r))return dire($t`Le train d’atterrissage du départ reste en place : la corvette est construite autour de lui.`,7000);
    for(const x of escaliersPerdus(P.filter((_,i)=>!G.has(i))))if(!escaliersPerdus(P).includes(x))G.add(P.indexOf(x));const n=G.size-AT.sel.length;refaire(P.filter((_,i)=>!G.has(i)));if(n>0)dire($t`Les pièces qui ne tenaient que par là sont parties avec (${n}). « Annuler » les remet.`,7000)},
  at_ordre(){refaire(meilleursDabord(piecesC()));dire($t`Les pièces aux meilleurs modules passent en premier.`)},
  at_base(){const P=piecesC();refaire([...P.filter(x=>x.id==='U_PARAGON'),...CV.base.filter(x=>x[0]!=='U_PARAGON').map(pieceNeuve)]);AT.vue.cadrer();AT.vue.peindre();dire($t`Il ne reste qu’une petite corvette complète. « Annuler » remet l’ancienne.`,7000)},
  at_cadrer(){AT.vue.cadrer();AT.vue.peindre()}
};
/* Ce que l'on peint : toute la corvette, ou seulement les pièces choisies. */
const porteeC=()=>AT.portee||(AT.sel.length?'sel':'tout');
function peindreC(f){const P=piecesC(),C=porteeC()==='sel'?new Set(AT.sel):null;if(C&&!C.size)return dire($t`Clique d’abord sur les pièces à peindre.`);const N=P.map((x,i)=>peinteC(x)&&(!C||C.has(i))?{...x,c:f(x.c)}:x);if(!C)AT.teinte=f(teinteCourante());if(JSON.stringify(N)!==JSON.stringify(P))refaire(N,AT.sel);else dAtelier()}

/* ---- Affichage ---- */
/* Au survol ou au clavier, la description de la pièce, celle du jeu. */
const amenagementC=id=>({F:$t`Se pose sur une paroi d’habitacle qui donne sur l’extérieur.`,S:$t`Relie deux habitacles superposés. Se pose dans celui du bas.`,M:$t`Se pose contre une paroi gauche ou droite d’un habitacle. Entre deux habitacles, il ferme le passage.`})[genreI(id)]+(unique(id)?' '+$t`Donne accès au coffre ${coffreC(id)}, le même que dans tes bases.`:'');
const infoC=b=>{const e=$('atinfo');if(!b?.dataset.info||!b.isConnected){e.hidden=true;return}
  const id=b.dataset.info,d=DON.descC[DON.descDe[id]]||'',m=moduleC(id);
  e.innerHTML=`<b>${esc(nomPieceC(id))}</b>${d.split('\n').filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('')}${genreI(id)?`<p>${amenagementC(id)}</p>`:''}${porteBagages(piecesC(),id)?`<p class="limi">${$t`Déjà dans la corvette : un seul de chaque.`}</p>`:''}${m?`<p class="apport">${$t`Module apporté`} : ${esc(obj(m)[0])}</p>`:''}${m&&aLaLimite(m,modulesDe(piecesC()))?`<p class="limi">${limiteTexte(id,m)}</p>`:''}`;e.hidden=false;
  const r=b.getBoundingClientRect(),h=e.offsetHeight,l=e.offsetWidth,g=(b.closest('.tir')||b.closest('.pcv')).getBoundingClientRect(),x=g.right+12;
  e.style.left=(x+l<innerWidth?x:Math.max(8,g.left-l-12))+'px';e.style.top=Math.max(8,Math.min(r.top,innerHeight-h-8))+'px'};
const carteC=(ids,attr,plein=false)=>{const m=moduleC(ids[0]);return`<button ${attr} ${plein?'class="lim"':''} data-info="${ids[0]}" aria-label="${esc(nomPieceC(ids[0]))}">${icone(CAT[ids[0]][1])}<span>${esc(nomPieceC(ids[0]))}</span>${m&&obj(m)[2]?rk(obj(m)[2]):''}</button>`};
/* Seules les pièces posées pour leurs chiffres sont grisées à la limite : un habitacle, un cockpit ou une décoration servent toujours. */
const POUR_CHIFFRES=['Moteurs','Réacteurs','Boucliers','Armes'],chiffree=id=>CV.k.some(([n,l])=>POUR_CHIFFRES.includes(n)&&l.some(ids=>ids.includes(id)));
const limiteTexte=(id,m)=>chiffree(id)?$t`Limite de performance atteinte (${$t(RESEAUX[familleCV(m)])}) : cette pièce sera uniquement cosmétique.`:$t`${$t(RESEAUX[familleCV(m)])} : le maximum de modules est déjà atteint. Celui de cette pièce n’ajoutera rien, mais elle garde son usage et son apparence.`;
function dCatalogueC(){
  const q=$('atq').value.trim(),K=q?CV.k.flatMap(k=>k[1]).filter(ids=>norm(nomPieceC(ids[0])+' '+roleC(moduleC(ids[0]))).includes(norm(q))):CV.k[AT.cat][1];
  const M=modulesDe(piecesC()),lim=ids=>chiffree(ids[0])&&aLaLimite(moduleC(ids[0]),M),V=AT.masque?K.filter(ids=>!lim(ids)):K;$('atm').checked=AT.masque;
  $('atk').innerHTML=V.map(ids=>carteC(ids,`data-atp="${ids.join(' ')}" aria-pressed="${AT.ids?.[0]===ids[0]}"`,lim(ids)||porteBagages(piecesC(),ids[0]))).join('')||`<p class="hint">${K.length?$t`Ces pièces ont toutes atteint leur limite de performance.`:$t`Aucune pièce ne porte ce nom.`}</p>`;
}
const porteeH=()=>{const k=porteeC();return`<div class="tete"><h2>${$t`Couleurs`}</h2><div class="seg fin por" role="group" aria-label="${$t`Ce qui change de couleur`}"><button data-a="at_tout" aria-pressed="${k==='tout'}">${$t`Toute la corvette`}</button><button data-a="at_choisies" aria-pressed="${k==='sel'}">${$t`Pièces choisies`}</button></div>${k==='sel'?`<p class="hint">${AT.sel.length?$p(AT.sel.length,$q`pièce choisie`,$q`pièces choisies`)+'. '+$t`Maj + clic pour en ajouter.`:$t`Clique sur une pièce de la corvette. Maj + clic en choisit plusieurs.`}</p>`:''}</div>`};
const couleursC=()=>{const k=porteeC(),s=k==='sel'?AT.sel.map(i=>piecesC()[i]).filter(peinteC):[],c=s.length?s[0].c:teinteCourante();return`<section><div class="seg fin" role="group" aria-label="${$t`Finition`}">${FINITIONS.map((f,i)=>`<button data-atf="${i}" aria-pressed="${(c>>>24&3)===i}">${$t(f)}</button>`).join('')}</div><div class="tnc">${[...DON.teintesJeu,...DON.teintesJeu.includes(c&255)?[]:[c&255]].map((k,i)=>`<button data-att="${k}" aria-pressed="${(c&255)===k}" aria-label="${$t`Teinte ${i+1}`}" title="${$t`Teinte ${i+1}`}" style="--a:${DON.teintes[k][0]};--b:${DON.teintes[k][1]}"></button>`).join('')}</div></section>`};
function reglesC(P){
  const {err}=verifierCorvette(P);return{seules:err.find(e=>e.seules)?.seules||[],err:err.map(e=>e.manque?$t`Il manque : ${bas($t(e.manque))}.`:e.cockpits?$t`Une corvette n’a qu’un seul cockpit.`:e.train?$t`Il faut un train d’atterrissage au point de départ.`:$t`Des pièces ne tiennent plus au reste (${e.seules.length}, en rouge).`)};
}
const pil=(a,i,t,plus='')=>`<button class="gl pil" data-a="${a}" ${plus}>${ico(i)}${t}</button>`,rond=(a,i,t,plus='')=>`<button class="gl rond ${a==='at_aide'?'aide':''}" data-a="${a}" data-bulle="${t}" aria-label="${t}" ${plus}>${ico(i)}</button>`;
/* Un bouton et sa touche, dessinée à cheval sur son bord. */
const touche=(a,i,t,k)=>`<button class="gl pil tch" data-a="${a}">${ico(i)}${t}<kbd aria-hidden="true">${k}</kbd></button>`;
function dTitreC(){$('att').innerHTML=rond('fiche','retour',$t`Retour à la fiche`)+`<h1>${esc(nomDe(L()))}</h1>`+rond('at_tiroir','tiroir',AT.ferme?$t`Afficher les pièces`:$t`Masquer les pièces`,`aria-expanded="${!AT.ferme}"`);
  document.querySelector('.atl').classList.toggle('ferme',AT.ferme)}
const etageB=([a,i,t,non])=>`<button data-a="${a}" data-bulle="${t}" aria-label="${t}" ${non?'disabled':''}>${ico(i)}</button>`;
function dOutilsC(){
  const G=[['sgauche',$t`Glisser : tourner`],['sdroite',$t`Clic droit : déplacer`],['molette',$t`Molette : approcher`]];
  const Y=AT.dedans?etagesC(AT.pose?.reste||piecesC()):[],e=Y.indexOf(AT.etage);
  $('ato').innerHTML=pil('at_dedans','oeil',`<span>${$t`Vue intérieure`}</span>`,`role="switch" aria-label="${$t`Vue intérieure`}" title="${$t`Voir les habitacles de l’intérieur, étage par étage`}" aria-checked="${AT.dedans}"`)
    +(AT.dedans?`<div class="gl pil etg" role="group" aria-label="${$t`Étage`}">${[['at_bas','bas',$t`Étage du dessous (Page bas)`,e<=0]].map(etageB).join('')}<span id="at_etg" role="status">${$t`Étage ${e+1} / ${Y.length}`}</span>${[['at_haut','haut',$t`Étage du dessus (Page haut)`,e>=Y.length-1]].map(etageB).join('')}</div>`:'')
    +rond('at_sym','flip',$t`Poser aussi en face, par symétrie`,`aria-pressed="${AT.sym}"`)+rond('at_cadrer','cadre',$t`Recentrer la caméra`)+rond('at_plein',plein?'reduit':'plein',plein?$t`Quitter le plein écran (F11)`:$t`Plein écran (F11)`)
    +rond('at_aide','aide',G.map(x=>x[1]).join(' · '))+`<div class="gl pil cmd">${G.map(([i,t])=>`<span>${ico(i)}${t}</span>`).join('')}</div>`;
  vitrer();
}
/* Du vert à l'orange jusqu'au repère du jeu, puis au rouge au double. */
function compteurC(P){
  const n=P.filter(compte).length,m=AT.repere.nombre,h=n<=m?145-110*n/m:Math.max(0,35-35*(n-m)/m);
  return`<div class="gl pil cpt" id="at_nb" tabindex="0" style="--cc:hsl(${Math.round(h)} 90% 68%)" data-bulle="${$t`Au-delà de ${m} pièces, le jeu prévient que la corvette peut ralentir l’affichage. Les fenêtres ne comptent pas.`}${AT.repere.mod?' '+$t`Repère changé par le mod ${esc(AT.repere.mod)}.`:''}">${ico('cube')}<span>${$p(n,$q`pièce`,$q`pièces`)}</span></div>`;
}
/* Une fenêtre peut donner sur une aile ou une arme : on le dit, sans l'interdire. */
const vueBouchee=(x,P)=>{const i=AT.vue.bouche(x,hoteI(P,x));return i<0?'':`<div class="gl pil info" role="status">${ico('alerte')}<div>${$t`Vue bouchée par : ${esc(nomPieceC(P[i].id))}. Tu peux poser la fenêtre quand même.`}</div></div>`};
/* La phrase du jeu, quand une pièce de plus ne change que l'allure. */
const limiteC=(m,M,id)=>aLaLimite(m,M)?`<div class="gl pil info" id="at_lim" role="status">${ico('aide')}<div>${limiteTexte(id,m)}${M[familleCV(m)].some(x=>x<m)&&chiffree(id)?' '+$t`Pour qu’elle compte, mets ensuite les meilleures en premier (Modules).`:''}</div></div>`:'';
/* Les pièces telles qu'elles seraient après le geste en cours : pose, survol du catalogue, d'un remplacement ou de « Retirer ». */
function projetC(){
  const P=piecesC(),v=AT.vise,o=AT.pose;
  if(v?.t==='p')return[...P,...v.ids.slice(0,1).map(id=>({id}))];
  if(v?.t==='r')return P.map((x,i)=>i===AT.sel[0]?{...x,id:v.ids[0]}:x);
  if(v?.t==='x'){const G=new Set(grappe(P,AT.sel));return P.filter((_,i)=>!G.has(i))}
  return o&&!o.garde?[...P,...(o.fin||o.variantes[0])]:P;
}
/* Les curseurs : l'état actuel, et ce que le geste en cours y change. */
function dJauges(){
  const e=$('at_jauges');if(!e||!CV)return;const A=bilanC(modulesDe(piecesC())),B=bilanC(modulesDe(projetC())),X=sommetC();
  const n=v=>Math.round(v).toLocaleString(LG),dit={v:x=>`+${n(x)} %`,m:x=>`+${n(x)} %`,b:x=>`+${n(x)} %`,h:x=>`+${n(x)} ${$t`al`}`,d:x=>`−${n(x)} %`,s:x=>`+${n(x)}`,a:x=>`${n(x)} / ${X.a}`};
  e.innerHTML=CARACT.map(([k,nom])=>{const a=A[k],b=B[k],w=x=>Math.min(100,100*x/X[k]),c=Math.round(b)-Math.round(a);
    return`<li data-k="${k}" class="${c>0?'plus':c<0?'moins':''}"><span>${$t(nom)}</span><b>${dit[k](b)}${c?` <i>${c>0?'▲':'▼'} ${n(Math.abs(c))}</i>`:''}</b><div class="jg"><u style="width:${w(Math.min(a,b))}%"></u><s style="width:${Math.abs(w(b)-w(a))}%"></s></div></li>`}).join('');
}
const jaugesC=()=>`<section class="gl carte jau"><button data-a="at_jauges" aria-expanded="${AT.jauges}">${ico('puce')}<span>${$t`Apport des pièces`}</span></button>${AT.jauges?`<ul id="at_jauges" title="${$t`Estimation : le bonus exact de chaque module vient d’un tirage du jeu. La barre pleine est le mieux que les pièces permettent.`}"></ul>`:''}</section>`;
const viserC=v=>{if(JSON.stringify(v)===JSON.stringify(AT.vise))return;AT.vise=v;dJauges()};
$('p_atelier').addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const b=e.target.closest('[data-atp],[data-atr],[data-a=at_retirer]'),d=b?.dataset;viserC(!b?null:d.atp?{t:'p',ids:d.atp.split(' ')}:d.atr?{t:'r',ids:[d.atr]}:{t:'x'})});
$('inv').addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const b=e.target.closest('[data-obj]');if(b!==bulleB)bulle(b)});
$('inv').addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))bulle(e.target.closest('[data-obj]'))});
for(const z of['pointerleave','focusout','dragstart','pointerdown'])$('inv').addEventListener(z,()=>bulle());$('main').addEventListener('scroll',()=>bulle(),true);
$('p_atelier').addEventListener('pointerleave',()=>viserC(null));
const vitrer=()=>{verrerie.disconnect();document.querySelectorAll('#p_atelier .gl:not(.pst .rond)').forEach(e=>{verre(e);verrerie.observe(e)})};
async function dAtelier(){
  if(!L()?.corv?.length){page='lieu';pleinEcran(false);return dessiner()}
  dTitreC();
  if(!CV||!view3d.charger||!MESH.Corvette){try{await Promise.all([chargerCorvette(),view3d.charger(),api('repere-corvette').then(r=>AT.repere=r,()=>{})])}catch{return dire($t`Les modèles 3D des corvettes n’ont pas pu être chargés.`)}if(page!=='atelier')return}
  const P=piecesC(),l=L(),neuve=AT.lieu!==pid+cleLieu(l);AT.sel=AT.sel.filter(i=>i<P.length);
  $('atc').innerHTML=CV.k.map(([n],i)=>`<option value="${i}" ${i===AT.cat?'selected':''}>${$t(n)}</option>`).join('');dCatalogueC();
  if(!AT.vue?.pret()){try{AT.vue=view3d.atelier($('atv'),suivi)}catch{return dire($t`La vue 3D n’est pas disponible sur ce PC : l’atelier ne peut pas s’ouvrir.`)}AT.neuf=true}
  const r=reglesC(P),o=AT.pose,Y=etagesC(o?.reste||P);if(!Y.length)AT.dedans=false;if(AT.dedans)AT.etage=pres(Y,AT.etage);
  if(o)o.pts=AT.dedans?o.tous.filter(x=>auNiveau(x,AT.etage)):o.tous;
  if(o){AT.vue.montrer(o.reste);AT.vue.points(o.pts.map(p=>p.q))}else{AT.vue.montrer(P,AT.sel,r.seules);AT.vue.points(null);AT.vue.fantome(null)}
  if(neuve||AT.neuf)AT.vue.interieur(null);AT.vue.interieur(AT.dedans?AT.etage:null);if(AT.neuf||neuve){AT.vue.cadrer();AT.neuf=false;AT.lieu=pid+cleLieu(l)}AT.vue.peindre();
  // le cadre reste fixe, seul son contenu défile
  const carte=(h,x='',tete='')=>x==='defile'?`<section class="gl carte cdr">${tete}<div class="defile">${h}</div></section>`:`<section class="gl carte ${x}">${h}</section>`,vueF=(x,P)=>genreI(x.id)==='F'?vueBouchee(x,P):'',bascule=(a,k,i,t)=>pil(a,i,t,`aria-expanded="${AT.ouvre===k}"`);
  const ennui=r.err.length?`<div class="gl pil faute" role="status">${ico('alerte')}<div><b>${$t`À corriger avant d’enregistrer`}</b><br>${r.err.join('<br>')}</div></div>`:'';
  let h='';
  if(o){const n=o.variantes[0].length;
    h=carte(`<h2>${esc(n>1?$p(n,$q`pièce à poser`,$q`pièces à poser`):nomPieceC(o.variantes[0][0].id))}</h2><p class="hint">${$t`Les points montrent où elle peut s’accrocher. Approche la souris, puis clique pour poser.`}</p>`)
      +limiteC(moduleC(o.variantes[0][0].id),modulesDe(o.reste),o.variantes[0][0].id)+`<div class="gl pil" id="at_n" role="status"></div><div id="at_vue" class="avu"></div>`+touche('at_tourner','tourner',$t`Tourner (R)`,'R')+touche('at_stop',o.garde?'non':'fini',o.garde?$t`Annuler (Échap)`:$t`Terminer (Échap)`,'Esc')+compteurC(o.reste)+jaugesC()}
  else if(AT.sel.length){const S1=AT.sel.map(i=>P[i]),x=S1[0],m=moduleC(x.id),pareil=S1.length===1&&connue(x)?CV.k.flatMap(k=>k[1]).filter(ids=>ids.length===1&&ids[0]!==x.id&&CV.o[ids[0]]?.[0]===CV.o[x.id][0]&&ids[0].split('_')[1]===x.id.split('_')[1]):S1.length===1&&/[FM]/.test(genreI(x.id))?CV.k.flatMap(k=>k[1]).filter(([i])=>genreI(i)===genreI(x.id)&&i!==x.id&&!porteBagages(P,i)):[];
    h=carte(`<h2>${esc(S1.length>1?$p(S1.length,$q`pièce choisie`,$q`pièces choisies`):nomPieceC(x.id))}</h2>${S1.length===1&&m?`<p class="hint">${rk(obj(m)[2])} ${roleC(m)}</p>`:''}`)
      +(S1.length===1&&m&&P.slice(0,AT.sel[0]).filter(y=>familleCV(moduleC(y.id))===familleCV(m)).length>=plafond(familleCV(m))?limiteC(m,modulesDe(P),P[AT.sel[0]].id):'')
      +(S1.length===1?vueF(x,P):'')+pil('at_deplacer','bouger',$t`Déplacer`)+(AT.sel.every(i=>unique(P[i].id))?'':pil('at_copier','copier',$t`Dupliquer`))+touche('at_retirer','jeter',$t`Retirer (Suppr)`,ico('suppr'))+bascule('at_couleurs','c','couleurs',$t`Couleurs`)+(pareil.length?bascule('at_autres','r','echange',$t`Remplacer par`):'')
      +(AT.ouvre==='c'?carte(couleursC(),'defile',porteeH()):AT.ouvre==='r'&&pareil.length?carte(`<div class="pcv">${pareil.map(ids=>carteC(ids,`data-atr="${ids[0]}"`)).join('')}</div>`,'defile'):'')+ennui+compteurC(P)+jaugesC()}
  else{const M=modulesDe(P),mieux=JSON.stringify(modulesDe(meilleursDabord(P)))!==JSON.stringify(M);
    h=(AT.aide?carte(`<p class="hint" style="margin:0">${$t`Choisis une pièce à gauche pour l’ajouter, ou clique sur une pièce de la corvette pour la repeindre ou la retirer. Un second clic la déplace. Maj + clic en choisit plusieurs, un clic droit dans le vide annule.`}</p>`):'')+bascule('at_couleurs','c','couleurs',$t`Couleurs`)+bascule('at_modules','m','puce',$t`Modules`)
      +(AT.ouvre==='c'?carte(couleursC(),'defile',porteeH()):AT.ouvre==='m'?carte(`<h2>${$t`Modules apportés par les pièces`}</h2><ul class="mcv">${Object.values(M).map(l=>`<li><span>${roleC(l[0])}</span><b>${l.map(m=>rk(obj(m)[2])).join('')}</b></li>`).join('')}</ul><p class="hint">${$t`Le jeu ne compte que trois pièces par famille : les premières de la liste.`}</p>${mieux?`<button class="btn" data-a="at_ordre">${$t`Mettre les meilleures en premier`}</button>`:''}`,'defile'):'')
      +pil('at_base','tourner',$t`Repartir d’une petite corvette`)+ennui+compteurC(P)+jaugesC()}
  const y=$('atd').querySelector('.defile')?.scrollTop||0;$('atd').innerHTML=h;const d=$('atd').querySelector('.defile');if(d)d.scrollTop=y;
  AT.vise=null;dOutilsC();if(o)fantome();else dJauges();
  // Colonne trop haute pour la fenêtre : les curseurs se serrent, puis se replient
  const D=$('atd'),J=D.querySelector('.jau'),trop=()=>D.scrollHeight>D.clientHeight+1||(d=>d&&d.scrollHeight>d.clientHeight+1&&d.clientHeight<420)(D.querySelector('.defile'));J.classList.toggle('serre',trop());J.classList.toggle('replie',trop());if(J.classList.contains('replie'))J.firstChild.setAttribute('aria-expanded','false');
}
/* Une corvette modifiée doit respecter les règles avant d'être enregistrée. */
const corvetteFautive=()=>CV?S.L.findIndex(l=>l.corv?.length&&JSON.stringify(l.corv)!==JSON.stringify(S0.L.find(x=>cleLieu(x)===cleLieu(l))?.corv)&&verifierCorvette(l.corv).err.length):-1;

/* ---- Enregistrer ---- */
function dialogue(t,corps,actions){$('dlg').innerHTML=`<h2 id="dt">${t}</h2>${corps}<div class="acts">${actions}</div>`;if(!$('dlg').open)$('dlg').showModal()}
const fermer=()=>$('dlg').close();
async function revoir(relire=true){
  const m=modifs();if(!m.ordres.length)return;const f=corvetteFautive();if(f>=0){vu=f;act.atelier();return dire($t`Cette corvette ne respecte pas encore les règles du jeu : corrige ce qui est indiqué à droite, puis enregistre.`,8000)}if(relire)try{await lister()}catch(e){return dire(e.message)}
  redessiner=()=>revoir(false);
  dialogue($t`Enregistrer ces changements ?`,m.texte.map(([n,l])=>`<h3>${esc(n)}</h3><ul>${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`).join('')+(jeu?noteJeu():'')+(jeu&&!libre?'':noteCopie()),
    `<button class="btn go" data-a="${jeu&&!libre?'revoir':'ecrire'}">${jeu&&!libre?$t`Réessayer`:jeu?$t`Je suis sur l’écran titre, enregistrer`:$t`Enregistrer`}</button><button class="btn" data-a="fermer">${$t`Revenir`}</button>`);
}
async function restaurer(nom,relire=true){
  if(relire)try{await lister()}catch(e){return dire(e.message)}
  redessiner=()=>restaurer(nom,false);const n=modifs().ordres.length,non=jeu&&!libre;
  dialogue($t`Restaurer cette copie ?`,`<p>${$t`Ta partie actuelle sera remplacée par cette copie. Elle est d’abord copiée à son tour, donc tu pourras revenir en arrière.${n?` ${$t`Tes changements non enregistrés seront perdus.`}`:''}`}</p>`+(jeu?noteJeu():''),`<button class="btn go" ${non?'disabled':''} data-ok="${esc(nom)}">${jeu&&libre?$t`Je suis sur l’écran titre, restaurer`:$t`Restaurer`}</button><button class="btn" data-a="fermer">${$t`Revenir`}</button>`);
}
async function ecrire(b){
  if(occupe)return;occupe=true;b.disabled=true;b.textContent=$t`Enregistrement…`;let ok=false;
  const fait=compterBilan();try{await api('partie/'+pid,{empreinte:emp,changements:modifs().ordres,ecranTitre:jeu&&libre});ok=true;noterBilan(fait);await lister();await ouvrir(pid,true);fermer();dire(jeu?$t`C’est enregistré. Charge maintenant cette partie depuis l’écran titre.`:$t`C’est enregistré, et une copie de l’ancienne partie est gardée.`,7000)}
  catch(e){dialogue(ok?$t`Enregistré, mais la partie n’a pas pu être relue`:$t`Rien n’a été enregistré`,`<p>${esc(e.message)}</p>`,`<button class="btn go" data-a="fermer">${$t`Compris`}</button>`)}
  occupe=false;
}

/* ---- Actions ---- */
const statsAuMax=l=>{for(const [k,,b] of limites(l))if(b!=null)l.st[k]=Math.max(l.st[k],b)};
const inv=()=>S.L[vu].inv[onglet],apercu=()=>{sel=null;fresh=new Set(plan.a.flatMap((s,i)=>s?[i]:[]));dessiner()};
const act={
  annuler(){if(!passe.length)return;if(page==='atelier'){AT.pose=null;AT.ids=null;AT.sel=[]}if(plan){plan=null}else garderLieu(()=>{futur.push(S);S=passe.pop()});sel=null;edite=-1;dessiner()},
  retablir(){if(!futur.length)return;if(page==='atelier'){AT.pose=null;AT.ids=null;AT.sel=[]}plan=null;garderLieu(()=>{passe.push(S);S=futur.pop()});sel=null;edite=-1;dessiner()},revoir,fermer,ecrire,installerMaj,quitter(){hote.postMessage('fin')},
  chercherMaj(){maj=null;majErr='';dessiner();chercherMaj()},
  copierVersion,outilMods,
  sansnom(){edite=-1;dessiner()},
  async nomhasard(b){const n=+b.dataset.n;if(edite!==n){edite=n;dessiner()}await proposer('nam',genreNom(S.L[n]));$('nam')?.focus()},
  async nomFregate(){await proposer('fnom','fregate');if($('fnomok'))$('fnomok').hidden=false},fnomok(){const v=$('fnom').value.trim();if(!v)return dire($t`Il faut un nom.`);if(v!==S.F[fr].nom)change(()=>S.F[fr].nom=v);else dFregates()},
  nomOutil(){return proposer('tname',/^staff/.test(K.m)?'baton':'outil')},
  tri(){menuTri(!triOuv)},reunir(){menuTri(false);const r=reunir(I().a);if(!r.n)return dire($t`Rien à réunir : les piles de cet inventaire sont déjà regroupées.`);change(()=>{inv().a=r.a;sel=null});dire(`${$p(r.n,$q`pile réunie`,$q`piles réunies`)}. ${$t`« Annuler » remet tout comme avant.`}`)},
  equiper(){const r=equiper(L(),I(),but);if(r.manque)return dire($t`Il faut ${r.manque} cases actives, il y en a ${r.place}.`);const n=[...new Set(r.retire.map(s=>obj(s.id)[0]+(obj(s.id)[2]?' '+obj(s.id)[2]:'')))];plan={a:r.a,note:n.length?`${$t`Seront retirés :`} `+n.join(', ')+'.':$t`Rien n’est retiré.`};apercu()},
  ranger(){const v=I(),i=v.a.filter(Boolean);if(i.length>v.on.filter(Boolean).length)return dire($t`Il y a plus d’objets que de cases actives.`);plan={a:ranger(v,i,PRIO[L().k]?.[but]||{}),note:$t`Rien n’est ajouté ni retiré, tout est seulement rangé.`};apercu()},
  optimiser(){const r=optimiser(L(),I());if(r.manque)return dire($t`Il y a plus d’objets que de cases actives.`);
    const idees=r.idees.slice(0,Math.max(0,r.libre)),reste=r.idees.length-idees.length;
    plan={a:r.a,idees,note:(r.mieux?`${$t`${$p(r.mieux,$q`module passe`,$q`modules passent`)} au meilleur rang.`} `:`${$t`Tes modules sont déjà au meilleur rang.`} `)+retires(r.retire)+(reste?` ${$t`${$p(reste,$q`autre amélioration demanderait`,$q`autres améliorations demanderaient`)} plus de cases actives.`}`:'')};apercu()},
  conseiller(){const ids=plan.idees,r=optimiser(L(),I(),ids);if(r.manque)return dire($t`Aucune case active n’est libre ici.`);plan={a:r.a,note:`${$p(ids.length,$q`amélioration ajoutée`,$q`améliorations ajoutées`)}. `+retires(r.retire)};apercu()},
  overdrive(){const l=L(),r=overdrive(l,I(),grand(I())),st=l.k&&l.c&&Object.keys(l.st).length;
    plan={a:r.v.a,v:r.v,fond:!!st,note:`${$t`${$p(r.plus,$q`élément ajouté`,$q`éléments ajoutés`)}, toutes les cases sont ouvertes.`} `+(st?`${$t`Classe S et caractéristiques au maximum.`} `:'')+retires(r.retire)+(r.sans?` ${$t`Faute de place, ${$p(r.sans,$q`élément reste`,$q`éléments restent`)} de côté.`}`:'')};apercu()},
  appliquer(){const p=plan;change(()=>{if(p.v)Object.assign(inv(),{w:p.v.w,h:p.v.h,on:p.v.on,sup:p.v.sup});inv().a=p.a;if(p.fond){const l=S.L[vu];if(l.c!=='S')classer(l,'S');statsAuMax(l)}});dire($t`Équipement appliqué. Il reste à enregistrer.`)},revenir(){plan=null;dessiner()},
  decol(){change(()=>{const v=inv();v.a[v.a.findIndex(s=>s?.id==='LAUNCHER_SPEC')]=null})},
  piles(){change(()=>inv().a.forEach(s=>{if(s&&s.q!=null)s.q=Math.max(s.q,s.max)}))},
  agrandir(){const G=grand(I());change(()=>{elargir(inv(),G);sel=null})},
  ouvrir(){change(()=>inv().on.fill(true))},surtout(){change(()=>{inv().on.fill(true);inv().sup.fill(true)});dire($t`Tous les emplacements sont surchargés. Le jeu en donne 4 au maximum en temps normal.`)},
  statsmax(){change(()=>statsAuMax(S.L[vu]))},
  nomVaisseau(){return proposer('sname',genreNom({k:'ship',sous:TY[B.ty][0]}))},
  hasard(){if(!DON.pieces[B.ty]){B.g=B.v==='calmar'?auSort(CALMARS.filter(x=>x[0]!==B.g))[0]:graineSort();return dBuildS()}B.p=DON.pieces[B.ty].map(l=>Math.random()*l.length|0);if(B.ty==='Scientific'&&B.pair)B.p[2]=B.p[1];dBuild()},
  toutreparer(){change(()=>reparerCases(inv().a.map((_,i)=>i)));dire($t`Technologies réparées. Il reste à enregistrer.`)},
  supprimer(b){const l=S.L[+b.dataset.n],n=nomDe(l);if(!supprimable(l))return;
    change(()=>{S.L=S.L.filter(x=>x.k!==l.k||x.i!==l.i);if(l.creation)(l.k==='ship'?S.libresV:S.libres).push(l.i);const r=S.L.find(x=>x.k===l.k).i;if(l.k==='ship'){if(S.cur===l.i)S.cur=r}else if(S.tcur===l.i)S.tcur=r});
    vu=0;dire($t`${n} sera supprimé à l’enregistrement. « Annuler » le fait revenir.`,7000)},
  mhasard(){changerGraine(graineSort())},
  fallure(){change(()=>S.F[fr].graine=graineSort());dire($t`Nouvelle apparence tirée au hasard. Il reste à enregistrer.`)},
  fsupprimer(){const n=nomF(S.F[fr]);change(()=>{S.F.splice(fr,1)});dire($t`${n} sera supprimé à l’enregistrement. « Annuler » le fait revenir.`,7000)},
  eouvrir(b){change(()=>S.E[+b.dataset.n].ouvert=true)},erecruter(b){change(()=>Object.assign(S.E[+b.dataset.n],piloteNeuf()))},eallure(b){change(()=>Object.assign(S.E[+b.dataset.n],{graineP:graineSort(),graineV:graineSort()}));dire($t`Nouvelle apparence tirée au hasard. Il reste à enregistrer.`)},
  erenvoyer(b){change(()=>{const e=S.E[+b.dataset.n];e.la=false;delete e.traits})},
  reparer(b){change(()=>S.F[+b.dataset.n].abime=false)},
  cplace(){change(()=>S.C.places++)},cplaces(){change(()=>S.C.places=S.C.max)},
  ceclore(b){change(()=>S.C.l.find(c=>c.o+c.i===b.dataset.n).jour=true);dire($t`Cet œuf pourra éclore. Il reste à enregistrer.`)},
  caime(){change(()=>{const c=compagnon();c.conf=100;c.hu=c.hu.map(()=>0)})},ccouleur(){change(()=>compagnon().couleur=graineSort());dire($t`Nouvelles couleurs tirées au hasard. Il reste à enregistrer.`)},
  crelacher(){const n=nomC(compagnon());change(()=>S.C.l=S.C.l.filter(c=>c.o+c.i!==co));dire($t`${n} sera supprimé à l’enregistrement. « Annuler » le fait revenir.`,7000)},
  omieux(){change(()=>{const c=S.O[cl];STATS_O.forEach(([,a,b,h],k)=>c.st[k]=h?Math.max(c.st[k],b):Math.max(0,a));if(c.pop!=null)c.pop=Math.max(c.pop,c.st[0])})},
  oretirer(b){change(()=>S.O[cl].atouts.splice(+b.dataset.n,1))},
  vrester(){change(()=>S.V.vers=null)},veffacer(){vg.t='';dVoyages();$('vcode').focus()},valler(){const a=deGlyphes(vg.t,vg.g);if(!a)return;if(memeSysteme(a,inf.ici))return dire($t`Tu es déjà dans ce système.`);partir(a,'')},
  vcombat(){change(()=>S.V.combat=true)},tfav(b){change(()=>S.T[+b.dataset.n].fav=!S.T[+b.dataset.n].fav)},tretirer(b){change(()=>S.T.splice(+b.dataset.n,1))},
  stout(){const l=savoirsVus();change(()=>l.forEach(x=>apprendre(sv,x.id,true)));dire($t`C’est appris. Il reste à enregistrer.`)},
  emax(b){const l=etapesVues().filter(s=>s[2]===+b.dataset.n&&dernier(s[0]));change(()=>l.forEach(([id])=>monterA(id,Math.max(compteur(id),dernier(id)))))},
  rtout(){const l=recompensesVues().filter(x=>!recu(rc,x.id));change(()=>l.forEach(x=>S.G[rc+':'+x.id]=true));dire($t`C’est débloqué. Il reste à enregistrer.`)},rplus(){rcn+=400;dRecompenses()},
  mpasser(b){const m=missionDe(b),p=S.Q[m.i]??m.p;change(()=>S.Q[m.i]=p+etapeM(m.id,p).saut)},mremettre(b){change(()=>delete S.Q[b.dataset.n])},
  gtous(){change(()=>S.K.g=65535)},splus(){svn+=400;dSavoirs()},
  mplein(b){change(()=>S.M[b.dataset.n]=MONNAIE_MAX)},
  rmax(){change(()=>{for(const k in S.R)S.R[k]=Math.max(S.R[k],paliers(k).at(-1))})},
  ydirecteur(){change(()=>{const v=S.Y[sy].v;for(const k in v)v[k]=Math.max(v[k],LOCALES[k])})},
  fmax(){change(()=>{const f=S.F[fr];for(let k=0;k<4;k++)f.st[k]=DON.fregates.max})},
  ftraits(){change(()=>{const f=S.F[fr],m=meilleurs(f);for(let k=1;k<5;k++)changerTrait(f,k,'');m.forEach((id,k)=>changerTrait(f,k+1,id))})},
  ajouterF(){change(()=>{S.F.push(fregateNeuve(Math.max(S0.F.length,...S.F.map(f=>f.i+1)),nf.type,nf.race,'',graineSort()));fr=S.F.length-1});dire($t`Nouvelle frégate ajoutée. Il reste à enregistrer.`)},
  hasardo(){K.g=graineSort();K.p=BATON.map(b=>auSort(Object.keys(b[2])));dBuildO()},
  forger(){const look=allure(),l=outilVise(),fam=K.m==='classic'?K.fam:MODELES[K.m][2];
    if(l){change(()=>{const x=outilVise();if(x.fam)classer(x,K.c,fam);else x.c=K.c,x.fam=fam;x.look=look;x.sous=MODELES[K.m][1];x.sans=anonyme(x.sous)});K.g='';dBuildO();return dire(nomDe(l)+` ${$t`a une nouvelle apparence. Il reste à enregistrer.`}`)}
    const nom=$('tname').value.trim(),i=S.libres[0];
    change(()=>garderLieu(()=>{const x=outilNeuf(i,nom,K.c,fam,look);DEPART.forEach((id,j)=>x.inv[0].a[j]=neuf(id));let n=S.L.findLastIndex(y=>y.k==='tool');if(n<0)n=0;S.L.splice(n+1,0,x);S.libres=S.libres.filter(y=>y!==i)}));
    $('tname').value='';K.g='';dBuildO();dire((nom||$t`Le nouvel outil`)+` ${$t`rejoint ta collection. Il reste à enregistrer.`}`)},
  creerVaisseau(){const i=S.libresV[0];if(i==null)return dire($t`Les 12 places de vaisseau sont prises.`);
    const nom=$('sname').value.trim(),sous=TY[B.ty][0],T=DON.pieces[B.ty],x=vaisseauNeuf(i,nom,T?B.c:'S',sous,T?graineSort():B.g,T?T.map((l,k)=>pieceSauvee(B.ty,k,l[B.p[k]])):[],B.v==='spectre'&&!T);
    change(()=>garderLieu(()=>{(sous==='Vaisseau vivant'?DEPART_A:DEPART_V).forEach((id,j)=>x.inv[0].a[j]=neuf(id));const n=S.L.findLastIndex(y=>y.k==='ship');S.L.splice(n+1,0,x);S.libresV=S.libresV.filter(y=>y!==i)}));
    $('sname').value='';B.g='';dBuild();dire((nom||$t`Le nouveau vaisseau`)+` ${$t`rejoint ta collection. Il reste à enregistrer.`}`)},
  modifier(){const l=L();if(l.k==='ship'){B.dest='s'+l.i;if(COQUES[l.sous]!==B.ty)B.p=[0,0,0];viserCoque();return aller('build')}
    const k=l.look;K.to=l.i+'';K.m=k.modele;K.g=k.graine;K.c=l.c||'S';if(k.modele==='classic'&&l.fam)K.fam=l.fam;if(k.modele==='staff')K.p=piecesBaton(k);aller('buildo')},
  reformer(){const l=coqueVisee(),n=DON.pieces[B.ty].map((x,k)=>pieceSauvee(B.ty,k,x[B.p[k]]));if(l.look.pieces+''===n+'')return dire($t`Ce vaisseau a déjà cette forme.`);change(()=>{const x=coqueVisee();x.look={...x.look,pieces:n}});dire(nomDe(l)+` ${$t`a une nouvelle forme. Il reste à enregistrer.`}`)},
  async montrer(){const l=coqueVisee(),n=DON.pieces[B.ty].map((x,k)=>pieceSauvee(B.ty,k,x[B.p[k]]));
    try{VUES=await api('apercus',{graine:l.look.graine,type:B.ty,pieces:n});dire(nomDe(l)+` ${$t`s’affiche maintenant avec ces pièces sur sa page. Ta sauvegarde n’a pas changé.`}`)}catch(e){dire(e.message)}},
  origine(){const l=coqueVisee();change(()=>{const x=coqueVisee();x.look={...x.look,pieces:[]}});dire(nomDe(l)+` ${$t`prend la forme que le jeu tire de son numéro. Il reste à enregistrer.`}`)},
  envoyer(){const [i,o]=B.dest.split('.').map(Number),ids=[...pieces(),'SHIP_CORE_'+B.c],n=soutes().find(x=>x.k===B.dest).n;
    change(()=>{const v=S.L[i].inv[o];ids.forEach(id=>{const j=v.a.findIndex((s,k)=>!s&&v.on[k]);v.a[j]={id,q:1,max:maxi(id,v.g)}})});dire(`${$t`4 pièces ajoutées :`} `+n+`. ${$t`Il reste à enregistrer.`}`)}
};
Object.assign(act,actAtelier,actRaccourcis,actAccueil,actCases);
document.addEventListener('click',e=>{
  if(!e.target.closest('#ctx [data-a^=ctx],#ctx .ct,#ctx h3'))fermerCtx();
  if(!e.target.closest('#sv')&&!$('svm').hidden)menu(false);
  if(!e.target.closest('#reg')&&!$('regm').hidden)reglages(false);
  if(!e.target.closest('#pj')&&!$('pjm').hidden)pastille(false);
  if(!e.target.closest('#tri')&&triOuv)menuTri(false);
  const b=e.target.closest('button');menusLigne(b?.matches('[data-plus]')?b:null);if(!b)return;const d=b.dataset;
  if(b.id==='btcop')menu(false);
  if(d.a)act[d.a](b);
  else if(b.id==='svb')menu($('svm').hidden);else if(b.id==='re')demarrer();
  else if(b.id==='btreg')reglages($('regm').hidden);
  else if(d.th)changerTheme(d.th);
  else if(d.groupe)ouvrirGroupe(d.groupe);
  else if(d.sv)choisir(d.sv,d.f);
  else if(d.mon){aller('avoir');$('m_'+d.mon).focus();$('m_'+d.mon).select()}
  else if(d.tri)trierPar(d.tri);
  else if(b.id==='pjb')pastille($('pjm').hidden);
  else if(d.p){aller(d.p);if(d.p==='cherche')$('qo').focus()}
  else if(d.l){aller('lieu',+d.l);if(d.oo){onglet=+d.oo;sel=+d.k;dessiner();$('grid').children[sel].scrollIntoView({block:'center'})}}
  else if(d.o){onglet=+d.o;sel=null;plan=null;$('q').value='';dessiner()}
  else if(d.g){but=d.g;plan?act.equiper():dessiner()}
  else if(d.i&&b.matches('.slot'))cliquerCase(+d.i,e);
  else if(d.vers)envoyerVers(pleines(),d.vers)
  else if(d.add)ajouter(d.add);
  else if(d.rg){if(I().a[sel].id!==d.rg)change(()=>inv().a[sel]=neuf(d.rg))}
  else if(d.genre!=null){genreT=d.genre;dAjout();$('res').scrollTop=0}
  else if(d.chip){rangs.has(d.chip)?rangs.delete(d.chip):rangs.add(d.chip);dAjout()}
  else if(d.re){edite=+d.re;dessiner()}
  else if(d.cl){const l=S.L[+d.w];if(l.c!==d.cl)change(()=>classer(S.L[+d.w],d.cl))}
  else if(d.cu){const l=S.L[+d.cu];change(()=>l.k==='ship'?S.cur=l.i:S.tcur=l.i);dire(nomDe(l)+(l.k==='ship'?` ${$t`devient ton vaisseau actuel.`}`:` ${$t`devient ton outil actuel.`}`))}
  else if(d.w&&b.matches('.win'))hote.postMessage(d.w);
  else if(d.ty){B.ty=d.ty;B.p=[0,0,0];$('parts').innerHTML='';dBuild()}
  else if(d.pi){B.p[d.pi]=+d.j;if(B.ty==='Fighter'&&d.pi==='2')ailette(B.fin);if(B.ty==='Scientific'&&B.pair&&+d.pi)B.p[1]=B.p[2]=+d.j;dBuild()}
  else if(d.co){B.c=d.co;dBuild()}
  else if(d.bv){if(d.bv!==B.v){B.v=d.bv;B.g=''}dBuild()}
  else if(d.bg){B.g=d.bg;dBuild()}
  else if(d.bm){B.dest=d.bm==='neuf'?'neuf':d.bm==='modif'?'s'+coques().find(l=>COQUES[l.sous]===B.ty).i:(D=>(D.find(x=>x.l.k==='ship'&&x.l.i===S.cur)||D[0])?.k||'')(soutes().filter(x=>x.libre>=4));viserCoque();dBuild()}
  else if(d.ec)change(()=>S.E[+d.n].c=d.ec);
  else if(d.fr){fr=fr===+d.fr?-1:+d.fr;dFregates()}
  else if(d.co2){co=co===d.co2?'':d.co2;dCompagnons()}
  else if(d.cl2){cl=cl===+d.cl2?-1:+d.cl2;dColonies()}
  else if(d.vg){vg.t+=d.vg;dVoyages()}
  else if(d.vb)partir(S.Z[+d.vb].ad,S.Z[+d.vb].nom);
  else if(d.vt)partir(S.T[+d.vt].ad,S.T[+d.vt].nom);
  else if(d.sk){sv=d.sk;svf='';svn=200;$('qs').value='';dSavoirs()}
  else if(d.sa){const o=!sait(sv,d.sa),y=$('main').scrollTop;change(()=>apprendre(sv,d.sa,o));$('main').scrollTop=y;$('sv_l').querySelector(`[data-sa="${d.sa}"]`)?.focus({preventScroll:true})}
  else if(d.ep){ep=+d.ep;$('qe').value='';dEtapes()}
  else if(d.rt){rc=d.rt;rcf='';rcn=200;$('qr').value='';dRecompenses()}
  else if(d.gain){const k=rc+':'+d.gain,y=$('main').scrollTop;change(()=>{if(S.G[k])delete S.G[k];else S.G[k]=true});$('main').scrollTop=y;$('rc_l').querySelector(`[data-gain="${d.gain}"]`)?.focus({preventScroll:true})}
  else if(d.ac){apc=apc===d.ac?'':d.ac;dApparence().then(()=>$('ap_c').querySelector(`[data-ac="${d.ac}"]`)?.focus())}
  else if(d.pv!==undefined){pv=d.pv;document.querySelectorAll('[data-pv]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pv===pv));apercuP()}
  else if(d.at)change(()=>S.A.c[apc]=[...PAR.pal[+d.at]]);
  else if(d.al)change(()=>S.A=vetir(PAR.looks[peuple(S.A)][+d.al]));
  else if(d.gl){change(()=>S.K.g^=1<<d.gl);$('sv_l').querySelector(`[data-gl="${d.gl}"]`)?.focus()}
  else if(d.km){K.m=d.km;dBuildO()}
  else if(d.kp){K.p[d.kp]=d.j;dBuildO()}
  else if(d.kc){K.c=d.kc;dBuildO()}
  else if(d.atp)ajouterPiece(d.atp.split(' '));
  else if(d.att)peindreC(c=>(c&0x03000000|+d.att)>>>0);
  else if(d.atf)peindreC(c=>(c&255|d.atf<<24)>>>0);
  else if(d.atr)refaire(piecesC().map((x,i)=>i===AT.sel[0]?{...x,id:d.atr,de:undefined}:x),AT.sel);
  else if(d.cop)restaurer(d.cop);
  else if(d.ok){b.disabled=true;(async()=>{try{const r=await api('copies',{nom:d.ok,ecranTitre:jeu&&libre});await lister();await ouvrir(r.id);fermer();dire($t`Copie restaurée.`)}catch(x){dialogue($t`Rien n’a été restauré`,`<p>${esc(x.message)}</p>`,`<button class="btn go" data-a="fermer">${$t`Compris`}</button>`)}})()}
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='rf')return actRaccourcis.racOk();if(e.target.dataset.ba)return document.activeElement.blur();const n=+e.target.dataset.ren,v=$('nam').value.trim();if(!v)return dire($t`Il faut un nom.`);edite=-1;v===S.L[n].nom?dessiner():change(()=>S.L[n].nom=v)});
document.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)&&S&&!$('dlg').open){e.preventDefault();aller('cherche');$('qo').focus();return $('qo').select()}
  if(e.key==='F11'){e.preventDefault();return pleinEcran(!plein)}
  if(page==='atelier'&&!e.target.matches?.('input[type=search],select')&&!$('dlg').open&&!e.ctrlKey&&!e.metaKey){const k=e.key.toLowerCase();
    if(AT.dedans&&(k==='pageup'||k==='pagedown')){e.preventDefault();return changerEtage(k==='pageup'?1:-1)}
    if(k==='r'&&AT.pose)return tournerPiece();if(k==='escape'&&$('svm').hidden){if(renoncer())return;if(plein)return pleinEcran(false)}
    if((k==='delete'||k==='backspace')&&AT.sel.length&&!AT.pose){e.preventDefault();return actAtelier.at_retirer()}}
  if(e.key==='Escape'){if(!$('ctx').hidden)return fermerCtx(true);const pl=document.querySelector('[data-plus][aria-expanded=true]');if(pl){menusLigne();pl.focus()}else if(!$('pjm').hidden){pastille(false);$('pjb').focus()}else if(triOuv){menuTri(false);$('btri')?.focus()}else if(!$('regm').hidden){reglages(false);$('btreg').focus()}else if(!$('svm').hidden){menu(false);$('svb').focus()}else if(edite>=0){edite=-1;dessiner()}else if(multi.size&&page==='lieu'&&!$('dlg').open)marquer([])}
  else if(e.key.toLowerCase()==='a'&&(e.ctrlKey||e.metaKey)&&page==='lieu'&&S&&!$('inv').hidden&&!plan&&!I().fige&&!$('dlg').open&&!e.target.matches?.('input,select')){e.preventDefault();fermerCtx();act.tout()}
  else if(e.key==='Delete'&&e.target.matches?.('.slot')&&!plan&&!I().fige&&I().a[+e.target.dataset.i]){const i=+e.target.dataset.i;if(!choisies().includes(i))retenir([i]);act.retirer()}
  else if(e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)&&!e.target.matches?.('input')&&!$('dlg').open){e.preventDefault();e.shiftKey?act.retablir():act.annuler()}
  else if(e.key.toLowerCase()==='y'&&(e.ctrlKey||e.metaKey)&&!e.target.matches?.('input')&&S&&!$('dlg').open){e.preventDefault();act.retablir()}
});
for(const [z,f] of[['pointerover',e=>e.pointerType!=='touch'],['focusin',e=>e.target.matches(':focus-visible')]])$('p_atelier').addEventListener(z,e=>{const b=e.target.closest('[data-info]');if(b?f(e):z==='pointerover')infoC(b)});
$('p_atelier').addEventListener('pointerleave',()=>infoC());$('p_atelier').addEventListener('click',()=>infoC());$('p_atelier').addEventListener('scroll',()=>infoC(),true);
$('atq').oninput=dCatalogueC;$('atm').onchange=e=>{AT.masque=e.target.checked;dCatalogueC()};$('atc').onchange=e=>{AT.cat=+e.target.value;$('atq').value='';dCatalogueC();$('atk').scrollTop=0};
$('q').oninput=()=>{dAjout();$('res').scrollTop=0};$('qo').oninput=dCherche;$('qs').oninput=()=>{svn=200;dSavoirs()};$('qe').oninput=dEtapes;$('qr').oninput=()=>{rcn=200;dRecompenses()};$('dest').onchange=e=>{B.dest=e.target.value;viserCoque();dBuild()};
$('l_fr').addEventListener('input',e=>{if(e.target.type==='range')$('f_'+e.target.dataset.fs).value=e.target.value});
$('av_c').addEventListener('input',e=>{const t=e.target;if(t.type==='range')t.parentNode.querySelector('[type=number]').value=t.value});
$('ap_c').addEventListener('input',e=>{const t=e.target,o=t.dataset.ao;if(o&&t.type==='range')apercuP({...S.A,o:{...S.A.o,[o]:t.value/100}})});
for(const i of['l_co','l_cl','ap_c'])$(i).addEventListener('input',e=>{const t=e.target;if(t.type==='range')t.parentNode.querySelector('[type=number]').value=t.value});
$('stats').addEventListener('input',e=>{if(e.target.type==='range')$('n_'+e.target.dataset.st).value=e.target.value});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.libre!=null)autoriser(t.checked);
  else if(t.id==='lg')changerLangue(t.value);
  else if(t.form?.dataset.ba){const n=+t.form.dataset.ba,v=t.value.trim();if(!v){dire($t`Il faut un nom.`);dVoyages()}else if(v!==S.Z[n].nom)change(()=>{S.Z[n].nom=v})}
  else if(t.id==='cnom'){const v=t.value.trim();if(!v){dire($t`Il faut un nom.`);dCompagnons()}else if(v!==compagnon().nom)change(()=>compagnon().nom=v)}
  else if(t.id==='ctaille'){const v=Math.max(.2,Math.min(5,+t.value||1));change(()=>compagnon().taille=v)}
  else if(d.cc){const k=d.cc,v=Math.max(+t.min,Math.min(100,Math.round(+t.value)||0));change(()=>{const c=compagnon();if(k==='conf')c.conf=v;else c[k.slice(0,2)][+k[2]]=v})}
  else if(t.id==='onom'){const v=t.value.trim();if(!v){dire($t`Il faut un nom.`);dColonies()}else if(v!==S.O[cl].nom)change(()=>S.O[cl].nom=v)}
  else if(t.id==='oplus'){if(t.value)change(()=>S.O[cl].atouts.push(t.value))}
  else if(d.os){const v=Math.max(+t.min,Math.min(+t.max,Math.round(+t.value)||0));change(()=>{const c=S.O[cl];if(d.os==='pop')c.pop=v;else c.st[+d.os]=v})}
  else if(t.id==='vgal'){vg.g=+t.value;dVoyages()}
  else if(t.id==='vcode'){vg.t=t.value.toUpperCase().replace(/[^0-9A-F]/g,'');dVoyages()}
  else if(d.ej){const v=Math.max(0,Math.min(STAT_MAX,Math.round(+t.value)||0));if(v!==compteur(d.ej))change(()=>monterA(d.ej,v));else dEtapes()}
  else if(t.id==='rcf'){rcf=t.value;rcn=200;dRecompenses()}else if(t.id==='rcm'){rcm=t.checked;rcn=200;dRecompenses()}
  else if(t.id==='apr'){if(t.value)change(()=>S.A=vetir(PAR.looks[t.value][0]))}
  else if(t.id==='apt'){if(t.value)change(()=>S.B=t.value)}
  else if(d.az){if(t.value)change(()=>porter(S.A,zones(S.A).find(z=>z[0]===d.az),t.value))}
  else if(d.ax)change(()=>S.A.t[d.ax]=t.value);
  else if(d.ao){const v=Math.max(+t.min,Math.min(+t.max,Math.round((+t.value||0)/t.step)*t.step))/100;change(()=>S.A.o[d.ao]=v)}
  else if(t.id==='svf'){svf=t.value;svn=200;dSavoirs()}else if(t.id==='svm2'){svm=t.checked;svn=200;dSavoirs()}
  else if(t.id==='ntype'||t.id==='nrace')nf[t.id.slice(1)]=t.value;
  else if(t.id==='fnom'){const v=t.value.trim();if(!v){dire($t`Il faut un nom.`);dFregates()}else if(v!==S.F[fr].nom)change(()=>S.F[fr].nom=v)}
  else if(d.fs){const {min,max}=DON.fregates,v=Math.max(min,Math.min(max,Math.round(+t.value)||0));change(()=>S.F[fr].st[d.fs]=v)}
  else if(d.mo){const v=Math.max(0,Math.min(MONNAIE_MAX,Math.round(+t.value)||0));if(v!==S.M[d.mo])change(()=>S.M[d.mo]=v);else dAvoir()}
  else if(d.re){const p=paliers(d.re),v=Math.max(p[0],Math.min(p.at(-1),Math.round(+t.value)||0));if(v!==S.R[d.re])change(()=>S.R[d.re]=v);else dAvoir()}
  else if(t.id==='ysys'){sy=+t.value;dAvoir()}
  else if(d.ye){const[a,b]=paliersL(d.ye),v=Math.max(a,Math.min(b,Math.round(+t.value)||0)),l=S.Y[sy].v;if(v!==l[d.ye])change(()=>S.Y[sy].v[d.ye]=v);else dAvoir()}
  else if(t.id==='ftype')change(()=>changerType(S.F[fr],t.value));
  else if(t.id==='frace')change(()=>S.F[fr].race=t.value);
  else if(d.ek){if(t.value)change(()=>S.E[+d.en][d.ek]=t.value)}
  else if(t.id==='mrace')change(()=>S.L[vu].mod.race=t.value);
  else if(t.id==='mgr'){const g=graineLue(t.value);if(!g){dire($t`Le numéro doit contenir 1 à 16 chiffres ou lettres de A à F, sans commencer par 0.`);dStats()}else if(g!==S.L[vu].mod.graine)changerGraine(g)}
  else if(t.id==='mtype'){if(t.value)change(()=>{const l=S.L[vu];if(l.k==='cargo')return l.mod.type=t.value;classer(l,l.c,TYPES[t.value]);l.sous=t.value;l.sans=anonyme(t.value);if(COQUES[t.value])l.look={pieces:[],graine:l.mod.graine};else delete l.look})}
  else if(d.ft)change(()=>changerTrait(S.F[fr],+d.ft,t.value));
  else if(t.id==='vers'){if(t.value)envoyerVers(pleines(),t.value)}
  else if(t.id==='qty'){const n=Math.min(+t.max,Math.max(1,t.value|0));change(()=>inv().a[sel].q=n)}
  else if(d.flt){flt[d.flt]=t.value;dAjout();$('res').scrollTop=0}
  else if(d.st){const v=Math.max(0,Math.min(999,+t.value||0));change(()=>S.L[vu].st[d.st]=v)}
  else if(t.id==='sfam'){const k=cleLieu(L());for(const X of [S,S0,...passe,...futur]){const l=X.L.find(l=>cleLieu(l)===k);if(l)l.fam=t.value}dStats()}
  else if(t.id==='kfam'){K.fam=t.value;dBuildO()}
  else if(t.id==='bgr'){const g=graineLue(t.value);if(g)B.g=g;else dire($t`Le numéro doit contenir 1 à 16 chiffres ou lettres de A à F, sans commencer par 0.`);dBuild()}
  else if(t.id==='kgr'){const g=graineLue(t.value);if(g)K.g=g;else dire($t`Le numéro doit contenir 1 à 16 chiffres ou lettres de A à F, sans commencer par 0.`);dBuildO()}
  else if(t.id==='kto'){K.to=t.value;const l=outilVise();if(l){K.c=l.c||'S';if(K.m==='classic'&&l.look.modele==='classic')K.fam=l.fam}dBuildO()}
  else if(t.id==='fin'){B.fin=t.checked;ailette(B.fin);dBuild()}
  else if(t.id==='pair'){B.pair=t.checked;if(B.pair)B.p[2]=B.p[1];dBuild()}
});
/* lot = les cases qui partent avec celle qu'on glisse : toutes celles qui sont choisies, si elle en fait partie. */
let de=null,lot=[];const G=$('grid'),netG=()=>G.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));
G.addEventListener('dragstart',e=>{const s=e.target.closest('.slot');if(plan||!s)return e.preventDefault();de=+s.dataset.i;lot=multi.has(de)?pleines():[de];e.dataTransfer.setData('text','x');
  if(lot.length>1){const b=document.createElement('div');b.id='paquet';b.innerHTML=icone(obj(I().a[de].id)[1])+`<b>${lot.length}</b>`;document.body.append(b);e.dataTransfer.setDragImage(b,30,30);setTimeout(()=>b.remove())}});
G.addEventListener('dragover',e=>{const s=e.target.closest('.slot');if(de!=null&&s){e.preventDefault();netG();const j=+s.dataset.i;(lot.length>1?decaler(I(),lot,de,j)||[]:[j]).forEach(k=>G.children[k].classList.add('over'))}});
G.addEventListener('dragend',()=>{de=null;netG();$('coffres').querySelector('.over')?.classList.remove('over');finSurvol()});
// Déposer une case, ou un groupe, sur un lieu du menu : les objets partent dans son premier inventaire qui les accepte.
const surLieu=e=>{const b=e.target.closest('[data-l]');return de!=null&&b&&I().a[de]?cibles(lot.map(i=>I().a[i]),I()).find(x=>x.k.split('.')[0]===b.dataset.l&&x.libre):null};
for(const z of[$('nav'),$('coffres')]){
  const net=()=>document.querySelectorAll('#nav .over,#coffres .over').forEach(x=>x.classList.remove('over'));
  z.addEventListener('dragover',e=>{net();if(de==null)return;if(z.id==='nav')survolerGroupe(e);if(surLieu(e)){e.preventDefault();e.target.closest('[data-l]').classList.add('over')}});
  z.addEventListener('drop',e=>{e.preventDefault();clearTimeout(minuteur);survol='';const c=surLieu(e);de=null;if(c)envoyerVers(lot,c.k);else dessiner()});
}
G.addEventListener('drop',e=>{e.preventDefault();const s=e.target.closest('.slot'),i=de;de=null;if(!s||i==null)return;const j=+s.dataset.i;
  if(lot.length>1){netG();if(i===j)return;if(!deplacerLot(copy(I()),lot,i,j))return dire($t`Le groupe ne tient pas à cet endroit : il sortirait de la grille ou tomberait sur une case désactivée.`);const l=lot;return change(()=>{const n=deplacerLot(inv(),l,i,j);retenir(n,j)})}
  if(!I().on[j])return dire($t`Cette case est désactivée.`);if(!I().on[i]&&I().a[j])return dire($t`La case de départ est désactivée : choisis une case vide.`);if(i!==j)change(()=>{const a=inv().a;[a[i],a[j]]=[a[j],a[i]];sel=j})});
// Dans sa propre fenêtre, l'éditeur remplace le bandeau de Windows par le sien.
const hote=window.chrome?.webview;
if(hote){
  const bar=$('top');bar.classList.add('propre');document.querySelectorAll('.win').forEach(b=>b.hidden=false);let max=false;
  const libre=e=>!e.target.closest('button,#svm,#regm,#pjm');
  bar.addEventListener('mousedown',e=>{if(e.button||!libre(e))return;e.preventDefault();document.activeElement?.blur?.();menu(false);hote.postMessage(e.clientY<5&&!max?'haut':e.detail===2?'agrandir':'glisser')});
  bar.addEventListener('mousemove',e=>{bar.style.cursor=e.clientY<5&&libre(e)&&!max?'ns-resize':''});
  hote.addEventListener('message',({data:m})=>{
    if(m==='agrandie'||m==='normale'){max=m==='agrandie';$('wmax').title=max?$t`Restaurer`:$t`Agrandir`;$('wmax').setAttribute('aria-label',$('wmax').title);$('wmax').querySelector('path').setAttribute('d',max?'M4 4V1.5h6.5V8H8M1.5 4H8v6.5H1.5z':'M2 2h8v8H2z')}
    else if(m==='fermer'){if(occupe||S&&modifs().ordres.length){hote.postMessage('recu');if(!occupe)dialogue($t`Fermer sans enregistrer ?`,`<p>${$t`Tes changements non enregistrés seront perdus.`}</p>`,`<button class="btn go" data-a="fermer">${$t`Rester`}</button><button class="btn" data-a="quitter">${$t`Fermer sans enregistrer`}</button>`)}else hote.postMessage('fin')}});
}
addEventListener('beforeunload',e=>{if(!hote&&S&&modifs().ordres.length)e.preventDefault()});
// Cette connexion reste ouverte tant que la fenêtre l'est : elle dit à l'éditeur quand s'arrêter.
(async()=>{for(;;){try{const r=await fetch('/api/presence',{headers:{'X-Cle':cle}});const l=r.body.getReader();while(!(await l.read()).done);}catch{}await new Promise(r=>setTimeout(r,1500))}})();
demarrer();chercherMaj();
}
