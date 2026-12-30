import { MENSAGEM_ANCORA_CONQUISTAS_AUSENTE } from "./aviso-conquistas-conclusao.mjs";
import {
  CATALOGO_CONQUISTAS_STORAGE_KEY,
  INITIAL_CATALOGO_CONQUISTAS,
} from "./catalogo-conquistas.mjs";
import { evaluateConquistaEngine } from "./motor-conquistas.mjs";
import {
  INVENTARIO_CONQUISTAS_SCHEMA_VERSION,
  INVENTARIO_CONQUISTAS_STORAGE_KEY,
  createEmptyInventarioConquistas,
  normalizeInventarioConquistas,
} from "./inventario-conquistas.mjs";
import {
  TEST_ATIVACOES_CONQUISTA_STORAGE_KEY,
} from "./persistencia-conquistas-teste.mjs";
import { isAuthorizedControlledPerfilConquista,isEligiblePerfilConquista,isEligibleRealPerfilConquista } from "./acesso-perfil-conquistas.mjs";
import { readRealAtivacaoConquista,realRegistrosConquistaFromAnchor } from "./persistencia-conquistas-reais.mjs";
import { resolveEmblemasConquista } from "./emblemas-conquista.mjs";

const clone = value => structuredClone(value);
const civilDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number), date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : null;
};
const readJson = (storage, key) => {
  try {
    const raw = storage?.getItem?.(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};
const orderedDefinitions = catalogo => [...(Array.isArray(catalogo?.definitions) ? catalogo.definitions : [])]
  .filter(item => item?.status === "active")
  .sort((left, right) => left.displayOrder - right.displayOrder || left.id.localeCompare(right.id));
const percentage = value => Math.max(0, Math.min(100, Number.isFinite(value) ? Math.round(value) : 0));
const GALERIA_MONTH_NAMES = Object.freeze(["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"]);

export function formatGaleriaCivilDate(value) {
  const valid = civilDate(value);
  if (!valid) return null;
  const [year,month,day] = valid.split("-");
  return `${day}/${month}/${year}`;
}

export function formatGaleriaCivilMonth(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [year,monthText] = value.split("-"), month = Number(monthText);
  return month >= 1 && month <= 12 ? `${GALERIA_MONTH_NAMES[month - 1]} de ${year}` : null;
}

export function formatGaleriaCivilPeriod(startDate, endDate) {
  const start = formatGaleriaCivilDate(startDate), end = formatGaleriaCivilDate(endDate);
  return start && end ? `${start} a ${end}` : null;
}

function catalogoForGaleria(storage) {
  const stored = readJson(storage, CATALOGO_CONQUISTAS_STORAGE_KEY);
  return stored?.schemaVersion === INITIAL_CATALOGO_CONQUISTAS.schemaVersion && Array.isArray(stored.definitions)
    ? stored
    : INITIAL_CATALOGO_CONQUISTAS;
}

function controlledAtivacaoForPerfil(storage, practitionerId) {
  const document = readJson(storage, TEST_ATIVACOES_CONQUISTA_STORAGE_KEY);
  if (document?.schemaVersion !== 1 || !Array.isArray(document.activations)) return null;
  const ativacao = document.activations.find(item => item?.practitionerId === practitionerId);
  return ativacao && civilDate(ativacao.activatedAt) ? { activationCivilDate:ativacao.activatedAt,activationWorkoutEntryId:ativacao.sourceHistoryEntryId } : null;
}

function ativacaoForPerfil(storage, profile) {
  if(isAuthorizedControlledPerfilConquista(profile))return{compatible:true,activation:controlledAtivacaoForPerfil(storage,profile.id)};
  const read=readRealAtivacaoConquista(storage,profile.id);return{compatible:read.compatible,activation:read.activation};
}

function inventarioForPerfil(storage, practitionerId) {
  const document = readJson(storage, INVENTARIO_CONQUISTAS_STORAGE_KEY);
  if (document?.schemaVersion !== 1 || !Array.isArray(document.inventories)) return createEmptyInventarioConquistas(practitionerId);
  const source = document.inventories.find(item => item?.practitionerId === practitionerId);
  if (!source || source.schemaVersion !== INVENTARIO_CONQUISTAS_SCHEMA_VERSION) return createEmptyInventarioConquistas(practitionerId);
  const normalized = normalizeInventarioConquistas(source, practitionerId);
  return normalized.compatible ? normalized.inventory : createEmptyInventarioConquistas(practitionerId);
}

function registrosForPerfil(profile, history, ativacao) {
  if(isEligibleRealPerfilConquista(profile))return realRegistrosConquistaFromAnchor({profile,history,activation: ativacao});
  // histórico guardado pelo id do aluno (Parte B)
  const registros = history && typeof history === "object" && Object.hasOwn(history, profile.id) && Array.isArray(history[profile.id]) ? history[profile.id] : [];
  return{compatible:true,records:registros.map(item => ({ ...clone(item), studentId:profile.id, studentName:profile.name })),diagnostics:[]};
}

export function formatConquistaGaleriaAmount(definition, value) {
  const raw=Number.isFinite(value)?Math.max(0,value):0,unit=definition?.presentationUnit||definition?.storageUnit||"unidade";
  let amount=raw,displayUnit=unit;
  if(unit==="tonne"){amount=raw/1000;displayUnit="tonne"}
  else if(unit==="meter"&&raw>=1000){amount=raw/1000;displayUnit="kilometer"}
  else if(unit==="second"&&raw>=60){amount=raw/60;displayUnit="minute"}
  const formatted=amount.toLocaleString("pt-BR",{minimumFractionDigits:0,maximumFractionDigits:2});
  const singular=amount===1,labels={workout_count:singular?"treino":"treinos",month_count:singular?"mês":"meses",tonne:"t",repetition:singular?"repetição":"repetições",meter:singular?"metro":"metros",kilometer:singular?"quilômetro":"quilômetros",second:singular?"segundo":"segundos",minute:singular?"minuto":"minutos",coffee_count:singular?"Café":"Cafés",tea_count:singular?"Chá":"Chás",week_count:singular?"semana":"semanas",season_count:singular?"estação":"estações"};
  return `${formatted} ${labels[displayUnit]||displayUnit}`;
}
const amountLabel=formatConquistaGaleriaAmount;

function earnedForDefinition(inventario, definitionId) {
  return inventario.items
    .filter(item => item?.state === "earned" && item.definitionId === definitionId && civilDate(item.earnedAt))
    .sort((left, right) => left.earnedAt.localeCompare(right.earnedAt) || left.id.localeCompare(right.id));
}

function continuousCard(definition, line, inventario) {
  const earnedItems = earnedForDefinition(inventario, definition.id);
  const earnedTargets = new Set(earnedItems.map(item => item.targetId));
  const marcos = Array.isArray(definition.milestones) ? definition.milestones : [];
  const total=line?.total||0,nextMarco=marcos.find(item=>!earnedTargets.has(item.id)&&item.value>total)||marcos.find(item=>!earnedTargets.has(item.id))||null;
  const remaining=nextMarco?Math.max(0,nextMarco.value-total):0;
  const emblemas=resolveEmblemasConquista(definition).map(emblema=>{
    const earned=earnedItems.find(item=>item.targetId===emblema.milestoneId);
    const current=nextMarco?.id===emblema.milestoneId;
    return {...emblema,visualState:earned?"earned":current?"current":"locked",earnedAt:earned?.earnedAt||null,earnedAtLabel:earned?formatGaleriaCivilDate(earned.earnedAt):null};
  });
  return {
    id:definition.id,
    definitionId:definition.id,
    name:definition.name,
    description:definition.description,
    status:earnedItems.length ? "earned" : total > 0 ? "progress" : "future",
    statusLabel:earnedItems.length ? "Conquistada" : total > 0 ? "Em progresso" : "Ainda não iniciado",
    currentLabel:amountLabel(definition, total),
    nextLabel:nextMarco?amountLabel(definition,nextMarco.value):null,
    remainingLabel:nextMarco?amountLabel(definition,remaining):null,
    maximum:!nextMarco,
    started:total>0||earnedItems.length>0,
    hasEarned:earnedItems.length>0,
    hasNext:Boolean(nextMarco),
    progressPercent:nextMarco&&line?.nextMilestone?.id!==nextMarco.id?percentage(total/nextMarco.value*100):percentage(line?.progressPercentage),
    earnedItems:earnedItems.map(item => {const marco=marcos.find(mark=>mark.id===item.targetId),label=marco?amountLabel(definition,marco.value):item.targetId;return{ id:item.id,name:`${definition.name} — ${label}`,label,stateLabel:"Conquistada",earnedAt:item.earnedAt,earnedAtLabel:formatGaleriaCivilDate(item.earnedAt) }}),
    futureItems:marcos.filter(item => !earnedTargets.has(item.id)).map(item => {const label=amountLabel(definition,item.value);return{ id:item.id,name:`${definition.name} — ${label}`,label,stateLabel:"Objetivo futuro" }}),
    emblems: emblemas,
  };
}

function waitingCard(definition) {
  return {
    id:definition.id, definitionId:definition.id, name:definition.name, description:definition.description,
    status:"waiting", statusLabel:"Aguardando fonte de dados", currentLabel:null, nextLabel:null,
    progressPercent:0, earnedItems:[], futureItems:[], emblems:[],started:false,hasEarned:false,hasNext:false,maximum:false,
  };
}

function semanalCard(definition, progress, inventario) {
  const line = progress?.achievement;
  const card = continuousCard(definition, line ? { ...line, total:progress.currentStreak } : null, inventario);
  return {
    ...card,
    currentLabel:`Sequência atual: ${amountLabel(definition,progress?.currentStreak||0)}`,
    detailLabel:`Melhor sequência: ${amountLabel(definition,progress?.bestStreak||0)}`,
    breakLabel:progress?.lastBreakWeekId ? `Última quebra: semana de ${formatGaleriaCivilDate(progress.lastBreakWeekId)}` : "Nenhuma quebra registrada",
    restartLabel:"Depois de uma quebra, a sequência reinicia automaticamente; metas alcançadas permanecem.",
  };
}

const temporadaStateLabel = state => ({
  completed:"Conquistada", in_progress:"Em andamento", upcoming:"Ainda não iniciada",
  not_completed:"Encerrada", ineligible_activation_boundary:"Edição iniciada após o prazo",
}[state] || "Em acompanhamento");

function monthTemporalState(month,evaluationDate){if(month.completed)return"completed";const evaluation=civilDate(evaluationDate),start=`${month.id}-01`,endDay=month.month===12?20:new Date(Date.UTC(month.year,month.month,0)).getUTCDate(),end=`${month.id}-${String(endDay).padStart(2,"0")}`;if(!evaluation||evaluation<start)return"future";if(evaluation<=end)return"current";return"closed"}
function temporadaCard(definition, edicao, inventario, evaluationDate, anual = false, edicoesTemporada = []) {
  const earned = earnedForDefinition(inventario, definition.id).filter(item => item.targetId === edicao.editionId);
  const completed = anual ? edicao.completedSeasonIds?.length || 0 : edicao.completedMonths?.length || 0;
  const required = anual ? edicao.requiredEditionIds?.length || 4 : edicao.months?.length || 3;
  const emblemas=resolveEmblemasConquista(definition,{years:[edicao.year]}).map(emblema=>({...emblema,visualState:earned.length?"earned":edicao.state==="upcoming"?"locked":"current",earnedAt:earned[0]?.earnedAt||null,earnedAtLabel:earned[0]?formatGaleriaCivilDate(earned[0].earnedAt):null}));
  return {
    id:edicao.editionId,
    definitionId:definition.id,
    name:`${definition.name} ${edicao.year}`,
    description:definition.description,
    status:earned.length ? "earned" : edicao.state === "upcoming" ? "future" : "progress",
    statusLabel:earned.length ? "Conquistada" : temporadaStateLabel(edicao.state),
    currentLabel:`${completed} de ${required} ${anual ? "estações" : "meses"}`,
    nextLabel:earned.length?null:anual?`${required} estações`: `${required} meses ativos`,
    remainingLabel:earned.length?null:`${Math.max(0,required-completed)} ${anual?"estações":"meses"}`,
    maximum:earned.length>0,
    started:completed>0||earned.length>0||(edicao.months||[]).some(month=>month.eligibleWorkoutCount>0),
    hasEarned:earned.length>0,
    hasNext:earned.length===0,
    progressPercent:percentage(edicao.progressPercentage),
    earnedItems:earned.map(item => ({ id:item.id,name:`${definition.name} — Edição ${edicao.year}`,label:`Edição ${edicao.year}`,stateLabel:"Conquistada",earnedAt:item.earnedAt,earnedAtLabel:formatGaleriaCivilDate(item.earnedAt) })),
    futureItems:[],
    periodLabel:anual ? `Ano ${edicao.year}` : formatGaleriaCivilPeriod(edicao.startDate, edicao.endDate),
    months:anual ? [] : (edicao.months || []).map(month => {const temporalState=monthTemporalState(month,evaluationDate),remaining=Math.max(0,month.requiredWorkoutCount-month.eligibleWorkoutCount);return{ id:month.id,label:formatGaleriaCivilMonth(month.id),completed:month.completed,count:month.eligibleWorkoutCount,required:month.requiredWorkoutCount,state:temporalState,stateLabel:{future:"Futuro",current:"Em andamento",completed:"Concluído",closed:"Encerrado sem conclusão"}[temporalState],remainingLabel:temporalState==="current"?(remaining?`Falta${remaining===1?"":"m"} ${remaining} ${remaining===1?"treino":"treinos"} neste mês`:"Meta do mês concluída"):null,decemberNote:month.month===12?"Dezembro: 2 treinos entre os dias 1 e 20.":null}}),
    seasons:anual?(edicao.requiredEditionIds||[]).map(id=>{const item=edicoesTemporada.find(temporada=>temporada.editionId===id);return{id,label:item?.season||id,stateLabel:item?temporadaStateLabel(item.state):"Ainda não iniciada",completed:Boolean(item?.mathematicallyCompleted)}}):[],
    emblems: emblemas,
  };
}

export const HIDDEN_GALERIA_CONQUISTAS = Object.freeze({ visible:false, state:"hidden" });

const normalizedConquistasEspeciais=(items,practitionerId)=>(Array.isArray(items)?items:[]).filter(item=>item?.practitionerId===practitionerId&&typeof item?.id==="string"&&typeof item?.name==="string"&&typeof item?.edition==="string"&&typeof item?.description==="string"&&civilDate(item?.grantedCivilDate)&&typeof Blob!=="undefined"&&item.imageBlob instanceof Blob).map(item=>({...item,grantedCivilDateLabel:formatGaleriaCivilDate(item.grantedCivilDate)})).sort((left,right)=>right.grantedCivilDate.localeCompare(left.grantedCivilDate)||left.id.localeCompare(right.id));

export function buildGaleriaConquistasAlunos({ profile, storage, history, exerciseCatalog: catalogoExercicios, getEvaluationDate, specialAchievements: conquistasEspeciais } = {}) {
  if (!isEligiblePerfilConquista(profile)) return HIDDEN_GALERIA_CONQUISTAS;
  const especial=normalizedConquistasEspeciais(conquistasEspeciais,profile.id);

  const ativacaoRead = ativacaoForPerfil(storage, profile);
  if(!ativacaoRead.compatible)return{visible:true,state:"error",practitionerId:profile.id,specialAchievements:especial,message:"Não foi possível carregar a ativação das conquistas. Seus dados foram preservados."};
  const ativacao = ativacaoRead.activation;
  if (!ativacao) return {
    visible:true,
    state:"inactive",
    practitionerId:profile.id,
    specialAchievements:especial,
    message:"A Galeria será liberada depois do primeiro treino concluído com as conquistas ativas.",
  };

  const anchored=registrosForPerfil(profile,history,ativacao);
  if(!anchored.compatible)return{visible:true,state:"error",practitionerId:profile.id,specialAchievements:especial,message:MENSAGEM_ANCORA_CONQUISTAS_AUSENTE};
  const evaluationDate = civilDate(typeof getEvaluationDate === "function" ? getEvaluationDate() : null) || ativacao.activationCivilDate;
  const catalogo = catalogoForGaleria(storage);
  const inventario = inventarioForPerfil(storage, profile.id);
  const activeCatalogo = { ...clone(catalogo), evaluatorActivationDate:ativacao.activationCivilDate };
  const result = evaluateConquistaEngine({
    catalog:activeCatalogo,
    records:anchored.records,
    exerciseCatalog:Array.isArray(catalogoExercicios) ? catalogoExercicios : [],
    evaluationDate,
    inventories:[inventario],
  });
  const practitioner = result.practitioners.find(item => item.practitionerId === profile.id);
  const definitions = orderedDefinitions(catalogo), byId = new Map(definitions.map(item => [item.id, item]));
  const continuous = definitions
    .filter(item => ["accumulate", "active_month_minimum"].includes(item.ruleKey))
    .map(definition => continuousCard(definition, practitioner?.progress.continuous.find(item => item.achievementId === definition.id), inventario));
  const awaiting = (practitioner?.progress.awaitingDataSource || [])
    .map(item => byId.get(item.definitionId)).filter(Boolean).map(waitingCard);
  const semanalDefinition = definitions.find(item => item.ruleKey === "weekly_streak");
  const semanal = semanalDefinition ? [semanalCard(semanalDefinition, practitioner?.progress.consecutiveWeeks, inventario)] : [];
  const edicoesSazonais=practitioner?.progress.seasons||[];
  const temporadas = edicoesSazonais.filter(edicao => byId.has(edicao.definitionId)).map(edicao => temporadaCard(byId.get(edicao.definitionId), edicao, inventario,evaluationDate));
  const anual = (practitioner?.progress.annualEditions || []).filter(edicao => byId.has(edicao.definitionId)).map(edicao => temporadaCard(byId.get(edicao.definitionId), edicao, inventario,evaluationDate,true,edicoesSazonais));
  const firstEarnedAt = [...inventario.items.map(item => civilDate(item?.earnedAt)).filter(Boolean),...especial.map(item=>item.grantedCivilDate)].sort()[0] || null;

  const allCards=[...continuous,...awaiting,...semanal,...temporadas,...anual],startedFamiliaCount=new Set(allCards.filter(item=>item.started).map(item=>item.definitionId)).size,nextObjectiveCount=allCards.filter(item=>item.hasNext).length;
  return {
    visible:true,
    state:"active",
    practitionerId:profile.id,
    activationDate:ativacao.activationCivilDate,
    evaluationDate,
    earnedCount:inventario.items.filter(item => item?.state === "earned").length+especial.length,
    startedFamilyCount: startedFamiliaCount,
    nextObjectiveCount,
    firstEarnedAt,
    specialAchievements:especial,
    sections:[
      { id:"continuous", title:"Conquistas contínuas", cards:continuous },
      { id:"awaiting", title:"Aguardando fonte de dados", cards:awaiting },
      { id:"weeks", title:"Semanas consecutivas", cards:semanal },
      { id:"seasons", title:"Estações", cards:temporadas },
      { id:"four-seasons", title:"Quatro Estações", cards:anual },
    ],
  };
}
