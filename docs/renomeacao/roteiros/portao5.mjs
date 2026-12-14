// Portão 5 (Etapa 8): rotas no build do Pages servido localmente (o servidor imita o GitHub Pages: caminho
// desconhecido -> 404.html). Cada endereço é aberto direto (equivale a colar o link ou apertar F5).
// Uso: node portao5.mjs <url base do site novo> <url base do site antigo>
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const REPO = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/(\w:)/, "$1").replace(/\/$/, ""); // raiz do repositório
const S = process.env.TERRA_RODADA_DIR || process.cwd(); // pasta de trabalho (sites/, cap/, portao*/)
const { connectBrowser, delay } = await import(pathToFileURL(`${REPO}/tests/helpers/browser.mjs`).href);
const [NOVO, ANTIGO] = process.argv.slice(2);
const linhas = [];
let falhas = 0;
const log = (l) => { console.log(l); linhas.push(l); };

const b = await connectBrowser("terra-portao5-");
const js = (c) => b.evaluate(c);
const porTexto = (sel, t) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(el=>el.textContent.replace(/\\s+/g," ").trim().startsWith(${JSON.stringify(t)}))`;
const clicar = async (expr) => { await b.waitFor(`!!(${expr})`, 15000); await js(`(${expr}).click()`); await delay(400); };
const pin = async () => { for (let i = 0; i < 4; i++) await clicar(porTexto(".keypad button", "0")); await delay(1200); };
const estado = () => js(`JSON.stringify({
  url: location.pathname.replace(/^\\/Plataforma-de-treinos/,"")+location.search,
  tela: document.querySelector('.keypad')?'PIN':document.querySelector('.student-card')?'seleção de perfil':document.querySelector('.admin-tabs')?'painel do treinador':document.querySelector('.profile-tabs')?'tela do aluno':document.body.innerText.includes('Fechar criador')?'criador de treino':document.querySelector('.access-denied')?'aviso: '+(document.querySelector('.access-denied h1')?.textContent||document.querySelector('.access-denied .eyebrow')?.textContent):'outra: '+document.body.innerText.slice(0,60),
  aba: (document.querySelector('.admin-tabs button.active')||document.querySelector('.profile-tabs [aria-selected=true], .profile-tabs button.active'))?.textContent.replace(/\\d+$/,'').trim()||'',
  titulo: (document.querySelector('.keypad')?document.body.innerText.split('\\n').filter(Boolean).slice(0,3).join(' / '):'')
})`).then(JSON.parse);

async function limparSessao(base) { await b.navigate(base); await js("sessionStorage.clear()"); }
async function abrir(base, caminho) { await b.navigate(new URL(caminho.replace(/^\//, ""), base).href); await delay(1800); return estado(); }
function conferir(nome, real, esperado) {
  const ok = Object.entries(esperado).every(([k, v]) => v instanceof RegExp ? v.test(real[k]) : k === "aba" ? String(real[k]).startsWith(v) : real[k] === v);
  if (!ok) falhas++;
  log(`${ok ? "ok  " : "FALHOU"} ${nome} -> ${real.url} | ${real.tela}${real.aba ? ` | aba: ${real.aba}` : ""}${real.titulo ? ` | ${real.titulo}` : ""}`);
}

try {
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  log("== Rotas novas, abertas direto (F5) ==");
  conferir("/", await abrir(NOVO, "/"), { tela: "seleção de perfil", url: "/" });
  for (const [sub, aba] of [["", "Perfil"], ["/perfil", "Perfil"], ["/treino-de-hoje", "Treino de hoje"], ["/registros", "Registro de treinos"], ["/conquistas", "Galeria de conquistas"]]) {
    const r = await abrir(NOVO, `/aluno/practitioner-ana${sub}`);
    conferir(`/aluno/practitioner-ana${sub} (PIN)`, r, { tela: "PIN", url: `/aluno/practitioner-ana${sub}` });
    await pin();
    conferir(`   depois do PIN`, await estado(), { tela: "tela do aluno", aba });
  }
  await b.navigate(new URL(`aluno/practitioner-ana/registros`, NOVO).href); await delay(1500); await pin();
  await b.send("Page.reload"); await delay(2500);
  conferir("F5 em /aluno/practitioner-ana/registros já dentro", await estado(), { url: "/aluno/practitioner-ana/registros", tela: /PIN|tela do aluno/ });

  conferir("/entrar/administrador", await abrir(NOVO, "/entrar/administrador"), { tela: "PIN", titulo: /Mestre da Guilda/ });
  conferir("/entrar/treinador/counselor-initial", await abrir(NOVO, "/entrar/treinador/counselor-initial"), { tela: "PIN", titulo: /Conselheir/ });
  const abas = [["", "Acompanhamento"], ["/acompanhamento", "Acompanhamento"], ["/treinos", "Treinos"], ["/exercicios", "Exercícios"], ["/treinadores", "Professores"], ["/alunos", "Praticantes"], ["/conquistas", "Conquistas"], ["/avatares", "Avatares"], ["/seguranca-dados", "Segurança dos dados"]];
  for (const [sub, aba] of abas) {
    const r = await abrir(NOVO, `/treinador${sub}?perfil=administrador`);
    if (r.tela === "PIN") await pin();
    conferir(`/treinador${sub}?perfil=administrador`, await estado(), { tela: "painel do treinador", aba, url: `/treinador${sub}?perfil=administrador` });
  }
  await b.send("Page.reload"); await delay(2500);
  const f5 = await estado(); if (f5.tela === "PIN") await pin();
  conferir("F5 em /treinador/seguranca-dados já dentro", await estado(), { tela: "painel do treinador", aba: "Segurança dos dados", url: "/treinador/seguranca-dados?perfil=administrador" });
  let r = await abrir(NOVO, "/treinador/treinos/novo?perfil=administrador"); if (r.tela === "PIN") await pin();
  conferir("/treinador/treinos/novo", await estado(), { tela: "criador de treino" });
  r = await abrir(NOVO, "/treinador/treinos/workout-forja/editar?perfil=administrador"); if (r.tela === "PIN") await pin(); await delay(1500);
  const editar = await js("document.body.innerText.includes('Editar treino')");
  conferir(`/treinador/treinos/workout-forja/editar (Editar treino: ${editar})`, await estado(), { tela: "criador de treino" });
  if (!editar) falhas++;
  r = await abrir(NOVO, "/treinador/alunos/practitioner-ana/consulta?chave=sem-concessao"); if (r.tela === "PIN") await pin();
  conferir("/treinador/alunos/practitioner-ana/consulta (sem a janela do Calendário)", await estado(), { tela: /aviso/ });
  await clicar(porTexto(".access-denied button", "Voltar"));
  await delay(1500); r = await estado();
  conferir("   'Voltar ao Acompanhamento' (corrigido nesta rodada)", r, { url: "/entrar/administrador" });
  conferir("/administracao (reservada)", await abrir(NOVO, "/administracao"), { tela: "seleção de perfil", url: "/" });
  conferir("/qualquer-coisa (inválida)", await abrir(NOVO, "/qualquer-coisa/x"), { tela: "seleção de perfil", url: "/" });
  conferir("/treinador/nao-existe (inválida)", await abrir(NOVO, "/treinador/nao-existe"), { tela: "seleção de perfil", url: "/" });
  r = await abrir(NOVO, "/entrar/treinador/inexistente"); await delay(800);
  conferir("/entrar/treinador/inexistente", await estado(), { tela: /aviso: Perfil administrativo não encontrado/ });
  await clicar(porTexto(".access-denied button", "Voltar")); await delay(1500);
  conferir("   'Voltar' do acesso inválido (corrigido nesta rodada)", await estado(), { tela: "seleção de perfil", url: "/" });

  log("");
  log("== Links antigos: o site novo abre o mesmo destino que o site antigo e troca o endereço ==");
  const antigos = [
    ["?papel=guild-master", "/entrar/administrador"],
    ["?papel=counselor&perfil-admin=counselor-initial", "/entrar/treinador/counselor-initial"],
    ["?area=treinador", "/treinador"],
    ["?area=treinador&papel=guild-master&aba=treinos&nivel=lendario", "/treinador/treinos?perfil=administrador&nivel=avancado"],
    ["?area=criador-treino&papel=guild-master&retorno-aba=treinos", "/treinador/treinos/novo?perfil=administrador"],
    ["?area=criador-treino&papel=guild-master&treino=workout-forja&retorno-aba=treinos&retorno-nivel=escudeiro", "/treinador/treinos/workout-forja/editar?perfil=administrador&retorno-nivel=iniciante"],
    ["?perfil=practitioner-ana", "/aluno/practitioner-ana"],
    ["?perfil=practitioner-ana&registro=r-inexistente", "/aluno/practitioner-ana/registros?registro=r-inexistente"],
    ["?praticante=Ana", "/aluno?nome=Ana"],
    ["?papel=guild-master&consulta-perfil=practitioner-ana&consulta-chave=n1", "/treinador/alunos/practitioner-ana/consulta?chave=n1"],
  ];
  for (const [link, destino] of antigos) {
    await limparSessao(ANTIGO); await limparSessao(NOVO);
    const velho = await abrir(ANTIGO, `/${link}`); if (velho.tela === "PIN") await pin(); const velhoDepois = await estado();
    const novo = await abrir(NOVO, `/${link}`); const novoUrl = novo.url; if (novo.tela === "PIN") await pin(); const novoDepois = await estado();
    const mesmo = velho.tela === novo.tela && velhoDepois.tela === novoDepois.tela && velhoDepois.aba === novoDepois.aba;
    const ok = mesmo && novoUrl === destino;
    if (!ok) falhas++;
    log(`${ok ? "ok  " : "FALHOU"} ${link} -> ${novoUrl} | antigo: ${velho.tela} > ${velhoDepois.tela}${velhoDepois.aba ? ` (${velhoDepois.aba})` : ""} | novo: ${novo.tela} > ${novoDepois.tela}${novoDepois.aba ? ` (${novoDepois.aba})` : ""}`);
  }
  log("");
  log(`falhas: ${falhas}`);
} finally {
  writeFileSync(`${S}/portao5-resultado.txt`, linhas.join("\n") + "\n");
  await b.close();
}
