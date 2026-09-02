import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { INITIAL_ACHIEVEMENT_CATALOG, validateAchievementDefinitionChange } from "../app/achievement-catalog.mjs";
import {
  ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,
  ACHIEVEMENT_INVENTORY_STORAGE_KEY,
  achievementInventoryStructuralContext,
  createEmptyAchievementInventory,
  incorporateAchievementCandidates,
  normalizeAchievementInventory,
  validateAchievementInventory,
} from "../app/achievement-inventory.mjs";

const candidate = (id="candidate-1", overrides={}) => ({
  id,
  practitionerId: "practitioner-1",
  definitionId: "definition-1",
  targetId: "milestone-1",
  targetType: "milestone",
  evaluator: "continuous",
  unit: "workout_count",
  requiredValue: 10,
  earnedAt: "2026-01-10",
  trigger: { type:"workout", recordId:"record-10", date:"2026-01-10" },
  structuralVersion: 1,
  eligibility: "eligible",
  ...overrides,
});

test("documento vazio possui schema explícito e nenhum instante implícito",()=>{
  assert.deepEqual(createEmptyAchievementInventory("practitioner-1"),{schemaVersion:ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,practitionerId:"practitioner-1",items:[],firstEarnedAt:null});
  assert.equal(ACHIEVEMENT_INVENTORY_STORAGE_KEY,"rpg-terra-achievement-inventory-v1");
});

test("validação aceita documento íntegro e diagnostica estrutura inválida",()=>{
  const incorporated=incorporateAchievementCandidates(null,[candidate()],"practitioner-1").inventory;
  assert.deepEqual(validateAchievementInventory(incorporated),[]);
  assert.ok(validateAchievementInventory({schemaVersion:1,practitionerId:"",items:"x",firstEarnedAt:"hoje"}).length>=2);
});

test("normalização segura cria vazio para entrada inválida sem mutar a origem",()=>{
  const source={bad:true},before=structuredClone(source),result=normalizeAchievementInventory(source,"practitioner-1");
  assert.deepEqual(source,before);assert.equal(result.compatible,true);assert.deepEqual(result.inventory,createEmptyAchievementInventory("practitioner-1"));assert.ok(result.diagnostics.some(item=>item.code==="inventory_schema_invalid"));
  const malformed=normalizeAchievementInventory([],"practitioner-1");assert.equal(malformed.compatible,true);assert.deepEqual(malformed.inventory.items,[]);
});

test("incorporação é idempotente e não duplica o mesmo candidato",()=>{
  const first=incorporateAchievementCandidates(null,[candidate()],"practitioner-1");
  const second=incorporateAchievementCandidates(first.inventory,[candidate()],"practitioner-1");
  assert.equal(first.inventory.items.length,1);assert.deepEqual(second.inventory,first.inventory);assert.deepEqual(second.addedCandidateIds,[]);
});

test("item existente e sua primeira data vencem reavaliação posterior",()=>{
  const first=incorporateAchievementCandidates(null,[candidate()],"practitioner-1").inventory;
  const later=incorporateAchievementCandidates(first,[candidate("candidate-1",{earnedAt:"2026-02-20"})],"practitioner-1").inventory;
  assert.equal(later.items[0].earnedAt,"2026-01-10");assert.equal(later.firstEarnedAt,"2026-01-10");
});

test("reavaliação corrige data anterior preservando ID e sem nova concessão",()=>{const stored=incorporateAchievementCandidates(null,[candidate("candidate-1",{earnedAt:"2026-02-20"})],"practitioner-1").inventory,result=incorporateAchievementCandidates(stored,[candidate()],"practitioner-1");assert.equal(result.inventory.items.length,1);assert.equal(result.inventory.items[0].id,"candidate-1");assert.equal(result.inventory.items[0].earnedAt,"2026-01-10");assert.deepEqual(result.addedCandidateIds,[]);assert.ok(result.diagnostics.some(item=>item.code==="inventory_item_date_corrected"))});

test("ordenação e primeira concessão são determinísticas",()=>{
  const later=candidate("candidate-2",{targetId:"milestone-2",earnedAt:"2026-02-01",requiredValue:20});
  const result=incorporateAchievementCandidates(null,[later,candidate()],"practitioner-1").inventory;
  assert.deepEqual(result.items.map(item=>item.id),["candidate-1","candidate-2"]);assert.equal(result.firstEarnedAt,"2026-01-10");
});

test("duplicata de entrada é diagnosticada e incorporada uma única vez",()=>{
  const result=incorporateAchievementCandidates(null,[candidate(),candidate()],"practitioner-1");
  assert.equal(result.inventory.items.length,1);assert.ok(result.diagnostics.some(item=>item.code==="candidate_duplicate"));
});

test("candidatos inválidos e de outro praticante são tolerados e diagnosticados",()=>{
  const result=incorporateAchievementCandidates(null,[{},candidate("other",{practitionerId:"practitioner-2"})],"practitioner-1");
  assert.equal(result.inventory.items.length,0);assert.ok(result.diagnostics.some(item=>item.code==="candidate_id_invalid"));assert.ok(result.diagnostics.some(item=>item.code==="candidate_practitioner_mismatch"));
});

test("item conquistado permanece mesmo se sua definição não estiver mais ativa",()=>{
  const inventory=incorporateAchievementCandidates(null,[candidate()],"practitioner-1").inventory;
  const normalized=normalizeAchievementInventory(inventory,"practitioner-1").inventory;
  assert.deepEqual(normalized.items,inventory.items);
});

test("versão futura desconhecida é preservada sem apagamento silencioso",()=>{
  const future={schemaVersion:99,practitionerId:"practitioner-1",items:[{future:true}],futureMetadata:{keep:true}};
  const normalized=normalizeAchievementInventory(future,"practitioner-1");assert.equal(normalized.compatible,false);assert.deepEqual(normalized.inventory,future);
  const incorporated=incorporateAchievementCandidates(future,[candidate()],"practitioner-1");assert.deepEqual(incorporated.inventory,future);assert.equal(incorporated.addedCandidateIds.length,0);
});

test("contexto técnico identifica primeira concessão e bloqueio estrutural",()=>{
  const inventory=incorporateAchievementCandidates(null,[candidate()],"practitioner-1").inventory,context=achievementInventoryStructuralContext([inventory]);
  assert.deepEqual(context,{hasAwards:true,validItemCount:1,firstAwardAt:"2026-01-10",structuralChangesLocked:true,editableAfterAward:["name","description","symbolKey","displayOrder"]});
  const definition=INITIAL_ACHIEVEMENT_CATALOG.definitions[0];
  assert.equal(validateAchievementDefinitionChange(definition,{...definition,metricKey:"active_months",storageUnit:"month_count",presentationUnit:"month_count"},context.hasAwards).allowed,false);
  assert.equal(validateAchievementDefinitionChange(definition,{...definition,name:"Texto futuro"},context.hasAwards).allowed,true);
});

test("ausência de itens válidos mantém alterações estruturais liberadas",()=>{
  assert.deepEqual(achievementInventoryStructuralContext([]),{hasAwards:false,validItemCount:0,firstAwardAt:null,structuralChangesLocked:false,editableAfterAward:["name","description","symbolKey","displayOrder"]});
});

test("módulo técnico declara chave mas não acessa armazenamento ou relógio",async()=>{
  const source=await readFile(new URL("../app/achievement-inventory.mjs",import.meta.url),"utf8");
  assert.doesNotMatch(source,/localStorage|getItem\(|setItem\(|window\.|Date\.now|new Date\(\)|react|page\.tsx|<section|<button/);
});
