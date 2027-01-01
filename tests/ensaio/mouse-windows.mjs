// Clique de mouse no nível do Windows, enviado SÓ à janela do navegador do ensaio (PostMessage); não mexe no cursor do
// computador. Existe porque o clique do Playwright não abre a janelinha de um <select> no Firefox nem numa página vazia.
// Precisa do navegador com janela (headless: false).
import { spawn } from "node:child_process";
const PS = `
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System;using System.Text;using System.Collections.Generic;using System.Runtime.InteropServices;
public class M{
 public delegate bool P(IntPtr h,IntPtr l);
 [DllImport("user32.dll")]static extern bool EnumWindows(P p,IntPtr l);
 [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")]static extern bool ScreenToClient(IntPtr h,ref POINT p);
 [DllImport("user32.dll")]static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
 [DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")]static extern bool SetProcessDpiAwarenessContext(IntPtr v);
 public struct POINT{public int X,Y;} public struct RECT{public int L,T,R,B;}
 public static void Dpi(){SetProcessDpiAwarenessContext((IntPtr)(-4));}
 public static string Lista(uint pid){var r=new List<string>();EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&IsWindowVisible(h)){var s=new StringBuilder(200);GetClassName(h,s,200);RECT c;GetWindowRect(h,out c);r.Add(h.ToInt64()+":"+s+":"+c.L+","+c.T+","+(c.R-c.L)+","+(c.B-c.T));}return true;},IntPtr.Zero);return string.Join("|",r);}
 public static void Clique(long hw,int x,int y){var h=(IntPtr)hw;var p=new POINT{X=x,Y=y};ScreenToClient(h,ref p);var l=(IntPtr)((p.Y<<16)|(p.X&0xffff));PostMessage(h,0x200,IntPtr.Zero,l);System.Threading.Thread.Sleep(30);PostMessage(h,0x201,(IntPtr)1,l);System.Threading.Thread.Sleep(40);PostMessage(h,0x202,IntPtr.Zero,l);}
}
'@
[M]::Dpi()
[Console]::Out.WriteLine('pronto')
while($null -ne ($linha=[Console]::In.ReadLine())){ $a=$linha -split ' '; if($a[0] -eq 'lista'){[Console]::Out.WriteLine('ok '+[M]::Lista([uint32]$a[1]))} elseif($a[0] -eq 'clique'){[M]::Clique([long]$a[1],[int]$a[2],[int]$a[3]);[Console]::Out.WriteLine('ok')} elseif($a[0] -eq 'pid'){$r=(Get-CimInstance Win32_Process -Filter "Name='firefox.exe'" | Where-Object { $_.ExecutablePath -match 'ms-playwright' -and [M]::Lista([uint32]$_.ProcessId) -match 'MozillaWindowClass' } | Select-Object -First 1).ProcessId;[Console]::Out.WriteLine('ok '+$r)} }
`;
export async function mouseDoWindows() {
  const f = spawn("powershell", ["-NoProfile", "-EncodedCommand", Buffer.from(PS, "utf16le").toString("base64")], { stdio: ["pipe", "pipe", "inherit"] });
  let resto = ""; const filas = [];
  f.stdout.on("data", (d) => { resto += d; let i; while ((i = resto.indexOf("\n")) >= 0) { const l = resto.slice(0, i).trim(); resto = resto.slice(i + 1); filas.shift()?.(l); } });
  const ler = () => new Promise((r) => filas.push(r));
  await ler();
  const pedir = async (c) => { const r = ler(); f.stdin.write(`${c}\n`); return (await r).replace(/^ok ?/, ""); };
  const janelas = async (pid) => (await pedir(`lista ${pid}`)).split("|").filter(Boolean).map((t) => { const [h, classe, r] = t.split(":"); return { h, classe, r: r.split(",").map(Number) }; });
  return { pidDoFirefox: async () => Number(await pedir("pid")), janelas, clicar: (h, x, y) => pedir(`clique ${h} ${Math.round(x)} ${Math.round(y)}`), fechar: () => f.stdin.end() };
}
/** Clica no centro do elemento com o mouse do Windows. Devolve as janelas do navegador antes e depois (a lista aberta é uma a mais). */
export async function clicarPeloWindows(mouse, pid, sel) {
  await sel.scrollIntoViewIfNeeded();
  const c = await sel.evaluate((e) => { const r = e.getBoundingClientRect(), d = devicePixelRatio; return { x: (mozInnerScreenX + r.left + r.width / 2) * d, y: (mozInnerScreenY + r.top + r.height / 2) * d }; });
  const antes = await mouse.janelas(pid), principal = antes.filter((j) => j.classe === "MozillaWindowClass").sort((a, b) => b.r[2] * b.r[3] - a.r[2] * a.r[3])[0];
  await mouse.clicar(principal.h, c.x, c.y);
  let depois = antes;
  for (let i = 0; i < 20 && depois.length <= antes.length; i += 1) { await new Promise((r) => setTimeout(r, 75)); depois = await mouse.janelas(pid); }
  const nova = depois.find((j) => !antes.some((a) => a.h === j.h)) || null;
  return { abriu: Boolean(nova), nova, principal, antes: antes.length, depois: depois.length };
}
