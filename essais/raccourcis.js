// Raccourcis épinglés sur l’accueil : node essais/raccourcis.js <dossier contenant une sauvegarde> [dossier où ranger des images]
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'rac-')),D=path.join(T,'st_1');fs.mkdirSync(D);
const F=fs.readdirSync(process.argv[2]).filter(f=>/^save\d*\.hg$/.test(f)).sort((a,b)=>fs.statSync(path.join(process.argv[2],b)).mtimeMs-fs.statSync(path.join(process.argv[2],a)).mtimeMs)[0];
for(const f of[F,'mf_'+F]){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',colorScheme:'light',viewport:{width:1440,height:900}});p.setDefaultTimeout(30000);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')};p.on('pageerror',e=>ok('erreur de page',false,e.message));p.on('console',m=>m.type()==='error'&&!/409/.test(m.text())&&ok('message d’erreur',false,m.text()));
const n=q=>p.locator(q).count(),txt=q=>p.innerText(q),points=()=>p.locator('#nav button:visible:has(.pt)').evaluateAll(l=>l.map(x=>x.innerText.split('\n')[0]));
const enreg=async()=>{await p.click('[data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForSelector('#foot',{state:'hidden'})};
await p.goto(url);await p.waitForSelector('body.ouvert');
const img=process.argv[3],photo=n=>img&&p.screenshot({path:path.join(img,n+'.png')}),noms=()=>p.locator('#ac_r [data-rac] h3').allInnerTexts(),fichier=()=>JSON.parse(fs.readFileSync(path.join(T,'raccourcis.json'),'utf8'));
const tuile=t=>p.locator('#ac_r [data-rac]').filter({hasText:t}),plus=async(t,a)=>{await t.locator('[data-plus]').click();await t.locator(`[data-a=${a}]`).click()};
const accueil=async()=>{await p.click('#nav [data-p=accueil]');await p.waitForSelector('#ac_r')};
const attendre=async f=>{for(let i=0;i<50;i++){try{if(f())return true}catch{}await new Promise(r=>setTimeout(r,100))}return false};
// Au départ
ok('six raccourcis proposés',(await noms()).length===6,await noms());ok('rien n’est écrit tant qu’on n’y touche pas',!fs.existsSync(path.join(T,'raccourcis.json')));
// Épingler depuis une page, une liste et la fenêtre
await p.click('[data-groupe=personnage]');await p.click('#nav [data-p=apparence]');await p.click('#epb');ok('page épinglée',await p.locator('#epb').getAttribute('aria-pressed')==='true');
await p.click('[data-groupe=vaisseaux]');const L=p.locator('#l_ship .shp'),v0=(await L.first().locator('.nl').innerText()).split('\n')[0];await L.first().locator('[data-plus]').click();await L.first().locator('[data-a=racBasc]').click();
await L.first().locator('.nl').click();ok('vaisseau épinglé, vu sur sa page',await p.locator('#epb').getAttribute('aria-pressed')==='true');
await accueil();await p.click('[data-a=racAjouter]');await p.fill('#rq','copies');ok('la recherche filtre',await n('#rl .it')===1,await n('#rl .it'));await p.fill('#rq','');await photo('ajouter');
await p.locator('#rl [data-v^=l]').last().click();ok('le focus reste sur la ligne',await p.evaluate(()=>document.activeElement.dataset.a==='racBasc'&&document.activeElement.getAttribute('aria-pressed')==='true'));await p.locator('#rl [data-v="pmissions"]').click();await p.click('#dlg [data-a=fermer]');
ok('trois de plus, un de moins',(await noms()).length===8&&!(await noms()).includes('Missions'),await noms());ok('aucun changement à enregistrer dans la partie',await p.locator('#foot').isHidden());
// Personnaliser
await plus(tuile(v0).last(),'racPerso');ok('image du vaisseau proposée',await n('#ri [data-v=""]')===1);await p.fill('#rn','Mon <préféré>');await p.click('#ri [data-v=etoile]');await p.click('#rt [data-v=rouge]');await photo('personnaliser');await p.click('[data-a=racOk]');
const t=tuile('Mon <préféré>');ok('nom, icône et couleur appliqués',await t.count()===1&&/b53a36/.test(await t.locator('.rci').getAttribute('style'))&&(await t.innerText()).includes(v0),await t.innerText());
// Ordre : menu, puis souris
const av=await noms();await plus(p.locator('#ac_r [data-rac]').nth(1),'racAvant');ok('déplacé avant',(await noms())[0]===av[1]&&(await noms())[1]===av[0],await noms());
await t.dragTo(p.locator('#ac_r [data-rac]').first(),{targetPosition:{x:12,y:30}});ok('glissé en tête',(await noms())[0]==='Mon <préféré>',await noms());
ok('gardé sur le disque',await attendre(()=>fichier()[0].nom==='Mon <préféré>'&&fichier()[0].co==='rouge'),fs.readFileSync(path.join(T,'raccourcis.json'),'utf8'));await photo('accueil');
const ordre=await noms();await p.reload();await p.waitForSelector('body.ouvert');await p.waitForSelector('#ac_r [data-rac]');ok('même ordre après réouverture',(await noms())+''===ordre+'',await noms());
await p.locator('#ac_r [data-rac] .nl').first().click();ok('ouvre le bon vaisseau',(await txt('#titre h1')).startsWith(v0),await txt('#titre h1'));
// Le vaisseau est renommé, puis supprimé
await p.click('#titre [data-re]');await p.fill('#nam','Autre nom');await p.keyboard.press('Enter');await accueil();ok('le vrai nom suit',(await t.innerText()).includes('Autre nom'),await t.innerText());
await p.click('[data-groupe=vaisseaux]');await L.first().locator('[data-plus]').click();const sup=L.first().locator('[data-a=supprimer]');
if(await sup.count()){await sup.click();await accueil();ok('vaisseau disparu : signalé',await n('.rac.perdu')===1&&await n('.rac.perdu .nl')===0);await p.keyboard.press('Control+z');ok('revenu avec « Annuler »',await n('.rac.perdu')===0)}else{await p.keyboard.press('Escape');await accueil()}
// D'une autre partie : caché, mais gardé
const autre=[...fichier(),{l:'ship3ShipOwnership',m:'99',g:'0x1',s:'Chasseur',nom:'Ailleurs'}];fs.writeFileSync(path.join(T,'raccourcis.json'),JSON.stringify(autre));await p.reload();await p.waitForSelector('#ac_r [data-rac]');ok('autre partie : caché',!(await noms()).includes('Ailleurs'));
await plus(p.locator('#ac_r [data-rac]').last(),'racRetirer');ok('mais gardé',await attendre(()=>fichier().length===autre.length-1&&fichier().some(x=>x.nom==='Ailleurs')));
// Tout retirer, puis un fichier abîmé
while(await n('#ac_r [data-rac]'))await plus(p.locator('#ac_r [data-rac]').first(),'racRetirer');await p.waitForTimeout(300);await p.reload();await p.waitForSelector('[data-a=racAjouter]');ok('accueil vide respecté',await n('#ac_r [data-rac]')===0);
fs.writeFileSync(path.join(T,'raccourcis.json'),'[{"p":3}');await p.reload();await p.waitForSelector('#ac_r [data-rac]');ok('fichier abîmé : raccourcis de départ',(await noms()).length===6);
const refus=await p.evaluate(async()=>(await fetch('/api/raccourcis',{method:'POST',headers:{'X-Cle':location.hash.slice(1)},body:'{"liste":[{"x":"y"}]}'})).status);ok('contenu inconnu refusé',refus===409,refus);
for(const w of[1000,560]){await p.setViewportSize({width:w,height:900});ok('rien ne déborde à '+w,await p.$eval('#main',e=>e.scrollWidth<=e.clientWidth))}
await b.close();s.kill();console.log('échecs',ko);process.exit(ko?1:0)})().catch(e=>{console.log('ARRÊT',e.message);process.exit(1)});
