// Monnaies et réputation dans l'interface : node essais/avoir.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'av-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:880}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},poser=async(q,v)=>{await p.fill(q,String(v));await p.press(q,'Tab')};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=avoir]');
ok('trois monnaies, huit factions',await p.locator('[data-mo]').count()===3&&await p.locator('input[type=range][data-re]').count()===8);ok('rien à enregistrer',await p.locator('#foot').isHidden());
const u0=await p.inputValue('#m_unites');await p.locator('[data-a=mplein]').first().click();ok('unités au maximum',await p.inputValue('#m_unites')==='4294967295');await p.click('[data-a=annuler]');ok('annuler',await p.inputValue('#m_unites')===u0);
await poser('#m_nanites',99999999999);ok('montant ramené au maximum',await p.inputValue('#m_nanites')==='4294967295');await poser('#m_nanites',123456);await poser('#m_mercure',-4);ok('pas de montant négatif',await p.inputValue('#m_mercure')==='0');
await poser('#r_TRA_STANDING',12);ok('palier suivant',/Prochain palier à 14/.test(await p.innerText('#av_c')));await p.click('[data-a=rmax]');ok('réputation au maximum',await p.inputValue('#r_TRA_STANDING')==='100'&&await p.inputValue('#r_PIRATE_STAND')==='150');
const autre=await p.inputValue('#y_TRA_STANDING');ok('réputation locale : pas touchée par la générale',+autre<30);ok('système actuel choisi',/actuel/.test(await p.locator('#ysys option:checked').innerText()));
await poser('#y_SP_POI_MISSIONS',999);ok('contrats bornés',await p.inputValue('#y_SP_POI_MISSIONS')==='20');await p.click('[data-a=annuler]');await poser('#y_WAR_STANDING',42);await p.click('[data-a=ydirecteur]');ok('niveau de directeur, sans rien baisser',await p.inputValue('#y_TRA_STANDING')==='30'&&await p.inputValue('#y_WAR_STANDING')==='42'&&await p.inputValue('#y_EGUILD_STAND')==='15'&&await p.inputValue('#y_SP_POI_MISSIONS')==='5'&&await p.locator('[data-a=ydirecteur]').isDisabled());
await p.screenshot({path:'/tmp/avoir.png',fullPage:true});await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:'/tmp/avoir2.png'});
await p.click('[data-a=revoir]');await p.waitForSelector('[data-a=ecrire]');const t=await p.innerText('dialog');ok('résumé',/Réputation locale/.test(t)&&/Monnaies/.test(t)&&/Réputation/.test(t)&&/Hors-la-loi/.test(t));await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});
await p.reload();await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=avoir]');ok('relu après enregistrement',await p.inputValue('#m_nanites')==='123456'&&await p.inputValue('#r_BUI_STANDING')==='100');ok('réputation locale relue',await p.inputValue('#y_WAR_STANDING')==='42'&&await p.inputValue('#y_EGUILD_STAND')==='15');
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500))}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
