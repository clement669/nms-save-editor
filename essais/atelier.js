// L'atelier de corvettes : règles d'assemblage, gestes, enregistrement et relecture. node essais/atelier.js <dossier d'une sauvegarde qui contient une corvette>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'at-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
// Un faux dossier du jeu : un mod coupé, puis un mod actif qui change le repère
const J=path.join(T,'jeu'),M=(n,v)=>{fs.mkdirSync(path.join(J,'GAMEDATA/MODS',n),{recursive:true});fs.writeFileSync(path.join(J,'GAMEDATA/MODS',n,'gcbuildableshipglobals.global.MXML'),`<Data template="cGcBuildableShipGlobals">\n\t<Property name="ComplexityLimitWarningNX" value="7" />\n\t<Property name="ComplexityLimitWarning" value="${v}" />\n</Data>`)};M('A coupé',999);M('Mod d’essai',150);
fs.mkdirSync(path.join(J,'Binaries/SETTINGS'),{recursive:true});fs.writeFileSync(path.join(J,'Binaries/SETTINGS/GCMODSETTINGS.MXML'),'<Property name="DisableAllMods" value="false" /><Property name="Data" value="GcModSettingsInfo" _index="0"><Property name="Name" value="A COUPÉ" /><Property name="ModPriority" value="0" /><Property name="Enabled" value="false" /></Property>');
const s=spawn(process.env.APPLI,['--jeu',J,'--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1440,height:900}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
const cle=()=>new URL(url).hash.slice(1),id=()=>p.evaluate(async k=>(await(await fetch('/api/parties',{headers:{'X-Cle':k}})).json()).dossiers,cle());
// la partie telle que l'éditeur la relit sur le disque
const relire=()=>p.evaluate(async k=>{const h={headers:{'X-Cle':k}},l=JSON.stringify(await(await fetch('/api/parties',h)).json()),i=l.match(/"id":"([^"]+)"/)[1],j=await(await fetch('/api/partie/'+encodeURIComponent(i),h)).json();
 const d=j.partie||j.donnees||j,P=(d.ActiveContext==='Season'?d.ExpeditionContext:d.BaseContext).PlayerStateData,b=P.PersistentPlayerBases.find(b=>b.BaseType.PersistentBaseTypes==='PlayerShipBase'),n=+b.UserData,s=P.ShipOwnership[n];
 return{n,objets:b.Objects,tech:s.Inventory_TechOnly.Slots.map(x=>[x.Id,x.AddedAutomatically]),pieces:lireCorvette(P,n)}},cle());
const nombre=async()=>1+ +(await p.innerText('#at_nb')).match(/\d+/)[0];
const clicPoint=async()=>{const bb=await p.locator('#atv').boundingBox();for(const [x,y] of [[.5,.5],[.4,.6],[.6,.4],[.3,.6],[.7,.35],[.5,.7]]){await p.mouse.move(bb.x+bb.width*x,bb.y+bb.height*y);await p.waitForTimeout(80);if(!/Approche/.test(await p.innerText('#at_n'))){const n=await nombre();await p.mouse.down();await p.mouse.up();await p.waitForTimeout(150);return await nombre()-n}}return 0};
const choisir=async()=>{const bb=await p.locator('#atv').boundingBox();for(const [x,y] of [[.5,.5],[.45,.55],[.55,.45],[.4,.6],[.6,.4]]){await p.mouse.move(bb.x+bb.width*x,bb.y+bb.height*y);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(120);if(await p.locator('[data-a=at_deplacer]').count())return true}return false};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
const L=p.locator('#nav [data-l]');for(let i=0;i<await L.count();i++){await L.nth(i).click();if(await p.locator('[data-a=atelier]').count())break}
await p.click('[data-a=atelier]');await p.waitForSelector('#atv canvas');await p.waitForSelector('#atk button');
const av=await relire();
// Les règles, sur la vraie corvette : tout tient, et chaque pièce retirée retrouve sa place parmi celles proposées.
const R=await p.evaluate(P=>{const r=racine(P),ko=[];P.forEach((x,i)=>{if(i===r||!connue(x)||cellules(x).length>2)return;const l=places(P.filter((_,j)=>j!==i),[[x]]);if(!l.some(q=>memes(q.N[0],x)))ko.push(x.id)});
 function memes(a,b){return a.p.every((v,k)=>Math.abs(v-b.p[k])<.02)&&a.a.every((v,k)=>Math.abs(v-b.a[k])<.02)}
 const trainY=MESH.Corvette.o.B_LND_A[1].map(r=>r[1]?.[7]??0);const base=CV.base.map(([id,p,u,a])=>({id,p,u,a,c:99}));return{trainY,v:verifierCorvette(P),ko,mod:modulesDe(P),base:verifierCorvette(base).err,
  sansCockpit:verifierCorvette(base.filter(x=>!/COK/.test(x.id))).err,seule:verifierCorvette([...base,{id:'B_TUR_A',p:[60,60,60],u:[0,1,0],a:[0,0,1],c:99}]).err,
  sym:Object.keys(CV.o).filter(i=>{const s=symetrique({id:i,p:[6,3,0],u:[0,1,0],a:[0,0,1]});return s&&symetrique(s).id!==i&&!/_X_/.test(i)}).length,
  rangs:modulesDe(meilleursDabord([{id:'B_HAB1_A',c:1},{id:'B_HAB1_A',c:2},{id:'B_HAB_A',c:3},{id:'B_HAB_A',c:4}])).CV_INV+''}},av.pieces);
ok('la corvette du jeu respecte les règles',!R.v.err.length);ok('chaque pièce retrouve sa place',!R.ko.length);if(R.ko.length)console.log(R.ko);
ok('atterrisseurs contre la coque',R.trainY.some(y=>Math.abs(y-3)<.01));ok('petite corvette complète',!R.base.length);ok('cockpit manquant signalé',R.sansCockpit.some(e=>e.manque==='Cockpit'));ok('pièce isolée signalée',R.seule[0]?.seules?.length===1);ok('symétrie réciproque',R.sym===0);ok('meilleurs modules d’abord',R.rangs==='CV_INV2,CV_INV2,CV_INV1');
const cv=av.tech.map(t=>t[0].replace(/^\^|#.*/g,'')).filter(t=>/^CV_/.test(t)).sort();ok('modules prévus = modules écrits par le jeu',cv+''===Object.values(R.mod).flat().sort()+'');
// Une arme, une décoration ou un bouclier tourne toujours sa base vers la surface, sur chaque pièce qui peut le porter
const B=await p.evaluate(()=>{const droit={u:[0,1,0],a:[0,0,1],c:0},ko=[];let n=0;for(const id of Object.keys(CV.o)){if(/_MAG_/.test(id))continue;const S=[{id,p:[0,3,60],...droit}];
 for(const w of['B_TUR_A','B_SHL_A','B_DECO_A'])for(const q of places(S,[[{id:w,p:[0,0,0],...droit}]])){n++;const V=assemblerCorvette(MESH.Corvette,[...S,...q.N]).filter(x=>x[3]===1);if(V.length!==1||[1,5,9].some((k,i)=>Math.abs(V[0][1][k]-q.n[i])>.01))ko.push(w+' sur '+id)}}return{n,ko}});
// Chaque pièce du menu a un vrai modèle : les plus grosses en ont au moins 800 triangles
const Mo=await p.evaluate(()=>{const maigres=[];for(const id of CV.k.flatMap(k=>k[1].flat())){const V=new Set(assemblerCorvette(MESH.Corvette,[{id,p:[0,0,0],u:[0,1,0],a:[0,0,1],c:0}]).map(x=>x[0])),R=MESH.Corvette.o[id];if(!R){maigres.push(id);continue}
 const L=V.size?[...V]:R[1].map(r=>r[0]);let n=0;for(const m of L)for(const [,g] of MESH.Corvette.m[m])n+=atob(MESH.Corvette.g[g][1]).length/6;const c=(V.size?n:n/L.length);if(c<(/_WNG_|_LND_|_HAB|_COK_/.test(id)?800:35))maigres.push(id+' '+Math.round(c))}return maigres});
ok('chaque pièce du menu a un vrai modèle 3D',!Mo.length);if(Mo.length)console.log(Mo);
ok('la base des armes regarde la surface, '+B.n+' places',B.n>1000&&!B.ko.length);if(B.ko.length)console.log(B.ko.slice(0,9));
// Les curseurs, la limite de performance et le filtre de la liste
const jauge=k=>p.innerText(`#at_jauges [data-k=${k}] b`),J0=await jauge('h');
await p.selectOption('#atc',{label:'Réacteurs'});await p.hover('#atk button:has-text("zénith")');ok('le survol d’un réacteur annonce son gain',/▲ 19[23]/.test(await jauge('h')));
await p.hover('#at_nb');ok('le curseur revient ensuite',await jauge('h')===J0);
const LM=await p.evaluate(()=>{const f={},M={},X=sommetC();return{libre:aLaLimite('CV_HYP3',{CV_HYP:['CV_HYP3','CV_HYP3']}),plein:aLaLimite('CV_HYP2',{CV_HYP:['CV_HYP3','CV_HYP3','CV_HYP3']}),sans:aLaLimite('',M),armes:X.a,al:X.h,tous:Object.values(CV.o).every(o=>!o[1]||RESEAUX[familleCV(o[1])]&&(APPORTS[o[1]]||ARMES[familleCV(o[1])]||o[1]==='CV_TRACT1'))}});
ok('limite : trois modules par réseau',!LM.libre&&LM.plein&&!LM.sans);ok('chaque module a son réseau et son apport',LM.tous&&LM.armes===18&&LM.al===577.5);
await p.locator('#atk button').first().hover();ok('description du jeu au survol',await p.locator('#atinfo').isVisible()&&(await p.innerText('#atinfo p')).length>30);await p.mouse.move(700,450);ok('elle s’efface',!await p.locator('#atinfo').isVisible());
await p.selectOption('#atc',{label:'Moteurs'});const nm=await p.locator('#atk button').count(),nl=await p.locator('#atk .lim').count(),np=await nombre();
await p.selectOption('#atc',{label:'Habitacles'});ok('habitacles jamais grisés',await p.locator('#atk .lim').count()===0);await p.locator('#atk button').first().hover();ok('l’infobulle dit que la soute est au maximum',/maximum de modules/.test(await p.innerText('#atinfo')));await p.selectOption('#atc',{label:'Moteurs'});await p.locator('#atk .lim').first().click();ok('la pastille prévient : pièce cosmétique',/uniquement cosmétique/.test(await p.innerText('#at_lim')));await p.keyboard.press('Escape');
await p.check('#atm');ok('le filtre cache ces pièces dans la liste seulement',nl>0&&await p.locator('#atk button').count()===nm-nl&&await nombre()===np);
await p.uncheck('#atm');ok('tout revient sans le filtre',await p.locator('#atk button').count()===nm);
// Les gestes
let n=await nombre();await p.click('[data-a=at_sym]');
await p.selectOption('#atc',{label:'Réacteurs'});await p.locator('#atk button',{hasText:'céto'}).click();ok('un réacteur posé',await clicPoint()===1);await p.keyboard.press('Escape');
await p.selectOption('#atc',{label:'Coque'});await p.locator('#atk button').first().click();await p.keyboard.press('r');ok('une coque posée',await clicPoint()===1);await p.keyboard.press('Escape');
await p.click('[data-a=at_sym]');await p.fill('#atq','bouclier');ok('recherche par rôle',await p.locator('#atk button').count()>=5);await p.locator('#atk button').first().click();ok('un bouclier posé, ou deux par symétrie',[1,2].includes(await clicPoint()));await p.keyboard.press('Escape');await p.fill('#atq','');
ok('sélection au clic',await choisir());n=await nombre();await p.click('[data-a=at_deplacer]');ok('déplacement',await clicPoint()===0||(await p.locator('[data-a=at_stop]').count())===0);if(await p.locator('[data-a=at_stop]').count())await p.keyboard.press('Escape');ok('rien perdu en déplaçant',await nombre()===n);
if(!await p.locator('[data-a=at_retirer]').count())await choisir();if(!await p.locator('[data-att]').count())await p.click('[data-a=at_couleurs]');ok('42 couleurs, comme en jeu',await p.locator('[data-att]').count()>=42);await p.click('[data-att="130"]');await p.click('[data-atf="2"]');
await p.keyboard.press('Escape');if(await choisir()){const x=await nombre();await p.keyboard.press('Delete');ok('retrait',await nombre()<x);await p.click('#foot [data-a=annuler]');ok('annuler remet la pièce',await nombre()===x)}
// Enregistrer, puis relire le fichier écrit
await p.keyboard.press('Escape');await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');console.log((await p.innerText('dialog')).split('\n').slice(0,12).join(' | '));
await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien/.test(document.getElementById('dt').textContent),null,{timeout:30000});ok('enregistrée',!await p.locator('dialog[open]').count());if(await p.locator('dialog[open]').count())console.log(await p.innerText('dialog'));
const ap=await relire(),cles=JSON.stringify(Object.keys(av.objets[0]));
ok('même forme que les pièces du jeu',ap.objets.every(o=>JSON.stringify(Object.keys(o))===cles));ok('nombre de pièces relu',ap.objets.filter(o=>!/WALL_WIND/.test(o.ObjectID)).length===await nombre());ok('module du réacteur installé',ap.tech.some(t=>/^\^CV_TRA3#\d{5}$/.test(t[0])&&t[1]===true));ok('les autres technologies restent',av.tech.every(t=>ap.tech.some(x=>x[0]===t[0])));
ok('repère central intact',JSON.stringify(av.objets.find(o=>o.ObjectID==='^U_PARAGON'))===JSON.stringify(ap.objets.find(o=>o.ObjectID==='^U_PARAGON')));ok('règles respectées après relecture',!(await p.evaluate(P=>verifierCorvette(P).err.length,ap.pieces)));
// Une corvette toute neuve
await p.click('#nav [data-groupe=vaisseaux]');const nv=await p.locator('#l_ship .shp').count(),nb=await p.locator('#l_ship .shp:has-text("Corvette")').count();if(await p.locator('#l_ship [data-a=corvetteNeuve]').isEnabled()){
 await p.click('#l_ship [data-a=corvetteNeuve]');await p.waitForSelector('#atk button');await p.waitForFunction(()=>/\b9 pi/.test(document.querySelector('#at_nb')?.textContent));ok('corvette neuve dans l’atelier',true);
 await p.click('#foot [data-a=annuler]');ok('annuler enlève la corvette neuve',await p.locator('#l_ship .shp').count()===nv);await p.click('#l_ship [data-a=corvetteNeuve]');await p.waitForFunction(()=>/\b9 pi/.test(document.querySelector('#at_nb')?.textContent));
 await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');console.log((await p.innerText('dialog')).split('\n').slice(1,8).join(' | '));await p.click('dialog [data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien/.test(document.getElementById('dt').textContent),null,{timeout:30000});if(await p.locator('dialog[open]').count())console.log(await p.innerText('dialog'));
 const N=await p.evaluate(async k=>{const h={headers:{'X-Cle':k}},l=JSON.stringify(await(await fetch('/api/parties',h)).json()),j=await(await fetch('/api/partie/'+l.match(/"id":"([^"]+)"/)[1],h)).json(),d=j.donnees,P=(d.ActiveContext==='Season'?d.ExpeditionContext:d.BaseContext).PlayerStateData,B=P.PersistentPlayerBases.filter(b=>b.BaseType.PersistentBaseTypes==='PlayerShipBase'),cl=o=>o&&typeof o==='object'&&!Array.isArray(o)?Object.keys(o).sort().map(k=>k+':'+cl(o[k])).join():'';
  const b=B.at(-1),n=+b.UserData,s=P.ShipOwnership[n];return{n,bases:B.length,forme:cl(b)===cl(B[0])&&Object.keys(b)+''===Object.keys(B[0])+'',vaisseau:cl(s)===cl(P.ShipOwnership[+B[0].UserData]),ad:typeof b.GalacticAddress,pieces:lireCorvette(P,n),premier:b.Objects[0].ObjectID,tech:s.Inventory_TechOnly.Slots.map(x=>x.Id+(x.AddedAutomatically?'*':'')),fichier:s.Resource.Filename,graine:s.Resource.Seed,cases:[s.Inventory.ValidSlotIndices.length,s.Inventory_TechOnly.ValidSlotIndices.length]}},cle());
 ok('corvette neuve écrite, même forme que celle du jeu',N.bases===nb+1&&N.forme&&N.vaisseau&&N.premier==='^U_PARAGON'&&N.pieces.length===10&&N.graine[0]===true);ok('corvette neuve valable',!(await p.evaluate(P=>verifierCorvette(P).err.length,N.pieces)));console.log('  ',N.n,N.ad,N.cases+'',N.tech.join(' '));
 ok('la corvette d’origine n’a pas bougé',(await relire()).objets.length===ap.objets.length);
 await p.locator('#nav [data-l]').filter({has:p.locator('xpath=.')}).first().click();const L=p.locator('#nav [data-l]');for(let i=0;i<await L.count();i++){await L.nth(i).click();if(await p.locator('[data-a=atelier]').count())break}await p.click('[data-a=atelier]');await p.waitForSelector('#atk button')}
// Repartir d'une petite corvette, puis la rendre fautive
await p.keyboard.press('Escape');await p.click('[data-a=at_base]');ok('petite corvette',await nombre()===10);await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');await p.click('dialog [data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien/.test(document.getElementById('dt').textContent),null,{timeout:30000});
const pe=await relire();ok('petite corvette relue',pe.objets.length===10&&!(await p.evaluate(P=>verifierCorvette(P).err.length,pe.pieces)));console.log('  ',pe.tech.map(t=>t[0]).join(' '));
await choisir();if(await p.locator('[data-a=at_retirer]').count()){await p.keyboard.press('Delete');await p.waitForTimeout(200);console.log('  ',(await p.innerText('#atd')).slice(0,160).replace(/\n+/g,' | '));if(/À corriger/.test(await p.innerText('#atd'))){await p.click('[data-a=revoir]');ok('enregistrement refusé tant que c’est incomplet',!await p.locator('dialog[open]').count())}}
// Place : tiroir, plein écran, infobulles, et rien qui se chevauche
await p.keyboard.press('Escape');const b1=await p.locator('#atv').boundingBox();ok('la vue 3D remplit la page',b1.width>1200&&b1.height>840);
await p.click('[data-a=at_tiroir]');ok('pièces masquées',!await p.locator('#atk').isVisible());await p.click('[data-a=at_tiroir]');ok('pièces affichées',await p.locator('#atk').isVisible());
await p.click('[data-a=at_plein]');const b2=await p.locator('#atv').boundingBox();ok('plein écran',b2.width>=1440&&b2.height>=900&&!await p.locator('#nav').isVisible());
ok('les pastilles ne se chevauchent pas',await p.evaluate(()=>{const r=[...document.querySelectorAll('#att,#atg,#ato>*,#atd>*,#foot')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);return r.every((a,i)=>r.every((b,j)=>j<=i||a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1))}));
await p.keyboard.press('Escape');ok('Échap quitte le plein écran',await p.locator('#nav').isVisible());
ok('repère du jeu',(await p.locator('#at_nb').getAttribute('data-bulle')).includes('150')&&(await p.locator('#at_nb').getAttribute('data-bulle')).includes('Mod d’essai'));
await p.click('[data-a=fiche]');ok('retour à la fiche',await p.locator('#p_lieu').isVisible());
await p.click('[data-a=atelier]');await p.setViewportSize({width:760,height:900});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500));await p.screenshot({path:'/tmp/at-arret.png'})}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
