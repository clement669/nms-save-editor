// Les gestes de l'atelier de corvettes : clics, couleurs, vue des fenêtres, panneaux. node essais/commandes.js <dossier d'une sauvegarde qui contient une corvette>
// PHOTOS=<dossier> garde une image de chaque étape.
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'at-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^(mf_)?save\d*\.hg$/.test(f))){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',viewport:{width:1440,height:900}}),err=[];await require('./menu')(p);p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(20000);
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
const cle=()=>new URL(url).hash.slice(1),id=()=>p.evaluate(async k=>(await(await fetch('/api/parties',{headers:{'X-Cle':k}})).json()).dossiers,cle());
// la partie telle que l'éditeur la relit sur le disque
const relire=()=>p.evaluate(async k=>{const h={headers:{'X-Cle':k}},l=JSON.stringify(await(await fetch('/api/parties',h)).json()),i=l.match(/"id":"([^"]+)"/)[1],j=await(await fetch('/api/partie/'+encodeURIComponent(i),h)).json();
 const d=j.partie||j.donnees||j,P=(d.ActiveContext==='Season'?d.ExpeditionContext:d.BaseContext).PlayerStateData,b=P.PersistentPlayerBases.find(b=>b.BaseType.PersistentBaseTypes==='PlayerShipBase'),n=+b.UserData,s=P.ShipOwnership[n];
 return{n,objets:b.Objects,tech:s.Inventory_TechOnly.Slots.map(x=>[x.Id,x.AddedAutomatically]),pieces:lireCorvette(P,n)}},cle());
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
const L=p.locator('#nav [data-l]');for(let i=0;i<await L.count();i++){await L.nth(i).click();if(await p.locator('[data-a=atelier]').count())break}
await p.click('[data-a=atelier]');await p.waitForSelector('#atv canvas');await p.waitForSelector('#atk button');
const nombre=async()=>+(await p.innerText('#at_nb')).match(/\d+/)[0],genre=n=>p.selectOption('#atc',{label:n}),piece=id=>p.click(`[data-atp=${id}]`),dedans=async()=>await p.getAttribute('[data-a=at_dedans]','aria-checked')==='true',etage=async()=>(await p.innerText('#at_etg')).match(/\d+/g).map(Number);
const photo=async n=>process.env.PHOTOS&&(await p.waitForTimeout(600),await p.screenshot({path:path.join(process.env.PHOTOS,n+'.jpg'),type:'jpeg',quality:80}));
// Promène la souris jusqu'à un point de pose, puis clique
const poser=async(nom,tours=0)=>{const bb=await p.locator('#atv').boundingBox();for(let y=.2;y<.85;y+=.1)for(let x=.3;x<.78;x+=.08){await p.mouse.move(bb.x+bb.width*x,bb.y+bb.height*y);if(!/Approche/.test(await p.innerText('#at_n'))){for(let i=0;i<tours;i++)await p.keyboard.press('r');if(nom)await photo(nom);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(150);return true}}return false};
const av=await relire(),bb=await p.locator('#atv').boundingBox(),ici=(x,y)=>[bb.x+bb.width*x,bb.y+bb.height*y],pose=()=>p.locator('[data-a=at_stop]').count(),choisi=()=>p.locator('[data-a=at_deplacer]').count(),clic=async(q,o={})=>{await p.mouse.move(...q);await p.mouse.down(o);await p.mouse.up(o);await p.waitForTimeout(150)};
const VIDE=ici(.42,.8);let ou=null;const choisir=async()=>{for(const q of[[.5,.5],[.45,.55],[.55,.45],[.4,.6],[.6,.4]]){await clic(ici(...q));if(await choisi()){ou=ici(...q);return true}}return false};
// Sélection, second clic, clic droit
ok('un clic choisit',await choisir());const nom=await p.innerText('#atd h2');await clic(VIDE,{button:'right'});ok('clic droit dans le vide : plus rien de choisi',!await choisi());
await clic(ou);await clic(ou,{button:'right'});ok('clic droit sur le vaisseau : rien ne change',await choisi()===1);
await p.mouse.move(...VIDE);await p.mouse.down({button:'right'});await p.mouse.move(VIDE[0]+60,VIDE[1]-10,{steps:4});await p.mouse.up({button:'right'});ok('clic droit maintenu : la vue glisse, le choix reste',await choisi()===1);
await p.mouse.move(...VIDE);await p.mouse.down({button:'right'});await p.mouse.move(VIDE[0]-60,VIDE[1]+10,{steps:4});await p.mouse.up({button:'right'});
const n=await nombre();await clic(ou);ok('second clic : déplacer',await pose()===1);await photo('deplacer');await clic(VIDE,{button:'right'});ok('clic droit dans le vide : annulé, rien de perdu',!await pose()&&await nombre()===n);
await clic(ou);await p.mouse.move(...ou);await p.mouse.down();await p.mouse.move(ou[0]+40,ou[1],{steps:4});await p.mouse.up();ok('glisser depuis la pièce choisie tourne la vue',!await pose()&&await choisi()===1);
await p.mouse.move(...ou);await p.mouse.down();await p.mouse.move(ou[0]-40,ou[1],{steps:4});await p.mouse.up();await p.keyboard.down('Shift');await clic(ou);await p.keyboard.up('Shift');ok('Maj + clic retire du choix, sans déplacer',!await pose()&&!await choisi());
// Couleurs : toute la corvette par défaut, ou les pièces choisies
const porte=async a=>await p.getAttribute(`[data-a=${a}]`,'aria-pressed')==='true';
await p.click('[data-a=at_couleurs]');ok('toute la corvette par défaut',await porte('at_tout'));await photo('couleurs');await p.click('[data-a=at_choisies]');await p.click('[data-att="130"]');ok('sans pièce choisie, rien n’est peint',/Clique d’abord/.test(await p.innerText('#msg'))&&!await p.locator('#foot [data-a=annuler]').isVisible());
await clic(ou);ok('cliquer une pièce la vise',await porte('at_choisies')&&/1 pièce choisie/.test(await p.innerText('#atd')));await p.click('[data-att="130"]');await p.click('[data-atf="2"]');await photo('couleur-piece');
const lire=async()=>{await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');await p.click('dialog [data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien/.test(document.getElementById('dt').textContent),null,{timeout:30000});return relire()};
const a1=await lire(),autres=a1.pieces.filter((x,i)=>x.c!==av.pieces[i].c);ok('une seule pièce a changé, couleur et finition',autres.length===1&&(autres[0].c&255)===130&&(autres[0].c>>>24&3)===2);
await p.waitForSelector('#atd');if(!await p.locator('[data-att]').count())await p.click('[data-a=at_couleurs]');await p.click('[data-a=at_tout]');await p.click('[data-att="104"]');const a2=await lire();ok('puis toute la corvette',a2.pieces.filter(x=>x.id!=='U_PARAGON'&&/^B_/.test(x.id)).every(x=>(x.c&255)===104));
// Les panneaux : pas de défilement en largeur, pastilles alignées, cadre fixe
await p.keyboard.press('Escape');if(await p.locator('[data-a=at_couleurs][aria-expanded=true]').count())await p.click('[data-a=at_couleurs]');await p.click('[data-a=at_modules]');await photo('modules');
const M=await p.evaluate(()=>{const d=document.querySelector('.defile'),g=[...document.querySelectorAll('.mcv b')].map(b=>Math.round(b.getBoundingClientRect().left)),r=document.querySelector('.cdr').getBoundingClientRect();return{large:d.scrollWidth-d.clientWidth,align:new Set(g).size,dedans:[...document.querySelectorAll('.mcv .rk')].every(e=>e.getBoundingClientRect().right<=r.right-8)}});
ok('modules alignés, sans défilement en largeur',M.large<=0&&M.align===1&&M.dedans);await p.click('[data-a=at_modules]');
// Vue des fenêtres
await p.click('[data-a=at_dedans]');await photo('fils');await p.click('[data-a=at_sym]');await genre('Aménagement intérieur');await piece('B_WALL_WIND0');const V={libre:0,bouche:0};
for(let e=0;e<(await etage())[1];e++){for(let y=.15;y<.85;y+=.07)for(let x=.3;x<.78;x+=.05){await p.mouse.move(...ici(x,y));if(/Approche/.test(await p.innerText('#at_n')))continue;const t=await p.innerText('#at_vue').catch(()=>'');if(/Vue bouchée/.test(t)){if(!V.bouche++){await photo('bouchee');console.log('  ',t.trim())}}else if(!V.libre++)await photo('libre')}if(V.libre&&V.bouche)break;await p.keyboard.press(e?'PageDown':'PageUp')}
console.log('  ',JSON.stringify(V));ok('la vue des fenêtres est jugée',V.libre>0);ok('rien n’est interdit',await poser());
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500));await p.screenshot({path:'/tmp/co-arret.png'})}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
