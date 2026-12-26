/* Le personnage en 3D : assemble les pièces choisies, met le squelette dans la bonne forme et peint les images avec les motifs et les couleurs.
   perso.js décrit tout (paquets/donnees/modeles-personnage.zip), perso.bin contient les maillages, tex-p-*.webp les couches de peinture.
   M.os = os [parent, rotation, position, échelle, liaison], M.po = formes du corps, M.p = maillages de chaque pièce, M.m = [maillage, matière], M.mt = matières, M.t = couches. */
const Personnage=(()=>{
 let M,B;const geo={},pixels=new Map,toiles=new Map;
 const charger=async()=>{if(B)return;const r=await fetch('perso.bin');if(!r.ok)throw 0;const b=await r.arrayBuffer();M=MESH.Perso;B=new Uint8Array(b)};

 /* Rang des maillages à montrer. Certains cols et plastrons existent en plusieurs coupes : la lettre du peuple, ou celle de la tête, choisit la bonne. */
 function morceaux(a){
  const tete=a.g.find(p=>M.sx[p]&&!M.r[p]),L=M.sx[tete]||M.r[peuple(a)]||'AR',l=[];
  // sous une cape, le jeu remplace le sac à dos par un petit propulseur
  const cape=a.g.some(p=>/^CAPE_/.test(p)&&M.p[p]?.length),g=cape?[...a.g.filter(p=>!/^BACKPACK_/.test(p)),'BACKPACK_CAPE']:a.g;
  for(const p of g)for(const [i,c] of M.p[p]||[])if(!c||L.includes(c))l.push(i);
  for(const p of a.g)for(const q of a.g)l.push(...M.x[p+'+'+q]||[]);
  return[...new Set(l)]}

 /* Chaque maillage est rangé colonne par colonne, en écarts successifs. */
 function lire(k){if(geo[k])return geo[k];const [o,n,ni,s,os]=M.g[k];let p=o;
  const court=(c,n,pas)=>{const t=new Int16Array(c*n);for(let i=0;i<c;i++,p+=2*n)for(let j=0,v=0;j<n;j++){const d=B[p+j]|B[p+n+j]<<8;v=pas?d:v+d;t[j*c+i]=v}return t};
  const petit=(c,T)=>{const t=new T(c*n);for(let i=0;i<c;i++,p+=n)for(let j=0,v=0;j<n;j++){v+=B[p+j];t[j*c+i]=v}return t};
  const pos=court(3,n),uv=court(2,n),e=court(1,ni,true),nr=petit(2,Int8Array),j=petit(4,Uint8Array),w=new Uint8Array(n*4);
  for(let c=1;c<4;c++,p+=n)for(let i=0;i<n;i++)w[i*4+c]=B[p+i];
  for(let i=0;i<n;i++)w[i*4]=255-w[i*4+1]-w[i*4+2]-w[i*4+3];
  const idx=new Uint16Array(ni);for(let i=0,h=0;i<ni;i++){idx[i]=h-(e[i]&65535);if(idx[i]===h)h++}
  const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);
  for(let i=0;i<n*3;i++)P[i]=pos[i]*M.s;for(let i=0;i<n*2;i++)U[i]=uv[i]*M.u;
  for(let i=0;i<n;i++){let x=nr[i*2]/127,y=nr[i*2+1]/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){const t=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(t))*(y<0?-1:1)}const l=Math.hypot(x,y,z)||1;N[i*3]=x/l;N[i*3+1]=y/l;N[i*3+2]=z/l}
  return geo[k]={n,idx,P,N,U,j,w,os}}

 /* Position de chaque os : la pose de repos du jeu, à laquelle s'ajoutent la corpulence, la forme du visage et le corps de Gek. */
 function squelette(formes){
  const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const monde=[],peau=[];
  M.os.forEach(([par,q,t,s,lien],i)=>{
   for(const f in M.po){const K=M.po[f][i];if(!K)continue;const x=Math.max(0,Math.min(1,formes[f]||0))*(K.length-1),n=Math.min(K.length-2,Math.floor(x)),r=x-n,v=K[n].map((a,k)=>a+(K[n+1][k]-a)*r);
    q=mul(q,v);t=t.map((a,k)=>a+v[4+k]);s=s.map((a,k)=>a*v[7+k])}
   const l=Math.hypot(...q),[x,y,z,w]=q.map(a=>a/l),L=[(1-2*(y*y+z*z))*s[0],2*(x*y-z*w)*s[1],2*(x*z+y*w)*s[2],t[0],2*(x*y+z*w)*s[0],(1-2*(x*x+z*z))*s[1],2*(y*z-x*w)*s[2],t[1],2*(x*z-y*w)*s[0],2*(y*z+x*w)*s[1],(1-2*(x*x+y*y))*s[2],t[2]];
   monde.push(par<0?L:multiplier(monde[par],L));peau.push(multiplier(monde[i],lien))});
  return peau}

 function modeler(k,os){const g=lire(k),n=g.n,P=new Float32Array(n*3),N=new Float32Array(n*3),m=new Float32Array(12);
  for(let i=0;i<n;i++){m.fill(0);for(let c=0;c<4;c++){const w=g.w[i*4+c]/255;if(w){const b=os[g.os[g.j[i*4+c]]];for(let q=0;q<12;q++)m[q]+=w*b[q]}}
   const a=i*3,x=g.P[a],y=g.P[a+1],z=g.P[a+2],u=g.N[a],v=g.N[a+1],w=g.N[a+2];
   for(let r=0;r<3;r++){P[a+r]=m[r*4]*x+m[r*4+1]*y+m[r*4+2]*z+m[r*4+3];N[a+r]=m[r*4]*u+m[r*4+1]*v+m[r*4+2]*w}}
  const G=new THREE.BufferGeometry;G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3));G.setAttribute('uv',new THREE.BufferAttribute(g.U,2));G.setIndex(new THREE.BufferAttribute(g.idx,1));return G}

 const lirePixels=n=>{if(!pixels.has(n))pixels.set(n,new Promise(ok=>{const i=new Image;i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);ok(x.getImageData(0,0,c.width,c.height))};i.onerror=()=>ok(null);i.src='tex-p-'+n+'.webp'}));return pixels.get(n)};

 /* Superpose les couches d'une image, du fond vers le dessus. Une couche à teindre est grise, avec une clarté moyenne de 150. */
 async function peindre(couches,a,choix){
  const l=couches.map(([nom,o])=>{const v=choix[nom];return o.find(x=>x[0]===v)||(nom.startsWith('BASE')||o.length<2?o[0]:o.find(x=>/^(.*_)?0$|^NONE$/.test(x[0]))||o[0])}).filter(x=>x[1]>=0).map(([,n,c])=>[n,c&&(a.c[c]||[.6,.6,.6])]);
  const cle=JSON.stringify(l);if(toiles.has(cle))return toiles.get(cle);
  const I=await Promise.all(l.map(x=>lirePixels(x[0]))),vus=I.filter(Boolean);if(!vus.length)return null;
  const W=Math.max(...vus.map(i=>i.width)),H=Math.max(...vus.map(i=>i.height)),S=new Uint8ClampedArray(W*H*4);
  I.forEach((i,k)=>{if(!i)return;const c=l[k][1],d=i.data,fx=i.width/W,fy=i.height/H,K=c?c.map(x=>x*1.7):[1,1,1];
   for(let y=0,o=0;y<H;y++){const y0=(y*fy|0)*i.width;for(let x=0;x<W;x++,o+=4){const p=(y0+(x*fx|0))*4,al=d[p+3]/255;if(!al)continue;const r=1-al;
    S[o]=S[o]*r+d[p]*K[0]*al;S[o+1]=S[o+1]*r+d[p+1]*K[1]*al;S[o+2]=S[o+2]*r+d[p+2]*K[2]*al;S[o+3]=Math.max(S[o+3],d[p+3])}}});
  const t=document.createElement('canvas');t.width=W;t.height=H;t.getContext('2d').putImageData(new ImageData(S,W,H),0,0);
  if(toiles.size>80)toiles.delete(toiles.keys().next().value);toiles.set(cle,t);return t}

 /* Rend tous les morceaux du personnage, prêts à être montrés : [géométrie, matière, image peinte, fait partie de la tête]. */
 async function habiller(a){
  await charger();const os=squelette(a.o),choix={},tete=zones(a).find(z=>z[0]==='HEAD'),deTete=new Set((tete&&M.p[portee(a,tete)?.[0]]||[]).map(x=>x[0]));
  for(const z of zones(a))for(const k of portee(a,z)?.[3]||[])if(M.tx[k])choix[M.tx[k]]=a.t[k];
  if(pixels.size>400)pixels.clear();
  return Promise.all(morceaux(a).map(async i=>{const [g,m]=M.m[i],mt=M.mt[m];return[modeler(g,os),m,mt[1]<0?null:await peindre(M.t[mt[1]],a,choix),deTete.has(i)]}))}
 return{habiller,matieres:()=>M.mt}})();
