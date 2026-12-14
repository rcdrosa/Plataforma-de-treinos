import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {readAppSource} from "./helpers/app-source.mjs";

const sources=await Promise.all([
  readAppSource(),
  readFile(new URL("../src/app/globals.css",import.meta.url),"utf8"),
]);
const [page,css]=sources;

test("Hall não renderiza emblemas nem feed antigo de conquistas",()=>{
  for(const marker of ["card-badges","home-badge-feed","home-award-list","Conquistas recentes","Últimas insígnias conquistadas"])assert.doesNotMatch(page,new RegExp(marker));
  assert.match(page,/Dias treinados em \{/);
});

test("perfil não renderiza Salão, cartões, kudos ou feed antigo",()=>{
  for(const marker of ["sidebar-achievements","SALÃO DE CONQUISTAS","received-kudos","Seus kudos","achievement-feed","Dar kudos","Kudos enviado"])assert.doesNotMatch(page,new RegExp(marker));
  assert.match(page,/Próximo treino · /);assert.match(page,/Últimos treinos/);assert.match(page,/Registro de treinos/);
});

test("painel do Mestre não oferece aba, concessão ou administração visual do legado",()=>{
  for(const marker of ["achievement-admin","Lançar conquista","Conceder insígnia","Conquistas lançadas","setAdminAba\(\"achievements\"\)"])assert.doesNotMatch(page,new RegExp(marker));
  assert.match(page,/Painel do treinador/);assert.match(page,/Praticantes/);assert.match(page,/Avatares/);
});

test("modal de praticante não apresenta contadores ou textos visuais do legado",()=>{
  assert.doesNotMatch(page,/insígnias recebidas|kudos recebidos|conquistas, kudos/);
  assert.match(page,/treinos realizados/);assert.match(page,/XP acumulado/);assert.match(page,/registros salvos/);
});

test("feed de tarefas continua presente sem se apresentar como conquista",()=>{
  assert.match(page,/completion-notices/);assert.match(page,/Tarefa concluída/);assert.match(page,/Tarefas concluídas/);assert.doesNotMatch(page,/CONQUISTA DESBLOQUEADA|achievement-trophy/);
});

test("estilos exclusivos do legado saíram e layout restante ocupa a largura",()=>{
  for(const marker of ["card-badges","badge-shelf","feed-card","home-award","sidebar-achievements","received-kudos","kudos-list","achievement-admin","award-preview"])assert.doesNotMatch(css,new RegExp(marker));
  assert.match(css,/\.home-summaries\{display:block/);assert.match(css,/\.profile-home>/);assert.match(css,/\.completion-notices/);
});

test("dados, estado, migração e tipo exclusivos do legado foram removidos",async()=>{
  const types=await readFile(new URL("../src/compartilhado/tipos/index.ts",import.meta.url),"utf8");
  for(const marker of ["createDefaultAchievementAwards","normalizeAchievementAwards","demoAchievementMigrationKey","setAchievementAwards","legacyAchievementPresentationEnabled"])assert.doesNotMatch(page,new RegExp(marker));
  assert.doesNotMatch(types,/export type AchievementAward/);
});

test("novo sistema continua desativado, isolado e sem inventário visual",async()=>{
  const [catalogo,continuous,semanal,sazonal]=await Promise.all(["catalogo-conquistas.mjs","avaliador-conquistas-continuas.mjs","avaliador-semanas-consecutivas.mjs","avaliador-conquistas-temporada.mjs"].map(name=>readFile(new URL(`../src/funcionalidades/gamificacao/${name}`,import.meta.url),"utf8")));
  assert.match(catalogo,/evaluatorActivationDate: null/);for(const name of ["continuous-achievement-evaluator","consecutive-weeks-evaluator","seasonal-achievement-evaluator"])assert.doesNotMatch(page,new RegExp(name));assert.doesNotMatch(page,/achievement inventory|achievement-inventory|Biblioteca visual de Conquistas/i);assert.match(semanal,/freezeFromDay/);assert.match(sazonal,/decemberMinimumCompletedWorkouts/);assert.match(continuous,/evaluateContinuousConquistas/);
});
