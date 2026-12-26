// Passer à l’outil de réglage des mods : node essais/liaison.js <dossier contenant une sauvegarde> [image]
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');(async()=>{
const T=fs.mkdtempSync(path.join(os.tmpdir(),'lia-')),D=path.join(T,'st_1'),C=path.join(T,'commun');fs.mkdirSync(D);
const F=fs.readdirSync(process.argv[2]).filter(f=>/^save\d*\.hg$/.test(f))[0];
for(const f of[F,'mf_'+F]){fs.copyFileSync(path.join(process.argv[2],f),path.join(D,f));fs.chmodSync(path.join(D,f),0o644)}
const s=spawn(process.env.APPLI,['--dossier',D,'--copies',path.join(T,'copies'),'--sans-fenetre','--rester'],{env:{...process.env,EDITEUR_ESSAI_LIAISON:C}}),url=await new Promise(r=>s.stdout.on('data',d=>r(String(d).trim())));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({locale:'fr-FR',reducedMotion:'reduce',colorScheme:'light',viewport:{width:1440,height:900}});p.setDefaultTimeout(30000);
let ko=0;const ok=(n,v,x)=>{if(!v)ko++;console.log((v?'ok ':'KO ')+n,v?'':x??'')};p.on('pageerror',e=>ok('erreur de page',false,e.message));
try{
await p.goto(url);await p.waitForSelector('body.ouvert');ok('emplacement noté',path.isAbsolute(fs.readFileSync(path.join(C,'save-editor.txt'),'utf8')));
await p.click('#nav [data-a=outilMods]');await p.waitForSelector('#dlg[open]');ok('absent : page proposée',(await p.getAttribute('#dlg a','href')).endsWith('/nms-mod-config-menu/releases/latest'));if(process.argv[3])await p.screenshot({path:process.argv[3]});await p.click('#dlg [data-a=fermer]');
const exe=path.join(C,'Réglages été.exe');fs.writeFileSync(exe,`#!/bin/sh\necho x >> "${T}/lance"\nenv | grep -c EDITEUR_ > "${T}/env"\n`,{mode:0o755});fs.writeFileSync(path.join(C,'mod-settings.txt'),exe);
await p.click('#nav [data-a=outilMods]');await p.waitForSelector('#msg:not([hidden])');ok('annoncé',/s’ouvre/.test(await p.innerText('#msg')));await p.click('#nav [data-a=outilMods]');await p.waitForTimeout(800);
ok('lancé une seule fois',fs.readFileSync(path.join(T,'lance'),'utf8')==='x\n');ok('sans nos variables',fs.readFileSync(path.join(T,'env'),'utf8').trim()==='0');
for(const x of['relatif.exe',path.join(C,'parti.exe'),path.join(C,'save-editor.txt')]){fs.writeFileSync(path.join(C,'mod-settings.txt'),x);await p.click('#nav [data-a=outilMods]');await p.waitForSelector('#dlg[open]');await p.click('#dlg [data-a=fermer]')}ok('emplacements invalides refusés',true);
}catch(e){ko++;console.log('ARRÊT',e.message.slice(0,500))}
console.log('échecs',ko);await b.close();s.kill();process.exit(ko?1:0)})();
