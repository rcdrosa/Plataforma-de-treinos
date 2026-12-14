// Portão 3 (Etapa 8): migração com dados no navegador. Mesmo perfil do Chrome e MESMO endereço:
// fase 1 o servidor entrega o site ANTIGO (main) e geramos dados (treino concluído + carga);
// fase 2 o servidor passa a entregar o site NOVO e conferimos que tudo aparece igual e que as chaves antigas ficaram.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const REPO = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/(\w:)/, "$1").replace(/\/$/, ""); // raiz do repositório
const S = process.env.TERRA_RODADA_DIR || process.cwd(); // pasta de trabalho (sites/, cap/, portao*/)
const { connectBrowser, delay, stopProcess } = await import(pathToFileURL(`${REPO}/tests/helpers/browser.mjs`).href);
const { MAPA_CHAVES } = await import(pathToFileURL(`${REPO}/src/compartilhado/armazenamento/mapa-legado.mjs`).href).catch(() => ({}));

const PORTA = 4310, BASE = `http://127.0.0.1:${PORTA}/Plataforma-de-treinos/`;
const saida = [];
const log = (l) => { console.log(l); saida.push(l); };
const servir = async (site) => {
  const p = spawn(process.execPath, [`${S}/servidor.mjs`, `${S}/sites/${site}`, String(PORTA)], { stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) return p; } catch {} await delay(100); }
  throw new Error("servidor não subiu");
};

const b = await connectBrowser("terra-portao3-");
const js = (c) => b.evaluate(c);
const clicar = async (expr, d) => { await b.waitFor(`(()=>{const el=${expr};return !!el;})()`, 15000).catch(() => { throw new Error(`não achei: ${d}`); }); await js(`(()=>{const el=${expr};el.scrollIntoView({block:"center"});el.click();})()`); await delay(400); };
const porTexto = (sel, t) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(el=>el.textContent.replace(/\\s+/g," ").trim().startsWith(${JSON.stringify(t)}))`;
const pin = async () => { for (let i = 0; i < 4; i++) await clicar(porTexto(".keypad button", "0"), "0"); };
const tudo = () => js("JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))").then(JSON.parse);
const textoDe = async () => { await delay(1200); return js("document.body.innerText"); };

// roteiro de leitura (igual nas duas fases): textos das telas que mostram os dados
async function lerTelas(prefixo) {
  const t = {};
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await b.navigate(BASE); await b.waitFor("document.querySelector('.student-card')!==null", 30000);
  t.selecao = await textoDe();
  await b.navigate(new URL("?perfil=practitioner-ana", BASE).href); await b.waitFor("document.querySelector('.keypad')!==null", 30000); await pin();
  await b.waitFor("document.querySelector('.profile-tabs')!==null");
  t.perfilAna = await textoDe();
  await clicar(porTexto(".profile-tabs button", "Registro de treinos"), "registro"); t.registrosAna = await textoDe();
  await clicar(porTexto(".profile-tabs button", "Galeria de conquistas"), "galeria"); t.conquistasAna = await textoDe();
  await b.navigate(new URL("?area=treinador&papel=guild-master", BASE).href); await b.waitFor("document.querySelector('.keypad')!==null", 30000); await pin();
  await b.waitFor("document.querySelector('.admin-tabs')!==null", 30000);
  for (const [n, r] of [["acompanhamento", "Acompanhamento"], ["treinos", "Treinos"], ["exercicios", "Exercícios"], ["conquistas", "Conquistas"], ["avatares", "Avatares"], ["praticantes", "Praticantes"], ["professores", "Professores"]]) { await clicar(porTexto(".admin-tabs button", r), r); t[n] = await textoDe(); }
  for (const [n, v] of Object.entries(t)) writeFileSync(`${S}/portao3/${prefixo}-${n}.txt`, v);
  return t;
}

let servidor;
try {
  // ---------- fase 1: site antigo ----------
  servidor = await servir("antigo");
  await b.navigate(BASE); await b.waitFor("document.querySelector('.student-card')!==null", 30000);
  await b.navigate(new URL("?perfil=practitioner-ana", BASE).href); await b.waitFor("document.querySelector('.keypad')!==null", 30000); await pin();
  await b.waitFor("document.querySelector('.profile-tabs')!==null");
  await clicar(porTexto(".profile-tabs button", "Treino de hoje"), "treino de hoje");
  // carga no 2º exercício do bloco 2 (Levantamento terra): 42,5
  await clicar("[...document.querySelectorAll('button')].filter(el=>/Registrar carga/.test(el.getAttribute('aria-label')||''))[2]", "registrar carga");
  await js(`(()=>{const i=document.querySelector('.load-input input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,'42.5');i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await delay(300);
  await clicar("document.querySelector('.load-input button[type=submit]')", "salvar carga");
  await clicar("[...document.querySelectorAll('button')].filter(el=>el.textContent.includes('Concluir bloco'))[1]", "concluir bloco 2");
  await clicar(porTexto("button", "Finalizar treino"), "finalizar");
  await clicar("document.querySelector('.workout-completion-confirmation button.primary')", "confirmar");
  await b.waitFor("document.querySelector('.complete-screen')!==null", 30000);
  await delay(1500);
  const antesTelas = await lerTelas("antigo");
  const antes = await tudo();
  const antigas = Object.keys(antes).filter(k => k.startsWith("rpg-terra"));
  log(`fase 1 (site antigo): ${Object.keys(antes).length} chaves no navegador, ${antigas.length} com prefixo rpg-terra, ${Object.keys(antes).filter(k => k.startsWith("terra-")).length} com prefixo terra-`);
  const contar = (dados, chave) => { try { const v = JSON.parse(dados[chave] ?? "null"); return Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : v === null ? "ausente" : 1; } catch { return "?"; } };
  for (const k of ["rpg-terra-practitioners", "rpg-terra-workout-library", "rpg-terra-exercise-catalog", "rpg-terra-workout-history", "rpg-terra-exercise-loads", "rpg-terra-cycle-plans", "rpg-terra-achievement-inventory-v1", "rpg-terra-training-log"]) log(`  ${k}: ${contar(antes, k)}`);

  // ---------- fase 2: site novo, mesmo navegador e endereço ----------
  await stopProcess(servidor);
  servidor = await servir("novo");
  await b.navigate(BASE); await b.waitFor("document.querySelector('.student-card')!==null", 30000);
  await delay(1500);
  const depois = await tudo();
  const intactas = antigas.filter(k => depois[k] === antes[k]);
  log(`fase 2 (site novo): chaves antigas intactas ${intactas.length}/${antigas.length}`);
  const marca = depois["terra-migracao-v1"];
  log(`marca terra-migracao-v1: ${marca}`);
  const novas = Object.keys(depois).filter(k => k.startsWith("terra-"));
  log(`chaves terra-*: ${novas.length}`);
  const mapa = MAPA_CHAVES || {};
  let iguais = 0, total = 0;
  for (const antiga of antigas) {
    const nova = mapa[antiga];
    if (!nova) { log(`  sem nome novo no mapa: ${antiga}`); continue; }
    total++;
    if (depois[nova] === antes[antiga]) iguais++; else log(`  ${antiga} -> ${nova}: conteúdo ${depois[nova] === undefined ? "AUSENTE" : "diferente (ver se é tradução por dentro)"}`);
  }
  log(`cópias com conteúdo idêntico ao da chave antiga: ${iguais}/${total}`);
  for (const k of ["terra-alunos", "terra-biblioteca-treinos", "terra-exercicios-catalogo", "terra-historico-treinos", "terra-exercicios-cargas", "terra-planos-ciclo", "terra-conquistas-inventario-v1", "terra-registro-treinos"]) log(`  ${k}: ${contar(depois, k)}`);
  const depoisTelas = await lerTelas("novo");
  for (const n of Object.keys(antesTelas)) log(`tela ${n}: texto ${antesTelas[n].replace(/\r\n/g, "\n") === depoisTelas[n].replace(/\r\n/g, "\n") ? "IGUAL" : "DIFERENTE"}`);
  const final = await tudo();
  log(`ao fim: chaves antigas ainda intactas ${antigas.filter(k => final[k] === antes[k]).length}/${antigas.length}`);
  const ana = JSON.parse(final["terra-alunos"] || "[]").find(p => p.id === "practitioner-ana");
  log(`PIN e avatar da Ana preservados: pin=${ana?.pin === JSON.parse(antes["rpg-terra-practitioners"]).find(p => p.id === "practitioner-ana")?.pin}, avatar=${JSON.stringify(ana?.avatarGender)}`);
  log(`carga 42,5 presente nas cargas novas: ${/42\.5/.test(final["terra-exercicios-cargas"] || "")}`);
} finally {
  writeFileSync(`${S}/portao3/resultado.txt`, saida.join("\n") + "\n");
  await b.close();
  await stopProcess(servidor);
}
