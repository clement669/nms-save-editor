// Essai de l'interface sur une copie : node essais/interface.js <dossier contenant save5.hg et mf_save5.hg> [outils|reste] : les deux moitiés peuvent tourner en même temps
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'ed-')),D=path.join(T,'st_1'),C=path.join(T,'copies');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const dll=path.join(__dirname,'../bin/Debug/net10.0/EditeurSauvegardeNMS.dll'),app=process.env.APPLI,s=spawn(app||'/home/user/dotnet/dotnet',[...(app?[]:[dll]),'--dossier',D,'--copies',C,'--sans-fenetre','--rester']);
const url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:"fr-FR",viewport:{width:1440,height:960}}),err=[];await require('./menu')(p);
p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));
const seul=process.argv[3];let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},shot=n=>p.screenshot({path:`/tmp/e-${n}.png`}),empr=()=>fs.readFileSync(path.join(D,'save5.hg')).toString('base64');
const enreg=async()=>{await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');const t=await p.innerText('dialog');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});return t};
try{
await p.goto(url);await p.waitForSelector('body.ouvert',{timeout:20000});ok('partie ouverte',await p.locator('#p_accueil').isVisible());ok('icônes servies',await p.evaluate(async()=>(await Promise.all([0,1,2,3,4,5].map(i=>fetch('icones-'+i+'.webp')))).every(r=>r.ok)));await shot(1);
if(seul!=='outils'){
const av=empr();
// nom, classe, stats
await p.locator('#nav [data-groupe=vaisseaux]').click();const n0=await p.locator('#l_ship .shp').count();ok('liste vaisseaux',n0>=3);await shot(2);
await p.locator('#l_ship [data-re]').first().click();await p.fill('#nam','Étoile d’essai');await p.keyboard.press('Enter');
ok('renommé',(await p.innerText('#l_ship')).includes('Étoile d’essai'));
await p.locator('#l_ship [data-cu]').first().click();ok('un seul actuel',await p.locator('#l_ship .now').count()===1);
await p.locator('#l_ship .shp').nth(1).locator('[data-cl=B]').click();
await p.locator('#l_ship .shp').first().locator('[data-l]').click();await p.locator('#tabs button').last().click();await shot(3);
if(await p.locator('[data-a=statsmax]:not([disabled])').count())await p.click('[data-a=statsmax]');
ok('rien écrit avant validation',empr()===av);
const t=await enreg();ok('résumé lisible',/Nouveau nom/.test(t)&&/Classe/.test(t)&&/Vaisseau actuel/.test(t));console.log(t.replace(/\n+/g,' | '));
ok('fichier écrit',empr()!==av);ok('relu avec le nom',(await p.innerText('#nav')).includes('Étoile d’essai'));ok('plus rien à enregistrer',await p.locator('#foot').isHidden());
ok('copie gardée',fs.readdirSync(C).length===1);
// équipement
for(const [but,k] of [['mix','ship'],['war','ship'],['far','ship']]){await p.locator('#tabs button').first().click();await p.click(`[data-g=${but}]`);await p.click('[data-a=equiper]');const m=await p.innerText('#alerte');console.log(but,m.replace(/\n+/g,' | ').slice(0,260));if(await p.locator('[data-a=revenir]').count()){if(but==='mix')await shot(4);await p.click('[data-a=revenir]')}}
await p.click('[data-g=mix]');await p.click('[data-a=equiper]');if(await p.locator('[data-a=appliquer]').count())await p.click('[data-a=appliquer]');
// constructeur
await p.click('#nav [data-p=build]');await p.waitForSelector('#stage canvas',{timeout:20000});await p.waitForTimeout(400);await shot(5);
for(const y of['Dropship','Scientific','Sail','Fighter']){await p.click(`[data-ty=${y}]`);await p.waitForSelector('#stage canvas',{timeout:20000})}
await p.click('[data-bm=pieces]');await p.click('[data-co=A]');const di=await p.inputValue('#dest');await p.click('[data-a=envoyer]');
const t2=await enreg();ok('réacteur A dans le résumé',/Réacteur de classe A/.test(t2));console.log(t2.replace(/\n+/g,' | ').slice(0,900));
ok('enregistré 2',fs.readdirSync(C).length===2);
await p.click('#nav [data-p=cherche]');await p.fill('#qo','bouclier s');ok('bouclier S trouvé',await p.locator('#reso .row').count()>0);await p.fill('#qo','réacteur de classe a');ok('réacteur retrouvé',await p.locator('#reso .ou button').count()>=1);await shot(6);
await p.locator('#reso .ou button').first().click();ok('case ouverte',await p.locator('.slot.sel').count()===1);
// outils et ajout avec recherche
await p.locator('#nav [data-groupe=outils]').click();await p.locator('#l_tool [data-l]').first().click();await p.fill('#q','scanner s');await shot(7);
// objets de soute, filtres, retrait, annulation
await p.locator('#nav [data-l]').first().click();const so=p.locator('#tabs button').first();await so.click();await p.fill('#q','antimat');ok('ajout objet',await p.locator('#res [data-add]').count()>0);await p.locator('#res [data-add]').first().click();
await p.click('[data-a=retirer]');await p.click('[data-a=annuler]');await p.click('[data-a=annuler]');ok('annulé',await p.locator('#foot .go').isDisabled());
await p.fill('#q','');await p.locator('#flt select').first().selectOption('4');ok('filtre',await p.evaluate(()=>{const l=[...document.querySelectorAll('#res .row small')];return l.length>0&&l.every(x=>x.textContent.startsWith('Matière première'))}));await shot(8);
// tous les lieux s'affichent et aucun changement fantôme
const N=await p.locator('#nav [data-l]').count();for(let i=0;i<N;i++){await p.locator('#nav [data-l]').nth(i).click();const m=await p.locator('#tabs button').count();for(let j=0;j<m;j++)await p.locator('#tabs button').nth(j).click();if((await p.innerText('#alerte')).includes('lecture seule'))console.log('figé',i)}
ok('aucun changement fantôme',await p.locator('#foot .go').isDisabled());
// restauration
await p.click('#btcop');await p.waitForSelector('[data-cop]');await shot(9);await p.locator('[data-cop]').last().click();await p.click('[data-ok]');await p.waitForFunction(()=>!document.getElementById('dlg').open,null,{timeout:20000});ok('restauré à l’identique',empr()===av);
// partie modifiée par le jeu pendant l'édition
await p.locator('#nav [data-groupe=vaisseaux]').click();await p.locator('#l_ship .shp').first().locator('[data-cl=C]').click();fs.appendFileSync(path.join(D,'save5.hg'),Buffer.alloc(0));const z=fs.readFileSync(path.join(C,fs.readdirSync(C).sort()[1],'save5.hg'));fs.writeFileSync(path.join(D,'save5.hg'),z);
const t3=await enreg();ok('refus si modifiée ailleurs',/Rien n/.test(await p.innerText('dialog'))&&fs.readFileSync(path.join(D,'save5.hg')).equals(z));await shot(10);
}
if(seul!=='reste'){
if(!seul){await p.goto('about:blank');await p.goto(url);await p.waitForSelector('body.ouvert')}
// cargo, véhicules, envoi d'objets
const lieu=t=>p.locator('#nav [data-l]',{hasText:t}).first();
await p.locator('[data-grp=cargo] [data-l]').click();await p.click('[data-re]');await p.fill('#nam','Cargo d’essai');await p.keyboard.press('Enter');await p.click('#titre [data-cl=B]');await p.locator('#tabs button').last().click();ok('limites du cargo connues',/maximum du jeu, 19 %/.test(await p.innerText('#stats')));await p.fill('#n_FREI_HYPERDRIVE','120');await p.keyboard.press('Tab');await shot(16);
await lieu('Nomade').click();await p.click('[data-re]');await p.fill('#nam','Mon véhicule');await p.keyboard.press('Enter');ok('véhicule renommé',(await p.innerText('#nav')).includes('Mon véhicule'));
await lieu('Coffre 9').click();const nc=await p.locator('.slot:not(.vide)').count(),plein=async i=>p.locator('.slot:not(.vide)').nth(i).click();await plein(0);const objN=(await p.innerText('#det h2')).trim();const vers=async t=>p.selectOption('#vers',await p.locator('#vers option:not([disabled])',{hasText:t}).first().getAttribute('value'));
await shot(17);await vers('Coffre 0');ok('objet parti',await p.locator('.slot:not(.vide)').count()===nc-1);await lieu('Coffre 0').click();ok('objet arrivé',await p.locator('.slot:not(.vide)').count()>=1);
await p.click('[data-a=annuler]');await lieu('Coffre 9').click();ok('envoi annulé',await p.locator('.slot:not(.vide)').count()===nc);
const g1=p.locator('.slot:not(.vide)').first();await g1.dragTo(lieu('Coffre 1'));ok('glissé sur le menu',await p.locator('.slot:not(.vide)').count()===nc-1);await lieu('Coffre 1').click();await plein(0);await vers('Coffre 9');await lieu('Coffre 9').click();ok('aller-retour',await p.locator('.slot:not(.vide)').count()===nc);
await plein(1);await vers('Coffre 2');
await p.locator('#nav [data-groupe=vaisseaux]').click();await p.locator('#l_ship [data-l]').first().click();const tc=await p.locator('.slot:not(.vide)').count();for(let i=0;i<tc;i++){await plein(i);if(await p.locator('#det .ranks').count()&&await p.locator('#vers option:not([disabled])').count()>1)break}
let pm='';for(const o of (await p.locator('#vers option:not([disabled])').evaluateAll(l=>l.map(x=>x.value))).slice(1)){await p.selectOption('#vers',o);pm=await p.innerText('#msg');if(/envoyé vers/.test(pm))break}ok('module envoyé : '+pm,/envoyé vers/.test(pm));
const t5=await enreg();console.log(t5.replace(/\n+/g,' | ').slice(0,1500));ok('résumé des envois',/Envoyé vers|envoyé vers/.test(t5)&&/reçu de/.test(t5)&&/Hyperpropulsion/.test(t5)&&await p.locator('#foot').isHidden());
ok('cargo relu',(await p.innerText('#nav')).includes('Cargo d’essai'));await lieu('Coffre 2').click();ok('objet relu dans l’autre coffre',await p.locator('.slot:not(.vide)').count()>=1);
// frégates
await p.click('#nav [data-p=fregates]');const nfr=await p.locator('#l_fr .shp').count();ok('stats lues',(v=>v!==''&&+v>=-10&&+v<=50)(await p.inputValue('#f_2')));await shot(18);
await p.selectOption('[data-ft="4"]','');ok('un trait en moins : classe A',(await p.locator('#l_fr .shp .rk').first().innerText())==='A');await p.click('[data-a=ftraits]');ok('meilleurs traits : classe S',(await p.locator('#l_fr .shp .rk').first().innerText())==='S');
await p.fill('#f_0','12');await p.keyboard.press('Tab');await p.click('[data-a=fmax]');ok('stats au max',(await p.inputValue('#f_0'))==='50');await p.fill('#fnom','Frégate d’essai');await p.keyboard.press('Tab');
await p.selectOption('#ntype','Support');await p.click('[data-a=ajouterF]');ok('frégate ajoutée',await p.locator('#l_fr .shp').count()===nfr+1);await shot(19);const t6=await enreg();console.log(t6.replace(/\n+/g,' | ').slice(0,900));await p.click('#nav [data-p=fregates]');ok('frégates relues',(await p.innerText('#l_fr')).includes('Frégate d’essai')&&(await p.innerText('#l_fr')).includes('Soutien')&&await p.locator('#foot').isHidden());
// constructeur de multi-outil
await p.click('#nav [data-groupe=outils]');const nt=await p.locator('#l_tool .shp').count();const nomT=await p.locator('#l_tool h2').first().innerText();await p.click('#l_tool [data-p=buildo]');
const image3d=()=>p.waitForSelector('#stageo canvas',{timeout:20000}).then(()=>p.waitForTimeout(1500));await image3d();
ok('douze modèles',await p.locator('[data-km]').count()===12&&await p.evaluate(()=>[...document.querySelectorAll('[data-km] img')].every(i=>i.naturalWidth)));ok('numéro d’apparence proposé',/^[1-9A-F][0-9A-F]{15}$/.test(await p.inputValue('#kgr')));await shot(11);
await p.fill('#kgr','zz');await p.keyboard.press('Tab');ok('numéro faux refusé',/^[1-9A-F]/.test(await p.inputValue('#kgr')));await p.fill('#kgr','0xabc123');await p.keyboard.press('Tab');ok('numéro collé',await p.inputValue('#kgr')==='ABC123');
for(const m of ['royal','sentinel','switch','atlas','staffatlas','staffruin','staffbone','swarm','retro','grub']){await p.click(`[data-km=${m}]`);await p.waitForSelector('#stageo canvas',{timeout:20000})}
await p.click('[data-km=staff]');await image3d();await p.click('[data-j=STAFF_HEAD4B]');await p.click('[data-j=STAFF_CORE4]');await p.click('[data-j=STAFF_POLE6]');await p.waitForTimeout(500);await shot(12);
await p.fill('#tname','Bâton d’essai');await p.click('[data-a=forger]');ok('ajout visible',(await p.innerText('#nav')).includes('Bâton d’essai'));
await p.click('[data-a=annuler]');ok('ajout annulé',!(await p.innerText('#nav')).includes('Bâton d’essai')&&await p.locator('#foot .go').isDisabled());
await p.selectOption('#kto','neuf');await p.fill('#tname','Bâton d’essai');await p.click('[data-a=forger]');
await p.selectOption('#kto','0');await p.click('[data-km=royal]');await p.click('[data-kc=A]');await p.click('[data-a=forger]');await p.click('#nav [data-groupe=outils]');ok('un outil de plus',await p.locator('#l_tool .shp').count()===nt+1);await shot(13);
await p.locator('#l_tool .shp',{hasText:'Bâton d’essai'}).locator('[data-cu]').click();await p.locator('#l_tool .shp',{hasText:'Bâton d’essai'}).locator('[data-l]').click();ok('technologies de départ',await p.locator('.slot:not(.vide)').count()===5);await shot(14);
const t4=await enreg();console.log(t4.replace(/\n+/g,' | ').slice(0,1200));ok('résumé des outils',/Nouvel outil/.test(t4)&&/→ Royal/.test(t4)&&/Outil actuel/.test(t4));
await p.click('#nav [data-groupe=outils]');const lt=await p.innerText('#l_tool');ok('relu après enregistrement',lt.includes('Bâton d’essai')&&lt.includes('Royal')&&lt.includes(nomT)&&await p.locator('#foot').isHidden());
while(await p.locator('#kto option').first().evaluate(o=>!o.disabled).catch(()=>false)){await p.click('#nav [data-p=buildo]');await p.selectOption('#kto','neuf').catch(()=>{});if(await p.locator('#knom').isHidden())break;await p.click('[data-a=forger]')}
await p.click('#nav [data-p=buildo]');ok('collection pleine : plus d’ajout',await p.locator('#kto option').first().isDisabled()&&await p.locator('#knom').isHidden());await shot(15);
if(await p.locator('#foot').isVisible()&&await p.locator('#foot .go').isEnabled())await enreg();await p.click('#nav [data-groupe=outils]');ok('six outils relus',await p.locator('#l_tool .shp').count()===6);
}
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500));await shot('err')}
console.log('erreurs page',err);console.log('échecs',ko);await b.close();s.kill();fs.rmSync(T,{recursive:true})})();
