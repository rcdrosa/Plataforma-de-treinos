import assert from "node:assert/strict";
import test from "node:test";
import { ABAS_TREINADOR, canonicalizarEndereco, enderecoCanonico, escreverRota, lerRota } from "../src/app/rotas.mjs";

const BASE = "/Plataforma-de-treinos";
const interno = (pathname, search = "", base = "") => Object.fromEntries(lerRota(pathname, search, base));

// Cada link antigo: [endereço antigo (consulta na raiz), endereço novo esperado, parâmetros internos esperados]
const LINKS_ANTIGOS = [
  ["?papel=guild-master", "/entrar/administrador", { papel: "guild-master" }],
  ["?papel=counselor&perfil-admin=counselor-baxo", "/entrar/treinador/counselor-baxo", { papel: "counselor", "perfil-admin": "counselor-baxo" }],
  ["?area=treinador", "/treinador", { area: "treinador" }],
  ["?area=treinador&papel=guild-master", "/treinador?perfil=administrador", { area: "treinador", papel: "guild-master" }],
  ["?area=treinador&papel=counselor&perfil-admin=counselor-baxo&aba=treinos", "/treinador/treinos?perfil=counselor-baxo", { area: "treinador", papel: "counselor", "perfil-admin": "counselor-baxo", aba: "treinos" }],
  ["?area=treinador&aba=treinos&papel=guild-master&nivel=lendario", "/treinador/treinos?perfil=administrador&nivel=avancado", { area: "treinador", aba: "treinos", papel: "guild-master", nivel: "lendario" }],
  ["?area=criador-treino&papel=guild-master&retorno-aba=treinos", "/treinador/treinos/novo?perfil=administrador", { area: "criador-treino", papel: "guild-master", "retorno-aba": "treinos" }],
  ["?area=criador-treino&papel=counselor&perfil-admin=c1&treino=w-a&retorno-aba=treinos&retorno-nivel=escudeiro", "/treinador/treinos/w-a/editar?perfil=c1&retorno-nivel=iniciante", { area: "criador-treino", papel: "counselor", "perfil-admin": "c1", treino: "w-a", "retorno-aba": "treinos", "retorno-nivel": "escudeiro" }],
  ["?perfil=practitioner-ana", "/aluno/practitioner-ana", { perfil: "practitioner-ana" }],
  ["?perfil=practitioner-ana&registro=r-1", "/aluno/practitioner-ana/registros?registro=r-1", { perfil: "practitioner-ana", registro: "r-1", "aba-aluno": "history" }],
  ["?praticante=Ana", "/aluno?nome=Ana", { praticante: "Ana" }],
  ["?papel=guild-master&consulta-perfil=practitioner-ana&consulta-chave=n1", "/treinador/alunos/practitioner-ana/consulta?chave=n1", { papel: "guild-master", "consulta-perfil": "practitioner-ana", "consulta-chave": "n1" }],
  ["?papel=guild-master&consulta-perfil=p&consulta-chave=n1&consulta-registro=r9", "/treinador/alunos/p/consulta?chave=n1&registro=r9", { papel: "guild-master", "consulta-perfil": "p", "consulta-chave": "n1", "consulta-registro": "r9" }],
];

for (const [antigo, novo, esperado] of LINKS_ANTIGOS) {
  test(`link antigo ${antigo} vai para ${novo} com o mesmo destino`, () => {
    assert.equal(enderecoCanonico("/", antigo), novo);
    const lido = interno(novo.split("?")[0], novo.includes("?") ? `?${novo.split("?")[1]}` : "");
    // "aba-aluno" é derivado do caminho /registros; o resto é idêntico ao link antigo
    assert.deepEqual(lido, esperado);
    assert.equal(enderecoCanonico(novo.split("?")[0], novo.includes("?") ? `?${novo.split("?")[1]}` : ""), null, "o endereço novo já é canônico");
  });
}

test("o mesmo vale com o subcaminho do GitHub Pages", () => {
  assert.equal(enderecoCanonico(`${BASE}/`, "?papel=guild-master&area=treinador&aba=treinos", BASE), `${BASE}/treinador/treinos?perfil=administrador`);
  assert.deepEqual(interno(`${BASE}/aluno/ana/conquistas`, "", BASE), { perfil: "ana", "aba-aluno": "achievements" });
  assert.equal(enderecoCanonico(BASE, "", BASE), null, "a raiz sem barra não é reescrita à toa");
  assert.equal(enderecoCanonico(`${BASE}/`, "", BASE), null);
  assert.equal(escreverRota({ perfil: "ana" }, BASE), `${BASE}/aluno/ana`);
});

test("todas as abas do treinador têm caminho e voltam para a mesma aba", () => {
  for (const aba of Object.keys(ABAS_TREINADOR)) {
    const caminho = escreverRota({ area: "treinador", papel: "guild-master", aba });
    assert.equal(caminho, `/treinador/${aba}?perfil=administrador`);
    assert.deepEqual(interno(`/treinador/${aba}`, "?perfil=administrador"), { area: "treinador", papel: "guild-master", aba });
  }
});

test("subcaminhos do aluno viram a aba inicial", () => {
  assert.deepEqual(interno("/aluno/ana/perfil"), { perfil: "ana", "aba-aluno": "profile" });
  assert.deepEqual(interno("/aluno/ana/treino-de-hoje"), { perfil: "ana", "aba-aluno": "training" });
  assert.deepEqual(interno("/aluno/ana/registros"), { perfil: "ana", "aba-aluno": "history" });
  assert.deepEqual(interno("/aluno/ana/conquistas"), { perfil: "ana", "aba-aluno": "achievements" });
});

test("rota desconhecida e /administracao (reservada) caem na seleção de perfil", () => {
  for (const caminho of ["/qualquer", "/administracao", "/treinador/nao-existe", "/aluno/a/b/c/d", "/treinador/treinos/x/apagar", "/entrar/ninguem"]) {
    assert.deepEqual(interno(caminho, "?papel=guild-master"), {}, caminho);
    assert.equal(enderecoCanonico(caminho, ""), "/", caminho);
  }
});

test("parâmetros que não têm lugar no caminho continuam na consulta", () => {
  assert.equal(enderecoCanonico("/", "?perfil=ana&classe=Forjador&nivel=3"), "/aluno/ana?classe=Forjador&nivel=3");
  assert.deepEqual(interno("/aluno/ana", "?classe=Forjador&nivel=3"), { perfil: "ana", classe: "Forjador", nivel: "3" });
  assert.equal(enderecoCanonico("/", "?papel=counselor"), null, "sem o perfil do treinador fica como está (tela de acesso inválido)");
});

test("ids com caracteres especiais vão e voltam", () => {
  const caminho = escreverRota({ perfil: "aluno ç/1" });
  assert.equal(caminho, "/aluno/aluno%20%C3%A7%2F1");
  assert.deepEqual(interno(caminho), { perfil: "aluno ç/1" });
});

test("canonicalizarEndereco troca sem recarregar e mantém o estado e o #", () => {
  const chamadas = [];
  const janela = { location: { pathname: `${BASE}/`, search: "?papel=guild-master", hash: "#x" }, history: { state: { a: 1 }, replaceState: (...args) => chamadas.push(args) } };
  assert.equal(canonicalizarEndereco(janela, BASE), `${BASE}/entrar/administrador`);
  assert.deepEqual(chamadas, [[{ a: 1 }, "", `${BASE}/entrar/administrador#x`]]);
  const parada = { ...janela, location: { pathname: `${BASE}/entrar/administrador`, search: "", hash: "" }, history: { state: null, replaceState: () => assert.fail("não deveria trocar") } };
  assert.equal(canonicalizarEndereco(parada, BASE), null);
});

test("botões de voltar não montam o endereço a partir do caminho atual (com rotas por caminho isso prende na mesma tela)", async () => {
  // antes da Etapa 4 o caminho era sempre "/"; os botões de voltar usam escreverRota com a base do site:
  // e esses destinos são, de fato, o PIN do Mestre e a seleção de perfil (mesmo destino de antes da Etapa 4)
  assert.equal(escreverRota({ papel: "guild-master" }, BASE), `${BASE}/entrar/administrador`);
  assert.deepEqual(interno(`${BASE}/entrar/administrador`, "", BASE), { papel: "guild-master" });
  assert.equal(escreverRota({}, BASE), `${BASE}/`);
  assert.deepEqual(interno(`${BASE}/`, "", BASE), {});
  assert.deepEqual(interno(`${BASE}/treinador/alunos/ana/consulta`, "?papel=guild-master", BASE).hasOwnProperty("consulta-perfil"), true, "o destino antigo prendia na consulta");
});

test("depois de restaurar um backup o app volta ao endereço do site, não à raiz do domínio (no Pages, / fica fora do app)", async () => {
  const { readFile } = await import("node:fs/promises");
  const tela = await readFile(new URL("../src/funcionalidades/backup/componentes/DataSecurityBackup.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(tela, /location\.assign\(\s*["'`]\/["'`]/, "restauração concluída não pode ir para \"/\"");
  assert.doesNotMatch(tela, /location\.assign\(\s*["'`]\/#/, "restauração desfeita não pode ir para \"/#…\"");
  // C17: a volta ao endereço do site ficou em home() (usada também depois da pergunta da nuvem: Sim, Não e Continuar)
  assert.match(tela, /const home=\(\)=>location\.assign\(escreverRota\(\{\}, ?baseDoSite\(\)\)\);/, "home(): seleção de perfil no endereço do site");
  assert.match(tela, /outcome\.status==="committed"\)\{keepLock=true;if\(nuvem\)\{[^}]*\}else home\(\);\}/, "concluída sem nuvem: home(); com nuvem, a pergunta antes");
  assert.match(tela, /outcome\.status==="rolled-back"\)\{[^}]*location\.assign\(escreverRota\(\{\}, ?baseDoSite\(\)\) ?\+ ?"#restoration-rolled-back"\)/, "desfeita: mesmo endereço, com o # que o page.tsx lê");
  // o destino é o endereço do site, e o # sobrevive à troca de endereço que o page.tsx faz ao abrir
  assert.equal(escreverRota({}, BASE), `${BASE}/`);
  assert.equal(escreverRota({}, ""), "/");
  assert.equal(enderecoCanonico(`${BASE}/`, "", BASE), null);
});

// Nomes de propriedade do Object não são abas nem níveis: o endereço forjado cai na seleção de perfil
// (ou ignora o pedaço) em vez de virar um valor estranho.
const DO_PROTOTIPO = ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"];

test("aba do treinador com nome de propriedade do Object não é aba: cai na seleção de perfil", () => {
  for (const nome of DO_PROTOTIPO) {
    assert.deepEqual(interno(`/treinador/${nome}`), {}, `/treinador/${nome}`);
    assert.deepEqual(interno("/treinador/treinos/novo", `?retorno-nivel=${nome}`).area, "criador-treino");
  }
});

test("aba do aluno com nome de propriedade do Object é ignorada (o aluno abre no perfil, sem aba estranha)", () => {
  for (const nome of DO_PROTOTIPO) {
    const lido = interno(`/aluno/practitioner-ana/${nome}`);
    assert.equal(lido.perfil, "practitioner-ana");
    assert.equal("aba-aluno" in lido, false, nome);
  }
});

test("nível com nome de propriedade do Object não vira função ao ler nem ao escrever o endereço", () => {
  for (const nome of DO_PROTOTIPO) {
    const lido = interno("/treinador/treinos", `?nivel=${nome}`);
    assert.equal(typeof lido.nivel, "string");
    assert.equal(lido.nivel, nome);
    const escrito = escreverRota({ area: "treinador", aba: "workouts", nivel: nome });
    assert.equal(escrito.includes("function"), false, escrito);
    assert.equal(escrito.includes("native code"), false, escrito);
    const antigo = enderecoCanonico("/", `?area=treinador&aba=${nome}`);
    assert.equal(antigo.includes("function"), false, antigo);
  }
});
