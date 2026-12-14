// Portão 4 (Etapa 8): backup pela interface.
// A) restaura backup-antigo-demo.rpgterra no site ANTIGO e no NOVO (navegadores limpos) e compara as contagens;
// B) no site novo, gera um backup (formato novo), restaura num navegador limpo e compara de novo.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/(\w:)/, "$1").replace(/\/$/, ""); // raiz do repositório
const S = process.env.TERRA_RODADA_DIR || process.cwd(); // pasta de trabalho (sites/, cap/, portao*/)
const { connectBrowser, delay, stopProcess } = await import(pathToFileURL(`${REPO}/tests/helpers/browser.mjs`).href);
const BACKUP_ANTIGO = path.resolve(`${REPO}/docs/renomeacao/backup-antigo-demo.rpgterra`);
const SENHA_ANTIGA = "senha-teste-demo-2026";
const SENHA_NOVA = "senha-portao4-demo-2026";
const FRASE = "RESTAURAR RPG TERRA";
const saida = [];
const log = (l) => { console.log(l); saida.push(l); };

const servir = async (site, porta) => {
  const p = spawn(process.execPath, [`${S}/servidor.mjs`, `${S}/sites/${site}`, String(porta)], { stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${porta}/Plataforma-de-treinos/`)).ok) return p; } catch {} await delay(100); }
  throw new Error("servidor não subiu");
};

function ferramentas(b) {
  const js = (c) => b.evaluate(c);
  const clicar = async (expr, d) => { await b.waitFor(`(()=>{const el=${expr};return !!el&&!el.disabled;})()`, 20000).catch(() => { throw new Error(`não achei (ou desabilitado): ${d}`); }); await js(`(()=>{const el=${expr};el.scrollIntoView({block:"center"});el.click();})()`); await delay(400); };
  const porTexto = (sel, t) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(el=>el.textContent.replace(/\\s+/g," ").trim().startsWith(${JSON.stringify(t)}))`;
  const digitar = (expr, valor) => js(`(()=>{const i=${expr};const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify(valor)});i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const marcar = (expr) => js(`(()=>{const i=${expr};if(!i.checked)i.click();})()`);
  return { js, clicar, porTexto, digitar, marcar };
}

async function abrirSeguranca(b, base) {
  const { clicar, porTexto } = ferramentas(b);
  await b.navigate(new URL("?area=treinador&papel=guild-master", base).href);
  await b.waitFor("document.querySelector('.keypad')!==null", 30000);
  for (let i = 0; i < 4; i++) await clicar(porTexto(".keypad button", "0"), "0");
  await b.waitFor("document.querySelector('.admin-tabs')!==null", 30000);
  await clicar(porTexto(".admin-tabs button", "Segurança dos dados"), "aba Segurança");
  await b.waitFor("document.querySelector('.data-security-file-input')!==null", 15000);
}

async function restaurar(b, base, arquivo, senha, pastaDownload) {
  const { js, clicar, digitar, marcar } = ferramentas(b);
  await b.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: pastaDownload });
  await abrirSeguranca(b, base);
  const { root } = await b.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await b.send("DOM.querySelector", { nodeId: root.nodeId, selector: ".data-security-file-input" });
  await b.send("DOM.setFileInputFiles", { nodeId, files: [arquivo] });
  await delay(500);
  await digitar("document.querySelector('.backup-verification .data-security-passwords input')", senha);
  await clicar("document.querySelector('.backup-verification .backup-verification-actions button.primary')", "Verificar backup");
  await b.waitFor("document.body.innerText.includes('Backup válido')", 60000);
  await digitar("document.querySelector('.backup-restoration input.data-security-restoration-input')", senha);
  await clicar("document.querySelector('.backup-restoration button.primary')", "Iniciar restauração segura");
  await b.waitFor("document.querySelector('.restoration-danger')!==null", 60000);
  await marcar("document.querySelectorAll('.restoration-danger input[type=checkbox]')[0]");
  await digitar("document.querySelector('.restoration-danger input[type=text]')", FRASE);
  await marcar("document.querySelectorAll('.restoration-danger input[type=checkbox]')[1]");
  await delay(300);
  await clicar("document.querySelector('.restoration-danger button.remove-button')", "Substituir todos os dados");
  // o app vai para "/" depois de restaurar (achado pré-existente: ignora o subcaminho do Pages); a pessoa reabre o site
  // fim da restauração: o app ora volta ao site com "Restauração concluída e verificada", ora vai para "/" (fora do
  // subcaminho do Pages; achado pré-existente). Neste caso a pessoa reabre o site, e a mensagem aparece lá.
  let fim = "";
  for (let i = 0; i < 360; i++) {
    const st = await js("JSON.stringify({raiz:location.pathname==='/',ok:document.body.innerText.includes('Restauração concluída e verificada')})").catch(() => "{}");
    if (/"ok":true/.test(st)) { fim = fim || "no site"; break; }
    if (/"raiz":true/.test(st)) { fim = "em / (fora do site)"; await b.navigate(base); }
    await delay(500);
  }
  if (!fim) throw new Error("restauração não terminou em 180 s");
  log(`   [fim da restauração em ${base}: ${fim}]`);

  await delay(1000);
  return js("JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))").then(JSON.parse);
}

async function gerar(b, base, senha, pastaDownload) {
  const { clicar, digitar } = ferramentas(b);
  await b.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: pastaDownload });
  await abrirSeguranca(b, base);
  await digitar("document.querySelectorAll('.data-security-card .data-security-passwords input')[0]", senha);
  await digitar("document.querySelectorAll('.data-security-card .data-security-passwords input')[1]", senha);
  await ferramentas(b).js("(()=>{window.__blobs=[];const o=URL.createObjectURL.bind(URL);URL.createObjectURL=(x)=>{window.__blobs.push(x);return o(x);};})()");
  await clicar("[...document.querySelectorAll('.data-security-card button.primary')].find(el=>el.textContent.includes('Gerar backup seguro'))", "Gerar backup seguro");
  await b.waitFor("document.body.innerText.includes('Backup gerado com sucesso')", 90000);
  const { js } = ferramentas(b);
  const nome = await js("[...document.querySelectorAll('.data-security-result dt')].find(d=>d.textContent==='Arquivo')?.nextElementSibling?.textContent");
  const b64 = await js("(async()=>{const x=window.__blobs.at(-1);const u=new Uint8Array(await x.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s);})()");
  const destino = path.join(pastaDownload, nome);
  writeFileSync(destino, Buffer.from(b64, "base64"));
  return destino;
  throw new Error("download do backup não apareceu");
}

const ALVOS = [
  ["praticantes", "rpg-terra-practitioners", "terra-alunos"],
  ["treinos", "rpg-terra-workout-library", "terra-biblioteca-treinos"],
  ["exercícios", "rpg-terra-exercise-catalog", "terra-exercicios-catalogo"],
  ["histórico (praticantes)", "rpg-terra-workout-history", "terra-historico-treinos"],
  ["cargas", "rpg-terra-exercise-loads", "terra-exercicios-cargas"],
  ["planos de ciclo", "rpg-terra-cycle-plans", "terra-planos-ciclo"],
  ["inventário de conquistas", "rpg-terra-achievement-inventory-v1", "terra-conquistas-inventario-v1"],
  ["frequência", "rpg-terra-training-log", "terra-registro-frequencia"],
];
const contar = (dados, chave) => { const v = dados[chave]; if (v === undefined) return "ausente"; try { const j = JSON.parse(v); return Array.isArray(j) ? j.length : j && typeof j === "object" ? Object.keys(j).length : 1; } catch { return "?"; } };
const registros = (dados, chave) => { try { return Object.values(JSON.parse(dados[chave] || "{}")).reduce((n, l) => n + (Array.isArray(l) ? l.length : 0), 0); } catch { return "?"; } };

const dl = (n) => { const d = `${S}/portao4/download-${n}`; mkdirSync(d, { recursive: true }); return d; };
const servA = await servir("antigo", 4321), servN = await servir("novo", 4322);
const BA = "http://127.0.0.1:4321/Plataforma-de-treinos/", BN = "http://127.0.0.1:4322/Plataforma-de-treinos/";
try {
  // A) backup antigo no site antigo e no novo
  let b = await connectBrowser("terra-p4a-");
  const noAntigo = await restaurar(b, BA, BACKUP_ANTIGO, SENHA_ANTIGA, dl("a")).finally(() => b.close());
  b = await connectBrowser("terra-p4b-");
  const noNovo = await restaurar(b, BN, BACKUP_ANTIGO, SENHA_ANTIGA, dl("b"));
  // B usa ESTE navegador (com o backup antigo restaurado) para gerar o backup novo
  const arquivoNovo = await gerar(b, BN, SENHA_NOVA, dl("c")).finally(() => b.close());
  log("A) backup-antigo-demo.rpgterra restaurado pela interface:");
  log("   item | site antigo | site novo");
  let okA = true;
  for (const [nome, antiga, nova] of ALVOS) { const x = contar(noAntigo, antiga), y = contar(noNovo, nova); if (x !== y) okA = false; log(`   ${nome} | ${x} | ${y}`); }
  const ra = registros(noAntigo, "rpg-terra-workout-history"), rn = registros(noNovo, "terra-historico-treinos"); if (ra !== rn) okA = false;
  log(`   registros de treino | ${ra} | ${rn}`);
  log(`   conteúdo idêntico chave a chave (antiga x nova): ${ALVOS.filter(([, a, n]) => noAntigo[a] === noNovo[n]).length}/${ALVOS.length}`);
  log(`   chaves rpg-terra-* gravadas pelo site novo: ${Object.keys(noNovo).filter(k => k.startsWith("rpg-terra")).length}`);
  log(`   A) ${okA ? "CONTAGENS IGUAIS" : "CONTAGENS DIFERENTES"}`);

  // B) backup novo gerado pelo site novo, restaurado num navegador limpo
  log(`B) backup gerado pelo site novo (no navegador com o backup antigo restaurado): ${path.basename(arquivoNovo)} (${statSync(arquivoNovo).size} bytes)`);
  b = await connectBrowser("terra-p4d-");
  const deNovo = await restaurar(b, BN, arquivoNovo, SENHA_NOVA, dl("d")).finally(() => b.close());
  let okB = true;
  for (const [nome, , nova] of ALVOS) { const x = contar(noNovo, nova), y = contar(deNovo, nova); if (x !== y) okB = false; log(`   ${nome} | ${x} | ${y}`); }
  const rd = registros(deNovo, "terra-historico-treinos"); if (rd !== rn) okB = false;
  log(`   registros de treino | ${rn} | ${rd}`);
  log(`   conteúdo idêntico chave a chave: ${ALVOS.filter(([, , n]) => noNovo[n] === deNovo[n]).length}/${ALVOS.length}`);
  log(`   B) ${okB ? "CONTAGENS IGUAIS" : "CONTAGENS DIFERENTES"}`);
} finally {
  writeFileSync(`${S}/portao4/resultado.txt`, saida.join("\n") + "\n");
  await stopProcess(servA); await stopProcess(servN);
}
