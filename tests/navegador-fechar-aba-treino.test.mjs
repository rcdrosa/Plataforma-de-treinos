// C2 (M-20261230-02): «Fechar treino» no fim do treino, na aba própria do aluno (?perfil=<id>), tenta fechar a aba.
// Rota 1: aba aberta por script (window.open, como o clique na escolha de perfil que abre a aba do aluno): o navegador
// deixa fechar e a aba some. Rota 2: aba comum (navegada à mão, várias páginas no histórico): o navegador recusa, e em
// ~300 ms a aba vai para a escolha de perfil com «Sessão encerrada», como antes. Modo local, dados de demonstração.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";

delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, connectChildPage, delay, startViteApp } = await import("./helpers/browser.mjs");

let appUrl, stopApp = async () => {}, b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-fechar-aba-"); });
after(async () => { await b?.close(); await stopApp(); });

// um perfil novo por teste e por rodada: o app mescla de volta (da memória) registros que a semente apaga
let PERFIL = "";
const novoPerfil = (rota) => { PERFIL = `practitioner-c2-${rota}-${Date.now()}`; };
const semente = () => `(()=>{localStorage.clear();const profile={id:${JSON.stringify(PERFIL)},name:'Aluna C2',role:'practitioner',className:'Forjador',classId:'forjador',level:1,xpBalance:0,xpTotal:0,initials:'C2',color:'ember',pin:'0000',birthDate:'',active:true,quarantined:false,avatarGender:'female',isTestData:false};
const workout={id:'workout-c2',name:'Treino C2',tier:'escudeiro',blocks:[{id:'block-c2',name:'Bloco C2',rounds:1,exercises:[]}]};
localStorage.setItem('terra-alunos',JSON.stringify([profile]));localStorage.setItem('terra-biblioteca-treinos',JSON.stringify([workout]));
localStorage.setItem('terra-planos-ciclo',JSON.stringify({[profile.id]:{totalCycles:12,workoutIds:[workout.id],completed:[],assignedAt:'2026-09-01',updatedAt:'2026-09-01'}}));
for(const key of ['terra-demo-atividades-v44','terra-pin-padrao-v1','terra-demo-ciclos-v44','terra-demo-alunos-v44'])localStorage.setItem(key,'1');})()`;

const clicar = async (p, expr) => assert.equal(await p.evaluate(`Boolean((()=>{const t=${expr};if(!t)return false;t.click();return true})())`), true, `sem alvo: ${expr}`);

/** PIN 0000 pelo teclado da tela, treino de hoje, o bloco, Finalizar, Concluir; depois «Fechar treino». */
async function concluirEFechar(p) {
  await p.waitFor("document.querySelector('.keypad')!==null", 120000);
  for (let i = 0; i < 4; i += 1) {
    await clicar(p, "[...document.querySelectorAll('.keypad button')].find(x=>x.textContent.trim()==='0')");
    if (i < 3) await p.waitFor(`[...document.querySelectorAll('.pin-fields')[0].querySelectorAll('input')].filter(x=>x.value!=='').length===${i + 1}`, 60000);
  }
  await p.waitFor("document.querySelector('.profile-tabs')!==null", 60000);
  await clicar(p, "document.querySelector('.profile-tabs button[data-tab=training]')");
  await p.waitFor("document.querySelector('.block-complete-button')!==null", 60000);
  await clicar(p, "document.querySelector('.block-complete-button')");
  await clicar(p, "[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Finalizar treino'))");
  await p.waitFor("document.querySelector('.workout-completion-confirmation')!==null", 60000);
  await clicar(p, "document.querySelector('.workout-completion-confirmation button.primary')");
  await p.waitFor("document.querySelector('.complete-screen')!==null", 90000);
  assert.equal(await p.evaluate("document.querySelector('.complete-screen button.primary').textContent.trim()"), "Fechar treino");
  await clicar(p, "document.querySelector('.complete-screen button.primary')");
}

async function paginasAbertas() {
  const port = Number((await readFile(join(b.profileDir, "DevToolsActivePort"), "utf8")).split("\n")[0]);
  return (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((x) => x.type === "page");
}

test("C2 rota 1: aba do aluno aberta por script: «Fechar treino» fecha a aba (o registro ficou guardado)", async () => {
  novoPerfil("rota1");
  await b.navigate(appUrl);
  await b.evaluate(semente());
  await b.navigate(appUrl);
  await b.waitFor("document.querySelector('.select-screen')!==null", 120000);
  const endereco = new URL(`?perfil=${encodeURIComponent(PERFIL)}`, appUrl).href;
  await b.send("Runtime.evaluate", { expression: `window.open(${JSON.stringify(endereco)},'_blank');true`, userGesture: true });
  const filha = await connectChildPage(b, (u) => u.includes(`perfil=${PERFIL}`), { timeout: 60000 });
  try {
    await concluirEFechar(filha);
    const fim = Date.now() + 10000;
    while (Date.now() < fim && (await paginasAbertas()).some((x) => x.url.includes(`perfil=${PERFIL}`))) await delay(100);
    assert.equal((await paginasAbertas()).some((x) => x.url.includes(`perfil=${PERFIL}`)), false, "a aba do aluno fechou");
  } finally { await filha.close?.().catch(() => {}); }
  const historico = await b.evaluate(`(JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}')[${JSON.stringify(PERFIL)}]||[]).length`);
  assert.equal(historico, 1, "a conclusão foi gravada antes de a aba fechar");
});

test("C2 rota 2: aba comum (o navegador não deixa fechar): em ~300 ms volta à escolha de perfil com «Sessão encerrada»", async () => {
  novoPerfil("rota2");
  await b.navigate(appUrl);
  await b.evaluate(semente());
  await b.navigate(new URL(`?perfil=${encodeURIComponent(PERFIL)}`, appUrl).href);
  await b.waitFor("document.querySelector('.keypad')!==null", 120000);
  const antes = await b.evaluate(`(JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}')[${JSON.stringify(PERFIL)}]||[]).length`);
  await concluirEFechar(b);
  await b.waitFor("document.querySelector('.select-screen [role=status]')?.textContent==='Sessão encerrada'", 30000);
  assert.equal(await b.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')"), null, "a sessão de acesso termina");
  assert.equal(await b.evaluate(`(JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}')[${JSON.stringify(PERFIL)}]||[]).length`), antes + 1, "a conclusão foi gravada");
});
