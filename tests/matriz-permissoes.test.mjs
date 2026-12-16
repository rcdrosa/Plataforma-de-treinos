// Matriz de permissões (src/app/controle-acesso.mjs): quem pode o quê e quais abas do painel cada perfil vê.
// Risco alto: uma permissão a mais abre dados ou ações a quem não deveria. Por isso a matriz é conferida
// INTEIRA (papel × permissão e papel × aba), não por amostra.
import test from "node:test";
import assert from "node:assert/strict";
import { ROLE_PERMISSIONS, allowedAbaTreinador, can, safeAbaTreinador } from "../src/app/controle-acesso.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const PERMISSOES = {
  "guild-master": ["achievements:manage", "attendance:manage", "avatars:view", "data-security:export", "exercises:manage", "practitioners:manage", "teachers:manage", "tracking:view", "trainer:open", "workouts:manage"],
  // C4 (regra do Ricardo): o professor vê o Acompanhamento (só dos alunos dele).
  counselor: ["attendance:manage", "history:view", "loads:view", "tracking:view", "trainer:open", "workouts:manage"],
  practitioner: ["profile:view", "workout:complete"],
};
const TODAS = [...new Set(Object.values(PERMISSOES).flat())].sort();
const ABAS = ["tracking", "workouts", "exercises", "achievements", "avatars", "practitioners", "teachers", "security"];
const ABAS_POR_PAPEL = {
  "guild-master": ABAS,
  counselor: ["tracking", "workouts"],
  practitioner: [],
};
const DESCONHECIDOS = ["", "x", "admin", "Guild-Master", "GUILD-MASTER", "counselor ", "practitioners", undefined, null];
const DO_PROTOTIPO = ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "__defineGetter__"];

test("cada papel tem exatamente as permissões combinadas, nem uma a mais", () => {
  assert.deepEqual(Object.keys(ROLE_PERMISSIONS).sort(), ["counselor", "guild-master", "practitioner"]);
  for (const [papel, esperadas] of Object.entries(PERMISSOES)) assert.deepEqual([...ROLE_PERMISSIONS[papel]].sort(), esperadas, papel);
});

test("can() responde a matriz inteira papel × permissão", () => {
  for (const papel of Object.keys(PERMISSOES)) {
    for (const permissao of [...TODAS, "", "x", "trainer", "trainer:*", undefined]) {
      assert.equal(can(papel, permissao), PERMISSOES[papel].includes(permissao), `${papel} × ${permissao}`);
    }
  }
});

test("Praticante e Conselheiro nunca administram cadastro, professores, conquistas, exercícios ou segurança; acompanhamento só o Conselheiro (C4)", () => {
  for (const papel of ["practitioner", "counselor"]) {
    for (const permissao of ["practitioners:manage", "teachers:manage", "achievements:manage", "exercises:manage", "data-security:export", "avatars:view"]) assert.equal(can(papel, permissao), false, `${papel} × ${permissao}`);
  }
  assert.equal(can("practitioner", "tracking:view"), false);
  assert.equal(can("counselor", "tracking:view"), true);
  assert.equal(can("practitioner", "trainer:open"), false);
  assert.equal(can("practitioner", "workouts:manage"), false);
});

test("papel desconhecido, mal escrito ou herdado do protótipo não recebe nada", () => {
  for (const papel of DESCONHECIDOS) {
    for (const permissao of TODAS) assert.equal(can(papel, permissao), false, `${String(papel)} × ${permissao}`);
    for (const aba of ABAS) assert.equal(allowedAbaTreinador(papel, aba), false, `${String(papel)} × aba ${aba}`);
    assert.equal(safeAbaTreinador(papel, "workouts"), null, String(papel));
  }
});

test("abas do painel por papel: Mestre as 8, Conselheiro Acompanhamento e Treinos, Praticante nenhuma", () => {
  for (const [papel, esperadas] of Object.entries(ABAS_POR_PAPEL)) {
    assert.deepEqual(ABAS.filter((aba) => allowedAbaTreinador(papel, aba)), esperadas, papel);
  }
  for (const papel of Object.keys(ABAS_POR_PAPEL)) {
    for (const aba of ["", "x", "dashboard", "constructor", undefined]) assert.equal(allowedAbaTreinador(papel, aba), false, `${papel} × aba ${String(aba)}`);
  }
});

test("aba pedida fora da permissão cai em Treinos (quem pode) ou em nada", () => {
  for (const aba of ABAS) {
    assert.equal(safeAbaTreinador("guild-master", aba), aba);
    assert.equal(safeAbaTreinador("counselor", aba), ABAS_POR_PAPEL.counselor.includes(aba) ? aba : "workouts");
    assert.equal(safeAbaTreinador("practitioner", aba), null);
  }
  assert.equal(safeAbaTreinador("guild-master", "inventada"), "workouts");
  assert.equal(safeAbaTreinador("counselor", undefined), "workouts");
});

test("papel com nome de propriedade do Object (?papel=constructor) é recusado sem quebrar", () => {
  for (const papel of DO_PROTOTIPO) {
    for (const permissao of TODAS) assert.equal(can(papel, permissao), false, `${papel} × ${permissao}`);
    for (const aba of ABAS) assert.equal(allowedAbaTreinador(papel, aba), false, `${papel} × aba ${aba}`);
    assert.equal(safeAbaTreinador(papel, "workouts"), null, papel);
  }
});

test("aba e permissão com nome de propriedade do Object não abrem nada para nenhum papel", () => {
  for (const papel of Object.keys(PERMISSOES)) {
    for (const aba of DO_PROTOTIPO) {
      assert.equal(allowedAbaTreinador(papel, aba), false, `${papel} × aba ${aba}`);
      assert.equal(can(papel, aba), false, `${papel} × permissão ${aba}`);
    }
  }
});

test("valores que não são texto (null, número, array, objeto) são recusados sem quebrar", () => {
  for (const papel of [null, undefined, 0, 1, [], ["guild-master"], {}, { toString: () => "guild-master" }, Symbol.iterator]) {
    for (const permissao of TODAS) assert.equal(can(papel, permissao), false, `${String(papel)} × ${permissao}`);
    assert.equal(safeAbaTreinador(papel, "workouts"), null);
  }
});

test("a matriz é pura: não toca o navegador e não muda entre chamadas", () => {
  const antes = Object.fromEntries(Object.entries(ROLE_PERMISSIONS).map(([papel, set]) => [papel, [...set].sort()]));
  const armadilha = armarNavegador();
  try {
    for (const papel of [...Object.keys(PERMISSOES), ...DESCONHECIDOS]) for (const aba of ABAS) { can(papel, aba); allowedAbaTreinador(papel, aba); safeAbaTreinador(papel, aba); }
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.deepEqual(Object.fromEntries(Object.entries(ROLE_PERMISSIONS).map(([papel, set]) => [papel, [...set].sort()])), antes);
});
