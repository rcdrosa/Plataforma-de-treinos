import { TEST_EXERCICIO_IDS } from "../exercicios/biblioteca-exercicios.mjs";

export const TEST_PERFIL_IDS = Object.freeze({ initial:"practitioner-test-initial",advanced:"practitioner-test-advanced" });
export const TEST_TREINO_IDS = Object.freeze({ initial:"workout-test-initial-evolution",advanced:"workout-test-advanced-evolution" });

export const INITIAL_TEST_PERFIS = Object.freeze([
  Object.freeze({ id:TEST_PERFIL_IDS.initial,name:"Teste Inicial",role:"practitioner",className:"Aprendiz",level:1,initials:"TI",color:"ember",pin:"0000",active:true,quarantined:false,avatarVariant:"a",isTestData:true }),
  Object.freeze({ id:TEST_PERFIL_IDS.advanced,name:"Teste Avançado",role:"practitioner",className:"Forjador",level:14,initials:"TA",color:"iron",pin:"0000",active:true,quarantined:false,avatarVariant:"b",isTestData:true }),
]);

const exactExercicio = (id,name,unit,value) => Object.freeze({ id:`slot-${id}`,catalogExerciseId:id,name,repetitions:`${value} ${unit}`,laterality:"bilateral",prescriptionMode:"exact",prescriptionUnit:unit,exactValue:value });
export const INITIAL_TEST_TREINOS = Object.freeze([
  Object.freeze({ id:TEST_TREINO_IDS.initial,name:"Teste — Evolução Inicial",tier:"escudeiro",isTestData:true,blocks:[Object.freeze({ id:"block-test-initial-evolution",name:"Evolução inicial",rounds:1,exercises:Object.freeze([
    exactExercicio(TEST_EXERCICIO_IDS.squat,"Teste de agachamento","rep",5),
    exactExercicio(TEST_EXERCICIO_IDS.swing,"Teste de swing","rep",10),
    exactExercicio(TEST_EXERCICIO_IDS.pullUp,"Teste de barra fixa","rep",3),
    exactExercicio(TEST_EXERCICIO_IDS.support,"Teste de apoio","rep",5),
    exactExercicio(TEST_EXERCICIO_IDS.abdominal,"Teste de abdominal","rep",10),
  ]) })] }),
  Object.freeze({ id:TEST_TREINO_IDS.advanced,name:"Teste — Evolução Avançada",tier:"aventureiro",isTestData:true,blocks:[Object.freeze({ id:"block-test-advanced-evolution",name:"Evolução avançada",rounds:1,exercises:Object.freeze([
    exactExercicio(TEST_EXERCICIO_IDS.deadlift,"Teste de levantamento terra","rep",5),
    exactExercicio(TEST_EXERCICIO_IDS.farmerWalk,"Teste de caminhada do fazendeiro","m",20),
    exactExercicio(TEST_EXERCICIO_IDS.pullUp,"Teste de barra fixa","rep",5),
    exactExercicio(TEST_EXERCICIO_IDS.support,"Teste de apoio","rep",10),
    exactExercicio(TEST_EXERCICIO_IDS.abdominal,"Teste de abdominal","rep",15),
    exactExercicio(TEST_EXERCICIO_IDS.isometricAbdominal,"Teste de abdominal isométrico","s",20),
  ]) })] }),
]);

const normalizedName = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
// Perfil sem `role` não recebe XP (reconcileXpRecompensas só aceita role "practitioner"): completa o que veio salvo sem perder campos.
const comRolePraticante = perfis => perfis.some(item=>item?.role===undefined) ? perfis.map(item=>item?.role===undefined ? { ...item,role:"practitioner" } : item) : perfis;
// Usado pelo app ao abrir: completa o papel de aluno em dados antigos. As funções seedTest* abaixo NÃO são mais chamadas pelo app
// (base zerada: nada de teste ou demonstração é criado ao abrir); ficam só como funções puras com testes.
export const completarRolePraticante = comRolePraticante;
export function seedTestPerfis(entrada) { const perfis=comRolePraticante(entrada);const ids=new Set(perfis.map(item=>item.id));const names=new Set(perfis.map(item=>normalizedName(item.name)));const missing=INITIAL_TEST_PERFIS.filter(item=>!ids.has(item.id)&&!names.has(normalizedName(item.name))).map(item=>structuredClone(item));return missing.length?[...perfis,...missing]:perfis; }
export function seedTestTreinos(active,quarentena=[]) { const occupied=[...active,...quarentena.map(entry=>entry.workout||entry)];const ids=new Set(occupied.map(item=>item.id));const names=new Set(occupied.map(item=>normalizedName(item.name)));const missing=INITIAL_TEST_TREINOS.filter(item=>!ids.has(item.id)&&!names.has(normalizedName(item.name))).map(item=>structuredClone(item));return missing.length?[...active,...missing]:active; }
// Planos por ID do aluno (Parte B): o plano antigo guardado como "Teste Inicial" é convertido pela migração comum.
export function seedTestPlanosCiclo(plans,treinos) { let changed=false;const next={...plans};for(const [perfilId,treinoId] of [[TEST_PERFIL_IDS.initial,TEST_TREINO_IDS.initial],[TEST_PERFIL_IDS.advanced,TEST_TREINO_IDS.advanced]]){if(Object.hasOwn(next,perfilId)&&next[perfilId])continue;const workout=treinos.find(item=>item.id===treinoId);if(!workout)continue;next[perfilId]={totalCycles:2,workoutIds:[treinoId],workoutSnapshots:{[treinoId]:structuredClone(workout)},completed:[],assignedAt:"2026-08-25",updatedAt:"2026-08-25"};changed=true;}return changed?next:plans; }
export function realMetricPerfis(perfis) { return perfis.filter(profile=>profile?.isTestData!==true); }
