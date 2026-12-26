// Aperçu 3D du personnage : node essais/personnage.js <dossier contenant une copie de sauvegarde> (APPLI = l'application construite)
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'pe-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch(),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1360,height:880}}),err=[],absents=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.on('response',r=>r.status()>=400&&absents.push(r.url().split('/').pop()));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
// attend la fin du dessin, puis rend une empreinte de l'image
const image=()=>p.evaluate(async()=>{const c=()=>document.querySelector('#stagep canvas')?.toDataURL('image/webp',.4)||'';let a='',n=0;for(let i=0;i<80&&n<4;i++){await new Promise(r=>setTimeout(r,120));const x=c();n=x&&x===a?n+1:0;a=x}let h=0;for(const x of a)h=(h*31+x.charCodeAt())|0;return a.length>3000?h:0});
let avant=0;const change=async(n,f)=>{await f();const i=await image();ok(n,i&&i!==avant);avant=i};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
await p.click('#nav [data-p=apparence]');await p.waitForSelector('#apr');await p.waitForSelector('#stagep canvas');avant=await image();ok('le personnage de la partie s’affiche',!!avant);await p.screenshot({path:'/tmp/personnage.png'});
if(await p.inputValue('#apr')!=='ASTRONAUT_BASE')await change('peuple',()=>p.selectOption('#apr','ASTRONAUT_BASE'));
await p.click('[data-al="1"]');avant=await image();
await change('casque',()=>p.selectOption('[data-az=HEAD]','HEAD_OCTHULHU'));
await change('armure',()=>p.selectOption('[data-az=ARMOUR]','ARMOUR_VAULT'));
await change('torse',()=>p.selectOption('[data-az=TORSO]','TORSO_GEK'));
await change('motif',()=>p.selectOption('[data-ax=TORSO_GEK]','3'));
await change('couleur',async()=>{await p.click('[data-ac="Custom_Torso Primary"]');await p.click('[data-at="7"]')});
await change('corpulence en glissant',()=>p.evaluate(()=>{const r=document.querySelector('[type=range][data-ao=BODYSHAPE]');r.value=100;r.dispatchEvent(new Event('input',{bubbles:true}))}));
await change('annuler revient en arrière',async()=>{await p.keyboard.press('Control+z')});
await change('tête de près',()=>p.click('[data-pv=tete]'));await change('en pied',()=>p.click('[data-pv=""]'));
await change('tourner',async()=>{const r=await p.locator('#stagep').boundingBox();await p.mouse.move(r.x+100,r.y+200);await p.mouse.down();await p.mouse.move(r.x+300,r.y+200,{steps:4});await p.mouse.up()});
await change('cape',()=>p.selectOption('[data-az=BACKPACK2]','CAPE_PIRATE'));
for(const r of['GEK_BASE','VYKEEN_BASE','KORVAX_BASE','FOURTH_BASE','BUILDERS_BASE'])await change('peuple '+r,()=>p.selectOption('#apr',r));
await change('capuche d’Autophage',async()=>{const v=await p.inputValue('[data-az=HEAD2]');await p.selectOption('[data-az=HEAD2]',v==='BUI_HCLOTH_1'?'BUI_HCLOTH_2':'BUI_HCLOTH_1')});
// Chaque pièce et chaque motif de chaque peuple a son modèle et ses images
const r=await p.evaluate(async()=>{const vides=[],sans=/_NULL$/;let n=0;for(const x of PAR.races){const base=vetir(PAR.looks[x[0]][0]);for(const z of zones(base))for(const q of z[2]){const a=vetir(base);porter(a,z,q[0]);const m=await Personnage.habiller(a);n++;if(!m.length||m.some(([g])=>g.attributes.position.array.some(v=>!Number.isFinite(v)||Math.abs(v)>4)))vides.push(x[0]+' '+q[0]);if(!MESH.Perso.p[q[0]]?.length&&!sans.test(q[0])&&!/^BUI_HCLOTH/.test(q[0]))vides.push(q[0]);for(const k of q[3]||[]){const f=MESH.Perso.tx[k];if(!f)vides.push('motif '+k);for(const[o]of PAR.tex[k]){a.t[k]=o;n++}}if(z[0]!=='HEAD'&&x!==PAR.races[0]&&n%3)break}}return{n,vides}});
ok('toutes les pièces ont un modèle : '+r.n+' essais '+r.vides.join(', '),!r.vides.length);ok('aucun fichier absent '+[...new Set(absents)].join(', '),!absents.length);
await p.setViewportSize({width:700,height:880});ok('pas de débordement',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.getElementById('main').scrollWidth<=document.getElementById('main').clientWidth));await p.screenshot({path:'/tmp/personnage2.png'});await p.setViewportSize({width:1360,height:880});
await p.click('#nav [data-p=missions]');await p.click('#nav [data-p=apparence]');avant=0;await change('retour sur la page',async()=>{});
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,600))}
console.log('manque',await p.evaluate(()=>[...MANQUE]));console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
