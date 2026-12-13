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
import {readAppSource} from "./helpers/app-source.mjs";

test("prioriza Mestre, Conselheiro e depois praticantes por nível e nome", () => {
  const alunos = [
    { name: "Zeca", level: 4, active: true },
    { name: "Ana", level: 8, active: true },
    { name: "Bia", level: 8, active: true },
  ];
  assert.deepEqual(sortPerfisSelecao([...alunos, ...administrativePerfis, ...initialPerfisTreinador]).map(item => item.name), [
    "Mestre da Guilda", "Conselheira", "Ana", "Bia", "Zeca",
  ]);
  assert.deepEqual(filterPerfisSelecao(initialPerfisTreinador, "conselheira").map(item => item.name), ["Conselheira"]);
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
  const perfis = [...administrativePerfis, ...initialPerfisTreinador, { name: "Davi", role: "practitioner", active: true, quarantined: false }];
  const done = date => ({ id: `h-${date}`, date, completedAt: `${date}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A" });
  const ranking = mensalAlunoRanking(perfis, { "Mestre da Guilda": [done("2026-08-01")], Davi: [done("2026-08-02")] }, new Date(2026, 7, 19));
  assert.deepEqual(ranking.map(item => [item.name, item.points]), [["Davi", 1]]);
});

test("Conselheiro e Conselheira compartilham o papel counselor e diferem somente na apresentação", () => {
  const male = createPerfilTreinador({ name: "Bruno", presentation: "Conselheiro" }, () => "teacher-bruno", "guild-master");
  const female = createPerfilTreinador({ name: "Clara", presentation: "Conselheira" }, () => "teacher-clara", "guild-master");
  assert.equal(male.role, "counselor");
  assert.equal(female.role, "counselor");
  assert.equal(male.presentation, "Conselheiro");
  assert.equal(female.presentation, "Conselheira");
  assert.equal(male.pin, "0000");
  assert.equal(female.pin, "0000");
  assert.equal(createPerfilTreinador({ name: "Intruso" }, () => "bad", "counselor"), null);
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

test("restauração recupera o mesmo professor sem recuperar vínculos", () => {
  const teacher = initialPerfisTreinador[0];
  const quarentenado = treinadorQuarentena([teacher], teacher.id, "guild-master", "2026-08-19T12:00:00.000Z");
  const restored = restoreTreinador(quarentenado, teacher.id, "guild-master");
  assert.equal(restored.length, 1);
  assert.equal(restored[0].id, teacher.id);
  assert.equal(restored[0].active, true);
  assert.equal(restored[0].quarantined, false);
  assert.deepEqual(restored[0].practitionerIds, []);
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

test("tela de professores expõe quarentena, duas etapas e mantém apresentação humana", async () => {
  const page = await readAppSource();
  assert.match(page, /Quarentena de professores/);
  assert.match(page, /treinadoresQuarentenados\.length/);
  assert.match(page, /step:"final"/);
  assert.match(page, /Digite excluir para confirmar/);
  assert.match(page, /<EquipeAvatarSelector role="counselor"/);
  assert.match(page, /title="Avatar do Conselheiro"/);
  assert.doesNotMatch(page, /papel counselor/i);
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
  const plans = {
    Ana: { totalCycles: 1, workoutIds: ["a"], completed: [{ workoutId: "a" }] },
    Davi: { totalCycles: 1, workoutIds: ["b"], completed: [{ workoutId: "b" }] },
  };
  const normalize = plan => plan;
  const ana = [{ id: "ana", name: "Ana", active: true, quarantined: false }];
  const davi = [{ id: "davi", name: "Davi", active: true, quarantined: false }];
  assert.deepEqual(completedCiclosForAlunos(plans, [], normalize), []);
  assert.deepEqual(completedCiclosForAlunos(plans, ana, normalize).map(([name]) => name), ["Ana"]);
  assert.deepEqual(completedCiclosForAlunos(plans, davi, normalize).map(([name]) => name), ["Davi"]);
  assert.deepEqual(completedCiclosForAlunos(plans, [...ana, ...davi], normalize).map(([name]) => name), ["Ana", "Davi"]);
});

test("remoção de vínculo elimina ciclos, contadores derivados e indicadores de prescrição", () => {
  const alunos = [{ id: "davi", name: "Davi", active: true, quarantined: false }];
  const linked = createPerfilTreinador({ name: "Professor", practitionerIds: ["davi"] }, () => "teacher", "guild-master");
  const unlinked = updatePerfilTreinador([linked], linked.id, { practitionerIds: [] }, "guild-master");
  const plans = { Davi: { totalCycles: 1, workoutIds: ["modelo-a"], completed: [{ workoutId: "modelo-a" }] } };
  const normalize = plan => plan;
  const before = authorizedAlunosForSession(alunos, "counselor", linked.id, [linked]);
  const after = authorizedAlunosForSession(alunos, "counselor", linked.id, unlinked);
  assert.equal(completedCiclosForAlunos(plans, before, normalize).length, 1);
  assert.equal(treinoIsPrescritoForAlunos("modelo-a", plans, before, normalize), true);
  assert.equal(completedCiclosForAlunos(plans, after, normalize).length, 0);
  assert.equal(treinoIsPrescritoForAlunos("modelo-a", plans, after, normalize), false);
});

test("pluralização de vínculos cobre zero, singular e plural", () => {
  assert.equal(alunoLinkLabel(0), "Nenhum praticante vinculado");
  assert.equal(alunoLinkLabel(1), "1 praticante vinculado");
  assert.equal(alunoLinkLabel(2), "2 praticantes vinculados");
  assert.equal(alunoLinkLabel(0, true), "Nenhum vínculo preservado");
  assert.equal(alunoLinkLabel(1, true), "1 vínculo preservado");
  assert.equal(alunoLinkLabel(2, true), "2 vínculos preservados");
});

test("estado sem vínculos oculta controles individuais e mantém Biblioteca geral", async () => {
  const page = await readAppSource();
  assert.match(page, /completedCiclosForAlunos\(planosCiclo, accessibleAdminAlunos/);
  assert.match(page, /A Biblioteca geral permanece disponível abaixo/);
  assert.match(page, /Biblioteca de treinos/);
  assert.match(page, /prescriptionStudents\.length \? <>/);
  assert.doesNotMatch(page, /O professor perderá/);
  assert.doesNotMatch(page, /vínculo\(s\)/);
});

test("ordena vários professores alfabeticamente antes dos praticantes e busca ambas apresentações", () => {
  const treinadores = [
    createPerfilTreinador({ name: "Zuleica", presentation: "Conselheira" }, () => "z", "guild-master"),
    createPerfilTreinador({ name: "André", presentation: "Conselheiro" }, () => "a", "guild-master"),
  ];
  const sorted = sortPerfisSelecao([...treinadores, { name: "Davi", role: "practitioner", level: 50 }, ...administrativePerfis]);
  assert.deepEqual(sorted.map(item => item.name), ["Mestre da Guilda", "André", "Zuleica", "Davi"]);
  assert.equal(filterPerfisSelecao(treinadores, "conselheiro").length, 1);
  assert.equal(filterPerfisSelecao(treinadores, "conselheira").length, 1);
});

test("Tank permanece classe válida e a tradução vive na origem do cartão", async () => {
  const page = await readAppSource();
  assert.match(page, /"Tank"/);
  assert.doesNotMatch(page, /ACHIEVEMENT DESBLOQUEADO/);
  assert.doesNotMatch(page, /CONQUISTA DESBLOQUEADA/);
  assert.match(page, /Tarefa concluída/);
  assert.match(page, /Quem está cruzando os Portões da Força\?/);
  assert.doesNotMatch(page, /role-access\">ENTRAR/);
  assert.match(page, /pin-role-avatar/);
  assert.match(page, /mountAdministrativePainel &&/);
});

test("cartões administrativos usam o botão inteiro, RR e avatar no padrão do Hall", async () => {
  const {readFile}=await import("node:fs/promises");
  const [page,css]=await Promise.all([
    readAppSource(),
    readFile(new URL("../src/app/globals.css",import.meta.url),"utf8"),
  ]);
  const selecaoPerfil=page.slice(page.indexOf('<div className="student-grid">'),page.indexOf('{!sortedActiveAlunos.length'));
  assert.equal((selecaoPerfil.match(/<button\b/g)||[]).length,1);
  assert.equal((selecaoPerfil.match(/<\/button>/g)||[]).length,1);
  assert.match(selecaoPerfil,/<button className=\{`student-card .*?onClick=\{\(\) => chooseAluno\(item\)\}/);
  assert.match(selecaoPerfil,/perfilRole\(item\) === "guild-master" \? "RR"/);
  assert.match(selecaoPerfil,/<small>\{"roleLabel" in item \? item.roleLabel : item.className\}<\/small>/);
  assert.doesNotMatch(selecaoPerfil,/ENTRAR/);
  assert.match(selecaoPerfil,/perfilRole\(item\) === "practitioner" && <span className="student-stats">/);
  assert.match(page,/params = new URLSearchParams\(\{ papel: perfilRole\(item\) \}\)/);
  // Etapa 4: o endereço sai no formato novo (/entrar/administrador, /entrar/treinador/:id, /aluno/:id), em nova aba.
  assert.match(page,/window.open\(escreverRota\(params, baseDoSite\(\)\), "_blank"\)/);
  assert.doesNotMatch(page,/window.open\(`\$\{window.location.pathname\}\?\$\{params.toString\(\)\}`/);
  assert.match(page,/PinFields value=\{pin\}/);
  assert.match(css,/\.student-card:focus-visible\{outline:3px solid var\(--orange-light\)/);
  assert.match(css,/\.game-avatar\.card\.chromatic-hall,\.role-avatar\.card\{top:-4px;width:239px;height:273px\}/);
  assert.match(css,/@media\(max-width:560px\)\{\.game-avatar\.card\.chromatic-hall,\.role-avatar\.card\{width:230px;height:265px\}/);
  assert.match(css,/\.role-avatar\.card img\{object-fit:contain/);
});
