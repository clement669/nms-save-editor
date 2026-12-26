// Jeu ouvert : refus, interrupteur, enregistrement et restauration depuis l'écran titre. Un faux « NMS » tient lieu de jeu : node essais/jeu.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'jeu-')),D=path.join(T,'st_1'),C=path.join(T,'d','copies');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const F=path.join(D,'save5.hg'),lire=()=>fs.readFileSync(F),nms=path.join(T,'NMS');fs.copyFileSync('/bin/sleep',nms);fs.chmodSync(nms,0o755);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log(v?'ok':'KO',n)};let faux=spawn(nms,['600']);const fermerJeu=()=>new Promise(r=>{faux.on('exit',r);faux.kill()});
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',C,'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({reducedMotion:'reduce',viewport:{width:1360,height:880},locale:'fr-FR'}),E=[];await require('./menu')(p);p.setDefaultTimeout(9000);p.on('pageerror',e=>E.push(e.message));
const[base,cle]=url.split('/#'),api=(u,c)=>fetch(base+'/api/'+u,{method:c?'POST':'GET',headers:{'X-Cle':cle},...(c?{body:JSON.stringify(c)}:{})}).then(async r=>[r.status,await r.json()]);
try{
await p.goto(url);await p.waitForSelector('body.ouvert');ok('bandeau affiché, interrupteur éteint',await p.locator('#jeu').isVisible()&&!await p.isChecked('#jlibre'));
const[,l]=await api('parties'),id=l.parties[0].id,emp=(await api('partie/'+id))[1].empreinte,av=lire();
for(const[n,c]of[['sans confirmation',{}],['confirmation sans autorisation',{ecranTitre:true}]]){const r=await api('partie/'+id,{empreinte:emp,changements:[],...c});ok('refus '+n,r[0]===409&&lire().equals(av))}
await p.click('#nav [data-groupe=vaisseaux]');await p.locator('#l_ship .shp').first().locator('[data-cl=C]').click();await p.click('[data-a=revoir]');await p.waitForSelector('dialog .note.non');
ok('fenêtre : pas d’enregistrement possible',await p.locator('dialog [data-a=ecrire]').count()===0);
await p.check('#dlibre');await p.waitForSelector('dialog [data-a=ecrire]');ok('fenêtre : avertissement et confirmation',/écran titre/.test(await p.innerText('dialog .note.non'))&&/écran titre/.test(await p.innerText('dialog [data-a=ecrire]'))&&await p.isChecked('#jlibre'));await p.screenshot({path:'/tmp/jeu.png'});
ok('serveur : refus sans confirmation de la page',(await api('partie/'+id,{empreinte:emp,changements:[]}))[0]===409);
await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open);ok('enregistré, jeu ouvert',!lire().equals(av)&&/Charge maintenant/.test(await p.innerText('#msg'))&&fs.readdirSync(C).length===1&&fs.readFileSync(path.join(C,fs.readdirSync(C)[0],'save5.hg')).equals(av));
const r=await api('partie/'+id,{empreinte:emp,changements:[],ecranTitre:true});ok('refus si le fichier a changé, même autorisé',r[0]===409&&/modifié/.test(r[1].erreur));
await p.click('#btreg');await p.click('#regm [data-p=copies]');await p.locator('[data-cop]').first().click();await p.waitForSelector('dialog [data-ok]');await p.uncheck('#dlibre');await p.waitForSelector('dialog [data-ok]:disabled');await p.check('#dlibre');await p.waitForSelector('dialog [data-ok]:not([disabled])');await p.click('dialog [data-ok]');await p.waitForFunction(()=>!document.getElementById('dlg').open);ok('copie restaurée, jeu ouvert',lire().equals(av));
await p.reload();await p.waitForSelector('body.ouvert');ok('choix gardé',await p.isChecked('#jlibre'));
await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.uncheck('#jlibre');await p.waitForFunction(()=>/Ferme-le/.test(document.getElementById('jeu').textContent));ok('interrupteur éteint',(await api('partie/'+id,{empreinte:emp,changements:[],ecranTitre:true}))[0]===409&&!fs.existsSync(path.join(T,'d','jeu-ouvert.txt')));
await p.check('#jlibre');await fermerJeu();await p.reload();await p.waitForSelector('body.ouvert');ok('jeu fermé : plus de bandeau',await p.locator('#jeu').isHidden());
await p.click('#nav [data-groupe=vaisseaux]');await p.locator('#l_ship .shp').first().locator('[data-cl=C]').click();await p.click('[data-a=revoir]');await p.waitForSelector('dialog [data-a=ecrire]');ok('jeu fermé : fenêtre habituelle',await p.locator('dialog .note.non').count()===0);
}catch(e){ko++;console.log('ARRÊT',e.message)}
console.log('erreurs page',E,'\néchecs',ko+E.length);faux.kill();s.kill();await b.close();process.exit(ko+E.length?1:0)})();
