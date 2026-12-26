// Essai d'une vraie mise à jour, avec un faux GitHub local.
// node essais/maj.js <dossier de la version de départ> <dossier de la version suivante> <dossier contenant la sauvegarde>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),crypto=require('crypto'),{spawn,execFileSync}=require('child_process');
(async()=>{
const [,,avant,apres,sauve]=process.argv,T=fs.mkdtempSync(path.join(os.tmpdir(),'maj-')),A=path.join(T,'app'),N=path.join(T,'neuf'),D=path.join(T,'st_1'),exe=fs.existsSync(avant+'/EditeurSauvegardeNMS.exe')?'EditeurSauvegardeNMS.exe':'EditeurSauvegardeNMS';
fs.cpSync(avant,A,{recursive:true});fs.mkdirSync(D);fs.mkdirSync(N+'/donnees',{recursive:true});for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(sauve,f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
fs.copyFileSync(path.join(apres,exe),N+'/EditeurSauvegardeNMS.exe');for(const f of fs.readdirSync(apres+'/donnees'))fs.copyFileSync(path.join(apres,'donnees',f),path.join(N,'donnees',f));fs.writeFileSync(N+'/LISEZMOI.md','version suivante');fs.writeFileSync(N+'/intrus.txt','x');fs.writeFileSync(T+'/dehors.txt','x');
execFileSync('zip',['-q','-0','-r',path.join(T,'a.zip'),'.'],{cwd:N});execFileSync('zip',['-q',path.join(T,'a.zip'),'../dehors.txt'],{cwd:N});
const zip=fs.readFileSync(T+'/a.zip'),bon='sha256:'+crypto.createHash('sha256').update(zip).digest('hex'),R='/clement669/nms-save-editor/releases';let mode='rien',vus=[];
const g=http.createServer((q,r)=>{vus.push(q.url+' '+q.headers['user-agent']);const base='http://127.0.0.1:'+g.address().port;
  if(q.url==='/repos/clement669/nms-save-editor/releases/latest'){if(mode==='rien'){r.statusCode=404;return r.end('{}')}
    return r.end(JSON.stringify({tag_name:mode==='vieux'?'v0.0.1':'v9.9.9',body:'## Nouveautés\n- Une <b>belle</b> chose',assets:[{name:'x.zip',size:zip.length,digest:mode==='faux'?'sha256:'+'0'.repeat(64):bon,browser_download_url:(mode==='ailleurs'?'http://127.0.0.1:1':base)+R.replace('/repos','')+'/download/v9.9.9/x.zip'}]}))}
  if(q.url===R+'/download/v9.9.9/x.zip')return r.end(mode==='coupe'?zip.subarray(0,1000):zip);r.statusCode=404;r.end()});
await new Promise(r=>g.listen(0,'127.0.0.1',r));
const s=spawn(path.join(A,exe),['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre'],{env:{...process.env,EDITEUR_ESSAI_MAJ:'http://127.0.0.1:'+g.address().port}}),url=await new Promise(r=>s.stdout.once('data',d=>r(String(d).trim())));
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)},h=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),etat=()=>['LISEZMOI.md',exe,...fs.readdirSync(A+'/donnees').map(f=>'donnees/'+f)].filter(f=>fs.existsSync(path.join(A,f))).map(f=>f+h(path.join(A,f))).join();
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:"fr-FR",viewport:{width:1440,height:960}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));
try{
await p.goto(url);await p.waitForSelector('body.ouvert');await p.click('#btmaj');await p.waitForSelector('text=est à jour');ok('rien de publié : à jour',true);
const init=etat(),chercher=async m=>{mode=m;const b=p.locator('[data-a=chercherMaj]');if(await b.count())await b.click();else{await p.reload();await p.waitForSelector('body.ouvert');await p.click('#btmaj')}await p.waitForFunction(()=>!/Recherche en cours/.test(document.getElementById('vers_c').textContent))};
await chercher('vieux');ok('version plus ancienne ignorée',await p.locator('[data-a=installerMaj]').count()===0);
await chercher('ailleurs');ok('adresse étrangère ignorée',await p.locator('[data-a=installerMaj]').count()===0);
for(const m of['faux','coupe']){await chercher('bonne');mode=m;await p.click('[data-a=installerMaj]');await p.waitForSelector('text=Recherche impossible');ok('refus '+m+' : '+(await p.innerText('#vers_c p')),etat()===init)}
await chercher('bonne');ok('proposée en haut',/9\.9\.9/.test(await p.getAttribute('#btmaj','title')));ok('notes sans balises actives',(await p.innerText('.notes')).includes('<b>belle</b>'));await p.screenshot({path:'/tmp/e-20.png'});
await p.click('#nav [data-groupe=vaisseaux]');await p.locator('#l_ship [data-cl=C]').first().click();await p.click('#btmaj');await p.click('[data-a=installerMaj]');ok('attend si des changements restent',/Enregistre ou annule/.test(await p.innerText('#msg')));await p.click('[data-a=annuler]');
const t=Date.now();await p.click('[data-a=installerMaj]');await p.waitForEvent('framenavigated',{timeout:60000});await p.waitForSelector('body.ouvert',{timeout:30000});await p.click('#btmaj');await p.waitForSelector('text=est à jour');
ok(`installée et rechargée en ${((Date.now()-t)/1000).toFixed(1)} s`,/version 9\.9\.9/.test(await p.innerText('#vers_c')));ok('application remplacée',h(path.join(A,exe))===h(path.join(apres,exe))&&fs.readFileSync(A+'/LISEZMOI.md','utf8')==='version suivante');
ok('rien écrit d’autre',!fs.existsSync(A+'/intrus.txt')&&!fs.existsSync(A+'/nouvelle-version'));await p.waitForTimeout(2500);ok('anciens fichiers effacés',!fs.readdirSync(A,{recursive:true}).some(f=>String(f).endsWith('.ancien')));
ok('sauvegarde intacte',h(D+'/save5.hg')===h(path.join(sauve,'save5.hg')));ok('rien de personnel envoyé',vus.every(v=>/^\/(repos\/)?clement669\/nms-save-editor\/releases\S* EditeurSauvegardeNMS\/[\d.]+$/.test(v)));
await b.close();await new Promise(r=>setTimeout(r,28000));let mort=false;try{await fetch(url)}catch{mort=true}ok('la nouvelle version s’arrête avec la fenêtre',mort);
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,400));await p.screenshot({path:'/tmp/e-err.png'}).catch(()=>{})}
console.log('erreurs page',err);console.log('échecs',ko);await b.close();s.kill();g.close();fs.rmSync(T,{recursive:true,force:true})})();
