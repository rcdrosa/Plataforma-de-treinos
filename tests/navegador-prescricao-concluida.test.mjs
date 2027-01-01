// E5 (M-20270101-01): o aluno que fez todas as sessões do plano vê «Prescrição concluída» no perfil, e não mais «Iniciar
// treino A» (que só abria a aba Treino com «Fale com seu treinador…»). Nada é escondido: a aba Treino, as sessões feitas
// (abrem o registro) e o histórico continuam. O Acompanhamento do treinador, a frequência, o XP e o ciclo não mudam.
// Modo local, dados de demonstração, pela tela. Espera CONDIÇÕES.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { JOY, PIN_ADMIN, PIN_ALUNO } from "./helpers/conflitos-demonstracao.mjs";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

const CAPTURAS = process.env.TERRA_CAPTURAS;
let appUrl, pararApp = async () => {}, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp(); });
const url = (caminho) => new URL(caminho, appUrl).href;
const TREINO = { id: "workout-e5", name: "Treino E5", tier: "escudeiro", blocks: [{ id: "b1", name: "Bloco 1", rounds: 1, exercises: [{ id: "ex-e5", name: "Agachamento E5", repetitions: "8", prescriptionMode: "exact" }] }] };
const DADOS = { "terra-alunos": [JOY], "terra-perfil-administrador-v1": { version: 1, avatarId: "master-rr", pin: PIN_ADMIN }, "terra-biblioteca-treinos": [TREINO], "terra-exercicios-catalogo": [{ id: "ex-e5", name: "Agachamento E5", measureType: "repetitions", laterality: "bilateral" }], "terra-planos-ciclo": { [JOY.id]: { totalCycles: 1, workoutIds: [TREINO.id], completed: [], assignedAt: "2026-12-01T10:00:00.000Z" } } };
const cartao = "(document.querySelector('.gr-next')?.innerText||'')";

test("fim do plano: o perfil do aluno troca «Iniciar treino A» por «Prescrição concluída», sem mudar registro, frequência, XP nem ciclo", { timeout: 300_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "e5", gravacoes: false, scriptSessao: `(()=>{if(localStorage.getItem('terra-alunos'))return;for(const [k,v] of Object.entries(${JSON.stringify(DADOS)}))localStorage.setItem(k,JSON.stringify(v))})()` });
  const a = navegador.abaInicial;
  await a.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const capturar = async (nome) => { if (!CAPTURAS) return; const { data } = await a.send("Page.captureScreenshot", { format: "png" }); await mkdir(CAPTURAS, { recursive: true }); await writeFile(`${CAPTURAS}/${nome}`, Buffer.from(data, "base64")); };
  const entrar = async () => { await a.ir(url(`aluno/${JOY.id}`)); await a.pin(PIN_ALUNO); await a.esperar("document.querySelector('.profile-tabs')!==null", 60000); };
  const aba = (t) => a.clicar(`document.querySelector('.profile-tabs button[data-tab=${t}]')`, `aba ${t}`);
  const numeros = async () => ({ registros: (await a.lido("terra-historico-treinos"))?.[JOY.id]?.length ?? 0, frequencia: (await a.lido("terra-registro-frequencia"))?.[JOY.id]?.length ?? 0, ciclo: (await a.lido("terra-planos-ciclo"))[JOY.id].completed.length, xp: (await a.lido("terra-alunos"))[0].xpTotal });

  // antes: falta uma sessão
  await entrar(); await aba("profile");
  await a.esperar(`${cartao}.includes('Iniciar treino A')`);
  assert.doesNotMatch(await a.ev(cartao), /Prescrição concluída/);
  await capturar("e5-1-falta-uma-sessao.png");

  // faz a última sessão, pela tela
  await aba("training");
  await a.clicar("document.querySelector('.block-complete-button')", "marcar o bloco");
  await a.esperar("document.querySelector('.block-complete-button[aria-pressed=true]')!==null");
  await a.clicarBotao("Finalizar treino"); await a.clicarBotao("Confirmar conclusão");
  await a.esperar("document.querySelector('.complete-screen')!==null", 60000);
  await a.esperar(`((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(JOY.id)}]||[]).length===1`);

  // depois: o plano acabou
  await entrar();
  const depois = await numeros();
  assert.deepEqual({ ...depois, xp: depois.xp > 0 }, { registros: 1, frequencia: 1, ciclo: 1, xp: true });
  await aba("profile"); await a.esperar(`${cartao}.length>0`);
  await capturar("e5-2-plano-terminado.png");
  const texto = await a.ev(cartao);
  assert.match(texto, /Prescrição concluída/);
  assert.match(texto, /Fale com seu treinador para uma nova prescrição/);
  assert.doesNotMatch(texto, /Iniciar treino/);
  // o que o aluno já podia fazer continua: a sessão feita abre o registro, e a aba Treino diz o mesmo de antes
  await aba("training"); await a.esperar("document.querySelector('main').innerText.includes('Fale com seu treinador para uma nova prescrição')");
  await aba("profile"); await a.clicar("document.querySelector('.gr-sq.done')", "sessão feita");
  await a.esperar("document.querySelectorAll('.history-session-card').length===1");
  assert.deepEqual(await numeros(), depois, "abrir as telas não muda registro, frequência, ciclo nem XP");

  // o treinador continua vendo «Prescrição encerrada»
  await a.ir(url("entrar/administrador")); await a.pin(PIN_ADMIN); await a.esperar("document.querySelector('.admin-tabs')!==null", 60000);
  await a.clicar("[...document.querySelectorAll('.admin-tabs button')].find(b=>b.textContent.trim().startsWith('Acompanhamento'))", "Acompanhamento");
  await a.esperar("document.querySelector('.admin-modal').innerText.includes('Prescrição encerrada')");
  assert.deepEqual(await numeros(), depois);
});
