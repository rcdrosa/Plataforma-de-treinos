import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { INITIAL_CATALOGO_CONQUISTAS, validateConquistaDefinitionChange } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import {
  INVENTARIO_CONQUISTAS_SCHEMA_VERSION,
  INVENTARIO_CONQUISTAS_STORAGE_KEY,
  inventarioConquistasStructuralContext,
  createEmptyInventarioConquistas,
  incorporateConquistaCandidates,
  normalizeInventarioConquistas,
  validateInventarioConquistas,
} from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";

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
  assert.deepEqual(createEmptyInventarioConquistas("practitioner-1"),{schemaVersion:INVENTARIO_CONQUISTAS_SCHEMA_VERSION,practitionerId:"practitioner-1",items:[],firstEarnedAt:null});
  assert.equal(INVENTARIO_CONQUISTAS_STORAGE_KEY,"terra-conquistas-inventario-v1");
});

test("validação aceita documento íntegro e diagnostica estrutura inválida",()=>{
  const incorporated=incorporateConquistaCandidates(null,[candidate()],"practitioner-1").inventory;
  assert.deepEqual(validateInventarioConquistas(incorporated),[]);
  assert.ok(validateInventarioConquistas({schemaVersion:1,practitionerId:"",items:"x",firstEarnedAt:"hoje"}).length>=2);
});

test("normalização segura cria vazio para entrada inválida sem mutar a origem",()=>{
  const source={bad:true},before=structuredClone(source),result=normalizeInventarioConquistas(source,"practitioner-1");
  assert.deepEqual(source,before);assert.equal(result.compatible,true);assert.deepEqual(result.inventory,createEmptyInventarioConquistas("practitioner-1"));assert.ok(result.diagnostics.some(item=>item.code==="inventory_schema_invalid"));
  const malformed=normalizeInventarioConquistas([],"practitioner-1");assert.equal(malformed.compatible,true);assert.deepEqual(malformed.inventory.items,[]);
});

test("incorporação é idempotente e não duplica o mesmo candidato",()=>{
  const first=incorporateConquistaCandidates(null,[candidate()],"practitioner-1");
  const second=incorporateConquistaCandidates(first.inventory,[candidate()],"practitioner-1");
  assert.equal(first.inventory.items.length,1);assert.deepEqual(second.inventory,first.inventory);assert.deepEqual(second.addedCandidateIds,[]);
});

test("item existente e sua primeira data vencem reavaliação posterior",()=>{
  const first=incorporateConquistaCandidates(null,[candidate()],"practitioner-1").inventory;
  const later=incorporateConquistaCandidates(first,[candidate("candidate-1",{earnedAt:"2026-02-20"})],"practitioner-1").inventory;
  assert.equal(later.items[0].earnedAt,"2026-01-10");assert.equal(later.firstEarnedAt,"2026-01-10");
});

test("reavaliação corrige data anterior preservando ID e sem nova concessão",()=>{const stored=incorporateConquistaCandidates(null,[candidate("candidate-1",{earnedAt:"2026-02-20"})],"practitioner-1").inventory,result=incorporateConquistaCandidates(stored,[candidate()],"practitioner-1");assert.equal(result.inventory.items.length,1);assert.equal(result.inventory.items[0].id,"candidate-1");assert.equal(result.inventory.items[0].earnedAt,"2026-01-10");assert.deepEqual(result.addedCandidateIds,[]);assert.ok(result.diagnostics.some(item=>item.code==="inventory_item_date_corrected"))});

test("ordenação e primeira concessão são determinísticas",()=>{
  const later=candidate("candidate-2",{targetId:"milestone-2",earnedAt:"2026-02-01",requiredValue:20});
  const result=incorporateConquistaCandidates(null,[later,candidate()],"practitioner-1").inventory;
  assert.deepEqual(result.items.map(item=>item.id),["candidate-1","candidate-2"]);assert.equal(result.firstEarnedAt,"2026-01-10");
});

test("duplicata de entrada é diagnosticada e incorporada uma única vez",()=>{
  const result=incorporateConquistaCandidates(null,[candidate(),candidate()],"practitioner-1");
  assert.equal(result.inventory.items.length,1);assert.ok(result.diagnostics.some(item=>item.code==="candidate_duplicate"));
});

test("candidatos inválidos e de outro praticante são tolerados e diagnosticados",()=>{
  const result=incorporateConquistaCandidates(null,[{},candidate("other",{practitionerId:"practitioner-2"})],"practitioner-1");
  assert.equal(result.inventory.items.length,0);assert.ok(result.diagnostics.some(item=>item.code==="candidate_id_invalid"));assert.ok(result.diagnostics.some(item=>item.code==="candidate_practitioner_mismatch"));
});

test("item conquistado permanece mesmo se sua definição não estiver mais ativa",()=>{
  const inventario=incorporateConquistaCandidates(null,[candidate()],"practitioner-1").inventory;
  const normalized=normalizeInventarioConquistas(inventario,"practitioner-1").inventory;
  assert.deepEqual(normalized.items,inventario.items);
});

test("versão futura desconhecida é preservada sem apagamento silencioso",()=>{
  const future={schemaVersion:99,practitionerId:"practitioner-1",items:[{future:true}],futureMetadata:{keep:true}};
  const normalized=normalizeInventarioConquistas(future,"practitioner-1");assert.equal(normalized.compatible,false);assert.deepEqual(normalized.inventory,future);
  const incorporated=incorporateConquistaCandidates(future,[candidate()],"practitioner-1");assert.deepEqual(incorporated.inventory,future);assert.equal(incorporated.addedCandidateIds.length,0);
});

test("contexto técnico identifica primeira concessão e bloqueio estrutural",()=>{
  const inventario=incorporateConquistaCandidates(null,[candidate()],"practitioner-1").inventory,context=inventarioConquistasStructuralContext([inventario]);
  assert.deepEqual(context,{hasAwards:true,validItemCount:1,firstAwardAt:"2026-01-10",structuralChangesLocked:true,editableAfterAward:["name","description","symbolKey","displayOrder"]});
  const definition=INITIAL_CATALOGO_CONQUISTAS.definitions[0];
  assert.equal(validateConquistaDefinitionChange(definition,{...definition,metricKey:"active_months",storageUnit:"month_count",presentationUnit:"month_count"},context.hasAwards).allowed,false);
  assert.equal(validateConquistaDefinitionChange(definition,{...definition,name:"Texto futuro"},context.hasAwards).allowed,true);
});

test("ausência de itens válidos mantém alterações estruturais liberadas",()=>{
  assert.deepEqual(inventarioConquistasStructuralContext([]),{hasAwards:false,validItemCount:0,firstAwardAt:null,structuralChangesLocked:false,editableAfterAward:["name","description","symbolKey","displayOrder"]});
});

test("módulo técnico declara chave mas não acessa armazenamento ou relógio",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/gamificacao/inventario-conquistas.mjs",import.meta.url),"utf8");
  assert.doesNotMatch(source,/localStorage|getItem\(|setItem\(|window\.|Date\.now|new Date\(\)|react|page\.tsx|<section|<button/);
});
