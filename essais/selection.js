// Plusieurs cases à la fois : choix, menu du clic droit, déplacement groupé, envoi, enregistrement : node essais/selection.js <dossier contenant save5.hg et mf_save5.hg>
// La soute de l'exocombinaison doit contenir au moins quatre objets et des cases vides, et la partie au moins un coffre et un vaisseau.
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'se-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1440,height:960}}),err=[];await require('./menu')(p);p.setDefaultTimeout(6000);p.on('pageerror',e=>err.push(e.message));
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n+(v||x==null?'':' : '+x))},shot=n=>p.screenshot({path:`/tmp/s-${n}.png`});
const[base,cle]=url.split('/#'),api=async q=>(await fetch(base+'/api/'+q,{headers:{'X-Cle':cle}})).json();
const partout=(o,ou='')=>o&&typeof o==='object'?[...(Array.isArray(o.Slots)?o.Slots.map(x=>[ou,x.Id,x.Amount]):[]),...Object.entries(o).filter(([k])=>k!=='Slots').flatMap(([k,v])=>partout(v,ou+'.'+k))]:[];
const objets=async()=>partout((await api('partie/'+(await api('parties')).parties[0].id)).donnees.BaseContext),totaux=l=>{const m={};l.forEach(x=>m[x[1]]=(m[x[1]]||0)+x[2]);return JSON.stringify(Object.entries(m).sort())};
const onglet=n=>p.locator('#tabs button',{hasText:n}).first().click(),c=i=>p.locator(`#grid .slot[data-i="${i}"]`),choix=()=>p.evaluate(()=>[...document.querySelectorAll('#grid .choi')].map(x=>+x.dataset.i));
const plein=()=>p.evaluate(()=>[...document.querySelectorAll('#grid .slot[data-obj]')].map(x=>[+x.dataset.i,x.dataset.obj+'#'+x.dataset.n,x.querySelector('em')?.textContent||''])),vide=()=>p.evaluate(()=>[...document.querySelectorAll('#grid .slot.vide:not(.off)')].map(x=>+x.dataset.i));
const annuler=()=>p.click('#foot [data-a=annuler]'),ctx=()=>p.locator('#ctx').isVisible(),soute=async()=>{await p.locator('#nav [data-l]').first().click();await onglet('Soute')},rien=()=>p.keyboard.press('Escape');
const lieu=async n=>p.locator('#nav [data-l]',{hasText:n}).first().click();
try{
await p.goto(url);await p.waitForSelector('body.ouvert');await soute();
const v0=await plein(),I=v0.map(x=>x[0]),E=await vide(),l=I.slice(0,3);
// choisir
await c(I[0]).click();ok('un clic : une seule case',!(await choix()).length&&await p.locator('#grid .sel').count()===1);
await c(I[2]).click({modifiers:['Control']});ok('Ctrl ajoute',(await choix())+''===[I[0],I[2]]+'');await c(I[2]).click({modifiers:['Control']});ok('Ctrl retire',!(await choix()).length&&await c(I[0]).evaluate(x=>x.matches('.sel')));
await c(I[2]).click({modifiers:['Shift']});ok('Maj prend l’intervalle',(await choix()).length===I[2]-I[0]+1);await c(I[1]).click({modifiers:['Shift']});ok('Maj repart de la même case',(await choix()).length===I[1]-I[0]+1);
await shot('choix');await rien();ok('Échap ne choisit plus rien',!(await choix()).length&&!await p.locator('#grid .sel').count());
await p.keyboard.press('Control+a');ok('Ctrl+A : toutes les cases pleines',(await choix()).length===v0.length);ok('rien n’est modifié',await p.locator('#foot').isHidden());await rien();
const bo=async i=>c(i).boundingBox(),milieu=async i=>{const r=await bo(i);return[r.x+r.width/2,r.y+r.height/2]};
{const r=await bo(0),z=await milieu(12);await p.mouse.move(r.x-8,r.y-8);await p.mouse.down();await p.mouse.move(r.x+20,r.y+20);await p.mouse.move(...z,{steps:4});ok('le cadre se voit',await p.locator('#cadre').isVisible());await shot('cadre');await p.mouse.up();
 ok('cadre',(await choix())+''==='0,1,2,10,11,12',(await choix())+'');ok('le cadre disparaît',!await p.locator('#cadre').count())}
{await c(E.at(-1)).scrollIntoViewIfNeeded();const z=await milieu(E.at(-1)),y=[z[0]+16,z[1]+12];await p.mouse.move(...z);await p.mouse.down();await p.mouse.move(...y,{steps:3});await p.mouse.up();ok('cadre dans une seule case',await c(E.at(-1)).evaluate(x=>x.matches('.sel')));await c(E.at(-2)).click();ok('le clic suivant marche',await c(E.at(-2)).evaluate(x=>x.matches('.sel')))}
// menu
await c(I[0]).click({button:'right'});ok('clic droit : menu',await ctx()&&/Retirer/.test(await p.innerText('#ctx')));await shot('menu');ok('pas d’infobulle sous le menu',await p.locator('#obinfo').isHidden());
await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowUp');ok('flèches',await p.evaluate(()=>document.activeElement.dataset.a)==='ctxVers');await p.keyboard.press('ArrowRight');ok('destinations',await p.locator('#ctx [data-vers]').count()>0);await shot('vers');await p.keyboard.press('ArrowLeft');ok('retour',!await p.locator('#ctx [data-vers]').count());
await rien();ok('Échap ferme, et la case garde le clavier',!await ctx()&&await p.evaluate(i=>+document.activeElement.dataset.i===i,I[0]));await p.keyboard.press('Shift+F10');ok('menu au clavier',await ctx());await p.mouse.click(700,120);ok('un clic ailleurs le ferme',!await ctx());
await c(E.at(-1)).click({button:'right'});ok('case vide',/Case vide/i.test(await p.innerText('#ctx'))&&!/Retirer|Envoyer/.test(await p.innerText('#ctx')));await p.click('#ctx [data-a=case]');ok('désactivée',await c(E.at(-1)).evaluate(x=>x.matches('.off')));await c(E.at(-1)).click({button:'right'});await p.click('#ctx [data-a=case]');ok('réactivée',!await c(E.at(-1)).evaluate(x=>x.matches('.off')));
const g=async()=>{await c(l[0]).click();for(const i of l.slice(1))await c(i).click({modifiers:['Control']})};
await g();await c(l[1]).click({button:'right'});ok('clic droit sur le groupe : gardé',(await choix())+''===l+'');await c(E[0]).click({button:'right'});ok('clic droit ailleurs : autre case',!(await choix()).length);await rien();
await g();await c(l[0]).click({button:'right'});await p.click('#ctx [data-a=retirer]');ok('retirer le groupe',(await plein()).length===v0.length-3);await annuler();ok('annulé d’un coup',JSON.stringify(await plein())===JSON.stringify(v0));
await g();await p.keyboard.press('Delete');ok('touche Suppr',(await plein()).length===v0.length-3);await annuler();
// favori, depuis le menu
await c(I[0]).click();await c(I[0]).click({button:'right'});await p.click('#ctx [data-a=favori]');ok('mis en favori',await p.locator('#det .fav[aria-pressed=true]').count()===1);await c(I[0]).click({button:'right'});ok('le menu propose de le retirer',/Retirer des favoris/.test(await p.innerText('#ctx')));await p.click('#ctx [data-a=favori]');ok('favori retiré',!await p.locator('#det .fav[aria-pressed=true]').count());
// glisser le groupe
const dedans=l.map(i=>i-l[0]);await g();await c(l[0]).dragTo(c(30));let v=await plein();ok('groupe glissé, disposition gardée',dedans.every((d,k)=>v.find(x=>x[0]===30+d)?.[1]===v0[k][1])&&v.length===v0.length,JSON.stringify(v));ok('il reste choisi',(await choix())+''===dedans.map(d=>30+d)+'');await annuler();
await g();await c(l[0]).dragTo(c(l[0]+1));v=await plein();ok('chevauchement : rien de perdu',v.length===v0.length&&v.map(x=>x[1]).sort()+''===v0.map(x=>x[1]).sort()+''&&v.find(x=>x[0]===l[0]+1)[1]===v0[0][1]);await annuler();
await g();await c(l[0]).dragTo(c(39));ok('hors de la grille : refusé',/ne tient pas/.test(await p.innerText('#msg'))&&JSON.stringify(await plein())===JSON.stringify(v0));
// envoyer
const av=await objets();await g();await c(l[0]).click({button:'right'});await p.click('#ctx [data-a=ctxVers]');await p.locator('#ctx [data-vers]:not(:disabled)',{hasText:'Coffre 0'}).click();ok('envoyés d’un coup',/^3 objets envoyés vers Coffre 0/.test(await p.innerText('#msg')),await p.innerText('#msg'));ok('partis de la soute',(await plein()).length===v0.length-3);
await lieu('Coffre 0');ok('arrivés dans le coffre',await p.evaluate(l=>l.every(k=>[...document.querySelectorAll('#grid [data-obj]')].some(x=>x.dataset.obj+'#'+x.dataset.n===k)),v0.slice(0,3).map(x=>x[1])));await annuler();await soute();ok('un seul « Annuler »',JSON.stringify(await plein())===JSON.stringify(v0));
await g();await c(l[0]).dragTo(p.locator('#nav [data-l]',{hasText:'Coffre 0'}).first());ok('glissés sur le menu',/^3 objets envoyés/.test(await p.innerText('#msg')));await shot('envoye');
await p.click('[data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});ok('enregistré',!await p.locator('dialog[open]').count(),await p.locator('dialog').innerText());ok('fichier : rien de perdu',totaux(await objets())===totaux(av));
// règles, sans passer par la page
const R=await p.evaluate(()=>{const inv=(ou,a,o={})=>({ou,nom:'',t:false,cats:[],w:3,h:2,g:'',a:[...a,...Array(6-a.length).fill(null)],on:Array(6).fill(true),sup:Array(6).fill(false),fige:false,...o}),pr=Object.keys(CAT).find(k=>CAT[k][3]==='P'&&CAT[k][4]===1);
  const u=inv('A',[{id:pr,q:20,max:20,de:0}],{g:'Chest'}),w=inv('B',[]),r=transferer(u,w,[0]);const u2=inv('A',[{id:pr,q:20,max:20,de:0}],{g:'Chest'}),w2=inv('B',[],{on:[true,false,false,false,false,false]}),r2=transferer(u2,w2,[0]);
  const mods=Object.keys(CAT).find(k=>CAT[k][2]==='S'&&/PULSE/.test(k)),T={t:true,cats:[obj(mods)[6]]},u3=inv('A',[0,1,2,3].map(de=>({id:mods,q:null,max:0,de})),T),w3=inv('B',[],T),r3=transferer(u3,w3,[0,1,2,3]);
  const aller=inv('A',[{id:pr,q:1,max:10,de:0}]),ret=inv('B',[]);transferer(aller,ret,[0]);const d1=ret.a[0].dou;transferer(ret,aller,[0]);
  return{plein:[w.a.filter(Boolean).map(x=>x.q),u.a[0],r.partis.length],court:[w2.a[0].q,u2.a[0].q,r2.partis.length,r2.coupes+'',r2.restes+''],mods:[w3.a.filter(Boolean).length,u3.a.filter(Boolean).length,r3.restes+''],origine:[d1,'dou'in aller.a[0]]}}).catch(e=>({erreur:e.message}));
ok('grosse pile : rangée en plusieurs',JSON.stringify(R.plein)==='[[10,10],null,1]',JSON.stringify(R));ok('faute de place : le reste demeure',JSON.stringify(R.court)==='[10,10,0,"0","0,place"]',JSON.stringify(R));ok('jamais quatre modules d’une famille',JSON.stringify(R.mods)==='[3,1,"3,trois"]',JSON.stringify(R));ok('aller et retour : origine oubliée',JSON.stringify(R.origine)==='["A",false]',JSON.stringify(R));
// technologies
await p.locator('#nav [data-l]').first().click();await onglet('Technologies');const sup=()=>p.evaluate(()=>[20,21,22].filter(i=>document.getElementById('grid').children[i].matches('.sup')).length),un=await sup()===3?0:3;await c(20).click();await c(22).click({modifiers:['Shift']});await c(21).click({button:'right'});await shot('techno');await p.click('#ctx [data-a=sur]');ok('surcharger trois cases',await sup()===un);await c(21).click({button:'right'});ok('le groupe reste choisi',(await choix()).length===3);await p.click('#ctx [data-a=sur]');ok('et l’inverse',await sup()===3-un);
// toutes les technologies d'un vaisseau vers un autre, s'il y en a deux : rien ne se perd, rien n'est en double
await p.locator('#nav [data-groupe=vaisseaux]').click();await p.locator('#l_ship [data-l]').first().click();await onglet('Technologies');const a0=await objets(),n0=(await plein()).length;await p.keyboard.press('Control+a');await c((await plein())[0][0]).click({button:'right'});
if(await p.locator('#ctx [data-a=ctxVers]').count()){await p.click('#ctx [data-a=ctxVers]');await p.locator('#ctx [data-vers]:not(:disabled)').first().click();const reste=(await plein()).length;console.log('  ',await p.innerText('#msg'));ok('des technologies sont parties',reste<n0);ok('celles qui restent sont choisies',reste<2||(await choix()).length===reste);
 if(!await p.locator('#foot .go').isDisabled()){await p.click('[data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});ok('technologies enregistrées',!await p.locator('dialog[open]').count());const id=l=>l.map(x=>x[1]).sort()+'';ok('technologies : rien de perdu',id(await objets())===id(a0))}}else await rien();
for(const w of[1000,700,420]){await p.setViewportSize({width:w,height:880});await soute();const q=await plein();await c(q[0][0]).click({button:'right'});ok('menu dans la fenêtre à '+w,await p.evaluate(()=>{const r=document.getElementById('ctx').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth}));await rien()}
const m=await p.evaluate(()=>[...MANQUE]);ok('textes',!m.length,m+'');
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,900));await shot('err')}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
