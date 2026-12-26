// Vaisseaux ajoutés à la collection : node essais/vaisseaux.js <dossier contenant une sauvegarde, avec au moins trois places de vaisseau libres>
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'vai-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1366,height:850}});p.setDefaultTimeout(20000);
// L'état de la partie est privé : l'essai le rend lisible, sans toucher au fichier servi
await p.route('**/app.js',async r=>{const x=await r.fetch();await r.fulfill({response:x,body:(await x.text()).replace('demarrer();chercherMaj();','window.Essai={get S(){return S},modifs,aller};demarrer();chercherMaj();')})});await require('./menu')(p);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')},shot=n=>p.screenshot({path:`/tmp/vai-${n}.png`});
p.on('pageerror',e=>ok('erreur de page',false,e.message));p.on('console',m=>m.type()==='error'&&ok('message d’erreur',false,m.text()));
try{
await p.goto(url);await p.waitForSelector('body.ouvert');const places=()=>p.evaluate(()=>Essai.S.libresV.length),n0=await p.evaluate(()=>Essai.S.L.filter(l=>l.k==='ship').length),l0=await places();if(l0<3)throw Error('trois places libres sont nécessaires');
const page=()=>p.evaluate(()=>Essai.aller('build')),vue=()=>p.waitForSelector('#stage canvas'),dernier=()=>p.evaluate(()=>{const l=Essai.S.L.filter(l=>l.k==='ship'&&l.creation).at(-1);return l&&{sous:l.sous,c:l.c,g:l.mod.graine,spectre:!!l.spectre,st:l.st,look:l.look?.pieces,tech:l.inv[0].a.filter(Boolean).map(x=>x.id),cats:l.inv[0].cats}});
// Le choix : collection d'abord, pièces, ou vaisseau existant
await page();await vue();ok('collection proposée d’abord',await p.locator('[data-bm=neuf]').getAttribute('aria-pressed')==='true'&&await p.locator('#dest').isHidden()&&await p.locator('#sname').isVisible());await shot('collection');
await p.click('[data-bm=pieces]');ok('pièces : une destination',await p.locator('#dest').isVisible()&&/4 pièces/.test(await p.innerText('#bgo'))&&await p.locator('#dest option').count()>1);await shot('pieces');
await p.click('[data-a=envoyer]');ok('quatre pièces envoyées',await p.evaluate(()=>Essai.modifs().ordres.length===1&&Essai.modifs().ordres[0].objets.filter(o=>o.id).length===4));await p.keyboard.press('Control+z');
// Le Spectre : forme connue, donc aperçu sur sa page
await page();await p.click('[data-ty=Alien]');await vue();ok('vivant : pas de pièces détachées',await p.locator('[data-bm=pieces]').isDisabled());await shot('vivant');
await p.click('[data-bv=spectre]');await p.waitForFunction(()=>MESH.Spectre);await shot('spectre');await p.click('[data-a=creerVaisseau]');let v=await dernier();
ok('Spectre créé',v.spectre&&v.sous==='Vaisseau vivant'&&v.c==='S',v);await p.click('[data-groupe=vaisseaux]');await p.locator('#l_ship [data-l]:visible').last().click();await p.waitForSelector('#hero3d canvas');await shot('spectre-page');await p.keyboard.press('Control+z');ok('annulé',await places()===l0);
// Un vaisseau vivant, un calmar et un chasseur
await page();await p.click('[data-ty=Alien]');await p.click('[data-bv=vivant]');await p.fill('#bgr','ABC123');await p.keyboard.press('Tab');await p.fill('#sname','Essai vivant');await p.click('[data-a=creerVaisseau]');v=await dernier();
ok('vivant créé',v.sous==='Vaisseau vivant'&&!v.spectre&&v.g==='0xABC123'&&v.tech.length===6&&v.tech.every(x=>/_ALIEN$/.test(x))&&v.st.SHIP_DAMAGE===75,v);
await page();await p.click('[data-ty=Royal]');await vue();await shot('royal');await p.click('[data-bv=calmar]');await p.locator('[data-bg]').nth(3).click();await p.waitForTimeout(500);await shot('calmar');const g=await p.locator('[data-bg]').nth(3).getAttribute('data-bg');await p.fill('#sname','Essai calmar');await p.click('[data-a=creerVaisseau]');v=await dernier();
ok('calmar créé',v.sous==='Exotique'&&v.g===g&&v.tech.length===5&&v.st.SHIP_SHIELD===90,v);
await page();await p.click('[data-ty=Scientific]');await vue();await p.click('[data-a=hasard]');await p.click('[data-co=A]');await p.fill('#sname','Essai explorateur');await p.click('[data-a=creerVaisseau]');const e=await dernier();
ok('explorateur créé',e.sous==='Explorateur'&&e.c==='A'&&e.look.length===3&&/^SCIEN_L_/.test(e.look[1])&&e.look[2].startsWith('SCIEN_R_'),e);
await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');const t=await p.innerText('dialog');ok('résumé lisible',(t.match(/Nouveau vaisseau ajouté/g)||[]).length===3,t);await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open);
// Relus dans le fichier
const r=await p.evaluate(()=>Essai.S.L.filter(l=>l.k==='ship'&&/^Essai /.test(l.nom)).map(l=>({nom:l.nom,sous:l.sous,c:l.c,g:l.mod.graine,look:l.look?.pieces,st:l.st,tech:l.inv[0].a.filter(Boolean).length,on:l.inv.map(v=>v.on.filter(Boolean).length)})));
ok('trois vaisseaux relus',r.length===3&&await places()===l0-3&&await p.evaluate(()=>Essai.S.L.filter(l=>l.k==='ship').length)===n0+3,r);
ok('relus à l’identique',r[0]?.g==='0xABC123'&&r[0].tech===6&&r[1]?.g===g&&r[2]?.look+''===e.look+''&&r[2].c==='A'&&r.every(x=>x.on+''==='60,120'),r);
if(l0===3){await page();ok('collection pleine : pièces proposées',await p.locator('[data-bm=neuf]').isDisabled()&&await p.locator('[data-bm=pieces]').getAttribute('aria-pressed')==='true');await p.click('[data-ty=Royal]');ok('collection pleine : exotique refusé, et expliqué',await p.locator('#bgo').isDisabled()&&/12 places/.test(await p.innerText('#bnote')));await shot('plein')}
await p.click('[data-groupe=vaisseaux]');await p.waitForFunction(()=>{const v=[...document.querySelectorAll('#l_ship .vig')];return v.length&&v.every(x=>x.querySelector('img,svg'))});ok('aperçus « Exemple » dans la liste',await p.locator('#l_ship .vig small').count()>=2);await p.locator('#l_ship .shp').last().scrollIntoViewIfNeeded();await shot('liste');
}catch(e){ok('essai interrompu',false,e.message)}
console.log(ko?ko+' échec(s)':'tout est bon');await b.close();s.kill();fs.rmSync(T,{recursive:true});process.exit(ko?1:0)})()
