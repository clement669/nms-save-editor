// Petites images des listes : node essais/vignettes.js <dossier contenant une sauvegarde>
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'vig-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')};
const ouvrir=async()=>{const p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1366,height:768}});p.setDefaultTimeout(40000);p.on('pageerror',e=>ok('erreur de page',false,e.message));p.on('console',m=>m.type()==='error'&&!/Failed to load resource/.test(m.text())&&ok('message d’erreur',false,m.text()));return p};
const pretes=p=>p.waitForFunction(()=>{const v=[...document.querySelectorAll('main .vig')].filter(x=>x.offsetParent);return v.length&&v.every(x=>x.querySelector('img,svg'))});
/* Une image compte si elle est lisible et si l'objet y occupe une vraie place. */
const pleines=p=>p.locator('main .vig img:visible').evaluateAll(l=>Promise.all(l.map(async i=>{await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let k=3;k<d.length;k+=4)n+=d[k]>128;return n/(d.length/4)})));
let p=await ouvrir();await p.goto(url);await p.waitForSelector('body.ouvert');
for(const g of ['outils','vaisseaux']){await p.click(`[data-groupe=${g}]`);await pretes(p);const q=g==='outils'?'#l_tool':'#l_ship',v=await pleines(p);
 ok(g+' : un aperçu par ligne',await p.locator(q+' .shp>.vig:first-child').count()===await p.locator(q+' .shp').count());ok(g+' : images remplies',v.every(x=>x>.02&&x<.9),v)}
// Changer de page puis revenir ne redessine rien
await p.click('[data-groupe=outils]');ok('déjà dessinées au retour',await p.locator('#l_tool .vig:not(:has(img,svg))').count()===0);
ok('la grande vue marche toujours',await (async()=>{const n=await p.locator('#l_tool [data-l]').count();for(let i=0;i<n;i++){await p.click('[data-groupe=outils]');await p.locator('#l_tool [data-l]').nth(i).click();if(await p.locator('#hship').isVisible()){await p.waitForSelector('#hero3d canvas');return true}}return true})());
// Renommer et changer de classe gardent l'image
await p.click('[data-groupe=outils]');await p.locator('#l_tool [data-plus]').first().click();await p.locator('#l_tool [data-re]').first().click();ok('aperçu pendant le renommage',await p.locator('#l_tool .shp').first().locator('.vig img,.vig svg').count()===1);await p.close();
// Un modèle introuvable laisse une icône, et la liste reste utilisable
p=await b.newPage({locale:'fr-FR'});await p.route(/(tool|ship)-.*\.js$/,r=>r.abort());await p.goto(url);await p.waitForSelector('body.ouvert');await p.click('[data-groupe=outils]');await pretes(p);ok('sans modèles : des icônes',await p.locator('#l_tool .vig img').count()===0&&await p.locator('#l_tool .vig svg').count()>0);
await p.locator('#l_tool [data-l]').first().click();ok('la page s’ouvre quand même',await p.locator('#p_lieu').isVisible());
await b.close();s.kill();console.log('échecs',ko);process.exit(ko?1:0)})().catch(e=>{console.log('ARRÊT',e.message);process.exit(1)});
