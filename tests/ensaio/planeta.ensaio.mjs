// Ensaio, fluxo k: UMA partida inteira do Planeta Terrinha em cada navegador, com criança de demonstração e arquivos FALSOS
// (imagens de uma cor só: a arte de verdade só existe no depósito privado). Cliques com o MOUSE; o caminho até cada parada usa
// o atalho de desenvolvimento do jogo (irPara), depois de provar que as setas do teclado andam.
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { test } from "node:test";
import { PROFESSOR_TERRA } from "../../src/funcionalidades/kids/config/temporada-1.mjs";
import { ajudasDoPlaneta } from "../helpers/kids-admin-navegador.mjs";
import { criarPastaKidsFalsa } from "../helpers/kids-arquivos-falsos.mjs";
import { ajudasDoJogo } from "../helpers/kids-jogo-navegador.mjs";
import { abrirNavegadores, capturar, lido, novoPerfil, registro } from "./comum.mjs";

const pasta = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pasta;
delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { startViteApp } = await import("../helpers/browser.mjs");

// as ajudas dos testes clicam por código (el.click()); aqui o mesmo passo vira clique do mouse do Playwright
const CLIQUE = /^\(\(\)=>\{const el=document\.querySelector\((".*?[^\\]")\);if\(!el\|\|el\.disabled\)return false;el\.click\(\);return true\}\)\(\)$/;
function ponte(p, conta) {
  return {
    evaluate: async (e) => {
      const m = CLIQUE.exec(e);
      if (!m) return p.evaluate(e);
      const alvo = p.locator(JSON.parse(m[1])).first();
      if (!(await alvo.count()) || await alvo.isDisabled()) return false;
      await alvo.click({ timeout: 15000 }); conta.cliques += 1; return true;
    },
    waitFor: (e, t = 30000) => p.waitForFunction(`!!(${e})`, null, { timeout: t }),
  };
}
test("uma partida inteira do Planeta Terrinha", { timeout: 2_400_000 }, async () => {
  const app = await startViteApp(), base = app.url, navs = await abrirNavegadores(), R = registro("planeta.json");
  try {
    for (const nav of Object.values(navs)) {
      const X = nav.nome, perfil = await novoPerfil(nav), p = perfil.p1, conta = { cliques: 0 }, b = ponte(p, conta);
      const planeta = ajudasDoPlaneta(b), jogo = ajudasDoJogo(b), { existe, clicar } = jogo;
      // Neste PC o Windows (Controle Inteligente de Aplicativos) bloqueia a softokn3.dll do Firefox do Playwright (sem assinatura):
      // crypto.getRandomValues falha até numa página vazia. Só se falhar, o sorteio vem do randomUUID do mesmo navegador.
      await p.addInitScript(() => { try { crypto.getRandomValues(new Uint8Array(1)); } catch { window.__sorteioTrocado = true; Crypto.prototype.getRandomValues = function (v) { const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); for (let i = 0; i < b.length; i += 1) b[i] = parseInt(crypto.randomUUID().slice(0, 2), 16); return v; }; } });
      await R.fluxo("k1-entrar-e-jogar", X, p, async () => {
        await p.goto(`${base}#kids`, { timeout: 180000 }); await planeta.pin();
        await planeta.criancaComTreino("Lia Demonstração"); await capturar(p, `k-administracao-${X}`);
        await planeta.jogar([["Lia Demonstração", "unicornio"]]);
        const missao = await jogo.rolarDado(); await capturar(p, `k-mapa-${X}`);
        const pos = () => p.evaluate("JSON.stringify([window.__terraKids.x,window.__terraKids.y,window.__terraKids.jogador])"), antes = await pos();
        const tela = await p.screenshot(); await p.keyboard.down("ArrowRight"); await p.waitForTimeout(900); await p.keyboard.up("ArrowRight");
        const andou = !tela.equals(await p.screenshot());
        assert.ok(andou, "a seta mexe o mapa");
        const s = await jogo.sessaoDe("Lia Demonstração");
        assert.equal(s.missao.paradas.length, missao.baus + missao.monstros + 1);
        const bau = s.missao.paradas.find((x) => x.tipo === "bau");
        await jogo.irPara(bau.bioma, bau.x, bau.y); await b.waitFor(existe("[data-kids=painel-bau]")); await capturar(p, `k-bau-${X}`);
        await jogo.resolverParada(bau); return { missao, bau: "aberto", posicao: antes, andou };
      });
      await R.fluxo("k2-sair-e-reabrir", X, p, async () => {
        await p.reload(); await jogo.esperarMapa(); // F5 no meio: volta direto ao mapa
        let s = await jogo.sessaoDe("Lia Demonstração"); assert.equal(Object.values(s.estados).filter((x) => x.feita).length, 1, "o baú continua aberto depois do F5");
        const id = s.id;
        await clicar("[data-kids=sair]"); await b.waitFor(existe("[data-kids=janela-sair]")); await clicar("[data-kids=continuar-depois]");
        await b.waitFor(existe("[data-kids=pin-ricardo]")); await planeta.pin();
        await planeta.fecharQuemJoga();
        await clicar("[data-kids=comecar-jogo]"); await b.waitFor(existe("[data-kids=escolha-crianca]"));
        await clicar("[data-kids=escolha-crianca][data-crianca=\"Lia Demonstração\"] [data-kids=marcar]"); await capturar(p, `k-reabrir-${X}`);
        await clicar("[data-kids=comecar]"); await jogo.esperarMapa();
        s = await jogo.sessaoDe("Lia Demonstração"); assert.equal(s.id, id, "a mesma partida"); assert.equal(Object.values(s.estados).filter((x) => x.feita).length, 1);
        return { mesmaPartida: true, paradasFeitas: 1 };
      });
      await R.fluxo("k3-ate-o-fim", X, p, async () => {
        const s = await jogo.sessaoDe("Lia Demonstração");
        for (const x of s.missao.paradas) if (!s.estados[x.id]?.feita) await jogo.resolverParada(x);
        await b.waitFor(existe("[data-kids=volte-vila]")); await jogo.irPara(PROFESSOR_TERRA.cena, PROFESSOR_TERRA.x, PROFESSOR_TERRA.y);
        await b.waitFor(`document.querySelector('[data-kids=estado-salvo]')?.dataset.estado==='salvo'`, 60000); await b.waitFor(existe("[data-kids=fechar-aba]"));
        await capturar(p, `k-conclusao-${X}`);
        const pct = await p.locator("[data-kids=porcentagem]").innerText(); await clicar("[data-kids=fechar-aba]"); await b.waitFor(existe("[data-kids=pin-ricardo]"));
        await p.reload(); await planeta.pin(); await planeta.fecharQuemJoga();
        const l = await lido(p, "terra-kids-sessoes-v1"); assert.equal(l.length, 1, "a partida foi guardada uma vez só, também depois de reabrir"); assert.match(pct, /100/);
        return { porcentagem: pct, resultado: l[0].resultado ?? "concluída", baus: l[0].baus_abertos, tempo_s: l[0].tempo_total_s, cliquesDeMouse: conta.cliques, erros: perfil.erros, sorteioTrocado: await p.evaluate(() => Boolean(window.__sorteioTrocado)) };
      });
    }
  } finally { await R.salvar(); for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await rm(pasta, { recursive: true, force: true }); }
  assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => `${l.fluxo} ${l.navegador}`), []);
});
