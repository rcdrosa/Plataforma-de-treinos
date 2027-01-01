// Ensaio do Item 3 e dos relatos 5.c/5.d, nos dois navegadores: (G08) o que administrador, treinador e aluno conseguem fazer com a
// biblioteca de treinos; (G13) o que aluno e treinador veem quando a prescrição acaba; (R2) para onde vai cada botão de sair; (5.d) se
// a página consegue fechar a própria aba. Nuvem falsa, dados de demonstração.
import assert from "node:assert/strict";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { abaAdmin, abaAluno, abrirNavegadores, cadastrarAluno, cadastrarExercicio, capturar, concluir, criarTreino, entrarAdmin, entrarAluno, filaVazia, lido, novoPerfil, pin, prescrever, registro, sairDoConcluido } from "./comum.mjs";
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");

const cartao = (p, nome) => p.locator(".workout-library-grid article").filter({ has: p.locator("header strong", { hasText: new RegExp(`^${nome}$`) }) });
/** Ações que o cartão do treino oferece (botões à vista e os do menu «⋯»). */
async function acoes(p, nome) {
  const c = cartao(p, nome); await c.waitFor();
  const r = (await c.locator("footer > button").allInnerTexts()).map((x) => x.trim());
  // rola até o fim, como a pessoa faria: o botão fixo «Registrar erro» cobre o «⋯» quando ele fica no canto de baixo (E4)
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const coberto = await c.locator("summary").evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(t?.closest("[data-relato-botao],[data-menu-botao]")); });
  console.log(`   «⋯» de ${nome}, com a página no fim: ${coberto ? "COBERTO por um botão fixo" : "livre"}`);
  if (coberto) await c.locator("summary").focus().then(() => p.keyboard.press("Enter")); else await c.locator("summary").click();
  await c.getByRole("button", { name: `Duplicar ${nome}` }).waitFor();
  for (const [rotulo, nomeBotao] of [["Duplicar", `Duplicar ${nome}`], ["Remover treino", "Remover treino"]]) if (await c.getByRole("button", { name: nomeBotao }).count()) r.push(rotulo);
  await p.keyboard.press("Escape"); return r;
}
const biblioteca = async (p) => { await abaAdmin(p, "Treinos"); await p.locator(".gr-subtabs").getByRole("button", { name: /^Biblioteca/ }).click(); };
const nomes = async (p) => ((await lido(p, "terra-biblioteca-treinos")) || []).map((t) => t.name).sort();
async function entrarTreinador(p, base, id) { await p.goto(`${base}entrar/treinador/${id}`); await pin(p, "0000"); await p.locator(".admin-tabs, #troca-pin-admin-novo").first().waitFor(); }
const destino = async (p) => { await p.waitForLoadState("load"); return new URL(p.url()).pathname; };
const menuAparece = (p) => p.getByText("O que você quer abrir hoje?").waitFor({ timeout: 30000 }).then(() => true, () => false);

test("papéis, fim da prescrição e botões de sair", { timeout: 2_400_000 }, async () => {
  const app = await startViteApp(), base = app.url, navs = await abrirNavegadores(), R = registro("papeis.json"); let primeira = true;
  try {
    for (const nav of Object.values(navs)) {
      const X = nav.nome, perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1, T = `Treino do admin ${X}`, TP = `Treino do treinador ${X}`, prof = `Téo Demonstração ${X}`; let id, profId, t;
      const ok = await R.fluxo("preparar", X, p, async () => {
        await entrarAdmin(p, base, { primeiraVez: primeira }); primeira = false;
        ({ id } = await cadastrarAluno(p, `Lia Demonstração ${X}`)); await cadastrarExercicio(p, `Remada ${X}`); await criarTreino(p, T, `Remada ${X}`);
        await abaAdmin(p, "Treinadores"); await p.getByPlaceholder("Nome do treinador").fill(prof); await p.locator(".teacher-links button").filter({ hasText: `Lia Demonstração ${X}` }).click();
        await p.getByRole("button", { name: "Cadastrar treinador", exact: true }).click(); await p.locator(".teacher-row", { hasText: prof }).waitFor(); await filaVazia(p);
        profId = JSON.stringify(nuvem.documento("terra-treinadores")?.value ?? null) && await p.evaluate((n) => { for (const k of Object.keys(localStorage)) { try { const v = JSON.parse(localStorage.getItem(k)); const l = Array.isArray(v) ? v : v?.teachers || v?.profiles || []; const x = Array.isArray(l) && l.find((i) => i?.name === n && i?.practitionerIds); if (x) return x.id; } catch { /* não é JSON */ } } return null; }, prof);
        assert.ok(profId); return { id, profId };
      });
      if (!ok) continue;
      await R.fluxo("G08-administrador", X, p, async () => { await biblioteca(p); const a = await acoes(p, T); assert.deepEqual(a, ["Visualizar", "Editar", "Duplicar", "Remover treino"]); await capturar(p, `item3-g08-administrador-${X}`); return a; });
      await R.fluxo("G08-treinador", X, p, async () => {
        t = await perfil.aba(); await entrarTreinador(t, base, profId); await t.locator(".admin-tabs").waitFor();
        const abas = (await t.locator(".admin-tabs button").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
        await biblioteca(t); const doAdmin = await acoes(t, T);
        await criarTreino(t, TP, `Remada ${X}`); await biblioteca(t); const dele = await acoes(t, TP); await capturar(t, `item3-g08-treinador-${X}`);
        assert.ok(!doAdmin.includes("Editar") && !doAdmin.includes("Remover treino")); assert.ok(dele.includes("Editar") && !dele.includes("Remover treino"));
        // pelo ENDEREÇO: editar o treino do administrador; abrir abas que não são dele
        const idAdmin = (await lido(t, "terra-biblioteca-treinos")).find((x) => x.name === T).id, e = t; // a aba que já tem a sessão do treinador
        await e.goto(`${base}treinador/treinos/${encodeURIComponent(idAdmin)}/editar?perfil=${encodeURIComponent(profId)}`);
        await e.locator(".grimoire-form").waitFor(); const nomeNoForm = await e.getByLabel("Nome do treino").inputValue(), aviso = /criado por outro treinador/.test(await e.locator("body").innerText());
        assert.equal(nomeNoForm, ""); assert.ok(aviso);
        const antes = await nomes(t); await t.goto(`${base}treinador/alunos?perfil=${encodeURIComponent(profId)}`); await t.locator(".admin-tabs").waitFor(); const abaAberta = await t.locator(".gr-trainer-head h1").innerText();
        assert.deepEqual(await nomes(t), antes); assert.notEqual(abaAberta, "Alunos"); return { abas, doAdmin, dele, editarPeloEndereco: { nomeNoForm, aviso }, abaAlunosPeloEndereco: abaAberta };
      });
      await R.fluxo("G08-aluno", X, p, async () => {
        const s = await perfil.aba(), antes = await nomes(p); await entrarAluno(s, base, id); const r = {};
        for (const c of ["treinador/treinos", "treinador/treinos/novo", "treinador/exercicios"]) { await s.goto(`${base}${c}`); await s.locator("h1, h2, .keypad").first().waitFor(); await s.waitForTimeout(1500); r[c] = { endereco: await destino(s), painel: await s.locator(".admin-tabs").count(), criador: await s.locator(".grimoire-form").count(), texto: (await s.locator("main").first().innerText()).replace(/\s+/g, " ").slice(0, 140) }; }
        assert.ok(Object.values(r).every((x) => !x.painel && !x.criador), JSON.stringify(r)); assert.deepEqual(await nomes(p), antes); await s.close(); return r;
      });
      await R.fluxo("G13", X, p, async () => {
        await prescrever(p, id, T, 1); await filaVazia(p);
        const s = await perfil.aba(); await entrarAluno(s, base, id); await concluir(s, id); await filaVazia(s); await sairDoConcluido(s);
        const d = s.isClosed() ? await perfil.aba() : s; await entrarAluno(d, base, id); await abaAluno(d, "profile"); const noPerfil = (await d.locator(".gr-next").innerText()).replace(/\s+/g, " "); await capturar(d, `item3-g13-aluno-${X}`);
        await abaAluno(d, "training"); await d.waitForTimeout(300); const noTreino = (await d.locator("main").first().innerText()).replace(/\s+/g, " ").slice(-260);
        await t.goto(`${base}treinador/treinos?perfil=${encodeURIComponent(profId)}`); await t.locator(".admin-tabs").waitFor(); await t.locator(".cycle-alert").waitFor(); const aviso = (await t.locator(".cycle-alert").innerText()).replace(/\s+/g, " "); await capturar(t, `item3-g13-treinador-${X}`);
        await abaAdmin(t, "Acompanhamento"); await t.getByText("Prescrição encerrada").first().waitFor();
        // hoje o perfil ainda oferece «Próximo treino» (achado G13, no relatório); o aviso está em «Treino de hoje»
        assert.match(noTreino, /Fale com seu treinador/); assert.match(aviso, /aguarda nova prescrição/); await d.close(); return { noPerfil: noPerfil.slice(0, 160), perfilAvisa: /Fale com seu treinador/.test(noPerfil), noTreino: noTreino.slice(0, 160), aviso, acompanhamento: "Prescrição encerrada" };
      });
      await R.fluxo("R2-5d", X, p, async () => {
        const r = {};
        const caso = async (nome, clicar) => { const s = await perfil.aba(); await entrarAluno(s, base, id); await clicar(s); const menu = await menuAparece(s); r[nome] = { endereco: s.isClosed() ? "aba fechada" : await destino(s), menu }; if (!s.isClosed()) await s.close(); };
        await caso("aluno: Encerrar sessão (barra)", (s) => s.locator(".topbar").getByRole("button", { name: "Encerrar sessão" }).click());
        await caso("aluno: ícone TERRA", (s) => s.locator(".topbar .brand").click());
        await caso("aluno: ícone de sair da ficha", async (s) => { await s.setViewportSize({ width: 390, height: 844 }); await s.locator(".gr-ficha-exit").click(); }); // só na tela estreita
        await caso("aluno: ← Menu", (s) => s.locator("[data-menu-botao]").click());
        await t.goto(`${base}treinador/treinos?perfil=${encodeURIComponent(profId)}`); await t.locator(".admin-tabs").waitFor(); await t.getByRole("button", { name: "Fechar aba" }).click(); await t.waitForTimeout(2500); r["treinador: Fechar aba"] = { endereco: t.isClosed() ? "aba fechada" : await destino(t) };
        // 5.d: a página consegue fechar a própria aba? digitada pela pessoa (com e sem navegação) e aberta por um link do site
        const fecha = async (s) => { await s.evaluate(() => { setTimeout(() => window.close(), 0); }).catch(() => {}); await new Promise((f) => setTimeout(f, 1200)); const v = s.isClosed(); if (!v) await s.close(); return v; };
        const a1 = await perfil.aba(); await a1.goto(base); r["window.close: aba aberta pela pessoa, 1 página"] = await fecha(a1);
        const a2 = await perfil.aba(); await a2.goto(base); await a2.goto(`${base}aluno/${id}`); r["window.close: aba aberta pela pessoa, 2 páginas"] = await fecha(a2);
        const [a3] = await Promise.all([perfil.ctx.waitForEvent("page"), p.evaluate((u) => { window.open(u, "_blank"); }, `${base}aluno/${id}`)]); await a3.waitForLoadState(); r["window.close: aba aberta pelo site (window.open)"] = await fecha(a3);
        return r;
      });
      await R.fluxo("erros-de-pagina", X, null, async () => { assert.deepEqual(perfil.erros, []); return "nenhum"; });
    }
  } finally { await R.salvar(); for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await nuvem.parar(); }
  assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => `${l.fluxo} ${l.navegador}`), []);
});
