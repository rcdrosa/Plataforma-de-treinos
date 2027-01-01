// Ensaio de estresse da troca de navegador: Chrome e Firefox, 3 abas cada, a MESMA aluna; conclusões alternadas SEM recarregar e às
// vezes ao mesmo tempo. Confere que nada se perde e que «Alterações guardadas» continua vazia (não há conflito de verdade).
import assert from "node:assert/strict";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { abrirNavegadores, cadastrarAluno, cadastrarExercicio, concluir, criarTreino, entrarAdmin, entrarAluno, filaVazia, lido, novoPerfil, numeros, numerosNuvem, prescrever, registro, sairDoConcluido } from "./comum.mjs";
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");
const VOLTAS = Number(process.env.ENSAIO_VOLTAS || 6);
test("troca de navegador sem recarregar, repetida", { timeout: 2_400_000 }, async () => {
  const app = await startViteApp(), base = app.url, navs = await abrirNavegadores(), R = registro("troca.json"), N = [];
  try {
    for (const nav of Object.values(navs)) {
      const perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao });
      perfil.ctx.on("console", (m) => { if (/^\[nuvem\]/.test(m.text()) && !/etapa/.test(m.text())) console.log(new Date().toISOString().slice(11, 23), nav.nome, m.text().slice(0, 600)); });
      await entrarAdmin(perfil.p1, base, { primeiraVez: !N.length }); N.push({ X: nav.nome, perfil, p: perfil.p1 });
    }
    const [A, B] = N; let id;
    await R.fluxo("preparar", "chrome+firefox", A.p, async () => {
      ({ id } = await cadastrarAluno(A.p, "Duda Demonstração")); await cadastrarExercicio(A.p, "Remada Demo"); await criarTreino(A.p, "Treino Demo", "Remada Demo"); await prescrever(A.p, id, "Treino Demo", VOLTAS * 2); await filaVazia(A.p);
      for (const n of N) { await n.p.reload(); n.extra = await n.perfil.aba(); await entrarAluno(n.extra, base, id); }
    });
    const guardadas = async () => { const r = {}; for (const n of N) r[n.X] = ((await lido(n.p, "terra-nuvem-fila-v1"))?.conflicts || []).map((c) => `${c.key}${c.id ? `/${c.id}` : ""} ${c.baseVersion}->${c.remoteVersion}`); return r; };
    for (let v = 1; v <= VOLTAS; v += 1) await R.fluxo(`volta-${v}`, "chrome+firefox", null, async () => {
      for (const n of N) { if (!n.s || n.s.isClosed()) n.s = await n.perfil.aba(); await entrarAluno(n.s, base, id); }
      if (v % 2) { await concluir(A.s, id); await concluir(B.s, id); } else await Promise.all(N.map((n) => concluir(n.s, id)));
      for (const n of N) { await filaVazia(n.s); await sairDoConcluido(n.s); }
      let r, c, f;
      for (let i = 0; i < 4; i += 1) { for (const n of N) { await n.p.reload(); await n.p.locator(".admin-tabs").waitFor(); await filaVazia(n.p); } r = numerosNuvem(nuvem, id); c = await numeros(A.p, id); f = await numeros(B.p, id); if (r.frequencia === v * 2 && JSON.stringify(r) === JSON.stringify(c) && JSON.stringify(c) === JSON.stringify(f)) break; }
      const g = await guardadas();
      assert.deepEqual([r.registros, r.frequencia, r.ciclo], [v * 2, v * 2, v * 2]); assert.deepEqual(c, r); assert.deepEqual(f, r); assert.deepEqual(g, { chrome: [], firefox: [] }); return r;
    });
  } finally { await R.salvar(); for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await nuvem.parar(); }
  assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => l.fluxo), []);
});
