// Sous Windows, sans jeton : la 0.1.8 publiée trouve la dernière version sur GitHub, l'installe et redémarre.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import crypto from 'node:crypto';import {spawn,execFileSync} from 'node:child_process';
const D='https://github.com/clement669/nms-save-editor/releases/',T=fs.mkdtempSync(path.join(os.tmpdir(),'reel-')),h=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),pause=t=>new Promise(r=>setTimeout(r,t));
let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
const prendre=async(u,d)=>{const r=await fetch(D+u);if(!r.ok)throw Error(u+' '+r.status);const z=path.join(T,d+'.zip');fs.writeFileSync(z,Buffer.from(await r.arrayBuffer()));fs.mkdirSync(path.join(T,d));execFileSync('C:\\Windows\\System32\\tar.exe',['-xf',z,'-C',path.join(T,d)])};
await prendre('download/v0.1.8/Editeur-de-sauvegarde-NMS.zip','avant');await prendre('latest/download/Editeur-de-sauvegarde-NMS.zip','apres');fs.mkdirSync(path.join(T,'saves'));
const exe=path.join(T,'avant','EditeurSauvegardeNMS.exe'),cle='essai'.repeat(6),u='http://127.0.0.1:45873',env={...process.env};delete env.EDITEUR_ESSAI_MAJ;
spawn(exe,['--dossier',path.join(T,'saves'),'--copies',path.join(T,'copies'),'--port','45873','--cle',cle,'--sans-fenetre'],{stdio:'ignore',env});
const api=async(p,m='GET')=>{const r=await fetch(u+'/api/'+p,{method:m,headers:{'X-Cle':cle}}),j=await r.json();if(!r.ok)throw Error(j.erreur);return j};
const attendre=async f=>{for(let i=0;i<80;i++){try{const v=await f();if(v)return v}catch{}await pause(500)}};
ok('départ en 0.1.8',(await attendre(()=>api('ici')))?.actuelle==='0.1.8');
const v=await api('version');console.log(JSON.stringify({...v,notes:v.notes.length+' caractères'}));ok('nouvelle version vue sur GitHub',v.nouvelle);
await api('version','POST');ok('nouvelle version lancée',await attendre(async()=>(await api('ici')).actuelle===v.derniere));
ok('application identique à celle de GitHub',h(exe)===h(path.join(T,'apres','EditeurSauvegardeNMS.exe')));
console.log('échecs',ko);process.exit(ko?1:0);
