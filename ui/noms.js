/* Noms tirés au sort. Les modèles de noms (« {nom} de {propriété} », « {verbe} {adjectif} de {nom inventé} »...) et leurs mots
   sont ceux du jeu, dans la langue choisie : langues/tirage-<code>.json. Deux choses ne sont pas dans ses fichiers, et sont donc
   approchées ici : la façon dont il invente un nom propre, et la forme exacte de ses numéros. */
let TIRAGE=null;
const chargerTirage=async()=>TIRAGE??=await fetch('langues/tirage-'+LG+'.json').then(r=>{if(!r.ok)throw Error('tirage');return r.json()});
const hasardN=n=>Math.floor(Math.random()*n),auHasard=l=>l[hasardN(l.length)];
const DEBUTS='b d f g h k l m n p r s t v w y z k n r t s sh ch kr tr th st dr gr br'.split(' '),MILIEUX='a a a e e i i o o u u ae ai ei ou ia'.split(' '),FINS=['','','','','n','n','r','s','l','k','m','t','sh','nd','rk'];
const LAIDS=/n[ie]g|fuk|f[au]g|shit|cunt|k[ao]k[ae]|naz|put[aeo]|merd|bit[ec]|slut|gay|gei|jap|porn|sex|anus|an[ou]s|pis|kill|kul|dik|rape|viol|tits|homo|kon$|kunt|hitl/;
/* Un nom propre inventé, de 4 à 9 lettres. */
function nomInvente(){for(;;){let s=Math.random()<.3?auHasard([...'aeiou']):'';const n=s||Math.random()<.65?2:3;for(let k=0;k<n;k++)s+=auHasard(DEBUTS)+auHasard(MILIEUX)+(k===n-1||Math.random()<.25?auHasard(FINS):'');
  if(s.length>3&&s.length<10&&!/[^aeiou]{4}|[aeiou]{3}/.test(s)&&!LAIDS.test(s))return s[0].toUpperCase()+s.slice(1)}}
const romain=n=>['','X'][n/10|0]+['','I','II','III','IV','V','VI','VII','VIII','IX'][n%10],lettre=()=>auHasard([...'ABCDEFGHJKLMNPRSTUVWXYZ']);
/* Comme « Radiant Pillar BC1 » : une ou deux lettres, un ou deux chiffres. */
const codeN=()=>Math.random()<.5?lettre()+lettre()+(1+hasardN(9)):lettre()+(10+hasardN(90));
const TROUS={PROCNAME:nomInvente,NUMERAL:()=>romain(2+hasardN(18)),SHIPCODE:codeN,SERIALNUM:codeN,NUMBER:()=>1+hasardN(9),NUM:()=>10+hasardN(90),SYM:()=>auHasard([...'XZKVQ'])+(1+hasardN(9)),SYM1:lettre,SYM2:()=>1+hasardN(9)};
/* genre : vaisseau, vivant, sentinelle, outil, baton, cargo ou fregate. Le champ du nom accepte 40 caractères. */
function tirerNom(genre,sauf=''){
  const T={...TIRAGE.vaisseau,...TIRAGE[genre]};
  for(let k=0;k<200;k++){
    let n=auHasard(T.f).replace(/%(\w+)%/g,(_,t)=>T[t]?.length?auHasard(T[t]):TROUS[t]?.()??'').trim();
    if(LG==='fr')n=n.replace(/(^|\s)(d[eu]|l[ea]) (?=[aeiouâéèêîôû])/gi,(t,a,b)=>a+b[0]+'’');
    n=n[0].toLocaleUpperCase(LG)+n.slice(1);if(n.length<=40&&n!==sauf)return n}
  return nomInvente();
}
const genreNom=l=>l.k==='tool'?/^staff/.test(l.look?.modele||'')?'baton':'outil':l.k==='cargo'?'cargo':l.sous==='Vaisseau vivant'?'vivant':l.sous==='Intercepteur sentinelle'?'sentinelle':'vaisseau';
