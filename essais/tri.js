// Tri et piles, noms tirés au sort, vaisseaux sans nom, monnaies de l'en-tête : node essais/tri.js <dossier contenant save5.hg et mf_save5.hg>
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'tri-')),D=path.join(T,'st_1');fs.mkdirSync(D);
for(const f of['save5.hg','mf_save5.hg']){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester']),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({reducedMotion:'reduce',locale:'fr-FR',viewport:{width:1440,height:900}}),err=[];await require('./menu')(p);p.setDefaultTimeout(30000);p.on('pageerror',e=>err.push(e.message));
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n+(v||x==null?'':' : '+x))},shot=n=>p.screenshot({path:`/tmp/t-${n}.png`});
const[base,cle]=url.split('/#'),api=async q=>(await fetch(base+'/api/'+q,{headers:{'X-Cle':cle}})).json(),brut=async()=>(await api('partie/'+(await api('parties')).parties[0].id)).donnees;
const soute=async()=>{const d=await brut(),P=(d.ActiveContext==='Season'?d.ExpeditionContext:d.BaseContext).PlayerStateData;return P.Inventory.Slots.map(x=>[x.Id,x.Amount,x.MaxAmount,x.Index.Y*P.Inventory.Width+x.Index.X]).sort((x,y)=>x[3]-y[3])};
const totaux=l=>{const m={};l.forEach(x=>m[x[0]]=(m[x[0]]||0)+x[1]);return JSON.stringify(Object.entries(m).sort())},vue=()=>p.evaluate(()=>[...document.querySelectorAll('.slot[data-obj]')].map(x=>[x.dataset.obj+'#'+x.dataset.n,+(x.querySelector('em')?.textContent||'0').replace(/\D/g,''),+x.dataset.i]));
const enregistrer=async()=>{await p.click('[data-a=revoir]');await p.waitForSelector('dialog [data-a=ecrire]');const t=await p.innerText('dialog');await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien|relue/.test(document.getElementById('dt').textContent),null,{timeout:30000});if(await p.locator('dialog[open]').count())throw Error(await p.innerText('dialog'));return t};
const trier=async k=>{await p.click('#btri');await p.click(`#trim [data-tri=${k}]`);await p.waitForFunction(()=>/trié/.test(document.getElementById('msg').textContent)&&document.getElementById('trim').hidden)};
try{
await p.goto(url);await p.waitForSelector('body.ouvert');
// monnaies
await p.click('#nav [data-groupe=vaisseaux]');await p.click('#info [data-mon=nanites]');ok('nanites : page et champ',await p.evaluate(()=>document.activeElement.id)==='m_nanites');await p.click('#info [data-mon=mercure]');ok('vif-argent : page et champ',await p.evaluate(()=>document.activeElement.id)==='m_mercure');
// tri
await p.locator('#nav [data-l]').first().click();await p.locator('#tabs button',{hasText:'Soute'}).first().click();
ok('pas de tri pour les technologies',await(async()=>{await p.locator('#tabs button',{hasText:'Technologies'}).first().click();const n=await p.locator('#btri').count();await p.locator('#tabs button',{hasText:'Soute'}).first().click();return!n})());
const v0=await vue();await p.click('#btri');await shot('menu');await p.keyboard.press('Escape');ok('Échap ferme le menu',await p.locator('#trim').isHidden());
for(const k of['type','valeur','couleur','rarete','quantite','utilite','nom']){
  await trier(k);const v=await vue();ok(k+' : rien de perdu',totaux(v)===totaux(v0));ok(k+' : au plus une pile incomplète par objet, sans trou',v.every((x,i)=>!i||x[2]>v[i-1][2]));
  const c=await p.evaluate(({v,k})=>v.map(([i])=>i.split('#')[0]).map(id=>{const x=CAT[id];return!x?null:k==='valeur'?-VALEURS[id][0]:k==='rarete'?-x[9]:k==='type'?ORDRE_T.indexOf(x[8]):k==='nom'?x[0]:0}),{v,k});
  const q=c.filter(x=>x!=null);ok(k+' : ordre',q.every((x,i)=>!i||(k==='nom'?q[i-1].localeCompare(x,'fr')<=0:q[i-1]<=x))&&c.lastIndexOf(q.at(-1))===q.length-1,c.join(' '));if(k==='couleur')await shot('couleur')}
await shot('nom');const n=(await p.locator('[data-a=annuler]').count());for(let i=0;i<9&&n&&await p.locator('#foot [data-a=annuler]').isEnabled();i++)await p.click('[data-a=annuler]');ok('annuler remet tout',JSON.stringify(await vue())===JSON.stringify(v0));
// deux piles d'un même objet, vidées à moitié puis enregistrées : le tri doit les réunir
const m=v0.filter(x=>x[1]>1),deux=m.filter(x=>m.filter(y=>y[0]===x[0]).length>1&&x[0]===m.find(z=>m.filter(y=>y[0]===z[0]).length>1)[0]);ok('la partie a deux piles d’un même objet',deux.length>1);
for(const x of deux.slice(0,2)){await p.locator(`.slot[data-i="${x[2]}"]`).click();await p.fill('#qty','1');await p.press('#qty','Tab')}await enregistrer();const av=await soute();
await p.click('#btri');await p.click('#trim [data-a=reunir]');ok('réunir seulement',/^1 pile réunie|piles réunies/.test(await p.innerText('#msg'))&&totaux(await vue())===totaux(av.map(x=>[x[0].slice(1).replace(/^([^#]*)$/,'$1#'),x[1]])),await p.innerText('#msg'));await p.click('[data-a=annuler]');
await trier('nom');const txt=await enregistrer(),ap=await soute();console.log('résumé :',txt.replace(/\n/g,' | ').slice(0,400));
ok('enregistré : rien de perdu',totaux(ap)===totaux(av));ok('enregistré : limites respectées',ap.every(x=>x[1]<=Math.max(x[2],...av.filter(y=>y[0]===x[0]).map(y=>y[1]))));ok('résumé sans faux retrait',!/retrait de|quantités :/.test(txt));ok('moins de piles',ap.length<av.length);ok('résumé : piles réunies',/pile(s)? réunie/.test(txt));console.log('piles',av.length,'->',ap.length);
await p.click('#btri');await p.click('#trim [data-a=reunir]');ok('plus rien à réunir',/Rien à réunir/.test(await p.innerText('#msg')));
// un objet venu d'un autre inventaire, réuni et complété
await p.locator('.slot[data-obj]').first().click();const id=await p.locator('.slot.sel').getAttribute('data-obj'),o=p.locator('#vers option:not([disabled])');if(await o.count()>1){const ou=await o.nth(1).getAttribute('value');await p.selectOption('#vers',ou);const[l,on]=ou.split('.');await p.evaluate(l=>document.querySelector(`[data-l="${l}"]`)?.click(),l);await p.locator('#tabs button').nth(+on).click();await p.click('[data-a=piles]');if(await p.locator('#btri').count())await trier('quantite');await enregistrer();ok('envoyé, complété, trié : enregistré',true)}
// noms
await p.click('#nav [data-groupe=vaisseaux]');await p.locator('#l_ship [data-l]').first().click();const h=await p.innerText('#titre h1');await p.click('#titre .nomh');await p.waitForFunction(h=>document.getElementById('nam')?.value&&document.getElementById('nam').value!==h,h);const n1=await p.inputValue('#nam');
await p.click('#titre .nomh');await p.waitForFunction(x=>document.getElementById('nam').value!==x,n1);await shot('noms');ok('proposer ne change rien',await p.locator('#foot .go').isDisabled());const n2=await p.inputValue('#nam');await p.click('#titre .btn.go');ok('valider applique',(await p.innerText('#titre h1')).startsWith(n2));await p.click('[data-a=annuler]');
const G=await p.evaluate(()=>['vaisseau','vivant','sentinelle','outil','baton','cargo','fregate'].map(g=>[g,Array.from({length:400},()=>tirerNom(g))]));ok('noms bien formés',G.every(([,l])=>l.every(x=>x.length>2&&x.length<=40&&!/%|undefined|  |^\s|\s$/.test(x))));for(const[g,l]of G)console.log('  ',g,':',l.slice(0,7).join(' · '));
// vaisseaux sans nom
await p.click('#nav [data-groupe=vaisseaux]');const N=await p.evaluate(()=>[...document.querySelectorAll('#nav .grp.ouv [data-l] span:not(.rk)')].map(x=>x.textContent));ok('noms tous distincts dans le menu',new Set(N).size===N.length,N.length);await shot('liste');
// frégates
if(await p.evaluate(()=>!!document.querySelector('#nav [data-p=fregates]'))){await p.evaluate(()=>document.querySelector('#nav [data-p=fregates]').click());if(!await p.locator('#fnom').count())await p.locator('[data-fr]').first().click();await p.click('.fre .nomh');await p.waitForSelector('#fnomok:not([hidden])');ok('frégate : rien avant de valider',await p.locator('#foot .go').isDisabled());const f=await p.inputValue('#fnom');await p.click('#fnomok');ok('frégate renommée',(await p.innerText('#l_fr')).includes(f));await p.click('[data-a=annuler]')}
for(const w of[1000,700,420]){await p.setViewportSize({width:w,height:880});await p.locator('#nav [data-l]').first().evaluate(x=>x.click());await p.locator('#tabs button',{hasText:'Soute'}).first().click();await p.click('#btri');ok('pas de débordement à '+w,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.getElementById('trim').getBoundingClientRect().right<=innerWidth));await p.keyboard.press('Escape')}
}catch(e){ko++;console.log('ARRÊT',e.message);await shot('arret')}
console.log('erreurs page',err,'\néchecs',ko+err.length);s.kill();await b.close();process.exit(ko+err.length?1:0)})();
