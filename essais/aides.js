// Aides de l’accueil (actions, conseils, favoris, copie d’équipement, bilan, liens, lancer le jeu) : node essais/aides.js <dossier contenant une sauvegarde> [dossier où ranger des images]
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'aid-')),D=path.join(T,'st_1');fs.mkdirSync(D);
const F=fs.readdirSync(process.argv[2]).filter(f=>/^save\d*\.hg$/.test(f)).sort((a,b)=>fs.statSync(path.join(process.argv[2],b)).mtimeMs-fs.statSync(path.join(process.argv[2],a)).mtimeMs)[0];
for(const f of[F,'mf_'+F]){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',colorScheme:'light',viewport:{width:1440,height:900}});p.setDefaultTimeout(15000);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')};p.on('pageerror',e=>ok('erreur de page',false,e.message));p.on('console',m=>m.type()==='error'&&!/409/.test(m.text())&&ok('message d’erreur',false,m.text()));
const n=q=>p.locator(q).count(),txt=q=>p.innerText(q),img=process.argv[3],photo=(x,o)=>img&&p.screenshot({path:path.join(img,x+'.png'),...o}),lu=f=>JSON.parse(fs.readFileSync(path.join(T,f+'.json'),'utf8'));
const attendre=async f=>{for(let i=0;i<80;i++){try{if(await f())return true}catch{}await p.waitForTimeout(100)}return false};
const accueil=async()=>{await p.click('#nav [data-p=accueil]');await p.waitForSelector('#ac_r')},enreg=async()=>{await p.click('#foot [data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForSelector('#foot',{state:'hidden'})};
const change=async()=>await p.locator('#foot').isVisible()&&/^\d/.test(await txt('#cnt')),annuler=()=>p.keyboard.press('Control+z');
await p.goto(url);await p.waitForSelector('body.ouvert');await p.waitForSelector('#ac_r [data-rac]');
// Actions en un clic
await p.click('[data-a=racAjouter]');const G=await p.locator('#rl [data-v^=a]').evaluateAll(l=>l.map(x=>x.dataset.v));ok('dix actions proposées',G.length===10,G);for(const g of G)await p.click(`#rl [data-v=${g}]`);await photo('actions');await p.keyboard.press('Escape');
ok('actions épinglées',await n('#ac_r [data-a=geste]')===10);const dit=async g=>{await p.click(`#ac_r [data-a=geste][data-v=${g}]`);await p.waitForTimeout(250);return(await txt('#msg').catch(()=>''))};
for(const g of['unites','nanites','mercure','optiV','optiO','optiE','piles','reparer','cases']){const t=await dit(g),v=await change();console.log('  ',g,'|',t.replace(/\s+/g,' '),'|',v?'à enregistrer':'rien');ok('action '+g+' : message et effet cohérents',!!t&&v===/Annuler/.test(t));
  if(v){const t2=await dit(g);ok('action '+g+' : rien de plus la deuxième fois',!/Annuler/.test(t2),t2)}if(v)await annuler();ok('action '+g+' : annulée d’un coup',!await change())}
// À voir
await p.waitForTimeout(1500);const A=()=>p.locator('#ac_c li').evaluateAll(l=>l.map(x=>x.innerText.replace(/\s+/g,' ')));if(await n('#ac_c [data-a=toutAvis]'))await p.click('#ac_c [data-a=toutAvis]');const a0=await A();console.log('   conseils :',a0);
if(a0.length){for(let i=0;i<a0.length;i++){await p.locator('#ac_c [data-a=voirAvis]').nth(i).click();ok('conseil '+(i+1)+' mène à une page',await p.locator('#p_accueil').isHidden());await accueil();await p.waitForTimeout(200)}
await p.locator('#ac_c .cache').first().click();ok('conseil masqué et gardé',(await A()).length===a0.length-1&&await attendre(()=>lu('conseils').length===1),await A());await p.reload();await p.waitForSelector('[data-a=remontrerAvis]');await p.click('[data-a=remontrerAvis]');ok('conseil remontré',await attendre(()=>lu('conseils').length===0))}
// Depuis la dernière copie, bilan
ok('sans copie : le dit',await attendre(async()=>/Aucune copie/.test(await txt('#ac_d'))),await txt('#ac_d'));ok('bilan vide',/premier enregistrement/.test(await txt('#ac_b')));
await dit('piles');await dit('nanites');await enreg();await accueil();ok('écart de nanites montré',await attendre(async()=>/Nanites/.test(await txt('#ac_d'))),await txt('#ac_d'));ok('bilan compté',lu('bilan').n.fois===1&&lu('bilan').n.modifs>0&&/1 enregistrement/.test(await txt('#ac_b')),await txt('#ac_b'));await p.locator('#ac_b').scrollIntoViewIfNeeded();await photo('accueil19');
// Favoris
await p.click('#nav [data-groupe=vaisseaux]').catch(()=>{});await p.locator('#l_ship .shp .nl').first().click();const tabs=p.locator('#p_lieu [role=tab]');for(let i=0;i<await tabs.count();i++)if(/Techno/.test(await tabs.nth(i).innerText()))await tabs.nth(i).click();
await p.waitForSelector('#res .fav');const der=p.locator('#res .row').nth(12),nomO=(await der.locator('b').first().innerText()),id=await der.locator('.fav').getAttribute('data-v');await der.locator('.fav').click();
ok('favori en tête',(await txt('#res h3')).startsWith('Favoris')&&(await p.locator('#res .row b').first().innerText())===nomO,await txt('#res'));ok('focus gardé',await p.evaluate(v=>document.activeElement.dataset.v===v,id));ok('favori gardé',await attendre(()=>lu('favoris').length===1));await photo('favoris');await p.locator('#res .ranks').first().scrollIntoViewIfNeeded().catch(()=>{});await photo('favoris2');
await p.locator('#res .fav').first().click();ok('favori retiré',await attendre(()=>lu('favoris').length===0));
// Copier un équipement
const cp=await n('[data-a=copierDepuis]');ok('copie proposée',cp===1);if(cp){await p.click('[data-a=copierDepuis]');ok('sources listées',await n('.src .it')>0);await photo('copier');await p.waitForTimeout(400);const avant=await p.locator('#grid').innerHTML();let fait=false;
for(let i=0;i<await n('.src .it');i++){await p.locator('.src .it').nth(i).click();await p.waitForTimeout(250);if(await p.locator('text=/Équipement copié de/').count()){fait=true;break}console.log('  ',await txt('#msg'));await p.click('[data-a=copierDepuis]')}
ok('aperçu de copie',fait);ok('rien changé avant d’appliquer',!await change());await photo('apercu');const app=p.locator('[data-a=appliquer]');console.log('  ',(await p.locator('text=/Équipement copié de/').first().innerText()));await app.first().click();ok('appliqué',await change()&&await p.locator('#grid').innerHTML()!==avant,[await txt('#cnt'),await p.locator('#foot').isVisible()]);
const cases=()=>p.locator('#grid .slot').evaluateAll(l=>l.map(x=>x.getAttribute('aria-label')||x.title||x.innerText).join('|'));const c1=await cases();await enreg();ok('relu à l’identique',c1.length>50&&await cases()===c1,c1.slice(0,200));ok('bilan : technologies',lu('bilan').n.techs>0,JSON.stringify(lu('bilan')))}
// Wiki, liens
const demande=async f=>{const[r]=await Promise.all([p.waitForResponse(r=>/api\/(ouvrir|jouer)/.test(r.url())),f()]);return(await r.json()).adresse};
ok('pastille ? du vaisseau',/wiki\/(Starship|Corvette)$/.test(await demande(()=>p.click('.head .wik'))));ok('pastille ? des technologies',/wiki\/Technology$/.test(await demande(()=>p.click('#outils .wik'))));
for(const k of['nexus','wiki','steam','nouveautes','coordonnees','assistant']){const x=await demande(()=>p.click(`.liensx [data-v=${k}]`));ok('lien '+k,/^https:\/\//.test(x),x)}
await p.hover('.liensx [data-v=steam]');ok('infobulle entière',await p.$eval('#atinfo',e=>{const r=e.getBoundingClientRect();return!e.hidden&&r.left>=0&&r.top>=0&&r.right<=innerWidth}));await photo('liens');
const st=await p.evaluate(async()=>{const r=[];for(const c of[{lien:'autre'},{lien:'wiki',page:'../x'},{lien:'wiki',page:'a?b'},{lien:'steam',page:'Starship'},{lien:'http://x'}])r.push((await fetch('/api/ouvrir',{method:'POST',headers:{'X-Cle':location.hash.slice(1)},body:JSON.stringify(c)})).status);return r});ok('adresses inventées refusées',st.every(x=>x===409),st);
// Lancer le jeu
ok('lancer le jeu',await demande(()=>p.click('#btjeu'))==='steam://rungameid/275850');await accueil();await dit('mercure');await p.click('#btjeu');ok('prévient avant de lancer',/sans enregistrer/.test(await txt('dialog[open]')));await photo('jouer');await p.keyboard.press('Escape');
await p.emulateMedia({colorScheme:'dark'});await photo('sombre');for(const w of[1000,560]){await p.setViewportSize({width:w,height:900});ok('rien ne déborde à '+w,await p.$eval('#main',e=>e.scrollWidth<=e.clientWidth)&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}await photo('etroit');
await b.close();s.kill();console.log('échecs',ko);process.exit(ko?1:0)})().catch(e=>{console.log('ARRÊT',e.message);process.exit(1)});
