import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sources=await Promise.all([
  readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),
  readFile(new URL("../app/globals.css",import.meta.url),"utf8"),
]);
const [page,css]=sources;

test("Hall não renderiza emblemas nem feed antigo de conquistas",()=>{
  for(const marker of ["card-badges","home-badge-feed","home-award-list","Conquistas recentes","Últimas insígnias conquistadas"])assert.doesNotMatch(page,new RegExp(marker));
  assert.match(page,/FREQUÊNCIA DO MÊS/);
});

test("perfil não renderiza Salão, cartões, kudos ou feed antigo",()=>{
  for(const marker of ["sidebar-achievements","SALÃO DE CONQUISTAS","received-kudos","Seus kudos","achievement-feed","Dar kudos","Kudos enviado"])assert.doesNotMatch(page,new RegExp(marker));
  assert.match(page,/CICLO DE TREINO/);assert.match(page,/Últimos treinos/);assert.match(page,/Registro de treinos/);
});

test("painel do Mestre não oferece aba, concessão ou administração visual do legado",()=>{
  for(const marker of ["achievement-admin","Lançar conquista","Conceder insígnia","Conquistas lançadas","setAdminTab\(\"achievements\"\)"])assert.doesNotMatch(page,new RegExp(marker));
  assert.match(page,/Painel do treinador/);assert.match(page,/Praticantes/);assert.match(page,/Avatares/);
});

test("modal de praticante não apresenta contadores ou textos visuais do legado",()=>{
  assert.doesNotMatch(page,/insígnias recebidas|kudos recebidos|conquistas, kudos/);
  assert.match(page,/treinos realizados/);assert.match(page,/XP acumulado/);assert.match(page,/registros salvos/);
});

test("feed de tarefas continua presente sem se apresentar como conquista",()=>{
  assert.match(page,/completion-notices/);assert.match(page,/TAREFA CONCLUÍDA/);assert.match(page,/Tarefas concluídas/);assert.doesNotMatch(page,/CONQUISTA DESBLOQUEADA|achievement-trophy/);
});

test("estilos exclusivos do legado saíram e layout restante ocupa a largura",()=>{
  for(const marker of ["card-badges","badge-shelf","feed-card","home-award","sidebar-achievements","received-kudos","kudos-list","achievement-admin","award-preview"])assert.doesNotMatch(css,new RegExp(marker));
  assert.match(css,/\.home-summaries\{display:block/);assert.match(css,/\.profile-home>/);assert.match(css,/\.completion-notices/);
});

test("chave, dados, tipo, normalização e compatibilidade antiga permanecem",async()=>{
  const types=await readFile(new URL("../types/index.ts",import.meta.url),"utf8");
  assert.match(page,/createDefaultAchievementAwards/);assert.match(page,/achievementId: "five-bars"/);assert.match(page,/normalizeAchievementAwards/);assert.match(page,/"rpg-terra-achievements"/);assert.match(page,/demoAchievementMigrationKey/);assert.match(page,/setAchievementAwards\(nextAwards\)/);assert.match(types,/export type AchievementAward/);
});

test("efeito antigo permanece desativado e não calcula contadores removidos",()=>{
  assert.match(page,/const legacyAchievementPresentationEnabled = false/);
  assert.match(page,/if \(!legacyAchievementPresentationEnabled\) return;\s*const storedAwards/);
  assert.doesNotMatch(page,/achievements: awards\.length|kudos: awards\.reduce/);
});

test("novo sistema continua desativado, isolado e sem inventário visual",async()=>{
  const [catalog,continuous,weekly,seasonal]=await Promise.all(["achievement-catalog.mjs","continuous-achievement-evaluator.mjs","consecutive-weeks-evaluator.mjs","seasonal-achievement-evaluator.mjs"].map(name=>readFile(new URL(`../app/${name}`,import.meta.url),"utf8")));
  assert.match(catalog,/evaluatorActivationDate: null/);for(const name of ["continuous-achievement-evaluator","consecutive-weeks-evaluator","seasonal-achievement-evaluator"])assert.doesNotMatch(page,new RegExp(name));assert.doesNotMatch(page,/achievement inventory|achievement-inventory|Biblioteca visual de Conquistas/i);assert.match(weekly,/freezeFromDay/);assert.match(seasonal,/decemberMinimumCompletedWorkouts/);assert.match(continuous,/evaluateContinuousAchievements/);
});
