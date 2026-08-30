import {
  ACHIEVEMENT_CATALOG_SCHEMA_VERSION,
  ACHIEVEMENT_CATALOG_STORAGE_KEY,
  ACHIEVEMENT_DEFINITION_IDS,
  INITIAL_ACHIEVEMENT_CATALOG,
  SEASON_TEMPLATE_IDS,
  archiveAchievementDefinition,
  createSeasonEdition,
  restoreAchievementDefinition,
  validateAchievementCatalog,
  validateAchievementDefinitionChange,
} from "./achievement-catalog.mjs";
import { ACHIEVEMENT_FAMILY_IDS, normalizeLibraryName } from "./exercise-library.mjs";
import { formatGalleryCivilDate, formatGalleryCivilMonth, formatGalleryCivilPeriod } from "./achievement-gallery.mjs";
import { achievementEmblemSupportsDynamicMilestones, resolveAchievementEmblems } from "./achievement-emblems.mjs";

export const ACHIEVEMENT_LIBRARY_NAME_LIMIT = 80;
export const ACHIEVEMENT_LIBRARY_DESCRIPTION_LIMIT = 300;
export const ACHIEVEMENT_LIBRARY_ROLE = "guild-master";

const clone = value => structuredClone(value);
const stableJson = value => JSON.stringify(value);
const AWAITING_IDS = new Set([ACHIEVEMENT_DEFINITION_IDS.coffee, ACHIEVEMENT_DEFINITION_IDS.tea]);
const FAMILY_LABELS = Object.freeze({
  [ACHIEVEMENT_FAMILY_IDS.squat]:"Agachamento",
  [ACHIEVEMENT_FAMILY_IDS.deadlift]:"Levantamento terra",
  [ACHIEVEMENT_FAMILY_IDS.swing]:"Kettlebell swing",
  [ACHIEVEMENT_FAMILY_IDS.farmerWalk]:"Caminhada do fazendeiro",
  [ACHIEVEMENT_FAMILY_IDS.pullUp]:"Barra fixa",
  [ACHIEVEMENT_FAMILY_IDS.supports]:"Apoios",
  [ACHIEVEMENT_FAMILY_IDS.abdominals]:"Abdominais",
});
const UNIT_LABELS = Object.freeze({workout_count:"treinos",month_count:"meses",kilogram:"quilogramas",tonne:"toneladas",repetition:"repetições",meter:"metros",second:"segundos",coffee_count:"cafés",tea_count:"chás",week_count:"semanas",season_count:"estações"});
const RULE_LABELS = Object.freeze({accumulate:"Acumular a medida indicada",active_month_minimum:"Mês com pelo menos quatro treinos",weekly_streak:"Ao menos um treino por semana elegível",southern_season_active_months:"Cumprir os três meses da estação",annual_four_seasons:"Cumprir as quatro estações do mesmo ano"});

export function canManageAchievementLibrary(role) { return role === ACHIEVEMENT_LIBRARY_ROLE; }
export function achievementLibraryStatus(definition) {
  if (AWAITING_IDS.has(definition?.id)) return "awaiting_data_source";
  return definition?.status === "archived" ? "archived" : "active";
}
export function achievementLibraryType(definition) {
  if (definition?.ruleKey === "weekly_streak") return "consecutive_weeks";
  if (definition?.ruleKey === "southern_season_active_months") return "seasonal";
  if (definition?.ruleKey === "annual_four_seasons") return "four_seasons";
  return "continuous";
}
export function achievementLibraryFamily(definition) {
  if (definition?.familyId) return { id:definition.familyId,label:FAMILY_LABELS[definition.familyId] || "Família catalogada" };
  const special = {
    [ACHIEVEMENT_DEFINITION_IDS.completedWorkouts]:"Treinos concluídos",
    [ACHIEVEMENT_DEFINITION_IDS.activeMonths]:"Meses ativos",
    [ACHIEVEMENT_DEFINITION_IDS.coffee]:"Café",
    [ACHIEVEMENT_DEFINITION_IDS.tea]:"Chá",
    [ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks]:"Semanas consecutivas",
    [SEASON_TEMPLATE_IDS.fourSeasons]:"Quatro Estações",
  };
  return definition?.ruleKey === "southern_season_active_months"
    ? { id:"seasons",label:"Estações" }
    : { id:definition?.id || "unknown",label:special[definition?.id] || definition?.name || "Sem família" };
}

const typeLabel = value => ({continuous:"Contínua",consecutive_weeks:"Semanas consecutivas",seasonal:"Sazonal",four_seasons:"Quatro Estações"}[value] || value);
const statusLabel = value => ({active:"Ativa",archived:"Arquivada",awaiting_data_source:"Aguardando fonte oficial"}[value] || value);
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
function seasonPreview(definition, referenceYear) {
  if (definition.ruleKey === "annual_four_seasons") return {
    year:referenceYear,
    dependencies:definition.seasonal.requires.map(id => INITIAL_ACHIEVEMENT_CATALOG.definitions.find(item => item.id === id)?.name || id),
    explanation:"Exige Verão, Outono, Inverno e Primavera do mesmo ano.",
  };
  if (definition.ruleKey !== "southern_season_active_months") return null;
  const edition=createSeasonEdition(definition.id,referenceYear),months=edition.months.map(item=>({
    technicalId:`${item.year}-${String(item.month).padStart(2,"0")}`,
    label:formatGalleryCivilMonth(`${item.year}-${String(item.month).padStart(2,"0")}`),
  }));
  const first=edition.months[0],last=edition.months.at(-1),start=`${first.year}-${String(first.month).padStart(2,"0")}-01`,end=`${last.year}-${String(last.month).padStart(2,"0")}-${String(lastDay(last.year,last.month)).padStart(2,"0")}`;
  return { id:edition.id,year:referenceYear,months,start,end,periodLabel:formatGalleryCivilPeriod(start,end),startLabel:formatGalleryCivilDate(start),endLabel:formatGalleryCivilDate(end) };
}

function cardFromDefinition(definition, referenceYear) {
  const family=achievementLibraryFamily(definition),type=achievementLibraryType(definition),status=achievementLibraryStatus(definition);
  const emblems=resolveAchievementEmblems(definition).map(emblem=>({...emblem,visualState:status==="archived"?"archived":"current"}));
  return {
    id:definition.id,name:definition.name,description:definition.description,displayOrder:definition.displayOrder,
    familyId:family.id,familyLabel:family.label,type,typeLabel:typeLabel(type),status,statusLabel:statusLabel(status),
    unit:definition.storageUnit,unitLabel:UNIT_LABELS[definition.storageUnit] || definition.storageUnit,
    ruleKey:definition.ruleKey,ruleLabel:RULE_LABELS[definition.ruleKey] || definition.ruleKey,
    milestones:(definition.milestones || []).map(item=>({id:item.id,value:item.value,label:item.label,unit:item.unit,order:item.order})),
    seasonal:clone(definition.seasonal || null),seasonPreview:seasonPreview(definition,referenceYear),
    awaitingReason:status === "awaiting_data_source" ? "Ainda não existe uma fonte oficial para registrar esta medida." : null,
    editable:status !== "awaiting_data_source",visualMilestonesEditable:achievementEmblemSupportsDynamicMilestones(definition.id),emblems,technical:clone(definition),
  };
}

export function summarizeAchievementCatalog(catalog) {
  const cards=(catalog?.definitions || []).map(item=>cardFromDefinition(item,2026));
  const countBy=key=>Object.fromEntries([...new Set(cards.map(item=>item[key]))].sort().map(value=>[value,cards.filter(item=>item[key]===value).length]));
  return {total:cards.length,active:cards.filter(item=>item.status==="active").length,archived:cards.filter(item=>item.status==="archived").length,awaitingDataSource:cards.filter(item=>item.status==="awaiting_data_source").length,byFamily:countBy("familyLabel"),byType:countBy("typeLabel")};
}

export function filterAchievementLibraryCards(cards, filters={}) {
  const query=normalizeLibraryName(filters.search || "");
  return cards.filter(item=>!query||[item.name,item.description,item.familyLabel].some(value=>normalizeLibraryName(value).includes(query)))
    .filter(item=>!filters.family||item.familyId===filters.family)
    .filter(item=>!filters.type||item.type===filters.type)
    .filter(item=>!filters.status||item.status===filters.status)
    .filter(item=>!filters.unit||item.unit===filters.unit);
}

export function buildMasterAchievementLibrary({ role,catalog=INITIAL_ACHIEVEMENT_CATALOG,filters={},referenceYear=2026 }={}) {
  if (!canManageAchievementLibrary(role)) return {visible:false,authorized:false,cards:[],filteredCards:[],summary:null,filters:{families:[],types:[],statuses:[],units:[]}};
  const cards=(catalog.definitions || []).map(item=>cardFromDefinition(item,referenceYear)).sort((a,b)=>a.displayOrder-b.displayOrder||a.id.localeCompare(b.id));
  const optionLabelKeys={familyId:"familyLabel",type:"typeLabel",status:"statusLabel",unit:"unitLabel"};
  const options=key=>[...new Map(cards.map(item=>[item[key],item])).values()].map(item=>({value:item[key],label:item[optionLabelKeys[key]] || item[key]})).sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
  return {visible:true,authorized:true,cards,filteredCards:filterAchievementLibraryCards(cards,filters),summary:summarizeAchievementCatalog(catalog),filters:{families:options("familyId"),types:options("type"),statuses:options("status"),units:options("unit")}};
}

export function readAchievementCatalogForLibrary(storage) {
  const raw=storage?.getItem?.(ACHIEVEMENT_CATALOG_STORAGE_KEY);
  if (raw === null || raw === undefined) return {catalog:clone(INITIAL_ACHIEVEMENT_CATALOG),raw:null,compatible:true,source:"initial",diagnostics:[]};
  let parsed;
  try { parsed=JSON.parse(raw); } catch { return {catalog:clone(INITIAL_ACHIEVEMENT_CATALOG),raw,compatible:false,source:"invalid",diagnostics:["catalog.json.invalid"]}; }
  if (parsed?.schemaVersion !== ACHIEVEMENT_CATALOG_SCHEMA_VERSION) return {catalog:clone(parsed),raw,compatible:false,source:"unsupported",diagnostics:["catalog.schema.unsupported"]};
  const diagnostics=validateAchievementCatalog(parsed);
  return diagnostics.length ? {catalog:clone(parsed),raw,compatible:false,source:"invalid",diagnostics} : {catalog:clone(parsed),raw,compatible:true,source:"stored",diagnostics:[]};
}

function milestoneWithValue(milestone, definition, value) {
  const ratio=Number.isFinite(milestone.presentationValue)&&milestone.value ? milestone.presentationValue/milestone.value : 1,presentationValue=value*ratio;
  const suffix=definition.presentationUnit === "tonne" ? " t" : "";
  return {...milestone,value,presentationValue,label:`${presentationValue}${suffix}`};
}

export function prepareAchievementCatalogChange({role,catalog,definitionId,changes={},action="edit",confirmed=false}) {
  if (!canManageAchievementLibrary(role)) return {applied:false,reason:"forbidden",catalog};
  const current=catalog?.definitions?.find(item=>item.id===definitionId);
  if (!current) return {applied:false,reason:"not-found",catalog};
  const awaiting=AWAITING_IDS.has(current.id);
  if ((action === "archive" || action === "restore") && awaiting) return {applied:false,reason:"awaiting-protected",catalog};
  if (["archive","restore","milestones"].includes(action) && !confirmed) return {applied:false,reason:"confirmation-required",catalog};
  let nextDefinition=clone(current);
  if (action === "archive") return {applied:true,catalog:archiveAchievementDefinition(catalog,current.id),definitionId:current.id};
  if (action === "restore") return {applied:true,catalog:restoreAchievementDefinition(catalog,current.id),definitionId:current.id};
  const allowed=new Set(["name","description","displayOrder"]);
  if (Object.keys(changes).some(key=>!allowed.has(key)) && action !== "milestones") return {applied:false,reason:"protected-field",catalog};
  if (action === "milestones") {
    if (awaiting) return {applied:false,reason:"awaiting-protected",catalog};
    if (!achievementEmblemSupportsDynamicMilestones(current.id)) return {applied:false,reason:"embedded-visual-protected",catalog};
    if (!Array.isArray(changes.values) || changes.values.length !== current.milestones.length) return {applied:false,reason:"milestones-invalid",catalog};
    nextDefinition.milestones=current.milestones.map((item,index)=>milestoneWithValue(item,current,Number(changes.values[index])));
  } else {
    if ("name" in changes) nextDefinition.name=String(changes.name || "").trim().replace(/\s+/g," ");
    if ("description" in changes) nextDefinition.description=String(changes.description || "").trim().replace(/\s+/g," ");
    if ("displayOrder" in changes) nextDefinition.displayOrder=Number(changes.displayOrder);
    if (!nextDefinition.name || nextDefinition.name.length>ACHIEVEMENT_LIBRARY_NAME_LIMIT) return {applied:false,reason:"name-invalid",catalog};
    if (!nextDefinition.description || nextDefinition.description.length>ACHIEVEMENT_LIBRARY_DESCRIPTION_LIMIT) return {applied:false,reason:"description-invalid",catalog};
  }
  if (catalog.definitions.some(item=>item.id!==current.id&&item.displayOrder===nextDefinition.displayOrder)) return {applied:false,reason:"display-order-conflict",catalog};
  const definitionChange=validateAchievementDefinitionChange(current,nextDefinition,false);
  if (!definitionChange.allowed) return {applied:false,reason:"definition-invalid",errors:definitionChange.errors,catalog};
  const next={...catalog,definitions:catalog.definitions.map(item=>item.id===current.id?nextDefinition:item)};
  const errors=validateAchievementCatalog(next);
  if (errors.length) return {applied:false,reason:"catalog-invalid",errors,catalog};
  if (stableJson(next)===stableJson(catalog)) return {applied:false,reason:"unchanged",catalog};
  return {applied:true,catalog:next,definitionId:current.id};
}

export function persistAchievementCatalogChange(storage, readResult, changeResult) {
  if (!readResult?.compatible) return {written:false,reason:"incompatible",catalog:readResult?.catalog};
  if (!changeResult?.applied) return {written:false,reason:changeResult?.reason || "not-applied",catalog:readResult.catalog};
  if (changeResult.catalog.evaluatorActivationDate !== null) return {written:false,reason:"activation-protected",catalog:readResult.catalog};
  const serialized=JSON.stringify(changeResult.catalog),current=storage?.getItem?.(ACHIEVEMENT_CATALOG_STORAGE_KEY);
  if (current===serialized) return {written:false,reason:"unchanged",catalog:changeResult.catalog};
  storage.setItem(ACHIEVEMENT_CATALOG_STORAGE_KEY,serialized);
  return {written:true,reason:"saved",catalog:changeResult.catalog};
}
