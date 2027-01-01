// Item 6 (M-20261231-01): a marca de uma parada só é desenhada quando o ponto dela já foi visto (névoa aberta); a Vila
// não tem névoa (C3). Antes, o laço das marcas lia a névoa com o PAR [coluna, linha] de celulaDoPonto como índice: o
// valor vinha sempre undefined e TODA marca era desenhada, também debaixo da névoa fechada (ela aparecia pela névoa
// meio aberta das bordas). Confere pelo gancho de quadro (window.__terraKids.paradasDesenhadas, ids das marcas
// desenhadas no último quadro), no navegador de verdade (modo local; arquivos FALSOS).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { LUGARES_PARADA } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { criarPastaKidsFalsa, criarTirasFalsas } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { ajudasDoJogo } from "./helpers/kids-jogo-navegador.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
await criarTirasFalsas(pastaFalsa);
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-marcas-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js } = jogo;
const t0 = Date.now();
const passo = (texto) => console.log(`[passo ${Math.round((Date.now() - t0) / 1000)} s] ${texto}`);
const desenhadas = () => b.evaluate("window.__terraKids?.paradasDesenhadas??null");

test("marca de parada: debaixo da névoa fechada não é desenhada; com a névoa aberta em volta, é", async () => {
  await b.navigate(`${appUrl}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}?m=1#kids`);
  await planeta.pin();
  await planeta.criancaComTreino("Lia");
  await planeta.jogar([["Lia", "unicornio"]]);
  passo("criança criada");
  await jogo.rolarDado();
  passo("dado rolado");
  // uma parada da missão vai para o lugar do Gelo mais longe de onde a criança entra (fora do jogo: página fechada)
  const s = await jogo.sessaoDe("Lia");
  const p0 = s.missao.paradas.find((x) => !s.estados[x.id]?.feita);
  const usados = new Set(s.missao.paradas.filter((x) => x.bioma === "gelo" && x.id !== p0.id).map((x) => x.n));
  const entrada = { x: 836, y: 470 };
  const lugar = LUGARES_PARADA.gelo.filter((l) => !usados.has(l.n)).sort((a, c) => Math.hypot(c.x - entrada.x, c.y - entrada.y) - Math.hypot(a.x - entrada.x, a.y - entrada.y))[0];
  assert.ok(Math.hypot(lugar.x - entrada.x, lugar.y - entrada.y) > 300, "o lugar escolhido fica longe da entrada");
  await b.navigate(`${appUrl}?fora=1`);
  await b.waitFor("document.readyState==='complete'");
  await b.evaluate(`(()=>{const g=JSON.parse(localStorage.getItem('terra-kids-jogo-v1'));const a=g.abas.find(x=>x.praticante.nome==='Lia');const p=a.missao.paradas.find(x=>x.id===${js(p0.id)});Object.assign(p,{bioma:'gelo',x:${lugar.x},y:${lugar.y},n:${lugar.n}});localStorage.setItem('terra-kids-jogo-v1',JSON.stringify(g));return true})()`);
  await b.navigate(`${appUrl}?m=2#kids`);
  await jogo.esperarMapa();
  passo("mapa aberto");
  const parada = (await jogo.sessaoDe("Lia")).missao.paradas.find((x) => x.id === p0.id);
  assert.equal(parada.bioma, "gelo");

  // longe: o ponto da parada está debaixo da névoa fechada
  await jogo.irPara("gelo", entrada.x, entrada.y);
  await b.waitFor(`window.__terraKids.cena==='gelo'&&window.__terraKids.iris===1&&Array.isArray(window.__terraKids.paradasDesenhadas)`, 30000);
  passo("no gelo");
  assert.equal(await b.evaluate(`window.__terraKids.nevoaEm('gelo',${parada.x},${parada.y})`), 0, "ainda não visto");
  await b.waitFor("window.__terraKids.paradasDesenhadas!==null", 5000);
  assert.ok(!(await desenhadas()).includes(parada.id), `a marca da parada debaixo da névoa fechada não pode ser desenhada (desenhadas: ${JSON.stringify(await desenhadas())})`);

  // perto (sem entrar: fora do raio da parada): a névoa abre em volta e a marca aparece
  const raio = (await jogo.sessaoDe("Lia")).treino.nevoa;
  const lado = Math.max(30, Math.floor(raio * 0.4)) * (parada.x > 836 ? -1 : 1);
  await jogo.irPara("gelo", parada.x + lado, parada.y);
  await b.waitFor(`window.__terraKids.nevoaEm('gelo',${parada.x},${parada.y})>=128`, 15000);
  await b.waitFor(`(window.__terraKids.paradasDesenhadas||[]).includes(${js(parada.id)})`, 15000);
});
