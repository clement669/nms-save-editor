// Menu, coffres en onglets, recherche, en-tête : node essais/navigation.js <dossier contenant une sauvegarde>
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'nav-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1366,height:768}});p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')};p.on('pageerror',e=>ok('erreur de page',false,e.message));
const n=q=>p.locator(q).count(),vis=q=>p.locator(q+':visible').count(),ouverts=()=>p.locator('.grp.ouv').evaluateAll(l=>l.map(x=>x.dataset.grp).join()),titre=()=>p.innerText('main:visible h1');
await p.goto(url);await p.waitForSelector('body.ouvert');
ok('tout replié au départ',await ouverts()==='');ok('onze lignes au plus',await vis('#nav button:not(.liensx *)')<=11,await vis('#nav button'));
ok('aucun défilement du menu',await p.$eval('#nav',e=>e.scrollHeight<=e.clientHeight));ok('aucun groupe signalé sur l’accueil',await n('#nav .ici')===0);
await p.click('[data-groupe=outils]');ok('un groupe ouvert',await ouverts()==='outils'&&await p.locator('#p_outils').isVisible());
await p.click('[data-groupe=personnage]');ok('le précédent se referme',await ouverts()==='personnage'&&await p.locator('#p_avoir').isVisible());
await p.click('[data-groupe=personnage]');ok('deuxième clic : replié, même page',await ouverts()===''&&await p.locator('#p_avoir').isVisible());
await p.keyboard.press('Enter');ok('au clavier',await ouverts()==='personnage');
for(const g of await p.locator('[data-groupe]').evaluateAll(l=>l.map(x=>x.dataset.groupe))){await p.click(`[data-groupe=${g}]`);ok('groupe '+g,await vis('#nav [aria-current]')===1,await vis('#nav [aria-current]'))}
await p.click('[data-groupe=coffres]');const c=await n('#coffres button');ok('coffres en onglets',c>=10&&await vis('#coffres button')===c&&await vis('#nav .sub')===0,c);
await p.locator('#coffres button').nth(3).click();const t=await titre();await p.click('#info');ok('monnaies depuis le bandeau du haut',await p.locator('#p_avoir').isVisible());
await p.click('[data-groupe=coffres]');ok('dernier coffre retrouvé',await titre()===t);
// Recherche
await p.keyboard.press('Control+k');await p.keyboard.type('glyphes');ok('page trouvée par ce qu’on y règle',await n('#respg [data-p=savoirs]')===1&&await n('#reso .hint')===0);await p.click('#respg [data-p=savoirs]');ok('page ouverte',await p.locator('#p_savoirs').isVisible()&&await ouverts()==='personnage');
await p.keyboard.press('Control+k');await p.keyboard.type('coffre 3');ok('coffre trouvé',await n('#respg [data-l]')>=1);
// Déplacer une case vers un lieu replié
await p.locator('#nav [data-l]').first().click();await p.locator('#tabs button').first().click();const src=p.locator('.slot:not(.vide)').first();
if(await src.count()){const plein=await n('.slot:not(.vide)');const a=await src.boundingBox(),g=await p.locator('[data-groupe=coffres]').boundingBox();
 await p.mouse.move(a.x+20,a.y+20);await p.mouse.down();await p.mouse.move(a.x+40,a.y+30,{steps:3});await p.mouse.move(g.x+40,g.y+15,{steps:5});await p.waitForTimeout(600);await p.mouse.move(g.x+42,g.y+16);
 ok('le groupe s’ouvre pendant le déplacement',await ouverts()==='coffres');const z=await p.locator('[data-grp=coffres] [data-l]').nth(1).boundingBox();await p.mouse.move(z.x+40,z.y+12,{steps:4});await p.mouse.up();await p.waitForTimeout(300);
 ok('objet parti dans le coffre',await n('.slot:not(.vide)')===plein-1,[plein,await n('.slot:not(.vide)')]);ok('menu replié ensuite',await ouverts()==='');await p.click('[data-a=annuler]')}
// Créer une corvette
await p.click('[data-groupe=vaisseaux]');ok('création en tête de page et dans le menu',await n('#nav [data-a=corvetteNeuve]')===1&&(await p.locator('#l_ship > *').first().locator('[data-a=corvetteNeuve]').count())===1);
await p.click('#nav [data-p=build]');ok('corvette proposée au constructeur',await p.locator('#types [data-a=corvetteNeuve]').isVisible());
await p.click('#nav [data-a=corvetteNeuve]');await p.waitForFunction(()=>!document.getElementById('p_atelier').hidden||/places/.test(document.getElementById('msg').textContent));ok('atelier ouvert, ou places prises expliqué',await p.locator('#p_atelier').isVisible()||/places/.test(await p.innerText('#msg')));
// Paramètres et mise à jour
if(await p.locator('#foot [data-a=annuler]').isVisible())await p.click('#foot [data-a=annuler]');
await p.click('#btreg');ok('paramètres',await p.locator('#regm #lg').isVisible());await p.keyboard.press('Escape');ok('Échap referme',!await p.locator('#regm').isVisible());
await p.route('**/api/version',r=>r.fulfill({json:{actuelle:'1.0.0',derniere:'9.9.9',nouvelle:true,taille:5e7,notes:'Essai'}}));await p.reload();await p.waitForSelector('#btmaj.neuf');
ok('mise à jour en évidence',/9\.9\.9/.test(await p.innerText('#msg'))&&/Mise à jour/.test(await p.innerText('#btmaj')));await p.click('#btmaj');ok('page de version',await p.locator('[data-a=installerMaj]').isVisible());
await b.close();s.kill();console.log('échecs',ko);process.exit(ko?1:0)})().catch(e=>{console.log('ARRÊT',e.message);process.exit(1)});
