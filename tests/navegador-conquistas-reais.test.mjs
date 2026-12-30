// Conclusão de treino e conquistas no navegador de verdade (Chrome sem janela, servidor local do Vite).
// Cobre o que só existe na tela/controlador (use-app-controller.tsx, BibliotecaConquistasEspecial.tsx):
// barreiras de dado na conclusão (ciclo, falha de gravação, outra aba, clique duplo), hidratação na abertura,
// ramo do perfil de teste, quem consome notificações e a concessão especial pelo painel do Mestre.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { after, before, test } from "node:test";
import { connectBrowser, delay, startViteApp } from "./helpers/browser.mjs";
import { comPerfisDeTeste } from "./helpers/semente-teste.mjs";
import { CONQUISTA_DEFINITION_IDS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
before(async () => { if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; } }, { timeout: 180000 });
after(async () => { await stopApp(); });

const WORKOUT = { id: "workout-e2e", name: "Treino E2E", tier: "escudeiro", blocks: [{ id: "block-e2e", name: "Bloco E2E", rounds: 1, exercises: [] }] };
const DEMO_MARKS = ["terra-demo-atividades-v44", "terra-pin-padrao-v1", "terra-demo-ciclos-v44", "terra-demo-alunos-v44"];
const TEST_INITIAL = { id: "practitioner-test-initial", name: "Teste Inicial" };
const TEST_ADVANCED = { id: "practitioner-test-advanced", name: "Teste Avançado" };
const SESSAO_MESTRE = { "terra-sessao-acesso-v1": JSON.stringify({ role: "guild-master", profileId: "guild-master" }) };

// TERRA_SUBTESTE=<trecho do nome> roda só os subtestes que o contêm (para depurar um de cada vez).
const only = process.env.TERRA_SUBTESTE || "";
const sub = (t, name, fn) => t.test(name, { skip: Boolean(only) && !name.includes(only) }, fn);

const uid = () => `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const realProfile = (id = `practitioner-e2e-${uid()}`) => ({ id, name: `E2E ${id}`, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, initials: "CE", color: "ember", pin: "0000", birthDate: "", active: true, quarantined: false, avatarGender: "female", isTestData: false });
const historyEntry = (profile, index, workout = WORKOUT) => { const date = `2026-09-${String(index + 1).padStart(2, "0")}`; return { id: `history-e2e-${index}`, studentId: profile.id, studentName: profile.name, date, completedAt: `${date}T12:00:00.000Z`, workoutId: workout.id, workoutName: workout.name, workoutTier: "escudeiro", letter: "A", sequence: "A", cycleNumber: index + 1, prescriptionAssignedAt: "2026-09-01", blocks: [], xpGranted: 900 }; };
const plan = (entries, { totalCycles = 12, workoutId = WORKOUT.id } = {}) => ({ totalCycles, workoutIds: [workoutId], completed: entries.map((item) => ({ workout: "A", workoutId, workoutName: item.workoutName, date: item.date, historyEntryId: item.id })), assignedAt: "2026-09-01", updatedAt: "2026-09-01" });

/** Estado de um praticante real com `entries` treinos anteriores do WORKOUT. */
function realState(profile, entries = [], { totalCycles = 12, extra = {} } = {}) {
  return {
    "terra-alunos": JSON.stringify([profile]),
    "terra-biblioteca-treinos": JSON.stringify([WORKOUT]),
    "terra-planos-ciclo": JSON.stringify({ [profile.name]: plan(entries, { totalCycles }) }),
    "terra-registro-frequencia": JSON.stringify({ [profile.name]: entries.map((item) => item.date) }),
    "terra-historico-treinos": JSON.stringify({ [profile.name]: entries }),
    ...extra,
  };
}

/** Abre o Chrome com localStorage/sessionStorage semeados só na primeira carga. */
async function openSeeded(path, local, session = {}) {
  const browser = await connectBrowser("terra-conquistas-");
  const values = { ...Object.fromEntries(DEMO_MARKS.map((key) => [key, "1"])), ...local };
  const seed = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{if(sessionStorage.getItem('e2e-seeded'))return;sessionStorage.setItem('e2e-seeded','1');localStorage.clear();const values=${JSON.stringify(values)};for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);const session=${JSON.stringify(session)};for(const [key,value] of Object.entries(session))sessionStorage.setItem(key,value);})()` });
  // o servidor local às vezes devolve 500 na 1ª renderização ("Network connection lost"): recarrega uma vez
  browser.go = async (target) => { await browser.navigate(new URL(target.replace(/^\//, ""), appUrl).href); if (await browser.evaluate("document.body.innerText.includes('Network connection lost')")) { await delay(1000); await browser.navigate(new URL(target.replace(/^\//, ""), appUrl).href); } };
  await browser.go(path);
  browser.seedId = seed.identifier;
  return browser;
}

async function click(browser, expression) {
  assert.equal(await browser.evaluate(`Boolean((()=>{const target=${expression};if(!target)return false;target.click();return true})())`), true, `alvo ausente: ${expression}`);
}
const CAPTURAS = process.env.TERRA_CAPTURAS; // pasta (dentro de docs/) para guardar capturas de tela
async function capturar(a, nome) { if (!CAPTURAS) return; const { data } = await a.send("Page.captureScreenshot", { format: "png" }); const { writeFile, mkdir } = await import("node:fs/promises"); await mkdir(CAPTURAS, { recursive: true }); await writeFile(`${CAPTURAS}/${nome}.png`, Buffer.from(data, "base64")); }
const json = (browser, key) => browser.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(key)})||'null')`);
const raw = (browser, key) => browser.evaluate(`localStorage.getItem(${JSON.stringify(key)})`);

async function waitOrExplain(browser, expression, timeout) {
  try { await browser.waitFor(expression, timeout); } catch (error) { throw new Error(`${error.message}\nem ${await browser.evaluate("location.href")}: ${await browser.evaluate("[...document.querySelectorAll('[role=status],[role=alert]')].map(item=>item.textContent).join(' | ')||document.body.innerText.slice(0,300)")}`); }
}

async function enterPin(browser) {
  await waitOrExplain(browser, "document.querySelector('.keypad')!==null", 60000);
  for (let index = 0; index < 4; index++) { await click(browser, "[...document.querySelectorAll('.keypad button')].find(item=>item.textContent.trim()==='0')"); await delay(100); }
  await browser.waitFor("document.querySelector('.profile-tabs')!==null", 30000);
}

/** Do PIN até a janela de confirmação da conclusão, com todos os blocos concluídos. */
async function openCompletion(browser) {
  await enterPin(browser);
  await click(browser, "document.querySelector('.profile-tabs button[data-tab=training]')");
  await browser.waitFor("document.querySelector('.block-complete-button')!==null", 30000);
  for (let guard = 0; guard < 20 && await browser.evaluate("document.querySelector('.block-complete-button[aria-pressed=\"false\"]')!==null"); guard++) {
    await click(browser, "document.querySelector('.block-complete-button[aria-pressed=\"false\"]')");
    await delay(150);
  }
  await click(browser, "[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Finalizar treino'))");
  await browser.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
}
const confirmCompletion = (browser) => click(browser, "document.querySelector('.workout-completion-confirmation button.primary')");
const waitNotice = (browser, pattern) => waitOrExplain(browser, `document.body.innerText.includes(${JSON.stringify(pattern)})`, 20000);
const historyCount = async (browser, name) => ((await json(browser, "terra-historico-treinos"))?.[name] || []).length;
const xpTotal = async (browser, id) => (await json(browser, "terra-alunos")).find((item) => item.id === id)?.xpTotal;

test("conclusão de treino: barreiras de dado na tela", { timeout: 300000 }, async (t) => {
  await sub(t, "perfil real não passa do total do ciclo", async () => {
    const profile = realProfile(), done = [historyEntry(profile, 0)];
    const browser = await openSeeded(`/aluno/${profile.id}`, realState(profile, done, { totalCycles: 1 }));
    try {
      await enterPin(browser);
      await click(browser, "document.querySelector('.profile-tabs button[data-tab=training]')");
      await delay(500);
      const canFinish = await browser.evaluate("document.querySelector('.block-complete-button')!==null");
      if (canFinish) {
        await click(browser, "document.querySelector('.block-complete-button')");
        await click(browser, "[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Finalizar treino'))");
        await browser.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
        await confirmCompletion(browser);
        await waitNotice(browser, "Este ciclo já foi concluído.");
      }
      assert.equal(await historyCount(browser, profile.id), 1, "nenhum treino além do ciclo");
      assert.equal((await json(browser, "terra-registro-frequencia"))[profile.id].length, 1);
      assert.equal((await json(browser, "terra-planos-ciclo"))[profile.id].completed.length, 1);
      assert.equal(await xpTotal(browser, profile.id), 0);
    } finally { await browser.close(); }
  });

  await sub(t, "conclusão com falha de gravação não concede conquista (perfil real e de teste)", async () => {
    const real = realProfile();
    const cases = [
      { profile: real, path: `/aluno/${real.id}`, state: realState(real), activationKey: "terra-conquistas-ativacoes-v1" },
      // base zerada: o app não cria mais os perfis de teste; o teste os semeia como o app semeava
      { profile: TEST_INITIAL, path: `/aluno/${TEST_INITIAL.id}`, state: comPerfisDeTeste(), activationKey: "terra-conquistas-ativacoes-teste-v1" },
    ];
    for (const { profile, path, state, activationKey } of cases) {
      const browser = await openSeeded(path, state);
      try {
        await openCompletion(browser);
        const before = { history: await raw(browser, "terra-historico-treinos"), log: await raw(browser, "terra-registro-frequencia"), plans: await raw(browser, "terra-planos-ciclo") };
        await browser.evaluate("(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='terra-historico-treinos')throw new Error('disco cheio (teste)');return original.call(this,key,value);};})()");
        await confirmCompletion(browser);
        await waitNotice(browser, "Não foi possível salvar a conclusão");
        await delay(500);
        assert.equal(await raw(browser, activationKey), null, `${profile.name}: ativação gravada apesar da falha`);
        assert.equal(await raw(browser, "terra-conquistas-inventario-v1"), null, `${profile.name}: inventário gravado apesar da falha`);
        assert.equal(await raw(browser, "terra-historico-treinos"), before.history);
        assert.equal(await raw(browser, "terra-registro-frequencia"), before.log, "registro de frequência volta ao anterior");
        assert.equal(await raw(browser, "terra-planos-ciclo"), before.plans);
        assert.equal(await raw(browser, "terra-pendente-conclusao-treino-v1"), null);
      } finally { await browser.close(); }
    }
  });

  await sub(t, "outra aba avançou o ciclo: conclusão recusada sem gravar", async () => {
    const profile = realProfile();
    const browser = await openSeeded(`/aluno/${profile.id}`, realState(profile));
    try {
      await openCompletion(browser);
      const other = historyEntry(profile, 4);
      assert.equal(await browser.evaluate(`(()=>{try{const name=${JSON.stringify(profile.id)},entry=${JSON.stringify(other)};const plans=JSON.parse(localStorage.getItem('terra-planos-ciclo'));plans[name].completed.push({workout:'A',workoutId:entry.workoutId,workoutName:entry.workoutName,date:entry.date,historyEntryId:entry.id});localStorage.setItem('terra-planos-ciclo',JSON.stringify(plans));const history=JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}');history[name]=[...(history[name]||[]),entry];localStorage.setItem('terra-historico-treinos',JSON.stringify(history));const log=JSON.parse(localStorage.getItem('terra-registro-frequencia')||'{}');log[name]=[...(log[name]||[]),entry.date];localStorage.setItem('terra-registro-frequencia',JSON.stringify(log));return 'ok';}catch(error){return String(error);}})()`), "ok");
      await confirmCompletion(browser);
      await waitNotice(browser, "A prescrição avançou em outra aba");
      assert.deepEqual((await json(browser, "terra-historico-treinos"))[profile.id].map((item) => item.id), [other.id], "só o treino da outra aba");
      assert.equal((await json(browser, "terra-planos-ciclo"))[profile.id].completed.length, 1);
    } finally { await browser.close(); }
  });

  await sub(t, "confirmar a conclusão duas vezes (dois cliques rápidos) não duplica histórico nem XP", async () => {
    const profile = realProfile();
    const browser = await openSeeded(`/aluno/${profile.id}`, realState(profile));
    try {
      await openCompletion(browser);
      await browser.evaluate("(()=>{const button=document.querySelector('.workout-completion-confirmation button.primary');button.click();button.click();})()");
      await browser.waitFor("document.querySelector('.complete-screen')!==null", 30000);
      await delay(800);
      assert.equal(await historyCount(browser, profile.id), 1);
      assert.equal((await json(browser, "terra-registro-frequencia"))[profile.id].length, 1);
      assert.equal((await json(browser, "terra-planos-ciclo"))[profile.id].completed.length, 1);
      assert.equal(await xpTotal(browser, profile.id), 900, "XP de um único treino");
    } finally { await browser.close(); }
  });

  await sub(t, "abertura do app recupera inventário a partir da ativação gravada", async () => {
    const profile = realProfile(), done = Array.from({ length: 10 }, (_, index) => historyEntry(profile, index));
    const activation = { schemaVersion: 1, activations: [{ schemaVersion: 1, practitionerId: profile.id, activationCivilDate: "2026-09-01", activationWorkoutEntryId: done[0].id, createdAt: "2026-09-01T12:00:00.000Z" }] };
    const browser = await openSeeded(`/aluno/${profile.id}`, realState(profile, done, { extra: { "terra-conquistas-ativacoes-v1": JSON.stringify(activation) } }));
    try {
      await browser.waitFor(`(JSON.parse(localStorage.getItem('terra-conquistas-inventario-v1')||'null')?.inventories||[]).some(item=>item.practitionerId===${JSON.stringify(profile.id)})`, 30000);
      const inventory = (await json(browser, "terra-conquistas-inventario-v1")).inventories.find((item) => item.practitionerId === profile.id);
      assert.ok(inventory.items.some((item) => item.definitionId === CONQUISTA_DEFINITION_IDS.completedWorkouts), JSON.stringify(inventory.items.map((item) => item.definitionId)));
      assert.equal(await historyCount(browser, profile.id), 10, "hidratação não mexe no histórico");
    } finally { await browser.close(); }
  });

  // M-20261230-01 (item 2): a sessão que ativou as conquistas sumiu do histórico. Nada é concedido
  // (falha fechada, como antes), mas a tela de treino concluído mostra o aviso da Galeria em vez de ficar muda.
  await sub(t, "âncora ausente: conclusão não concede nada e avisa na tela de treino concluído", async () => {
    const profile = realProfile(), done = Array.from({ length: 3 }, (_, index) => historyEntry(profile, index));
    const activation = JSON.stringify({ schemaVersion: 1, activations: [{ schemaVersion: 1, practitionerId: profile.id, activationCivilDate: "2026-09-01", activationWorkoutEntryId: "history-e2e-sumiu", createdAt: "2026-09-01T12:00:00.000Z" }] });
    const browser = await openSeeded(`/aluno/${profile.id}`, realState(profile, done, { extra: { "terra-conquistas-ativacoes-v1": activation } }));
    try {
      await openCompletion(browser);
      await confirmCompletion(browser);
      await waitOrExplain(browser, "document.querySelector('.complete-screen .complete-achievement-notice[role=status]')!==null", 30000);
      if (CAPTURAS) await browser.evaluate("document.querySelector('.complete-achievement-notice').scrollIntoView({block:'center'})");
      await capturar(browser, "item2-aviso-ancora-ausente");
      assert.equal(await browser.evaluate("document.querySelector('.complete-achievement-notice').textContent"), "A sessão que ativou as conquistas não foi localizada. O histórico foi preservado e nenhuma contagem foi ampliada.");
      assert.equal(await historyCount(browser, profile.id), 4, "a conclusão foi gravada");
      assert.equal(await raw(browser, "terra-conquistas-ativacoes-v1"), activation, "ativação intacta (sem reancorar)");
      assert.equal(((await json(browser, "terra-conquistas-inventario-v1"))?.inventories || []).some((item) => item.practitionerId === profile.id), false, "nada concedido");
    } finally { await browser.close(); }
  });

  await sub(t, "perfil de teste conclui além do ciclo e usa a persistência de teste", async () => {
    const real = realProfile();
    // base zerada: o app não cria mais os perfis de teste; o teste os semeia (perfis, treinos, exercícios e planos) como o app semeava
    const browser = await openSeeded("/", comPerfisDeTeste({ "terra-alunos": JSON.stringify([real]) }));
    try {
      await browser.waitFor("document.querySelector('.select-screen')!==null", 60000);
      await waitOrExplain(browser, "document.querySelectorAll('.test-profile-badge').length===2", 20000);
      assert.ok(await browser.evaluate("[...document.querySelectorAll('.test-profile-badge')].every(item=>item.textContent.includes('Perfil de teste'))"), "selo do perfil de teste no Hall");
      assert.deepEqual((await json(browser, "terra-alunos")).filter((item) => item.isTestData).map((item) => item.id), [TEST_INITIAL.id, TEST_ADVANCED.id], "a abertura mantém os dois perfis de teste semeados");
      // ciclo do Teste Inicial já completo (totalCycles 1, 1 concluído): só o perfil de teste pode passar dele
      const plans = await json(browser, "terra-planos-ciclo"), testPlan = plans[TEST_INITIAL.id];
      assert.ok(testPlan, "a abertura mantém o plano do perfil de teste semeado");
      const workoutId = testPlan.workoutIds[0], entry = { ...historyEntry(TEST_INITIAL, 0, { id: workoutId, name: "Teste — Evolução Inicial" }) };
      testPlan.totalCycles = 1; testPlan.completed = [{ workout: "A", workoutId, workoutName: entry.workoutName, date: entry.date, historyEntryId: entry.id }];
      await browser.evaluate(`(()=>{localStorage.setItem('terra-planos-ciclo',${JSON.stringify(JSON.stringify(plans))});const history=JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}');history[${JSON.stringify(TEST_INITIAL.id)}]=[${JSON.stringify(entry)}];localStorage.setItem('terra-historico-treinos',JSON.stringify(history));const log=JSON.parse(localStorage.getItem('terra-registro-frequencia')||'{}');log[${JSON.stringify(TEST_INITIAL.id)}]=[${JSON.stringify(entry.date)}];localStorage.setItem('terra-registro-frequencia',JSON.stringify(log));})()`);
      await browser.go(`/aluno/${TEST_INITIAL.id}`);
      await openCompletion(browser);
      await confirmCompletion(browser);
      await browser.waitFor("document.querySelector('.complete-screen')!==null", 30000);
      await delay(500);
      // o histórico do Teste Inicial também recebe o que o servidor local guardou de rodadas anteriores (ID fixo); o plano é só deste navegador
      assert.equal((await json(browser, "terra-planos-ciclo"))[TEST_INITIAL.id].completed.length, 2, "perfil de teste passa do total do ciclo");
      assert.ok((await json(browser, "terra-historico-treinos"))[TEST_INITIAL.id].some((item) => item.date !== entry.date && item.workoutId === workoutId), "treino novo gravado no histórico");
      const activations = await json(browser, "terra-conquistas-ativacoes-teste-v1");
      assert.deepEqual(activations?.activations.map((item) => item.practitionerId), [TEST_INITIAL.id]);
      assert.equal(await raw(browser, "terra-conquistas-ativacoes-v1"), null, "perfil de teste não usa a ativação real");
    } finally { await browser.close(); }
  });
});

/** PNG 1024×1024 RGBA totalmente transparente, como o painel exige (sem depender de arquivo do repositório). */
function transparentPng(size = 1024) {
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type, "ascii"), data]), length = Buffer.alloc(4), crc = Buffer.alloc(4); length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(body)); return Buffer.concat([length, body, crc]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  const pixels = Buffer.alloc((size * 4 + 1) * size); // filtro 0 + RGBA zerado = transparente
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
}
async function setValue(browser, selector, value) {
  await browser.evaluate(`(()=>{const element=document.querySelector(${JSON.stringify(selector)});const proto=element instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(element,${JSON.stringify(value)});element.dispatchEvent(new Event('input',{bubbles:true}));})()`);
}
const clickText = (browser, selector, label) => click(browser, `[...document.querySelectorAll(${JSON.stringify(selector)})].find(item=>item.textContent.trim()===${JSON.stringify(label)}&&!item.disabled)`);
const pendingFor = async (browser, id) => ((await json(browser, "terra-conquistas-notificacoes-v1"))?.profiles || []).find((item) => item.practitionerId === id)?.events.filter((item) => item.state === "pending") || [];

test("Mestre: quem concede conquistas", { timeout: 240000 }, async (t) => {
  await sub(t, "concessão especial pelo painel dá +3000 XP e notifica só o alvo", async () => {
    const target = realProfile(), other = realProfile(), dir = await mkdtemp(join(tmpdir(), "terra-png-")), file = join(dir, "emblema.png"), name = `Evento E2E ${uid()}`;
    await writeFile(file, transparentPng());
    // base zerada: os perfis de teste (que não podem receber a concessão) são semeados pelo teste, como o app semeava
    const browser = await openSeeded("/treinador/conquistas?perfil=administrador", comPerfisDeTeste({ ...realState(target), "terra-alunos": JSON.stringify([target, other]) }), SESSAO_MESTRE);
    try {
      await browser.waitFor("document.querySelector('.admin-tabs')!==null", 60000);
      await browser.waitFor("[...document.querySelectorAll('button')].some(item=>item.textContent.trim()==='Especiais')", 30000);
      await clickText(browser, "button", "Especiais");
      await browser.waitFor("document.querySelector('.special-achievement-library')!==null", 30000);
      const before = { profiles: await json(browser, "terra-alunos") };
      const xpOf = (list, id) => list.find((item) => item.id === id)?.xpTotal || 0;
      assert.ok(before.profiles.some((item) => item.id === TEST_INITIAL.id) && before.profiles.some((item) => item.id === TEST_ADVANCED.id), "perfis de teste semeados");
      await clickText(browser, "button", "Novo reconhecimento especial");
      await browser.waitFor("document.querySelector('.special-achievement-form')!==null");
      await setValue(browser, ".special-achievement-form input[maxlength='80']", name);
      await setValue(browser, ".special-achievement-form input[maxlength='40']", "2026");
      await setValue(browser, ".special-achievement-form textarea", "Conquista concedida no teste de navegador.");
      const input = await browser.send("Runtime.evaluate", { expression: "document.querySelector('.special-achievement-form input[type=file]')" });
      await browser.send("DOM.setFileInputFiles", { files: [file], objectId: input.result.objectId });
      await browser.waitFor("document.querySelector('.special-achievement-preview')!==null", 30000);
      await clickText(browser, "button", "Revisar cadastro");
      await browser.waitFor("document.querySelector('[role=alertdialog]')!==null");
      await clickText(browser, "[role=alertdialog] button", "Confirmar");
      await browser.waitFor(`[...document.querySelectorAll('.special-achievement-card h5')].some(item=>item.textContent===${JSON.stringify(name)})`, 30000);
      await clickText(browser, ".special-achievement-card button", "Conceder");
      await browser.waitFor("document.querySelector('.special-grant-modal')!==null");
      await click(browser, `[...document.querySelectorAll('.special-grant-profiles label')].find(item=>item.textContent.includes(${JSON.stringify(target.name)}))?.querySelector('input')`);
      await clickText(browser, ".special-grant-modal button", "Revisar concessão");
      await browser.waitFor("document.querySelector('[role=alertdialog]')!==null");
      await clickText(browser, "[role=alertdialog] button", "Confirmar");
      await waitNotice(browser, "Reconhecimento concedido.");
      await delay(500);
      const profiles = await json(browser, "terra-alunos");
      assert.equal(xpOf(profiles, target.id), xpOf(before.profiles, target.id) + 3000, "alvo ganha o XP da conquista especial");
      assert.equal(xpOf(profiles, other.id), xpOf(before.profiles, other.id), "outro perfil real não ganha XP");
      // perfis de teste: o XP total é recalculado pelo nível ao regravar a lista; o que não pode aparecer é a recompensa especial
      for (const profile of profiles) if (profile.id !== target.id) assert.deepEqual(profile.activeSpecialXpRewardIds || [], [], `${profile.id} recebeu recompensa especial`);
      assert.equal(profiles.find((item) => item.id === target.id).activeSpecialXpRewardIds.length, 1);
      // o histórico global também recebe o que o servidor local guardou de outros testes; os perfis deste teste continuam sem treino
      for (const profile of [target, other]) assert.equal(await historyCount(browser, profile.id), 0, "concessão não cria treino");
      const pending = await pendingFor(browser, target.id);
      assert.equal(pending.filter((item) => item.source === "special").length, 1, JSON.stringify(pending));
      for (const id of [other.id, TEST_INITIAL.id, TEST_ADVANCED.id]) assert.deepEqual((await pendingFor(browser, id)).filter((item) => item.source === "special"), [], `notificação especial vazou para ${id}`);

      // quem entra depois vê (ou não) a notificação: só o alvo; a linha de base dos outros não a inclui
      await browser.evaluate("sessionStorage.removeItem('terra-sessao-acesso-v1')");
      for (const [profile, expected] of [[other, false], [TEST_ADVANCED, false], [target, true]]) {
        await browser.go(`/aluno/${profile.id}`);
        await enterPin(browser);
        if (expected) {
          await browser.waitFor("document.querySelector('.achievement-notification-dialog')!==null", 15000);
          assert.match(await browser.evaluate("document.querySelector('.achievement-notification-dialog').textContent"), new RegExp(name));
        } else {
          await delay(1500);
          assert.equal(await browser.evaluate("document.querySelector('.achievement-notification-dialog')===null"), true, `${profile.name} não deve ver a conquista de outro perfil`);
          assert.deepEqual((await pendingFor(browser, profile.id)).filter((item) => item.source === "special"), []);
        }
      }
      const after = await json(browser, "terra-alunos");
      assert.equal(xpOf(after, target.id), xpOf(before.profiles, target.id) + 3000, "ver a notificação não credita XP de novo");
      assert.equal(xpOf(after, other.id), xpOf(before.profiles, other.id));
      for (const profile of after) if (profile.id !== target.id) assert.deepEqual(profile.activeSpecialXpRewardIds || [], []);
    } finally { await browser.close(); await rm(dir, { recursive: true, force: true }); }
  });
});
