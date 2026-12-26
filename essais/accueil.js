// Page d'accueil, listes, annuler et rétablir, copies de sécurité, thème : node essais/accueil.js <dossier contenant une sauvegarde>
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'acc-')),D=path.join(T,'st_1');fs.mkdirSync(D);
const F=fs.readdirSync(process.argv[2]).filter(f=>/^save\d*\.hg$/.test(f)).sort((a,b)=>fs.statSync(path.join(process.argv[2],b)).mtimeMs-fs.statSync(path.join(process.argv[2],a)).mtimeMs)[0];
for(const f of[F,'mf_'+F]){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',colorScheme:'light',viewport:{width:1440,height:900}});p.setDefaultTimeout(30000);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')};p.on('pageerror',e=>ok('erreur de page',false,e.message));p.on('console',m=>m.type()==='error'&&ok('message d’erreur',false,m.text()));
const n=q=>p.locator(q).count(),txt=q=>p.innerText(q),points=()=>p.locator('#nav button:visible:has(.pt)').evaluateAll(l=>l.map(x=>x.innerText.split('\n')[0]));
const enreg=async()=>{await p.click('[data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForSelector('#foot',{state:'hidden'})};
await p.goto(url);await p.waitForSelector('body.ouvert');
// Accueil
ok('l’éditeur s’ouvre sur l’accueil',await p.locator('#p_accueil').isVisible()&&await n('#nav [data-p=accueil][aria-current]')===1);
await p.waitForSelector('#ac_v3 canvas,#ac_v3 .fixe');await p.waitForSelector('#ac_p3 canvas,#ac_p3 .fixe');await p.waitForSelector('#ac_o3 img,#ac_o3 svg');ok('vaisseau, personnage et outil affichés',true);
ok('trois monnaies',await n('#ac_m [data-mon]')===3);ok('rien ne déborde',await p.$eval('#main',e=>e.scrollWidth<=e.clientWidth));
const nom=await txt('#ac_vl h2');await p.locator('#ac_vl').click({position:{x:200,y:8}});ok('la légende entière ouvre le vaisseau',await p.locator('#p_lieu').isVisible()&&nom.includes((await txt('#titre h1')).split('\n')[0]),nom);
await p.click('#nav [data-p=accueil]');await p.click('#ac_m [data-mon=nanites]');ok('monnaie : page et champ',await p.evaluate(()=>document.activeElement.id)==='m_nanites');
await p.click('#nav [data-p=accueil]');await p.click('#ac_pl');ok('personnage : apparence',await p.locator('#p_apparence').isVisible());
// Listes
await p.click('[data-groupe=vaisseaux]');const L=p.locator('#l_ship .shp'),nb=await L.count();ok('renommer et supprimer sont rangés',await n('#l_ship [data-re]:visible')===0);
await L.first().locator('[data-plus]').click();ok('menu « … » ouvert',await n('.pm:visible')===1);if(nb>1){await L.last().locator('[data-plus]').click();ok('un seul menu à la fois',await n('.pm:visible')===1)}
await p.keyboard.press('Escape');ok('Échap le referme et rend le focus',await n('.pm:visible')===0&&await p.evaluate(()=>document.activeElement.matches('[data-plus]')));
await L.first().click({position:{x:400,y:10}});ok('un clic sur la ligne l’ouvre',await p.locator('#p_lieu').isVisible());
// Changements : nombre, points, annuler, rétablir
await p.click('[data-groupe=vaisseaux]');await L.first().locator('[data-plus]').click();await L.first().locator('[data-re]').click();await p.fill('#nam','Vaisseau d’essai');await p.keyboard.press('Enter');
ok('un changement compté',/^1 changement non enregistré$/.test(await txt('#cnt')),await txt('#cnt'));ok('un point sur le vaisseau',(await points())+''==='Vaisseau d’essai'||(await points()).length===1,await points());
await p.click('[data-groupe=personnage]');ok('groupe replié : le point remonte',(await points()).length===1,await points());
await p.keyboard.press('Control+z');ok('tout annulé : rétablir reste possible',await p.locator('#foot [data-a=retablir]').isEnabled()&&await p.locator('#foot [data-a=annuler]').isDisabled()&&await p.locator('#foot .go').isDisabled()&&(await points()).length===0);
await p.keyboard.press('Control+y');ok('rétabli',/^1 /.test(await txt('#cnt')));await p.click('#foot [data-a=annuler]');await p.keyboard.press('Control+Shift+Z');ok('rétabli par Ctrl+Maj+Z',/^1 /.test(await txt('#cnt')));
await p.click('#foot [data-a=annuler]');await p.fill('#m_unites','12345');await p.keyboard.press('Enter');ok('un nouveau changement vide « Rétablir »',await p.locator('#foot [data-a=retablir]').isDisabled());ok('point sur les monnaies',(await points())+''==='Monnaies et réputation',await points());
// Copies
if(nb>1){await p.click('[data-groupe=vaisseaux]');await p.locator('#l_ship [data-plus]').first().click();const x=p.locator('#l_ship .pm:visible [data-a=supprimer]');if(await x.count())await x.click();else await p.keyboard.press('Escape')}
await enreg();await p.click('#btcop');await p.waitForSelector('#l_cop .res-c p');const c=await txt('#l_cop');ok('la copie dit ce qui change',/12\s?345 →/.test(c)&&/Si tu la restaures/.test(c),c);
ok('les vaisseaux perdus reviendraient',await n('#l_ship .shp')===nb||/reviendraient/.test(c),c);
await p.locator('[data-cop]').first().click();await p.locator('[data-ok]').click();await p.waitForSelector('#dlg',{state:'hidden'});await p.click('#btcop');await p.waitForFunction(()=>document.querySelectorAll('#l_cop .res-c p').length>1);ok('copie identique signalée',/Mêmes monnaies/.test(await txt('#l_cop')),await txt('#l_cop'));
// Thème
const fond=()=>p.$eval('#main',e=>getComputedStyle(e).backgroundColor),clair=await fond();await p.click('#btreg');await p.click('[data-th=sombre]');const sombre=await fond();ok('thème sombre',sombre!==clair);
await p.reload();await p.waitForSelector('body.ouvert');ok('thème gardé',await fond()===sombre);await p.click('#btreg');await p.click('[data-th=auto]');ok('automatique : celui du système',await fond()===clair);
await b.close();s.kill();console.log('échecs',ko);process.exit(ko?1:0)})().catch(e=>{console.log('ARRÊT',e.message);process.exit(1)});
