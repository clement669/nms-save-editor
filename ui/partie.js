/* L'état de la partie : lecture des données envoyées par l'éditeur, puis liste des changements à enregistrer. */
/* Langues. Le français écrit dans le code sert de clé : $t`${n} cases libres` cherche « {0} cases libres » dans langues/<code>.json.
   Un texte absent reste en français, et son nom va dans MANQUE pour que les essais le signalent. */
/* NMSE: item names come from your lang files, thank you for those too. */
let LG='fr',DICO={};const MANQUE=window.MANQUE=new Set;
const LANGUES={'de-DE':'Deutsch','en-GB':'English (UK)','en-US':'English (US)','es-ES':'Español (España)','es-419':'Español (Latinoamérica)','fr':'Français','it-IT':'Italiano','nl-NL':'Nederlands','pl-PL':'Polski','pt-BR':'Português (Brasil)','pt-PT':'Português (Portugal)','ru-RU':'Русский','ja-JP':'日本語','ko-KR':'한국어','zh-CN':'简体中文','zh-TW':'繁體中文'};
function $t(s,...a){const k=Array.isArray(s)?s.map((x,i)=>x+(i<a.length?'{'+i+'}':'')).join(''):s;if(!k)return k;
  const r=LG==='fr'?k:DICO[k]??(MANQUE.add(k),k);return a.length?r.replace(/\{(\d)\}/g,(_,i)=>a[i]):r}
/* Un nombre et son nom, au singulier ou au pluriel. $q marque les deux clés sans les traduire. Le pluriel peut contenir
   deux formes séparées par « | » (polonais, russe : 2 à 4, puis 5 et plus), ou {0} si le nombre se place ailleurs. */
const $q=s=>s[0];
function $p(n,un,des){const c=new Intl.PluralRules(LG).select(n),t=$t(c==='one'||LG==='fr'&&n<2?un:des).split('|'),m=c==='many'&&t[1]||t[0];return m.includes('{0}')?m.replace('{0}',n):n+' '+m}
/* Message venu de l'éditeur : texte exact, ou texte à trous. Les refus techniques, rares, restent en français derrière une phrase traduite. */
function $m(m){if(LG==='fr'||!m)return m;m=m.replace(/'/g,'’');if(DICO[m])return DICO[m];
  for(const k in DICO)if(k.includes('{0}')&&k.startsWith('L’écr')|k.startsWith('Windows n’a')|k.startsWith('GitHub ne')|k.startsWith('Ce fichier n’a')){const [a,z]=k.split('{0}');if(m.startsWith(a)&&m.endsWith(z))return DICO[k].replace('{0}',m.slice(a.length,m.length-z.length))}
  return $t`L’éditeur a refusé la demande.`+' ('+m+')'}
const bas=s=>LG.startsWith('de')?s:s.toLocaleLowerCase(LG),anonyme=g=>$t`${$t(g)} sans nom`;
/* Au premier lancement, la langue de Windows si elle est disponible, sinon l'anglais. */
function devinerLangue(l=navigator.language){if(LANGUES[l])return l;const [a,b]=l.split('-');return{fr:'fr',de:'de-DE',es:b&&b!=='ES'?'es-419':'es-ES',pt:'pt-PT',en:b==='US'?'en-US':'en-GB',it:'it-IT',nl:'nl-NL',pl:'pl-PL',ru:'ru-RU',ja:'ja-JP',ko:'ko-KR',zh:/Hant|HK|MO/.test(l)?'zh-TW':'zh-CN'}[a]||'en-GB'}
async function chargerLangue(code){
  LG=LANGUES[code]?code:devinerLangue();document.documentElement.lang=LG;if(LG==='fr')return;
  const j=await fetch('langues/'+LG+'.json').then(r=>r.json());DICO=j.ui;
  Object.keys(CAT).forEach((id,i)=>{if(j.noms[i])CAT[id][0]=j.noms[i]});
  for(const g in DON.familles){const f=DON.familles[g];f.n=CAT[f.core[0]]?.[0]||f.n}
  for(const id in j.traits)if(DON.fregates.traits[id])DON.fregates.traits[id][0]=j.traits[id];
  for(const id in j.perks)if(DON.perks[id])DON.perks[id].splice(0,2,...j.perks[id]);Object.assign(DON.climats,j.climats);if(j.descC)DON.descC=j.descC;
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),fixe=s=>s.replace(/\S[\s\S]*\S/,x=>$t(x));
  while(w.nextNode()){const n=w.currentNode;if(/[a-zà-ÿ]{2}/i.test(n.data)&&n.parentNode.tagName!=='SCRIPT')n.data=fixe(n.data)}
  document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(e=>['aria-label','title','placeholder'].forEach(a=>{if(e.hasAttribute(a))e.setAttribute(a,$t(e.getAttribute(a)))}));
  document.title=$t(document.title);
}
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
/* Le premier qui correspond l'emporte : BIOFIGHTER (le Spectre) et VINTAGEINTERCEPTOR contiennent « FIGHTER », dans leur nom ou leur dossier. */
const VAISSEAUX=[['BIO','Vaisseau vivant'],['VINTAGEINTERCEPTOR','Intercepteur sentinelle'],['FIGHTER','Chasseur'],['DROPSHIP','Transporteur'],['SCIENTIFIC','Explorateur'],['SAILSHIP','Solaire'],['SHUTTLE','Navette'],['S-CLASS','Exotique'],['ROYAL','Exotique'],['SENTINEL','Intercepteur sentinelle'],['BIGGS','Corvette']];
/* Les modèles de multi-outil : fichier du jeu, nom, puis type qui fixe les limites des caractéristiques. */
const MODELES={classic:['MULTITOOL','Classique','rifle'],royal:['ROYALMULTITOOL','Royal','royal'],sentinel:['SENTINELMULTITOOL','Sentinelle','sentinel'],switch:['SWITCHMULTITOOL','Commutateur','rifle'],atlas:['ATLASMULTITOOL','Atlantide','atlas'],
  staff:['STAFFMULTITOOL','Bâton','staff'],staffatlas:['STAFFMULTITOOLATLAS','Bâton voltaïque','staff'],staffruin:['STAFFMULTITOOLRUIN','Bâton de ruine','staff'],staffbone:['STAFFMULTITOOLBONE','Bâton d’os','staff'],
  swarm:['SWARMMULTITOOL','Désintégrateur','rifle'],retro:['RETROMULTITOOL','Starbound','pistol'],grub:['GRUBCANNONMULTITOOL','Canon à larves','alien']};
const modeleDe=f=>Object.keys(MODELES).find(k=>f.toUpperCase().endsWith('/'+MODELES[k][0]+'.SCENE.MBIN'))||'';
const TYPES={'Chasseur':'Fighter','Transporteur':'Dropship','Explorateur':'Scientific','Solaire':'Sail','Navette':'Shuttle','Exotique':'Royal','Vaisseau vivant':'Alien','Intercepteur sentinelle':'Robot'};
/* Les catégories de technologies que chaque type de vaisseau accepte. */
const catsVaisseau=g=>g==='Vaisseau vivant'?['AlienShip','AllShips']:['Ship','AllShips','AllShipsExceptAlien',...(g==='Corvette'?['Corvette']:g==='Intercepteur sentinelle'?['RobotShip']:[])];
/* Types entre lesquels un vaisseau peut passer : ils partagent les mêmes technologies. Les autres ont les leurs. */
const TYPES_LIBRES=['Chasseur','Transporteur','Explorateur','Solaire','Navette','Exotique'];
const TYPESC={Tiny:'Minuscule',Small:'Petit',Normal:'Normal',Capital:'Capital',Pirate:'Pirate'},FICHC={FREIGHTERTINY_PROC:'Tiny',FREIGHTERSMALL_PROC:'Small',FREIGHTER_PROC:'Normal',CAPITALFREIGHTER_PROC:'Capital',PIRATEFREIGHTER:'Pirate'};
const fichier=f=>String(f||'').split('/').pop().split('.')[0].toUpperCase();
const raceDe=f=>({NPCGEK:'Traders',NPCVYKEEN:'Warriors',NPCKORVAX:'Explorers'})[fichier(f)]||'';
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
/* Les pièces d'une corvette sont rangées dans une base à part, qui porte le numéro du vaisseau. de = leur place dans cette base. */
function lireCorvette(P,i){
  const b=(P.PersistentPlayerBases||[]).filter(b=>b.BaseType?.PersistentBaseTypes==='PlayerShipBase'&&+b.UserData===i);if(b.length!==1)return[];
  const ok=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
  return(b[0].Objects||[]).map((o,de)=>({id:String(o.ObjectID).replace('^',''),de,p:o.Position,u:o.Up,a:o.At,c:o.UserData>>>0})).filter(o=>ok(o.p)&&ok(o.u)&&ok(o.a));
}
function lire(d){
  const P=(d.ActiveContext==='Season'?d.ExpeditionContext:d.BaseContext).PlayerStateData,L=[];
  const lieu=(sec,k,i,nom,sans,sous,c,st,inv,plus)=>{inv=inv.filter(Boolean);if(inv.length)L.push({sec,k,i,nom,sans,sous,c,st,fam:TYPES[sous]||'',inv,...plus})};
  const cl=x=>RANGS.includes(x?.Class?.InventoryClass)?x.Class.InventoryClass:'';
  const st=x=>Object.fromEntries((x?.BaseStatValues||[]).map(s=>[String(s.BaseStatID).replace('^',''),s.Value]).filter(([k])=>STATS[k]));
  lieu($t`Exocombinaison`,'',0,$t`Exocombinaison`,'','','',{},[inventaire(P.Inventory,'Inventory',$t`Soute`),inventaire(P.Inventory_TechOnly,'Inventory_TechOnly',$t`Technologies`,['Suit']),inventaire(P.Inventory_Cargo,'Inventory_Cargo',$t`Cargaison`)]);
  P.Multitools.forEach((t,i)=>{if(!t.Seed?.[0])return;const m=modeleDe(t.Resource?.Filename||''),g=MODELES[m]?.[1]||'Modèle inconnu';lieu($t`Multi-outils`,'tool',i,t.Name||'',anonyme(g),g,cl(t.Store),st(t.Store),[inventaire(t.Store,`Multitools.${i}.Store`,$t`Technologies`,['Weapon'])],{fam:MODELES[m]?.[2]||'',look:{modele:m,graine:t.Seed[1],pieces:(t.CustomisationData?.DescriptorGroups||[]).map(x=>String(x).replace('^',''))}})});
  P.ShipOwnership.forEach((s,i)=>{if(!s.Resource?.Seed?.[0])return;const g=genre(VAISSEAUX,s.Resource.Filename),o='ShipOwnership.'+i+'.';
    const cats=catsVaisseau(g);
    lieu($t`Vaisseaux`,'ship',i,s.Name||'',anonyme(g),g,cl(s.Inventory),st(s.Inventory),[inventaire(s.Inventory_TechOnly,o+'Inventory_TechOnly',$t`Technologies`,cats),inventaire(s.Inventory,o+'Inventory',$t`Soute`),inventaire(s.Inventory_Cargo,o+'Inventory_Cargo',$t`Cargaison`)],{mod:{graine:s.Resource?.Seed?.[1]||''},...(/BIOFIGHTER/i.test(s.Resource.Filename)?{spectre:true}:{}),...COQUES[g]?{look:{pieces:(perso(P,i)?.DescriptorGroups||[]).map(x=>String(x).replace('^','')),graine:s.Resource?.Seed?.[1]||'',teintes:lireTeintes(perso(P,i)?.Colours)}}:{},...g==='Corvette'?{corv:lireCorvette(P,i)}:{}})});
  if(P.CurrentFreighter?.Filename)lieu($t`Cargo et coffres`,'cargo',0,P.PlayerFreighterName||'',$t`Cargo sans nom`,'Cargo',cl(P.FreighterInventory),st(P.FreighterInventory),[inventaire(P.FreighterInventory,'FreighterInventory',$t`Soute`),inventaire(P.FreighterInventory_TechOnly,'FreighterInventory_TechOnly',$t`Technologies`,['Freighter']),inventaire(P.FreighterInventory_Cargo,'FreighterInventory_Cargo',$t`Cargaison`)],{fam:'Freighter',mod:{type:FICHC[fichier(P.CurrentFreighter.Filename)]||'',graine:P.CurrentFreighter.Seed?.[1]||'',race:raceDe(P.CurrentFreighterNPC?.Filename)}});
  const coffre=(k,n)=>lieu($t`Cargo et coffres`,'',0,n,'','Rangement','',{},[inventaire(P[k],k,$t`Contenu`)]);
  for(let i=1;i<11;i++)coffre('Chest'+i+'Inventory',`${$t`Coffre`} `+(i-1));
  coffre('CookingIngredientsInventory',$t`Ingrédients de cuisine`);coffre('FishPlatformInventory',$t`Plateforme de pêche`);coffre('CorvetteStorageInventory',$t`Pièces de corvette`);coffre('ChestMagicInventory',$t`Coffre spécial 1`);coffre('ChestMagic2Inventory',$t`Coffre spécial 2`);
  const VE={0:'Roamer',1:'Nomade',2:'Colosse',3:'Pèlerin',5:'Nautilon',6:'Minotaure'},VC={2:['Exocraft','AllVehicles','Colossus'],5:['Submarine','AllVehicles'],6:['Mech','AllVehicles']};
  (P.VehicleOwnership||[]).forEach((v,i)=>{const o='VehicleOwnership.'+i+'.';if(VE[i])lieu($t`Véhicules`,'veh',i,v.Name||'',$t(VE[i]),v.Name?VE[i]:'Exonef','',{},[inventaire(v.Inventory_TechOnly,o+'Inventory_TechOnly',$t`Technologies`,VC[i]||['Exocraft','AllVehicles']),inventaire(v.Inventory,o+'Inventory',$t`Soute`)])});
  const parties=new Set((P.FleetExpeditions||[]).flatMap(e=>e.AllFrigateIndices||[]));
  const E=(P.SquadronPilots||[]).map((p,i)=>({i,ouvert:!!P.SquadronUnlockedPilotSlots?.[i],la:!!(p.NPCResource?.Seed?.[0]&&p.ShipResource?.Seed?.[0]),race:raceDe(p.NPCResource?.Filename),type:genre(VAISSEAUX,p.ShipResource?.Filename||''),graineP:p.NPCResource?.Seed?.[1]||'',graineV:p.ShipResource?.Seed?.[1]||'',c:RANGS[p.PilotRank]||'C'}));
  return{sait:lireSavoirs(P),ici:lireAdresse(P.UniverseAddress),combat:combatPret(d,P),stats:lireStats(P),missions:lireMissions(P),recu:lireRecompenses(P),nom:d.CommonStateData?.SaveName||'',heures:(d.CommonStateData?.TotalPlayTime||0)/3600,etat:{M:{unites:P.Units>>>0,nanites:P.Nanites>>>0,mercure:P.Specials>>>0},R:lireReputation(P),Y:lireSystemes(P),K:{t:{},p:{},r:{},m:{},g:P.KnownPortalRunes&65535},C:lireCompagnons(P),O:lireColonies(d,P),Z:lireBases(P),T:lireTeleporteurs(P),V:{vers:null,combat:false},J:{},G:{},Q:{},A:lireApparence(P),B:sansChapeau(P.BannerTitleId||''),E,L,F:(P.FleetFrigates||[]).map((f,i)=>({i,nom:f.CustomName||'',type:f.FrigateClass?.FrigateClass||'',race:f.Race?.AlienRace||'',c:f.InventoryClass?.InventoryClass||'C',st:[...f.Stats],tr:f.TraitIDs.map(t=>String(t).replace('^','')),abime:f.DamageTaken>0,exp:f.TotalNumberOfExpeditions||0,ok:f.Stats.length===11&&f.TraitIDs.length===5,part:parties.has(i)})),cur:P.PrimaryShip,tcur:P.ActiveMultioolIndex,libres:P.Multitools.flatMap((t,i)=>t.Seed?.[0]||!t.Store?[]:[i]),libresV:P.ShipOwnership.flatMap((s,i)=>s.Resource?.Seed?.[0]||!s.Inventory?[]:[i])}};
}

/* Monnaies et réputation. La réputation générale est rangée avec les statistiques du joueur ; une valeur absente vaut 0. */
const MONNAIES={unites:'UNITS',nanites:'TECHFRAG_R',mercure:'QUICKSILVER'},MONNAIE_MAX=4294967295;
const PALIERS=[-5,-2,0,3,8,14,21,30,40,60,100],PALIERS_P=[-5,-2,0,5,12,20,32,50,75,100,150];
const FACTIONS={TRA_STANDING:'Gek',WAR_STANDING:'Vy’keen',EXP_STANDING:'Korvax',BUI_STANDING:'Autophages',TGUILD_STAND:'Guilde des marchands',WGUILD_STAND:'Guilde des mercenaires',EGUILD_STAND:'Guilde des explorateurs',PIRATE_STAND:'Hors-la-loi'};
const paliers=id=>id==='PIRATE_STAND'?PALIERS_P:PALIERS;
const lireReputation=P=>{const l=(P.Stats||[]).find(g=>g.GroupId==='^GLOBAL_STATS')?.Stats||[];
  return Object.fromEntries(Object.keys(FACTIONS).flatMap(k=>{const s=l.find(x=>x.Id==='^'+k);return s?.Value?[[k,s.Value.IntValue||0]]:[]}))};

/* Le jeu tient aussi une réputation par système visité, sous l'adresse de ce système. C'est elle qui compte pour diriger une station.
   s = ce que les stations demandent d'ordinaire. Le peuple local et la guilde présente ne sont pas dans la partie. */
const LOCALES={TRA_STANDING:30,WAR_STANDING:30,EXP_STANDING:30,TGUILD_STAND:15,WGUILD_STAND:15,EGUILD_STAND:15,SP_POI_MISSIONS:5};
const paliersL=k=>k==='SP_POI_MISSIONS'?[0,20]:[-5,100],nomL=k=>k==='SP_POI_MISSIONS'?$t`Contrats de récupération`:$t(FACTIONS[k]);
function lireSystemes(P){
  const ici=lireAdresse(P.UniverseAddress),stations=lireTeleporteurs(P).filter(t=>/^Spacestation/.test(t.type)),bases=lireBases(P);
  return(P.Stats||[]).flatMap((g,i)=>{
    if(g.GroupId!=='^SYSTEM_STATS')return[];const ad=lireNombre(g.Address);if(ad.p)return[];
    const v=Object.fromEntries(Object.keys(LOCALES).flatMap(k=>{const s=g.Stats.find(x=>x.Id==='^'+k);return s?.Value?[[k,s.Value.IntValue||0]]:[]}));
    return Object.keys(v).length?[{i,ad,ici:memeSysteme(ad,ici),nom:stations.find(t=>memeSysteme(t.ad,ad))?.nom||bases.find(b=>memeSysteme(b.ad,ad))?.nom||'',v}]:[];
  }).sort((a,b)=>b.ici-a.ici||!a.nom-!b.nom||a.nom.localeCompare(b.nom));
}
const nomY=y=>y.nom||enGlyphes(y.ad);

/* Compagnons et œufs. Un emplacement vide a une créature sans numéro. */
const LISTES_C={Pets:'Compagnon',Eggs:'Œuf'},TRAITS_C=['Serviabilité','Agressivité','Indépendance'],HUMEURS_C=['Faim','Solitude'];
const pc=x=>Math.round(x*100);
const lireCompagnons=P=>({places:(P.UnlockedPetSlots||[]).filter(Boolean).length,max:(P.UnlockedPetSlots||[]).length,
  l:Object.keys(LISTES_C).flatMap(o=>(P[o]||[]).flatMap((c,i)=>c.CreatureSeed?.[0]?[{o,i,nom:c.CustomName||'',esp:String(c.CustomSpeciesName||'').replace('^',''),conf:pc(c.Trust),tr:c.Traits.map(pc),hu:c.Moods.map(pc),taille:c.Scale,climat:c.Biome?.Biome||'',couleur:c.ColourBaseSeed?.[1]||'',jour:o==='Eggs'&&c.BirthTime*1000+864e5<=Date.now()}]:[]))});
const nomC=c=>c.nom||c.esp||`${$t(LISTES_C[c.o])} `+(c.i+1);
/* Colonies du joueur : la partie garde aussi celles des autres, qu'on reconnaît à leur propriétaire. */
const STATS_O=[['Population maximale',0,175,1],['Bonheur',-30,180,1],['Productivité',0,1500000,1],['Coût d’entretien',0,1000000,0],['Alerte des Sentinelles',0,100,0],['Dette',0,10000000,0]],ATOUTS_MAX=18;
function lireColonies(d,P){
  const moi=k=>new Set((d.CommonStateData?.UsedDiscoveryOwnersV2||[]).map(x=>x[k]).filter(Boolean)),M={LID:moi('LID'),UID:moi('UID'),USN:moi('USN')};
  return(P.SettlementStatesV2||[]).flatMap((c,i)=>c.UniverseAddress&&Object.keys(M).some(k=>M[k].has(c.Owner?.[k]))?[{i,nom:c.Name||'',race:c.Race?.AlienRace||'',pop:c.Population??null,st:c.Stats.slice(0,6),atouts:(c.Perks||[]).map(x=>String(x).replace('^','')).filter(Boolean)}]:[]);
}
const atout=x=>DON.perks[x.split('#')[0]],nomAtout=x=>{const a=atout(x);return!a?x:a[0].includes('%')?a[1].includes('%')?$t`Particularité propre à cette colonie`:a[1]:a[0]};
/* Adresses. Le jeu les écrit en coordonnées ou en un seul nombre ; un portail les montre en douze glyphes. */
const lireAdresse=u=>{const a=u?.GalacticAddress||{};return{g:u?.RealityIndex||0,x:a.VoxelX||0,y:a.VoxelY||0,z:a.VoxelZ||0,s:a.SolarSystemIndex||0,p:a.PlanetIndex||0}};
const lireNombre=v=>{const h=(typeof v==='string'?v.replace(/^0x/i,''):v.toString(16)).padStart(14,'0'),n=(a,b)=>parseInt(h.slice(a,b),16),c=(v,m)=>v>=m/2?v-m:v;return{p:n(0,1),s:n(1,4),g:n(4,6),y:c(n(6,8),256),z:c(n(8,11),4096),x:c(n(11,14),4096)}};
const enGlyphes=a=>{const h=(v,n)=>(v&16**n-1).toString(16).padStart(n,'0');return(h(a.p,1)+h(a.s,3)+h(a.y,2)+h(a.z,3)+h(a.x,3)).toUpperCase()};
const deGlyphes=(t,g)=>/^[0-9A-F]{12}$/.test(t)?{...lireNombre(t.slice(0,4)+'00'+t.slice(4)),g}:null;
const memeSysteme=(a,b)=>a.g===b.g&&a.x===b.x&&a.y===b.y&&a.z===b.z&&a.s===b.s;
const TYPES_T={Spacestation:'Station spatiale',Base:'Base',Freighter:'Cargo',Atlas:'Station Atlas',PlanetAwayFromShip:'Planète',ExternalBase:'Base d’un autre joueur',EmergencyGalaxyFix:'Secours',OnNexus:'Anomalie spatiale',SpacestationFixPosition:'Station spatiale',Settlement:'Colonie'};
const lireBases=P=>(P.PersistentPlayerBases||[]).flatMap((b,i)=>b.BaseType?.PersistentBaseTypes==='HomePlanetBase'&&b.Objects?.length?[{i,nom:b.Name||'',ad:lireNombre(b.GalacticAddress),n:b.Objects.length}]:[]);
const lireTeleporteurs=P=>(P.TeleportEndpoints||[]).map((t,i)=>({i,nom:t.Name||'',type:t.TeleporterType,ad:lireAdresse(t.UniverseAddress),fav:!!t.IsFavourite}));
/* Le jeu attend trois heures et cinq distorsions entre deux combats. */
const combatPret=(d,P)=>{const w=(P.Stats||[]).find(g=>g.GroupId==='^GLOBAL_STATS')?.Stats.find(x=>x.Id==='^DIST_WARP')?.Value.IntValue||0;
  return(d.CommonStateData?.TotalPlayTime||0)-P.TimeLastSpaceBattle>=10800&&w-P.WarpsLastSpaceBattle>=5||!P.TimeLastSpaceBattle&&!P.WarpsLastSpaceBattle};

/* Connaissances. inf.sait = ce que la partie connaît ; l'état K ne garde que les différences (vrai = à apprendre, faux = à oublier). */
let SAV=null,MOTS=[];
const SAVOIRS={t:'Technologies',p:'Plans',r:'Recettes',m:'Mots'},RACEM={0:'Gek',1:'Vy’keen',2:'Korvax',4:'Atlas',8:'Autophages'};
const lireSavoirs=P=>{const s=l=>new Set((l||[]).map(x=>String(x).replace('^','')));
  return{t:s(P.KnownTech),p:s(P.KnownProducts),r:s(P.KnownRefinerRecipes),m:new Set((P.KnownWordGroups||[]).filter(g=>g.Races?.some(Boolean)).map(g=>String(g.Group).replace('^','')))}};
async function chargerSavoirs(){if(!SAV)[MOTS,SAV]=await Promise.all(['langues/mots-'+LG+'.json','savoirs.json'].map(f=>fetch(f).then(r=>r.json())))}
const motDe=id=>[...new Set(SAV.m[id][1].map(k=>MOTS[k]))].join(', '),nomSavoir=(k,id)=>k==='m'?motDe(id):k==='r'?obj(SAV.r.find(r=>r[0]===id)[1])[0]:obj(id)[0];

/* Étapes, récompenses et apparence. PAR décrit ce que les fichiers du jeu permettent, TXT donne leurs noms dans la langue choisie. */
let PAR=null,TXT=[];
async function chargerParcours(){if(!PAR)[TXT,PAR]=await Promise.all(['langues/parcours-'+LG+'.json','parcours.json'].map(f=>fetch(f).then(r=>r.json())))}
const sansChapeau=x=>String(x).replace('^',''),arrondi=x=>Math.round(x*1e6)/1e6;
/* inf.stats = les compteurs de la partie. L'état J ne garde que ceux qui changent, et G les récompenses à débloquer (« s:EXPD_TITLE01 »). */
const lireStats=P=>Object.fromEntries(((P.Stats||[]).find(g=>g.GroupId==='^GLOBAL_STATS')?.Stats||[]).map(s=>[sansChapeau(s.Id),Math.round(s.Value?.IntValue??s.Value?.FloatValue??0)]));
/* Missions en cours. MIS décrit les étapes que l'éditeur sait passer, NOMSM donne leurs textes. L'état Q garde, par rang dans la partie, l'étape où reprendre. */
let MIS=null,NOMSM=[];
async function chargerMissions(){if(!MIS)[NOMSM,MIS]=await Promise.all(['langues/missions-'+LG+'.json','missions.json'].map(f=>fetch(f).then(r=>r.json())))}
const lireMissions=P=>({version:P.MissionVersion,suivie:sansChapeau(P.CurrentMissionID||''),l:(P.MissionProgress||[]).map((m,i)=>({i,id:sansChapeau(m.Mission),p:m.Progress})).filter(m=>m.p>=0)});
/* L'étape n° p : son objectif, et le nombre d'étapes qu'on peut passer d'un coup (0 = verrouillée). Rien si la mission est finie ou inconnue. */
function etapeM(id,p){const m=MIS.m[id];if(!m)return null;let k=p-m[2];if(k<0)return{o:-1,saut:0};for(const [n,o,saut] of m[3]){if(k<n)return{o,saut};k-=n}return null}
const titreM=id=>NOMSM[MIS.m[id][0]],objectifM=(id,p)=>NOMSM[etapeM(id,p)?.o]||NOMSM[MIS.m[id][1]]||'';
const nomStat=id=>TXT[PAR.stats.find(s=>s[0]===id)[3]];
const RECOMPENSES={s:'Expéditions',t:'Twitch',q:'Vif-argent',a:'Autres'};
const lireRecompenses=P=>{const s=l=>new Set((l||[]).map(sansChapeau)),sp=s(P.KnownSpecials);return{s:s(P.RedeemedSeasonRewards),t:s(P.RedeemedTwitchRewards),q:sp,a:sp}};
/* L'apparence : g = pièces portées, t = motif de chaque pièce, c = couleurs, o = formes du corps, s = taille. Sans personnage enregistré, g est vide. */
function lireApparence(P){
  const d=P.CharacterCustomisationData?.[0]?.CustomData;if(!d)return null;
  return{g:(d.DescriptorGroups||[]).map(sansChapeau),t:Object.fromEntries((d.TextureOptions||[]).map(x=>[sansChapeau(x.TextureOptionGroupName),sansChapeau(x.TextureOptionName)])),
    c:Object.fromEntries((d.Colours||[]).map(x=>[x.Palette?.Palette+' '+x.Palette?.ColourAlt,x.Colour.slice(0,3).map(arrondi)])),o:Object.fromEntries((d.BoneScales||[]).map(x=>[sansChapeau(x.BoneName),arrondi(x.Scale)])),s:arrondi(d.Scale??1)};
}
const PEUPLES={ASTRONAUT_BASE:'Anomalie',GEK_BASE:'Gek',VYKEEN_BASE:'Vy’keen',KORVAX_BASE:'Korvax',FOURTH_BASE:'Voyageur',BUILDERS_BASE:'Autophage'};
const ZONES={HEAD:'Tête et casque',HEAD2:'Couvre-chef',TORSO:'Torse',ARMOUR:'Armure',HANDS:'Gants',LEGS:'Jambes',FEET:'Bottes',BACKPACK:'Sac à dos',BACKPACK2:'Cape'};
const peuple=a=>a?.g.find(x=>PEUPLES[x])||'';
/* Les emplacements d'un peuple : [zone, titre, pièces, couleurs communes à toutes les pièces]. */
const zones=a=>{const r=PAR.races.find(r=>r[0]===peuple(a));return r?[...r[1],...PAR.communs]:[]};
const portee=(a,z)=>z[2].find(p=>a.g.includes(p[0]));
const nomPiece=p=>!p?$t`Pièce inconnue`:p[1]<0?$t`Aucune`:TXT[p[1]];
/* Les motifs ne concernent que les pièces portées ; une pièce qui n'en a pas encore prend le premier. */
function ajusterMotifs(a){const t={};for(const z of zones(a))for(const k of portee(a,z)?.[3]||[])t[k]=PAR.tex[k].some(x=>x[0]===a.t[k])?a.t[k]:PAR.tex[k][0][0];a.t=t}
function porter(a,z,id){a.g=a.g.filter(x=>!z[2].some(p=>p[0]===x));if(z[0]==='HEAD'){const connus=new Set([peuple(a),...zones(a).flatMap(y=>y[2].map(p=>p[0]))]);a.g=a.g.filter(x=>connus.has(x))}a.g.push(id);ajusterMotifs(a)}
const vetir=l=>({g:[...l.g],t:{...l.t},c:structuredClone(l.c),o:{...l.o},s:l.s});
/* Les pièces portées que la partie n'a pas encore débloquées. */
const aDebloquer=(a,deja)=>zones(a).flatMap(z=>{const p=portee(a,z);return p?.[2]&&!deja.has(p[2])?[p[2]]:[]});
const titreDe=id=>PAR.titres.find(x=>x[0]===id),nomTitre=x=>!x||x[1]<0?$t`Aucun titre`:TXT[x[1]].replace('%NAME%',$t`[ton nom]`);

const nomDe=l=>l.nom||l.sans,/* Deux vaisseaux sans nom se confondraient : on ajoute alors leur rang dans la liste. */
  rang=(l,L)=>{const m=L.filter(x=>x.k===l.k);if(!m.some(x=>x!==l&&nomDe(x)===nomDe(l)))return'';const n=m.indexOf(l)+1;return` (${$t`n° ${n}`})`},
  nomLong=(l,v,L)=>nomDe(l)+rang(l,L)+(l.inv.length>1?', '+bas(v.nom):''),obj=id=>CAT[id]||[$t`Objet inconnu`+' '+id,-1,0,'?',-1,0,'','',7,0,0];
// Quantité maximale d'une pile : les règles du jeu, identiques à celles de l'éditeur (Objet.Maximum).
const FOIS={Default:5,Freighter:20,FreighterCargo:20,Chest:20,BaseCapsule:100,UIPopup:1,SeasonTransfer:20};
/* La taille de pile d'un objet tiré au sort (-1) n'est pas connue : on garde celle de la sauvegarde. */
const pileFixe=id=>obj(id)[4]<0,maxi=(id,g)=>{const x=obj(id);return x[3]==='S'?9999:Math.max(1,Math.min(9999,x[4]*(FOIS[g]??10)))};
const limites=(l,c=l.c)=>Object.keys(l.st).map(k=>{const r=DON.limites[l.fam]?.[k]?.[RANGS.indexOf(c)];return[k,r?r[0]:null,r?r[1]:null]});
/* Changer de classe ou de type garde la même position entre le minimum et le maximum. Une valeur déjà au-delà du jeu n'est jamais baissée. */
function classer(l,c,fam=l.fam){
  const av=limites(l);l.c=c;l.fam=fam;
  limites(l).forEach(([k,a,b],i)=>{const [,x,y]=av[i],v=l.st[k];if(b==null||y==null)return;
    l.st[k]=v>y?Math.max(v,b):Math.round(a+(b-a)*(y>x?Math.max(0,(v-x)/(y-x)):1))});
}
/* Un outil tout neuf, vide : 60 cases ouvertes et les caractéristiques maximales de sa classe. */
function outilNeuf(i,nom,c,fam,look){
  const n=60,l={sec:$t`Multi-outils`,k:'tool',i,nom,sans:anonyme(MODELES[look.modele][1]),sous:MODELES[look.modele][1],c,st:{WEAPON_DAMAGE:0,WEAPON_MINING:0,WEAPON_SCAN:0},fam,look,creation:true,
    inv:[{ou:`Multitools.${i}.Store`,nom:$t`Technologies`,t:true,cats:['Weapon'],w:10,h:6,g:'Default',a:Array(n).fill(null),on:Array(n).fill(true),sup:Array(n).fill(false),fige:false}]};
  for(const [k,,b] of limites(l))l.st[k]=b??0;return l;
}
/* Un vaisseau tout neuf, vide : toutes les cases ouvertes et les caractéristiques maximales de sa classe.
   Un exotique ou un vaisseau vivant n'a pas de pièces : le jeu tire sa forme de son numéro. Le spectre est un vaisseau vivant qui a toujours la même forme. */
function vaisseauNeuf(i,nom,c,sous,graine,pieces=[],spectre=false){
  const v=(ou,nom,t,h,g)=>{const n=10*h;return{ou:`ShipOwnership.${i}.${ou}`,nom,t,cats:t?catsVaisseau(sous):[],w:10,h,g,a:Array(n).fill(null),on:Array(n).fill(true),sup:Array(n).fill(false),fige:false}};
  const l={sec:$t`Vaisseaux`,k:'ship',i,nom,sans:anonyme(sous),sous,c,st:{SHIP_DAMAGE:0,SHIP_SHIELD:0,SHIP_HYPERDRIVE:0,SHIP_AGILE:0},fam:TYPES[sous],creation:true,mod:{graine},...(spectre?{spectre}:{}),...(COQUES[sous]?{look:{pieces,graine}}:{}),
    inv:[v('Inventory_TechOnly',$t`Technologies`,true,6,'Default'),v('Inventory',$t`Soute`,false,12,'Ship')]};
  for(const [k,,b] of limites(l))l.st[k]=b??0;return l;
}
/* Une corvette toute neuve : le repère central, et rien d'autre. Statistiques d'une corvette prête à l'emploi trouvée dans les fichiers du jeu. */
function corvetteNeuve(i,nom,c){
  const v=(ou,nom,t,h,g)=>{const n=10*h;return{ou:`ShipOwnership.${i}.${ou}`,nom,t,cats:t?['Ship','AllShips','AllShipsExceptAlien','Corvette']:[],w:10,h,g,a:Array(n).fill(null),on:Array(n).fill(true),sup:Array(n).fill(false),fige:false}};
  return{sec:$t`Vaisseaux`,k:'ship',i,nom,sans:anonyme('Corvette'),sous:'Corvette',c,st:{SHIP_DAMAGE:12.69,SHIP_SHIELD:19.03,SHIP_HYPERDRIVE:5.54,SHIP_AGILE:10.24},fam:'',creation:true,mod:{graine:''},
    inv:[v('Inventory_TechOnly',$t`Technologies`,true,6,'Default'),v('Inventory',$t`Soute`,false,12,'Ship')],corv:[{id:'U_PARAGON',de:0,p:[0,0,0],u:[0,1,0],a:[0,0,1],c:0}]};
}
/* Frégates. Les statistiques enregistrées comptent déjà l'effet des traits : changer un trait les change aussi. */
const TYPEF={Combat:'Combat',Exploration:'Exploration',Mining:'Industrie',Diplomacy:'Commerce',Support:'Soutien',Pirate:'Pirate',Normandy:'Reconnaissance furtive',DeepSpace:'Organique unique',DeepSpaceCommon:'Organique',GhostShip:'Frégate maudite',Swarm:'Essaim'};
const RACEF={Traders:'Gek',Warriors:'Vy’keen',Explorers:'Korvax'},STATF=['Combat','Exploration','Industrie','Commerce','Coût par distorsion'],nomF=f=>f.nom||`${$t`Frégate`} `+(f.i+1);
const trait=id=>DON.fregates.traits[id];
const effetT=t=>{const [,s,v]=t,n=(v>0?'+':'−')+Math.abs(v);return s<4?`${n} ${bas($t(STATF[s]))}`:s===4?$t`${n} coût par distorsion`:s===5?$t`−${v} coût en carburant`:s===6?$t`−${v} % de durée`:[$t`récompenses plus grandes`,$t`réparation`,$t`moins de dégâts`,$t`furtivité`][s-7]};
const classeF=tr=>{const n=tr.reduce((a,x)=>a+(!x?0:trait(x)?.[3]===0?-1:1),0);return n>=5?'S':n===4?'A':n===3?'B':'C'};
function changerTrait(f,k,id){for(const [x,s] of [[f.tr[k],-1],[id,1]]){const t=trait(x);if(t)f.st[t[1]]+=s*t[2]}f.tr[k]=id;f.c=classeF(f.tr);const {min,max}=DON.fregates;f.st=f.st.map(x=>Math.max(min,Math.min(max,x)))}
/* Traits que le jeu peut proposer à ce type, et les quatre meilleurs : la spécialité d'abord, puis la durée d'expédition. */
const traitsDe=type=>Object.entries(DON.fregates.traits).filter(([,t])=>t[4].includes(type));
/* Changer de type : la spécialité suit. Une frégate unique a ses cinq traits à elle. Les traits que le nouveau type n'a pas laissent la place aux meilleurs. */
const fixes=type=>DON.fregates.fixes[type];
function changerType(f,type){
  const T=fixes(type)||[DON.fregates.depart[type][0]],av=[...f.tr];f.type=type;
  for(let k=0;k<5;k++)changerTrait(f,k,'');
  T.forEach((id,k)=>changerTrait(f,k,id));if(fixes(type))return;
  const bons=meilleurs(f);let gardes=av.slice(1).filter(id=>id&&trait(id)?.[4].includes(type));gardes=[...new Set([...gardes,...bons])].slice(0,4);
  gardes.forEach((id,k)=>changerTrait(f,k+1,id));
}
function meilleurs(f){const s=trait(f.tr[0])?.[1],l=traitsDe(f.type).filter(([id,t])=>t[3]&&id!==f.tr[0]),p=([,t])=>(t[1]===s?100:t[1]===6?50:0)+t[5];return l.sort((a,b)=>p(b)-p(a)).reduce((r,x)=>r.length<4&&r.filter(y=>y[1][1]===x[1][1]).length<2?[...r,x]:r,[]).map(x=>x[0])}
function fregateNeuve(i,type,race,nom,graine){const [pri,b]=DON.fregates.depart[type],f={i,nom,type,race,c:'S',st:Array(11).fill(0),tr:['','','','',''],abime:false,exp:0,ok:true,graine};
  b.forEach(([a,z],k)=>f.st[k]=k===4?a:z);changerTrait(f,0,pri);(fixes(type)?.slice(1)||meilleurs(f)).forEach((id,k)=>changerTrait(f,k+1,id));return f}
const cleLieu=l=>l.k+l.i+l.inv[0].ou;

/* NMSE: undo, the summary shown before saving and the orders for Partie.cs all come from this one comparison.
   Nothing to track while the player edits: compare before and after, and that's it. */
/* Compare la partie de départ et la partie modifiée. Rend les ordres pour l'éditeur et leur version lisible. */
function changements(A,B,inf){
  const ordres=[],texte=[];
  const avant=new Map(A.L.map(l=>[cleLieu(l),l])),envoi=({modele,graine,pieces,grand})=>({modele,graine,...(pieces.length?{pieces}:{}),...(grand==null?{}:{grand})});
  // Un objet venu d'un autre inventaire garde son origine : dou = l'inventaire, de = sa place dedans.
  const lieux=new Map;for(const X of [A,B])X.L.forEach(l=>l.inv.forEach(v=>lieux.set(v.ou,{l,v,n:nomLong(l,v,X.L)})));
  const depuis=new Map(A.L.flatMap(l=>l.inv.map(v=>[v.ou,new Map(v.a.flatMap(s=>s?[[s.de,s]]:[]))]))),origine=(s,v)=>depuis.get(s.dou||v.ou).get(s.de);
  /* Piles réunies : l'inventaire contient autant de chaque objet, en moins de piles. Ce n'est ni un retrait ni un changement de quantité. */
  const reunies=(u,v)=>{const T=w=>{const m=new Map;w.a.forEach(s=>{if(!s||s.q==null)return;const k=s.id+'#'+s.num,x=m.get(k)||[0,0,true];x[0]+=s.q;x[1]++;x[2]&&=!s.dou&&s.de!=null;m.set(k,x)});return m},a=T(u),r=new Map;
    for(const [k,[q,n,ici]] of T(v)){const x=a.get(k);if(x&&ici&&x[0]===q&&n<x[1])r.set(k,x[1]-n)}return r};
  const partis=new Map;B.L.forEach(l=>l.inv.forEach(v=>v.a.forEach(s=>{if(s?.dou)partis.set(s.dou+'/'+s.de,v.ou)})));
  B.L.forEach(l=>{
    const neuf=l.creation,o=neuf&&l.sous==='Corvette'?corvetteNeuve(l.i,'',l.c):neuf&&l.k==='ship'?vaisseauNeuf(l.i,'',l.c,l.sous,l.mod.graine,[],l.spectre):neuf?outilNeuf(l.i,'',l.c,l.fam,l.look):avant.get(cleLieu(l)),t=[],c={};if(o===l)return;
    if(neuf&&l.k==='ship'&&l.sous!=='Corvette'){ordres.push({quoi:'nouveauVaisseau',i:l.i,...(l.nom?{nom:l.nom}:{}),modele:l.spectre?'Spectre':TYPES[l.sous],graine:l.mod.graine,classe:l.c,stats:l.st,...(l.look?.pieces.length?{pieces:l.look.pieces}:{})});t.push($t`Nouveau vaisseau ajouté à ta collection : ${$t(l.sous)}, classe ${l.c}`)}
    else if(neuf&&l.k==='ship'){ordres.push({quoi:'nouvelleCorvette',i:l.i,...(l.nom?{nom:l.nom}:{}),classe:l.c,stats:l.st});t.push($t`Nouvelle corvette ajoutée à tes vaisseaux, classe ${l.c}`)}else if(neuf){ordres.push({quoi:'nouvelOutil',i:l.i,...(l.nom?{nom:l.nom}:{}),classe:l.c,stats:l.st,apparence:envoi(l.look)});t.push($t`Nouvel outil ajouté à ta collection : ${$t(l.sous)}, classe ${l.c}`)}else{
    if(l.nom!==o.nom){c.nom=l.nom;t.push($t`Nouveau nom, au lieu de « ${nomDe(o)} »`)}
    if(l.c!==o.c){c.classe=l.c;t.push($t`Classe ${o.c||'inconnue'} → ${l.c}`)}
    for(const k in l.st)if(l.st[k]!==o.st[k]){(c.stats??={})[k]=l.st[k];t.push(`${$t(STATS[k])} : ${nb1(o.st[k])} % → ${nb1(l.st[k])} %`)}
    const change=l.k==='ship'&&l.sous!==o.sous;
    if(change){c.modele=TYPES[l.sous];t.push($t`Type : ${$t(o.sous)} → ${$t(l.sous)}`)}
    if(l.k==='cargo'&&l.mod.type!==o.mod.type){c.modele=l.mod.type;t.push($t`Type : ${$t(TYPESC[o.mod.type]||'Modèle inconnu')} → ${$t(TYPESC[l.mod.type])}`)}
    if(l.k==='cargo'&&l.mod.race!==o.mod.race){c.race=l.mod.race;t.push($t`Capitaine : ${$t(RACEF[o.mod.race]||'Modèle inconnu')} → ${$t(RACEF[l.mod.race])}`)}
    if(l.mod&&l.mod.graine!==o.mod.graine){c.graine=l.mod.graine;t.push($t`Nouveau numéro d’apparence`)}
    if(l.k==='ship'&&l.look&&l.look.pieces+''!==(change?'':o.look.pieces+'')){c.pieces=l.look.pieces;t.push(l.look.pieces.length?`${$t`Nouvelle forme :`} `+lirePieces(COQUES[l.sous],l.look.pieces).map((j,k)=>obj(DON.pieces[COQUES[l.sous]][k][j])[0]).join(', '):$t`Pièces effacées, forme tirée du numéro`)}
    if(l.k!=='ship'&&l.look&&JSON.stringify(l.look)!==JSON.stringify(o.look)){c.apparence=envoi(l.look);t.push(l.sous!==o.sous?$t`Modèle ${$t(o.sous)} → ${$t(l.sous)}`:$t`Nouvelle apparence`)}
    if(Object.keys(c).length)ordres.push({quoi:{tool:'outil',ship:'vaisseau',cargo:'cargo',veh:'vehicule'}[l.k],...(l.k==='cargo'?{}:{i:l.i}),...c});}
    if(l.corv&&JSON.stringify(l.corv)!==JSON.stringify(o.corv)){
      const av=new Map(o.corv.map(x=>[x.de,x])),compte=q=>{const n=new Map;q.forEach(x=>{const k=obj(x.id)[0];n.set(k,(n.get(k)||0)+1)});return[...n].map(([k,x])=>k+(x>1?` × ${x}`:'')).join(', ')};
      const plus=l.corv.filter(x=>x.de==null),garde=new Set(l.corv.map(x=>x.de)),moins=o.corv.filter(x=>!garde.has(x.de));let bouge=0,peint=0;
      ordres.push({quoi:'corvette',i:l.i,pieces:l.corv.map(({de,id,p,u,a,c})=>{if(de==null)return{id,p,u,a,c};const x=av.get(de),r={de};if(p+''!==x.p+''||u+''!==x.u+''||a+''!==x.a+''){Object.assign(r,{p,u,a});bouge++}if(c!==x.c){r.c=c;peint++}return r})});
      if(plus.length)t.push(`${$t`Pièces ajoutées :`} `+compte(plus));if(moins.length)t.push(`${$t`Pièces retirées :`} `+compte(moins));if(bouge)t.push($p(bouge,$q`pièce déplacée`,$q`pièces déplacées`));if(peint)t.push($p(peint,$q`pièce repeinte`,$q`pièces repeintes`));
      if(!plus.length&&!moins.length&&!bouge&&!peint)t.push($t`Pièces des meilleurs modules mises en premier`)}
    l.inv.forEach((v,m)=>{const u=o.inv[m];if(v===u||JSON.stringify(v)===JSON.stringify(u))return;
      const xy=(i,w=v.w)=>[i%w,i/w|0],liste=f=>v.on.flatMap((_,i)=>f(i)?[xy(i)]:[]);
      ordres.push({quoi:'inventaire',ou:v.ou,...(v.w!==u.w||v.h!==u.h?{taille:[v.w,v.h]}:{}),ouvertes:liste(i=>v.on[i]),surcharges:liste(i=>v.sup[i]),
        objets:v.a.flatMap((s,i)=>s?[s.de!=null?{de:s.de,...(s.dou?{dou:s.dou}:{}),en:xy(i),...(s.repare?{reparer:true}:{}),...(s.q!==origine(s,v).q?{q:s.q}:{})}:{id:s.id,en:xy(i),...(s.num?{num:s.num}:{}),...(s.auto?{auto:true}:{}),...(s.q!=null?{q:s.q}:{})}]:[])});
      const p=l.inv.length>1?v.nom+' : ':'',av=new Map(u.a.flatMap((s,i)=>s?[[s.de,[s,xy(i,u.w)+'']]]:[])),plus=[],q=[],recus=new Map,envois=new Map,range=(M,k,s)=>M.has(k)?M.get(k).push(s):M.set(k,[s]);const R=reunies(u,v),estR=s=>s.q!=null&&R.has(s.id+'#'+s.num);let bouge=0,rep=0;
      v.a.forEach((s,i)=>{if(!s)return;if(s.de==null)return plus.push(s);if(s.dou)return range(recus,s.dou,s);const [x,e]=av.get(s.de);av.delete(s.de);if(s.repare)rep++;if(xy(i)+''!==e)bouge++;if(x.q!==s.q&&!estR(s))q.push(`${obj(s.id)[0]} ${nb(x.q)} → ${nb(s.q)}`)});
      const nommer=l=>{const m=new Map;l.forEach(s=>{const n=obj(s.id)[0]+(obj(s.id)[2]?' '+obj(s.id)[2]:'')+(s.q>1?' × '+nb(s.q):'');m.set(n,(m.get(n)||0)+1)});return[...m].map(([n,k])=>n+(k>1?` ${$t`(${k} fois)`}`:'')).join(', ')};
      const moins=[...av.values()].map(x=>x[0]).filter(s=>{const w=partis.get(v.ou+'/'+s.de);if(w)range(envois,w,s);return!w&&!estR(s)});
      for(const [w,l] of recus)t.push($t`${p}reçu de ${lieux.get(w).n} : ${nommer(l)}`);for(const [w,l] of envois)t.push($t`${p}envoyé vers ${lieux.get(w).n} : ${nommer(l)}`);
      if(plus.length)t.push(p+`${$t`ajout de`} `+nommer(plus));if(moins.length)t.push(p+`${$t`retrait de`} `+nommer(moins));if(q.length)t.push(p+`${$t`quantités :`} `+q.join(', '));if(R.size)t.push(p+$p([...R.values()].reduce((x,y)=>x+y,0),$q`pile réunie`,$q`piles réunies`));if(rep)t.push(p+$p(rep,$q`technologie réparée`,$q`technologies réparées`));if(bouge)t.push(p+$p(bouge,$q`objet déplacé`,$q`objets déplacés`));
      if(v.w!==u.w||v.h!==u.h)t.push($t`${p}taille ${u.w} × ${u.h} → ${v.w} × ${v.h}`);
      const dif=(k,oui,non)=>{const a=v[k].filter(Boolean).length,b=u[k].filter(Boolean).length;if(a!==b)t.push(`${p}${b} → ${a} ${oui}`);else if(v[k].some((x,i)=>x!==(u.w===v.w&&u[k][i])))t.push(p+non)};
      dif('on',$t`cases ouvertes`,$t`cases ouvertes modifiées`);dif('sup',$t`cases surchargées`,$t`cases surchargées déplacées`)});
    if(t.length)texte.push([nomDe(l)+rang(l,B.L),t]);
  });
  A.L.forEach(l=>{if((l.k==='ship'||l.k==='tool')&&!B.L.some(x=>x.k===l.k&&x.i===l.i)){ordres.push({quoi:l.k==='ship'?'supprimerVaisseau':'supprimerOutil',i:l.i});texte.push([nomDe(l)+rang(l,A.L),[l.k==='ship'?$t`Vaisseau supprimé, avec ce qu’il contient encore`:$t`Multi-outil supprimé, avec ses technologies`]])}});
  A.F.forEach(f=>{if(!B.F.some(x=>x.i===f.i)){ordres.push({quoi:'supprimerFregate',i:f.i});texte.push([nomF(f),[$t`Frégate retirée de ta flotte`]])}});
  B.E.forEach((e,k)=>{const o=A.E[k],n=$t`Pilote ${k+1}`;if(JSON.stringify(e)===JSON.stringify(o))return;const c={quoi:'pilote',i:e.i},t=[];
    if(e.ouvert&&!o.ouvert){c.ouvrir=true;t.push($t`Emplacement débloqué`)}
    if(!e.la){if(o.la){c.vide=true;t.push($t`Pilote renvoyé`)}}
    else{if(!o.la||e.race!==o.race)c.race=e.race;if(!o.la||e.type!==o.type)c.type=TYPES[e.type];if(!o.la||e.graineP!==o.graineP)c.graineP=e.graineP;if(!o.la||e.graineV!==o.graineV)c.graineV=e.graineV;if(!o.la||e.c!==o.c)c.rang=e.c;if(e.traits)c.traits=e.traits;
      t.push($t`${o.la?$t`Pilote modifié`:$t`Nouveau pilote`} : ${$t(RACEF[e.race]||'Modèle inconnu')}, ${bas($t(e.type))}, classe ${e.c}`)}
    ordres.push(c);texte.push([n,t])});
  B.F.forEach(f=>{const o=A.F[f.i],t=[],c={};if(!o){ordres.push({quoi:'nouvelleFregate',type:f.type,race:f.race,graine:f.graine,classe:f.c,stats:f.st,traits:f.tr,...(f.nom?{nom:f.nom}:{})});texte.push([nomF(f),[$t`Nouvelle frégate dans ta flotte : ${$t(TYPEF[f.type])}, classe ${f.c}`]]);return}
    if(f.nom!==o.nom){c.nom=f.nom;t.push($t`Nouveau nom, au lieu de « ${nomF(o)} »`)}if(f.c!==o.c){c.classe=f.c;t.push($t`Classe ${o.c} → ${f.c}`)}
    if(f.st+''!==o.st+''){c.stats=f.st;f.st.forEach((x,k)=>{if(k<5&&x!==o.st[k])t.push(`${$t(STATF[k])} : ${o.st[k]} → ${x}`)})}
    if(f.tr+''!==o.tr+''){c.traits=f.tr;f.tr.forEach((x,k)=>{if(x!==o.tr[k])t.push($t`Trait : ${trait(o.tr[k])?.[0]||'aucun'} → ${trait(x)?.[0]||'aucun'}`)})}
    if(f.type!==o.type){c.type=f.type;t.push($t`Type : ${$t(TYPEF[o.type]||o.type)} → ${$t(TYPEF[f.type])}`)}
    if(f.race!==o.race){c.race=f.race;t.push($t`Équipage : ${$t(RACEF[o.race]||o.race)} → ${$t(RACEF[f.race])}`)}
    if(f.graine){c.graine=f.graine;t.push($t`Nouvelle apparence`)}
    if(f.abime!==o.abime){c.reparer=true;t.push($t`Frégate réparée`)}
    if(t.length){ordres.push({quoi:'fregate',i:f.i,...c});texte.push([nomF(f),t])}});
  {const c={},t=[];for(const k in MONNAIES)if(A.M[k]!==B.M[k]){c[k]=B.M[k];t.push(`${obj(MONNAIES[k])[0]} : ${nb(A.M[k])} → ${nb(B.M[k])}`)}if(t.length){ordres.push({quoi:'monnaies',...c});texte.push([$t`Monnaies`,t])}}
  {const c={},t=[];for(const k in B.R)if(A.R[k]!==B.R[k]){c[k]=B.R[k];t.push(`${$t(FACTIONS[k])} : ${nb(A.R[k])} → ${nb(B.R[k])}`)}if(t.length){ordres.push({quoi:'reputation',valeurs:c});texte.push([$t`Réputation`,t])}}
  B.Y.forEach((y,n)=>{const o=A.Y[n],c={},t=[];for(const k in y.v)if(y.v[k]!==o.v[k]){c[k]=y.v[k];t.push(`${nomL(k)} : ${nb(o.v[k])} → ${nb(y.v[k])}`)}if(t.length){ordres.push({quoi:'reputationSysteme',i:y.i,valeurs:c});texte.push([$t`Réputation locale : ${nomY(y)}`,t])}});
  {const c={},t=[];for(const k in SAVOIRS){const l=Object.entries(B.K[k]);if(!l.length)continue;c[k]={};
      for(const [n,oui] of [['plus',true],['moins',false]]){const ids=l.filter(x=>x[1]===oui).map(x=>x[0]);if(!ids.length)continue;c[k][n]=ids;const q=ids.length>4?'':` (${ids.map(id=>nomSavoir(k,id)).join(', ')})`;t.push(`${$t(SAVOIRS[k])} : ${oui?$t`${nb(ids.length)} à apprendre`:$t`${nb(ids.length)} à oublier`}${q}`)}}
    if(A.K.g!==B.K.g){c.glyphes=B.K.g;const n=x=>x.toString(2).replaceAll('0','').length;t.push(`${$t`Glyphes`} : ${n(A.K.g)} → ${n(B.K.g)}`)}
    if(t.length){ordres.push({quoi:'connaissances',...c});texte.push([$t`Connaissances`,t])}}
  if(A.C.places!==B.C.places){ordres.push({quoi:'placesCompagnons',n:B.C.places});texte.push([$t`Compagnons`,[$t`Emplacements : ${A.C.places} → ${B.C.places}`]])}
  A.C.l.forEach(o=>{const f=B.C.l.find(x=>x.o===o.o&&x.i===o.i),t=[],c={};
    if(!f){ordres.push({quoi:'supprimerCompagnon',liste:o.o,i:o.i});texte.push([nomC(o),[$t`Relâché : l’emplacement redevient libre`]]);return}
    if(f.nom!==o.nom){c.nom=f.nom;t.push($t`Nouveau nom, au lieu de « ${nomC(o)} »`)}
    if(f.conf!==o.conf){c.confiance=f.conf/100;t.push(`${$t`Confiance`} : ${o.conf} % → ${f.conf} %`)}
    for(const [k,n,N] of [['tr','traits',TRAITS_C],['hu','humeurs',HUMEURS_C]])if(f[k]+''!==o[k]+''){c[n]=f[k].map((x,j)=>x===o[k][j]?null:x/100);f[k].forEach((x,j)=>{if(x!==o[k][j])t.push(`${$t(N[j])} : ${o[k][j]} % → ${x} %`)})}
    if(f.taille!==o.taille){c.taille=f.taille;t.push(`${$t`Taille`} : ${nb2(o.taille)} → ${nb2(f.taille)}`)}
    if(f.couleur!==o.couleur){c.couleur=f.couleur;t.push($t`Nouvelles couleurs`)}
    if(f.jour!==o.jour){c.eclore=true;t.push($t`Prêt à éclore`)}
    if(t.length){ordres.push({quoi:'compagnon',liste:f.o,i:f.i,...c});texte.push([nomC(f),t])}});
  B.O.forEach((f,n)=>{const o=A.O[n],t=[],c={};
    if(f.nom!==o.nom){c.nom=f.nom;t.push($t`Nouveau nom, au lieu de « ${o.nom} »`)}
    if(f.pop!==o.pop){c.population=f.pop;t.push(`${$t`Population`} : ${nb(o.pop)} → ${nb(f.pop)}`)}
    f.st.forEach((x,k)=>{if(x!==o.st[k]){(c.stats??={})[k]=x;t.push(`${$t(STATS_O[k][0])} : ${nb(o.st[k])} → ${nb(x)}`)}});
    if(f.atouts+''!==o.atouts+''){c.atouts=f.atouts;const plus=f.atouts.filter(x=>!o.atouts.includes(x)),moins=o.atouts.filter(x=>!f.atouts.includes(x));if(plus.length)t.push(`${$t`ajout de`} `+plus.map(nomAtout).join(', '));if(moins.length)t.push(`${$t`retrait de`} `+moins.map(nomAtout).join(', '))}
    if(t.length){ordres.push({quoi:'colonie',i:f.i,...c});texte.push([f.nom||$t`Colonie`,t])}});
  B.Z.forEach((f,n)=>{const o=A.Z[n];if(f.nom!==o.nom){ordres.push({quoi:'base',i:f.i,nom:f.nom});texte.push([f.nom,[$t`Nouveau nom, au lieu de « ${o.nom} »`]])}});
  A.T.forEach(o=>{const f=B.T.find(x=>x.i===o.i);if(!f){ordres.push({quoi:'supprimerTeleporteur',i:o.i});texte.push([o.nom,[$t`Destination retirée des téléporteurs`]])}
    else if(f.fav!==o.fav){ordres.push({quoi:'teleporteur',i:o.i,favori:f.fav});texte.push([o.nom,[f.fav?$t`Destination favorite`:$t`N’est plus une destination favorite`]])}});
  {const t=[],v=B.V.vers;if(v){ordres.push({quoi:'voyage',galaxie:v.g,x:v.x,y:v.y,z:v.z,systeme:v.s});t.push(v.nom?$t`Départ vers le système de ${v.nom}`:$t`Départ vers ${enGlyphes({...v,p:0})}, galaxie ${DON.galaxies[v.g]}`)}if(B.V.combat){ordres.push({quoi:'combat'});t.push($t`Un combat spatial peut éclater à ta prochaine distorsion`)}if(t.length)texte.push([$t`Voyage`,t])}
  {const c={},t=[];for(const k in B.J){c[k]=B.J[k];t.push(`${nomStat(k)} : ${nb(inf.stats[k])} → ${nb(B.J[k])}`)}if(t.length){ordres.push({quoi:'etapes',valeurs:c});texte.push([$t`Étapes du voyage`,t.length>12?[...t.slice(0,12),$t`et ${t.length-12} autres`]:t])}}
  for(const i in B.Q){const m=inf.missions.l.find(x=>x.i===+i),de=objectifM(m.id,m.p),a=objectifM(m.id,B.Q[i]);ordres.push({quoi:'mission',i:m.i,id:m.id,de:m.p,a:B.Q[i]});texte.push([`${$t`Mission`} : ${titreM(m.id)}`,[$p(B.Q[i]-m.p,$q`étape passée`,$q`étapes passées`)+(a&&a!==de?` : ${de} → ${a}`:'')]])}
  {const c={},t=[];for(const k in RECOMPENSES){const l=Object.keys(B.G).filter(x=>x[0]===k).map(x=>x.slice(2));if(!l.length)continue;c[k]=l;
      t.push(`${$t(RECOMPENSES[k])} : ${$t`${nb(l.length)} à débloquer`}${l.length>4?'':` (${l.map(id=>obj(PAR.rec[k].find(r=>r[0]===id)[1])[0]).join(', ')})`}`)}if(t.length){ordres.push({quoi:'recompenses',...c});texte.push([$t`Récompenses`,t])}}
  if(JSON.stringify(A.A)!==JSON.stringify(B.A)){const a=A.A,b=B.A,t=[],diff=k=>Object.fromEntries(Object.entries(b[k]).filter(([x,v])=>String(a[k][x])!==String(v)));
    if(peuple(a)!==peuple(b))t.push($t`Peuple : ${$t(PEUPLES[peuple(a)]||'inconnu')} → ${$t(PEUPLES[peuple(b)])}`);
    for(const z of zones(b)){const y=zones(a).find(y=>y[0]===z[0]),o=y&&portee(a,y),n=portee(b,z);if(n&&n!==o)t.push(`${$t(ZONES[z[0]])} : ${nomPiece(o)} → ${nomPiece(n)}`)}
    const c=diff('c'),o=diff('o'),m=JSON.stringify(a.t)!==JSON.stringify(b.t);
    if(Object.keys(diff('t')).length)t.push($t`Nouveaux motifs`);if(Object.keys(c).length)t.push($t`Nouvelles couleurs`);if(Object.keys(o).length)t.push($t`Nouvelle silhouette`);
    const p=aDebloquer(b,inf.recu.q);if(p.length)t.push($t`Débloqué en même temps : ${p.map(x=>obj(x)[0]).join(', ')}`);
    ordres.push({quoi:'apparence',...(a.g+''!==b.g+''?{pieces:b.g}:{}),...(m?{motifs:b.t}:{}),couleurs:c,formes:o,taille:b.s});texte.push([$t`Apparence`,t.length?t:[$t`Nouvelle apparence`]])}
  if(A.B!==B.B){ordres.push({quoi:'titre',id:B.B});texte.push([$t`Titre`,[nomTitre(titreDe(A.B))+' → '+nomTitre(titreDe(B.B))]])}
  const nomI=(S,k,i)=>nomDe(S.L.find(l=>l.k===k&&l.i===i)||{nom:'?'});
  if(A.cur!==B.cur){ordres.push({quoi:'vaisseauActuel',i:B.cur});texte.push([$t`Vaisseau actuel`,[nomI(A,'ship',A.cur)+' → '+nomI(B,'ship',B.cur)]])}
  if(A.tcur!==B.tcur){ordres.push({quoi:'outilActuel',i:B.tcur});texte.push([$t`Outil actuel`,[nomI(A,'tool',A.tcur)+' → '+nomI(B,'tool',B.tcur)]])}
  return{ordres,texte};
}
const nb2=n=>n.toLocaleString(LG,{maximumFractionDigits:2}),nb=n=>Math.round(n).toLocaleString(LG),nb1=n=>n.toLocaleString(LG,{maximumFractionDigits:1});
