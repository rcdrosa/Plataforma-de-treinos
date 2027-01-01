// De onde vem a demora do Firefox no fluxo h? Mesmos cliques, em etapas: uma página vazia (o custo da ferramenta), 1 aba, 3 abas,
// 3 abas sem efeitos visuais. «dentro» é medido DENTRO da página (clique → segundo quadro desenhado), sem a ferramenta no meio.
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { abaAdmin, abrirNavegadores, cadastrarAluno, cadastrarExercicio, criarTreino, entrarAdmin, entrarAluno, filaVazia, novoPerfil, prescrever, registro } from "./comum.mjs";
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");
const SEM_EFEITOS = "*,*::before,*::after{animation:none!important;transition:none!important;backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important}";
const resumo = (v) => { const o = [...v].sort((a, b) => a - b); return { n: o.length, mediana: o[o.length >> 1], p95: o[Math.floor(o.length * 0.95)], pior: o.at(-1) }; };
const ABAS = ["Alunos", "Treinos", "Acompanhamento", "Exercícios"];

test("de onde vem a demora", { timeout: 1_500_000 }, async () => {
  const app = await startViteApp(), R = registro("lentidao.json");
  try {
    let primeira = true;
    for (const nome of (process.env.ENSAIO_NAVEGADORES || "firefox,chrome").split(",")) {
      const nav = (await abrirNavegadores([nome]))[nome]; // um navegador de cada vez
      const perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1;
      const medir = async (etapa) => R.fluxo(etapa, nome, p, async () => {
        const fora = [], dentro = [], porAba = {};
        for (let i = 0; i < 12; i += 1) {
          for (const a of ABAS) { const t = Date.now(); await abaAdmin(p, a); await p.locator(".gr-trainer-head h1", { hasText: a }).waitFor(); fora.push(Date.now() - t); }
          for (const a of ABAS) {
            const ms = await p.evaluate(async (rotulo) => { const b = [...document.querySelectorAll(".admin-tabs button")].find((x) => x.textContent.trim().startsWith(rotulo)); const t = performance.now(); b.click(); const js = performance.now() - t; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return [Math.round(performance.now() - t), Math.round(js)]; }, a);
            dentro.push(ms[0]); (porAba[a] ??= []).push(ms[0]);
          }
        }
        const estado = []; for (const q of perfil.ctx.pages()) estado.push(await q.evaluate(() => `${location.pathname}: ${document.visibilityState}, ${document.getAnimations().filter((x) => x.playState === "running").length} animações`));
        return { fora: resumo(fora), dentro: resumo(dentro), porAba: Object.fromEntries(Object.entries(porAba).map(([k, v]) => [k, resumo(v)])), estado };
      });
      await R.fluxo("0 página vazia", nome, p, async () => {
        const v = await perfil.ctx.newPage(); await v.setContent("<button onclick='this.textContent=Date.now()'>x</button>"); const t = [];
        for (let i = 0; i < 40; i += 1) { const a = Date.now(); await v.locator("button").click(); t.push(Date.now() - a); }
        await v.close(); return { fora: resumo(t) };
      });
      await entrarAdmin(p, app.url, { primeiraVez: primeira }); primeira = false;
      const { id } = await cadastrarAluno(p, `Lia Demonstração ${nome}`); await cadastrarExercicio(p, `Remada ${nome}`); await criarTreino(p, `Treino ${nome}`, `Remada ${nome}`); await prescrever(p, id, `Treino ${nome}`, 9); await filaVazia(p);
      await medir("1 uma aba");
      const a2 = await perfil.aba(); await entrarAluno(a2, app.url, id);
      const a3 = await perfil.aba(); await a3.goto(`${app.url}/aluno/${id}`); await a3.locator(".keypad, .profile-tabs").first().waitFor();
      await p.bringToFront();
      await medir("2 três abas");
      for (const q of [p, a2, a3]) await q.addStyleTag({ content: SEM_EFEITOS });
      await medir("3 três abas sem efeitos");
      await nav.b.close();
    }
  } finally { await R.salvar(); await app.stop(); await nuvem.parar(); }
  for (const l of R.linhas) console.log(JSON.stringify(l));
});
