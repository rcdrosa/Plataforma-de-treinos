export const CATALOGO_EXERCICIOS_KEY = "terra-exercicios-catalogo";
export const QUARENTENA_EXERCICIOS_KEY = "terra-exercicios-quarentena-v1";
export const EXERCICIO_FILTER_OPTIONS_KEY = "terra-exercicios-filtros-v1";
export const CATALOGO_EXERCICIOS_TRANSFER_KEY = "terra-pendente-transferencia-exercicios-v1";
export const EXERCICIO_INSTRUCTION_LIMIT = 300;
export const EXERCICIO_FILTER_TYPES = ["equipment", "movementPattern", "category", "achievementFamily"];
const defaults = { equipment: ["Peso corporal", "Kettlebell", "Halter", "Barra", "Anilha", "Elástico", "Argolas", "Barra fixa", "Banco", "Caixa", "Bola", "Corda"], movementPattern: ["Agachar", "Empurrar", "Puxar", "Levantar", "Carregar", "Locomover", "Rotacionar", "Estabilizar", "Saltar"], category: ["Força", "Potência", "Mobilidade", "Estabilidade", "Condicionamento", "Aquecimento", "Técnica"], achievementFamily: ["Agachamento", "Levantamento terra", "Swing", "Caminhada do fazendeiro", "Barra fixa", "Apoios", "Abdominais"] };

export function normalizeBibliotecaNome(value) { return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR"); }
function stableOptionId(type, label) { return `${type}-${normalizeBibliotecaNome(label).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`; }
export const FAMILIA_CONQUISTA_IDS = Object.freeze({ squat: stableOptionId("achievementFamily", "Agachamento"), deadlift: stableOptionId("achievementFamily", "Levantamento terra"), swing: stableOptionId("achievementFamily", "Swing"), farmerWalk: stableOptionId("achievementFamily", "Caminhada do fazendeiro"), pullUp: stableOptionId("achievementFamily", "Barra fixa"), supports: stableOptionId("achievementFamily", "Apoios"), abdominals: stableOptionId("achievementFamily", "Abdominais") });
export const TEST_EXERCICIO_IDS = Object.freeze({ squat:"catalog-exercise-test-squat",deadlift:"catalog-exercise-test-deadlift",swing:"catalog-exercise-test-swing",farmerWalk:"catalog-exercise-test-farmer-walk",pullUp:"catalog-exercise-test-pull-up",support:"catalog-exercise-test-support",abdominal:"catalog-exercise-test-abdominal",isometricAbdominal:"catalog-exercise-test-isometric-abdominal" });
export const INITIAL_TEST_EXERCICIOS = Object.freeze([
  { id:TEST_EXERCICIO_IDS.squat,name:"Teste de agachamento",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat] },
  { id:TEST_EXERCICIO_IDS.deadlift,name:"Teste de levantamento terra",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.deadlift] },
  { id:TEST_EXERCICIO_IDS.swing,name:"Teste de swing",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.swing] },
  { id:TEST_EXERCICIO_IDS.farmerWalk,name:"Teste de caminhada do fazendeiro",measureType:"distance",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.farmerWalk] },
  { id:TEST_EXERCICIO_IDS.pullUp,name:"Teste de barra fixa",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.pullUp] },
  { id:TEST_EXERCICIO_IDS.support,name:"Teste de apoio",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.supports] },
  { id:TEST_EXERCICIO_IDS.abdominal,name:"Teste de abdominal",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.abdominals] },
  { id:TEST_EXERCICIO_IDS.isometricAbdominal,name:"Teste de abdominal isométrico",measureType:"time",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.abdominals] },
].map(item=>Object.freeze({ ...item, achievementFamilyIds:Object.freeze([...item.achievementFamilyIds]), laterality:"bilateral", equipmentId:"", movementPatternId:"", categoryId:"", instruction:"", prescription:"", prescriptionUnit:item.measureType==="time"?"s":item.measureType==="distance"?"m":"rep", isTestData:true })));

export function seedInitialTestExercicios(active, unavailable=[]) { const occupied=[...active,...unavailable]; const ids=new Set(occupied.map(item=>item.id)); const names=new Set(occupied.map(item=>normalizeBibliotecaNome(item.name))); const missing=INITIAL_TEST_EXERCICIOS.filter(item=>!ids.has(item.id)&&!names.has(normalizeBibliotecaNome(item.name))).map(item=>normalizeExercicioCatalogo(item)); return missing.length?[...active,...missing]:active; }
export function readCatalogoExercicios(storage,fallback=[]) { const raw=storage.getItem(CATALOGO_EXERCICIOS_KEY); if(!raw)return fallback.map((item,index)=>normalizeExercicioCatalogo(item,index)); try { const parsed=JSON.parse(raw); return Array.isArray(parsed)?parsed.map((item,index)=>normalizeExercicioCatalogo(item,index)):fallback.map((item,index)=>normalizeExercicioCatalogo(item,index)); } catch { return fallback.map((item,index)=>normalizeExercicioCatalogo(item,index)); } }
export function readQuarentenaExercicios(storage) { const raw=storage.getItem(QUARENTENA_EXERCICIOS_KEY); if(!raw)return[]; try { const parsed=JSON.parse(raw); return Array.isArray(parsed)?parsed.filter(entry=>entry?.exercise).map((entry,index)=>({...entry,exercise:normalizeExercicioCatalogo(entry.exercise,index)})):[]; } catch { return[]; } }
export function persistCatalogoExercicios(storage,active) { storage.setItem(CATALOGO_EXERCICIOS_KEY,JSON.stringify(active)); }
export function commitCatalogoExerciciosTransfer(storage,active,quarentena) { const journal={active,quarantine: quarentena}; storage.setItem(CATALOGO_EXERCICIOS_TRANSFER_KEY,JSON.stringify(journal)); persistCatalogoExercicios(storage,active); storage.setItem(QUARENTENA_EXERCICIOS_KEY,JSON.stringify(quarentena)); storage.removeItem(CATALOGO_EXERCICIOS_TRANSFER_KEY); }
export function recoverCatalogoExerciciosTransfer(storage) { const raw=storage.getItem(CATALOGO_EXERCICIOS_TRANSFER_KEY); if(!raw)return false; const journal=JSON.parse(raw); commitCatalogoExerciciosTransfer(storage,journal.active||[],journal.quarantine||[]); return true; }
export function hydrateAndSeedCatalogoExercicios(storage,fallback=[]) { recoverCatalogoExerciciosTransfer(storage); const active=readCatalogoExercicios(storage,fallback); const quarentena=readQuarentenaExercicios(storage); const seeded=seedInitialTestExercicios(active,quarentena.map(entry=>entry.exercise)); if(seeded!==active)persistCatalogoExercicios(storage,seeded); return {active:seeded,quarantine: quarentena}; }
export function initialExercicioFilterOptions() { return Object.fromEntries(EXERCICIO_FILTER_TYPES.map(type => [type, defaults[type].map(label => ({ id: stableOptionId(type, label), label, archived: false, builtIn: true }))])); }
export function normalizeExercicioFilterOptions(value) {
  const source = value && typeof value === "object" ? value : {}; const initial = initialExercicioFilterOptions();
  return Object.fromEntries(EXERCICIO_FILTER_TYPES.map(type => { const custom = Array.isArray(source[type]) ? source[type] : []; const merged = [...custom.map((item, index) => ({ id: String(item?.id || `${type}-custom-${index}`), label: String(item?.label || "").trim(), archived: Boolean(item?.archived), builtIn: Boolean(item?.builtIn) })).filter(item => item.label), ...initial[type]]; const seen = new Set(); return [type, merged.filter(item => { const key = normalizeBibliotecaNome(item.label); if (seen.has(key)) return false; seen.add(key); return true; })]; }));
}
const COMPARAR_OPCOES = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
/**
 * Item 4 (pedido do Ricardo): as opções de filtro em ordem alfabética, SÓ para mostrar (sem diferença de acento nem de maiúscula).
 * Devolve listas novas; o que está guardado (ordem, ids, nomes) não muda: quem grava usa as opções sem passar por aqui.
 */
export function opcoesFiltroParaExibir(options) { return Object.fromEntries(Object.entries(options).map(([type, list]) => [type, [...list].sort((a, b) => COMPARAR_OPCOES.compare(a.label, b.label))])); }
export function measureTypeFromExercicio(exercicio) { if (["repetitions", "time", "distance"].includes(exercicio?.measureType)) return exercicio.measureType; if (exercicio?.prescriptionUnit === "s" || /\d\s*s\b/i.test(exercicio?.prescription || "")) return "time"; if (exercicio?.prescriptionUnit === "m" || /\d\s*m\b/i.test(exercicio?.prescription || "")) return "distance"; return "repetitions"; }
export function normalizeExercicioCatalogo(item, index = 0) { const instruction = String(item?.instruction || "").trim().slice(0, EXERCICIO_INSTRUCTION_LIMIT); const familiaSource=Array.isArray(item?.achievementFamilyIds)?item.achievementFamilyIds:typeof item?.achievementFamilyId==="string"?[item.achievementFamilyId]:[],familiaConquistaIds = [...new Set(familiaSource.map(String).filter(Boolean))]; return { ...item, id: String(item?.id || `catalog-exercise-legacy-${index}`), name: String(item?.name || "Exercício"), laterality: item?.laterality === "unilateral" ? "unilateral" : "bilateral", measureType: measureTypeFromExercicio(item), equipmentId: item?.equipmentId || "", movementPatternId: item?.movementPatternId || "", categoryId: item?.categoryId || "", achievementFamilyIds: familiaConquistaIds, isTestData: item?.isTestData === true, instruction }; }
/** @param {string|null} [ownId] */
export function findExercicioNomeConflict(name, active, quarentena, ownId = null) { const key = normalizeBibliotecaNome(name); return [...active, ...quarentena.map(entry => entry.exercise || entry)].find(item => item.id !== ownId && normalizeBibliotecaNome(item.name) === key) || null; }
export function legacyExercicioDuplicateGroups(exercicios) { const groups = new Map(); exercicios.forEach(item => { const key=normalizeBibliotecaNome(item.name); groups.set(key,[...(groups.get(key)||[]),item]); }); return [...groups.values()].filter(group=>group.length>1); }
/** @param {string|null} [ownId] */
export function validateExercicioCatalogo(draft, active = [], quarentena = [], ownId = null) { if (!String(draft?.name || "").trim()) return { valid: false, reason: "name" }; if (!["bilateral", "unilateral"].includes(draft?.laterality)) return { valid: false, reason: "laterality" }; if (!["repetitions", "time", "distance"].includes(draft?.measureType)) return { valid: false, reason: "measureType" }; if (String(draft?.instruction || "").length > EXERCICIO_INSTRUCTION_LIMIT) return { valid: false, reason: "instruction" }; const conflict = findExercicioNomeConflict(draft.name, active, quarentena, ownId); return conflict ? { valid: false, reason: "duplicate", conflict } : { valid: true }; }
export function duplicateExercicioCatalogo(active, exercicio, createId, now = new Date().toISOString()) { let suffix=1,name; do { name=`${exercicio.name} — cópia${suffix===1?"":` ${suffix}`}`; suffix+=1; } while(findExercicioNomeConflict(name,active,[])); return { ...normalizeExercicioCatalogo(exercicio), id:createId(), name, createdAt:now, updatedAt:now }; }
/** @param {{search?:string,equipment?:string[],movementPattern?:string[],category?:string[]}} [filters] */
export function filterExerciciosCatalogo(exercicios, filters={}) { const {search="",equipment=[],movementPattern: movimentoPattern=[],category: categoria=[],achievementFamily: familiaConquista=[]}=filters; const query=normalizeBibliotecaNome(search); return exercicios.filter(item=>!query||normalizeBibliotecaNome(item.name).includes(query)).filter(item=>!equipment.length||equipment.includes(item.equipmentId)).filter(item=>!movimentoPattern.length||movimentoPattern.includes(item.movementPatternId)).filter(item=>!categoria.length||categoria.includes(item.categoryId)).filter(item=>!familiaConquista.length||familiaConquista.some(id=>(item.achievementFamilyIds||[]).includes(id))); }
export function exercicioQuarentena(active, quarentena, id, archivedAt) { const exercicio=active.find(item=>item.id===id); if(!exercicio)return{applied:false,active,quarantine: quarentena,reason:"not-found"}; return{applied:true,active:active.filter(item=>item.id!==id),quarantine:[...quarentena,{exercise:structuredClone(exercicio),archivedAt}]}; }
export function restoreExercicio(active, quarentena, id) { const entry=quarentena.find(item=>item.exercise.id===id); if(!entry)return{applied:false,active,quarantine: quarentena,reason:"not-found"}; const conflict=findExercicioNomeConflict(entry.exercise.name,active,[],id); if(conflict)return{applied:false,active,quarantine: quarentena,reason:"name-conflict",conflict}; return{applied:true,active:[...active,entry.exercise],quarantine:quarentena.filter(item=>item.exercise.id!==id)}; }
export function exercicioReferenceLocations(id, sources={}) { const hits=[]; const needle=`"${id}"`; for(const [label,value] of Object.entries(sources))if(JSON.stringify(value??null).includes(needle))hits.push(label); return hits; }
// C15: onde um exercício pode estar em uso, lido do que está GUARDADO (inclui pendentesPorNome da Parte B e os
// retratos de treinos arquivados, que o estado da tela não carrega). Rótulo -> chave do localStorage.
export const DOCUMENTOS_REFERENCIA_EXERCICIO = Object.freeze([
  ["Biblioteca de Treinos", "terra-biblioteca-treinos"],
  ["Treinos ocultos", "terra-treinos-quarentena-v1"],
  ["Treinos arquivados", "terra-treinos-arquivados-v1"],
  ["Prescrições atuais", "terra-planos-ciclo"],
  ["Adaptações individuais", "terra-exercicios-substituicoes"],
  ["Memória de cargas", "terra-exercicios-cargas"],
  ["Registros e histórico", "terra-historico-treinos"],
]);
/** F9(b): anotações dos alunos por posição de exercício (chave aluno|prescrição|treino|bloco|posição). */
export const NOTAS_REFERENCIA_EXERCICIO = Object.freeze(["Anotações de exercício dos alunos", "terra-exercicios-notas"]);
/** Rótulos dos documentos guardados que citam o id (como texto JSON exato, então "ex-1" não casa com "ex-10"). */
export function referenciasExercicioGuardadas(storage, id) {
  const needle=JSON.stringify(String(id));
  const rotulos=DOCUMENTOS_REFERENCIA_EXERCICIO.filter(([,chave])=>{const raw=storage?.getItem?.(chave);return typeof raw==="string"&&raw.includes(needle);}).map(([rotulo])=>rotulo);
  return anotacoesCitamExercicio(storage,String(id))?[...rotulos,NOTAS_REFERENCIA_EXERCICIO[0]]:rotulos;
}
/** F9(b): alguma anotação é de uma posição cujo exercício do catálogo é `id`? A posição é o próprio id (treinos antigos)
 * ou uma posição de treino guardado (biblioteca, ocultos, arquivados, prescrições, histórico) com catalogExerciseId = id. */
function anotacoesCitamExercicio(storage,id) {
  let notas; try{notas=JSON.parse(storage?.getItem?.(NOTAS_REFERENCIA_EXERCICIO[1])||"null");}catch{return false;}
  if(!notas||typeof notas!=="object"||Array.isArray(notas))return false;
  const posicoes=Object.keys(notas).map(chave=>{const partes=chave.split("|");try{return decodeURIComponent(partes[partes.length-1]||"");}catch{return "";}}).filter(Boolean);
  if(!posicoes.length)return false;
  if(posicoes.includes(id))return true;
  const doCatalogo=new Map();
  const visitar=(valor)=>{if(Array.isArray(valor)){for(const item of valor)visitar(item);return;}if(!valor||typeof valor!=="object")return;if(typeof valor.id==="string"&&typeof valor.catalogExerciseId==="string"&&!doCatalogo.has(valor.id))doCatalogo.set(valor.id,valor.catalogExerciseId);for(const filho of Object.values(valor))if(filho&&typeof filho==="object")visitar(filho);};
  for(const [,chave] of DOCUMENTOS_REFERENCIA_EXERCICIO){try{visitar(JSON.parse(storage?.getItem?.(chave)||"null"));}catch{/* documento estragado: não resolve posição */}}
  return posicoes.some(posicao=>doCatalogo.get(posicao)===id);
}
/** C15: catálogo para ler registros antigos (conquistas): ativos + aposentados, sem repetir id. */
export function catalogoComAposentados(active=[],quarentena=[]) { const ids=new Set(active.map(item=>item?.id)); return [...active,...quarentena.map(entry=>entry?.exercise).filter(item=>item&&!ids.has(item.id))]; }
/** C15: Excluir de vez só com a lista de referências conferida e vazia (sem lista, recusa: não exclui às cegas).
 * @param {string[]} [references] */
export function permanentlyDeleteExercicio(quarentena,id,confirmation,references=undefined) { if(!Array.isArray(references))return{applied:false,quarantine: quarentena,reason:"references-unknown"}; if(String(confirmation).trim()!=="excluir")return{applied:false,quarantine: quarentena,reason:"confirmation"}; if(references.length)return{applied:false,quarantine: quarentena,reason:"in-use",references}; if(!quarentena.some(item=>item.exercise.id===id))return{applied:false,quarantine: quarentena,reason:"not-found"}; return{applied:true,quarantine:quarentena.filter(item=>item.exercise.id!==id)}; }
export function optionUsageCount(type,id,active,quarentena) { const exercicios=[...active,...quarentena.map(entry=>entry.exercise)]; if(type==="achievementFamily")return exercicios.filter(item=>(item.achievementFamilyIds||[]).includes(id)).length; const field=`${type}Id`; return exercicios.filter(item=>item[field]===id).length; }
export function mutateFilterOption(options,type,action,payload,active=[],quarentena=[]) { const normalized=normalizeExercicioFilterOptions(options),list=normalized[type]; if(!list)return{applied:false,options:normalized,reason:"type"}; if(action==="add"||action==="rename"){const label=String(payload.label||"").trim().replace(/\s+/g," ");if(!label)return{applied:false,options:normalized,reason:"name"};if(list.some(item=>item.id!==payload.id&&normalizeBibliotecaNome(item.label)===normalizeBibliotecaNome(label)))return{applied:false,options:normalized,reason:"duplicate"};const next=action==="add"?[...list,{id:payload.id,label,archived:false,builtIn:false}]:list.map(item=>item.id===payload.id?{...item,label}:item);return{applied:true,options:{...normalized,[type]:next}};} if(action==="archive"||action==="restore")return{applied:true,options:{...normalized,[type]:list.map(item=>item.id===payload.id?{...item,archived:action==="archive"}:item)}};if(action==="delete"){const usage=optionUsageCount(type,payload.id,active,quarentena);if(usage)return{applied:false,options:normalized,reason:"in-use",usage};return{applied:true,options:{...normalized,[type]:list.filter(item=>item.id!==payload.id)}};}return{applied:false,options:normalized,reason:"action"}; }
