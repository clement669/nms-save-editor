// Missions bloquées dans l’interface : node essais/missions.js <dossier contenant save5.hg et mf_save5.hg>, où la calibration du traducteur attend des mots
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
await p.goto(url);await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=missions]');await p.waitForSelector('#mi_l .shp');await vue('missions');
const c=p.locator('#mi_l .shp',{hasText:'Seul parmi les étoiles'}),v=p.locator('#mi_l .shp',{hasText:'Verrouillée'});
ok('objectif affiché',/Calibrer le traducteur/.test(await c.innerText()));ok('mission suivie',/Mission suivie/.test(await c.innerText()));
ok('des missions verrouillées, sans bouton',await v.count()>3&&await v.locator('button').count()===0);ok('textes propres',!/undefined|NaN|%|<[A-Z]/.test(await p.innerText('#mi_l')));
await c.locator('[data-a=mpasser]').click();ok('étape suivante affichée',/Aller voir la forme de vie|Calibrer/.test(await c.innerText())&&await c.locator('[data-a=mpasser]').count()===0);
await c.locator('[data-a=mremettre]').click();ok('remis',await p.locator('#foot .go').isDisabled());await c.locator('[data-a=mpasser]').click();
let corps;p.on('request',r=>{if(r.method()==='POST'&&/api\/partie\//.test(r.url()))corps=r.postDataJSON()});await vue('missions-passee');
const t=await enreg();ok('ordre envoyé',corps?.changements.length===1&&corps.changements[0].id==='ACT1_STEP6'&&corps.changements[0].de===11&&corps.changements[0].a===14);ok('résumé',/Mission : Seul parmi les étoiles/.test(t)&&/3 étapes passées/.test(t));if(ko)console.log(t);
await p.reload();await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=missions]');await p.waitForSelector('#mi_l .shp');ok('relu',/Verrouillée/.test(await c.innerText()));ok('rien à enregistrer',await p.locator('#foot').isHidden());
await p.click('#nav [data-p=cherche]');await p.fill('#qo','quête');ok('page trouvée par la recherche',/Missions/.test(await p.innerText('#respg')));
// Une version du jeu plus récente : tout reste verrouillé
await p.route('**/api/partie/*',async r=>{if(r.request().method()!=='GET')return r.continue();const x=await r.fetch(),j=await x.json();j.donnees.BaseContext.PlayerStateData.MissionVersion++;await r.fulfill({response:x,json:j})});
await p.reload();await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=missions]');await p.waitForSelector('#mi_l .shp');ok('jeu plus récent : rien à passer',await p.locator('[data-a=mpasser]').count()===0&&/en attendant une mise à jour/.test(await p.innerText('#mi_l')));
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,600))}
console.log('manque',await p.evaluate(()=>[...MANQUE]));console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
