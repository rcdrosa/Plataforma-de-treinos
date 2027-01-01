// Ensaio, fluxo h: 3 abas por 10 minutos em cada navegador (uma conclui treino), contando as gravações no localStorage e medindo a
// demora dos cliques; no fim, 3 minutos parado: as chaves de DADO não podem ser gravadas nem uma vez. Inclui o relato 5.a
// (ver aluno pelo administrador, abrir o perfil, janela «Registrar erro»). Medição: as pausas aqui SÃO a sessão de uso.
import assert from "node:assert/strict";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { abaAdmin, abaAluno, abrirNavegadores, cadastrarAluno, cadastrarExercicio, capturar, concluir, criarTreino, entrarAdmin, entrarAluno, filaVazia, novoPerfil, numeros, numerosNuvem, prescrever, registro, sairDoConcluido } from "./comum.mjs";
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");
const MIN = Number(process.env.ENSAIO_MINUTOS || 10), PARADO = 3, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const TECNICA = /^(terra-nuvem-|lswt-|sb-|lock:)/;
const medir = (p) => p.evaluate(() => { const r = { grav: { ...window.__grav }, pausa: Math.round(window.__pausaMax) }; window.__grav = {}; window.__pausaMax = 0; return r; });
const soma = (t, g) => { for (const [k, n] of Object.entries(g)) t[k] = (t[k] || 0) + n; return t; };
const dado = (g) => Object.fromEntries(Object.entries(g).filter(([k]) => !TECNICA.test(k)));

test("3 abas por 10 minutos", { timeout: 3_000_000 }, async () => {
  const app = await startViteApp(), base = app.url, navs = await abrirNavegadores(), R = registro(process.env.ENSAIO_ARQUIVO || "abas.json"), E = [];
  try {
    for (const nav of Object.values(navs)) {
      const perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1, X = nav.nome;
      await entrarAdmin(p, base, { primeiraVez: E.length === 0 });
      const { id } = await cadastrarAluno(p, `Bia Demonstração ${X}`); await cadastrarExercicio(p, `Remada ${X}`); await criarTreino(p, `Treino ${X}`, `Remada ${X}`); await prescrever(p, id, `Treino ${X}`, 9); await filaVazia(p);
      E.push({ X, perfil, p, id });
    }
    await Promise.all(E.map(async ({ X, perfil, p, id }) => R.fluxo("h", X, p, async () => {
      const aluno = await perfil.aba(); await entrarAluno(aluno, base, id);
      // 5.a: o administrador vê o aluno e abre o perfil dele pelo link «Abrir perfil» (aba nova)
      await abaAdmin(p, "Acompanhamento"); const ver = p.locator(".practitioner-tracking").getByRole("button").filter({ hasText: `Bia Demonstração ${X}` }).first(); await ver.click();
      const [perfilDoAluno] = await Promise.all([perfil.ctx.waitForEvent("page"), p.getByRole("link", { name: "Abrir perfil" }).click()]);
      await perfilDoAluno.locator(".keypad, .profile-tabs, .assisted-master-entry").first().waitFor({ timeout: 60000 }); await capturar(perfilDoAluno, `h-perfil-pelo-administrador-${X}`);
      const abas = [p, aluno, perfilDoAluno], uso = {}, cliques = []; let pausaUso = 0, s = aluno, fim = 0;
      const clique = async (nome, f) => { const t = Date.now(); await f(); cliques.push({ nome, ms: Date.now() - t, minuto: Math.floor((t - fim) / 60000) + MIN }); };
      const relato = async (q, onde) => { await clique(`registrar erro: abrir (${onde})`, async () => { await q.locator("[data-relato-botao]").click(); await q.locator("#relato-texto").waitFor(); }); await q.locator("#relato-texto").fill("Texto de demonstração"); await clique(`registrar erro: fechar (${onde})`, async () => { await q.locator("[data-relato-fundo]").getByRole("button", { name: "Fechar" }).click(); await q.locator("[data-relato-fundo]").waitFor({ state: "detached" }); }); };
      for (const q of abas) await medir(q);
      fim = Date.now() + MIN * 60000; let volta = 0, concluidos = 0;
      while (Date.now() < fim) {
        volta += 1;
        await p.bringToFront(); for (const a of ["Alunos", "Treinos", "Acompanhamento", "Exercícios"]) await clique(`administrador: ${a}`, async () => { await abaAdmin(p, a); await p.locator(".gr-trainer-head h1", { hasText: a }).waitFor(); });
        if (volta % 4 === 1) await relato(p, "administrador");
        await s.bringToFront(); for (const t of ["profile", "history", "training"]) await clique(`aluno: ${t}`, async () => { await abaAluno(s, t); await s.locator(`.profile-tabs button[data-tab=${t}]`).waitFor(); });
        if (volta % 8 === 3 && concluidos < 4) {
          await clique("concluir treino", () => concluir(s, id)); concluidos += 1; await relato(s, "logo depois de concluir");
          soma(uso, (await medir(s)).grav); await sairDoConcluido(s); if (s.isClosed()) s = await perfil.aba(); await entrarAluno(s, base, id); abas[1] = s;
        }
        await perfilDoAluno.bringToFront(); await espera(6000);
      }
      for (const q of abas) { const m = await medir(q); soma(uso, m.grav); pausaUso = Math.max(pausaUso, m.pausa); }
      await filaVazia(p); await espera(15000); for (const q of abas) await medir(q);
      const antesNuvem = nuvem.estado.eventos.length; await espera(PARADO * 60000);
      const parado = {}; for (const q of abas) soma(parado, (await medir(q)).grav);
      const ms = cliques.map((c) => c.ms).sort((a, b) => a - b), pior = [...cliques].sort((a, b) => b.ms - a.ms).slice(0, 5);
      await p.bringToFront(); await capturar(p, `h-depois-de-10-minutos-${X}`);
      const porMinuto = Array.from({ length: MIN }, (_, m) => cliques.filter((c) => c.minuto === m).map((c) => c.ms).sort((a, b) => a - b)).map((v) => v[v.length >> 1]);
      const r = { minutos: MIN, medianaPorMinutoMs: porMinuto, abas: 3, voltas: volta, concluidos, cliques: ms.length, medianaMs: ms[ms.length >> 1], p95Ms: ms[Math.floor(ms.length * 0.95)], pior, maiorPausaDaPaginaMs: pausaUso, gravacoesDeDadoEmUso: dado(uso), minutosParado: PARADO, gravacoesDeDadoParado: dado(parado), gravacoesTecnicasParado: Object.fromEntries(Object.entries(parado).filter(([k]) => TECNICA.test(k))), eventosDaNuvemNoPeriodoParado: nuvem.estado.eventos.slice(antesNuvem).map((e) => e.tipo), erros: [...new Set(perfil.erros)] };
      assert.deepEqual(r.gravacoesDeDadoParado, {}, "parado, nenhuma chave de dado é gravada"); assert.deepEqual(r.erros, []);
      const loc = await numeros(s, id), nv = numerosNuvem(nuvem, id); assert.deepEqual([loc.registros, nv.registros], [concluidos, concluidos]); return { ...r, numeros: nv };
    })));
  } finally { await R.salvar(); for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await nuvem.parar(); }
  for (const l of R.linhas) console.log(JSON.stringify(l, null, 1));
  assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => l.navegador), []);
});
