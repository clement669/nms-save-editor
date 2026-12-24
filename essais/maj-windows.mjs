// Sous Windows, sans sauvegarde : la version de départ s'installe elle-même la version suivante, puis redémarre.
// node essais/maj-windows.mjs <dossier de départ> <archive .zip de la version suivante, 9.9.9> <fenetre|edge> <dossier des captures>
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import http from 'node:http';import crypto from 'node:crypto';import {spawn,execFileSync} from 'node:child_process';
const [,,avant,archive,mode,captures]=process.argv,fenetre=mode==='fenetre',T=fs.mkdtempSync(path.join(os.tmpdir(),'maj-')),A=path.join(T,'Dossier avec é et espaces'),exe=path.join(A,'EditeurSauvegardeNMS.exe'),zip=fs.readFileSync(archive),R='/clement669/nms-save-editor/releases',h=b=>crypto.createHash('sha256').update(b).digest('hex');
fs.mkdirSync(path.join(A,'donnees'),{recursive:true});fs.mkdirSync(path.join(T,'saves'));fs.mkdirSync(captures,{recursive:true});
for(const f of['EditeurSauvegardeNMS.exe','LISEZMOI.md','LICENSE',...fs.readdirSync(path.join(avant,'donnees')).map(f=>'donnees/'+f)])fs.writeFileSync(path.join(A,f),fs.readFileSync(path.join(avant,f)));
const g=http.createServer((q,r)=>q.url==='/repos'+R+'/latest'?r.end(JSON.stringify({tag_name:'v9.9.9',body:'',assets:[{size:zip.length,digest:'sha256:'+h(zip),browser_download_url:`http://127.0.0.1:${g.address().port}${R}/download/v9.9.9/x.zip`}]})):r.end(zip));await new Promise(r=>g.listen(0,'127.0.0.1',r));
const cle='essai'.repeat(6),port=fenetre?45871:45872,u='http://127.0.0.1:'+port,debut=h(fs.readFileSync(exe));
const s=spawn(exe,['--dossier',path.join(T,'saves'),'--copies',path.join(T,'copies'),'--port',port,'--cle',cle,...(fenetre?[]:['--sans-fenetre'])],{stdio:'ignore',env:{...process.env,EDITEUR_ESSAI_MAJ:'http://127.0.0.1:'+g.address().port}});let arret=null;s.once('exit',c=>arret=c);
const api=async(p,m='GET')=>{const r=await fetch(u+'/api/'+p,{method:m,headers:{'X-Cle':cle}});const j=await r.json();if(!r.ok)throw Error(j.erreur);return j},pause=t=>new Promise(r=>setTimeout(r,t));let ko=0;const ok=(n,v)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n)};
const ps=c=>execFileSync('powershell',['-NoProfile','-Command',c],{encoding:'utf8'}).trim(),titres=()=>ps("Get-Process EditeurSauvegardeNMS -ErrorAction SilentlyContinue | % { $_.MainWindowTitle }");
const capture=n=>ps(`Add-Type -A System.Windows.Forms,System.Drawing; $b=[Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${path.resolve(captures,mode+'-'+n+'.png')}')`);
const attendre=async(f,n=60)=>{for(let i=0;i<n;i++){try{const v=await f();if(v)return v}catch{}await pause(500)}return null};
const journal=()=>{const f=path.join(process.env.LOCALAPPDATA,'EditeurSauvegardeNMS','erreur.txt');if(fs.existsSync(f))console.log('JOURNAL',fs.readFileSync(f,'utf8'))};
const v0=await attendre(()=>api('ici'));if(!v0){console.log('KO ne démarre pas',arret);journal();process.exit(1)}console.log('départ',v0.actuelle);
if(fenetre){ok('fenêtre ouverte',await attendre(()=>/diteur de sauvegarde/.test(titres()),30));await pause(4000);capture(1);journal()}
ok('images servies',(await fetch(u+'/icones-0.webp')).ok);ok('polices servies',(await fetch(u+'/polices/p1.woff2')).ok&&(await fetch(u+'/polices/p2.woff2')).ok);ok('nouvelle version vue',(await api('version')).nouvelle);await api('version','POST');
const v=await attendre(async()=>(await api('ici')).actuelle==='9.9.9');ok('nouvelle version lancée',v);ok('application remplacée',h(fs.readFileSync(exe))!==debut);ok('images toujours servies',(await fetch(u+'/icones-0.webp')).ok);
if(fenetre){ok('fenêtre rouverte',await attendre(()=>/diteur de sauvegarde/.test(titres()),30));await pause(4000);capture(2)}else await pause(4000);
ok('anciens fichiers effacés',!fs.readdirSync(A,{recursive:true}).some(f=>String(f).endsWith('.ancien')));
if(fenetre)ps('Get-Process EditeurSauvegardeNMS | % { $_.CloseMainWindow() }');
else await pause(26000); // chaque demande repousse l'arrêt : on attend donc sans rien demander
ok(fenetre?'s’arrête quand on ferme la fenêtre':'s’arrête sans fenêtre',await attendre(async()=>{try{await fetch(u);return false}catch{return true}},16));journal();g.close();console.log('échecs',ko);process.exit(ko?1:0);
