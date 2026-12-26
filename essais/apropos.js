// Page « À propos » : node essais/apropos.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'ap-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),c=await b.newContext({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:880},permissions:['clipboard-read','clipboard-write']}),p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(15000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
const ouvrir=async()=>{await p.click('#btreg');await p.click('#regm [data-p=apropos]');await p.waitForSelector('#apr_c .liens')};
try{
const version=/<Version>([^<]+)/.exec(fs.readFileSync(path.join(__dirname,'../Editeur.csproj'),'utf8'))[1];
await p.goto(url);await p.waitForSelector('body.ouvert');await ouvrir();const t=await p.innerText('#apr_c');
ok('version',t.includes('Starwright '+version));ok('auteur et moteur',t.includes('Créé par Clément Gagnot (clement669), avec le moteur open source de NMSE, de vectorcmdr.'));
ok('phrases choisies',t.includes('Testé avec la version 7.16 de No Man’s Sky. Code relu et retesté conjointement par le développeur lui-même ainsi que par l’IA Claude (Opus 5.6) en complément.')&&t.includes('Une copie de ta sauvegarde est faite avant chaque enregistrement. Comme tout logiciel libre, il est fourni sans garantie.'));
ok('non officiel',/sans lien avec Hello Games/.test(t));ok('textes propres',!/undefined|NaN|\$\{/.test(t));
const l=await p.locator('#apr_c a').evaluateAll(a=>a.map(x=>[x.href,x.target,x.rel]));
ok('liens',l.length===8&&l.every(x=>x[0].startsWith('https://github.com/')&&x[1]==='_blank'&&x[2]==='noopener')&&l.some(x=>x[0].endsWith('/README.fr.md')));
await p.click('[data-a=copierVersion]');await p.waitForTimeout(200);ok('version copiée',(await p.evaluate(()=>navigator.clipboard.readText()))===`Starwright ${version}, No Man's Sky 7.16`);
await p.screenshot({path:'/tmp/apropos.png'});await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.getElementById('main').scrollWidth<=document.getElementById('main').clientWidth));await p.screenshot({path:'/tmp/apropos2.png'});await p.setViewportSize({width:1360,height:880});
await p.click('#nav [data-p=cherche]');await p.fill('#qo','licence');ok('page trouvée par la recherche',/À propos/.test(await p.innerText('#respg')));
await p.click('#btreg');await Promise.all([p.waitForNavigation().catch(()=>{}),p.selectOption('#lg','en-GB')]);await p.waitForSelector('body.ouvert');await ouvrir();
ok('mode d’emploi anglais',await p.locator('#apr_c a[href$="/README.md"]').count()===1);
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,600))}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
