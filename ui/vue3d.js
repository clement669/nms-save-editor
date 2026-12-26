/* Aperçu 3D. Chaque type de vaisseau ou de multi-outil a son fichier de modèles, chargé au premier affichage ; en attendant, on montre les vignettes. */
/* NMSE: the 3D preview stands on its own too (three.js + one model file per ship type, see paquets/donnees).
   A WebView2 control would be enough to show it inside a WinForms window. */
const MESH={};
/* Pièces affichées d'un multi-outil : dans chaque groupe du modèle, une seule option reste. pick fixe un choix, graine décide du reste.
   Ce tirage n'est pas celui du jeu : sans pick, l'aperçu n'est qu'un exemple. */
function piecesOutil(ty,{pick={},graine='0x1'}){const M=MESH[ty],on=new Set([-1]);let k=[...graine].reduce((a,c)=>(a*31+c.charCodeAt())%2147483647,7);const rnd=()=>(k=k*16807%2147483647)/2147483647;for(let i=0;i<4;i++)rnd();
 for(const [p,pf,o] of M.gr){const x=rnd();if(!on.has(p))continue;const w=o.map(i=>/RARE/.test(M.n[i])?.25:/NULL|NONE|EMPTY/.test(M.n[i])?.6:1),W=w.reduce((a,b)=>a+b),q=o.find(i=>M.n[i]===pick[pf]);
  let t=x*W,j=0;while(j<o.length-1&&(t-=w[j])>0)j++;on.add(q??o[j])}
 return on}
/* Corvette : chaque pièce de la sauvegarde choisit ses modèles selon les pièces voisines auxquelles elle est accrochée, avec les règles du jeu.
   Rend des [modèle, matrice, couleur, rang de la pièce, paroi]. paroi = vers où regarde l'intérieur, quand le modèle n'est qu'une paroi d'habitacle. */
function assemblerCorvette(C,pieces){
 const cle=p=>p.map(x=>Math.round(x*4)).join(),ici=new Map,L=[];
 for(const [n,{id,p,u,a,c}] of pieces.entries()){const o=C.o[id];if(!o)continue;
  const r=[u[1]*a[2]-u[2]*a[1],u[2]*a[0]-u[0]*a[2],u[0]*a[1]-u[1]*a[0]],m=[r[0],u[0],a[0],p[0],r[1],u[1],a[1],p[1],r[2],u[2],a[2],p[2]];
  const pts=C.a[o[0]].map(([n,q,so,en])=>({n,so,en,k:[0,4,8].map(i=>m[i]*q[0]+m[i+1]*q[1]+m[i+2]*q[2]+m[i+3])})),x={o,m,pts,c,n};L.push(x);
  for(const t of pts){const k=cle(t.k);ici.has(k)||ici.set(k,[]);ici.get(k).push([x,t])}}
 const autour=(x,t)=>{const v=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)for(const [y,q] of ici.get(t.k.map((c,n)=>Math.round(c*4)+[i,j,k][n]).join())||[])if(y!==x)v.push(q);return v};
 const tient=(x,[nom,sortie,v])=>v===+x.pts.some(t=>t.n===nom&&autour(x,t).some(q=>sortie?q.en.includes(sortie):t.so.some(s=>q.en.includes(s))||t.en.some(s=>q.so.includes(s))));
 const vus=[];for(const x of L)for(const [mod,loc,ou,...cs] of x.o[1]){const f=([o,...l])=>o?l.some(c=>tient(x,c)):l.every(c=>tient(x,c));if(cs.length&&!(ou?cs.some(f):cs.every(f)))continue;const M=loc?multiplier(x.m,loc):x.m;vus.push([mod,M,x.c,x.n,cs.some(c=>c.some(t=>/^SnapPoint_(Int)?[NSEW]\d/.test(t[0])))?[M[2],M[6],M[10]]:null])}
 return vus}
/* Zones à peindre des deux images de corvette : haut, bas, teinte de la moitié gauche, puis de la droite. Tout le reste est de la
   tôle nue, qui garde la couleur de l'image du jeu dans toutes les finitions. Pour les détails extérieurs (ext), dont les
   contours sont en biais, le masque du jeu dit la teinte de chaque pixel : blanc la première, gris la seconde, noir aucune. */
const CV_ZONES={trim:[[.125,.25,0,0],[.25,.375,1,1],[.375,.486,1,0]],ext:[[0,.03,0,0],[.03,.059,1,1],[.176,.704,0,1],[.75,.814,1,1]]};
const multiplier=(a,b)=>[0,4,8].flatMap(i=>[0,1,2,3].map(j=>a[i]*b[j]+a[i+1]*b[4+j]+a[i+2]*b[8+j]+(j===3?a[i+3]:0)));
/* Vaisseaux que le jeu n'assemble pas pièce par pièce : leur forme vient du numéro d'apparence, et leurs modèles se lisent comme ceux d'un multi-outil. */
const SANS_PIECES=['Exotique','Vivant','Spectre'],estVaisseau=ty=>!!DON.pieces[ty]||ty==='Corvette'||SANS_PIECES.includes(ty);
/* Un fichier de modèles n'est chargé qu'une fois, même si deux vues le demandent. */
const chargements={},chargerModeles=ty=>chargements[ty]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=(ty==='Perso'?'':estVaisseau(ty)?'ship-':'tool-')+ty.toLowerCase()+'.js';s.onload=()=>MESH[ty]?ok():no();s.onerror=no;document.head.append(s)});
/* En attendant un modèle : une silhouette grise. Si la 3D manque, on montre les images des pièces. */
const silhouette=n=>`<span class="sil"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg></span>`;
/* Une vue a son propre rendu : la grande, que l'on tourne à la souris, et celle qui dessine les petites images des listes. */
const creerVue=()=>{
 const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,geo={},
  /* couleur, rugosité, métal, image, relief. Les zones à repeindre du jeu sont en gris dans l'image : la couleur vient d'ici. */
  LAY={paint:[0xd9d3c4,.5,.2],accent:[0xa84a2c,.5,.2],accent2:[0x3f4d57,.5,.2],dark:[0x4a4c4f,.6,.5],glass:[0x14323f,.15,.7],sail:[0xd99a1c,.4,.3],cuivre:[0xcc8a66,.35,.8],glow:[0xb884ff,1,0],interieur:[0x8d8f8c,.6,.2],lueur:[0xffdf9e,1,0],feuille:[0x4f8a3c,.8,0],verre:[0x9fd0d8,.1,.3],
   intc:[0xffffff,.6,.3,'intc'],intd:[0xffffff,.6,.3,'intd'],inta:[0xffffff,.6,.3,'inta'],intb:[0xffffff,.6,.3,'intb'],introug:[0xffffff,.7,.1,'introug'],atlas:[0xff4a30,1,0],
   sci:[0xffffff,.5,.2,'sci',1],metal:[0xc4c8cc,.45,.7,'metal'],pieces:[0xffffff,.5,.5,'pieces',1],detail1:[0xd9d3c4,.5,.2,'detail',1],detail2:[0xa84a2c,.5,.2,'detail',1],
   moteurb:[0xffffff,.5,.4,'moteurb'],moteurc:[0xffffff,.5,.4,'moteurc'],marques:[0xffffff,.7,0,'marques'],voile:[0x12a3ad,.4,.3,'voile']},
  DECOUPE=['pieces','detail1','detail2','marques'];
 let R,scene,cam,ship,mats,peint='',teintes,yaw=.75,pitch=.32,dist=1,host,key,auto=!matchMedia('(prefers-reduced-motion:reduce)').matches,rad=6,tool=false,type,lumieres;
 const flat=(box,ids)=>{box.innerHTML='<div class="pcs">'+(Array.isArray(ids)&&typeof ids[0]==='string'?ids:[]).map(id=>icone(CAT[id][1])).join('')+'</div>'};
 function init(fixe){R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.outputEncoding=THREE.sRGBEncoding;R.setPixelRatio(Math.min(devicePixelRatio,2));
  scene=new THREE.Scene;cam=new THREE.PerspectiveCamera(28,1,.1,200);scene.add(new THREE.HemisphereLight(0xcfeaf2,0x24403f,.75));
  const sun=new THREE.DirectionalLight(0xffe2bd,1.12);sun.position.set(5,7,6);scene.add(sun);const rim=new THREE.DirectionalLight(0x7fd8e0,.7);rim.position.set(-6,3,-6);scene.add(rim);lumieres=[scene.children[0],sun,rim];mats={};if(!fixe)ecoute()}
 /* Images en route : une petite image attend qu'elles soient toutes là. Une image introuvable ne bloque rien. */
 let enRoute=0,attentes=[];const lue=()=>{if(!--enRoute){attentes.forEach(f=>f());attentes=[]}},imagesLues=()=>enRoute?new Promise(f=>attentes.push(f)):null;
 /* Plusieurs images arrivent souvent ensemble : on ne redessine qu'une fois. */
 let prevu=0;const bientot=()=>{prevu||=requestAnimationFrame(()=>{prevu=0;if(host&&ship)paint()})};
 const charge=new THREE.TextureLoader,image=(n,couleur)=>{enRoute++;const t=charge.load('tex-'+n+'.webp',()=>{lue();bientot()},undefined,lue);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(couleur)t.encoding=THREE.sRGBEncoding;return t};
 /* Corvette : les zones à peindre de l'image du jeu prennent la teinte de la pièce. f = finition : 0 brillante, 1 brillante inversée, 2 patinée, 3 métallique. */
 const GRAIN=.88;/* laisse aux teintes claires de quoi montrer leur grain et leurs joints */
 const peinte=(n,f,p)=>{const c=document.createElement('canvas');c.width=c.height=4;const t=new THREE.CanvasTexture(c);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;
  enRoute++;const i=new Image,mq=n==='ext'&&new Image,pret=()=>{if(!i.naturalWidth||mq&&!mq.naturalWidth)return;c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const T=DON.teintes[p]||DON.teintes[99];
   if(mq){const k=document.createElement('canvas');k.width=c.width;k.height=c.height;const y=k.getContext('2d');y.imageSmoothingEnabled=false;y.drawImage(mq,0,0,k.width,k.height);const Q=y.getImageData(0,0,k.width,k.height).data,D=x.getImageData(0,0,c.width,c.height),q=D.data,C=T.map(t=>[1,3,5].map(k=>parseInt(t.slice(k,k+2),16)));
    // chaque bande garde son grain : la clarté de l'image, rapportée à la moyenne de sa bande et de sa teinte
    for(const [y0,y1] of CV_ZONES.ext){const a=Math.round(y0*c.height)*c.width*4,b=Math.round(y1*c.height)*c.width*4,S=[0,0],N=[0,0],z=o=>Q[o]>192?0:Q[o]>64?1:-1;for(let o=a;o<b;o+=4){const g=z(o);if(g>=0){S[g]+=Math.max(q[o],q[o+1],q[o+2]);N[g]++}}
     for(let o=a;o<b;o+=4){const g=z(o);if(g>=0){const e=GRAIN*Math.max(q[o],q[o+1],q[o+2])/(S[g]/N[g]);for(let k=0;k<3;k++)q[o+k]=C[g][k]*e}}}
    x.putImageData(D,0,0)}
   else
   for(const [y0,y1,g,d] of CV_ZONES[n])[[0,.5,g],[.5,1,d]].forEach(([a,b,z])=>{if(z===null)return;if(n==='trim'&&f===1)z=1-z;const [r,v,l]=[1,3,5].map(k=>parseInt(T[z].slice(k,k+2),16)),X=a*c.width|0,Y=Math.round(y0*c.height),W=b*c.width-X|0,H=Math.round(y1*c.height)-Y,D=x.getImageData(X,Y,W,H),q=D.data;
    let s=0;for(let k=0;k<q.length;k+=4)s+=Math.max(q[k],q[k+1],q[k+2]);s/=q.length/4;for(let k=0;k<q.length;k+=4){const e=GRAIN*Math.max(q[k],q[k+1],q[k+2])/s;q[k]=r*e;q[k+1]=v*e;q[k+2]=l*e}x.putImageData(D,X,Y)});
   t.dispose();t.needsUpdate=true;lue();bientot()};i.onload=pret;i.onerror=lue;if(mq){mq.onload=pret;mq.onerror=lue;mq.src='tex-cv-ext-teinte.webp'}i.src='tex-cv-'+n+(n==='trim'&&f!==2?0:f)+'.webp';return t};
 /* Ce qui brille : deux images du jeu par finition, l'une dit où la surface est lisse ou métallique, l'autre son relief. Toutes les teintes les partagent. */
 const communes={},commune=n=>communes[n]??=image(n),reflet=(n,f)=>{const r=n==='trim'&&f>1?f:0,m=commune('cv-'+n+r+'-reflet');return{roughnessMap:m,metalnessMap:m,roughness:1,metalness:1,normalMap:commune('cv-'+n+(n==='trim'&&f===2?2:0)+'-relief')}};
 /* Ce qui se reflète : un ciel d'espace, un soleil chaud et une lueur froide. Le décor est calculé une seule fois, en petit. */
 let decor;function ciel(){if(decor)return decor;const s=new THREE.Scene,pan=(c,k,w,h,p)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:THREE.DoubleSide}));m.position.set(...p);m.lookAt(0,0,0);s.add(m)};
  const g=new THREE.SphereGeometry(30,32,16),P=g.attributes.position,C=[];for(let i=0;i<P.count;i++){const y=P.getY(i)/30,c=new THREE.Color(0x0b2229).lerp(new THREE.Color(y>0?0x34606d:0x05090b),Math.min(1,Math.abs(y)*1.4)).convertSRGBToLinear();C.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));s.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  pan(0xffe2bd,7,9,9,[12,16,14]);pan(0x7fd8e0,3,16,5,[-18,8,-16]);pan(0xbfe6ee,1.2,40,3,[0,3,-26]);pan(0xbfe6ee,.8,3,40,[26,4,0]);
  const G=new THREE.PMREMGenerator(R);decor=G.fromScene(s,.02).texture;G.dispose();return decor}
 /* Une matière est fabriquée à sa première utilisation, pour ne charger que les images utiles. */
 function matiere(k){if(mats[k])return mats[k];const d=type!=='Corvette'&&MESH[type]?.m?.[k];if(d)return mats[k]=matiereOutil(d);
  if(k.includes(':')){const [n,f,p]=k.split(':');return mats[k]=new THREE.MeshStandardMaterial({color:0xe2e2e2,map:peinte(n,+f,p),...reflet(n,+f),envMap:ciel(),envMapIntensity:.5,side:THREE.DoubleSide})}
  if(k.startsWith('lampe'))return mats[k]=new THREE.MeshBasicMaterial({map:image(k,true),transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const [h,r,m,img,relief]=LAY[k]||LAY.paint,o={color:(teintes?.[k]?new THREE.Color(...teintes[k]):new THREE.Color(h)).convertSRGBToLinear()};
  // Sur une corvette, c'est un dôme de verre rouge, ombré en jeu, et non une lampe
  if(k==='atlas'&&type==='Corvette')return mats[k]=new THREE.MeshStandardMaterial({color:new THREE.Color(0x9e1318).convertSRGBToLinear(),emissive:new THREE.Color(0x4a0508).convertSRGBToLinear(),roughness:.35,metalness:.1,envMap:ciel(),envMapIntensity:.5,side:THREE.DoubleSide});
  if(k==='glow'||k==='lueur'||k==='atlas')return mats[k]=new THREE.MeshBasicMaterial(o);
  Object.assign(o,{roughness:r,metalness:m*.5,side:THREE.DoubleSide});if(img)o.map=image(img,true);if(relief)o.normalMap=image(img+'-relief');
  if(DECOUPE.includes(k))Object.assign(o,{alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  if(type==='Corvette'){o.envMap=ciel();o.envMapIntensity=.5}if(k==='voile')Object.assign(o,{transparent:true,depthWrite:false});if(k==='verre')Object.assign(o,{transparent:true,opacity:.3,depthWrite:false});
  return mats[k]=new THREE.MeshStandardMaterial(o)}
 /* L'image d'un calmar est rouge : pour en montrer un autre, ses parties rouges prennent la couleur demandée, avec leurs ombres. */
 const reteinte=(n,hex)=>{const c=document.createElement('canvas');c.width=c.height=4;const t=new THREE.CanvasTexture(c),i=new Image,C=[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16));t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;enRoute++;
  i.onload=()=>{c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const D=x.getImageData(0,0,c.width,c.height),q=D.data;
   for(let k=0;k<q.length;k+=4){const m=Math.max(q[k+1],q[k+2]),a=Math.max(0,Math.min(1,((q[k]-m)/(q[k]||1)-.2)*2.5)),e=q[k]/200;if(a)for(let j=0;j<3;j++)q[k+j]=q[k+j]*(1-a)+Math.min(255,C[j]*e)*a}
   x.putImageData(D,0,0);t.dispose();t.needsUpdate=true;lue();bientot()};i.onerror=lue;i.src='tex-'+n+'.webp';return t};
 /* Multi-outils : p = couleur unie, g = lumière, t = image, d = image découpée, a et l = image lumineuse. */
 function matiereOutil([s,x,y,z]){if(s==='p'||s==='g'){const color=new THREE.Color(x).convertSRGBToLinear();return s==='g'?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:y,metalness:z*.5,side:THREE.DoubleSide})}
  const map=teintes?.[x]?reteinte(x,teintes[x]):image(x,true);if(s==='a')return new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});
  if(s==='l')return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  return new THREE.MeshStandardMaterial({map,roughness:.5,metalness:z*.5,side:THREE.DoubleSide,...(y?{normalMap:image(x+'-relief')}:{}),...(s==='d'?{alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}:{})})}
 function ecoute(){
  const c=R.domElement;let d=null,part;c.addEventListener('pointerdown',e=>{d=[e.clientX,e.clientY];part=[...d,e.button===2||e.shiftKey];auto=false;c.setPointerCapture(e.pointerId)});c.addEventListener('contextmenu',e=>at&&e.preventDefault());
  c.addEventListener('pointermove',e=>{if(!d)return at?.survol(e.offsetX,e.offsetY);if(at){if(Math.hypot(e.clientX-part[0],e.clientY-part[1])<4&&!part[3])return;part[3]=true;if(part[2]){glisser(e.clientX-d[0],e.clientY-d[1]);d=[e.clientX,e.clientY];return paint()}}yaw-=(e.clientX-d[0])*.01;pitch=Math.max(-.5,Math.min(1.3,pitch+(e.clientY-d[1])*.008));d=[e.clientX,e.clientY];paint()});
  c.addEventListener('pointerup',e=>{const clic=at&&d&&!part[3]&&e.button===0,droit=at&&d&&!part[3]&&e.button===2;d=null;if(droit)at.clicDroit?.(e.offsetX,e.offsetY);if(clic)at.clic(e.offsetX,e.offsetY,part[2])});c.addEventListener('pointerleave',()=>at?.survol(-1,-1));c.addEventListener('pointercancel',()=>d=null);
  c.addEventListener('wheel',e=>{if(!host.classList.contains('stage'))return;e.preventDefault();dist=Math.max(at?.12:.55,Math.min(1.8,dist*(1+Math.sign(e.deltaY)*.08)));paint()},{passive:false});
  let last=0;const loop=t=>{requestAnimationFrame(loop);if(auto&&type!=='Perso'&&host&&host.offsetParent&&t-last>30){yaw+=Math.min(60,t-last)*.00025;last=t;paint()}};requestAnimationFrame(loop);new ResizeObserver(()=>host&&paint()).observe(document.body)}
 function paint(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;
  const wide=host.id==='hero3d'&&w>560;const Z=at?.zone?.();cam.setViewOffset(w,h,wide?-w*.17:Z?(Z[2]-Z[0])/2:0,Z?Z[1]/2:0,w,h);const D=rad*dist*(type==='Perso'?4.3*Math.max(1,.62/cam.aspect):SANS_PIECES.includes(type)?4:cam.aspect<1?3.7:type==='Corvette'&&!at?2.5:3.2);cam.near=D/60;cam.far=D*4;
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*D,Math.sin(pitch)*D,Math.cos(yaw)*Math.cos(pitch)*D);cam.lookAt(0,0,0);cam.updateProjectionMatrix();
  // une corvette reflète déjà son décor : les lampes baissent, sinon le pont est ébloui
  (at?.dedans?.()?[1.25,1.25,.4]:type==='Corvette'?[.42,.72,.12]:[.75,1.12,.7]).forEach((v,i)=>lumieres[i].intensity=v);R.clippingPlanes=at?.avant?.()||[];R.render(scene,cam);R.clippingPlanes=[]}
 /* ---- L'atelier de corvettes : la même vue, où l'on désigne et pose des pièces ---- */
 let at=null;const glisser=(x,y)=>{const k=rad*dist*1.25/host.clientHeight,d=new THREE.Vector3(1,0,0).applyQuaternion(cam.quaternion).multiplyScalar(x*k).add(new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion).multiplyScalar(-y*k));ship.position.add(d)};
 const assembler=(P,mat,des=0)=>{const g=new THREE.Group;for(const [n,m,c,i,mur] of assemblerCorvette(MESH.Corvette,P))if(i>=des)for(const [lay,q,...k] of MESH.Corvette.m[n]){const o=new THREE.Mesh(part('Corvette',q),mat||matiere(CV_ZONES[lay]?lay+':'+(c>>>24&3)+':'+(c&255):lay));o.matrixAutoUpdate=false;o.matrix.set(...(k.length?multiplier(m,k):m),0,0,0,1);o.userData={i,mur,x:P[i]};g.add(o)}return g};
 const etendue=l=>{const b=new THREE.Box3;l.forEach(o=>{o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix))});return b};
 function atelier(box,suivi){
  if(!R)init();if(host!==box){host=box;box.innerHTML='';box.append(R.domElement)}
  retirer();if(peint||type!=='Corvette'){peint='';teintes=undefined;mats={}}type='Corvette';tool=false;key='';auto=false;at=suivi;ship=new THREE.Group;scene.add(ship);
  const teinter=(c,o,x)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,...x});
  const M={choix:teinter(0xffcf3f,.5),pose:teinter(0x4fe0c8,.62),faute:teinter(0xff5a46,.55)},G={};
  const dessin=document.createElement('canvas');dessin.width=dessin.height=32;{const x=dessin.getContext('2d');x.fillStyle='#fff';x.beginPath();x.arc(16,16,14,0,7);x.fill()}const rond=new THREE.CanvasTexture(dessin);
  /* Vue intérieure : seul l'étage choisi reste, coupé sous le plafond. Les parois tournées vers nous s'effacent, et les meubles
     qui s'y adossent deviennent transparents. L'extérieur disparaît. */
  let etage=null,avant=null;const trait=new THREE.LineBasicMaterial({color:0x9fe6ea,transparent:true,opacity:.2,depthWrite:false}),aretes=g=>g.userData.aretes??=new THREE.EdgesGeometry(g,28);
  const HAUT=2.45,BAS=-.2,voile=teinter(0xbfe6ee,.16),plans=[new THREE.Plane(new THREE.Vector3(0,-1,0),0),new THREE.Plane(new THREE.Vector3(0,1,0),0)];
  const regard=new THREE.Vector3,niveau=()=>ship.position.y+etage;
  function effacer(){for(const n of ['corps','choix','faute'])for(const o of G[n]?.children||[]){const d=o.userData,s=etage===null?'':suivi.sorte(d.x),e=o.matrix.elements,m=d.mur||s==='meuble'&&!d.sol&&[e[8],e[9],e[10]];
     // à nous de face : l'intérieur de la paroi regarde du côté opposé à la caméra
     const dos=!!s&&!!m&&m[0]*regard.x+m[2]*regard.z<-.2;o.visible=!s||s!=='dehors'&&Math.abs(d.x.p[1]-etage)<.5&&!(dos&&s!=='meuble');
     if(n==='corps'){d.mat??=o.material;d.voile=dos&&s==='meuble';o.material=d.voile?voile:d.mat}}}
  suivi.dedans=()=>etage!==null;suivi.avant=()=>{regard.copy(cam.position).normalize();effacer();if(G.points)G.points.material.depthTest=etage===null;if(etage===null)return[];plans[0].constant=niveau()+HAUT;plans[1].constant=-niveau()-BAS;return plans};
  /* De l'intérieur, ce qui est dehors à cet étage reste visible en fil de fer : on sait ce qu'il y a derrière une paroi. */
  function fils(){let g=null;if(etage!==null){g=new THREE.Group;const b=new THREE.Box3;for(const o of G.corps.children){if(suivi.sorte(o.userData.x)!=='dehors')continue;o.geometry.boundingBox||o.geometry.computeBoundingBox();b.copy(o.geometry.boundingBox).applyMatrix4(o.matrix);
    if(b.min.y>etage+HAUT||b.max.y<etage+BAS)continue;const l=new THREE.LineSegments(aretes(o.geometry),trait);l.matrixAutoUpdate=false;l.matrix.copy(o.matrix);g.add(l)}}mettre('fils',g)}
  const montres=()=>etage===null?G.corps.children:G.corps.children.filter(o=>suivi.sorte(o.userData.x)==='piece'&&Math.abs(o.userData.x.p[1]-etage)<.5);
  const mettre=(n,g)=>{if(G[n]){ship.remove(G[n]);if(G[n].isPoints)G[n].geometry.dispose()}G[n]=g;if(g)ship.add(g)};
  const rayon=new THREE.Raycaster,v=new THREE.Vector3,ecran=p=>{v.set(...p).add(ship.position).project(cam);return[(v.x+1)*host.clientWidth/2,(1-v.y)*host.clientHeight/2,v.z]};
  const A={
   /* pieces = toute la corvette, choix et fautes = rangs à mettre en couleur */
   montrer(P,choix=[],fautes=[]){mettre('corps',assembler(P));fils();const C=new Set(choix),F=new Set(fautes);
    for(const [n,S,m] of [['choix',C,M.choix],['faute',F,M.faute]]){const g=new THREE.Group;if(S.size)for(const o of G.corps.children)if(S.has(o.userData.i)){const q=new THREE.Mesh(o.geometry,m);q.matrixAutoUpdate=false;q.matrix.copy(o.matrix);q.userData=o.userData;g.add(q)}mettre(n,g)}},
   /* La pièce à poser se dessine avec ses voisines en tête : une arme bascule contre la paroi avant même d'être posée. */
   fantome(P,reste=[]){mettre('pose',P&&assembler([...reste,...P],M.pose,reste.length))},
   points(l){if(!l?.length)return mettre('points',null);const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(l.flat()),3));mettre('points',new THREE.Points(g,new THREE.PointsMaterial({map:rond,alphaTest:.4,color:0x7ff5df,size:14,sizeAttenuation:false,transparent:true,opacity:.95})))},
   /* y = le sol de l'étage à montrer de l'intérieur, ou null pour la vue d'ensemble. */
   interieur(y){if(y===etage)return;const e0=etage;A.changer(y);if(etage!==e0)fils()},
   changer(y){if(etage===null){avant=[pitch,dist,rad,ship.position.clone()];pitch=Math.max(pitch,.95);etage=y;A.cadrer()}else if(y===null){etage=null;if(avant){[pitch,dist,rad]=avant;ship.position.copy(avant[3])}avant=null}else{etage=y;A.cadrer()}},
   cadrer(){const l=montres(),b=etendue(l);if(b.isEmpty())return;const c=b.getCenter(new THREE.Vector3);ship.position.set(-c.x,-c.y,-c.z);rad=b.getSize(new THREE.Vector3).length()/2;dist=1;
    /* Toute la corvette à l'écran, centrée : on mesure ce que l'on voit, puis on corrige. */
    const [zg,zb,zd]=suivi.zone?.()||[0,0,0],W=host.clientWidth,H=host.clientHeight,tx=(zg-zd)/W,ty=zb/H,fx=(W-zg-zd)/W,fy=(H-zb)/H;
    for(let n=0;n<5;n++){paint();ship.updateMatrixWorld(true);const e=[9,9,-9,-9];
     for(const o of l){const q=o.geometry.boundingBox;for(let k=0;k<8;k++){v.set((k&1?q.max:q.min).x,(k&2?q.max:q.min).y,(k&4?q.max:q.min).z).applyMatrix4(o.matrixWorld).project(cam);e[0]=Math.min(e[0],v.x);e[1]=Math.min(e[1],v.y);e[2]=Math.max(e[2],v.x);e[3]=Math.max(e[3],v.y)}}
     glisser((tx-(e[0]+e[2])/2)/2*W,-(ty-(e[1]+e[3])/2)/2*H);dist=Math.max(.12,Math.min(1.8,dist*Math.max((e[2]-e[0])/fx,(e[3]-e[1])/fy)/1.84))}},
   /* Ce qui bouche la vue d'une fenêtre : le rang de la pièce la plus gênante, ou -1. On lance des rayons vers l'extérieur, sur huit mètres. */
   bouche(x,hote){ship.updateMatrixWorld(true);const o=new THREE.Vector3(...x.p).add(ship.position),d=new THREE.Vector3(...x.a).negate(),c=new THREE.Vector3(0,1,0).cross(d),n={};let t=0;const l=G.corps.children.filter(m=>m.userData.i!==hote&&suivi.sorte(m.userData.x)!=='meuble');rayon.far=8;
    for(const k of[-1,-.5,0,.5,1])for(const h of[.9,1.5,2.1]){rayon.set(v.copy(o).addScaledVector(c,k).addScaledVector(d,.2).setY(o.y+h),d);const r=rayon.intersectObjects(l,false)[0];if(r){t++;const i=r.object.userData.i;n[i]=(n[i]||0)+1}}
    rayon.far=Infinity;return t>=6?+Object.keys(n).sort((a,b)=>n[b]-n[a])[0]:-1},
   /* La pièce sous la souris, ou -1. */
   sous(x,y){scene.updateMatrixWorld();rayon.setFromCamera({x:x/host.clientWidth*2-1,y:1-y/host.clientHeight*2},cam);const l=rayon.intersectObjects(G.corps.children.filter(o=>o.visible),false).filter(h=>etage===null||h.point.y<niveau()+HAUT&&h.point.y>niveau()+BAS);return(l.find(h=>!h.object.userData.voile)||l[0])?.object.userData.i??-1},
   ecran,peindre:()=>host===box&&paint(),pret:()=>host===box&&at===suivi,tourner(y,p){yaw=y;pitch=p}};
  return A}
 const load=chargerModeles;
 function part(ty,n){const k=ty+n;return geo[k]||(geo[k]=(()=>{const [v,i,o,u]=MESH[ty].g[n],g=new THREE.BufferGeometry,q=new Int16Array(bin(v)),f=new Float32Array(q.length);for(let n=0;n<q.length;n++)f[n]=q[n]*MESH[ty].s;
   g.setAttribute('position',new THREE.BufferAttribute(f,3));g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(i)),1));
   const e=new Int8Array(bin(o)),N=new Float32Array(q.length);for(let a=0,b=0;a<e.length;a+=2,b+=3){let x=e[a]/127,y=e[a+1]/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){const t=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(t))*(y<0?-1:1)}const l=Math.hypot(x,y,z);N[b]=x/l;N[b+1]=y/l;N[b+2]=z/l}
   g.setAttribute('normal',new THREE.BufferAttribute(N,3));if(u)g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(new Int16Array(bin(u)),x=>x/1000),2));return g})())}
 const ask=new WeakMap;
 /* ---- Le personnage : la même vue, refaite à chaque choix. L'ancien reste affiché tant que le nouveau n'est pas prêt, et la caméra ne bouge pas. ---- */
 const toilesP=new WeakMap,imageP=(c)=>{if(!toilesP.has(c)){const t=new THREE.CanvasTexture(c);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;toilesP.set(c,t)}return toilesP.get(c)};
 const retirer=()=>{if(!ship)return;scene.remove(ship);if(ship.userData.perso)ship.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})};
 let cadreP='',tourP=0;const reliefsP={},lisse=n=>reliefsP[n]??=new Promise(ok=>charge.load('tex-p-'+n+'.webp',t=>{t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;ok(t)},undefined,()=>ok(null)));
 function matiereP([genre,,,,coul],toile,rel,ref){const o={side:genre===1||genre===2?THREE.DoubleSide:THREE.FrontSide,color:new THREE.Color(...(coul||[1,1,1])).convertSRGBToLinear()};
  if(toile)o.map=imageP(toile);if(genre===2)o.alphaTest=.5;
  if(genre===5)Object.assign(o,{blending:THREE.AdditiveBlending});if(genre>2&&genre<6)Object.assign(o,{transparent:true,depthWrite:false});
  if(genre===4||genre===5||genre===7)return new THREE.MeshBasicMaterial(o);
  Object.assign(o,{roughness:.75,metalness:0,envMap:ciel(),envMapIntensity:.55});if(rel)o.normalMap=rel;if(ref)Object.assign(o,{roughnessMap:ref,metalnessMap:ref,roughness:1,metalness:.8});
  if(genre===3)o.opacity=.6;return new THREE.MeshStandardMaterial(o)}
 /* de = 'tete' pour voir la tête de près, sinon le personnage en pied. La caméra ne se recadre que si l'on change de cadre ou de peuple (sujet). */
 async function personnage(box,a,sujet='',de=''){
  if(typeof THREE==='undefined')throw 0;const tour=++tourP;if(!MESH.Perso&&!box.firstChild)box.innerHTML=silhouette('personnage');if(!MESH.Perso)await load('Perso');const l=await Personnage.habiller(a),T=Personnage.matieres(),im=await Promise.all(l.map(([,m])=>Promise.all([2,3].map(k=>T[m][k]>=0?lisse(T[m][k]):null))));if(tour!==tourP||!box.offsetParent)return;
  if(!R)init();at=null;if(host!==box){host=box;box.innerHTML='';box.append(R.domElement);cadreP=''}
  if(type!=='Perso'){yaw=.45;pitch=.08}type='Perso';tool=false;key='';if(peint){peint='';teintes=undefined}mats={};
  retirer();
  ship=new THREE.Group;ship.userData.perso=true;const b=new THREE.Box3,tete=new THREE.Box3;for(const [i,[g,m,t,h]] of l.entries()){const o=new THREE.Mesh(g,matiereP(T[m],t,...im[i]));g.computeBoundingBox();b.union(g.boundingBox);if(h)tete.union(g.boundingBox);ship.add(o)}
  // le modèle du jeu regarde vers l'arrière : on le retourne
  ship.rotation.y=Math.PI;const cadre=sujet+de;
  if(cadre!==cadreP){cadreP=cadre;dist=1;if(de==='tete'&&!tete.isEmpty()){tete.getCenter(centreP);rad=Math.max(.34,Math.min(.5,(tete.max.y-tete.min.y)*.68))}else{centreP.set(0,(b.min.y+b.max.y)/2,0);rad=(b.max.y-b.min.y)*.5}}
  ship.position.set(0,-centreP.y,centreP.z);scene.add(ship);paint()}
 const centreP=new THREE.Vector3;
 function monter(ty,ids,couleurs){const pt=JSON.stringify(couleurs||'');
  if(pt!==peint||(type==='Corvette')!==(ty==='Corvette')){peint=pt;teintes=couleurs;mats={}}const V=ty==='Corvette',T=!V&&!DON.pieces[ty],O=T&&!estVaisseau(ty);type=ty;if(tool!==O){tool=O;yaw=O?1.05:.75;pitch=O?.18:.32}retirer();ship=new THREE.Group;
   if(V)for(const [n,m,c] of assemblerCorvette(MESH[ty],ids))for(const [lay,g,...k] of MESH[ty].m[n]){const o=new THREE.Mesh(part(ty,g),matiere(CV_ZONES[lay]?lay+':'+(c>>>24&3)+':'+(c&255):lay));o.matrixAutoUpdate=false;o.matrix.set(...(k.length?multiplier(m,k):m),0,0,0,1);ship.add(o)}
   else{const D=MESH[ty].d,A=T&&piecesOutil(ty,ids),on=new Set(T?[]:ids.flatMap((i,n)=>ty==='Scientific'&&n?D[i+(n===1?'@L':'@R')]:D[i]||[]));
   for(const [need,l] of MESH[ty].c)if(T?A.has(need):need.every(x=>on.has(x)))for(const [lay,n,...m] of l){const o=new THREE.Mesh(part(ty,n),matiere(lay));if(m.length){o.matrixAutoUpdate=false;o.matrix.set(...m,0,0,0,1)}ship.add(o)}}
   ship.updateMatrixWorld(true);const b=new THREE.Box3;ship.children.forEach(o=>{o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix.elements&&o.matrixAutoUpdate?o.matrixWorld:o.matrix))});
   const c=b.getCenter(new THREE.Vector3);ship.position.set(-c.x,-c.y,-c.z);rad=b.getSize(new THREE.Vector3).length()/2;scene.add(ship)}
 /* Petite image fixe d'un objet, sur fond transparent, cadrée au plus juste. Rend l'adresse de l'image. */
 async function vignette(ty,ids,couleurs,l,h){
  if(!MESH[ty])await load(ty);if(!R)init(true);
  monter(ty,ids,couleurs);await imagesLues();
  R.setPixelRatio(1);R.setSize(l,h,false);cam.aspect=l/h;cam.clearViewOffset();[.75,1.12,.7].forEach((v,i)=>lumieres[i].intensity=type==='Corvette'?[.42,.72,.12][i]:v);
  const D=rad*4,v=new THREE.Vector3,y=tool?1.35:.75,p=tool?.12:.32;cam.near=D/60;cam.far=D*4;cam.position.set(Math.sin(y)*Math.cos(p)*D,Math.sin(p)*D,Math.cos(y)*Math.cos(p)*D);cam.lookAt(0,0,0);if(ty.startsWith('staff'))cam.rotateZ(-.45);/* un bâton, tout en longueur, se voit mieux en diagonale */cam.updateProjectionMatrix();ship.updateMatrixWorld(true);cam.updateMatrixWorld(true);
  const e=[9,9,-9,-9];for(const o of ship.children){const q=o.geometry.boundingBox;for(let k=0;k<8;k++){v.set((k&1?q.max:q.min).x,(k&2?q.max:q.min).y,(k&4?q.max:q.min).z).applyMatrix4(o.matrixWorld).project(cam);e[0]=Math.min(e[0],v.x);e[1]=Math.min(e[1],v.y);e[2]=Math.max(e[2],v.x);e[3]=Math.max(e[3],v.y)}}
  // on agrandit la partie de l'écran que l'objet occupe
  const k=Math.max(e[2]-e[0],e[3]-e[1])/2*1.06,L=l/k,H=h/k;cam.setViewOffset(L,H,((e[0]+e[2])/4+.5)*L-l/2,(.5-(e[1]+e[3])/4)*H-h/2,l,h);
  R.render(scene,cam);return R.domElement.toDataURL('image/webp',.9)}
 /* Rend la mémoire de la carte graphique. */
 const fermer=()=>{if(R){R.dispose();R.forceContextLoss()}};
 return Object.assign((box,ty,ids,couleurs)=>{at=null;const pt=JSON.stringify(couleurs||''),nk=ty+JSON.stringify(ids)+pt;ask.set(box,nk);
  if(typeof THREE==='undefined')return flat(box,ids);
  if(!MESH[ty]){box.innerHTML=silhouette(estVaisseau(ty)?'vaisseaux':'outils');if(host===box)host=null;return load(ty).then(()=>ask.get(box)===nk&&view3d(box,ty,ids,couleurs),()=>flat(box,ids))}
  try{if(!R)init()}catch{return flat(box,ids)}
  if(host!==box){host=box;box.innerHTML='';box.append(R.domElement);dist=1}
  if(nk!==key){key=nk;monter(ty,ids,couleurs)}
  paint()},{atelier,personnage,vignette,fermer,tourner:(y,p)=>{yaw=y;pitch=p;host&&paint()},charger:()=>MESH.Corvette?Promise.resolve():load('Corvette')})};
const view3d=creerVue();
