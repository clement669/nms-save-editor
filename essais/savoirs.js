// Connaissances dans l'interface : node essais/savoirs.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'av-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:880}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},poser=async(q,v)=>{await p.fill(q,String(v));await p.press(q,'Tab')};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=savoirs]');await p.waitForSelector('.sav button');
const n=async k=>(await p.innerText(`[data-sk=${k}] small`)).match(/[\d\s]+/g).map(x=>+x.replace(/\s/g,''));
ok('cinq onglets',await p.locator('[data-sk]').count()===5);ok('rien à enregistrer',await p.locator('#foot').isHidden());
const [a]=await n('t'),l=p.locator('.sav button').first(),av=await l.getAttribute('aria-pressed');await l.click();ok('basculer',Math.abs((await n('t'))[0]-a)===1);await p.locator('.sav button').first().click();ok('revenir au départ : rien à enregistrer',/Rien/.test(await p.innerText('#cnt')));
await p.screenshot({path:'/tmp/sav-t.png'});
for(const k of['p','r','m']){await p.click(`[data-sk=${k}]`);await p.selectOption('#svf',{index:1});await p.screenshot({path:`/tmp/sav-${k}.png`});ok('liste '+k,await p.locator('.sav button').count()===200)}
await p.fill('#qs','amitie');ok('recherche sans accent',await p.locator('.sav button').count()<20);await p.fill('#qs','zzzz');ok('aucun résultat',/Aucun résultat/.test(await p.innerText('#sv_l')));
await p.click('[data-sk=r]');for(let i=0;i<2;i++)await p.locator('.sav button').nth(i).click();
await p.click('[data-sk=t]');await p.click('[data-sk=p]');await p.locator('.sav button[aria-pressed=true]').first().click();await p.check('#svm2');ok('seulement ce qui manque',await p.locator('.sav button[aria-pressed=true]').count()===0);const m=await p.locator('.sav button').count();
await p.locator('[data-a=stout]').click();const [x,y]=await n('p');ok('tout apprendre',x===y&&m>0);
await p.click('[data-sk=g]');await p.locator('[data-gl]').nth(3).click();ok('glyphe',(await n('g'))[0]===15);await p.screenshot({path:'/tmp/sav-g.png'});
await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.click('[data-a=revoir]');await p.waitForSelector('[data-a=ecrire]');const t=await p.innerText('dialog');console.log(t.slice(0,500));ok('résumé',/Recettes/.test(t)&&/Glyphes : 16 → 15/.test(t));await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});
await p.reload();await p.waitForSelector('body.ouvert');await p.click('#nav [data-p=savoirs]');await p.waitForSelector('[data-sk=g]');ok('relu après enregistrement',(await n('g'))[0]===15);
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500))}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
