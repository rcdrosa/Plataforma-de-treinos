// Ensaio das escolhas de tela (M-20270101-01) nos dois navegadores: o que cada item mudou na tela, com o mouse do Playwright,
// contra a nuvem falsa e dados de demonstração. NÃO faz parte da suíte. Como rodar: docs/ensaio-lacunas/COMO-RODAR-O-ENSAIO.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { BACKUP_RESTORATION_JOURNAL_KEY } from "../../src/funcionalidades/backup/contrato-backup.mjs";
import { docsDemonstracao, itemDoAluno, JOY, LIA, PIN_TREINADOR, porItens, TREINADOR } from "../helpers/conflitos-demonstracao.mjs";
import { abaAdmin, abaAluno, abrirNavegadores, capturar, concluir, entrarAdmin, entrarAluno, filaVazia, lido, novoPerfil, numeros, pin, registro, sairDoConcluido } from "./comum.mjs";

const bloco = (n) => ({ id: `b${n}`, name: `Bloco ${n}`, rounds: 3, exercises: [{ id: "ex-1", name: "Exercício 01", repetitions: "8", prescriptionMode: "exact" }] });
const treino = (n) => ({ id: `workout-${n}`, name: `Treino ${String(n).padStart(2, "0")}`, tier: "escudeiro", blocks: [1, 2, 3].map(bloco) });
const exercicio = (n) => ({ id: `ex-${n}`, name: `Exercício ${String(n).padStart(2, "0")}`, measureType: "repetitions", laterality: "bilateral" });
const plano = { totalCycles: 1, workoutIds: ["workout-1"], completed: [], assignedAt: "2026-12-01", updatedAt: "2026-12-01T10:00:00.000Z" }; // UMA sessão: concluir termina o plano
const nuvem = await iniciarNuvemFalsa({ docs: { ...docsDemonstracao(), "terra-biblioteca-treinos": [1, 2, 3, 4, 5, 6].map(treino), "terra-exercicios-catalogo": [1, 2, 3].map(exercicio), "terra-planos-ciclo": { [JOY.id]: plano, [LIA.id]: plano } } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");
const AVISO = "Há alterações guardadas neste computador. Veja em Segurança dos dados.";

test("escolhas de tela: Chrome e Firefox", { timeout: 1_800_000 }, async () => {
  const app = await startViteApp(), base = app.url, navs = await abrirNavegadores(), R = registro("escolhas.json");
  console.log("navegadores:", Object.values(navs).map((n) => `${n.nome} ${n.versao}`).join(", "));
  try {
    for (const nav of Object.values(navs)) {
      const X = nav.nome, aluno = X === "chrome" ? JOY : LIA, perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1;
      const faixa = p.locator(".restoration-gate-message"), painel = p.locator("[aria-labelledby=alteracoes-guardadas-title]");
      const itens = async (lista) => { await p.evaluate(porItens(lista)); await p.evaluate(() => window.dispatchEvent(new Event("focus"))); };
      const doAluno = itemDoAluno(aluno, "Apelido guardado", "2027-01-01T08:30:00.000Z");
      const docInteiro = { key: "terra-treinos-quarentena-v1", localValue: "[]", baseVersion: 1, remoteVersion: 2, at: "2027-01-01T08:31:00.000Z" };
      await entrarAdmin(p, base, { primeiraVez: false });

      await R.fluxo("E4", X, p, async () => {
        const noFim = () => p.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
        const mouseNoCentro = async (alvo) => { const c = await alvo.boundingBox(); await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); };
        for (const [nome, width, height] of [["1366", 1366, 768], ["390", 390, 844]]) {
          await p.setViewportSize({ width, height });
          await p.goto(`${base}treinador/treinos?perfil=administrador`); await p.locator(".gr-subtabs").getByRole("button", { name: /^Biblioteca/ }).click();
          const ultimo = p.locator(".workout-library-grid article").last(); await ultimo.waitFor(); await noFim();
          await mouseNoCentro(ultimo.locator("summary").first()); // sem rolar de novo: se algo cobre, é ele que recebe o clique
          assert.equal(await ultimo.locator("details").first().evaluate((d) => d.open), true, `${nome}: o «⋯» do último treino abre`);
          await capturar(p, `e4-menu-do-ultimo-${nome}-${X}`);
        }
        await p.setViewportSize({ width: 1366, height: 768 });
        await p.goto(`${base}treinador/exercicios?perfil=administrador`); const salvar = p.locator("form.admin-form button[type=submit]"); await salvar.waitFor(); await noFim();
        const livre = await salvar.evaluate((e) => { const r = e.getBoundingClientRect(); return [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6]].every(([x, y]) => e.contains(document.elementFromPoint(x, y))); });
        await capturar(p, `e4-exercicios-${X}`); assert.equal(livre, true, "«Salvar» inteiro à vista");
      });

      await R.fluxo("E1-E2-7C", X, p, async () => {
        await entrarAdmin(p, base, { primeiraVez: false }); await itens([doAluno, docInteiro]);
        await abaAdmin(p, "Exercícios"); await faixa.getByText(AVISO).waitFor().catch(async () => { assert.equal(await faixa.innerText(), AVISO); });
        await abaAdmin(p, "Segurança dos dados"); await painel.waitFor();
        await p.waitForFunction(() => document.querySelector(".restoration-gate-message")?.textContent === "Há 2 alterações esperando sua decisão abaixo.");
        await capturar(p, `e2-faixa-${X}`);
        await painel.evaluate((e) => e.scrollIntoView({ block: "start" })); await capturar(p, `e1-duas-versoes-${X}`);
        const titulos = await painel.locator("h3").allInnerTexts(), texto = await painel.innerText();
        assert.ok(titulos.includes("Treinos ocultos"), titulos.join("|"));
        assert.equal((texto.match(/Versão que vale agora:/g) || []).length, 2); assert.match(texto, /Apelido: Apelido guardado/); assert.doesNotMatch(texto, /2468/);
        return { titulos };
      });

      await R.fluxo("E3", X, p, async () => {
        await itens([doAluno]); await p.waitForFunction(() => document.querySelectorAll("[aria-labelledby=alteracoes-guardadas-title] h3").length === 1);
        await painel.getByRole("button", { name: "Usar esta versão" }).click(); await capturar(p, `e3-primeira-${X}`);
        await painel.getByRole("button", { name: "Sim, quero usar esta versão" }).click();
        const campo = painel.locator("input.data-security-restoration-input"), aplicar = painel.getByRole("button", { name: "Confirmar uso desta versão" });
        assert.equal(await aplicar.isDisabled(), true); await campo.fill("outro nome"); assert.equal(await aplicar.isDisabled(), true);
        assert.equal((await lido(p, "terra-nuvem-fila-v1")).conflicts.length, 1, "nada aplicado ainda");
        await campo.fill("terra-alunos"); await capturar(p, `e3-segunda-${X}`); await aplicar.click();
        await painel.waitFor({ state: "detached" }); await filaVazia(p);
        assert.equal(nuvem.documento("terra-alunos").value.find((x) => x.id === aluno.id).nickname, "Apelido guardado");
      });

      await R.fluxo("7B", X, p, async () => {
        await itens([itemDoAluno(X === "chrome" ? LIA : JOY, "Outro apelido", "2027-01-01T08:30:00.000Z")]);
        await abaAdmin(p, "Exercícios"); await p.waitForFunction((t) => document.querySelector(".restoration-gate-message")?.textContent === t, AVISO); await capturar(p, `7b-administrador-${X}`);
        const semFaixa = async (quem) => { await p.evaluate(() => window.dispatchEvent(new Event("focus"))); await filaVazia(p); await p.waitForTimeout(1500); assert.ok(!(await faixa.allInnerTexts()).includes(AVISO), `${quem} não vê a faixa`); await capturar(p, `7b-${quem}-${X}`); };
        await entrarAluno(p, base, aluno.id); await semFaixa("aluno");
        await p.goto(`${base}entrar/treinador/${TREINADOR.id}`); await pin(p, PIN_TREINADOR); await p.locator(".admin-tabs").waitFor(); await semFaixa("treinador");
        assert.equal((await lido(p, "terra-nuvem-fila-v1")).conflicts.length, 1, "a alteração continua guardada"); await itens([]);
      });

      let p2 = p;
      await R.fluxo("E6", X, p, async () => {
        await entrarAluno(p, base, aluno.id); const antes = await numeros(p, aluno.id);
        await abaAluno(p, "training"); const botoes = p.locator(".block-complete-button"); await botoes.nth(2).waitFor();
        await botoes.nth(0).click(); await botoes.nth(1).click(); await p.waitForFunction(() => document.querySelectorAll(".block-complete-button[aria-pressed=true]").length === 2);
        await p.close(); p2 = await perfil.aba(); // a aba fechou no meio do treino
        await entrarAluno(p2, base, aluno.id); await abaAluno(p2, "training"); await p2.locator(".block-complete-button").nth(2).waitFor();
        assert.deepEqual(await p2.locator(".block-complete-button").evaluateAll((l) => l.map((b) => b.getAttribute("aria-pressed"))), ["true", "true", "false"]);
        await capturar(p2, `e6-reaberto-${X}`); assert.deepEqual(await numeros(p2, aluno.id), antes, "fechar no meio não muda nada");
        assert.equal(nuvem.documento("terra-blocos-marcados-v1"), null, "as marcas não vão para a nuvem");
        await concluir(p2, aluno.id); await sairDoConcluido(p2); if (p2.isClosed()) p2 = await perfil.aba();
        await entrarAluno(p2, base, aluno.id); const fim = await numeros(p2, aluno.id); assert.equal(fim.registros, antes.registros + 1, "um registro só");
        return { antes, fim };
      });

      await R.fluxo("E5", X, p2, async () => {
        await abaAluno(p2, "profile"); const cartao = p2.locator(".gr-next"); await cartao.waitFor(); const texto = await cartao.innerText();
        await capturar(p2, `e5-prescricao-concluida-${X}`);
        assert.match(texto, /Prescrição concluída/); assert.doesNotMatch(texto, /Iniciar treino/);
      });

      await R.fluxo("E7", X, null, async () => { // navegador à parte, com uma restauração parada no meio
        const b = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao });
        await b.p1.addInitScript(([k, v]) => localStorage.setItem(k, v), [BACKUP_RESTORATION_JOURNAL_KEY, JSON.stringify({ schemaVersion: 1, operationId: "op-ensaio", phase: "prepared", recordSha256: "ausente" })]);
        await b.p1.goto(base); await b.p1.getByText("Se isto continuar, anote a hora e avise o administrador. Não limpe os dados do navegador.").waitFor({ timeout: 60000 });
        await capturar(b.p1, `e7-bloqueada-${X}`); await b.ctx.close();
      });
      await R.fluxo("erros-de-pagina", X, null, async () => { assert.deepEqual(perfil.erros, []); });
    }
    assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => `${l.fluxo}-${l.navegador}`), []);
  } finally { for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await nuvem.parar(); }
});
