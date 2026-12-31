// C8 (Ricardo): depois do treino a sessão continua encerrando; ao voltar à escolha de perfil aparece "Sessão encerrada".
// D3 (Ricardo): abandonar o treino limpa o endereço do treino (antes ficava /aluno/<id>/treino-de-hoje).
import assert from "node:assert/strict";
import test from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { enderecoCanonico } from "../src/app/rotas.mjs";
import { enderecoDaRaiz } from "../src/funcionalidades/area-logada/modulo-ativo.mjs";
import {
  AVISO_SESSAO_ENCERRADA_TEXTO,
  encerrarSessaoAposTreino,
  encerrarSessaoFechandoAba,
  ESPERA_FECHAR_ABA_MS,
  enderecoAposTreino,
  enderecoSemAviso,
  lerAvisoSessaoEncerrada,
  limparEnderecoDoTreino,
} from "../src/funcionalidades/alunos/fim-sessao.mjs";

const BASE = "/Plataforma-de-treinos";

function sessaoFalsa(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    dados,
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => { dados.set(chave, String(valor)); },
    removeItem: (chave) => { dados.delete(chave); },
  };
}

test("fim do treino vai para a escolha de perfil com o aviso, no site local e no GitHub Pages", () => {
  assert.equal(enderecoAposTreino(""), "/?aviso=sessao-encerrada");
  assert.equal(enderecoAposTreino(BASE), `${BASE}/?aviso=sessao-encerrada`);
  assert.equal(AVISO_SESSAO_ENCERRADA_TEXTO, "Sessão encerrada");
});

test("o endereço com o aviso não é reescrito ao abrir e abre direto em Treinos (não no menu dos módulos)", () => {
  assert.equal(enderecoCanonico("/", "?aviso=sessao-encerrada"), null);
  assert.equal(enderecoCanonico(`${BASE}/`, "?aviso=sessao-encerrada", BASE), null);
  assert.equal(enderecoDaRaiz("/", "?aviso=sessao-encerrada"), false);
});

test("o aviso só aparece com o parâmetro exato", () => {
  assert.equal(lerAvisoSessaoEncerrada("?aviso=sessao-encerrada"), true);
  assert.equal(lerAvisoSessaoEncerrada("aviso=sessao-encerrada"), true);
  assert.equal(lerAvisoSessaoEncerrada("?aviso=outra-coisa"), false);
  assert.equal(lerAvisoSessaoEncerrada(""), false);
  assert.equal(lerAvisoSessaoEncerrada(undefined), false);
});

test("depois de mostrar o aviso o endereço volta limpo (F5 não repete o aviso)", () => {
  assert.equal(enderecoSemAviso("/", "?aviso=sessao-encerrada", ""), "/");
  assert.equal(enderecoSemAviso(`${BASE}/`, "?aviso=sessao-encerrada&x=1", "#topo"), `${BASE}/?x=1#topo`);
  assert.equal(enderecoSemAviso("/", "", ""), null, "sem aviso: nada a trocar");
});

test("D3: abandonar o treino troca o endereço do treino pela escolha de perfil, sem recarregar nem criar histórico", () => {
  const sessao = sessaoFalsa();
  const trocas = [];
  const estado = { qualquer: 1 };
  const janela = {
    history: { state: estado, replaceState: (...args) => trocas.push(args), pushState: () => assert.fail("não cria entrada no histórico") },
    location: { pathname: `${BASE}/aluno/practitioner-ana/treino-de-hoje`, search: "", hash: "", assign: () => assert.fail("não recarrega a página") },
  };
  const armadilha = armarNavegador();
  try {
    limparEnderecoDoTreino({ janela, sessionStorage: sessao, base: BASE });
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.deepEqual(trocas, [[estado, "", `${BASE}/`]]);
  assert.equal(sessao.getItem("terra-modulo-ativo-v1"), "treinos", "o F5 continua na escolha de perfil, não no menu dos módulos");
});

test("encerrar após o treino: limpa a sessão de acesso, fica em Treinos e navega com o aviso, sem tocar o navegador global", () => {
  const sessao = sessaoFalsa({ "terra-sessao-acesso-v1": JSON.stringify({ role: "guild-master", profileId: "guild-master" }) });
  const destinos = [];
  const armadilha = armarNavegador();
  try {
    encerrarSessaoAposTreino({ sessionStorage: sessao, location: { assign: (url) => destinos.push(url) }, base: BASE });
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(sessao.getItem("terra-sessao-acesso-v1"), null, "a sessão de acesso termina");
  assert.equal(sessao.getItem("terra-modulo-ativo-v1"), "treinos", "volta à escolha de perfil, não ao menu dos módulos");
  assert.deepEqual(destinos, [`${BASE}/?aviso=sessao-encerrada`]);
});

// C2 (M-20261230-02): «Fechar treino» na aba do aluno tenta fechar a aba; se ela continua aberta em 300 ms, o de sempre.
function janelaFalsa(fecha) {
  const agendados = [];
  return { agendados, fechou: 0, closed: false, close() { this.fechou += 1; if (fecha) this.closed = true; } };
}
test("C2: a aba fecha (o navegador deixou): só a sessão de acesso termina; nada de navegar", () => {
  const sessao = sessaoFalsa({ "terra-sessao-acesso-v1": JSON.stringify({ role: "practitioner", profileId: "p1" }) });
  const janela = janelaFalsa(true), destinos = [], agenda = [];
  const armadilha = armarNavegador();
  try {
    encerrarSessaoFechandoAba({ janela, sessionStorage: sessao, location: { assign: (u) => destinos.push(u) }, base: BASE, agendar: (fn, ms) => agenda.push([fn, ms]) });
    assert.equal(janela.fechou, 1, "pediu para fechar");
    assert.deepEqual(agenda.map(([, ms]) => ms), [ESPERA_FECHAR_ABA_MS]);
    agenda[0][0]();
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(ESPERA_FECHAR_ABA_MS, 300);
  assert.equal(sessao.getItem("terra-sessao-acesso-v1"), null, "a sessão de acesso termina antes de fechar");
  assert.deepEqual(destinos, [], "a aba fechou: não navega");
});
test("C2: o navegador não deixa fechar (ou close lança): em 300 ms volta à escolha de perfil com o aviso, como antes", () => {
  for (const close of [null, () => { throw new Error("bloqueado"); }]) {
    const sessao = sessaoFalsa({ "terra-sessao-acesso-v1": "{}" });
    const janela = janelaFalsa(false); if (close) janela.close = close;
    const destinos = [], agenda = [];
    encerrarSessaoFechandoAba({ janela, sessionStorage: sessao, location: { assign: (u) => destinos.push(u) }, base: BASE, agendar: (fn, ms) => agenda.push([fn, ms]) });
    assert.deepEqual(destinos, [], "antes dos 300 ms, nada");
    agenda[0][0]();
    assert.deepEqual(destinos, [`${BASE}/?aviso=sessao-encerrada`]);
    assert.equal(sessao.getItem("terra-modulo-ativo-v1"), "treinos");
  }
});
