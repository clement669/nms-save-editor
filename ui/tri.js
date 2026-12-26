/* Trier un inventaire et réunir ses piles. Rien ici ne connaît la page : on donne un inventaire, on reçoit ses nouvelles cases. */
/* valeurs et couleurs de tous les objets, dans l'ordre du catalogue, lues au premier tri. */
let VALEURS=null;
async function chargerTri(){if(VALEURS)return;const j=await fetch('tri.json').then(r=>{if(!r.ok)throw Error('tri');return r.json()}),m={};Object.keys(CAT).forEach((id,i)=>m[id]=[j.valeurs[i],teinteDe(j.couleurs[i])]);VALEURS=m}
/* Une couleur devient [gris ou non, teinte, clarté] : l'ordre de l'arc-en-ciel, puis les gris. */
function teinteDe(h){if(!h)return[2,0,0];const [r,v,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)),M=Math.max(r,v,b),m=Math.min(r,v,b),d=M-m;if(d<20)return[1,0,-M];
  return[0,Math.round(((M===r?(v-b)/d+6:M===v?(b-r)/d+2:(r-v)/d+4)%6)*6),-M]}
const memePile=(x,y)=>x.id===y.id&&x.num===y.num,pileMax=s=>Math.max(s.max,s.q);
/* Réunit les piles d'un même objet, en remplissant les premières. La limite est celle que la partie donne à chaque pile. */
function reunir(a){
  const r=a.map(s=>s&&{...s});let n=0;
  r.forEach((s,i)=>{if(!s||s.q==null||s.abime)return;
    for(let j=0;j<i&&s.q>0;j++){const y=r[j];if(!y||y.q==null||y.abime||!memePile(s,y))continue;const k=Math.min(s.q,pileMax(y)-y.q);if(k>0){y.q+=k;s.q-=k}}
    if(!s.q){r[i]=null;n++}});
  return{a:r,n};
}
const ORDRE_T=[4,0,1,2,3,5,6,7],TRIS={
  nom:()=>[],type:x=>[ORDRE_T.indexOf(x[8])],valeur:(x,s)=>[-VALEURS[s.id][0]],couleur:(x,s)=>VALEURS[s.id][1],
  rarete:x=>[-x[9]],quantite:(x,s,tot)=>[-tot.get(s.id+'#'+s.num)],utilite:x=>[x[10]&1?0:x[10]&2?1:x[10]&4?2:3]};
/* Les objets que l'éditeur ne connaît pas vont à la fin. À égalité, par nom, puis la plus grosse pile d'abord. */
function trier(v,par){
  const {a,n}=reunir(v.a),l=a.filter(Boolean),libres=v.on.flatMap((x,i)=>x?[i]:[]);if(l.length>libres.length)return null;
  const tot=new Map;l.forEach(s=>tot.set(s.id+'#'+s.num,(tot.get(s.id+'#'+s.num)||0)+(s.q||0)));
  const cles=new Map(l.map(s=>[s,CAT[s.id]?[0,...TRIS[par](obj(s.id),s,tot)]:[1]]));
  l.sort((s,t)=>{const x=cles.get(s),y=cles.get(t);for(let i=0;i<Math.min(x.length,y.length);i++)if(x[i]!==y[i])return x[i]-y[i];
    return obj(s.id)[0].localeCompare(obj(t.id)[0],LG)||(s.id<t.id?-1:s.id>t.id?1:0)||String(s.num||'').localeCompare(String(t.num||''))||t.q-s.q});
  const r=Array(v.a.length).fill(null);l.forEach((s,i)=>r[libres[i]]=s);return{a:r,n};
}
