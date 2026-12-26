// Liste d'ajout (genre, rangs, faux objets), infobulles, objets tirés au sort et inconnus : node essais/inventaires.js <dossier contenant save5.hg et mf_save5.hg>
// La partie doit avoir, dans la soute de l'exocombinaison, un objet PROC_* ; un objet inconnu y est vérifié s'il y en a un.
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'in-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1440,height:960}}),err=[];await require('./menu')(p);p.setDefaultTimeout(30000);p.on('pageerror',e=>err.push(e.message));
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n+(v||x==null?'':' : '+x))},shot=n=>p.screenshot({path:`/tmp/i-${n}.png`});
const lignes=()=>p.evaluate(()=>[...document.querySelectorAll('#res .row')].map(r=>[r.dataset.obj,r.querySelector('small').textContent])),onglet=n=>p.locator('#tabs button',{hasText:n}).first().click();
const survol=async q=>{await p.mouse.move(2,2);await p.locator(q).first().scrollIntoViewIfNeeded();await p.waitForTimeout(80);await p.locator(q).first().hover();await p.waitForSelector('#obinfo:not([hidden])');return p.innerText('#obinfo')};
// tous les objets du fichier, avec leur numéro et leur pile, lus par l'éditeur sans passer par la page
const[base,cle]=url.split('/#'),api=async q=>(await fetch(base+'/api/'+q,{headers:{'X-Cle':cle}})).json(),partout=(o,ou='')=>o&&typeof o==='object'?[...(Array.isArray(o.Slots)?o.Slots.map(x=>[ou,x.Id,x.Amount+'/'+x.MaxAmount]):[]),...Object.entries(o).filter(([k])=>k!=='Slots').flatMap(([k,v])=>partout(v,ou+'.'+k))]:[];
const objets=async()=>partout((await api('partie/'+(await api('parties')).parties[0].id)).donnees.BaseContext),ids=l=>l.map(x=>x[1]+' '+x[2]).sort()+'';
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
await p.locator('#nav [data-l]').first().click();
// objets
await onglet('Soute');const N=await p.evaluate(()=>{const h=new Set(DON.hors),l=Object.keys(CAT);return{h:h.size,vides:DON.hors.filter(x=>!CAT[x]).length,garde:['TECHFRAG','FUEL1','SHIP_CORE_S','FIGHT_COCKB'].every(x=>CAT[x]&&!h.has(x)),faux:['UNITS','SET_MOOD_POS','ANY_FISH','EXPD_TITLE01'].every(x=>h.has(x)),noms:l.filter(x=>!CAT[x][0]).length}});ok('liste des entrées écartées',!N.vides&&N.garde&&N.faux&&!N.noms,JSON.stringify(N));
for(const q of['bonheur','gek','population'])
 {await p.fill('#q',q);ok('« '+q+' » : pas de faux objet',!(await p.evaluate(()=>[...document.querySelectorAll('#res [data-add]')].some(x=>DON.hors.includes(x.dataset.add)))))}
await p.fill('#q','amas de nanites');ok('amas de nanites gardé',(await lignes()).some(x=>x[0]==='TECHFRAG'));await p.fill('#q','');
await p.selectOption('#flt select >> nth=0','4');ok('un filtre ne grise plus l’inventaire',await p.locator('.slot.dim').count()===0&&await p.evaluate(()=>[...document.querySelectorAll('.slot')].every(x=>getComputedStyle(x).opacity==='1')));await p.selectOption('#flt select >> nth=0','');
let t=await survol('.slot[data-obj=FUEL1]');ok('description du jeu',/Carbone/.test(t)&&t.length>90,t);ok('dans la fenêtre',await p.evaluate(()=>{const r=document.getElementById('obinfo').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}));await shot(1);
t=await survol('#res .row');ok('description dans la liste',t.length>20,t);await shot(2);await p.mouse.move(2,2);ok('se ferme en sortant',await p.locator('#obinfo').isHidden());
// objet tiré au sort
const pr=p.locator('.slot[data-obj^=PROC_]').first(),pid=await pr.getAttribute('data-obj'),num=await pr.getAttribute('data-n');
ok('objet tiré au sort : image et nom',await pr.locator('.ic:not(.inc)').count()===1&&!/PROC_|inconnu/.test(await pr.getAttribute('aria-label')),await pr.getAttribute('aria-label'));t=await survol(`.slot[data-obj=${pid}]`);ok('son numéro est montré',t.includes(num),t);await shot(3);
if(await p.locator('.slot .inc').count()){const o=p.locator('.slot:has(.inc)').first();ok('objet inconnu nommé',/^Objet inconnu /.test(await o.getAttribute('aria-label')));t=await survol('.slot:has(.inc)');ok('objet inconnu expliqué',/ne connaît pas/.test(t),t);await shot(4)}
const avant=await objets(),complet='^'+pid+'#'+num,ouEst=l=>l.find(x=>x[1]===complet)?.[0];await pr.click();if(await p.locator('#vers option:not([disabled])').count()>1){const v=await p.locator('#vers option:not([disabled])').nth(1).getAttribute('value');await p.selectOption('#vers',v);ok('parti de la case',await p.locator(`.slot[data-n="${num}"][data-obj=${pid}]`).count()===0);
 await p.click('[data-a=revoir]');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});ok('enregistré',!await p.locator('dialog[open]').count(),await p.locator('dialog').innerText());
 const ap=await objets();ok('rien de perdu, numéros et piles compris',ids(ap)===ids(avant));ok('il a changé d’inventaire',ouEst(ap)&&ouEst(ap)!==ouEst(avant),ouEst(ap));await p.reload();await p.waitForSelector('body.ouvert');await p.locator('#nav [data-l]').first().click()}
// technologies
await onglet('Technologies');let l=await lignes(),i=l.findIndex(x=>x[1]==='Module à rang');ok('technologies en premier',i>0&&l.slice(0,i).every(x=>x[1]==='Technologie')&&l.slice(i).every(x=>x[1]==='Module à rang'));const nt=i;
await p.click('[data-chip=S]');l=await lignes();ok('un rang ne masque pas les technologies',l.filter(x=>x[1]==='Technologie').length===nt&&l.some(x=>x[1]!=='Technologie'));ok('un rang filtre les modules',await p.evaluate(()=>[...document.querySelectorAll('#res .ranks button')].every(x=>x.textContent==='S')));await shot(5);
await p.click('[data-genre=t]');ok('seulement les technologies',(await lignes()).every(x=>x[1]==='Technologie')&&await p.locator('#chips').isHidden());await p.click('[data-genre=m]');ok('seulement les modules',(await lignes()).every(x=>x[1]==='Module à rang'));t=await survol('#res .ranks button');ok('description d’un module',/Module à rang/.test(t),t);await p.click('[data-genre=""]');await p.click('[data-chip=S]');
await p.locator('#res [data-add]').first().focus();await p.keyboard.press('Tab');await p.waitForSelector('#obinfo:not([hidden])');ok('infobulle au clavier',true);
const m=await p.evaluate(()=>[...MANQUE]);ok('textes',!m.length,m+'');
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,600));await shot('err')}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
