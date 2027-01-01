// Ensaio do Item 1 (fluxos a–g, i, j, l) nos dois navegadores, contra a MESMA nuvem falsa. Ver comum.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import {
  abaAdmin, abaAluno, abrirNavegadores, cadastrarAluno, cadastrarExercicio, capturar, concluir, criarTreino, entrarAdmin, entrarAluno,
  filaVazia, lido, naTela, novoPerfil, numeros, numerosNuvem, pin, prescrever, provarListas, registro, sairDoConcluido, PIN_ADMIN,
} from "./comum.mjs";

const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");

test("ensaio pela tela: Chrome e Firefox de verdade", { timeout: 5_400_000 }, async () => {
  const app = await startViteApp(), base = app.url;
  const navs = await abrirNavegadores(), R = registro("plataforma.json");
  console.log("navegadores:", Object.values(navs).map((n) => `${n.nome} ${n.versao}`).join(", "));
  const E = {};
  try {
    let primeira = true;
    for (const nav of Object.values(navs)) {
      const X = nav.nome, perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1;
      const e = (E[X] = { perfil, p, aluno: `Ana Demonstração ${X}`, treino: `Treino ${X}`, exercicio: `Agachamento ${X}` });
      const entrou = await R.fluxo("0-entrar", X, p, () => entrarAdmin(p, base, { primeiraVez: primeira }));
      if (!entrou) throw Error(`${X}: não entrou no painel`);
      primeira = false;
      await R.fluxo("a", X, p, async () => {
        const r = await cadastrarAluno(p, e.aluno, { apelido: X === "chrome" ? "Aninha" : "" });
        e.id = r.id; await filaVazia(p);
        assert.ok(nuvem.documento("terra-alunos").value.some((x) => x.id === e.id), "chegou à nuvem");
        await capturar(p, `a-cadastrar-aluno-${X}`);
        return { recusaSemNome: r.recusa, apelido: X === "chrome" ? "com" : "sem" };
      });
      const listas = [];
      await R.fluxo("b1-exercicio", X, p, async () => {
        await cadastrarExercicio(p, e.exercicio);
        await p.locator("form.admin-form summary", { hasText: "Classificação e instrução" }).click();
        const r = await provarListas(p, "cadastro de exercício", "form.admin-form");
        // mostra a lista de equipamento aberta na captura
        await p.locator("form.admin-form select").nth(2).scrollIntoViewIfNeeded(); await capturar(p, `b-listas-exercicio-${X}`);
        r.push(...await provarListas(p, "biblioteca de exercícios", ".exercise-list-toolbar"));
        await p.locator(".exercise-admin-row", { hasText: e.exercicio }).getByRole("button", { name: "Editar" }).click();
        await p.locator(".library-exercise-form summary").first().click();
        r.push(...await provarListas(p, "editar exercício", ".library-exercise-form"));
        await p.locator(".library-exercise-actions").getByRole("button", { name: "Cancelar" }).click();
        listas.push(...r); return r;
      });
      await R.fluxo("b2-treino", X, p, async () => {
        const r = await criarTreino(p, e.treino, e.exercicio, { aoAbrir: async (t) => { const l = await provarListas(t, "novo treino", ".grimoire-form"); await capturar(t, `b-listas-novo-treino-${X}`); return l; } });
        listas.push(...r); return r;
      });
      await R.fluxo("b3-demais", X, p, async () => {
        const r = [];
        await abaAdmin(p, "Treinos"); await p.locator(".gr-subtabs").getByRole("button", { name: "Prescrever" }).click();
        r.push(...await provarListas(p, "prescrever", ".sequence-prescription"));
        for (const aba of ["Acompanhamento", "Conquistas", "Avatares", "Alunos", "Treinadores"]) {
          await abaAdmin(p, aba); await p.locator(".gr-trainer-head h1", { hasText: aba }).waitFor();
          r.push(...await provarListas(p, aba.toLowerCase(), ".gr-trainer-main"));
        }
        await abaAdmin(p, "Alunos"); await p.getByRole("button", { name: "+ Novo aluno" }).click();
        r.push(...await provarListas(p, "novo aluno", ".practitioner-form"));
        await capturar(p, `b-listas-novo-aluno-${X}`);
        await p.locator(".practitioner-form").getByRole("button", { name: "Cancelar" }).click();
        listas.push(...r); return r;
      });
      await R.fluxo("c", X, p, async () => { await prescrever(p, e.id, e.treino, 6); await filaVazia(p); await capturar(p, `c-prescrever-${X}`); return { sessoes: 6 }; });
      await R.fluxo("d", X, null, async () => {
        const s = (e.s = await perfil.aba());
        await entrarAluno(s, base, e.id);
        const r = await concluir(s, e.id); await capturar(s, `d-treino-concluido-${X}`);
        r.saida = await sairDoConcluido(s); await filaVazia(p);
        const s2 = (e.s = s.isClosed() ? await perfil.aba() : s);
        await entrarAluno(s2, base, e.id);
        const antesF5 = await naTela(s2), local = await numeros(s2, e.id);
        await s2.reload(); await pin(s2, "2468"); await s2.locator(".profile-tabs").waitFor();
        const depoisF5 = await naTela(s2); await capturar(s2, `d-registro-depois-do-f5-${X}`);
        const naNuvem = numerosNuvem(nuvem, e.id);
        for (const t of [antesF5, depoisF5]) assert.deepEqual(t, { cartoes: 1, frequencia: 1, sequenciaFeitas: 1 });
        assert.deepEqual([local.registros, local.frequencia, local.ciclo], [1, 1, 1]); assert.deepEqual(naNuvem, local);
        return { ...r, antesF5, depoisF5, local, naNuvem };
      });
      await R.fluxo("b4-listas-aluno", X, null, async () => {
        const s = e.s, r = [];
        await abaAluno(s, "profile"); r.push(...await provarListas(s, "perfil do aluno", ".quest-panel"));
        await abaAluno(s, "history"); r.push(...await provarListas(s, "registro de treinos", ".quest-panel"));
        await capturar(s, `b-listas-registro-${X}`);
        await abaAluno(s, "achievements"); r.push(...await provarListas(s, "galeria", ".quest-panel"));
        listas.push(...r); return r;
      });
      await R.fluxo("b-resumo", X, null, async () => {
        const naoAbriu = listas.filter((l) => l.abriu === false), naoMudou = listas.filter((l) => l.abriu && l.mudou === false);
        assert.ok(listas.length > 15, `só ${listas.length} listas`); if (X === "firefox") return { listas: listas.length, prova: "listas-firefox.ensaio.mjs" };
        assert.deepEqual(naoAbriu, []); assert.deepEqual(naoMudou, []);
        return { listas: listas.length, abriramComMouse: listas.filter((l) => l.abriu).length };
      });
      await R.fluxo("e", X, null, async () => {
        const s = e.s;
        const um = await numeros(s, e.id);
        await concluir(s, e.id, { cafe: true });
        await sairDoConcluido(s); await filaVazia(p);
        const s2 = (e.s = s.isClosed() ? await perfil.aba() : s);
        await entrarAluno(s2, base, e.id);
        const dois = await numeros(s2, e.id), ativ = ((await lido(s2, "terra-conquistas-ativacoes-v1"))?.activations || []).find((a) => a.practitionerId === e.id);
        await abaAluno(s2, "achievements"); await s2.waitForTimeout(300); await capturar(s2, `e-conquistas-${X}`);
        const texto = (await s2.locator(".quest-panel").innerText()).replace(/\s+/g, " ").slice(0, 260);
        assert.ok(ativ, "a aluna nova ativou as conquistas na 1ª conclusão"); assert.ok(dois.conquistas > um.conquistas, `ganhou conquista: ${um.conquistas} -> ${dois.conquistas}`);
        assert.ok(dois.xp > um.xp + 899, "XP subiu"); return { um, dois, ancora: ativ.activationCivilDate, texto };
      });
      await R.fluxo("j", X, null, async () => {
        if (e.s.isClosed()) { e.s = await perfil.aba(); await entrarAluno(e.s, base, e.id); }
        const s = e.s; const antes = await numeros(s, e.id);
        await abaAluno(s, "training"); await s.locator(".block-complete-button[aria-pressed=false]").first().click();
        await s.locator(".block-complete-button[aria-pressed=true]").waitFor(); await capturar(s, `j-treino-no-meio-${X}`);
        await s.getByRole("button", { name: "Encerrar sessão" }).click();
        await s.waitForTimeout(1500);
        const fechou = s.isClosed(), destino = fechou ? "aba fechou" : new URL(s.url()).pathname, texto = fechou ? "" : (await s.locator("body").innerText()).slice(0, 120);
        const s2 = (e.s = fechou ? await perfil.aba() : s);
        await entrarAluno(s2, base, e.id); await abaAluno(s2, "training");
        await s2.locator(".block-complete-button").first().waitFor();
        const marcados = await s2.locator(".block-complete-button[aria-pressed=true]").count();
        await capturar(s2, `j-reaberto-${X}`);
        const depois = await numeros(s2, e.id); assert.deepEqual(depois, antes, "sair no meio não registra treino"); assert.equal(marcados, 1, "E6: o bloco marcado continua marcado");
        await concluir(s2, e.id); await sairDoConcluido(s2);
        const s3 = (e.s = s2.isClosed() ? await perfil.aba() : s2); await entrarAluno(s3, base, e.id);
        const fim = await numeros(s3, e.id); assert.equal(fim.registros, antes.registros + 1);
        return { destino, texto, blocosMarcadosAoReabrir: marcados, antes, fim };
      });
    }
    const C = E.chrome, F = E.firefox;
    if (C && F) {
      await R.fluxo("f", "chrome+firefox", null, async () => {
        const passos = [];
        C.x = await C.perfil.aba(); F.x = await F.perfil.aba();
        await entrarAluno(C.x, base, C.id); await entrarAluno(F.x, base, C.id);
        const inicio = numerosNuvem(nuvem, C.id).registros; let total = inicio;
        const vez = async (q, { f5 }) => {
          if (q.x.isClosed()) q.x = await q.perfil.aba();
          if (f5) await entrarAluno(q.x, base, C.id);
          await concluir(q.x, C.id); total += 1; await filaVazia(q.x);
          await sairDoConcluido(q.x);
        };
        const conferir = async (nome) => {
          let r, c, f;
          for (let i = 0; i < 4; i += 1) { // a frequência criada nos dois lados é conferida na carga seguinte
            for (const q of [C, F]) { if (q.x.isClosed()) q.x = await q.perfil.aba(); await entrarAluno(q.x, base, C.id); await filaVazia(q.x); }
            r = numerosNuvem(nuvem, C.id); c = await numeros(C.x, C.id); f = await numeros(F.x, C.id);
            if (JSON.stringify(r) === JSON.stringify(c) && JSON.stringify(c) === JSON.stringify(f) && r.frequencia === total) break;
          }
          const telaC = await naTela(C.x), telaF = await naTela(F.x);
          passos.push({ nome, nuvem: r, telaC, telaF });
          assert.deepEqual(c, r, `${nome}: Chrome = nuvem`); assert.deepEqual(f, r, `${nome}: Firefox = nuvem`);
          assert.deepEqual([r.registros, r.frequencia, r.ciclo], [total, total, Math.min(total, 6)], nome);
          assert.deepEqual(telaC, telaF); assert.equal(telaC.cartoes, total);
        };
        await vez(C, { f5: false }); await vez(F, { f5: true }); await conferir("Chrome conclui, F5 no Firefox, Firefox conclui");
        await capturar(F.x, "f-troca-de-navegador-firefox"); await capturar(C.x, "f-troca-de-navegador-chrome");
        return passos;
      });
      await R.fluxo("f2-sem-recarregar", "chrome+firefox", null, async () => {
        // a aluna do Firefox ainda tem sessões na prescrição: os dois abertos, um conclui e o outro conclui SEM F5
        for (const q of [C, F]) { if (q.x.isClosed()) q.x = await q.perfil.aba(); await entrarAluno(q.x, base, F.id); }
        const inicio = numerosNuvem(nuvem, F.id).registros;
        await concluir(F.x, F.id); await filaVazia(F.x); await concluir(C.x, F.id); await filaVazia(C.x);
        let r, c, f;
        for (let i = 0; i < 4; i += 1) { for (const q of [C, F]) { if (q.x.isClosed()) q.x = await q.perfil.aba(); await entrarAluno(q.x, base, F.id); await filaVazia(q.x); } r = numerosNuvem(nuvem, F.id); c = await numeros(C.x, F.id); f = await numeros(F.x, F.id); if (JSON.stringify(r) === JSON.stringify(c) && JSON.stringify(c) === JSON.stringify(f) && r.frequencia === inicio + 2) break; }
        assert.deepEqual(c, r); assert.deepEqual(f, r); assert.deepEqual([r.registros, r.frequencia, r.ciclo], [inicio + 2, inicio + 2, inicio + 2]); return r;
      });
    }
    for (const [X, e] of Object.entries(E)) {
      await R.fluxo("g", X, null, async () => {
        const s = await e.perfil.aba(); await s.goto(`${base}aluno/${e.id}`);
        const antes = numerosNuvem(nuvem, e.id);
        const campos = s.locator(".assisted-master-entry input"); await campos.first().click(); await s.keyboard.type(PIN_ADMIN, { delay: 40 });
        await s.locator(".assisted-master-banner").waitFor(); const telaAntes = await naTela(s);
        // o rodapé com «Excluir registro» está no cartão aberto; abre o 1º se preciso
        if (!(await s.locator(".history-delete-button").count())) await s.locator(".history-session-toggle").first().click();
        const idAlvo = (await s.locator(".history-session-card").first().getAttribute("id")).replace("history-record-", "");
        await s.locator(".history-delete-button").first().click();
        await s.getByRole("button", { name: "Continuar", exact: true }).click();
        await s.locator(".confirmation-word input").fill("excluir"); await capturar(s, `g-excluir-confirmar-${X}`);
        await s.locator(".history-delete-confirm").dblclick().catch(() => {});
        await s.locator(".history-notice", { hasText: "Registro excluído" }).waitFor();
        await filaVazia(s); const telaDepois = await naTela(s); await capturar(s, `g-excluido-${X}`);
        const apagadas = nuvem.apagadas().map((r) => r.id), pedidos = nuvem.estado.eventos.filter((v) => v.tipo === "apagar-historico" && v.ids.includes(idAlvo)).length;
        const depois = numerosNuvem(nuvem, e.id), local = await numeros(s, e.id);
        assert.ok(apagadas.includes(idAlvo), "a nuvem marcou o registro como apagado"); assert.equal(depois.registros, antes.registros - 1);
        assert.equal(telaDepois.cartoes, telaAntes.cartoes - 1); assert.equal(telaDepois.frequencia, telaAntes.frequencia - 1);
        // no OUTRO navegador, depois do F5, o registro também some e não volta
        const outro = Object.values(E).find((q) => q !== e); let noOutro = null;
        if (outro) { const o = await outro.perfil.aba(); await entrarAluno(o, base, e.id); await filaVazia(o); noOutro = (await naTela(o)).cartoes; await o.close(); }
        await s.reload(); await s.locator(".assisted-master-entry").waitFor(); assert.equal(numerosNuvem(nuvem, e.id).registros, depois.registros, "não voltou à nuvem");
        if (outro) assert.equal(noOutro, telaDepois.cartoes); await s.close();
        return { antes, depois, local, telaAntes, telaDepois, noOutro, pedidosDeApagar: pedidos };
      });
    }
    if (C && F) await R.fluxo("l", "chrome+firefox", null, async () => {
      // conflito de verdade, pela tela: os dois editam o apelido da MESMA aluna com a janela aberta ao mesmo tempo
      for (const q of [C, F]) { await q.p.bringToFront(); await entrarAdmin(q.p, base, { primeiraVez: false }); await abaAdmin(q.p, "Alunos"); }
      const nome = C.aluno;
      for (const q of [C, F]) { const cartao = q.p.locator(".practitioner-detail-row").filter({ hasText: nome }).first(); await cartao.getByRole("button", { name: /^Editar/ }).first().click(); await q.p.locator(".practitioner-form").waitFor(); }
      await C.p.getByLabel("Apelido (opcional)").fill("Ana do Chrome"); await F.p.getByLabel("Apelido (opcional)").fill("Ana do Firefox");
      for (const [Y, q] of Object.entries(E)) await capturar(q.p, `l-editar-aluno-${Y}`);
      await Promise.all([C.p.getByRole("button", { name: "Salvar aluno" }).click(), F.p.getByRole("button", { name: "Salvar aluno" }).click()]);
      await filaVazia(C.p); await filaVazia(F.p);
      const guardou = []; for (const q of [C, F]) guardou.push(((await lido(q.p, "terra-nuvem-fila-v1"))?.conflicts || []).length);
      for (const w of [C, F]) console.log("guardadas", w.perfil.nome, JSON.stringify(((await lido(w.p, "terra-nuvem-fila-v1"))?.conflicts || []).map((c) => ({ key: c.key, id: c.id, at: c.at, base: c.baseVersion, remota: c.remoteVersion, daqui: String(c.localValue).slice(0, 700), baseUnidade: String(c.baseUnidade).slice(0, 700) }))));
      assert.equal(guardou[0] + guardou[1], 1, `um dos dois guardou a versão dele: ${guardou}`);
      const q = guardou[0] ? C : F, X = guardou[0] ? "chrome" : "firefox";
      for (const [Y, w] of Object.entries(E)) { await abaAdmin(w.p, "Segurança dos dados"); await w.p.locator(".gr-trainer-head h1", { hasText: "Segurança dos dados" }).waitFor(); await capturar(w.p, `l-seguranca-dos-dados-${Y}`); }
      const painel = q.p.locator("[aria-labelledby=alteracoes-guardadas-title]"); await painel.waitFor(); await painel.scrollIntoViewIfNeeded(); await capturar(q.p, `l-alteracoes-guardadas-${X}`);
      await painel.getByRole("button", { name: "Descartar", exact: true }).click(); await painel.getByRole("button", { name: "Cancelar" }).click();
      await painel.getByRole("button", { name: "Usar esta versão" }).click(); await painel.getByRole("button", { name: "Cancelar" }).click();
      await abaAdmin(q.p, "Alunos"); await abaAdmin(q.p, "Segurança dos dados"); await painel.waitFor(); // fecha e abre de novo
      await painel.getByRole("button", { name: "Usar esta versão" }).click(); await painel.getByRole("button", { name: "Sim, quero usar esta versão" }).click(); // E3: duas confirmações
      await painel.locator("input.data-security-restoration-input").fill("terra-alunos"); await capturar(q.p, `e3-usar-segunda-confirmacao-${X}`); await painel.getByRole("button", { name: "Confirmar uso desta versão" }).click();
      await painel.waitFor({ state: "detached" }); await filaVazia(q.p);
      const naNuvem = nuvem.documento("terra-alunos").value.find((x) => x.name === nome).nickname;
      assert.equal(naNuvem, X === "chrome" ? "Ana do Chrome" : "Ana do Firefox"); return { quemGuardou: X, apelidoNaNuvem: naNuvem };
    });
    for (const [X, e] of Object.entries(E)) await R.fluxo("i", X, e.p, async () => {
      const s = e.p; await s.goto(base); await s.locator("[data-sair-conta]").or(s.getByRole("button", { name: "← Menu" })).first().waitFor({ timeout: 60000 }); const antes = await s.evaluate(() => localStorage.getItem("terra-historico-treinos"));
      if (!(await s.locator("[data-sair-conta]").count())) await s.getByRole("button", { name: "← Menu" }).click();
      await s.locator("[data-sair-conta]").waitFor(); await capturar(s, `i-menu-sair-da-conta-${X}`);
      await s.locator("[data-sair-conta]").click(); await s.getByLabel("E-mail").waitFor({ timeout: 60000 }); await capturar(s, `i-login-${X}`);
      const depois = await s.evaluate(() => localStorage.getItem("terra-historico-treinos"));
      await s.getByLabel("E-mail").fill("equipe@demonstracao.invalid"); await s.getByLabel("Senha").fill("senha-de-demonstracao"); await s.getByRole("button", { name: "Entrar", exact: true }).click();
      await s.getByText("O que você quer abrir hoje?").waitFor({ timeout: 60000 }); await entrarAdmin(s, base, { primeiraVez: false });
      assert.equal(depois, antes, "sair da conta não apagou o histórico deste computador"); return { voltou: true };
    });
    for (const [X, e] of Object.entries(E)) await R.fluxo("erros-de-pagina", X, null, async () => ({ erros: [...new Set(e.perfil.erros)], dialogos: [...new Set(e.perfil.dialogos)] }));
  } finally {
    await R.salvar(); for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await nuvem.parar();
  }
  assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => `${l.fluxo} ${l.navegador}`), []);
});
