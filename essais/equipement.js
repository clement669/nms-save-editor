// Optimiser, Overdrive, forme des vaisseaux et des outils, bandeau de la fenêtre : node essais/equipement.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'eq-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:"fr-FR",viewport:{width:1440,height:960}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));
await p.addInitScript(()=>{const l=[];window.dit=[];window.recevoir=m=>l.forEach(f=>f({data:m}));(window.chrome??={}).webview={postMessage:m=>dit.push(m),addEventListener:(_,f)=>l.push(f)}});
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},shot=n=>p.screenshot({path:`/tmp/q-${n}.png`}),nav=k=>p.click(`#nav [data-${k==='vaisseaux'||k==='outils'?'groupe':'p'}=${k}]`);
// technologies qui affichent un rang sans être des modules
const RANGES=new Set(Object.values(JSON.parse(fs.readFileSync(path.join(__dirname,'../ui/catalogue.json'),'utf8'))).filter(x=>x[3]==='T'&&!x[2]&&x[8]).map(x=>x[0]+' '+x[8]));
const cases=()=>p.evaluate(()=>[...document.querySelectorAll('.slot:not(.vide)')].map(x=>x.ariaLabel.replace(/, surchargée$/,''))).then(l=>l.map(x=>RANGES.has(x)?x.slice(0,-2):x)),mods=l=>{const c={};l.filter(x=>/ [CBASX]$/.test(x)).forEach(x=>{const k=x.slice(0,-2);if(k==='Module de protection thermique')return; /* même nom pour le chaud et le froid */c[k]=(c[k]||0)+1});return c};
const enreg=async()=>{await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');const t=await p.innerText('dialog');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});return t+(await p.locator('dialog[open]').count()?'\nÉCHEC '+await p.innerText('dialog'):'')};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');await shot(1);
// bandeau
ok('boutons de fenêtre visibles',await p.locator('.win:visible').count()===3);await p.click('#wmin');await p.mouse.move(600,20);await p.mouse.down();await p.mouse.up();ok('réduire et déplacer',JSON.stringify(await p.evaluate(()=>dit))==='["reduire","glisser"]');
await p.evaluate(()=>recevoir('agrandie'));ok('bouton restaurer',await p.getAttribute('#wmax','title')==='Restaurer');await p.evaluate(()=>{dit.length=0;recevoir('fermer')});ok('ferme sans question',(await p.evaluate(()=>dit+''))==='fin');
// tous les équipements
// les modules d'une corvette viennent de ses pièces : leur rang ne doit pas bouger
const nomsCV=await p.evaluate(async()=>Object.entries(await(await fetch('catalogue.json')).json()).filter(([k])=>k.startsWith('CV_')).map(x=>x[1][0])),cvs=l=>l.filter(x=>/^Module de corvette/.test(x)||nomsCV.some(n=>x.startsWith(n+' '))).sort()+'';
const N=await p.locator('#nav [data-l]').count();let vus=0;
for(let i=0;i<N;i++){const li=p.locator('#nav [data-l]').nth(i);await li.click();const nom=(await p.innerText('#titre h1')).trim(),nt=await p.locator('#tabs button').count();
 // corvette : deux familles de modules portent le même nom, et certaines s'arrêtent au rang A
 const corv=(await p.innerText('#tabs')).includes('Pièces');
 for(let j=0;j<nt;j++){await p.locator('#tabs button').nth(j).click();if(!await p.locator('[data-a=optimiser]').isVisible())continue;vus++;
  const av=await cases();if(!av.length)continue;await p.click('[data-a=optimiser]');if(!await p.locator('[data-a=revenir]').count()){console.log('  ',nom,'optimiser refusé :',await p.innerText('#msg'));continue}
  const ap=await cases(),note=await p.innerText('#alerte'),sansRang=l=>l.filter(x=>!/ [CBASX]$/.test(x)).sort()+'';
  ok(`${nom} : optimiser garde les technologies (${av.length} → ${ap.length})`,sansRang(av)===sansRang(ap)&&(corv?ap.length===av.length&&cvs(ap)===cvs(av):Object.values(mods(ap)).every(n=>n<=3)&&!ap.some(x=>/ [CBA]$/.test(x))));console.log('  ',note.replace(/\n+/g,' | ').slice(0,420));if(vus===1||nom.includes('Bâton'))await shot('opt'+vus);
  if(await p.locator('[data-a=conseiller]').count()){await p.click('[data-a=conseiller]');ok('   conseils ajoutés',(await cases()).length>ap.length)}
  await p.click('[data-a=revenir]');
  if(await p.locator('[data-a=overdrive]').count()){await p.click('[data-a=overdrive]');const o=await cases(),tech=l=>new Set(l.filter(x=>!/ [CBASX]$/.test(x)));console.log('  ',(await p.innerText('#alerte')).replace(/\n+/g,' | ').slice(0,420));
   ok(`   overdrive : ${o.length} cases, rien de bloqué, rien en double`,o.length>=ap.length&&Object.values(mods(o)).every(n=>n<=3)&&tech(o).size===o.filter(x=>!/ [CBASX]$/.test(x)).length&&[...tech(av)].every(x=>tech(o).has(x)||/décollage/i.test(x)));if(vus<4||i>N-7)await shot('od'+vus);await p.click('[data-a=revenir]')}}}
ok('équipements vus : '+vus,vus>=8);ok('aucun changement fantôme',await p.locator('#foot').isHidden());
// Overdrive enregistré sur le premier vaisseau
await nav('vaisseaux');await p.locator('#l_ship [data-l]').first().click();await p.click('[data-a=overdrive]');const od=await cases();await p.click('[data-a=appliquer]');ok('classe S',await p.locator('#titre [data-cl=S]').getAttribute('aria-pressed')==='true');
// aperçu seulement : les pièces indiquées s'affichent, la sauvegarde ne change pas
const trouverV=async f=>{const n=await p.locator('#l_ship [data-l]').count();for(let i=0;i<n;i++){await nav('vaisseaux');await p.locator('#l_ship [data-l]').nth(i).click();if(await p.locator('[data-a=modifier]').count()&&await f())return i}return -1};
await p.click('[data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});const od2=await cases();
await nav('vaisseaux');const iv=await trouverV(()=>p.locator('#hship').isHidden());
if(iv>=0){await p.click('[data-a=modifier]');if(await p.locator('#fin').count()){await p.locator('#parts .pick button',{hasText:/^Condor$/i}).first().click();await p.check('#fin');ok('aileron ajouté',/aileron/.test(await p.innerText('#names')));await p.locator('#parts [data-pi="2"]').first().click();ok('aileron gardé en changeant d’aile',await p.isChecked('#fin'))}
 await p.waitForSelector('#stage canvas',{timeout:20000});await shot('vue1');const noms=(await p.innerText('#names')).split(', réacteur')[0].trim();await p.click('#bvue');await p.waitForFunction(()=>/n’a pas changé/.test(document.getElementById('msg').textContent),null,{timeout:5000});
 ok('rien à enregistrer',await p.locator('#foot').isHidden());await nav('vaisseaux');await p.locator('#l_ship [data-l]').nth(iv).click();ok('aperçu indiqué : '+await p.innerText('#hnom'),await p.locator('#hship').isVisible()&&(await p.innerText('#hnom')).startsWith(noms.replace(' des deux côtés','').slice(0,12)));await p.waitForTimeout(600);await shot('vue2');
 await p.reload();await p.waitForSelector('body.ouvert');await nav('vaisseaux');await p.locator('#l_ship [data-l]').nth(iv).click();ok('aperçu retrouvé à la réouverture',await p.locator('#hship').isVisible());fs.rmSync(path.join(T,'apercus.json'));await p.reload();await p.waitForSelector('body.ouvert')}
// forme d'un vaisseau : chaque type possédé
await nav('vaisseaux');const ns=await p.locator('#l_ship [data-l]').count();let formes=0;
for(let i=0;i<ns;i++){await nav('vaisseaux');await p.locator('#l_ship [data-l]').nth(i).click();if(!await p.locator('[data-a=modifier]').count())continue;formes++;const cache=await p.locator('#hship').isHidden();await p.click('[data-a=modifier]');ok('aperçu seulement si les pièces sont connues',cache===/ne dit pas quelles pièces/.test(await p.innerText('#bnote')));
 ok('constructeur en modification : '+await p.innerText('#btitre'),/^Modifier/.test(await p.innerText('#btitre'))&&await p.innerText('#bgo')==='Appliquer à ce vaisseau');await p.locator('#parts [data-pi="0"]').nth(1).click();await p.locator('#parts [data-pi="1"]').nth(2).click();await p.waitForSelector('#stage canvas',{timeout:20000});if(i===0)await shot(2);await p.click('#bgo');}
const t=await enreg();console.log(t.replace(/\n+/g,' | ').slice(0,700));ok('formes enregistrées',(t.match(/Nouvelle forme/g)||[]).length===formes&&!/ÉCHEC/.test(t));
await nav('vaisseaux');await p.locator('#l_ship [data-l]').first().click();await p.waitForSelector('#hero3d canvas',{timeout:20000});await p.waitForTimeout(600);await shot(3);ok('aperçu 3D sur la page',await p.locator('#hship').isVisible());ok('Overdrive relu à l’identique',(await cases()).sort()+''===od.sort()+'');
await p.click('[data-a=modifier]');ok('pièces reprises',await p.locator('#parts [data-pi="0"]').nth(1).getAttribute('aria-pressed')==='true');await p.click('#borig');const t2=await enreg();ok('forme du numéro : '+t2.replace(/\n+/g,' | ').slice(0,300),/forme tirée du numéro/.test(t2)&&!/ÉCHEC/.test(t2));
// multi-outil
await nav('outils');const no=await p.locator('#l_tool [data-l]').count();for(let i=0;i<no;i++){await nav('outils');await p.locator('#l_tool [data-l]').nth(i).click();const n=(await p.innerText('#titre h1')).trim();await p.click('[data-a=modifier]');ok('outil : '+await p.innerText('#ktitre'),(await p.innerText('#ktitre'))==='Modifier '+n);if(i===0)await shot(4)}
// fermeture avec des changements
await nav('vaisseaux');await p.locator('#l_ship .shp').first().locator('[data-cl=C]').click();await p.evaluate(()=>{dit.length=0;recevoir('fermer')});ok('question avant de fermer',/Fermer sans enregistrer/.test(await p.innerText('dialog'))&&(await p.evaluate(()=>dit+''))==='recu');await p.click('[data-a=quitter]');ok('ferme après accord',(await p.evaluate(()=>dit+''))==='recu,fin');
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,600));await shot('err')}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
