// Sous Windows, sans sauvegarde : la version de départ s'installe elle-même la version suivante, puis redémarre.
// node essais/maj-windows.mjs <dossier de départ> <archive .zip de la version suivante, 9.9.9>
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import http from 'node:http';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const [,,avant,archive]=process.argv,T=fs.mkdtempSync(path.join(os.tmpdir(),'maj-')),A=path.join(T,'Dossier avec é et espaces'),exe=path.join(A,'EditeurSauvegardeNMS.exe'),zip=fs.readFileSync(archive),R='/clement669/nms-save-editor/releases',h=b=>crypto.createHash('sha256').update(b).digest('hex');
fs.cpSync(avant,A,{recursive:true});fs.mkdirSync(path.join(T,'saves'));
const g=http.createServer((q,r)=>q.url==='/repos'+R+'/latest'?r.end(JSON.stringify({tag_name:'v9.9.9',body:'',assets:[{size:zip.length,digest:'sha256:'+h(zip),browser_download_url:`http://127.0.0.1:${g.address().port}${R}/download/v9.9.9/x.zip`}]})):r.end(zip));await new Promise(r=>g.listen(0,'127.0.0.1',r));
const s=spawn(exe,['--dossier',path.join(T,'saves'),'--copies',path.join(T,'copies'),'--sans-fenetre'],{env:{...process.env,EDITEUR_ESSAI_MAJ:'http://127.0.0.1:'+g.address().port}}),debut=h(fs.readFileSync(exe));
const url=await new Promise((r,non)=>{s.stdout.once('data',d=>r(String(d).trim()));s.once('exit',c=>non(Error('arrêt au démarrage : '+c)));setTimeout(()=>non(Error('ne démarre pas')),60000)}),[u,cle]=url.split('/#');
const api=async(p,m='GET')=>{const r=await fetch(u+'/api/'+p,{method:m,headers:{'X-Cle':cle}});const j=await r.json();if(!r.ok)throw Error(j.erreur);return j},pause=t=>new Promise(r=>setTimeout(r,t));let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
console.log('départ',(await api('ici')).actuelle);ok('images servies',(await fetch(u+'/icones-0.webp')).ok);ok('nouvelle version vue',(await api('version')).nouvelle);await api('version','POST');
let v='';for(let i=0;i<60&&v!=='9.9.9';i++){await pause(500);try{v=(await api('ici')).actuelle}catch{}}
ok('nouvelle version lancée : '+v,v==='9.9.9');ok('application remplacée',h(fs.readFileSync(exe))!==debut);ok('images toujours servies',(await fetch(u+'/icones-0.webp')).ok);await pause(5000);
ok('anciens fichiers effacés',!fs.readdirSync(A,{recursive:true}).some(f=>String(f).endsWith('.ancien')));await pause(25000);let mort=false;try{await fetch(u)}catch{mort=true}ok('arrêt sans fenêtre',mort);g.close();console.log('échecs',ko);process.exit(ko?1:0);
