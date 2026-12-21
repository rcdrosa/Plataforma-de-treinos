import assert from "node:assert/strict";
import test from "node:test";
import { administrativePerfis, filterPerfisSelecao, sortPerfisSelecao } from "../src/funcionalidades/alunos/perfis-selecao.mjs";
import { allowedAbaTreinador, can, safeAbaTreinador } from "../src/app/controle-acesso.mjs";
import { treinoMensalDays, mensalAlunoRanking } from "../src/funcionalidades/acompanhamento/frequencia-mensal.mjs";
import {
  authorizedAlunosForSession, canAccessAluno, clearAccessSession, completedCiclosForAlunos,
  createPerfilTreinador, initialPerfisTreinador, normalizePerfisTreinador, alunoLinkLabel,
  permanentlyDeleteTreinador, treinadorQuarentena, readAccessSession, resolveAdministrativeAuthPhase, restoreTreinador,
  shouldMountAdministrativePainel, updatePerfilTreinador, treinoIsPrescritoForAlunos, writeAccessSession,
} from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import { isPerfilPinValid } from "../src/funcionalidades/alunos/pin-perfil.mjs";
import { TREINADOR_AVATARS } from "../src/funcionalidades/gamificacao/catalogo-avatares-equipe.mjs";
import { descricaoConquistaExibicao, rotuloCargoExibicao } from "../src/compartilhado/utilitarios/rotulos-exibicao.mjs";

test("prioriza Mestre, Conselheiro e depois praticantes por nível e nome", () => {
  const alunos = [
    { name: "Zeca", level: 4, active: true },
    { name: "Ana", level: 8, active: true },
    { name: "Bia", level: 8, active: true },
  ];
  assert.deepEqual(sortPerfisSelecao([...alunos, ...administrativePerfis, ...initialPerfisTreinador]).map(item => item.name), [
    "Administrador", "Treinadora", "Ana", "Bia", "Zeca",
  ]);
  assert.deepEqual(filterPerfisSelecao(initialPerfisTreinador, "treinadora").map(item => item.name), ["Treinadora"]);
});

test("Mestre mantém administração integral e Conselheiro recebe somente competências comprovadas", () => {
  assert.equal(can("guild-master", "practitioners:manage"), true);
  assert.equal(can("guild-master", "workouts:manage"), true);
  assert.equal(can("counselor", "workouts:manage"), true);
  assert.equal(can("counselor", "attendance:manage"), true);
  assert.equal(can("counselor", "practitioners:manage"), false);
  assert.equal(can("guild-master", "teachers:manage"), true);
  assert.equal(can("counselor", "teachers:manage"), false);
  assert.equal(allowedAbaTreinador("counselor", "achievements"), false);
  assert.equal(safeAbaTreinador("counselor", "practitioners"), "workouts");
  assert.equal(safeAbaTreinador("practitioner", "workouts"), null);
});

test("frequência mensal deduplica dias, respeita ano/mês e exclui papéis administrativos", () => {
  assert.equal(treinoMensalDays(["2026-08-01", "2026-08-01", "2026-08-02", "2026-07-31"], new Date(2026, 7, 19)), 2);
  assert.equal(treinoMensalDays(["2025-08-01"], new Date(2026, 7, 19)), 0);
  const perfis = [...administrativePerfis, ...initialPerfisTreinador, { id: "practitioner-davi", name: "Davi", role: "practitioner", active: true, quarantined: false }];
  const done = date => ({ id: `h-${date}`, date, completedAt: `${date}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A" });
  // histórico guardado pelo id do aluno (Parte B do lote regras-ricardo-lgpd)
  const ranking = mensalAlunoRanking(perfis, { "Mestre": [done("2026-08-01")], "practitioner-davi": [done("2026-08-02")] }, new Date(2026, 7, 19));
  assert.deepEqual(ranking.map(item => [item.name, item.points]), [["Davi", 1]]);
});

// A2 (LGPD): o professor tem só nome e a escolha Avatar 1/Avatar 2; "Conselheira/Conselheiro" (presentation) e o gênero saíram.
test("A2: professor tem papel counselor, rótulo neutro e nenhum campo de gênero ou apresentação", () => {
  const bruno = createPerfilTreinador({ name: "Bruno", presentation: "Conselheiro", avatarSrc: TREINADOR_AVATARS[1].path }, () => "teacher-bruno", "guild-master");
  const clara = createPerfilTreinador({ name: "Clara", presentation: "Conselheira" }, () => "teacher-clara", "guild-master");
  for (const teacher of [bruno, clara, ...normalizePerfisTreinador(initialPerfisTreinador)]) {
    assert.equal(teacher.role, "counselor");
    assert.equal(teacher.roleLabel, "Professor");
    assert.equal(Object.hasOwn(teacher, "presentation"), false);
    assert.equal(Object.hasOwn(teacher, "avatarGender"), false);
  }
  assert.equal(bruno.avatarSrc, TREINADOR_AVATARS[1].path, "a escolha de avatar é a imagem, não a apresentação");
  assert.equal(clara.avatarSrc, TREINADOR_AVATARS[0].path, "sem escolha, o professor nasce no Avatar 1");
  assert.equal(bruno.pin, "0000");
  assert.equal(clara.pin, "0000");
  assert.equal(createPerfilTreinador({ name: "Intruso" }, () => "bad", "counselor"), null);
  assert.equal(administrativePerfis.some(item => Object.hasOwn(item, "avatarGender")), false, "o perfil do professor administrador também não tem gênero");
});

test("A2: professor antigo (Conselheiro/Conselheira, avatarGender) perde os campos e mantém a MESMA imagem", () => {
  const antigos = [
    { id: "c1", role: "counselor", name: "Ana", presentation: "Conselheira", roleLabel: "Treinadora", avatarGender: "female", avatarSrc: "/avatars/conselheira-pro-dai.png", pin: "1234", practitionerIds: [] },
    { id: "c2", role: "counselor", name: "Beto", presentation: "Conselheiro", roleLabel: "Treinador", avatarGender: "male", avatarSrc: "/avatars/conselheiro-alisson-baxo.png", pin: "0000", practitionerIds: [] },
    { id: "c3", role: "counselor", name: "Caio", presentation: "Conselheiro", avatarSrc: "/avatars/counselor.png", pin: "0000", practitionerIds: [] },
  ];
  const migrados = normalizePerfisTreinador(antigos);
  assert.deepEqual(migrados.map(item => item.avatarSrc), antigos.map(item => item.avatarSrc), "imagem guardada não muda");
  for (const item of migrados) for (const campo of ["presentation", "avatarGender"]) assert.equal(Object.hasOwn(item, campo), false, `${item.id}.${campo}`);
  assert.deepEqual(normalizePerfisTreinador(migrados), migrados, "rodar de novo não muda nada");
});

test("somente Mestre cria e remove vínculos; remoção preserva dados históricos externos", () => {
  const history = { Ana: [{ id: "history-1" }] };
  const teacher = createPerfilTreinador({ name: "Clara", presentation: "Conselheira", practitionerIds: ["practitioner-ana"] }, () => "teacher-clara", "guild-master");
  assert.equal(canAccessAluno("counselor", teacher.id, "practitioner-ana", [teacher]), true);
  assert.equal(canAccessAluno("counselor", teacher.id, "practitioner-davi", [teacher]), false);
  const refused = updatePerfilTreinador([teacher], teacher.id, { practitionerIds: [] }, "counselor");
  assert.deepEqual(refused[0].practitionerIds, ["practitioner-ana"]);
  const updated = updatePerfilTreinador([teacher], teacher.id, { practitionerIds: [] }, "guild-master");
  assert.equal(canAccessAluno("counselor", teacher.id, "practitioner-ana", updated), false);
  assert.deepEqual(history, { Ana: [{ id: "history-1" }] });
});

test("permite professor sem vínculo e múltiplos Conselheiros no mesmo praticante", () => {
  const empty = createPerfilTreinador({ name: "Sem turma", practitionerIds: [] }, () => "empty", "guild-master");
  const first = createPerfilTreinador({ name: "Aline", practitionerIds: ["practitioner-davi"] }, () => "first", "guild-master");
  const second = createPerfilTreinador({ name: "Beto", practitionerIds: ["practitioner-davi"] }, () => "second", "guild-master");
  assert.equal(canAccessAluno("counselor", empty.id, "practitioner-davi", [empty]), false);
  assert.equal(canAccessAluno("counselor", first.id, "practitioner-davi", [first, second]), true);
  assert.equal(canAccessAluno("counselor", second.id, "practitioner-davi", [first, second]), true);
});

test("sessão valida papel e identificador e bloqueia reutilização como Mestre", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const teacher = normalizePerfisTreinador(initialPerfisTreinador)[0];
  writeAccessSession(storage, teacher);
  assert.deepEqual(readAccessSession(storage, [teacher]), { role: "counselor", profileId: teacher.id });
  assert.notEqual(readAccessSession(storage, [teacher])?.role, "guild-master");
  values.set("terra-sessao-acesso-v1", JSON.stringify({ role: "guild-master", profileId: teacher.id }));
  assert.equal(readAccessSession(storage, [teacher]), null);
  values.set("terra-sessao-acesso-v1", JSON.stringify({ role: "counselor", profileId: "missing" }));
  assert.equal(readAccessSession(storage, [teacher]), null);
});

test("fases administrativas são exclusivas e painel não monta antes da autenticação", () => {
  const administrador = administrativePerfis[0];
  assert.equal(resolveAdministrativeAuthPhase({ ready: false, profile: administrador, session: null, role: "guild-master", profileId: administrador.id }), "loading");
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: administrador, session: null, role: "guild-master", profileId: administrador.id }), "pin");
  assert.equal(shouldMountAdministrativePainel("pin", true), false);
  assert.equal(shouldMountAdministrativePainel("loading", true), false);
  assert.equal(shouldMountAdministrativePainel("denied", true), false);
  assert.equal(shouldMountAdministrativePainel("authenticated", true), true);
});

test("PIN administrativo aceita 0000, rejeita incorreto e logout remove sessão", () => {
  assert.equal(isPerfilPinValid("0000", administrativePerfis[0].pin), true);
  assert.equal(isPerfilPinValid("1000", administrativePerfis[0].pin), false);
  assert.equal(administrativePerfis[0].avatarSrc, "/avatars/mestre-ricardo-rr.png");
  assert.equal(initialPerfisTreinador[0].avatarSrc, "/avatars/conselheira-pro-dai.png");
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  writeAccessSession(storage, administrativePerfis[0]);
  assert.ok(readAccessSession(storage, initialPerfisTreinador));
  clearAccessSession(storage);
  assert.equal(readAccessSession(storage, initialPerfisTreinador), null);
});

test("sessão válida abre somente o perfil correto e parâmetros manipulados retornam ao PIN", () => {
  const teacher = initialPerfisTreinador[0];
  const session = { role: "counselor", profileId: teacher.id };
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: teacher, session, role: "counselor", profileId: teacher.id }), "authenticated");
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: administrativePerfis[0], session, role: "guild-master", profileId: "guild-master" }), "pin");
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: teacher, session, role: "counselor", profileId: "outro-professor" }), "pin");
});

test("estado legado arquivado é interpretado como quarentena de forma idempotente", () => {
  const legacy = [{ ...initialPerfisTreinador[0], archived: true, archivedAt: "2026-08-18T10:00:00.000Z" }];
  const migrated = normalizePerfisTreinador(legacy);
  assert.equal(migrated[0].active, false);
  assert.equal(migrated[0].quarantined, true);
  assert.equal(migrated[0].quarantinedAt, "2026-08-18T10:00:00.000Z");
  assert.equal("archived" in migrated[0], false);
  assert.deepEqual(normalizePerfisTreinador(migrated), migrated);
  assert.deepEqual(normalizePerfisTreinador([]), []);
});

test("quarentena preserva perfil, encerra vínculos, remove acesso e invalida sua sessão", () => {
  const teacher = createPerfilTreinador({ name: "Clara", presentation: "Conselheira", practitionerIds: ["practitioner-ana"] }, () => "teacher-clara", "guild-master");
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  writeAccessSession(storage, teacher);
  const quarentenado = treinadorQuarentena([teacher], teacher.id, "guild-master", "2026-08-19T12:00:00.000Z");
  assert.deepEqual(quarentenado[0].practitionerIds, []);
  assert.equal(quarentenado[0].pin, teacher.pin);
  assert.equal(quarentenado[0].active, false);
  assert.equal(quarentenado[0].quarantined, true);
  assert.equal(canAccessAluno("counselor", teacher.id, "practitioner-ana", quarentenado), false);
  assert.equal(readAccessSession(storage, quarentenado), null);
  assert.deepEqual(treinadorQuarentena([teacher], teacher.id, "counselor", "2026-08-19T12:00:00.000Z"), [teacher]);
});

// C13 (regra do Ricardo): os alunos guardados voltam, se ainda estiverem sem outro professor.
test("restauração recupera o mesmo professor com os alunos guardados", () => {
  const teacher = initialPerfisTreinador[0];
  const quarentenado = treinadorQuarentena([teacher], teacher.id, "guild-master", "2026-08-19T12:00:00.000Z");
  const restored = restoreTreinador(quarentenado, teacher.id, "guild-master");
  assert.equal(restored.length, 1);
  assert.equal(restored[0].id, teacher.id);
  assert.equal(restored[0].active, true);
  assert.equal(restored[0].quarantined, false);
  assert.deepEqual(restored[0].practitionerIds, teacher.practitionerIds);
  assert.deepEqual(restoreTreinador(quarentenado, teacher.id, "counselor"), quarentenado);
});

test("exclusão definitiva exige Mestre, quarentena e a palavra excluir", () => {
  const history = { Ana: [{ id: "history-1", teacherName: "Conselheira" }] };
  const active = initialPerfisTreinador[0];
  const quarentenado = treinadorQuarentena([active], active.id, "guild-master", "2026-08-19T12:00:00.000Z");
  assert.deepEqual(permanentlyDeleteTreinador([active], active.id, "excluir", "guild-master"), [active]);
  assert.deepEqual(permanentlyDeleteTreinador(quarentenado, active.id, "EXCLUIR", "guild-master"), quarentenado);
  assert.deepEqual(permanentlyDeleteTreinador(quarentenado, active.id, "excluir", "counselor"), quarentenado);
  assert.deepEqual(permanentlyDeleteTreinador(quarentenado, active.id, " excluir ", "guild-master"), []);
  assert.deepEqual(history, { Ana: [{ id: "history-1", teacherName: "Conselheira" }] });
});
test("escopo administrativo único entrega todos ao Mestre e somente vínculos ao Conselheiro", () => {
  const alunos = [
    { id: "ana", name: "Ana", active: true, quarantined: false },
    { id: "davi", name: "Davi", active: true, quarantined: false },
    { id: "bia", name: "Bia", active: false, quarantined: false },
  ];
  const emptyTreinador = createPerfilTreinador({ name: "Professor sem turma", practitionerIds: [] }, () => "empty", "guild-master");
  const anaTreinador = createPerfilTreinador({ name: "Professora Ana", practitionerIds: ["ana"] }, () => "ana-teacher", "guild-master");
  const daviTreinador = createPerfilTreinador({ name: "Professor Davi", practitionerIds: ["davi"] }, () => "davi-teacher", "guild-master");
  assert.deepEqual(authorizedAlunosForSession(alunos, "counselor", emptyTreinador.id, [emptyTreinador]), []);
  assert.deepEqual(authorizedAlunosForSession(alunos, "counselor", anaTreinador.id, [anaTreinador]).map(item => item.name), ["Ana"]);
  assert.deepEqual(authorizedAlunosForSession(alunos, "counselor", daviTreinador.id, [daviTreinador]).map(item => item.name), ["Davi"]);
  assert.deepEqual(authorizedAlunosForSession(alunos, "guild-master", "guild-master", []).map(item => item.name), ["Ana", "Davi"]);
});

test("alerta Ciclos concluídos usa o escopo autorizado e não revela Davi sem vínculo", () => {
  // planos guardados pelo id do aluno (Parte B do lote regras-ricardo-lgpd)
  const plans = {
    ana: { totalCycles: 1, workoutIds: ["a"], completed: [{ workoutId: "a" }] },
    davi: { totalCycles: 1, workoutIds: ["b"], completed: [{ workoutId: "b" }] },
  };
  const normalize = plan => plan;
  const ana = [{ id: "ana", name: "Ana", active: true, quarantined: false }];
  const davi = [{ id: "davi", name: "Davi", active: true, quarantined: false }];
  assert.deepEqual(completedCiclosForAlunos(plans, [], normalize), []);
  assert.deepEqual(completedCiclosForAlunos(plans, ana, normalize).map(([id]) => id), ["ana"]);
  assert.deepEqual(completedCiclosForAlunos(plans, davi, normalize).map(([id]) => id), ["davi"]);
  assert.deepEqual(completedCiclosForAlunos(plans, [...ana, ...davi], normalize).map(([id]) => id), ["ana", "davi"]);
});

test("remoção de vínculo elimina ciclos, contadores derivados e indicadores de prescrição", () => {
  const alunos = [{ id: "davi", name: "Davi", active: true, quarantined: false }];
  const linked = createPerfilTreinador({ name: "Professor", practitionerIds: ["davi"] }, () => "teacher", "guild-master");
  const unlinked = updatePerfilTreinador([linked], linked.id, { practitionerIds: [] }, "guild-master");
  const plans = { davi: { totalCycles: 1, workoutIds: ["modelo-a"], completed: [{ workoutId: "modelo-a" }] } };
  const normalize = plan => plan;
  const before = authorizedAlunosForSession(alunos, "counselor", linked.id, [linked]);
  const after = authorizedAlunosForSession(alunos, "counselor", linked.id, unlinked);
  assert.equal(completedCiclosForAlunos(plans, before, normalize).length, 1);
  assert.equal(treinoIsPrescritoForAlunos("modelo-a", plans, before, normalize), true);
  assert.equal(completedCiclosForAlunos(plans, after, normalize).length, 0);
  assert.equal(treinoIsPrescritoForAlunos("modelo-a", plans, after, normalize), false);
});

test("pluralização de vínculos cobre zero, singular e plural", () => {
  assert.equal(alunoLinkLabel(0), "Nenhum aluno vinculado");
  assert.equal(alunoLinkLabel(1), "1 aluno vinculado");
  assert.equal(alunoLinkLabel(2), "2 alunos vinculados");
  assert.equal(alunoLinkLabel(0, true), "Nenhum vínculo preservado");
  assert.equal(alunoLinkLabel(1, true), "1 vínculo preservado");
  assert.equal(alunoLinkLabel(2, true), "2 vínculos preservados");
});
test("A3: busca da escolha de perfil acha o aluno pelo nome e pelo apelido", () => {
  const perfis = [
    { id: "p1", name: "Maria Clara Souza", nickname: "Cacau", role: "practitioner", level: 1 },
    { id: "p2", name: "João Pedro", role: "practitioner", level: 1 },
  ];
  assert.deepEqual(filterPerfisSelecao(perfis, "cacau").map(item => item.id), ["p1"]);
  assert.deepEqual(filterPerfisSelecao(perfis, "souza").map(item => item.id), ["p1"]);
  assert.deepEqual(filterPerfisSelecao(perfis, "joão").map(item => item.id), ["p2"]);
});

test("ordena vários professores alfabeticamente antes dos praticantes e busca pelo rótulo neutro", () => {
  const treinadores = [
    createPerfilTreinador({ name: "Zuleica" }, () => "z", "guild-master"),
    createPerfilTreinador({ name: "André" }, () => "a", "guild-master"),
  ];
  const sorted = sortPerfisSelecao([...treinadores, { name: "Davi", role: "practitioner", level: 50 }, ...administrativePerfis]);
  assert.deepEqual(sorted.map(item => item.name), ["Administrador", "André", "Zuleica", "Davi"]);
  assert.equal(filterPerfisSelecao(treinadores, "professor").length, 2, "\"professor\" acha todos os professores");
  assert.equal(filterPerfisSelecao(treinadores, "treinadora").length, 0, "não há mais rótulo por gênero");
  // Lote modo-base-real (cargos): o rótulo gravado continua "Professor", mas a tela mostra "Treinador";
  // a busca acha pelo que aparece, e o cartão do administrador pelo cargo "Administrador".
  assert.equal(treinadores[0].roleLabel, "Professor", "o valor gravado não muda");
  assert.equal(filterPerfisSelecao(treinadores, "treinador").length, 2, "\"treinador\" acha todos os treinadores");
  assert.deepEqual(filterPerfisSelecao([...treinadores, ...administrativePerfis], "administrador").map(item => item.id), ["guild-master"]);
});

test("lote modo-base-real (cargos): valor gravado antigo aparece como administrador, treinador ou aluno", () => {
  const casos = {
    "Mestre": "Administrador", "Mestre da Guilda": "Administrador", "Mestre da Terra": "Administrador",
    "Comandante da Forja": "Administrador", "Professor administrador": "Administrador",
    "Professor": "Treinador", "Professora": "Treinador", "Conselheiro": "Treinador", "Conselheira": "Treinador",
    "Mentor": "Treinador", "Mentora": "Treinador", "Mentor da Guilda": "Treinador", "Mentora da Guilda": "Treinador",
    "Treinadora": "Treinador", "Praticante": "Aluno",
  };
  for (const [gravado, exibido] of Object.entries(casos)) assert.equal(rotuloCargoExibicao(gravado), exibido, gravado);
  // valor desconhecido (um nome digitado, o "Marcos" de teste) e chave herdada do objeto voltam como estão
  for (const valor of ["Marcos", "Ana", "toString", "constructor", "", undefined]) assert.equal(rotuloCargoExibicao(valor), valor);
  // perfis normalizados continuam gravando "Professor"; a tela mostra "Treinador"
  const [perfil] = normalizePerfisTreinador([{ id: "c9", role: "counselor", name: "Rui", roleLabel: "Conselheira", presentation: "Conselheira" }]);
  assert.equal(perfil.roleLabel, "Professor");
  assert.equal(rotuloCargoExibicao(perfil.roleLabel), "Treinador");
  // o cartão do administrador não depende de valor gravado
  assert.deepEqual([administrativePerfis[0].name, administrativePerfis[0].roleLabel], ["Administrador", "Administrador"]);
  // descrição de conquista já gravada no navegador ("o praticante", "da família") aparece com o texto novo
  assert.equal(descricaoConquistaExibicao("Treinos em que o praticante marcou Tomei café."), "Treinos em que o aluno marcou Tomei café.");
  assert.equal(descricaoConquistaExibicao("Tonelagem acumulada da família Swing."), "Tonelagem acumulada do grupo Swing.");
});
