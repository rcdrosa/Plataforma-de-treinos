// Captura das telas (Etapa 8, portão 2): mesmo roteiro da Etapa 0, em um site estático servido localmente.
// Uso: node captura.mjs <url base, ex. http://127.0.0.1:4173/Plataforma-de-treinos/> <pasta de saída> <largura 1440|390>
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/(\w:)/, "$1").replace(/\/$/, ""); // raiz do repositório
const { connectBrowser, delay } = await import(pathToFileURL(`${REPO}/tests/helpers/browser.mjs`).href);

const [base, saida, larguraTexto] = process.argv.slice(2);
const largura = Number(larguraTexto);
const alturaBase = largura >= 1000 ? 900 : 844;
mkdirSync(saida, { recursive: true });
const log = (linha) => { console.log(linha); appendFileSync(path.join(saida, "log-captura.txt"), `${linha}\n`); };

const b = await connectBrowser("terra-captura-");
const js = (codigo) => b.evaluate(codigo);
const metricas = (altura) => b.send("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: 1, mobile: largura < 1000 });
const clicar = async (expr, descricao) => {
  await b.waitFor(`(()=>{const el=${expr};return !!el;})()`, 15000).catch(() => { throw new Error(`não achei: ${descricao}`); });
  await js(`(()=>{const el=${expr};el.scrollIntoView({block:"center"});el.click();})()`);
  await delay(400);
};
const porTexto = (seletor, texto) => `[...document.querySelectorAll(${JSON.stringify(seletor)})].find(el=>el.textContent.replace(/\\s+/g," ").trim().startsWith(${JSON.stringify(texto)}))`;
const digitarPin = async () => { for (let i = 0; i < 4; i++) await clicar(porTexto(".keypad button", "0"), "tecla 0"); };

async function capturar(nome) {
  await delay(1200); // animações de entrada
  await js("window.scrollTo(0,0)");
  await js("document.activeElement&&document.activeElement.blur&&document.activeElement.blur()");
  const texto = await js("document.body.innerText");
  const altura = Math.max(alturaBase, await js("Math.ceil(Math.max(document.documentElement.scrollHeight,document.body.scrollHeight))"));
  await metricas(altura);
  await delay(500);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await metricas(alturaBase);
  writeFileSync(path.join(saida, `${nome}-${largura}.txt`), texto);
  writeFileSync(path.join(saida, `${nome}-${largura}.png`), Buffer.from(data, "base64"));
  log(`ok ${nome}-${largura} ${altura}px`);
}

try {
  await metricas(alturaBase);
  await b.navigate(base);
  await b.waitFor("document.querySelector('.student-card')!==null", 30000);
  await capturar("01-selecao-perfil");

  // o cartão abre o perfil numa aba nova (window.open): aqui segue o mesmo endereço na mesma aba
  await js("window.open=(u)=>{location.assign(u);return null;}");
  await clicar(porTexto(".student-card", "Ana"), "cartão Ana");
  await delay(1500);
  log(`url do perfil: ${await js("location.pathname+location.search")}`);
  await b.waitFor("document.querySelector('.keypad')!==null");
  await capturar("02-pin-aluno");

  await digitarPin();
  await b.waitFor("document.querySelector('.profile-tabs')!==null");
  await capturar("03-aluno-perfil");

  await clicar(porTexto(".profile-tabs button", "Treino de hoje"), "aba Treino de hoje");
  await capturar("04-aluno-treino-de-hoje");

  await clicar(porTexto(".profile-tabs button", "Registro de treinos"), "aba Registro");
  await capturar("05-aluno-registros");

  await clicar(porTexto(".profile-tabs button", "Galeria de conquistas"), "aba Galeria");
  await capturar("06-aluno-conquistas");

  await clicar(porTexto(".profile-tabs button", "Treino de hoje"), "aba Treino de hoje");
  await clicar("[...document.querySelectorAll('button')].filter(el=>el.textContent.includes('Concluir bloco'))[1]", "concluir bloco 2");
  await clicar(porTexto("button", "Finalizar treino"), "Finalizar treino");
  await b.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
  await capturar("07-janela-concluir-treino");

  await clicar("document.querySelector('.workout-completion-confirmation button.primary')", "confirmar conclusão");
  await b.waitFor("document.querySelector('.complete-screen')!==null", 30000);
  await capturar("08-treino-concluido");

  // Mestre: o link antigo ?papel=guild-master (no app novo ele vira /entrar/administrador)
  await b.navigate(new URL("?area=treinador&papel=guild-master", base).href);
  await delay(1500);
  log(`url do Mestre: ${await js("location.pathname+location.search")}`);
  await b.waitFor("document.querySelector('.keypad')!==null", 30000);
  await capturar("10-treinador-pin");
  await digitarPin();
  await b.waitFor("document.querySelector('.admin-tabs')!==null", 30000);
  const abas = [["11-treinador-exercicios", "Exercícios"], ["12-treinador-treinos", "Treinos"], ["13-treinador-acompanhamento", "Acompanhamento"], ["14-treinador-professores", "Professores"], ["15-treinador-praticantes", "Praticantes"], ["16-treinador-conquistas", "Conquistas"], ["17-treinador-avatares", "Avatares"], ["18-treinador-seguranca", "Segurança dos dados"]];
  for (const [nome, rotulo] of abas) {
    await clicar(porTexto(".admin-tabs button", rotulo), `aba ${rotulo}`);
    await capturar(nome);
  }
  await clicar(porTexto(".data-security-card button", "Saiba mais"), "Saiba mais");
  await capturar("20-janela-ajuda-backup");

  await b.navigate(new URL("?area=criador-treino&papel=guild-master&retorno-aba=treinos", base).href);
  await b.waitFor("document.body.innerText.includes('Fechar criador')||document.querySelector('.keypad')!==null", 30000);
  if (await js("document.querySelector('.keypad')!==null")) { await digitarPin(); await b.waitFor("document.body.innerText.includes('Fechar criador')", 30000); }
  await capturar("19-criador-treino");
  log(`url final: ${await js("location.pathname+location.search")}`);
} finally {
  await b.close();
}
