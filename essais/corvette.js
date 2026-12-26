// Corvette, liste des pièces et aperçu 3D : node essais/corvette.js <dossier d'une sauvegarde qui contient une corvette>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'cv-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1360,height:880}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
const L=p.locator('#nav [data-l]'),N=await L.count();let n=-1,autre=-1;for(let i=0;i<N;i++){await L.nth(i).click();if(/^Pièces/.test(await p.locator('#tabs button').last().innerText()))n=i;else autre=i}
ok('corvette trouvée',n>=0);await L.nth(n).click();await p.waitForSelector('#hero3d canvas');ok('aperçu affiché',true);
const r=await p.evaluate(()=>{const C=MESH.Corvette,x=z=>({id:'B_HAB1_C',p:[0,0,z],u:[0,1,0],a:[0,0,1],c:99}),noms=l=>assemblerCorvette(C,l).map(v=>v[0]).sort().join();
 // chaque pièce connue garde au moins un modèle, sauf l'aimant invisible ; deux habitacles voisins ouvrent un passage, deux habitacles éloignés restent fermés
 return{sans:Object.keys(C.o).filter(i=>!C.o[i][1].length),pres:noms([x(0),x(-6)]),loin:noms([x(0),x(-30)]),un:assemblerCorvette(C,[x(0)]).length}});console.log(r);
ok('modèles',r.sans.join()==='B_MAG_1X1'&&r.un>0&&r.pres!==r.loin);
await p.locator('#tabs button').last().click();const total=+(await p.locator('#tabs button').last().innerText()).match(/\d+/)[0],t=await p.evaluate(()=>[...document.querySelectorAll('#corv li')].reduce((s,x)=>s+(+x.querySelector('b')?.textContent.slice(2)||1),0));ok('toutes les pièces listées',total>0&&t===total);
ok('rien à enregistrer',await p.locator('#foot').isHidden());
await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.setViewportSize({width:1360,height:880});
if(autre>=0){await L.nth(autre).click();ok('onglet absent ailleurs',await p.locator('#corv').isHidden())}
await L.nth(0).click();await L.nth(1).click();await p.waitForTimeout(800);await L.nth(n).click();await p.waitForSelector('#hero3d canvas');ok('retour sur la corvette',true);
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500))}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
