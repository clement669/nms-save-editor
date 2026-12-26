// Frégates, vaisseaux, outils, cargo, escadron : types, numéros, suppressions, réparations. node essais/flotte.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'fl-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:900}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},nav=k=>p.click(`#nav [data-${k==='vaisseaux'||k==='outils'?'groupe':'p'}=${k}]`),n=q=>p.locator(q).count();
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
// frégates
await nav('fregates');const f0=await n('#l_fr .shp');await p.selectOption('#ftype','Normandy');ok('Normandy : cinq traits imposés',await n('#l_fr select[data-ft]')===0&&/Normandy|éclaireur/i.test(await p.innerText('#l_fr')));
await p.selectOption('#ftype','Combat');ok('retour à Combat : traits libres, classe S',await n('#l_fr select[data-ft]')===4&&await p.locator('#l_fr h2 .rk,#l_fr h2 span').first().innerText()==='S');await p.selectOption('#frace','Traders');await p.click('[data-a=fallure]');
await p.selectOption('#ntype','DeepSpace');await p.click('[data-a=ajouterF]');ok('frégate organique ajoutée',await n('#l_fr .shp')===f0+1);await p.screenshot({path:'/tmp/fl-1.png',fullPage:true});
if(f0>1){await p.locator('#l_fr [data-fr]').nth(1).click();await p.click('[data-a=fsupprimer]');ok('frégate retirée',await n('#l_fr .shp')===f0)}
// vaisseaux et outils
await nav('vaisseaux');const v0=await n('#l_ship .shp');await p.locator('#l_ship [data-a=supprimer]').first().click();ok('vaisseau supprimé',await n('#l_ship .shp')===v0-1);await p.click('[data-a=annuler]');ok('annuler le fait revenir',await n('#l_ship .shp')===v0);await p.locator('#l_ship [data-a=supprimer]').last().click();await p.screenshot({path:'/tmp/fl-2.png'});
await p.locator('#l_ship [data-l]').first().click();await p.locator('#tabs button').last().click();await p.selectOption('#mtype','Navette');ok('devenu navette',/Navette/.test(await p.innerText('#titre')));await p.click('[data-a=mhasard]');await p.fill('#mgr','0x12AB');await p.press('#mgr','Tab');ok('numéro',await p.inputValue('#mgr')==='0x12AB');await p.fill('#mgr','bof');await p.press('#mgr','Tab');ok('numéro refusé',await p.inputValue('#mgr')==='0x12AB');await p.screenshot({path:'/tmp/fl-3.png'});
await nav('outils');const o0=await n('#l_tool .shp');await p.locator('#l_tool [data-a=supprimer]').last().click();ok('outil supprimé',await n('#l_tool .shp')===o0-1);
const r=await n('#nav [data-l]');let rep=0;for(let i=0;i<r&&!rep;i++){await p.locator('#nav [data-l]').nth(i).click();for(let j=0;j<await n('#tabs button')&&!rep;j++){await p.locator('#tabs button').nth(j).click();if(await p.locator('[data-a=toutreparer]').isVisible()){await p.click('[data-a=toutreparer]');rep=1;ok('réparé',!await p.locator('[data-a=toutreparer]').isVisible())}}}
console.log('   réparation essayée :',rep);
// cargo
await p.locator('[data-grp=cargo] [data-l]').click();await p.locator('#tabs button').last().click();await p.selectOption('#mtype','Pirate');await p.selectOption('#mrace','Traders');await p.screenshot({path:'/tmp/fl-4.png'});
// escadron
await nav('escadron');ok('quatre emplacements',await n('#l_es .shp')===4);while(await n('[data-a=eouvrir]'))await p.locator('[data-a=eouvrir]').first().click();while(await n('[data-a=erecruter]'))await p.locator('[data-a=erecruter]').first().click();await p.locator('[data-ek=race]').first().selectOption('Explorers');await p.locator('[data-ek=type]').first().selectOption('Exotique');await p.locator('[data-a=erenvoyer]').last().click();await p.screenshot({path:'/tmp/fl-5.png'});
await p.click('[data-a=revoir]');await p.waitForSelector('[data-a=ecrire]');const t=await p.innerText('dialog');console.log(t.replace(/\n+/g,' | ').slice(0,1500));await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});ok('enregistré',!await p.locator('dialog').isVisible());if(await p.locator('dialog').isVisible())console.log(await p.innerText('dialog'));
await p.reload();await p.waitForSelector('body.ouvert');await nav('vaisseaux');ok('relu : vaisseaux',await n('#l_ship .shp')===v0-1);await nav('outils');ok('relu : outils',await n('#l_tool .shp')===o0-1);await nav('escadron');ok('relu : escadron',/Korvax, exotique/.test(await p.innerText('#l_es'))&&await n('[data-a=erecruter]')===1);
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500));await p.screenshot({path:'/tmp/fl-err.png'})}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
