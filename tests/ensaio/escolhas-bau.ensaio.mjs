// E9 (M-20270101-01) nos dois navegadores: a frase do limite da senha na aba Baús do Planeta Terrinha. Arquivos falsos, modo
// local, dados de demonstração. NÃO faz parte da suíte. Como rodar: docs/ensaio-lacunas/COMO-RODAR-O-ENSAIO.md.
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { test } from "node:test";
import { ajudasDoPlaneta } from "../helpers/kids-admin-navegador.mjs";
import { criarPastaKidsFalsa } from "../helpers/kids-arquivos-falsos.mjs";
import { abrirNavegadores, capturar, novoPerfil } from "./comum.mjs";

const pasta = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pasta;
delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { startViteApp } = await import("../helpers/browser.mjs");

test("a aba Baús diz «A senha tem até 12 algarismos.»", { timeout: 600_000 }, async () => {
  const app = await startViteApp(), navs = await abrirNavegadores();
  try {
    for (const nav of Object.values(navs)) {
      const { p1: p } = await novoPerfil(nav), planeta = ajudasDoPlaneta({ evaluate: (e) => p.evaluate(e), waitFor: (e, t = 30000) => p.waitForFunction(`!!(${e})`, null, { timeout: t }) });
      await p.goto(`${app.url}#kids`, { timeout: 180000 }); await planeta.pin(); await planeta.aba("baus");
      const dica = p.locator("[data-kids=importar-lugares] .kj-ad-dica"); await dica.waitFor(); await dica.scrollIntoViewIfNeeded();
      await capturar(p, `e9-senha-${nav.nome}`);
      assert.match(await dica.innerText(), /A senha tem até 12 algarismos\.$/, nav.nome);
    }
  } finally { for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await rm(pasta, { recursive: true, force: true }); }
});
