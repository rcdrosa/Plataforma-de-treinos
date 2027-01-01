// E6 (M-20270101-01): fechar o treino no meio guarda os blocos já marcados, neste navegador, por aluno e por treino, e os
// devolve ao reabrir o MESMO treino do MESMO aluno. Fechar nunca cria registro nem mexe em XP, frequência, ciclo, conquistas
// ou cargas; só concluir cria. Concluir, trocar de aluno ou mudar os blocos da prescrição descarta as marcas. O que fica
// guardado não vai para a nuvem e não tem PIN nem nome. Nuvem falsa COM ESTADO, dados de demonstração. Espera CONDIÇÕES.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { docsDemonstracao, JOY, LIA, PIN_ALUNO } from "./helpers/conflitos-demonstracao.mjs";

const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const bloco = (n) => ({ id: `b${n}`, name: `Bloco ${n}`, rounds: 3, exercises: [{ id: `occ-e6-${n}`, catalogExerciseId: "ex-e6", name: "Agachamento E6", repetitions: "8", prescriptionMode: "exact" }] });
const TREINO = { id: "workout-e6", name: "Treino E6", tier: "escudeiro", blocks: [1, 2, 3].map(bloco) };
const plano = () => ({ totalCycles: 4, workoutIds: [TREINO.id], completed: [], assignedAt: "2026-12-01", updatedAt: "2026-12-01T10:00:00.000Z" });
// os dois alunos têm o MESMO treino (os mesmos ids de bloco): só a conferência do aluno impede a marca de passar de um para o outro
const ANA = { ...JOY, id: "practitioner-ana-demo", name: "Ana Demonstração" }, TREINO_B = { ...TREINO, id: "workout-e6-b", name: "Treino E6 B" };
const nuvem = await iniciarNuvemFalsa({ docs: { ...docsDemonstracao(), "terra-alunos": [JOY, LIA, ANA], "terra-biblioteca-treinos": [TREINO, TREINO_B], "terra-exercicios-catalogo": [{ id: "ex-e6", name: "Agachamento E6", measureType: "repetitions", laterality: "bilateral" }], "terra-planos-ciclo": { [JOY.id]: plano(), [LIA.id]: plano(), [ANA.id]: { ...plano(), workoutIds: [TREINO.id, TREINO_B.id] } } } });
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

test("a carga salva antes de fechar vai para o registro; trocar de treino descarta as marcas; outra aba não apaga as marcas de quem está treinando", { timeout: 300_000 }, async () => {
  const a = navegador.abaInicial;
  const abrir = async (p) => {
    await a.ir(url(`aluno/${p.id}`)); await a.pin(PIN_ALUNO); await a.esperar("document.querySelector('.profile-tabs')!==null", 60000);
    await a.clicar("document.querySelector('.profile-tabs button[data-tab=training]')", "Treino de hoje"); await a.esperar("document.querySelectorAll('.block-complete-button').length===3");
    await a.ev("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  };
  const marcar = async (n) => { await a.clicar(`document.querySelectorAll('.block-complete-button')[${n}]`, `bloco ${n + 1}`); await a.esperar(`${MARCADOS}[${n}]===true`); };
  const carga = async (kg) => {
    await a.clicar("document.querySelector('.gr-ex .gr-ex-action button[title]')", "registrar carga"); await a.esperar("document.querySelector('.load-input input')!==null");
    await a.preencher(".load-input input", String(kg)); await a.clicar("document.querySelector('.load-input button[type=submit]')", "Salvar carga"); await a.esperar("document.querySelector('.load-input')===null");
  };
  const concluir = async () => {
    await a.clicarBotao("Finalizar treino"); await a.esperar("document.querySelector('.workout-completion-confirmation')!==null");
    await a.clicar("document.querySelector('.workout-completion-confirmation button.primary')", "confirmar"); await a.esperar("document.querySelector('.complete-screen')!==null", 60000);
  };
  const cargaRegistrada = async () => { const l = (await a.lido("terra-historico-treinos"))[ANA.id]; return [l.length, [...l].sort((x, y) => x.completedAt.localeCompare(y.completedAt)).at(-1).blocks[0].exercises[0].load]; };

  // carga: 10 kg num treino concluído; no seguinte, 20 kg salvos, aba fechada no meio, reaberta e concluída
  await abrir(ANA); await carga(10); for (const n of [0, 1, 2]) await marcar(n); await concluir();
  assert.deepEqual(await cargaRegistrada(), [1, "10 kg"]);
  await abrir(ANA); await carga(20); await marcar(0);
  await abrir(ANA); assert.deepEqual(await a.ev(MARCADOS), [true, false, false]);
  const naTela = await a.ev("document.querySelector('.gr-ex .gr-ex-action').innerText");
  await concluir();
  const falhas = [];
  const conferir = (quando, real, esperado) => { if (JSON.stringify(real) !== JSON.stringify(esperado)) falhas.push(`${quando}: ${JSON.stringify(real)}, esperado ${JSON.stringify(esperado)}`); };
  assert.match(naTela, /20\s*kg/, "a tela mostra 20 kg");
  conferir("registro depois de reabrir", await cargaRegistrada(), [2, "20 kg"]);

  // trocar de treino e voltar: as marcas não voltam
  const escolher = async (letra) => {
    await a.clicar("document.querySelector('.profile-tabs button[data-tab=profile]')", "Perfil"); await a.clicar(`document.querySelector('button.gr-sq[aria-label^="Escolher treino ${letra}"]')`, `treino ${letra}`);
    await a.esperar(`JSON.parse(localStorage.getItem('terra-planos-ciclo'))[${JSON.stringify(ANA.id)}].nextWorkoutSelection?.workoutId===${JSON.stringify(letra === "A" ? TREINO.id : TREINO_B.id)}`); // escolher já leva à aba Treino
    await a.esperar("document.querySelectorAll('.block-complete-button').length===3");
    await a.ev("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  };
  await abrir(ANA); await marcar(0); await marcar(1);
  // E4: o aluno no celular já tinha espaço reservado no fim; o espaço novo não soma
  await a.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  conferir("altura a mais no celular", await a.ev("(()=>{const s=document.querySelector('.app-shell'),h=()=>document.documentElement.scrollHeight,c=h();s.style.setProperty('--fim-da-pagina','0px');const d=c-h();s.style.removeProperty('--fim-da-pagina');return d})()"), 0);
  await a.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await escolher("B"); conferir("treino B", await a.ev(MARCADOS), [false, false, false]);
  await escolher("A"); conferir("de volta ao A", await a.ev(MARCADOS), [false, false, false]);

  // a Ana está com o treino aberto; noutra aba a Joy marca; a Ana conclui: as marcas da Joy ficam
  await marcar(2);
  await a.ev(`localStorage.setItem(${JSON.stringify(CHAVE)},JSON.stringify({version:1,alunoId:${JSON.stringify(JOY.id)},treinoId:"x",prescricao:"x",forma:"x",blocos:["b1"]}))`);
  await concluir();
  conferir("marcas da Joy", (await a.lido(CHAVE))?.alunoId, JOY.id);

  // navegador sem espaço: marcar o bloco continua funcionando (só não fica guardado)
  await abrir(ANA); await a.ev(`(()=>{const s=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===${JSON.stringify(CHAVE)})throw new DOMException('cheio','QuotaExceededError');return s.call(this,k,v)};return true})()`);
  await a.clicar("document.querySelectorAll('.block-complete-button')[1]", "bloco 2"); await a.ev("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  conferir("navegador cheio", await a.ev(MARCADOS), [false, true, false]);
  assert.deepEqual(falhas, []);
});
