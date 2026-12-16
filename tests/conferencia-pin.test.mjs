// C3 (Ricardo): 5 erros seguidos de PIN (aluno ou professor) bloqueiam novas tentativas por 1 minuto; zera ao acertar.
// O professor administrador troca o PIN inicial 0000 na primeira entrada (4 números + confirmação; 0000 recusado).
// A conferência de PIN do app inteiro mora num lugar só (conferencia-pin.mjs). Relógio injetado (agora).
import assert from "node:assert/strict";
import test from "node:test";
import {
  BLOQUEIO_PIN_MS, MAX_ERROS_PIN, TENTATIVAS_PIN_KEY, chavePerfilPin, conferirPinPerfil, estadoTentativasPin,
  gravarPinAdministrador, lerBloqueioPin, pinAdministradorAtual, precisaTrocarPinAdministrador, segundosRestantesBloqueio,
  tentarPin, validarNovoPinAdministrador,
} from "../src/funcionalidades/alunos/conferencia-pin.mjs";
import { PERFIL_ADMINISTRADOR_STORAGE_KEY, chooseAdministradorAvatar, normalizePerfilAdministrador } from "../src/funcionalidades/gamificacao/catalogo-avatares-equipe.mjs";
import { BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";

const memoria = (inicial = {}) => {
  const m = new Map(Object.entries(inicial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
};
const ana = { id: "practitioner-ana", role: "practitioner", pin: "1234" };
const bia = { id: "practitioner-bia", role: "practitioner", pin: "4321" };
const professor = { id: "prof-1", role: "counselor", pin: "5555" };
const administrador = { id: "guild-master", role: "guild-master", pin: "0000" };
const T0 = Date.UTC(2026, 11, 17, 10, 0, 0);

test("cada perfil tem a sua contagem (aluno, professor, professor administrador)", () => {
  assert.equal(chavePerfilPin(ana), "aluno:practitioner-ana");
  assert.equal(chavePerfilPin({ id: "x" }), "aluno:x", "sem papel é aluno");
  assert.equal(chavePerfilPin(professor), "professor:prof-1");
  assert.equal(chavePerfilPin(administrador), "administrador");
  assert.equal(chavePerfilPin({ role: "practitioner" }), "", "sem id não conta");
  assert.equal(chavePerfilPin(null), "");
});

test("5 erros seguidos bloqueiam por 1 minuto, com segundos restantes; nem o PIN certo entra durante o bloqueio", () => {
  const s = memoria();
  for (let i = 1; i < MAX_ERROS_PIN; i += 1) {
    const r = tentarPin({ storage: s, perfil: ana, candidato: "0000", agora: T0 + i });
    assert.equal(r.resultado, "errado", `erro ${i}`);
    assert.equal(r.erros, i);
  }
  const quinto = tentarPin({ storage: s, perfil: ana, candidato: "9999", agora: T0 + 10 });
  assert.equal(quinto.resultado, "bloqueado");
  assert.equal(quinto.bloqueadoAte, T0 + 10 + BLOQUEIO_PIN_MS);
  assert.equal(quinto.segundosRestantes, 60);
  const durante = tentarPin({ storage: s, perfil: ana, candidato: "1234", agora: T0 + 10 + 30_500 });
  assert.equal(durante.resultado, "bloqueado", "o PIN certo não passa durante o bloqueio");
  assert.equal(durante.segundosRestantes, 30);
  assert.equal(lerBloqueioPin(s, "aluno:practitioner-ana"), T0 + 10 + BLOQUEIO_PIN_MS);
  // outro aluno no mesmo aparelho não é bloqueado
  assert.equal(tentarPin({ storage: s, perfil: bia, candidato: "4321", agora: T0 + 20 }).resultado, "ok");
  // passado 1 minuto, o PIN certo entra e a contagem zera
  const depois = tentarPin({ storage: s, perfil: ana, candidato: "1234", agora: T0 + 10 + BLOQUEIO_PIN_MS });
  assert.equal(depois.resultado, "ok");
  assert.deepEqual(estadoTentativasPin(s, "aluno:practitioner-ana", T0 + 10 + BLOQUEIO_PIN_MS), { erros: 0, bloqueadoAte: 0, bloqueado: false, segundosRestantes: 0 });
});

test("acertar zera a contagem (4 erros + acerto + 4 erros não bloqueia)", () => {
  const s = memoria();
  for (let i = 0; i < 4; i += 1) tentarPin({ storage: s, perfil: professor, candidato: "1111", agora: T0 + i });
  assert.equal(tentarPin({ storage: s, perfil: professor, candidato: "5555", agora: T0 + 5 }).resultado, "ok");
  for (let i = 0; i < 4; i += 1) assert.equal(tentarPin({ storage: s, perfil: professor, candidato: "1111", agora: T0 + 10 + i }).resultado, "errado");
  assert.equal(s.getItem(TENTATIVAS_PIN_KEY).includes("1111"), false, "o PIN tentado nunca é guardado");
});

test("o bloqueio vale para outra aba (mesmo localStorage) e expira sozinho", () => {
  const compartilhado = memoria();
  for (let i = 0; i < 5; i += 1) tentarPin({ storage: compartilhado, perfil: administrador, candidato: "1111", agora: T0 });
  const outraAba = { getItem: compartilhado.getItem, setItem: compartilhado.setItem, removeItem: compartilhado.removeItem };
  assert.equal(tentarPin({ storage: outraAba, perfil: administrador, candidato: "0000", agora: T0 + 1000 }).resultado, "bloqueado");
  assert.equal(estadoTentativasPin(outraAba, "administrador", T0 + BLOQUEIO_PIN_MS).bloqueado, false);
});

test("a chave das tentativas é técnica deste navegador: fica fora do backup e da nuvem", () => {
  assert.equal(TENTATIVAS_PIN_KEY, "terra-tentativas-pin-v1");
  assert.equal(BACKUP_STORAGE_CATALOGO[TENTATIVAS_PIN_KEY], "exclude");
});

test("conferência única: aluno removido (PIN vazio) e PIN que não tem 4 números nunca entram", () => {
  const s = memoria();
  assert.equal(conferirPinPerfil(s, { ...ana, pin: "" }, ""), false);
  assert.equal(conferirPinPerfil(s, { ...ana, pin: "" }, "0000"), false);
  assert.equal(conferirPinPerfil(s, ana, "12345"), false);
  assert.equal(conferirPinPerfil(s, ana, 1234), false);
  assert.equal(conferirPinPerfil(s, ana, "1234"), true);
  assert.equal(conferirPinPerfil(s, { id: "x", pin: "abcd" }, "abcd"), false);
  assert.equal(tentarPin({ storage: s, perfil: { role: "practitioner", pin: "1234" }, candidato: "1234", agora: T0 }).resultado, "errado", "perfil sem id não entra");
});

test("contagem gravada estranha (de fora) não quebra nem herda propriedades do Object", () => {
  for (const lixo of ["{", "[]", "null", '{"__proto__":{"erros":9,"bloqueadoAte":99999999999999}}', '{"aluno:practitioner-ana":{"erros":"x","bloqueadoAte":"y"}}']) {
    const s = memoria({ [TENTATIVAS_PIN_KEY]: lixo });
    assert.equal(tentarPin({ storage: s, perfil: ana, candidato: "1234", agora: T0 }).resultado, "ok", lixo);
  }
  const s = memoria();
  assert.equal(estadoTentativasPin(s, "constructor", T0).bloqueado, false);
});

test("professor administrador: 0000 entra uma vez e exige troca; o novo PIN vale em toda conferência", () => {
  const s = memoria();
  assert.equal(pinAdministradorAtual(s), "0000");
  assert.equal(precisaTrocarPinAdministrador(s), true);
  const primeira = tentarPin({ storage: s, perfil: administrador, candidato: "0000", agora: T0 });
  assert.equal(primeira.resultado, "ok");
  assert.equal(primeira.precisaTrocar, true);
  assert.equal(tentarPin({ storage: s, perfil: ana, candidato: "1234", agora: T0 }).precisaTrocar, false, "só o administrador troca");

  assert.deepEqual(validarNovoPinAdministrador("0000", "0000"), { ok: false, campo: "pin", erro: "Escolha um PIN diferente de 0000." });
  assert.deepEqual(validarNovoPinAdministrador("12a4", "12a4"), { ok: false, campo: "pin", erro: "O PIN deve ter 4 números." });
  assert.deepEqual(validarNovoPinAdministrador("2468", "2469"), { ok: false, campo: "confirmacao", erro: "A confirmação não confere com o novo PIN." });
  assert.equal(gravarPinAdministrador(s, "0000", "0000").ok, false);
  assert.equal(s.getItem(PERFIL_ADMINISTRADOR_STORAGE_KEY), null, "recusado não grava nada");

  assert.equal(gravarPinAdministrador(s, "2468", "2468").ok, true);
  const documento = JSON.parse(s.getItem(PERFIL_ADMINISTRADOR_STORAGE_KEY));
  assert.deepEqual(documento, { version: 1, avatarId: "master-rr", pin: "2468" });
  assert.deepEqual(normalizePerfilAdministrador(documento), documento, "o documento continua válido para o backup");
  assert.equal(precisaTrocarPinAdministrador(s), false);
  assert.equal(tentarPin({ storage: s, perfil: administrador, candidato: "0000", agora: T0 + 1 }).resultado, "errado", "0000 deixa de valer");
  const nova = tentarPin({ storage: s, perfil: administrador, candidato: "2468", agora: T0 + 2 });
  assert.equal(nova.resultado, "ok");
  assert.equal(nova.precisaTrocar, false);
});

test("trocar o avatar do administrador não apaga o PIN dele; documento antigo (sem PIN) continua igual", () => {
  const atual = { version: 1, avatarId: "master-rr", pin: "2468" };
  assert.deepEqual(chooseAdministradorAvatar("master-rr", atual), atual);
  assert.deepEqual(chooseAdministradorAvatar("master-rr"), { version: 1, avatarId: "master-rr" });
  assert.deepEqual(normalizePerfilAdministrador({ version: 1, avatarId: "master-rr", pin: "12" }), { version: 1, avatarId: "master-rr" }, "PIN inválido é descartado");
  const s = memoria({ [PERFIL_ADMINISTRADOR_STORAGE_KEY]: JSON.stringify({ version: 1, avatarId: "master-rr" }) });
  assert.equal(pinAdministradorAtual(s), "0000");
});

test("segundos restantes para a contagem regressiva (nunca mais que 60, nunca negativo)", () => {
  assert.equal(segundosRestantesBloqueio(0, T0), 0);
  assert.equal(segundosRestantesBloqueio(T0 + 60_000, T0), 60);
  assert.equal(segundosRestantesBloqueio(T0 + 60_000, T0 - 5_000), 60);
  assert.equal(segundosRestantesBloqueio(T0 + 60_000, T0 + 59_001), 1);
  assert.equal(segundosRestantesBloqueio(T0 + 60_000, T0 + 60_000), 0);
});
