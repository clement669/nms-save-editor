// Chaque langue : aucun texte manquant sur aucune page, choix gardé après fermeture : node essais/langues.js <dossier contenant save5.hg et mf_save5.hg> [code|choix]
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'lg-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const lancer=async()=>{const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'d','copies'),'--sans-fenetre','--rester']);return[s,await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())))]};
let [s,url]=await lancer();const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});let ko=0;const ok=(n,v,x)=>{if(!v){ko++;console.log('KO',n,x??'')}else console.log('ok',n)};
const page=async l=>{const p=await b.newPage({locale:l,viewport:{width:1360,height:880}});p.setDefaultTimeout(9000);p.on('pageerror',e=>ok('erreur de page '+l,false,e.message));await p.goto(url);await p.waitForSelector('body.ouvert');return p};
for(const [l,attendu] of Object.entries({'fr-FR':'fr','en-US':'en-US','en-AU':'en-GB','de-AT':'de-DE','es-MX':'es-419','pt-BR':'pt-BR','it-CH':'it-IT','ja-JP':'ja-JP','zh-HK':'zh-TW','zh-CN':'zh-CN','sv-SE':'en-GB'})){const c=await b.newContext({locale:l}),p=await c.newPage();await p.goto(url);await p.waitForSelector('body.ouvert');const v=await p.evaluate(()=>document.documentElement.lang);ok(`Windows en ${l} : ${v}`,v===attendu);await c.close()}
const codes=process.argv[3]==='choix'?[]:process.argv[3]?[process.argv[3]]:fs.readdirSync(path.join(__dirname,'../ui/langues')).map(f=>f.replace('.json',''));
const un=async l=>{const p=await page(l),clic=async q=>{const e=p.locator(q).first();if(await e.count()&&await e.isVisible()&&await e.isEnabled())await e.click()};
 ok(l+' : langue active',await p.evaluate(()=>document.documentElement.lang)===l);
 const N=await p.locator('#nav [data-l]').count();
 for(let i=0;i<N;i++){await p.locator('#nav [data-l]').nth(i).click();const n=await p.locator('#tabs button').count();for(let j=0;j<n;j++){await p.locator('#tabs button').nth(j).click();await clic('.slot:not(.vide)');
   if(i%3===0){for(const a of['optimiser','overdrive']){await clic(`[data-a=${a}]`);await clic('[data-a=revenir]')}}}}
 for(const q of['vaisseaux','outils','cherche','build','buildo','fregates','avoir','copies','version'])await clic(`#nav [data-p=${q}]`);
 await clic('#nav [data-p=build]');for(const k of['Dropship','Scientific','Sail','Fighter'])await clic(`[data-ty=${k}]`);
 await clic('#nav [data-p=buildo]');const M=await p.locator('[data-km]').count();for(let i=0;i<M;i++)await p.locator('[data-km]').nth(i).click();await clic('[data-a=forger]');
 await clic('#nav [data-p=fregates]');await clic('[data-a=ajouterF]');await clic('[data-a=fmax]');await clic('#nav [data-p=avoir]');await clic('[data-a=mplein]');await clic('[data-a=rmax]');await clic('[data-a=revoir]');const t=await p.innerText('dialog');await p.screenshot({path:`/tmp/lg-${l}.png`});await clic('[data-a=fermer]');
 const m=await p.evaluate(()=>[...MANQUE]);ok(l+' : aucun texte manquant',!m.length,JSON.stringify(m));
 const reste=await p.evaluate(()=>[...document.querySelectorAll('body *')].flatMap(e=>[...e.childNodes].filter(n=>n.nodeType===3&&e.tagName!=='SCRIPT').map(n=>n.data)).join(' ')+document.getElementById('main').innerText);
 const fr=(reste+t).match(/[^.]{0,30}(?<![a-zà-ÿ])(Enregistrer|vaisseaux?|sauvegarde|frégate|aucune?|choisis|jeu|cases?|plein|cargo sans|objets?|coffre)(?![a-zà-ÿ])[^.]{0,30}/i);ok(l+' : plus de français visible',!fr||fr[0].includes('NMS'),fr?.[0]);ok(l+' : rien de vide',!/undefined|\{\d\}|\[object/.test(reste+t));await p.close()};
for(let i=0;i<codes.length;i+=3)await Promise.all(codes.slice(i,i+3).filter(l=>l!=='fr').map(un));
// choix gardé
if(!process.argv[3]||process.argv[3]==='choix'){let p=await page('fr-FR');await p.selectOption('#lg','de-DE');await p.waitForFunction(()=>document.documentElement.lang==='de-DE');await p.waitForSelector('body.ouvert');ok('changer de langue',/Raumschiff/.test(await p.innerText('#nav')));
await p.close();s.kill();[s,url]=await lancer();p=await page('fr-FR');ok('langue gardée après fermeture',await p.evaluate(()=>document.documentElement.lang)==='de-DE');await p.locator('#nav [data-p=build]').click();await p.waitForTimeout(2500);await p.screenshot({path:'/tmp/lg-build-de.png'})}
await b.close();s.kill();console.log('échecs',ko);process.exit(ko?1:0)})().catch(e=>{console.log('ARRÊT',e.message);process.exit(1)});
