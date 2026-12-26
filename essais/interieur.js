// L'aménagement intérieur des corvettes : fenêtres, meubles, escaliers, vue par étage. node essais/interieur.js <dossier d'une sauvegarde qui contient une corvette>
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
const av=await relire(),nav=await nombre(),compter=(l,id)=>l.filter(o=>o.ObjectID==='^'+id).length;
// Les règles : chaque fenêtre, meuble et escalier posé en jeu retrouve sa place
const R=await p.evaluate(P=>{const ko=[],n={F:0,M:0,S:0};P.forEach((x,i)=>{const g=genreI(x.id);if(!g)return;n[g]++;if(!places(P.filter((_,j)=>j!==i),[[x]]).some(q=>q.N[0].p.every((v,k)=>Math.abs(v-x.p[k])<.02)&&q.N[0].a.every((v,k)=>Math.abs(v-x.a[k])<.02)))ko.push(x.id)});
 const d={u:[0,1,0],a:[0,0,1],c:0},h=(id,y,z=0)=>({id,p:[0,y,z],...d}),l=(P,id)=>places(P,[[{id,p:[0,0,0],...d}]]),un=[h('B_HAB1_A',3)],deux=[h('B_HAB1_A',3),h('B_HAB1_A',6)];
 const F=l(un,'B_WALL_WIND0'),M=l(un,'B_WALL_BUNK0'),S=l(deux,'B_STAIRS0'),voisines=[h('B_HAB1_A',3),h('B_HAB1_A',3,6)];
 return{ko,n,F:F.length,M:M.map(q=>q.N[0].a+''),S:S.map(q=>q.N[0].p[1]),sans:l(un,'B_STAIRS0').length,double:l([...deux,S[0].N[0]],'B_STAIRS0').length,voisines:l(voisines,'B_WALL_WIND0').length,pris:l([...un,M[0].N[0]],'B_WALL_KITC0').length,sousFenetre:l([...un,F.find(q=>q.N[0].a[0]).N[0]],'B_WALL_KITC0').length,
  sym:symetrique(M[0].N[0]).p[0]===-M[0].N[0].p[0],cargo:symetrique({id:'B_WALL_CARG0',...d,p:[3,3,0]}),compte:[F[0].N[0],M[0].N[0]].filter(compte).length,
  modeles:CV.k.at(-1)[1].flat().filter(i=>!MESH.Corvette.o[i])}},av.pieces);
ok(`chaque aménagement du jeu retrouve sa place (${JSON.stringify(R.n)})`,!R.ko.length);if(R.ko.length)console.log(R.ko);
ok('fenêtre : les quatre parois',R.F===4);ok('meuble : gauche et droite, face à l’intérieur',R.M.length===2&&new Set(R.M).size===2);ok('escalier : seulement sous un habitacle, deux sens',R.S+''==='3,3'&&R.sans===0&&R.double===0);
ok('pas de fenêtre entre deux habitacles',R.voisines===6);ok('une paroi ne sert qu’une fois',R.pris===1&&R.sousFenetre===1);ok('symétrie, sauf les porte-bagages',R.sym&&R.cargo===null);ok('les fenêtres ne comptent pas',R.compte===1);ok('tout a un modèle 3D',!R.modeles.length);
// La vue intérieure et ses étages
await photo('dehors');ok('vue d’ensemble au départ',!await dedans()&&!await p.locator('#at_etg').count());await p.click('[data-a=at_dedans]');const [,E]=await etage();ok('vue intérieure',await dedans());await photo('etage1');
if(E>1){await p.keyboard.press('PageUp');ok('Page haut monte',(await etage())[0]===2);await photo('etage2');await p.keyboard.press('PageDown');ok('Page bas descend',(await etage())[0]===1);await p.keyboard.press('PageDown');ok('pas plus bas que le premier',(await etage())[0]===1);for(let i=1;i<E;i++)await p.click('[data-a=at_haut]');ok('les boutons aussi',(await etage())[0]===E&&await p.locator('[data-a=at_haut]').isDisabled());await photo('dernier')}
await p.click('[data-a=at_dedans]');ok('et l’on ressort',!await dedans());
await p.click('[data-a=at_sym]');await genre('Aménagement intérieur');ok('vingt aménagements proposés',await p.locator('#atk button').count()===20);
await piece('B_WALL_BUNK0');ok('choisir un meuble fait entrer',await dedans());let n=await nombre();ok('couchette posée',await poser('couchette')&&await nombre()===n+1);
await p.keyboard.press('Escape');await genre('Coque');await p.locator('#atk button').first().click();ok('choisir une coque fait ressortir',!await dedans());await p.keyboard.press('Escape');await genre('Aménagement intérieur');
await piece('B_WALL_WIND0');ok('une fenêtre se pose aussi de l’extérieur',!await dedans());n=await nombre();ok('fenêtre posée, sans compter',await poser('fenetre')&&await nombre()===n);await p.keyboard.press('Escape');
// Un porte-bagages qui n'y est pas encore
const lib=await p.evaluate(P=>[...Array(10).keys()].map(i=>'B_WALL_CARG'+i).find(i=>!P.some(x=>x.id===i)),av.pieces);
if(lib){await piece(lib);n=await nombre();ok('porte-bagages posé',await poser('coffre')&&await nombre()===n+1);ok('un seul : la pose s’arrête, il reste choisi',!await p.locator('[data-a=at_stop]').count()&&await p.locator('[data-a=at_retirer]').count()===1&&!await p.locator('[data-a=at_copier]').count());await photo('choisi');
 ok('les boutons du bas ne se chevauchent pas',await p.evaluate(()=>{const r=[...document.querySelectorAll('#ato>*,#foot')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);return r.every((a,i)=>r.every((b,j)=>j<=i||a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1))}));
 ok('il est grisé',await p.locator(`[data-atp=${lib}].lim`).count()===1);await piece(lib);ok('et refusé',!await p.locator('[data-a=at_stop]').count()&&/un seul de chaque/.test(await p.innerText('#msg')));await p.hover(`[data-atp=${lib}]`);ok('son infobulle dit quel coffre',(await p.innerText('#atinfo')).includes('coffre '+lib.at(-1)));
 await p.click('[data-a=at_couleurs]');await p.click('[data-att="130"]');await p.click('[data-a=at_deplacer]');ok('déplacé',await poser()&&await nombre()===n+1);await p.keyboard.press('Escape')}
const esc=await p.evaluate(P=>places(P,[[{id:'B_STAIRS0',p:[0,0,0],u:[0,1,0],a:[0,0,1],c:0}]]).length,av.pieces);await piece('B_STAIRS0');if(esc){ok('escalier posé',await poser('escalier',1));await p.keyboard.press('Escape')}else ok('escalier impossible signalé',/Aucun endroit/.test(await p.innerText('#msg')));
// Enregistrer et relire
await p.click('[data-a=revoir]');await p.waitForSelector('dialog[open]');console.log((await p.innerText('dialog')).split('\n').slice(0,12).join(' | '));await p.click('[data-a=ecrire]');await p.waitForFunction(()=>!document.getElementById('dlg').open||/Rien/.test(document.getElementById('dt').textContent),null,{timeout:30000});ok('enregistrée',!await p.locator('dialog[open]').count());
const ap=await relire(),plus=id=>compter(ap.objets,id)-compter(av.objets,id);
ok('tout est écrit',plus('B_WALL_BUNK0')===1&&plus('B_WALL_WIND0')===1&&(!lib||plus(lib)===1)&&plus('B_STAIRS0')===(esc?1:0));if(lib)ok('sa couleur aussi',(ap.objets.find(o=>o.ObjectID==='^'+lib).UserData&255)===130);
ok('même forme que les pièces du jeu',ap.objets.every(o=>Object.keys(o)+''===Object.keys(av.objets[0])+''));ok('les pièces d’avant n’ont pas bougé',av.objets.every(o=>ap.objets.some(q=>JSON.stringify(q)===JSON.stringify(o))));
ok('chacun à sa place après relecture',await p.evaluate(P=>P.every((x,i)=>!genreI(x.id)||libresI(P.filter((_,j)=>j!==i))(x)),ap.pieces));
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500));await p.screenshot({path:'/tmp/in-arret.png'})}
console.log('erreurs page',err);console.log('échecs',ko+err.length);await b.close();s.kill();process.exit(ko+err.length?1:0)})();
