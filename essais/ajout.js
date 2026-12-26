// Liste « Ajouter » de chaque type de vaisseau, noms des modules, infobulles : node essais/ajout.js <dossier contenant une sauvegarde>
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'aj-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1440,height:960}});p.setDefaultTimeout(20000);
await p.route('**/app.js',async r=>{const x=await r.fetch();await r.fulfill({response:x,body:(await x.text()).replace('demarrer();chercherMaj();','window.Essai={get S(){return S},I,dAjout};demarrer();chercherMaj();')})});await require('./menu')(p);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':JSON.stringify(x)??'')};p.on('pageerror',e=>ok('erreur de page',false,e.message));
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
// Le type de chaque fichier de vaisseau du jeu
const F={'DROPSHIPS/DROPSHIP_PROC':'Transporteur','SCIENTIFIC/SCIENTIFIC_PROC':'Explorateur','SHUTTLE/SHUTTLE_PROC':'Navette','FIGHTERS/FIGHTER_PROC':'Chasseur','S-CLASS/S-CLASS_PROC':'Exotique','S-CLASS/BIOPARTS/BIOSHIP_PROC':'Vaisseau vivant','S-CLASS/BIOPARTS/BIOFIGHTER':'Vaisseau vivant','SAILSHIP/SAILSHIP_PROC':'Solaire','SENTINELSHIP/SENTINELSHIP_PROC':'Intercepteur sentinelle','BIGGS/BIGGS':'Corvette',
 'FIGHTERS/VRSPEEDER':'Chasseur','FIGHTERS/FIGHTERCLASSICGOLD':'Chasseur','FIGHTERS/FIGHTERSPECIALSWITCH':'Chasseur','FIGHTERS/WRACER':'Chasseur','FIGHTERS/WRACERSE':'Chasseur','FIGHTERS/SPOOKSHIP':'Chasseur','FIGHTERS/RASAMAMAGOLD':'Chasseur','FIGHTERS/VINTAGEINTERCEPTOR':'Intercepteur sentinelle'};
const lu=await p.evaluate(l=>l.map(f=>genre(VAISSEAUX,'MODELS/COMMON/SPACECRAFT/'+f+'.SCENE.MBIN')),Object.keys(F));Object.entries(F).forEach(([f,g],i)=>ok(f+' : '+g,lu[i]===g,lu[i]));
// Ce que la page propose, pour chaque type : la liste d'un vaisseau de la partie, avec les catégories de ce type
await p.locator('#nav [data-l]').nth(await p.evaluate(()=>Essai.S.L.length&&[...document.querySelectorAll('#nav [data-l]')].findIndex(e=>Essai.S.L[+e.dataset.l].k==='ship'))).evaluate(e=>e.click());await p.locator('#tabs button',{hasText:'Technologies'}).click();
const VIVANT=/_ALIEN$|^UA_/,ROBO=/_ROBO$/,CV=/^CV_/,TOUS=/^T_SHIP_|^HDRIVEBOOST4$/,FAUX=/_DMG\d+$|^DUMMY_/;
for(const g of[...new Set(Object.values(F))]){const l=await p.evaluate(g=>{Essai.I().cats=catsVaisseau(g);Essai.dAjout();return[...document.querySelectorAll('#res [data-add]')].map(x=>x.dataset.add)},g),non=l.filter(i=>FAUX.test(i)||(g==='Vaisseau vivant'?!VIVANT.test(i)&&!TOUS.test(i):VIVANT.test(i)||ROBO.test(i)&&g!=='Intercepteur sentinelle'||CV.test(i)&&g!=='Corvette'));
 const doit={'Vaisseau vivant':['SHIPJUMP_ALIEN','UA_PULSE4','HDRIVEBOOST4'],'Intercepteur sentinelle':['SHIPJUMP_ROBO','UP_PULSE4'],Corvette:['CV_FIT4','UP_PULSE4']}[g]||['SHIPJUMP1','UP_PULSE4','SHIPROCKETS'];
 ok(`${g} : ${l.length} propositions, toutes compatibles`,l.length>30&&!non.length&&doit.every(i=>l.includes(i)),{non,manque:doit.filter(i=>!l.includes(i))})}
await p.reload();await p.waitForSelector('body.ouvert');
// Les vaisseaux de la partie, tels quels
const V=await p.evaluate(()=>Essai.S.L.map((l,i)=>[l,i]).filter(([l])=>l.k==='ship').map(([l,i])=>({i,sous:l.sous,spectre:!!l.spectre})));
for(const v of V){await p.locator(`#nav [data-l="${v.i}"]`).first().evaluate(e=>e.click());await p.locator('#tabs button',{hasText:'Technologies'}).click();const r=await p.evaluate(()=>({l:[...document.querySelectorAll('#res [data-add]')].map(x=>x.dataset.add),muets:[...document.querySelectorAll('#outils [data-a],#cells [data-a]')].filter(x=>!x.title).map(x=>x.dataset.a),eq:document.querySelector('[data-a=equiper]')?.title}));
 ok(`page ${v.i} (${v.sous}${v.spectre?', Spectre':''}) : liste et infobulles`,(v.sous!=='Vaisseau vivant')===r.l.includes('SHIPROCKETS')&&(!v.spectre||v.sous==='Vaisseau vivant')&&!r.muets.length&&(['Vaisseau vivant','Corvette','Intercepteur sentinelle'].includes(v.sous)?!r.eq:/priorité/.test(r.eq)),{...r,l:r.l.length})}
// Plus de nom anglais parmi les modules, dans aucune langue
const N=await p.evaluate(async()=>{const ids=Object.keys(CAT),l=ids.filter(i=>CAT[i][3]==='T'&&/^U[AP]_/.test(i)),k={fr:l.filter(i=>/-Class|Exosuit|Multi-Tool|Pulsing|Neural A|Cortex$|Spewing|Grafted|Scream/.test(CAT[i][0]))};for(const L of['de-DE','es-ES','es-419','it-IT','nl-NL','pl-PL','pt-BR','pt-PT','ru-RU','ja-JP','ko-KR','zh-CN','zh-TW']){const n=(await(await fetch('langues/'+L+'.json')).json()).noms;k[L]=l.filter(i=>/Upgrade|-Class|Pulsing|Spewing|Grafted|Scream/.test(n[ids.indexOf(i)]))}return k});
for(const k in N)ok('noms des modules, '+k,!N[k].length,N[k]);
}catch(e){ok('essai interrompu',false,e.message)}
console.log(ko?ko+' échec(s)':'tout est bon');await b.close();s.kill();fs.rmSync(T,{recursive:true});process.exit(ko?1:0)})()
