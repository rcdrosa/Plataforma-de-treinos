import {
  ACHIEVEMENT_CATALOG_STORAGE_KEY,
  INITIAL_ACHIEVEMENT_CATALOG,
} from "./achievement-catalog.mjs";
import { evaluateAchievementEngine } from "./achievement-engine.mjs";
import {
  ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,
  ACHIEVEMENT_INVENTORY_STORAGE_KEY,
  createEmptyAchievementInventory,
  normalizeAchievementInventory,
} from "./achievement-inventory.mjs";
import {
  TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,
} from "./test-achievement-persistence.mjs";
import { isAuthorizedControlledAchievementProfile,isEligibleAchievementProfile,isEligibleRealAchievementProfile } from "./achievement-profile-access.mjs";
import { readRealAchievementActivation,realAchievementRecordsFromAnchor } from "./real-achievement-persistence.mjs";
import { resolveAchievementEmblems } from "./achievement-emblems.mjs";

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
const orderedDefinitions = catalog => [...(Array.isArray(catalog?.definitions) ? catalog.definitions : [])]
  .filter(item => item?.status === "active")
  .sort((left, right) => left.displayOrder - right.displayOrder || left.id.localeCompare(right.id));
const percentage = value => Math.max(0, Math.min(100, Number.isFinite(value) ? Math.round(value) : 0));
const GALLERY_MONTH_NAMES = Object.freeze(["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"]);

export function formatGalleryCivilDate(value) {
  const valid = civilDate(value);
  if (!valid) return null;
  const [year,month,day] = valid.split("-");
  return `${day}/${month}/${year}`;
}

export function formatGalleryCivilMonth(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [year,monthText] = value.split("-"), month = Number(monthText);
  return month >= 1 && month <= 12 ? `${GALLERY_MONTH_NAMES[month - 1]} de ${year}` : null;
}

export function formatGalleryCivilPeriod(startDate, endDate) {
  const start = formatGalleryCivilDate(startDate), end = formatGalleryCivilDate(endDate);
  return start && end ? `${start} a ${end}` : null;
}

function catalogForGallery(storage) {
  const stored = readJson(storage, ACHIEVEMENT_CATALOG_STORAGE_KEY);
  return stored?.schemaVersion === INITIAL_ACHIEVEMENT_CATALOG.schemaVersion && Array.isArray(stored.definitions)
    ? stored
    : INITIAL_ACHIEVEMENT_CATALOG;
}

function controlledActivationForProfile(storage, practitionerId) {
  const document = readJson(storage, TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY);
  if (document?.schemaVersion !== 1 || !Array.isArray(document.activations)) return null;
  const activation = document.activations.find(item => item?.practitionerId === practitionerId);
  return activation && civilDate(activation.activatedAt) ? { activationCivilDate:activation.activatedAt,activationWorkoutEntryId:activation.sourceHistoryEntryId } : null;
}

function activationForProfile(storage, profile) {
  if(isAuthorizedControlledAchievementProfile(profile))return{compatible:true,activation:controlledActivationForProfile(storage,profile.id)};
  const read=readRealAchievementActivation(storage,profile.id);return{compatible:read.compatible,activation:read.activation};
}

function inventoryForProfile(storage, practitionerId) {
  const document = readJson(storage, ACHIEVEMENT_INVENTORY_STORAGE_KEY);
  if (document?.schemaVersion !== 1 || !Array.isArray(document.inventories)) return createEmptyAchievementInventory(practitionerId);
  const source = document.inventories.find(item => item?.practitionerId === practitionerId);
  if (!source || source.schemaVersion !== ACHIEVEMENT_INVENTORY_SCHEMA_VERSION) return createEmptyAchievementInventory(practitionerId);
  const normalized = normalizeAchievementInventory(source, practitionerId);
  return normalized.compatible ? normalized.inventory : createEmptyAchievementInventory(practitionerId);
}

function recordsForProfile(profile, history, activation) {
  if(isEligibleRealAchievementProfile(profile))return realAchievementRecordsFromAnchor({profile,history,activation});
  const records = history && typeof history === "object" && Array.isArray(history[profile.name]) ? history[profile.name] : [];
  return{compatible:true,records:records.map(item => ({ ...clone(item), studentId:profile.id, studentName:profile.name })),diagnostics:[]};
}

export function formatGalleryAchievementAmount(definition, value) {
  const raw=Number.isFinite(value)?Math.max(0,value):0,unit=definition?.presentationUnit||definition?.storageUnit||"unidade";
  let amount=raw,displayUnit=unit;
  if(unit==="tonne"){amount=raw/1000;displayUnit="tonne"}
  else if(unit==="meter"&&raw>=1000){amount=raw/1000;displayUnit="kilometer"}
  else if(unit==="second"&&raw>=60){amount=raw/60;displayUnit="minute"}
  const formatted=amount.toLocaleString("pt-BR",{minimumFractionDigits:0,maximumFractionDigits:2});
  const singular=amount===1,labels={workout_count:singular?"treino":"treinos",month_count:singular?"mês":"meses",tonne:"t",repetition:singular?"repetição":"repetições",meter:singular?"metro":"metros",kilometer:singular?"quilômetro":"quilômetros",second:singular?"segundo":"segundos",minute:singular?"minuto":"minutos",coffee_count:singular?"Café":"Cafés",tea_count:singular?"Chá":"Chás",week_count:singular?"semana":"semanas",season_count:singular?"estação":"estações"};
  return `${formatted} ${labels[displayUnit]||displayUnit}`;
}
const amountLabel=formatGalleryAchievementAmount;

function earnedForDefinition(inventory, definitionId) {
  return inventory.items
    .filter(item => item?.state === "earned" && item.definitionId === definitionId && civilDate(item.earnedAt))
    .sort((left, right) => left.earnedAt.localeCompare(right.earnedAt) || left.id.localeCompare(right.id));
}

function continuousCard(definition, line, inventory) {
  const earnedItems = earnedForDefinition(inventory, definition.id);
  const earnedTargets = new Set(earnedItems.map(item => item.targetId));
  const milestones = Array.isArray(definition.milestones) ? definition.milestones : [];
  const total=line?.total||0,nextMilestone=milestones.find(item=>!earnedTargets.has(item.id)&&item.value>total)||milestones.find(item=>!earnedTargets.has(item.id))||null;
  const remaining=nextMilestone?Math.max(0,nextMilestone.value-total):0;
  const emblems=resolveAchievementEmblems(definition).map(emblem=>{
    const earned=earnedItems.find(item=>item.targetId===emblem.milestoneId);
    const current=nextMilestone?.id===emblem.milestoneId;
    return {...emblem,visualState:earned?"earned":current?"current":"locked",earnedAt:earned?.earnedAt||null,earnedAtLabel:earned?formatGalleryCivilDate(earned.earnedAt):null};
  });
  return {
    id:definition.id,
    definitionId:definition.id,
    name:definition.name,
    description:definition.description,
    status:earnedItems.length ? "earned" : total > 0 ? "progress" : "future",
    statusLabel:earnedItems.length ? "Conquistada" : total > 0 ? "Em progresso" : "Ainda não iniciado",
    currentLabel:amountLabel(definition, total),
    nextLabel:nextMilestone?amountLabel(definition,nextMilestone.value):null,
    remainingLabel:nextMilestone?amountLabel(definition,remaining):null,
    maximum:!nextMilestone,
    started:total>0||earnedItems.length>0,
    hasEarned:earnedItems.length>0,
    hasNext:Boolean(nextMilestone),
    progressPercent:nextMilestone&&line?.nextMilestone?.id!==nextMilestone.id?percentage(total/nextMilestone.value*100):percentage(line?.progressPercentage),
    earnedItems:earnedItems.map(item => {const milestone=milestones.find(mark=>mark.id===item.targetId),label=milestone?amountLabel(definition,milestone.value):item.targetId;return{ id:item.id,name:`${definition.name} — ${label}`,label,stateLabel:"Conquistada",earnedAt:item.earnedAt,earnedAtLabel:formatGalleryCivilDate(item.earnedAt) }}),
    futureItems:milestones.filter(item => !earnedTargets.has(item.id)).map(item => {const label=amountLabel(definition,item.value);return{ id:item.id,name:`${definition.name} — ${label}`,label,stateLabel:"Objetivo futuro" }}),
    emblems,
  };
}

function waitingCard(definition) {
  return {
    id:definition.id, definitionId:definition.id, name:definition.name, description:definition.description,
    status:"waiting", statusLabel:"Aguardando fonte de dados", currentLabel:null, nextLabel:null,
    progressPercent:0, earnedItems:[], futureItems:[], emblems:[],started:false,hasEarned:false,hasNext:false,maximum:false,
  };
}

function weeklyCard(definition, progress, inventory) {
  const line = progress?.achievement;
  const card = continuousCard(definition, line ? { ...line, total:progress.currentStreak } : null, inventory);
  return {
    ...card,
    currentLabel:`Sequência atual: ${amountLabel(definition,progress?.currentStreak||0)}`,
    detailLabel:`Melhor sequência: ${amountLabel(definition,progress?.bestStreak||0)}`,
    breakLabel:progress?.lastBreakWeekId ? `Última quebra: semana de ${formatGalleryCivilDate(progress.lastBreakWeekId)}` : "Nenhuma quebra registrada",
    restartLabel:"Depois de uma quebra, a sequência reinicia automaticamente; marcos conquistados permanecem.",
  };
}

const seasonStateLabel = state => ({
  completed:"Conquistada", in_progress:"Em andamento", upcoming:"Ainda não iniciada",
  not_completed:"Encerrada", ineligible_activation_boundary:"Edição iniciada após o prazo",
}[state] || "Em acompanhamento");

function monthTemporalState(month,evaluationDate){if(month.completed)return"completed";const evaluation=civilDate(evaluationDate),start=`${month.id}-01`,endDay=month.month===12?20:new Date(Date.UTC(month.year,month.month,0)).getUTCDate(),end=`${month.id}-${String(endDay).padStart(2,"0")}`;if(!evaluation||evaluation<start)return"future";if(evaluation<=end)return"current";return"closed"}
function seasonCard(definition, edition, inventory, evaluationDate, annual = false, seasonEditions = []) {
  const earned = earnedForDefinition(inventory, definition.id).filter(item => item.targetId === edition.editionId);
  const completed = annual ? edition.completedSeasonIds?.length || 0 : edition.completedMonths?.length || 0;
  const required = annual ? edition.requiredEditionIds?.length || 4 : edition.months?.length || 3;
  const emblems=resolveAchievementEmblems(definition,{years:[edition.year]}).map(emblem=>({...emblem,visualState:earned.length?"earned":edition.state==="upcoming"?"locked":"current",earnedAt:earned[0]?.earnedAt||null,earnedAtLabel:earned[0]?formatGalleryCivilDate(earned[0].earnedAt):null}));
  return {
    id:edition.editionId,
    definitionId:definition.id,
    name:`${definition.name} ${edition.year}`,
    description:definition.description,
    status:earned.length ? "earned" : edition.state === "upcoming" ? "future" : "progress",
    statusLabel:earned.length ? "Conquistada" : seasonStateLabel(edition.state),
    currentLabel:`${completed} de ${required} ${annual ? "estações" : "meses"}`,
    nextLabel:earned.length?null:annual?`${required} estações`: `${required} meses ativos`,
    remainingLabel:earned.length?null:`${Math.max(0,required-completed)} ${annual?"estações":"meses"}`,
    maximum:earned.length>0,
    started:completed>0||earned.length>0||(edition.months||[]).some(month=>month.eligibleWorkoutCount>0),
    hasEarned:earned.length>0,
    hasNext:earned.length===0,
    progressPercent:percentage(edition.progressPercentage),
    earnedItems:earned.map(item => ({ id:item.id,name:`${definition.name} — Edição ${edition.year}`,label:`Edição ${edition.year}`,stateLabel:"Conquistada",earnedAt:item.earnedAt,earnedAtLabel:formatGalleryCivilDate(item.earnedAt) })),
    futureItems:[],
    periodLabel:annual ? `Ano ${edition.year}` : formatGalleryCivilPeriod(edition.startDate, edition.endDate),
    months:annual ? [] : (edition.months || []).map(month => {const temporalState=monthTemporalState(month,evaluationDate),remaining=Math.max(0,month.requiredWorkoutCount-month.eligibleWorkoutCount);return{ id:month.id,label:formatGalleryCivilMonth(month.id),completed:month.completed,count:month.eligibleWorkoutCount,required:month.requiredWorkoutCount,state:temporalState,stateLabel:{future:"Futuro",current:"Em andamento",completed:"Concluído",closed:"Encerrado sem conclusão"}[temporalState],remainingLabel:temporalState==="current"?(remaining?`Falta${remaining===1?"":"m"} ${remaining} ${remaining===1?"treino":"treinos"} neste mês`:"Meta do mês concluída"):null,decemberNote:month.month===12?"Dezembro: 2 treinos entre os dias 1 e 20.":null}}),
    seasons:annual?(edition.requiredEditionIds||[]).map(id=>{const item=seasonEditions.find(season=>season.editionId===id);return{id,label:item?.season||id,stateLabel:item?seasonStateLabel(item.state):"Ainda não iniciada",completed:Boolean(item?.mathematicallyCompleted)}}):[],
    emblems,
  };
}

export const HIDDEN_ACHIEVEMENT_GALLERY = Object.freeze({ visible:false, state:"hidden" });

const normalizedSpecialAchievements=(items,practitionerId)=>(Array.isArray(items)?items:[]).filter(item=>item?.practitionerId===practitionerId&&typeof item?.id==="string"&&typeof item?.name==="string"&&typeof item?.edition==="string"&&typeof item?.description==="string"&&civilDate(item?.grantedCivilDate)&&typeof Blob!=="undefined"&&item.imageBlob instanceof Blob).map(item=>({...item,grantedCivilDateLabel:formatGalleryCivilDate(item.grantedCivilDate)})).sort((left,right)=>right.grantedCivilDate.localeCompare(left.grantedCivilDate)||left.id.localeCompare(right.id));

export function buildPractitionerAchievementGallery({ profile, storage, history, exerciseCatalog, getEvaluationDate, specialAchievements } = {}) {
  if (!isEligibleAchievementProfile(profile)) return HIDDEN_ACHIEVEMENT_GALLERY;
  const special=normalizedSpecialAchievements(specialAchievements,profile.id);

  const activationRead = activationForProfile(storage, profile);
  if(!activationRead.compatible)return{visible:true,state:"error",practitionerId:profile.id,specialAchievements:special,message:"Não foi possível carregar a ativação das conquistas. Seus dados foram preservados."};
  const activation = activationRead.activation;
  if (!activation) return {
    visible:true,
    state:"inactive",
    practitionerId:profile.id,
    specialAchievements:special,
    message:"A Galeria será liberada depois do primeiro treino concluído com as conquistas ativas.",
  };

  const anchored=recordsForProfile(profile,history,activation);
  if(!anchored.compatible)return{visible:true,state:"error",practitionerId:profile.id,specialAchievements:special,message:"A sessão que ativou as conquistas não foi localizada. O histórico foi preservado e nenhuma contagem foi ampliada."};
  const evaluationDate = civilDate(typeof getEvaluationDate === "function" ? getEvaluationDate() : null) || activation.activationCivilDate;
  const catalog = catalogForGallery(storage);
  const inventory = inventoryForProfile(storage, profile.id);
  const activeCatalog = { ...clone(catalog), evaluatorActivationDate:activation.activationCivilDate };
  const result = evaluateAchievementEngine({
    catalog:activeCatalog,
    records:anchored.records,
    exerciseCatalog:Array.isArray(exerciseCatalog) ? exerciseCatalog : [],
    evaluationDate,
    inventories:[inventory],
  });
  const practitioner = result.practitioners.find(item => item.practitionerId === profile.id);
  const definitions = orderedDefinitions(catalog), byId = new Map(definitions.map(item => [item.id, item]));
  const continuous = definitions
    .filter(item => ["accumulate", "active_month_minimum"].includes(item.ruleKey))
    .map(definition => continuousCard(definition, practitioner?.progress.continuous.find(item => item.achievementId === definition.id), inventory));
  const awaiting = (practitioner?.progress.awaitingDataSource || [])
    .map(item => byId.get(item.definitionId)).filter(Boolean).map(waitingCard);
  const weeklyDefinition = definitions.find(item => item.ruleKey === "weekly_streak");
  const weekly = weeklyDefinition ? [weeklyCard(weeklyDefinition, practitioner?.progress.consecutiveWeeks, inventory)] : [];
  const seasonalEditions=practitioner?.progress.seasons||[];
  const seasons = seasonalEditions.filter(edition => byId.has(edition.definitionId)).map(edition => seasonCard(byId.get(edition.definitionId), edition, inventory,evaluationDate));
  const annual = (practitioner?.progress.annualEditions || []).filter(edition => byId.has(edition.definitionId)).map(edition => seasonCard(byId.get(edition.definitionId), edition, inventory,evaluationDate,true,seasonalEditions));
  const firstEarnedAt = [...inventory.items.map(item => civilDate(item?.earnedAt)).filter(Boolean),...special.map(item=>item.grantedCivilDate)].sort()[0] || null;

  const allCards=[...continuous,...awaiting,...weekly,...seasons,...annual],startedFamilyCount=new Set(allCards.filter(item=>item.started).map(item=>item.definitionId)).size,nextObjectiveCount=allCards.filter(item=>item.hasNext).length;
  return {
    visible:true,
    state:"active",
    practitionerId:profile.id,
    activationDate:activation.activationCivilDate,
    evaluationDate,
    earnedCount:inventory.items.filter(item => item?.state === "earned").length+special.length,
    startedFamilyCount,
    nextObjectiveCount,
    firstEarnedAt,
    specialAchievements:special,
    sections:[
      { id:"continuous", title:"Conquistas contínuas", cards:continuous },
      { id:"awaiting", title:"Aguardando fonte de dados", cards:awaiting },
      { id:"weeks", title:"Semanas consecutivas", cards:weekly },
      { id:"seasons", title:"Estações", cards:seasons },
      { id:"four-seasons", title:"Quatro Estações", cards:annual },
    ],
  };
}
