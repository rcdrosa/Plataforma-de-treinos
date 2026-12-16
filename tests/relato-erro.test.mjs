// Relato de erro da fase de teste: montagem do relato (sem segredo), captura dos últimos erros e texto para copiar.
import assert from "node:assert/strict";
import test from "node:test";
import { instalarCapturaConsole, removerEmails } from "../src/funcionalidades/relatos/captura-console.mjs";
import { LIMITE_DESCRICAO, limparEndereco, montarRelato, perfilDaSessao, relatoComoTexto } from "../src/funcionalidades/relatos/montar-relato.mjs";

test("o endereço do relato esconde chave, senha, PIN e tokens", () => {
  const limpo = limparEndereco("https://site.exemplo/Plataforma-de-treinos/treinador/alunos/x/consulta?chave=segredo123&aba=perfil&pin=1234#access_token=abc&x=1");
  assert.ok(!limpo.includes("segredo123") && !limpo.includes("1234") && !limpo.includes("abc"), limpo);
  assert.ok(limpo.includes("aba=perfil"), "parâmetros comuns ficam");
  assert.equal(limparEndereco("isto não é endereço"), "isto não é endereço");
});

test("o perfil do relato leva só papel e id, nunca nome nem PIN", () => {
  assert.deepEqual(perfilDaSessao(JSON.stringify({ role: "practitioner", profileId: "practitioner-ana", pin: "0000", name: "Ana" })), { papel: "practitioner", id: "practitioner-ana" });
  assert.equal(perfilDaSessao(null), null);
  assert.equal(perfilDaSessao("{lixo"), null);
});

test("montarRelato apara o texto, limita o tamanho e guarda no máximo 10 erros", () => {
  const erros = Array.from({ length: 15 }, (_, i) => ({ nivel: "error", texto: `e${i}`, quando: "2026-12-15T00:00:00Z" }));
  const relato = montarRelato({ descricao: `  ${"a".repeat(LIMITE_DESCRICAO + 50)}  `, href: "https://x.test/?senha=1", titulo: "  Tela de teste  ", perfil: { papel: "administrador", id: "administrador" }, navegador: { userAgent: "UA" }, consoleErros: erros, versao: "v1" });
  assert.equal(relato.descricao.length, LIMITE_DESCRICAO);
  assert.equal(relato.tela, "Tela de teste");
  assert.ok(!relato.url.includes("senha=1"));
  assert.equal(relato.console_erros.length, 10);
  assert.equal(relato.console_erros.at(-1).texto, "e14");
});

test("o relato copiável traz o que aconteceu, a tela, o perfil e os erros do console", () => {
  const relato = montarRelato({ descricao: "O botão não responde", href: "https://x.test/aluno/ana", titulo: "Treino de hoje", perfil: { papel: "practitioner", id: "practitioner-ana" }, navegador: { userAgent: "UA" }, consoleErros: [{ nivel: "error", texto: "falhou", quando: "t" }], versao: "" });
  const texto = relatoComoTexto(relato, new Date("2026-12-15T12:00:00Z"));
  for (const parte of ["2026-12-15T12:00:00.000Z", "O botão não responde", "Treino de hoje", "practitioner / practitioner-ana", "[error] falhou"]) assert.ok(texto.includes(parte), parte);
});

test("a captura guarda os últimos erros, não atrapalha o console e só instala uma vez", () => {
  const chamadas = [];
  const ouvintes = {};
  const alvo = { console: { error: (...a) => chamadas.push(["error", ...a]), warn: (...a) => chamadas.push(["warn", ...a]) }, addEventListener: (nome, fn) => { ouvintes[nome] = fn; } };
  const captura = instalarCapturaConsole(alvo);
  assert.equal(instalarCapturaConsole(alvo), captura, "segunda instalação devolve a mesma captura");
  alvo.console.error("falha", new Error("boom"), { a: 1 });
  alvo.console.warn("aviso");
  ouvintes.error({ message: "erro solto" });
  ouvintes.unhandledrejection({ reason: new Error("promessa") });
  assert.deepEqual(chamadas.map((c) => c[0]), ["error", "warn"], "o console original continua sendo chamado");
  const itens = captura.ultimos();
  assert.deepEqual(itens.map((i) => i.nivel), ["error", "warn", "erro-nao-tratado", "promessa-rejeitada"]);
  assert.ok(itens[0].texto.includes("falha") && itens[0].texto.includes("boom"));
  for (let i = 0; i < 30; i++) alvo.console.error(`n${i}`);
  assert.equal(captura.ultimos().length, 10);
});

test("A5 (LGPD): texto do console com e-mail é guardado com o e-mail trocado por [e-mail removido]", () => {
  assert.equal(removerEmails("falha ao entrar com ana.souza+teste@exemplo.com.br agora"), "falha ao entrar com [e-mail removido] agora");
  assert.equal(removerEmails("a@b.co e X_Y@sub.dominio.org"), "[e-mail removido] e [e-mail removido]");
  assert.equal(removerEmails("sem e-mail aqui @usuario e 10@20"), "sem e-mail aqui @usuario e 10@20");
  const ouvintes = {};
  const alvo = { console: { error: () => {}, warn: () => {} }, addEventListener: (nome, fn) => { ouvintes[nome] = fn; } };
  const captura = instalarCapturaConsole(alvo);
  alvo.console.error("login falhou para", "ricardo@academia.com", new Error("usuário joao@x.io bloqueado"));
  alvo.console.warn({ email: "maria@teste.com" });
  ouvintes.error({ message: "erro com pedro@site.net" });
  ouvintes.unhandledrejection({ reason: new Error("rejeitou paula@site.net") });
  const textos = captura.ultimos().map((item) => item.texto);
  assert.equal(textos.length, 4);
  for (const texto of textos) {
    assert.ok(!/@[a-z]/i.test(texto), texto);
    assert.ok(texto.includes("[e-mail removido]"), texto);
  }
  const relato = montarRelato({ descricao: "x", href: "https://x.test/", titulo: "", perfil: null, navegador: null, consoleErros: [{ nivel: "error", texto: "veio de fora: ze@exemplo.com", quando: "t" }], versao: "" });
  assert.equal(relato.console_erros[0].texto, "veio de fora: [e-mail removido]");
});
