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
const view3d=(()=>{
 const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,geo={},
  /* couleur, rugosité, métal, image, relief. Les zones à repeindre du jeu sont en gris dans l'image : la couleur vient d'ici. */
  LAY={paint:[0xd9d3c4,.5,.2],accent:[0xa84a2c,.5,.2],accent2:[0x3f4d57,.5,.2],dark:[0x4a4c4f,.6,.5],glass:[0x14323f,.15,.7],sail:[0xd99a1c,.4,.3],cuivre:[0xcc8a66,.35,.8],glow:[0xb884ff,1,0],
   sci:[0xffffff,.5,.2,'sci',1],metal:[0xc4c8cc,.45,.7,'metal'],pieces:[0xffffff,.5,.5,'pieces',1],detail1:[0xd9d3c4,.5,.2,'detail',1],detail2:[0xa84a2c,.5,.2,'detail',1],
   moteurb:[0xffffff,.5,.4,'moteurb'],moteurc:[0xffffff,.5,.4,'moteurc'],marques:[0xffffff,.7,0,'marques'],voile:[0x12a3ad,.4,.3,'voile']},
  DECOUPE=['pieces','detail1','detail2','marques'];
 let R,scene,cam,ship,mats,peint='',teintes,yaw=.75,pitch=.32,dist=1,host,key,auto=!matchMedia('(prefers-reduced-motion:reduce)').matches,rad=6,tool=false,type;
 const flat=(box,ids)=>{box.innerHTML='<div class="pcs">'+(Array.isArray(ids)?ids:[]).map(id=>icone(CAT[id][1])).join('')+'</div>'};
 function init(){R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.outputEncoding=THREE.sRGBEncoding;R.setPixelRatio(Math.min(devicePixelRatio,2));
  scene=new THREE.Scene;cam=new THREE.PerspectiveCamera(28,1,.1,200);scene.add(new THREE.HemisphereLight(0xcfeaf2,0x24403f,.75));
  const sun=new THREE.DirectionalLight(0xffe2bd,1.12);sun.position.set(5,7,6);scene.add(sun);const rim=new THREE.DirectionalLight(0x7fd8e0,.7);rim.position.set(-6,3,-6);scene.add(rim);mats={};ecoute()}
 const charge=new THREE.TextureLoader,image=(n,couleur)=>{const t=charge.load('tex-'+n+'.webp',()=>host&&paint());t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(couleur)t.encoding=THREE.sRGBEncoding;return t};
 /* Une matière est fabriquée à sa première utilisation, pour ne charger que les images utiles. */
 function matiere(k){if(mats[k])return mats[k];const d=MESH[type]?.m?.[k];if(d)return mats[k]=matiereOutil(d);
  if(k.startsWith('lampe'))return mats[k]=new THREE.MeshBasicMaterial({map:image(k,true),transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const [h,r,m,img,relief]=LAY[k]||LAY.paint,o={color:(teintes?.[k]?new THREE.Color(...teintes[k]):new THREE.Color(h)).convertSRGBToLinear()};if(k==='glow')return mats[k]=new THREE.MeshBasicMaterial(o);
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
  const c=R.domElement;let d=null;c.addEventListener('pointerdown',e=>{d=[e.clientX,e.clientY];auto=false;c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!d)return;yaw-=(e.clientX-d[0])*.01;pitch=Math.max(-.5,Math.min(1.3,pitch+(e.clientY-d[1])*.008));d=[e.clientX,e.clientY];paint()});
  c.addEventListener('pointerup',()=>d=null);c.addEventListener('pointercancel',()=>d=null);
  c.addEventListener('wheel',e=>{if(!host.classList.contains('stage'))return;e.preventDefault();dist=Math.max(.55,Math.min(1.8,dist*(1+Math.sign(e.deltaY)*.08)));paint()},{passive:false});
  let last=0;const loop=t=>{requestAnimationFrame(loop);if(auto&&host&&host.offsetParent&&t-last>30){yaw+=Math.min(60,t-last)*.00025;last=t;paint()}};requestAnimationFrame(loop);new ResizeObserver(()=>host&&paint()).observe(document.body)}
 function paint(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;
  const wide=host.id==='hero3d'&&w>560;cam.setViewOffset(w,h,wide?-w*.17:0,0,w,h);const D=rad*dist*(cam.aspect<1?3.7:3.2);
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*D,Math.sin(pitch)*D,Math.cos(yaw)*Math.cos(pitch)*D);cam.lookAt(0,0,0);cam.updateProjectionMatrix();R.render(scene,cam)}
 const wait={},load=ty=>wait[ty]||(wait[ty]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=(DON.pieces[ty]?'ship-':'tool-')+ty.toLowerCase()+'.js';s.onload=()=>MESH[ty]?ok():no();s.onerror=no;document.head.append(s)}));
 function part(ty,n){const k=ty+n;return geo[k]||(geo[k]=(()=>{const [v,i,o,u]=MESH[ty].g[n],g=new THREE.BufferGeometry,q=new Int16Array(bin(v)),f=new Float32Array(q.length);for(let n=0;n<q.length;n++)f[n]=q[n]*MESH[ty].s;
   g.setAttribute('position',new THREE.BufferAttribute(f,3));g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(i)),1));
   const e=new Int8Array(bin(o)),N=new Float32Array(q.length);for(let a=0,b=0;a<e.length;a+=2,b+=3){let x=e[a]/127,y=e[a+1]/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){const t=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(t))*(y<0?-1:1)}const l=Math.hypot(x,y,z);N[b]=x/l;N[b+1]=y/l;N[b+2]=z/l}
   g.setAttribute('normal',new THREE.BufferAttribute(N,3));if(u)g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(new Int16Array(bin(u)),x=>x/1000),2));return g})())}
 const ask=new WeakMap;
 return(box,ty,ids,couleurs)=>{const pt=JSON.stringify(couleurs||''),nk=ty+JSON.stringify(ids)+pt;ask.set(box,nk);
  if(typeof THREE==='undefined')return flat(box,ids);
  if(!MESH[ty]){flat(box,ids);if(host===box)host=null;return load(ty).then(()=>ask.get(box)===nk&&view3d(box,ty,ids,couleurs),()=>{})}
  try{if(!R)init()}catch{return flat(box,ids)}
  if(host!==box){host=box;box.innerHTML='';box.append(R.domElement);dist=1}
  if(nk!==key){key=nk;if(pt!==peint){peint=pt;teintes=couleurs;mats={}}const T=!DON.pieces[ty];type=ty;if(tool!==T){tool=T;yaw=T?1.05:.75;pitch=T?.18:.32}if(ship)scene.remove(ship);ship=new THREE.Group;
   const D=MESH[ty].d,A=T&&piecesOutil(ty,ids),on=new Set(T?[]:ids.flatMap((i,n)=>ty==='Scientific'&&n?D[i+(n===1?'@L':'@R')]:D[i]||[]));
   for(const [need,l] of MESH[ty].c)if(T?A.has(need):need.every(x=>on.has(x)))for(const [lay,n,...m] of l){const o=new THREE.Mesh(part(ty,n),matiere(lay));if(m.length){o.matrixAutoUpdate=false;o.matrix.set(...m,0,0,0,1)}ship.add(o)}
   ship.updateMatrixWorld(true);const b=new THREE.Box3;ship.children.forEach(o=>{o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix.elements&&o.matrixAutoUpdate?o.matrixWorld:o.matrix))});
   const c=b.getCenter(new THREE.Vector3);ship.position.set(-c.x,-c.y,-c.z);rad=b.getSize(new THREE.Vector3).length()/2;scene.add(ship)}
  paint()}})();
