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
   Rend des [modèle, matrice, couleur, rang de la pièce]. */
function assemblerCorvette(C,pieces){
 const cle=p=>p.map(x=>Math.round(x*4)).join(),ici=new Map,L=[];
 for(const [n,{id,p,u,a,c}] of pieces.entries()){const o=C.o[id];if(!o)continue;
  const r=[u[1]*a[2]-u[2]*a[1],u[2]*a[0]-u[0]*a[2],u[0]*a[1]-u[1]*a[0]],m=[r[0],u[0],a[0],p[0],r[1],u[1],a[1],p[1],r[2],u[2],a[2],p[2]];
  const pts=C.a[o[0]].map(([n,q,so,en])=>({n,so,en,k:[0,4,8].map(i=>m[i]*q[0]+m[i+1]*q[1]+m[i+2]*q[2]+m[i+3])})),x={o,m,pts,c,n};L.push(x);
  for(const t of pts){const k=cle(t.k);ici.has(k)||ici.set(k,[]);ici.get(k).push([x,t])}}
 const autour=(x,t)=>{const v=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)for(const [y,q] of ici.get(t.k.map((c,n)=>Math.round(c*4)+[i,j,k][n]).join())||[])if(y!==x)v.push(q);return v};
 const tient=(x,[nom,sortie,v])=>v===+x.pts.some(t=>t.n===nom&&autour(x,t).some(q=>sortie?q.en.includes(sortie):t.so.some(s=>q.en.includes(s))||t.en.some(s=>q.so.includes(s))));
 const vus=[];for(const x of L)for(const [mod,loc,ou,...cs] of x.o[1]){const f=([o,...l])=>o?l.some(c=>tient(x,c)):l.every(c=>tient(x,c));if(cs.length&&!(ou?cs.some(f):cs.every(f)))continue;vus.push([mod,loc?multiplier(x.m,loc):x.m,x.c,x.n])}
 return vus}
/* Zones à peindre des deux images de corvette : haut, bas, teinte de la moitié gauche, puis de la droite. */
const CV_ZONES={trim:[[.125,.25,0,0],[.25,.375,1,1],[.375,.486,1,0]],ext:[[0,.03,0,0],[.03,.059,1,1],[.176,.306,0,0],[.306,.434,1,0],[.434,.704,0,0],[.75,.814,1,1]]};
const multiplier=(a,b)=>[0,4,8].flatMap(i=>[0,1,2,3].map(j=>a[i]*b[j]+a[i+1]*b[4+j]+a[i+2]*b[8+j]+(j===3?a[i+3]:0)));
const view3d=(()=>{
 const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,geo={},
  /* couleur, rugosité, métal, image, relief. Les zones à repeindre du jeu sont en gris dans l'image : la couleur vient d'ici. */
  LAY={paint:[0xd9d3c4,.5,.2],accent:[0xa84a2c,.5,.2],accent2:[0x3f4d57,.5,.2],dark:[0x4a4c4f,.6,.5],glass:[0x14323f,.15,.7],sail:[0xd99a1c,.4,.3],cuivre:[0xcc8a66,.35,.8],glow:[0xb884ff,1,0],interieur:[0x8d8f8c,.6,.2],lueur:[0xffdf9e,1,0],atlas:[0xff4a30,1,0],
   sci:[0xffffff,.5,.2,'sci',1],metal:[0xc4c8cc,.45,.7,'metal'],pieces:[0xffffff,.5,.5,'pieces',1],detail1:[0xd9d3c4,.5,.2,'detail',1],detail2:[0xa84a2c,.5,.2,'detail',1],
   moteurb:[0xffffff,.5,.4,'moteurb'],moteurc:[0xffffff,.5,.4,'moteurc'],marques:[0xffffff,.7,0,'marques'],voile:[0x12a3ad,.4,.3,'voile']},
  DECOUPE=['pieces','detail1','detail2','marques'];
 let R,scene,cam,ship,mats,peint='',teintes,yaw=.75,pitch=.32,dist=1,host,key,auto=!matchMedia('(prefers-reduced-motion:reduce)').matches,rad=6,tool=false,type;
 const flat=(box,ids)=>{box.innerHTML='<div class="pcs">'+(Array.isArray(ids)&&typeof ids[0]==='string'?ids:[]).map(id=>icone(CAT[id][1])).join('')+'</div>'};
 function init(){R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.outputEncoding=THREE.sRGBEncoding;R.setPixelRatio(Math.min(devicePixelRatio,2));
  scene=new THREE.Scene;cam=new THREE.PerspectiveCamera(28,1,.1,200);scene.add(new THREE.HemisphereLight(0xcfeaf2,0x24403f,.75));
  const sun=new THREE.DirectionalLight(0xffe2bd,1.12);sun.position.set(5,7,6);scene.add(sun);const rim=new THREE.DirectionalLight(0x7fd8e0,.7);rim.position.set(-6,3,-6);scene.add(rim);mats={};ecoute()}
 const charge=new THREE.TextureLoader,image=(n,couleur)=>{const t=charge.load('tex-'+n+'.webp',()=>host&&paint());t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(couleur)t.encoding=THREE.sRGBEncoding;return t};
 /* Corvette : les zones à peindre de l'image du jeu prennent la teinte de la pièce. f = finition : 0 brillante, 1 brillante inversée, 2 usée, 3 métallique.
    Le métal nu reflète un décor sombre : on l'assombrit, faute de reflets dans l'aperçu. */
 const peinte=(n,f,p)=>{const c=document.createElement('canvas');c.width=c.height=4;const t=new THREE.CanvasTexture(c);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;
  const i=new Image;i.onload=()=>{c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const T=DON.teintes[p]||DON.teintes[99];
   for(const [y0,y1,g,d] of CV_ZONES[n])[[0,.5,g],[.5,1,d]].forEach(([a,b,z])=>{if(z===null)return;if(n==='trim'&&f===1)z=1-z;const [r,v,l]=[1,3,5].map(k=>parseInt(T[z].slice(k,k+2),16)),X=a*c.width|0,Y=Math.round(y0*c.height),W=b*c.width-X|0,H=Math.round(y1*c.height)-Y,D=x.getImageData(X,Y,W,H),q=D.data;
    const sombre=n==='trim'&&(f===3&&z===0||f===2&&z===1)?.3:1;let s=0;for(let k=0;k<q.length;k+=4)s+=Math.max(q[k],q[k+1],q[k+2]);s/=q.length/4;for(let k=0;k<q.length;k+=4){const e=Math.max(q[k],q[k+1],q[k+2])/s*sombre;q[k]=r*e;q[k+1]=v*e;q[k+2]=l*e}x.putImageData(D,X,Y)});
   t.dispose();t.needsUpdate=true;host&&paint()};i.src='tex-cv-'+n+(n==='trim'&&f!==2?0:f)+'.webp';return t};
 /* Une matière est fabriquée à sa première utilisation, pour ne charger que les images utiles. */
 function matiere(k){if(mats[k])return mats[k];const d=type!=='Corvette'&&MESH[type]?.m?.[k];if(d)return mats[k]=matiereOutil(d);
  if(k.includes(':')){const [n,f,p]=k.split(':');return mats[k]=new THREE.MeshStandardMaterial({map:peinte(n,+f,p),roughness:.6,metalness:.15,side:THREE.DoubleSide})}
  if(k.startsWith('lampe'))return mats[k]=new THREE.MeshBasicMaterial({map:image(k,true),transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const [h,r,m,img,relief]=LAY[k]||LAY.paint,o={color:(teintes?.[k]?new THREE.Color(...teintes[k]):new THREE.Color(h)).convertSRGBToLinear()};
  // Sur une corvette, c'est un dôme de verre rouge, ombré en jeu, et non une lampe
  if(k==='atlas'&&type==='Corvette')return mats[k]=new THREE.MeshStandardMaterial({color:new THREE.Color(0x9e1318).convertSRGBToLinear(),emissive:new THREE.Color(0x4a0508).convertSRGBToLinear(),roughness:.55,metalness:.1,side:THREE.DoubleSide});
  if(k==='glow'||k==='lueur'||k==='atlas')return mats[k]=new THREE.MeshBasicMaterial(o);
  Object.assign(o,{roughness:r,metalness:m*.5,side:THREE.DoubleSide});if(img)o.map=image(img,true);if(relief)o.normalMap=image(img+'-relief');
  if(DECOUPE.includes(k))Object.assign(o,{alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  if(k==='voile')Object.assign(o,{transparent:true,depthWrite:false});
  return mats[k]=new THREE.MeshStandardMaterial(o)}
 /* Multi-outils : p = couleur unie, g = lumière, t = image, d = image découpée, a et l = image lumineuse. */
 function matiereOutil([s,x,y,z]){if(s==='p'||s==='g'){const color=new THREE.Color(x).convertSRGBToLinear();return s==='g'?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:y,metalness:z*.5,side:THREE.DoubleSide})}
  const map=image(x,true);if(s==='a')return new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});
  if(s==='l')return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  return new THREE.MeshStandardMaterial({map,roughness:.5,metalness:z*.5,side:THREE.DoubleSide,...(y?{normalMap:image(x+'-relief')}:{}),...(s==='d'?{alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}:{})})}
 function ecoute(){
  const c=R.domElement;let d=null,part;c.addEventListener('pointerdown',e=>{d=[e.clientX,e.clientY];part=[...d,e.button===2||e.shiftKey];auto=false;c.setPointerCapture(e.pointerId)});c.addEventListener('contextmenu',e=>at&&e.preventDefault());
  c.addEventListener('pointermove',e=>{if(!d)return at?.survol(e.offsetX,e.offsetY);if(at){if(Math.hypot(e.clientX-part[0],e.clientY-part[1])<4&&!part[3])return;part[3]=true;if(part[2]){glisser(e.clientX-d[0],e.clientY-d[1]);d=[e.clientX,e.clientY];return paint()}}yaw-=(e.clientX-d[0])*.01;pitch=Math.max(-.5,Math.min(1.3,pitch+(e.clientY-d[1])*.008));d=[e.clientX,e.clientY];paint()});
  c.addEventListener('pointerup',e=>{const clic=at&&d&&!part[3]&&e.button===0;d=null;if(clic)at.clic(e.offsetX,e.offsetY,part[2])});c.addEventListener('pointerleave',()=>at?.survol(-1,-1));c.addEventListener('pointercancel',()=>d=null);
  c.addEventListener('wheel',e=>{if(!host.classList.contains('stage'))return;e.preventDefault();dist=Math.max(at?.12:.55,Math.min(1.8,dist*(1+Math.sign(e.deltaY)*.08)));paint()},{passive:false});
  let last=0;const loop=t=>{requestAnimationFrame(loop);if(auto&&host&&host.offsetParent&&t-last>30){yaw+=Math.min(60,t-last)*.00025;last=t;paint()}};requestAnimationFrame(loop);new ResizeObserver(()=>host&&paint()).observe(document.body)}
 function paint(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;
  const wide=host.id==='hero3d'&&w>560;const Z=at?.zone?.();cam.setViewOffset(w,h,wide?-w*.17:Z?(Z[2]-Z[0])/2:0,Z?Z[1]/2:0,w,h);const D=rad*dist*(cam.aspect<1?3.7:type==='Corvette'&&!at?2.5:3.2);cam.near=D/60;cam.far=D*4;
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*D,Math.sin(pitch)*D,Math.cos(yaw)*Math.cos(pitch)*D);cam.lookAt(0,0,0);cam.updateProjectionMatrix();R.render(scene,cam)}
 /* ---- L'atelier de corvettes : la même vue, où l'on désigne et pose des pièces ---- */
 let at=null;const glisser=(x,y)=>{const k=rad*dist*1.25/host.clientHeight,d=new THREE.Vector3(1,0,0).applyQuaternion(cam.quaternion).multiplyScalar(x*k).add(new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion).multiplyScalar(-y*k));ship.position.add(d)};
 const assembler=(P,mat)=>{const g=new THREE.Group;for(const [n,m,c,i] of assemblerCorvette(MESH.Corvette,P))for(const [lay,q,...k] of MESH.Corvette.m[n]){const o=new THREE.Mesh(part('Corvette',q),mat||matiere(CV_ZONES[lay]?lay+':'+(c>>>24&3)+':'+(c&255):lay));o.matrixAutoUpdate=false;o.matrix.set(...(k.length?multiplier(m,k):m),0,0,0,1);o.userData.i=i;g.add(o)}return g};
 const etendue=g=>{const b=new THREE.Box3;g.children.forEach(o=>{o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix))});return b};
 function atelier(box,suivi){
  if(!R)init();if(host!==box){host=box;box.innerHTML='';box.append(R.domElement)}
  if(ship)scene.remove(ship);if(peint||type!=='Corvette'){peint='';teintes=undefined;mats={}}type='Corvette';tool=false;key='';auto=false;at=suivi;ship=new THREE.Group;scene.add(ship);
  const teinter=(c,o,x)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,...x});
  const M={choix:teinter(0xffcf3f,.5),pose:teinter(0x4fe0c8,.62),faute:teinter(0xff5a46,.55)},G={};
  const dessin=document.createElement('canvas');dessin.width=dessin.height=32;{const x=dessin.getContext('2d');x.fillStyle='#fff';x.beginPath();x.arc(16,16,14,0,7);x.fill()}const rond=new THREE.CanvasTexture(dessin);
  const mettre=(n,g)=>{if(G[n]){ship.remove(G[n]);if(G[n].isPoints)G[n].geometry.dispose()}G[n]=g;if(g)ship.add(g)};
  const rayon=new THREE.Raycaster,v=new THREE.Vector3,ecran=p=>{v.set(...p).add(ship.position).project(cam);return[(v.x+1)*host.clientWidth/2,(1-v.y)*host.clientHeight/2,v.z]};
  const A={
   /* pieces = toute la corvette, choix et fautes = rangs à mettre en couleur */
   montrer(P,choix=[],fautes=[]){mettre('corps',assembler(P));const C=new Set(choix),F=new Set(fautes);
    for(const [n,S,m] of [['choix',C,M.choix],['faute',F,M.faute]]){const g=new THREE.Group;if(S.size)for(const o of G.corps.children)if(S.has(o.userData.i)){const q=new THREE.Mesh(o.geometry,m);q.matrixAutoUpdate=false;q.matrix.copy(o.matrix);g.add(q)}mettre(n,g)}},
   fantome(P){mettre('pose',P&&assembler(P,M.pose))},
   points(l){if(!l?.length)return mettre('points',null);const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(l.flat()),3));mettre('points',new THREE.Points(g,new THREE.PointsMaterial({map:rond,alphaTest:.4,color:0x7ff5df,size:14,sizeAttenuation:false,transparent:true,opacity:.95})))},
   cadrer(){const b=etendue(G.corps);if(b.isEmpty())return;const c=b.getCenter(new THREE.Vector3);ship.position.set(-c.x,-c.y,-c.z);rad=b.getSize(new THREE.Vector3).length()/2;dist=1;
    /* Toute la corvette à l'écran, centrée : on mesure ce que l'on voit, puis on corrige. */
    const [zg,zb,zd]=suivi.zone?.()||[0,0,0],W=host.clientWidth,H=host.clientHeight,tx=(zg-zd)/W,ty=zb/H,fx=(W-zg-zd)/W,fy=(H-zb)/H;
    for(let n=0;n<5;n++){paint();ship.updateMatrixWorld(true);const e=[9,9,-9,-9];
     for(const o of G.corps.children){const q=o.geometry.boundingBox;for(let k=0;k<8;k++){v.set((k&1?q.max:q.min).x,(k&2?q.max:q.min).y,(k&4?q.max:q.min).z).applyMatrix4(o.matrixWorld).project(cam);e[0]=Math.min(e[0],v.x);e[1]=Math.min(e[1],v.y);e[2]=Math.max(e[2],v.x);e[3]=Math.max(e[3],v.y)}}
     glisser((tx-(e[0]+e[2])/2)/2*W,-(ty-(e[1]+e[3])/2)/2*H);dist=Math.max(.12,Math.min(1.8,dist*Math.max((e[2]-e[0])/fx,(e[3]-e[1])/fy)/1.84))}},
   /* La pièce sous la souris, ou -1. */
   sous(x,y){scene.updateMatrixWorld();rayon.setFromCamera({x:x/host.clientWidth*2-1,y:1-y/host.clientHeight*2},cam);return rayon.intersectObjects(G.corps.children,false)[0]?.object.userData.i??-1},
   ecran,peindre:()=>host===box&&paint(),pret:()=>host===box&&at===suivi,tourner(y,p){yaw=y;pitch=p}};
  return A}
 const wait={},load=ty=>wait[ty]||(wait[ty]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=(DON.pieces[ty]||ty==='Corvette'?'ship-':'tool-')+ty.toLowerCase()+'.js';s.onload=()=>MESH[ty]?ok():no();s.onerror=no;document.head.append(s)}));
 function part(ty,n){const k=ty+n;return geo[k]||(geo[k]=(()=>{const [v,i,o,u]=MESH[ty].g[n],g=new THREE.BufferGeometry,q=new Int16Array(bin(v)),f=new Float32Array(q.length);for(let n=0;n<q.length;n++)f[n]=q[n]*MESH[ty].s;
   g.setAttribute('position',new THREE.BufferAttribute(f,3));g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(i)),1));
   const e=new Int8Array(bin(o)),N=new Float32Array(q.length);for(let a=0,b=0;a<e.length;a+=2,b+=3){let x=e[a]/127,y=e[a+1]/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){const t=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(t))*(y<0?-1:1)}const l=Math.hypot(x,y,z);N[b]=x/l;N[b+1]=y/l;N[b+2]=z/l}
   g.setAttribute('normal',new THREE.BufferAttribute(N,3));if(u)g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(new Int16Array(bin(u)),x=>x/1000),2));return g})())}
 const ask=new WeakMap;
 return Object.assign((box,ty,ids,couleurs)=>{at=null;const pt=JSON.stringify(couleurs||''),nk=ty+JSON.stringify(ids)+pt;ask.set(box,nk);
  if(typeof THREE==='undefined')return flat(box,ids);
  if(!MESH[ty]){flat(box,ids);if(host===box)host=null;return load(ty).then(()=>ask.get(box)===nk&&view3d(box,ty,ids,couleurs),()=>{})}
  try{if(!R)init()}catch{return flat(box,ids)}
  if(host!==box){host=box;box.innerHTML='';box.append(R.domElement);dist=1}
  if(nk!==key){key=nk;if(pt!==peint||(type==='Corvette')!==(ty==='Corvette')){peint=pt;teintes=couleurs;mats={}}const V=ty==='Corvette',T=!V&&!DON.pieces[ty];type=ty;if(tool!==T){tool=T;yaw=T?1.05:.75;pitch=T?.18:.32}if(ship)scene.remove(ship);ship=new THREE.Group;
   if(V)for(const [n,m,c] of assemblerCorvette(MESH[ty],ids))for(const [lay,g,...k] of MESH[ty].m[n]){const o=new THREE.Mesh(part(ty,g),matiere(CV_ZONES[lay]?lay+':'+(c>>>24&3)+':'+(c&255):lay));o.matrixAutoUpdate=false;o.matrix.set(...(k.length?multiplier(m,k):m),0,0,0,1);ship.add(o)}
   else{const D=MESH[ty].d,A=T&&piecesOutil(ty,ids),on=new Set(T?[]:ids.flatMap((i,n)=>ty==='Scientific'&&n?D[i+(n===1?'@L':'@R')]:D[i]||[]));
   for(const [need,l] of MESH[ty].c)if(T?A.has(need):need.every(x=>on.has(x)))for(const [lay,n,...m] of l){const o=new THREE.Mesh(part(ty,n),matiere(lay));if(m.length){o.matrixAutoUpdate=false;o.matrix.set(...m,0,0,0,1)}ship.add(o)}}
   ship.updateMatrixWorld(true);const b=new THREE.Box3;ship.children.forEach(o=>{o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix.elements&&o.matrixAutoUpdate?o.matrixWorld:o.matrix))});
   const c=b.getCenter(new THREE.Vector3);ship.position.set(-c.x,-c.y,-c.z);rad=b.getSize(new THREE.Vector3).length()/2;scene.add(ship)}
  paint()},{atelier,charger:()=>MESH.Corvette?Promise.resolve():load('Corvette')})})();
