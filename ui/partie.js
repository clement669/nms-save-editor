/* L'état de la partie : lecture des données envoyées par l'éditeur, puis liste des changements à enregistrer. */
let CAT={},DON={};
const RANGS='CBAS';
const genre=(t,f)=>(t.find(([k])=>f.toUpperCase().split('/').slice(-2).join('/').includes(k))||[,'Modèle inconnu'])[1];
/* Pièces d'un vaisseau : celles de la sauvegarde, sinon celles que le joueur a indiquées pour l'aperçu (rangées par numéro d'apparence). */
let VUES={};const connues=l=>l.look.pieces.length?l.look.pieces:VUES[l.look.graine]||[];
const perso=(P,i)=>P.CharacterCustomisationData?.[i<6?i+3:i+11]?.CustomData;
/* Peinture d'un vaisseau : pour chaque matière de l'aperçu, la palette que les fichiers du jeu lui donnent. */
const TEINTES={paint:'Paint Primary',detail1:'Paint Primary',accent:'Undercoat Alternative1',detail2:'Undercoat Alternative1',accent2:'Paint Alternative4',voile:'SailShip_Sails Primary'};
function lireTeintes(l){const m={},r={};for(const c of l||[])m[c.Palette?.Palette+' '+c.Palette?.ColourAlt]=c.Colour;
  for(const k in TEINTES){const c=m[TEINTES[k]];if(Array.isArray(c)&&c.slice(0,3).every(Number.isFinite))r[k]=c.slice(0,3)}return Object.keys(r).length?r:undefined}
const VAISSEAUX=[['FIGHTER','Chasseur'],['DROPSHIP','Transporteur'],['SCIENTIFIC','Explorateur'],['SAILSHIP','Solaire'],['SHUTTLE','Navette'],['S-CLASS','Exotique'],['ROYAL','Exotique'],['SENTINEL','Intercepteur sentinelle'],['BIO','Vaisseau vivant'],['BIGGS','Corvette']];
/* Les modèles de multi-outil : fichier du jeu, nom, puis type qui fixe les limites des caractéristiques. */
const MODELES={classic:['MULTITOOL','Classique','rifle'],royal:['ROYALMULTITOOL','Royal','royal'],sentinel:['SENTINELMULTITOOL','Sentinelle','sentinel'],switch:['SWITCHMULTITOOL','Commutateur','rifle'],atlas:['ATLASMULTITOOL','Atlantide','atlas'],
  staff:['STAFFMULTITOOL','Bâton','staff'],staffatlas:['STAFFMULTITOOLATLAS','Bâton voltaïque','staff'],staffruin:['STAFFMULTITOOLRUIN','Bâton de ruine','staff'],staffbone:['STAFFMULTITOOLBONE','Bâton d’os','staff'],
  swarm:['SWARMMULTITOOL','Désintégrateur','rifle'],retro:['RETROMULTITOOL','Starbound','pistol'],grub:['GRUBCANNONMULTITOOL','Canon à larves','alien']};
const modeleDe=f=>Object.keys(MODELES).find(k=>f.toUpperCase().endsWith('/'+MODELES[k][0]+'.SCENE.MBIN'))||'';
const TYPES={'Chasseur':'Fighter','Transporteur':'Dropship','Explorateur':'Scientific','Solaire':'Sail','Navette':'Shuttle','Exotique':'Royal','Vaisseau vivant':'Alien','Intercepteur sentinelle':'Robot'};
/* Vaisseaux dont la forme se compose de trois pièces. La sauvegarde nomme les ailes d'un explorateur côté par côté. */
const COQUES={'Chasseur':'Fighter','Transporteur':'Dropship','Explorateur':'Scientific','Solaire':'Sail'};
const pieceSauvee=(ty,k,x)=>ty!=='Scientific'||!k?x:`SCIEN_${'LR'[k-1]}_${x==='SCIEN_WINGEMP'?'NONE':x.slice(6)}`;
/* Les pièces d'un vaisseau, si la sauvegarde les donne toutes : leur rang dans chaque liste du constructeur. */
const lirePieces=(ty,noms)=>{const r=DON.pieces[ty].map((l,k)=>l.findIndex(x=>noms.includes(pieceSauvee(ty,k,x))));return r.includes(-1)?null:r};
const STATS={SHIP_DAMAGE:'Dégâts',SHIP_SHIELD:'Bouclier',SHIP_HYPERDRIVE:'Hyperpropulsion',SHIP_AGILE:'Maniabilité',WEAPON_DAMAGE:'Dégâts',WEAPON_MINING:'Extraction',WEAPON_SCAN:'Scanner',FREI_HYPERDRIVE:'Hyperpropulsion',FREI_FLEET:'Coordination de la flotte'};

/* NMSE: the whole UI works on this small model, not on the raw JSON. lire() builds it once from the save and
   screens only draw what they show, which is why switching tabs feels instant. */
/* Un inventaire : a = contenu de chaque case, on = case ouverte, sup = case surchargée.
   de = place de l'objet dans la liste d'origine : l'éditeur s'en sert pour garder toutes ses données. */
function inventaire(x,ou,nom,cats){
  if(!x||!Array.isArray(x.Slots)||!x.ValidSlotIndices)return null;
  if(!x.ValidSlotIndices.length&&!x.Slots.length)return null;
  const w=Math.max(x.Width,1),h=Math.max(x.Height,1),n=w*h,k=q=>q.X>=0&&q.Y>=0&&q.X<w&&q.Y<h?q.Y*w+q.X:-1;
  const v={ou,nom,t:!!cats,cats:cats||[],w,h,g:x.StackSizeGroup?.InventoryStackSizeGroup||'',a:Array(n).fill(null),on:Array(n).fill(false),sup:Array(n).fill(false),fige:false};
  for(const q of x.ValidSlotIndices){const i=k(q);i<0?v.fige=true:v.on[i]=true}
  for(const s of x.SpecialSlots||[])if(s.Type?.InventorySpecialSlotType==='TechBonus'){const i=k(s.Index);if(i>=0)v.sup[i]=true}
  x.Slots.forEach((s,de)=>{const i=k(s.Index);if(i<0||v.a[i]){v.fige=true;return}
    const [id,num]=String(s.Id).replace(/^\^/,'').split('#');v.a[i]={id,num,de,q:s.Type?.InventoryType==='Technology'?null:s.Amount,max:s.MaxAmount,abime:s.DamageFactor>0||s.FullyInstalled===false}});
  return v;
}
function lire(d){
  const P=(d.ActiveContext==='Season'?d.ExpeditionContext:d.BaseContext).PlayerStateData,L=[];
  const lieu=(sec,k,i,nom,sans,sous,c,st,inv,plus)=>{inv=inv.filter(Boolean);if(inv.length)L.push({sec,k,i,nom,sans,sous,c,st,fam:TYPES[sous]||'',inv,...plus})};
  const cl=x=>RANGS.includes(x?.Class?.InventoryClass)?x.Class.InventoryClass:'';
  const st=x=>Object.fromEntries((x?.BaseStatValues||[]).map(s=>[String(s.BaseStatID).replace('^',''),s.Value]).filter(([k])=>STATS[k]));
  lieu('Exocombinaison','',0,'Exocombinaison','','','',{},[inventaire(P.Inventory,'Inventory','Soute'),inventaire(P.Inventory_TechOnly,'Inventory_TechOnly','Technologies',['Suit']),inventaire(P.Inventory_Cargo,'Inventory_Cargo','Cargaison')]);
  P.Multitools.forEach((t,i)=>{if(!t.Seed?.[0])return;const m=modeleDe(t.Resource?.Filename||''),g=MODELES[m]?.[1]||'Modèle inconnu';lieu('Multi-outils','tool',i,t.Name||'',g+' sans nom',g,cl(t.Store),st(t.Store),[inventaire(t.Store,`Multitools.${i}.Store`,'Technologies',['Weapon'])],{fam:MODELES[m]?.[2]||'',look:{modele:m,graine:t.Seed[1],pieces:(t.CustomisationData?.DescriptorGroups||[]).map(x=>String(x).replace('^',''))}})});
  P.ShipOwnership.forEach((s,i)=>{if(!s.Resource?.Seed?.[0])return;const g=genre(VAISSEAUX,s.Resource.Filename),o='ShipOwnership.'+i+'.';
    const cats=g==='Vaisseau vivant'?['AlienShip','AllShips']:['Ship','AllShips','AllShipsExceptAlien',...(g==='Corvette'?['Corvette']:g==='Intercepteur sentinelle'?['RobotShip']:[])];
    lieu('Vaisseaux','ship',i,s.Name||'',g+' sans nom',g,cl(s.Inventory),st(s.Inventory),[inventaire(s.Inventory_TechOnly,o+'Inventory_TechOnly','Technologies',cats),inventaire(s.Inventory,o+'Inventory','Soute'),inventaire(s.Inventory_Cargo,o+'Inventory_Cargo','Cargaison')],COQUES[g]?{look:{pieces:(perso(P,i)?.DescriptorGroups||[]).map(x=>String(x).replace('^','')),graine:s.Resource?.Seed?.[1]||'',teintes:lireTeintes(perso(P,i)?.Colours)}}:{})});
  if(P.CurrentFreighter?.Filename)lieu('Cargo et coffres','cargo',0,P.PlayerFreighterName||'','Cargo sans nom','Cargo',cl(P.FreighterInventory),st(P.FreighterInventory),[inventaire(P.FreighterInventory,'FreighterInventory','Soute'),inventaire(P.FreighterInventory_TechOnly,'FreighterInventory_TechOnly','Technologies',['Freighter']),inventaire(P.FreighterInventory_Cargo,'FreighterInventory_Cargo','Cargaison')],{fam:'Freighter'});
  const coffre=(k,n)=>lieu('Cargo et coffres','',0,n,'','Rangement','',{},[inventaire(P[k],k,'Contenu')]);
  for(let i=1;i<11;i++)coffre('Chest'+i+'Inventory','Coffre '+(i-1));
  coffre('CookingIngredientsInventory','Ingrédients de cuisine');coffre('FishPlatformInventory','Plateforme de pêche');coffre('CorvetteStorageInventory','Pièces de corvette');coffre('ChestMagicInventory','Coffre spécial 1');coffre('ChestMagic2Inventory','Coffre spécial 2');
  const VE={0:'Roamer',1:'Nomade',2:'Colosse',3:'Pèlerin',5:'Nautilon',6:'Minotaure'},VC={2:['Exocraft','AllVehicles','Colossus'],5:['Submarine','AllVehicles'],6:['Mech','AllVehicles']};
  (P.VehicleOwnership||[]).forEach((v,i)=>{const o='VehicleOwnership.'+i+'.';if(VE[i])lieu('Véhicules','veh',i,v.Name||'',VE[i],v.Name?VE[i]:'Exonef','',{},[inventaire(v.Inventory_TechOnly,o+'Inventory_TechOnly','Technologies',VC[i]||['Exocraft','AllVehicles']),inventaire(v.Inventory,o+'Inventory','Soute')])});
  return{nom:d.CommonStateData?.SaveName||'',heures:(d.CommonStateData?.TotalPlayTime||0)/3600,unites:P.Units>>>0,nanites:P.Nanites>>>0,mercure:P.Specials>>>0,etat:{L,F:(P.FleetFrigates||[]).map((f,i)=>({i,nom:f.CustomName||'',type:f.FrigateClass?.FrigateClass||'',race:f.Race?.AlienRace||'',c:f.InventoryClass?.InventoryClass||'C',st:[...f.Stats],tr:f.TraitIDs.map(t=>String(t).replace('^','')),abime:f.DamageTaken>0,exp:f.TotalNumberOfExpeditions||0,ok:f.Stats.length===11&&f.TraitIDs.length===5})),cur:P.PrimaryShip,tcur:P.ActiveMultioolIndex,libres:P.Multitools.flatMap((t,i)=>t.Seed?.[0]||!t.Store?[]:[i])}};
}

const nomDe=l=>l.nom||l.sans,/* Deux vaisseaux sans nom se confondraient : on ajoute alors leur rang dans la liste. */
  rang=(l,L)=>{const m=L.filter(x=>x.k===l.k);if(!m.some(x=>x!==l&&nomDe(x)===nomDe(l)))return'';const n=m.indexOf(l)+1;return` (${n===1?'1er':n+'e'} ${{ship:'vaisseau',tool:'outil'}[l.k]||'de la liste'})`},
  nomLong=(l,v,L)=>nomDe(l)+rang(l,L)+(l.inv.length>1?', '+v.nom.toLowerCase():''),obj=id=>CAT[id]||[id,-1,0,'?',1,0,'',''];
// Quantité maximale d'une pile : les règles du jeu, identiques à celles de l'éditeur (Objet.Maximum).
const FOIS={Default:5,Freighter:20,FreighterCargo:20,Chest:20,BaseCapsule:100,UIPopup:1,SeasonTransfer:20};
const maxi=(id,g)=>{const x=obj(id);return x[3]==='S'?9999:Math.max(1,Math.min(9999,x[4]*(FOIS[g]??10)))};
const limites=(l,c=l.c)=>Object.keys(l.st).map(k=>{const r=DON.limites[l.fam]?.[k]?.[RANGS.indexOf(c)];return[k,r?r[0]:null,r?r[1]:null]});
/* Changer de classe ou de type garde la même position entre le minimum et le maximum. Une valeur déjà au-delà du jeu n'est jamais baissée. */
function classer(l,c,fam=l.fam){
  const av=limites(l);l.c=c;l.fam=fam;
  limites(l).forEach(([k,a,b],i)=>{const [,x,y]=av[i],v=l.st[k];if(b==null||y==null)return;
    l.st[k]=v>y?Math.max(v,b):Math.round(a+(b-a)*(y>x?Math.max(0,(v-x)/(y-x)):1))});
}
/* Un outil tout neuf, vide : 60 cases ouvertes et les caractéristiques maximales de sa classe. */
function outilNeuf(i,nom,c,fam,look){
  const n=60,l={sec:'Multi-outils',k:'tool',i,nom,sans:MODELES[look.modele][1]+' sans nom',sous:MODELES[look.modele][1],c,st:{WEAPON_DAMAGE:0,WEAPON_MINING:0,WEAPON_SCAN:0},fam,look,creation:true,
    inv:[{ou:`Multitools.${i}.Store`,nom:'Technologies',t:true,cats:['Weapon'],w:10,h:6,g:'Default',a:Array(n).fill(null),on:Array(n).fill(true),sup:Array(n).fill(false),fige:false}]};
  for(const [k,,b] of limites(l))l.st[k]=b??0;return l;
}
/* Frégates. Les statistiques enregistrées comptent déjà l'effet des traits : changer un trait les change aussi. */
const TYPEF={Combat:'Combat',Exploration:'Exploration',Mining:'Industrie',Diplomacy:'Commerce',Support:'Soutien',Pirate:'Pirate',Normandy:'Reconnaissance furtive',DeepSpace:'Organique unique',DeepSpaceCommon:'Organique',GhostShip:'Frégate maudite',Swarm:'Essaim'};
const RACEF={Traders:'Gek',Warriors:'Vy’keen',Explorers:'Korvax'},STATF=['Combat','Exploration','Industrie','Commerce','Coût par distorsion'],nomF=f=>f.nom||'Frégate '+(f.i+1);
const trait=id=>DON.fregates.traits[id];
const effetT=t=>{const [,s,v]=t,n=(v>0?'+':'−')+Math.abs(v);return s<4?`${n} ${STATF[s].toLowerCase()}`:s===4?`${n} coût par distorsion`:s===5?`−${v} coût en carburant`:s===6?`−${v} % de durée`:['récompenses plus grandes','réparation','moins de dégâts','furtivité'][s-7]};
const classeF=tr=>{const n=tr.reduce((a,x)=>a+(!x?0:trait(x)?.[3]===0?-1:1),0);return n>=5?'S':n===4?'A':n===3?'B':'C'};
function changerTrait(f,k,id){for(const [x,s] of [[f.tr[k],-1],[id,1]]){const t=trait(x);if(t)f.st[t[1]]+=s*t[2]}f.tr[k]=id;f.c=classeF(f.tr);const {min,max}=DON.fregates;f.st=f.st.map(x=>Math.max(min,Math.min(max,x)))}
/* Traits que le jeu peut proposer à ce type, et les quatre meilleurs : la spécialité d'abord, puis la durée d'expédition. */
const traitsDe=type=>Object.entries(DON.fregates.traits).filter(([,t])=>t[4].includes(type));
function meilleurs(f){const s=trait(f.tr[0])?.[1],l=traitsDe(f.type).filter(([id,t])=>t[3]&&id!==f.tr[0]),p=([,t])=>(t[1]===s?100:t[1]===6?50:0)+t[5];return l.sort((a,b)=>p(b)-p(a)).reduce((r,x)=>r.length<4&&r.filter(y=>y[1][1]===x[1][1]).length<2?[...r,x]:r,[]).map(x=>x[0])}
function fregateNeuve(i,type,race,nom,graine){const [pri,b]=DON.fregates.depart[type],f={i,nom,type,race,c:'S',st:Array(11).fill(0),tr:['','','','',''],abime:false,exp:0,ok:true,graine};
  b.forEach(([a,z],k)=>f.st[k]=k===4?a:z);changerTrait(f,0,pri);meilleurs(f).forEach((id,k)=>changerTrait(f,k+1,id));return f}
const cleLieu=l=>l.k+l.i+l.inv[0].ou;

/* NMSE: undo, the summary shown before saving and the orders for Partie.cs all come from this one comparison.
   Nothing to track while the player edits: compare before and after, and that's it. */
/* Compare la partie de départ et la partie modifiée. Rend les ordres pour l'éditeur et leur version lisible. */
function changements(A,B){
  const ordres=[],texte=[];
  const avant=new Map(A.L.map(l=>[cleLieu(l),l])),envoi=({modele,graine,pieces,grand})=>({modele,graine,...(pieces.length?{pieces}:{}),...(grand==null?{}:{grand})});
  // Un objet venu d'un autre inventaire garde son origine : dou = l'inventaire, de = sa place dedans.
  const lieux=new Map;for(const X of [A,B])X.L.forEach(l=>l.inv.forEach(v=>lieux.set(v.ou,{l,v,n:nomLong(l,v,X.L)})));
  const depuis=new Map(A.L.flatMap(l=>l.inv.map(v=>[v.ou,new Map(v.a.flatMap(s=>s?[[s.de,s]]:[]))]))),origine=(s,v)=>depuis.get(s.dou||v.ou).get(s.de);
  const partis=new Map;B.L.forEach(l=>l.inv.forEach(v=>v.a.forEach(s=>{if(s?.dou)partis.set(s.dou+'/'+s.de,v.ou)})));
  B.L.forEach(l=>{
    const neuf=l.creation,o=neuf?outilNeuf(l.i,'',l.c,l.fam,l.look):avant.get(cleLieu(l)),t=[],c={};if(o===l)return;
    if(neuf){ordres.push({quoi:'nouvelOutil',i:l.i,...(l.nom?{nom:l.nom}:{}),classe:l.c,stats:l.st,apparence:envoi(l.look)});t.push(`Nouvel outil ajouté à ta collection : ${l.sous}, classe ${l.c}`)}else{
    if(l.nom!==o.nom){c.nom=l.nom;t.push(`Nouveau nom, au lieu de « ${nomDe(o)} »`)}
    if(l.c!==o.c){c.classe=l.c;t.push(`Classe ${o.c||'inconnue'} → ${l.c}`)}
    for(const k in l.st)if(l.st[k]!==o.st[k]){(c.stats??={})[k]=l.st[k];t.push(`${STATS[k]} : ${nb1(o.st[k])} % → ${nb1(l.st[k])} %`)}
    if(l.k==='ship'&&l.look&&l.look.pieces+''!==o.look.pieces+''){c.pieces=l.look.pieces;t.push(l.look.pieces.length?'Nouvelle forme : '+lirePieces(COQUES[l.sous],l.look.pieces).map((j,k)=>obj(DON.pieces[COQUES[l.sous]][k][j])[0]).join(', '):'Pièces effacées, forme tirée du numéro')}
    if(l.k!=='ship'&&l.look&&JSON.stringify(l.look)!==JSON.stringify(o.look)){c.apparence=envoi(l.look);t.push(l.sous!==o.sous?`Modèle ${o.sous} → ${l.sous}`:'Nouvelle apparence')}
    if(Object.keys(c).length)ordres.push({quoi:{tool:'outil',ship:'vaisseau',cargo:'cargo',veh:'vehicule'}[l.k],...(l.k==='cargo'?{}:{i:l.i}),...c});}
    l.inv.forEach((v,m)=>{const u=o.inv[m];if(v===u||JSON.stringify(v)===JSON.stringify(u))return;
      const xy=(i,w=v.w)=>[i%w,i/w|0],liste=f=>v.on.flatMap((_,i)=>f(i)?[xy(i)]:[]);
      ordres.push({quoi:'inventaire',ou:v.ou,...(v.w!==u.w||v.h!==u.h?{taille:[v.w,v.h]}:{}),ouvertes:liste(i=>v.on[i]),surcharges:liste(i=>v.sup[i]),
        objets:v.a.flatMap((s,i)=>s?[s.de!=null?{de:s.de,...(s.dou?{dou:s.dou}:{}),en:xy(i),...(s.q!==origine(s,v).q?{q:s.q}:{})}:{id:s.id,en:xy(i),...(s.q!=null?{q:s.q}:{})}]:[])});
      const p=l.inv.length>1?v.nom+' : ':'',av=new Map(u.a.flatMap((s,i)=>s?[[s.de,[s,xy(i,u.w)+'']]]:[])),plus=[],q=[],recus=new Map,envois=new Map,range=(M,k,s)=>M.has(k)?M.get(k).push(s):M.set(k,[s]);let bouge=0;
      v.a.forEach((s,i)=>{if(!s)return;if(s.de==null)return plus.push(s);if(s.dou)return range(recus,s.dou,s);const [x,e]=av.get(s.de);av.delete(s.de);if(xy(i)+''!==e)bouge++;if(x.q!==s.q)q.push(`${obj(s.id)[0]} ${nb(x.q)} → ${nb(s.q)}`)});
      const nommer=l=>{const m=new Map;l.forEach(s=>{const n=obj(s.id)[0]+(obj(s.id)[2]?' '+obj(s.id)[2]:'')+(s.q>1?' × '+nb(s.q):'');m.set(n,(m.get(n)||0)+1)});return[...m].map(([n,k])=>n+(k>1?` (${k} fois)`:'')).join(', ')};
      const moins=[...av.values()].map(x=>x[0]).filter(s=>{const w=partis.get(v.ou+'/'+s.de);if(w)range(envois,w,s);return!w});
      for(const [w,l] of recus)t.push(`${p}reçu de ${lieux.get(w).n} : ${nommer(l)}`);for(const [w,l] of envois)t.push(`${p}envoyé vers ${lieux.get(w).n} : ${nommer(l)}`);
      if(plus.length)t.push(p+'ajout de '+nommer(plus));if(moins.length)t.push(p+'retrait de '+nommer(moins));if(q.length)t.push(p+'quantités : '+q.join(', '));if(bouge)t.push(p+bouge+(bouge>1?' objets déplacés':' objet déplacé'));
      if(v.w!==u.w||v.h!==u.h)t.push(`${p}taille ${u.w} × ${u.h} → ${v.w} × ${v.h}`);
      const dif=(k,oui,non)=>{const a=v[k].filter(Boolean).length,b=u[k].filter(Boolean).length;if(a!==b)t.push(`${p}${b} → ${a} ${oui}`);else if(v[k].some((x,i)=>x!==(u.w===v.w&&u[k][i])))t.push(p+non)};
      dif('on','cases ouvertes','cases ouvertes modifiées');dif('sup','cases surchargées','cases surchargées déplacées')});
    if(t.length)texte.push([nomDe(l)+rang(l,B.L),t]);
  });
  B.F.forEach(f=>{const o=A.F[f.i],t=[],c={};if(!o){ordres.push({quoi:'nouvelleFregate',type:f.type,race:f.race,graine:f.graine,classe:f.c,stats:f.st,traits:f.tr,...(f.nom?{nom:f.nom}:{})});texte.push([nomF(f),[`Nouvelle frégate dans ta flotte : ${TYPEF[f.type]}, classe ${f.c}`]]);return}
    if(f.nom!==o.nom){c.nom=f.nom;t.push(`Nouveau nom, au lieu de « ${nomF(o)} »`)}if(f.c!==o.c){c.classe=f.c;t.push(`Classe ${o.c} → ${f.c}`)}
    if(f.st+''!==o.st+''){c.stats=f.st;f.st.forEach((x,k)=>{if(k<5&&x!==o.st[k])t.push(`${STATF[k]} : ${o.st[k]} → ${x}`)})}
    if(f.tr+''!==o.tr+''){c.traits=f.tr;f.tr.forEach((x,k)=>{if(x!==o.tr[k])t.push(`Trait : ${trait(o.tr[k])?.[0]||'aucun'} → ${trait(x)?.[0]||'aucun'}`)})}
    if(f.abime!==o.abime){c.reparer=true;t.push('Frégate réparée')}
    if(t.length){ordres.push({quoi:'fregate',i:f.i,...c});texte.push([nomF(f),t])}});
  const nomI=(S,k,i)=>nomDe(S.L.find(l=>l.k===k&&l.i===i)||{nom:'?'});
  if(A.cur!==B.cur){ordres.push({quoi:'vaisseauActuel',i:B.cur});texte.push(['Vaisseau actuel',[nomI(A,'ship',A.cur)+' → '+nomI(B,'ship',B.cur)]])}
  if(A.tcur!==B.tcur){ordres.push({quoi:'outilActuel',i:B.tcur});texte.push(['Outil actuel',[nomI(A,'tool',A.tcur)+' → '+nomI(B,'tool',B.tcur)]])}
  return{ordres,texte};
}
const nb=n=>Math.round(n).toLocaleString('fr'),nb1=n=>n.toLocaleString('fr',{maximumFractionDigits:1});
