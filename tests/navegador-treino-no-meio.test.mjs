// E6 (M-20270101-01): fechar o treino no meio guarda os blocos já marcados, neste navegador, por aluno e por treino, e os
// devolve ao reabrir o MESMO treino do MESMO aluno. Fechar nunca cria registro nem mexe em XP, frequência, ciclo, conquistas
// ou cargas; só concluir cria. Concluir, trocar de aluno ou mudar os blocos da prescrição descarta as marcas. O que fica
// guardado não vai para a nuvem e não tem PIN nem nome. Nuvem falsa COM ESTADO, dados de demonstração. Espera CONDIÇÕES.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { docsDemonstracao, JOY, LIA, PIN_ALUNO } from "./helpers/conflitos-demonstracao.mjs";

const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const bloco = (n) => ({ id: `b${n}`, name: `Bloco ${n}`, rounds: 3, exercises: [{ id: "ex-e6", name: "Agachamento E6", repetitions: "8", prescriptionMode: "exact" }] });
const TREINO = { id: "workout-e6", name: "Treino E6", tier: "escudeiro", blocks: [1, 2, 3].map(bloco) };
const plano = () => ({ totalCycles: 4, workoutIds: [TREINO.id], completed: [], assignedAt: "2026-12-01", updatedAt: "2026-12-01T10:00:00.000Z" });
// os dois alunos têm o MESMO treino (os mesmos ids de bloco): só a conferência do aluno impede a marca de passar de um para o outro
const nuvem = await iniciarNuvemFalsa({ docs: { ...docsDemonstracao(), "terra-biblioteca-treinos": [TREINO], "terra-exercicios-catalogo": [{ id: "ex-e6", name: "Agachamento E6", measureType: "repetitions", laterality: "bilateral" }], "terra-planos-ciclo": { [JOY.id]: plano(), [LIA.id]: plano() } } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

const CAPTURAS = process.env.TERRA_CAPTURAS, CHAVE = "terra-blocos-marcados-v1";
let appUrl, pararApp = async () => {}, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp(); await nuvem.parar(); });
const url = (caminho) => new URL(caminho, appUrl).href;
const MARCADOS = "[...document.querySelectorAll('.block-complete-button')].map(b=>b.getAttribute('aria-pressed')==='true')";
const DADOS = ["terra-historico-treinos", "terra-registro-frequencia", "terra-planos-ciclo", "terra-alunos", "terra-exercicios-cargas", "terra-conquistas-inventario-v1", "terra-xp-recompensas-v1"];

test("fechar o treino no meio guarda os blocos marcados, sem criar registro; reabrir devolve; concluir, trocar de aluno ou mudar a prescrição descarta", { timeout: 300_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "e6", scriptSessao: nuvem.scriptSessao, gravacoes: false });
  const a = navegador.abaInicial;
  await a.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const capturar = async (nome) => { if (!CAPTURAS) return; const { data } = await a.send("Page.captureScreenshot", { format: "png" }); await mkdir(CAPTURAS, { recursive: true }); await writeFile(`${CAPTURAS}/${nome}`, Buffer.from(data, "base64")); };
  const abrirTreino = async (p) => {
    await a.ir(url(`aluno/${p.id}`)); await a.pin(PIN_ALUNO); await a.esperar("document.querySelector('.profile-tabs')!==null", 60000);
    await a.clicar("document.querySelector('.profile-tabs button[data-tab=training]')", "Treino de hoje");
    await a.esperar("document.querySelectorAll('.block-complete-button').length===3");
    await a.ev("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  };
  const marcar = async (n) => { await a.clicar(`document.querySelectorAll('.block-complete-button')[${n}]`, `bloco ${n + 1}`); await a.esperar(`${MARCADOS}[${n}]===true`); };
  const encerrar = async () => { await a.clicarBotao("Encerrar sessão"); await a.esperar("document.querySelector('.block-complete-button')===null", 30000); };
  const dados = () => a.ev(`JSON.stringify(${JSON.stringify(DADOS)}.map(k=>localStorage.getItem(k)))`);
  const filaVazia = () => a.esperar("!(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').pending||[]).length", 60000);
  const registros = async (p) => ((await a.lido("terra-historico-treinos"))?.[p.id] || []).length;

  // 1. marca 2, encerra a sessão no meio, reabre: as 2 continuam; nada foi registrado, aqui nem na nuvem
  await abrirTreino(JOY); await filaVazia();
  const antes = await dados(), escritas = () => nuvem.estado.eventos.filter((e) => /^(atualizar|inserir|gravar)/.test(e.tipo)).length, escritasAntes = escritas();
  await marcar(0); await marcar(1);
  await encerrar();
  await abrirTreino(JOY);
  await capturar("e6-1-reaberto-com-2-blocos.png");
  assert.equal(await dados(), antes, "fechar no meio não muda registro, frequência, ciclo, XP, conquistas nem cargas");
  assert.deepEqual(await a.ev(MARCADOS), [true, true, false], "os 2 blocos marcados continuam marcados");
  await filaVazia();
  assert.equal(escritas(), escritasAntes, "nada foi escrito na nuvem");
  assert.equal(nuvem.estado.docs.has(CHAVE), false, "as marcas não vão para a nuvem");
  const guardado = await a.ev(`localStorage.getItem(${JSON.stringify(CHAVE)})||''`);
  assert.ok(guardado.includes(JOY.id)); assert.doesNotMatch(guardado, /2468|Joy Demonstração|Demonstração/, "sem PIN e sem nome");

  // 2. fechar sem «Encerrar sessão» (a aba some) também mantém; desmarcar vale
  await a.clicar("document.querySelectorAll('.block-complete-button')[0]", "desmarcar o bloco 1"); await a.esperar(`${MARCADOS}[0]===false`);
  await abrirTreino(JOY);
  assert.deepEqual(await a.ev(MARCADOS), [false, true, false]);
  await marcar(0);

  // 3. concluir depois cria UM registro (com os 2 blocos) e descarta as marcas: a próxima sessão do mesmo treino começa vazia
  await a.clicarBotao("Finalizar treino"); await a.esperar("document.querySelector('.workout-completion-confirmation')!==null");
  await a.clicar("document.querySelector('.workout-completion-confirmation button.primary')", "confirmar");
  await a.esperar("document.querySelector('.complete-screen')!==null", 60000);
  assert.equal(await registros(JOY), 1, "um registro");
  assert.deepEqual((await a.lido("terra-historico-treinos"))[JOY.id][0].completedBlockIds, ["b1", "b2"]);
  assert.equal(await a.ev(`localStorage.getItem(${JSON.stringify(CHAVE)})`), null, "concluiu: nada guardado");
  await abrirTreino(JOY);
  assert.deepEqual(await a.ev(MARCADOS), [false, false, false], "a próxima sessão começa vazia");
  assert.equal(await registros(JOY), 1);

  // 4. trocar de aluno não leva as marcas
  await marcar(0); await marcar(2); await encerrar();
  await abrirTreino(LIA);
  assert.deepEqual(await a.ev(MARCADOS), [false, false, false], "a Lia não recebe as marcas da Joy");
  assert.equal(await registros(LIA), 0);
  await marcar(1); await encerrar();

  // 5. outro computador muda só o modelo na Biblioteca: a prescrição da Lia tem a cópia dela do treino, as marcas ficam
  const voltas = (n) => [bloco(1), { ...bloco(2), rounds: n }, bloco(3)];
  const naNuvem = (chave, mudar) => { const d = nuvem.estado.docs.get(chave); d.value = mudar(d.value); d.version += 1; };
  naNuvem("terra-biblioteca-treinos", () => [{ ...TREINO, blocks: voltas(5) }]);
  await abrirTreino(LIA);
  assert.deepEqual(await a.ev(MARCADOS), [false, true, false], "a prescrição da Lia não mudou");

  // 6. a prescrição dela muda entre fechar e reabrir (o bloco 2 passa a ter 5 voltas): as marcas são descartadas
  await encerrar(); await filaVazia();
  naNuvem("terra-planos-ciclo", (v) => ({ ...v, [LIA.id]: { ...v[LIA.id], workoutSnapshots: { [TREINO.id]: { ...TREINO, blocks: voltas(5) } } } }));
  await abrirTreino(LIA);
  assert.equal((await a.lido("terra-planos-ciclo"))[LIA.id].workoutSnapshots[TREINO.id].blocks[1].rounds, 5, "este computador recebeu a prescrição nova");
  assert.deepEqual(await a.ev(MARCADOS), [false, false, false], "blocos diferentes: as marcas não voltam");

  // 7. o treinador prescreve de novo, com os mesmos blocos: é outra prescrição, começa vazia
  await marcar(0); await encerrar(); await filaVazia();
  naNuvem("terra-planos-ciclo", (v) => ({ ...v, [LIA.id]: { ...v[LIA.id], updatedAt: "2027-01-02T10:00:00.000Z" } }));
  await abrirTreino(LIA);
  assert.deepEqual(await a.ev(MARCADOS), [false, false, false], "prescrição nova: as marcas não voltam");
  assert.equal(await registros(LIA), 0, "nada disso registrou treino");
});
