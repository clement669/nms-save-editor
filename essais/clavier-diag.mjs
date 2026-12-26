// Diagnostic : où va le clavier au démarrage de la fenêtre ?
import {spawn,execFileSync} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const pause=t=>new Promise(r=>setTimeout(r,t)),exe=path.resolve('pub/EditeurSauvegardeNMS.exe');
fs.writeFileSync('d.ps1',`
Add-Type -Name W -Namespace E -MemberDefinition @'
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,int[] r);
[DllImport("user32.dll")]public static extern int GetWindowThreadProcessId(IntPtr h,out int p);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetClassName(IntPtr h,System.Text.StringBuilder s,int n);
[StructLayout(LayoutKind.Sequential)]public struct G{public int s,f;public IntPtr a,o,c,m,ms,ca;public int x,y,z,t;}
[DllImport("user32.dll")]public static extern bool GetGUIThreadInfo(int t,ref G g);
'@
function Cl($h){$s=New-Object Text.StringBuilder 200;[void][E.W]::GetClassName($h,$s,200);"$s"}
function Etat($n){$f=[E.W]::GetForegroundWindow();$p=0;$t=[E.W]::GetWindowThreadProcessId($f,[ref]$p);$g=New-Object E.W+G;$g.s=[Runtime.InteropServices.Marshal]::SizeOf($g);[void][E.W]::GetGUIThreadInfo($t,[ref]$g);$r=New-Object int[] 4;[void][E.W]::GetWindowRect($w.MainWindowHandle,$r);"$n avant-plan=$((Get-Process -Id $p).Name)/$(Cl $f) clavier=$(Cl $g.o) rect=$($r -join ',')"}
$w=Get-Process EditeurSauvegardeNMS | ? MainWindowHandle | select -First 1
$c=New-Object -ComObject WScript.Shell
Etat 'depart'
"active=$($c.AppActivate($w.Id))"; Start-Sleep -m 400; Etat 'active'
$c.SendKeys('{F11}'); Start-Sleep 1; Etat 'f11'
$c.SendKeys('{F11}'); Start-Sleep 1; Etat 'f11bis'
`);
for(let i=0;i<1;i++){const T=fs.mkdtempSync(path.join(os.tmpdir(),'d-'));fs.mkdirSync(path.join(T,'s'));
const charge=Number(process.env.N)%2?Array.from({length:12},()=>spawn(process.execPath,['-e','setTimeout(()=>process.exit(),7000);for(;;)if(Date.now()-performance.timeOrigin>7000)break'],{stdio:'ignore'})):[];const s=spawn(exe,['--dossier',path.join(T,'s'),'--copies',path.join(T,'c'),'--port',String(45900+i),'--cle','essai'.repeat(6)],{stdio:'ignore'});await pause(9000);
try{console.log('== essai',i,'\n'+execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File','d.ps1'],{encoding:'utf8'}).trim())}catch(e){console.log('erreur',e.message.slice(0,300))}
s.kill();await pause(1500)}

console.log('TRACE',fs.readFileSync(path.join(os.tmpdir(),'clavier.txt'),'utf8'));
