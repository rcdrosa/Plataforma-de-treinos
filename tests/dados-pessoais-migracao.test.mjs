// A4 (LGPD): dados antigos de aluno e professor (data de nascimento, gênero, forma de apresentação)
// são limpos ao carregar, venham do navegador, da nuvem ou de um backup antigo.
import test from "node:test";
import assert from "node:assert/strict";
import { limparPerfilAluno, limparPerfilProfessor, migrarDadosPessoaisGuardados } from "../src/funcionalidades/alunos/dados-pessoais-aluno.mjs";
import { TREINADORES_STORAGE_KEY } from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { RESTORATION_CONFIRMATION_PHRASE, createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const memoria = (inicial = {}) => {
  const dados = new Map(Object.entries(inicial));
  const gravacoes = [];
  return {
    get length() { return dados.size; },
    key: (i) => [...dados.keys()][i] ?? null,
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => { gravacoes.push(chave); dados.set(chave, String(valor)); },
    removeItem: (chave) => dados.delete(chave),
    snapshot: () => Object.fromEntries(dados),
    gravacoes,
  };
};

const alunosAntigos = () => [
  { id: "practitioner-ana", role: "practitioner", name: "Ana Souza", birthDate: "2001-04-09", avatarGender: "female", className: "Aprendiz", xpTotal: 120 },
  { id: "practitioner-davi", role: "practitioner", name: "Davi Lima", nickname: "  Davizão  ", birthDate: "1999-12-01", avatarGender: "male", className: "Forjador" },
  { id: "practitioner-iara", role: "practitioner", name: "Iara", avatarGender: "male", className: "Cunhã" },
  { id: "practitioner-sem", role: "practitioner", name: "Sem Avatar", nickname: "   " },
];
const professoresAntigos = () => [
  { id: "counselor-1", name: "Prô Dai", role: "counselor", roleLabel: "Conselheira", presentation: "female", avatarGender: "female", birthDate: "1990-01-01", avatarSrc: "/avatars/conselheira-pro-dai.png", pin: "1234", practitionerIds: ["practitioner-ana"], active: true },
  { id: "counselor-2", name: "Baxo", role: "counselor", roleLabel: "Conselheiro", presentation: "male", avatarSrc: "/avatars/conselheiro-alisson-baxo.png", pin: "4321", practitionerIds: [], active: true },
];

test("A4: limparPerfilAluno tira nascimento e gênero, converte para Avatar 1/2 e arruma o apelido", () => {
  const [ana, davi, iara, sem] = alunosAntigos().map(limparPerfilAluno);
  for (const perfil of [ana, davi, iara, sem]) {
    assert.equal("birthDate" in perfil, false);
    assert.equal("avatarGender" in perfil, false);
  }
  assert.equal(ana.avatarVariant, "a");
  assert.equal(davi.avatarVariant, "b");
  assert.equal(iara.avatarVariant, "a", "Cunhã só existe no Avatar 1");
  assert.equal(sem.avatarVariant, "a", "sem dado nenhum, o padrão é o Avatar 1");
  assert.equal(davi.nickname, "Davizão");
  assert.equal("nickname" in sem, false, "apelido em branco não é guardado");
  assert.equal(ana.xpTotal, 120, "o resto do perfil fica igual");
  assert.equal(limparPerfilAluno({ name: "X", nickname: 42 }).nickname, undefined);
});

test("A4: limparPerfilAluno e limparPerfilProfessor são idempotentes (rodar duas vezes dá o mesmo)", () => {
  for (const perfil of alunosAntigos()) {
    const uma = limparPerfilAluno(perfil);
    assert.deepEqual(limparPerfilAluno(uma), uma);
  }
  for (const perfil of professoresAntigos()) {
    const uma = limparPerfilProfessor(perfil);
    assert.deepEqual(limparPerfilProfessor(uma), uma);
  }
});

test("A4: limparPerfilProfessor tira apresentação, gênero e nascimento e mantém a mesma imagem", () => {
  const [dai, baxo] = professoresAntigos().map(limparPerfilProfessor);
  for (const perfil of [dai, baxo]) {
    for (const campo of ["presentation", "avatarGender", "birthDate"]) assert.equal(campo in perfil, false, campo);
    assert.equal(perfil.roleLabel, "Professor");
  }
  assert.equal(dai.avatarSrc, "/avatars/conselheira-pro-dai.png");
  assert.equal(baxo.avatarSrc, "/avatars/conselheiro-alisson-baxo.png");
  assert.equal(dai.pin, "1234");
  assert.deepEqual(dai.practitionerIds, ["practitioner-ana"]);
});

test("A4: migração na abertura regrava alunos e professores pelo armazenamento recebido, uma vez só", () => {
  const armadilha = armarNavegador();
  try {
    const armazenamento = memoria({ "terra-alunos": JSON.stringify(alunosAntigos()), [TREINADORES_STORAGE_KEY]: JSON.stringify(professoresAntigos()) });
    const mudou = migrarDadosPessoaisGuardados(armazenamento);
    assert.deepEqual(mudou.sort(), ["terra-alunos", TREINADORES_STORAGE_KEY].sort());
    const texto = JSON.stringify(armazenamento.snapshot());
    for (const proibido of ["birthDate", "avatarGender", "presentation", "Conselheir", "2001-04-09"]) assert.equal(texto.includes(proibido), false, proibido);
    const depois = armazenamento.snapshot();
    const gravacoesAntes = armazenamento.gravacoes.length;
    assert.deepEqual(migrarDadosPessoaisGuardados(armazenamento), []);
    assert.equal(armazenamento.gravacoes.length, gravacoesAntes, "segunda rodada não grava nada");
    assert.deepEqual(armazenamento.snapshot(), depois);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, [], "a migração só usa o armazenamento recebido (appStorage), nunca o navegador direto");
});

test("A4: migração não mexe em dado já limpo, vazio ou ilegível", () => {
  const limpo = memoria({ "terra-alunos": JSON.stringify([{ id: "p1", name: "Ana", avatarVariant: "a" }]), [TREINADORES_STORAGE_KEY]: JSON.stringify([{ id: "c1", name: "Prof", role: "counselor", roleLabel: "Professor" }]) });
  assert.deepEqual(migrarDadosPessoaisGuardados(limpo), []);
  assert.equal(limpo.gravacoes.length, 0);
  const vazio = memoria();
  assert.deepEqual(migrarDadosPessoaisGuardados(vazio), []);
  assert.deepEqual(vazio.snapshot(), {});
  const quebrado = memoria({ "terra-alunos": "{não é json", [TREINADORES_STORAGE_KEY]: JSON.stringify({ nao: "lista" }) });
  assert.deepEqual(migrarDadosPessoaisGuardados(quebrado), []);
  assert.equal(quebrado.getItem("terra-alunos"), "{não é json");
});

test("A4: backup antigo com nascimento, gênero e apresentação continua restaurando e é limpo na abertura seguinte", async () => {
  const senha = "senha ficticia segura 42", semBanco = { databases: async () => [] };
  let serie = 0;
  const relogio = () => new Date("2026-12-17T12:00:00.000Z"), uuid = () => `operacao-ficticia-${++serie}`;
  const gerado = await generateEncryptedBackup({ storage: memoria({ "terra-alunos": JSON.stringify(alunosAntigos()), [TREINADORES_STORAGE_KEY]: JSON.stringify(professoresAntigos()) }), indexedDB: semBanco, password: senha, now: relogio, randomUUID: uuid });
  const arquivo = { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() };
  const atual = memoria({ "terra-alunos": JSON.stringify([{ id: "practitioner-x", role: "practitioner", name: "Atual" }]) });
  const preparado = await prepareBackupRestoration({ file: arquivo, password: senha, storage: atual, indexedDB: semBanco, now: relogio, randomUUID: uuid, tabs: { assertExclusive: async () => {} } });
  const resultado = await executeBackupRestoration(preparado, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage: atual, indexedDB: semBanco, recoveryStore: createMemoryRecoveryStore(), activeStore: createMemoryActiveStore(), now: relogio, randomUUID: uuid, tabs: { assertExclusive: async () => {}, lockPeers: () => {} } });
  assert.equal(resultado.status, "committed");
  assert.match(atual.getItem("terra-alunos"), /Ana Souza/);
  migrarDadosPessoaisGuardados(atual);
  const alunos = JSON.parse(atual.getItem("terra-alunos"));
  const professores = JSON.parse(atual.getItem(TREINADORES_STORAGE_KEY));
  assert.deepEqual(alunos.map((a) => [a.id, a.avatarVariant, "birthDate" in a, "avatarGender" in a]), [["practitioner-ana", "a", false, false], ["practitioner-davi", "b", false, false], ["practitioner-iara", "a", false, false], ["practitioner-sem", "a", false, false]]);
  assert.deepEqual(professores.map((p) => [p.id, p.roleLabel, "presentation" in p, p.avatarSrc]), [["counselor-1", "Professor", false, "/avatars/conselheira-pro-dai.png"], ["counselor-2", "Professor", false, "/avatars/conselheiro-alisson-baxo.png"]]);
});
