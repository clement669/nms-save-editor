// Étapes, récompenses et apparence dans l'interface : node essais/parcours.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'pa-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:880}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(15000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},poser=async(q,v)=>{await p.fill(q,String(v));await p.press(q,'Tab')};
const vue=async n=>{await p.screenshot({path:`/tmp/${n}.png`});await p.setViewportSize({width:700,height:880});ok(n+' : pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.getElementById('main').scrollWidth<=document.getElementById('main').clientWidth));await p.screenshot({path:`/tmp/${n}2.png`});await p.setViewportSize({width:1360,height:880})};
const enreg=async()=>{await p.click('[data-a=revoir]');await p.waitForSelector('[data-a=ecrire]');const t=await p.innerText('dialog');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});return t};
try{
// La partie d'essai peut déjà tout avoir : la page croit qu'il manque six récompenses de chaque sorte et une cape.
await p.route('**/api/partie/*',async r=>{if(r.request().method()!=='GET')return r.continue();const x=await r.fetch(),j=await x.json(),P=(j.donnees.ActiveContext==='Season'?j.donnees.ExpeditionContext:j.donnees.BaseContext).PlayerStateData;
  for(const k of['RedeemedSeasonRewards','RedeemedTwitchRewards'])P[k]=P[k].slice(0,-6);P.KnownSpecials=P.KnownSpecials.filter(x=>x!=='^EXPD_CAPE06');await r.fulfill({response:x,json:j})});
await p.goto(url);await p.waitForSelector('body.ouvert');
// Étapes
await p.click('#nav [data-p=etapes]');await p.waitForSelector('[data-ej]');ok('neuf étapes',await p.locator('[data-ej]').count()===9);await vue('etapes');
await poser('[data-ej=ALIENS_MET]',45);ok('palier affiché',/Palier 6 sur 10 · Émissaire/.test(await p.innerText('#et_l'))&&/Suivant à 50/.test(await p.innerText('#et_l')));
await poser('[data-ej=WORDS_LEARNT]',-3);ok('jamais négatif',await p.inputValue('[data-ej=WORDS_LEARNT]')==='0');await p.click('[data-a=annuler]');
await p.locator('[data-a=emax]').last().click();ok('derniers paliers',+await p.inputValue('[data-ej=DIST_WALKED]')>=100000);
for(const[k,n]of[[1,8],[2,15],[3,150]]){await p.click(`[data-ep="${k}"]`);ok('onglet '+k,await p.locator('[data-ej]').count()>=n)}
await p.screenshot({path:'/tmp/etapes3.png'});await p.fill('#qe','asteroid');ok('recherche',await p.locator('[data-ej]').count()===1);await poser('[data-ej=ASTEROIDS]',4321);
// Récompenses
await p.click('#nav [data-p=recompenses]');await p.waitForSelector('[data-gain]');await vue('recompenses');ok('quatre listes',await p.locator('[data-rt]').count()===4);
await p.check('#rcm');ok('ce qui manque',await p.locator('[data-gain]').count()===6);await p.locator('[data-gain]').first().click();ok('débloquer puis filtrer',await p.locator('[data-gain]').count()===5);
await p.uncheck('#rcm');const seul=p.locator('[data-gain][aria-pressed=true]:not(:disabled)');ok('on peut revenir en arrière',await seul.count()===1);await seul.click();ok('retiré',await seul.count()===0);
await p.click('[data-rt=t]');await p.check('#rcm');await p.click('[data-a=rtout]');ok('tout débloquer',await p.locator('[data-gain]').count()===0);
// Apparence
await p.click('#nav [data-p=apparence]');await p.waitForSelector('#apr');await vue('apparence');
ok('huit emplacements',await p.locator('[data-az]').count()===8&&!/Pièce inconnue|undefined|NaN/.test(await p.innerText('#ap_c')));
for(const r of['GEK_BASE','VYKEEN_BASE','KORVAX_BASE','FOURTH_BASE','BUILDERS_BASE','ASTRONAUT_BASE']){await p.selectOption('#apr',r);const n=await p.locator('[data-al]').count();let bon=n>=10;for(let j=0;j<n;j++){await p.click(`[data-al="${j}"]`);const t=await p.innerText('#ap_c');if(/undefined|NaN/.test(t))bon=false}ok('tenues '+r,bon)}
await p.selectOption('#apr','VYKEEN_BASE');await p.selectOption('[data-az=BACKPACK2]','CAPE_PIRATE');await p.selectOption('[data-az=TORSO]','TORSO_GEK');await p.selectOption('[data-ax=TORSO_GEK]','2');
await p.click('[data-ac="Custom_Torso Primary"]');ok('palette',await p.locator('[data-at]').count()===20);await p.click('[data-at="7"]');await p.selectOption('#apt','T_DEATH10');await poser('#apb',50);
await p.screenshot({path:'/tmp/apparence3.png',fullPage:true});
const t=await enreg();ok('résumé',['Étapes du voyage','Astéroïdes détruits','Récompenses','Peuple : Anomalie → Vy’keen','Nouvelles couleurs','Débloqué en même temps : Cape de hors-la-loi','Titre'].every(x=>t.includes(x)));if(ko)console.log(t);
await p.reload();await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=apparence]');await p.waitForSelector('#apr');
ok('relu',await p.inputValue('#apr')==='VYKEEN_BASE'&&await p.inputValue('[data-az=TORSO]')==='TORSO_GEK'&&await p.inputValue('[data-ax=TORSO_GEK]')==='2'&&await p.inputValue('#apt')==='T_DEATH10'&&await p.inputValue('#apb')==='50');
await p.click('#nav [data-p=etapes]');await p.fill('#qe','asteroid');ok('compteur relu',await p.inputValue('[data-ej=ASTEROIDS]')==='4321');ok('rien à enregistrer',await p.locator('#foot').isHidden());
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,600))}
console.log('manque',await p.evaluate(()=>[...MANQUE]));console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
