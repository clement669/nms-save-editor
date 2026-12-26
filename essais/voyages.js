// Bases, voyages, compagnons et colonies dans l'interface : node essais/voyages.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'av-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:880}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},poser=async(q,v)=>{await p.fill(q,String(v));await p.press(q,'Tab')};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=voyages]');ok('rien à enregistrer',await p.locator('#foot').isHidden());
const bases=await p.locator('#l_ba .shp').count(),dest=await p.locator('#l_te .shp').count();ok('bases et destinations',bases>0&&dest>0);await p.screenshot({path:'/tmp/voy.png',fullPage:true});
await p.locator('#l_ba input').first().fill('Base d’essai');await p.locator('#l_ba input').first().press('Enter');ok('renommer une base',/non enregistrés/.test(await p.innerText('#cnt'))&&await p.locator('#l_ba input').first().inputValue()==='Base d’essai');
await p.locator('[data-a=tfav]').first().click();await p.locator('#l_te [data-vt]').first().click();ok('partir vers une destination',await p.locator('[data-a=vrester]').count()===1);await p.click('[data-a=vrester]');
for(const x of'10AB0C1D2E3F')await p.click(`[data-vg="${x}"]`);ok('douze glyphes',await p.inputValue('#vcode')==='10AB0C1D2E3F'&&await p.locator('[data-vg]:not([disabled])').count()===0);await p.selectOption('#vgal','9');await p.click('[data-a=valler]');ok('adresse affichée',await p.locator('#vo_c .adr').getAttribute('aria-label')==='00AB0C1D2E3F'&&/Eissentam/.test(await p.innerText('#vo_c')));
await p.fill('#vcode','abc');await p.press('#vcode','Tab');ok('adresse incomplète refusée',await p.locator('[data-a=valler]').isDisabled());
await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.setViewportSize({width:1360,height:880});
await p.click('#nav [data-p=compagnons]');await p.locator('[data-a=cplace]').click();const n=await p.locator('[data-co2]').count();console.log('compagnons et œufs',n);
if(n){await p.locator('[data-co2]').first().click();await p.fill('#cnom','Essai');await p.press('#cnom','Tab');await p.click('[data-a=caime]');ok('heureux',await p.inputValue('#c_conf')==='100');await p.fill('#c_tr1','-200');await p.press('#c_tr1','Tab');ok('trait borné',await p.inputValue('#c_tr1')==='-100');await p.click('[data-a=ccouleur]');await p.locator('[data-a=ceclore]').first().click();
 await p.screenshot({path:'/tmp/comp.png',fullPage:true});await p.locator('[data-co2]').nth(1).click();await p.click('[data-a=crelacher]');ok('relâcher',await p.locator('[data-co2]').count()===n-1)}else ok('page vide expliquée',/Adopte/.test(await p.innerText('#l_co')));
await p.click('#nav [data-p=colonies]');const o=await p.locator('#onom').count();console.log('colonies',o);
if(o){await p.selectOption('#oplus','POSITIVE_EXTRA1');await p.locator('[data-a=oretirer]').first().click();await p.screenshot({path:'/tmp/col.png',fullPage:true});await p.click('[data-a=omieux]');ok('au mieux',await p.inputValue('#o_1')==='180'&&await p.inputValue('#o_5')==='0'&&await p.locator('[data-a=omieux]').isDisabled())}else ok('page vide expliquée',/aucune colonie/.test(await p.innerText('#l_cl')));
await p.click('[data-a=revoir]');await p.waitForSelector('[data-a=ecrire]');const t=await p.innerText('dialog');console.log(t);ok('résumé',/00AB0C1D2E3F/.test(t)&&/Emplacements/.test(t));await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});
await p.reload();await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=voyages]');ok('relu après enregistrement',await p.locator('#l_ba input').first().inputValue()==='Base d’essai'&&await p.locator('#vo_c .adr').getAttribute('aria-label')==='00AB0C1D2E3F');
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500))}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
