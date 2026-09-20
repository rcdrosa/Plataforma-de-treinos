import assert from "node:assert/strict";
import test from "node:test";
import { administrativeProfiles, filterHallProfiles, sortHallProfiles } from "../app/hall-profiles.mjs";
import { allowedTrainerTab, can, safeTrainerTab } from "../app/access-control.mjs";
import { monthlyTrainingDays, practitionerMonthlyRanking } from "../app/monthly-frequency.mjs";
import {
  authorizedPractitionersForSession, canAccessPractitioner, clearAccessSession, completedCyclesForPractitioners,
  createTeacherProfile, initialTeacherProfiles, normalizeTeacherProfiles, practitionerLinkLabel,
  permanentlyDeleteTeacher, quarantineTeacher, readAccessSession, resolveAdministrativeAuthPhase, restoreTeacher,
  shouldMountAdministrativePanel, updateTeacherProfile, workoutIsPrescribedForPractitioners, writeAccessSession,
} from "../app/teacher-profiles.mjs";
import { isProfilePinValid } from "../app/profile-pin.mjs";

test("prioriza Mestre, Conselheiro e depois praticantes por nível e nome", () => {
  const practitioners = [
    { name: "Zeca", level: 4, active: true },
    { name: "Ana", level: 8, active: true },
    { name: "Bia", level: 8, active: true },
  ];
  assert.deepEqual(sortHallProfiles([...practitioners, ...administrativeProfiles, ...initialTeacherProfiles]).map(item => item.name), [
    "Mestre da Guilda", "Conselheira", "Ana", "Bia", "Zeca",
  ]);
  assert.deepEqual(filterHallProfiles(initialTeacherProfiles, "conselheira").map(item => item.name), ["Conselheira"]);
});

test("Mestre mantém administração integral e Conselheiro recebe somente competências comprovadas", () => {
  assert.equal(can("guild-master", "practitioners:manage"), true);
  assert.equal(can("guild-master", "workouts:manage"), true);
  assert.equal(can("counselor", "workouts:manage"), true);
  assert.equal(can("counselor", "attendance:manage"), true);
  assert.equal(can("counselor", "practitioners:manage"), false);
  assert.equal(can("guild-master", "teachers:manage"), true);
  assert.equal(can("counselor", "teachers:manage"), false);
  assert.equal(allowedTrainerTab("counselor", "achievements"), false);
  assert.equal(safeTrainerTab("counselor", "practitioners"), "workouts");
  assert.equal(safeTrainerTab("practitioner", "workouts"), null);
});

test("frequência mensal deduplica dias, respeita ano/mês e exclui papéis administrativos", () => {
  assert.equal(monthlyTrainingDays(["2026-08-01", "2026-08-01", "2026-08-02", "2026-07-31"], new Date(2026, 7, 19)), 2);
  assert.equal(monthlyTrainingDays(["2025-08-01"], new Date(2026, 7, 19)), 0);
  const profiles = [...administrativeProfiles, ...initialTeacherProfiles, { name: "Davi", role: "practitioner", active: true, quarantined: false }];
  const ranking = practitionerMonthlyRanking(profiles, { "Mestre da Guilda": ["2026-08-01"], Davi: ["2026-08-02"] }, new Date(2026, 7, 19));
  assert.deepEqual(ranking.map(item => [item.name, item.points]), [["Davi", 1]]);
});

test("Conselheiro e Conselheira compartilham o papel counselor e diferem somente na apresentação", () => {
  const male = createTeacherProfile({ name: "Bruno", presentation: "Conselheiro" }, () => "teacher-bruno", "guild-master");
  const female = createTeacherProfile({ name: "Clara", presentation: "Conselheira" }, () => "teacher-clara", "guild-master");
  assert.equal(male.role, "counselor");
  assert.equal(female.role, "counselor");
  assert.equal(male.presentation, "Conselheiro");
  assert.equal(female.presentation, "Conselheira");
  assert.equal(male.pin, "0000");
  assert.equal(female.pin, "0000");
  assert.equal(createTeacherProfile({ name: "Intruso" }, () => "bad", "counselor"), null);
});

test("somente Mestre cria e remove vínculos; remoção preserva dados históricos externos", () => {
  const history = { Ana: [{ id: "history-1" }] };
  const teacher = createTeacherProfile({ name: "Clara", presentation: "Conselheira", practitionerIds: ["practitioner-ana"] }, () => "teacher-clara", "guild-master");
  assert.equal(canAccessPractitioner("counselor", teacher.id, "practitioner-ana", [teacher]), true);
  assert.equal(canAccessPractitioner("counselor", teacher.id, "practitioner-davi", [teacher]), false);
  const refused = updateTeacherProfile([teacher], teacher.id, { practitionerIds: [] }, "counselor");
  assert.deepEqual(refused[0].practitionerIds, ["practitioner-ana"]);
  const updated = updateTeacherProfile([teacher], teacher.id, { practitionerIds: [] }, "guild-master");
  assert.equal(canAccessPractitioner("counselor", teacher.id, "practitioner-ana", updated), false);
  assert.deepEqual(history, { Ana: [{ id: "history-1" }] });
});

test("permite professor sem vínculo e múltiplos Conselheiros no mesmo praticante", () => {
  const empty = createTeacherProfile({ name: "Sem turma", practitionerIds: [] }, () => "empty", "guild-master");
  const first = createTeacherProfile({ name: "Aline", practitionerIds: ["practitioner-davi"] }, () => "first", "guild-master");
  const second = createTeacherProfile({ name: "Beto", practitionerIds: ["practitioner-davi"] }, () => "second", "guild-master");
  assert.equal(canAccessPractitioner("counselor", empty.id, "practitioner-davi", [empty]), false);
  assert.equal(canAccessPractitioner("counselor", first.id, "practitioner-davi", [first, second]), true);
  assert.equal(canAccessPractitioner("counselor", second.id, "practitioner-davi", [first, second]), true);
});

test("sessão valida papel e identificador e bloqueia reutilização como Mestre", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const teacher = normalizeTeacherProfiles(initialTeacherProfiles)[0];
  writeAccessSession(storage, teacher);
  assert.deepEqual(readAccessSession(storage, [teacher]), { role: "counselor", profileId: teacher.id });
  assert.notEqual(readAccessSession(storage, [teacher])?.role, "guild-master");
  values.set("rpg-terra-access-session-v1", JSON.stringify({ role: "guild-master", profileId: teacher.id }));
  assert.equal(readAccessSession(storage, [teacher]), null);
  values.set("rpg-terra-access-session-v1", JSON.stringify({ role: "counselor", profileId: "missing" }));
  assert.equal(readAccessSession(storage, [teacher]), null);
});

test("fases administrativas são exclusivas e painel não monta antes da autenticação", () => {
  const master = administrativeProfiles[0];
  assert.equal(resolveAdministrativeAuthPhase({ ready: false, profile: master, session: null, role: "guild-master", profileId: master.id }), "loading");
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: master, session: null, role: "guild-master", profileId: master.id }), "pin");
  assert.equal(shouldMountAdministrativePanel("pin", true), false);
  assert.equal(shouldMountAdministrativePanel("loading", true), false);
  assert.equal(shouldMountAdministrativePanel("denied", true), false);
  assert.equal(shouldMountAdministrativePanel("authenticated", true), true);
});

test("PIN administrativo aceita 0000, rejeita incorreto e logout remove sessão", () => {
  assert.equal(isProfilePinValid("0000", administrativeProfiles[0].pin), true);
  assert.equal(isProfilePinValid("1000", administrativeProfiles[0].pin), false);
  assert.equal(administrativeProfiles[0].avatarSrc, "/avatars/guild-master.png");
  assert.equal(initialTeacherProfiles[0].avatarSrc, "/avatars/counselor.png");
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  writeAccessSession(storage, administrativeProfiles[0]);
  assert.ok(readAccessSession(storage, initialTeacherProfiles));
  clearAccessSession(storage);
  assert.equal(readAccessSession(storage, initialTeacherProfiles), null);
});

test("sessão válida abre somente o perfil correto e parâmetros manipulados retornam ao PIN", () => {
  const teacher = initialTeacherProfiles[0];
  const session = { role: "counselor", profileId: teacher.id };
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: teacher, session, role: "counselor", profileId: teacher.id }), "authenticated");
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: administrativeProfiles[0], session, role: "guild-master", profileId: "guild-master" }), "pin");
  assert.equal(resolveAdministrativeAuthPhase({ ready: true, profile: teacher, session, role: "counselor", profileId: "outro-professor" }), "pin");
});

test("estado legado arquivado é interpretado como quarentena de forma idempotente", () => {
  const legacy = [{ ...initialTeacherProfiles[0], archived: true, archivedAt: "2026-08-18T10:00:00.000Z" }];
  const migrated = normalizeTeacherProfiles(legacy);
  assert.equal(migrated[0].active, false);
  assert.equal(migrated[0].quarantined, true);
  assert.equal(migrated[0].quarantinedAt, "2026-08-18T10:00:00.000Z");
  assert.equal("archived" in migrated[0], false);
  assert.deepEqual(normalizeTeacherProfiles(migrated), migrated);
  assert.deepEqual(normalizeTeacherProfiles([]), []);
});

test("quarentena preserva perfil e vínculos, remove acesso e invalida sua sessão", () => {
  const teacher = createTeacherProfile({ name: "Clara", presentation: "Conselheira", practitionerIds: ["practitioner-ana"] }, () => "teacher-clara", "guild-master");
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  writeAccessSession(storage, teacher);
  const quarantined = quarantineTeacher([teacher], teacher.id, "guild-master", "2026-08-19T12:00:00.000Z");
  assert.deepEqual(quarantined[0].practitionerIds, teacher.practitionerIds);
  assert.equal(quarantined[0].pin, teacher.pin);
  assert.equal(quarantined[0].active, false);
  assert.equal(quarantined[0].quarantined, true);
  assert.equal(canAccessPractitioner("counselor", teacher.id, "practitioner-ana", quarantined), false);
  assert.equal(readAccessSession(storage, quarantined), null);
  assert.deepEqual(quarantineTeacher([teacher], teacher.id, "counselor", "2026-08-19T12:00:00.000Z"), [teacher]);
});

test("restauração recupera o mesmo professor sem duplicar vínculos", () => {
  const teacher = initialTeacherProfiles[0];
  const quarantined = quarantineTeacher([teacher], teacher.id, "guild-master", "2026-08-19T12:00:00.000Z");
  const restored = restoreTeacher(quarantined, teacher.id, "guild-master");
  assert.equal(restored.length, 1);
  assert.equal(restored[0].id, teacher.id);
  assert.equal(restored[0].active, true);
  assert.equal(restored[0].quarantined, false);
  assert.deepEqual(restored[0].practitionerIds, teacher.practitionerIds);
  assert.deepEqual(restoreTeacher(quarantined, teacher.id, "counselor"), quarantined);
});

test("exclusão definitiva exige Mestre, quarentena e a palavra excluir", () => {
  const history = { Ana: [{ id: "history-1", teacherName: "Conselheira" }] };
  const active = initialTeacherProfiles[0];
  const quarantined = quarantineTeacher([active], active.id, "guild-master", "2026-08-19T12:00:00.000Z");
  assert.deepEqual(permanentlyDeleteTeacher([active], active.id, "excluir", "guild-master"), [active]);
  assert.deepEqual(permanentlyDeleteTeacher(quarantined, active.id, "EXCLUIR", "guild-master"), quarantined);
  assert.deepEqual(permanentlyDeleteTeacher(quarantined, active.id, "excluir", "counselor"), quarantined);
  assert.deepEqual(permanentlyDeleteTeacher(quarantined, active.id, " excluir ", "guild-master"), []);
  assert.deepEqual(history, { Ana: [{ id: "history-1", teacherName: "Conselheira" }] });
});

test("tela de professores expõe quarentena, duas etapas e mantém apresentação humana", async () => {
  const page = await import("node:fs/promises").then(fs => fs.readFile(new URL("../app/page.tsx", import.meta.url), "utf8"));
  assert.match(page, /Quarentena de professores/);
  assert.match(page, /quarantinedTeachers\.length/);
  assert.match(page, /step:"final"/);
  assert.match(page, /Digite excluir para confirmar/);
  assert.match(page, /<TeamAvatarSelector role="counselor"/);
  assert.match(page, /title="Avatar do Conselheiro"/);
  assert.doesNotMatch(page, /papel counselor/i);
});

test("escopo administrativo único entrega todos ao Mestre e somente vínculos ao Conselheiro", () => {
  const practitioners = [
    { id: "ana", name: "Ana", active: true, quarantined: false },
    { id: "davi", name: "Davi", active: true, quarantined: false },
    { id: "bia", name: "Bia", active: false, quarantined: false },
  ];
  const emptyTeacher = createTeacherProfile({ name: "Professor sem turma", practitionerIds: [] }, () => "empty", "guild-master");
  const anaTeacher = createTeacherProfile({ name: "Professora Ana", practitionerIds: ["ana"] }, () => "ana-teacher", "guild-master");
  const daviTeacher = createTeacherProfile({ name: "Professor Davi", practitionerIds: ["davi"] }, () => "davi-teacher", "guild-master");
  assert.deepEqual(authorizedPractitionersForSession(practitioners, "counselor", emptyTeacher.id, [emptyTeacher]), []);
  assert.deepEqual(authorizedPractitionersForSession(practitioners, "counselor", anaTeacher.id, [anaTeacher]).map(item => item.name), ["Ana"]);
  assert.deepEqual(authorizedPractitionersForSession(practitioners, "counselor", daviTeacher.id, [daviTeacher]).map(item => item.name), ["Davi"]);
  assert.deepEqual(authorizedPractitionersForSession(practitioners, "guild-master", "guild-master", []).map(item => item.name), ["Ana", "Davi"]);
});

test("alerta Ciclos concluídos usa o escopo autorizado e não revela Davi sem vínculo", () => {
  const plans = {
    Ana: { totalCycles: 1, workoutIds: ["a"], completed: [{ workoutId: "a" }] },
    Davi: { totalCycles: 1, workoutIds: ["b"], completed: [{ workoutId: "b" }] },
  };
  const normalize = plan => plan;
  const ana = [{ id: "ana", name: "Ana", active: true, quarantined: false }];
  const davi = [{ id: "davi", name: "Davi", active: true, quarantined: false }];
  assert.deepEqual(completedCyclesForPractitioners(plans, [], normalize), []);
  assert.deepEqual(completedCyclesForPractitioners(plans, ana, normalize).map(([name]) => name), ["Ana"]);
  assert.deepEqual(completedCyclesForPractitioners(plans, davi, normalize).map(([name]) => name), ["Davi"]);
  assert.deepEqual(completedCyclesForPractitioners(plans, [...ana, ...davi], normalize).map(([name]) => name), ["Ana", "Davi"]);
});

test("remoção de vínculo elimina ciclos, contadores derivados e indicadores de prescrição", () => {
  const practitioners = [{ id: "davi", name: "Davi", active: true, quarantined: false }];
  const linked = createTeacherProfile({ name: "Professor", practitionerIds: ["davi"] }, () => "teacher", "guild-master");
  const unlinked = updateTeacherProfile([linked], linked.id, { practitionerIds: [] }, "guild-master");
  const plans = { Davi: { totalCycles: 1, workoutIds: ["modelo-a"], completed: [{ workoutId: "modelo-a" }] } };
  const normalize = plan => plan;
  const before = authorizedPractitionersForSession(practitioners, "counselor", linked.id, [linked]);
  const after = authorizedPractitionersForSession(practitioners, "counselor", linked.id, unlinked);
  assert.equal(completedCyclesForPractitioners(plans, before, normalize).length, 1);
  assert.equal(workoutIsPrescribedForPractitioners("modelo-a", plans, before, normalize), true);
  assert.equal(completedCyclesForPractitioners(plans, after, normalize).length, 0);
  assert.equal(workoutIsPrescribedForPractitioners("modelo-a", plans, after, normalize), false);
});

test("pluralização de vínculos cobre zero, singular e plural", () => {
  assert.equal(practitionerLinkLabel(0), "Nenhum praticante vinculado");
  assert.equal(practitionerLinkLabel(1), "1 praticante vinculado");
  assert.equal(practitionerLinkLabel(2), "2 praticantes vinculados");
  assert.equal(practitionerLinkLabel(0, true), "Nenhum vínculo preservado");
  assert.equal(practitionerLinkLabel(1, true), "1 vínculo preservado");
  assert.equal(practitionerLinkLabel(2, true), "2 vínculos preservados");
});

test("estado sem vínculos oculta controles individuais e mantém Biblioteca geral", async () => {
  const page = await import("node:fs/promises").then(fs => fs.readFile(new URL("../app/page.tsx", import.meta.url), "utf8"));
  assert.match(page, /completedCyclesForPractitioners\(cyclePlans, accessibleAdminStudents/);
  assert.match(page, /A Biblioteca geral permanece disponível abaixo/);
  assert.match(page, /Biblioteca de treinos/);
  assert.match(page, /accessibleAdminStudents\.length \? <>/);
  assert.doesNotMatch(page, /O professor perderá/);
  assert.doesNotMatch(page, /vínculo\(s\)/);
});

test("ordena vários professores alfabeticamente antes dos praticantes e busca ambas apresentações", () => {
  const teachers = [
    createTeacherProfile({ name: "Zuleica", presentation: "Conselheira" }, () => "z", "guild-master"),
    createTeacherProfile({ name: "André", presentation: "Conselheiro" }, () => "a", "guild-master"),
  ];
  const sorted = sortHallProfiles([...teachers, { name: "Davi", role: "practitioner", level: 50 }, ...administrativeProfiles]);
  assert.deepEqual(sorted.map(item => item.name), ["Mestre da Guilda", "André", "Zuleica", "Davi"]);
  assert.equal(filterHallProfiles(teachers, "conselheiro").length, 1);
  assert.equal(filterHallProfiles(teachers, "conselheira").length, 1);
});

test("Tank permanece classe válida e a tradução vive na origem do cartão", async () => {
  const page = await import("node:fs/promises").then(fs => fs.readFile(new URL("../app/page.tsx", import.meta.url), "utf8"));
  assert.match(page, /"Tank"/);
  assert.doesNotMatch(page, /ACHIEVEMENT DESBLOQUEADO/);
  assert.doesNotMatch(page, /CONQUISTA DESBLOQUEADA/);
  assert.match(page, /TAREFA CONCLUÍDA/);
  assert.match(page, /Quem está cruzando os Portões da Força\?/);
  assert.doesNotMatch(page, /role-access\">ENTRAR/);
  assert.match(page, /pin-role-avatar/);
  assert.match(page, /mountAdministrativePanel &&/);
});

test("cartões administrativos usam o botão inteiro, RR e avatar no padrão do Hall", async () => {
  const {readFile}=await import("node:fs/promises");
  const [page,css]=await Promise.all([
    readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),
    readFile(new URL("../app/globals.css",import.meta.url),"utf8"),
  ]);
  const hall=page.slice(page.indexOf('<div className="student-grid">'),page.indexOf('{!sortedActiveStudents.length'));
  assert.equal((hall.match(/<button\b/g)||[]).length,1);
  assert.equal((hall.match(/<\/button>/g)||[]).length,1);
  assert.match(hall,/<button className=\{`student-card .*?onClick=\{\(\) => chooseStudent\(item\)\}/);
  assert.match(hall,/profileRole\(item\) === "guild-master" \? "RR"/);
  assert.match(hall,/<small>\{"roleLabel" in item \? item.roleLabel : item.className\}<\/small>/);
  assert.doesNotMatch(hall,/ENTRAR/);
  assert.match(hall,/profileRole\(item\) === "practitioner" && <span className="student-stats">/);
  assert.match(page,/params = new URLSearchParams\(\{ papel: profileRole\(item\) \}\)/);
  assert.match(page,/window.open\(`\$\{window.location.pathname\}\?\$\{params.toString\(\)\}`, "_blank"\)/);
  assert.match(page,/PinFields value=\{pin\}/);
  assert.match(css,/\.student-card:focus-visible\{outline:3px solid var\(--orange-light\)/);
  assert.match(css,/\.game-avatar\.card\.chromatic-hall,\.role-avatar\.card\{top:-4px;width:239px;height:273px\}/);
  assert.match(css,/@media\(max-width:560px\)\{\.game-avatar\.card\.chromatic-hall,\.role-avatar\.card\{width:230px;height:265px\}/);
  assert.match(css,/\.role-avatar\.card img\{object-fit:contain/);
});
