import {
  CATALOGO_CONQUISTAS_SCHEMA_VERSION,
  CATALOGO_CONQUISTAS_STORAGE_KEY,
  CONQUISTA_DEFINITION_IDS,
  INITIAL_CATALOGO_CONQUISTAS,
  MODELO_TEMPORADA_IDS,
  archiveConquistaDefinition,
  createEdicaoTemporada,
  restoreConquistaDefinition,
  validateCatalogoConquistas,
  validateConquistaDefinitionChange,
} from "./catalogo-conquistas.mjs";
import { FAMILIA_CONQUISTA_IDS, normalizeBibliotecaNome } from "../exercicios/biblioteca-exercicios.mjs";
import { formatGaleriaCivilDate, formatGaleriaCivilMonth, formatGaleriaCivilPeriod } from "./galeria-conquistas.mjs";
import { emblemaConquistaSupportsDynamicMarcos, resolveEmblemasConquista } from "./emblemas-conquista.mjs";

export const BIBLIOTECA_CONQUISTAS_NOME_LIMIT = 80;
export const BIBLIOTECA_CONQUISTAS_DESCRIPTION_LIMIT = 300;
export const BIBLIOTECA_CONQUISTAS_ROLE = "guild-master";

const clone = value => structuredClone(value);
const stableJson = value => JSON.stringify(value);
const AWAITING_IDS = new Set([CONQUISTA_DEFINITION_IDS.coffee, CONQUISTA_DEFINITION_IDS.tea]);
const FAMILIA_LABELS = Object.freeze({
  [FAMILIA_CONQUISTA_IDS.squat]:"Agachamento",
  [FAMILIA_CONQUISTA_IDS.deadlift]:"Levantamento terra",
  [FAMILIA_CONQUISTA_IDS.swing]:"Kettlebell swing",
  [FAMILIA_CONQUISTA_IDS.farmerWalk]:"Caminhada do fazendeiro",
  [FAMILIA_CONQUISTA_IDS.pullUp]:"Barra fixa",
  [FAMILIA_CONQUISTA_IDS.supports]:"Apoios",
  [FAMILIA_CONQUISTA_IDS.abdominals]:"Abdominais",
});
const UNIT_LABELS = Object.freeze({workout_count:"treinos",month_count:"meses",kilogram:"quilogramas",tonne:"toneladas",repetition:"repetições",meter:"metros",second:"segundos",coffee_count:"cafés",tea_count:"chás",week_count:"semanas",season_count:"estações"});
const RULE_LABELS = Object.freeze({accumulate:"Acumular a medida indicada",active_month_minimum:"Mês com pelo menos quatro treinos",weekly_streak:"Ao menos um treino por semana elegível",southern_season_active_months:"Cumprir os três meses da estação",annual_four_seasons:"Cumprir as quatro estações do mesmo ano"});

export function canManageBibliotecaConquistas(role) { return role === BIBLIOTECA_CONQUISTAS_ROLE; }
export function bibliotecaConquistasStatus(definition) {
  if (AWAITING_IDS.has(definition?.id)) return "awaiting_data_source";
  return definition?.status === "archived" ? "archived" : "active";
}
export function bibliotecaConquistasType(definition) {
  if (definition?.ruleKey === "weekly_streak") return "consecutive_weeks";
  if (definition?.ruleKey === "southern_season_active_months") return "seasonal";
  if (definition?.ruleKey === "annual_four_seasons") return "four_seasons";
  return "continuous";
}
export function familiaBibliotecaConquista(definition) {
  if (definition?.familyId) return { id:definition.familyId,label:FAMILIA_LABELS[definition.familyId] || "Família catalogada" };
  const especial = {
    [CONQUISTA_DEFINITION_IDS.completedWorkouts]:"Treinos concluídos",
    [CONQUISTA_DEFINITION_IDS.activeMonths]:"Meses ativos",
    [CONQUISTA_DEFINITION_IDS.coffee]:"Café",
    [CONQUISTA_DEFINITION_IDS.tea]:"Chá",
    [CONQUISTA_DEFINITION_IDS.consecutiveWeeks]:"Semanas consecutivas",
    [MODELO_TEMPORADA_IDS.fourSeasons]:"Quatro Estações",
  };
  return definition?.ruleKey === "southern_season_active_months"
    ? { id:"seasons",label:"Estações" }
    : { id:definition?.id || "unknown",label:especial[definition?.id] || definition?.name || "Sem família" };
}

const typeLabel = value => ({continuous:"Contínua",consecutive_weeks:"Semanas consecutivas",seasonal:"Sazonal",four_seasons:"Quatro Estações"}[value] || value);
const statusLabel = value => ({active:"Ativa",archived:"Arquivada",awaiting_data_source:"Aguardando fonte oficial"}[value] || value);
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
function temporadaPreview(definition, referenceYear) {
  if (definition.ruleKey === "annual_four_seasons") return {
    year:referenceYear,
    dependencies:definition.seasonal.requires.map(id => INITIAL_CATALOGO_CONQUISTAS.definitions.find(item => item.id === id)?.name || id),
    explanation:"Exige Verão, Outono, Inverno e Primavera do mesmo ano.",
  };
  if (definition.ruleKey !== "southern_season_active_months") return null;
  const edicao=createEdicaoTemporada(definition.id,referenceYear),months=edicao.months.map(item=>({
    technicalId:`${item.year}-${String(item.month).padStart(2,"0")}`,
    label:formatGaleriaCivilMonth(`${item.year}-${String(item.month).padStart(2,"0")}`),
  }));
  const first=edicao.months[0],last=edicao.months.at(-1),start=`${first.year}-${String(first.month).padStart(2,"0")}-01`,end=`${last.year}-${String(last.month).padStart(2,"0")}-${String(lastDay(last.year,last.month)).padStart(2,"0")}`;
  return { id:edicao.id,year:referenceYear,months,start,end,periodLabel:formatGaleriaCivilPeriod(start,end),startLabel:formatGaleriaCivilDate(start),endLabel:formatGaleriaCivilDate(end) };
}

function cardFromDefinition(definition, referenceYear) {
  const familia=familiaBibliotecaConquista(definition),type=bibliotecaConquistasType(definition),status=bibliotecaConquistasStatus(definition);
  const emblemas=resolveEmblemasConquista(definition).map(emblema=>({...emblema,visualState:status==="archived"?"archived":"current"}));
  return {
    id:definition.id,name:definition.name,description:definition.description,displayOrder:definition.displayOrder,
    familyId:familia.id,familyLabel:familia.label,type,typeLabel:typeLabel(type),status,statusLabel:statusLabel(status),
    unit:definition.storageUnit,unitLabel:UNIT_LABELS[definition.storageUnit] || definition.storageUnit,
    ruleKey:definition.ruleKey,ruleLabel:RULE_LABELS[definition.ruleKey] || definition.ruleKey,
    milestones:(definition.milestones || []).map(item=>({id:item.id,value:item.value,label:item.label,unit:item.unit,order:item.order})),
    seasonal:clone(definition.seasonal || null),seasonPreview:temporadaPreview(definition,referenceYear),
    awaitingReason:status === "awaiting_data_source" ? "Ainda não existe uma fonte oficial para registrar esta medida." : null,
    editable:status !== "awaiting_data_source",visualMilestonesEditable:emblemaConquistaSupportsDynamicMarcos(definition.id),emblems: emblemas,technical:clone(definition),
  };
}

export function summarizeCatalogoConquistas(catalogo) {
  const cards=(catalogo?.definitions || []).map(item=>cardFromDefinition(item,2026));
  const countBy=key=>Object.fromEntries([...new Set(cards.map(item=>item[key]))].sort().map(value=>[value,cards.filter(item=>item[key]===value).length]));
  return {total:cards.length,active:cards.filter(item=>item.status==="active").length,archived:cards.filter(item=>item.status==="archived").length,awaitingDataSource:cards.filter(item=>item.status==="awaiting_data_source").length,byFamily:countBy("familyLabel"),byType:countBy("typeLabel")};
}

export function filterBibliotecaConquistasCards(cards, filters={}) {
  const query=normalizeBibliotecaNome(filters.search || "");
  return cards.filter(item=>!query||[item.name,item.description,item.familyLabel].some(value=>normalizeBibliotecaNome(value).includes(query)))
    .filter(item=>!filters.family||item.familyId===filters.family)
    .filter(item=>!filters.type||item.type===filters.type)
    .filter(item=>!filters.status||item.status===filters.status)
    .filter(item=>!filters.unit||item.unit===filters.unit);
}

export function buildBibliotecaConquistasAdministrador({ role,catalog: catalogo=INITIAL_CATALOGO_CONQUISTAS,filters={},referenceYear=2026 }={}) {
  if (!canManageBibliotecaConquistas(role)) return {visible:false,authorized:false,cards:[],filteredCards:[],summary:null,filters:{families:[],types:[],statuses:[],units:[]}};
  const cards=(catalogo.definitions || []).map(item=>cardFromDefinition(item,referenceYear)).sort((a,b)=>a.displayOrder-b.displayOrder||a.id.localeCompare(b.id));
  const optionLabelKeys={familyId:"familyLabel",type:"typeLabel",status:"statusLabel",unit:"unitLabel"};
  const options=key=>[...new Map(cards.map(item=>[item[key],item])).values()].map(item=>({value:item[key],label:item[optionLabelKeys[key]] || item[key]})).sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
  return {visible:true,authorized:true,cards,filteredCards:filterBibliotecaConquistasCards(cards,filters),summary:summarizeCatalogoConquistas(catalogo),filters:{families:options("familyId"),types:options("type"),statuses:options("status"),units:options("unit")}};
}

export function readCatalogoConquistasForBiblioteca(storage) {
  const raw=storage?.getItem?.(CATALOGO_CONQUISTAS_STORAGE_KEY);
  if (raw === null || raw === undefined) return {catalog:clone(INITIAL_CATALOGO_CONQUISTAS),raw:null,compatible:true,source:"initial",diagnostics:[]};
  let parsed;
  try { parsed=JSON.parse(raw); } catch { return {catalog:clone(INITIAL_CATALOGO_CONQUISTAS),raw,compatible:false,source:"invalid",diagnostics:["catalog.json.invalid"]}; }
  if (parsed?.schemaVersion !== CATALOGO_CONQUISTAS_SCHEMA_VERSION) return {catalog:clone(parsed),raw,compatible:false,source:"unsupported",diagnostics:["catalog.schema.unsupported"]};
  const diagnostics=validateCatalogoConquistas(parsed);
  return diagnostics.length ? {catalog:clone(parsed),raw,compatible:false,source:"invalid",diagnostics} : {catalog:clone(parsed),raw,compatible:true,source:"stored",diagnostics:[]};
}

function marcoWithValue(marco, definition, value) {
  const ratio=Number.isFinite(marco.presentationValue)&&marco.value ? marco.presentationValue/marco.value : 1,presentationValue=value*ratio;
  const suffix=definition.presentationUnit === "tonne" ? " t" : "";
  return {...marco,value,presentationValue,label:`${presentationValue}${suffix}`};
}

export function prepareCatalogoConquistasChange({role,catalog: catalogo,definitionId,changes={},action="edit",confirmed=false}) {
  if (!canManageBibliotecaConquistas(role)) return {applied:false,reason:"forbidden",catalog: catalogo};
  const current=catalogo?.definitions?.find(item=>item.id===definitionId);
  if (!current) return {applied:false,reason:"not-found",catalog: catalogo};
  const awaiting=AWAITING_IDS.has(current.id);
  if ((action === "archive" || action === "restore") && awaiting) return {applied:false,reason:"awaiting-protected",catalog: catalogo};
  if (["archive","restore","milestones"].includes(action) && !confirmed) return {applied:false,reason:"confirmation-required",catalog: catalogo};
  let nextDefinition=clone(current);
  if (action === "archive") return {applied:true,catalog:archiveConquistaDefinition(catalogo,current.id),definitionId:current.id};
  if (action === "restore") return {applied:true,catalog:restoreConquistaDefinition(catalogo,current.id),definitionId:current.id};
  const allowed=new Set(["name","description","displayOrder"]);
  if (Object.keys(changes).some(key=>!allowed.has(key)) && action !== "milestones") return {applied:false,reason:"protected-field",catalog: catalogo};
  if (action === "milestones") {
    if (awaiting) return {applied:false,reason:"awaiting-protected",catalog: catalogo};
    if (!emblemaConquistaSupportsDynamicMarcos(current.id)) return {applied:false,reason:"embedded-visual-protected",catalog: catalogo};
    if (!Array.isArray(changes.values) || changes.values.length !== current.milestones.length) return {applied:false,reason:"milestones-invalid",catalog: catalogo};
    nextDefinition.milestones=current.milestones.map((item,index)=>marcoWithValue(item,current,Number(changes.values[index])));
  } else {
    if ("name" in changes) nextDefinition.name=String(changes.name || "").trim().replace(/\s+/g," ");
    if ("description" in changes) nextDefinition.description=String(changes.description || "").trim().replace(/\s+/g," ");
    if ("displayOrder" in changes) nextDefinition.displayOrder=Number(changes.displayOrder);
    if (!nextDefinition.name || nextDefinition.name.length>BIBLIOTECA_CONQUISTAS_NOME_LIMIT) return {applied:false,reason:"name-invalid",catalog: catalogo};
    if (!nextDefinition.description || nextDefinition.description.length>BIBLIOTECA_CONQUISTAS_DESCRIPTION_LIMIT) return {applied:false,reason:"description-invalid",catalog: catalogo};
  }
  if (catalogo.definitions.some(item=>item.id!==current.id&&item.displayOrder===nextDefinition.displayOrder)) return {applied:false,reason:"display-order-conflict",catalog: catalogo};
  const definitionChange=validateConquistaDefinitionChange(current,nextDefinition,false);
  if (!definitionChange.allowed) return {applied:false,reason:"definition-invalid",errors:definitionChange.errors,catalog: catalogo};
  const next={...catalogo,definitions:catalogo.definitions.map(item=>item.id===current.id?nextDefinition:item)};
  const errors=validateCatalogoConquistas(next);
  if (errors.length) return {applied:false,reason:"catalog-invalid",errors,catalog: catalogo};
  if (stableJson(next)===stableJson(catalogo)) return {applied:false,reason:"unchanged",catalog: catalogo};
  return {applied:true,catalog:next,definitionId:current.id};
}

export function persistCatalogoConquistasChange(storage, readResult, changeResult) {
  if (!readResult?.compatible) return {written:false,reason:"incompatible",catalog:readResult?.catalog};
  if (!changeResult?.applied) return {written:false,reason:changeResult?.reason || "not-applied",catalog:readResult.catalog};
  if (changeResult.catalog.evaluatorActivationDate !== null) return {written:false,reason:"activation-protected",catalog:readResult.catalog};
  const serialized=JSON.stringify(changeResult.catalog),current=storage?.getItem?.(CATALOGO_CONQUISTAS_STORAGE_KEY);
  if (current===serialized) return {written:false,reason:"unchanged",catalog:changeResult.catalog};
  storage.setItem(CATALOGO_CONQUISTAS_STORAGE_KEY,serialized);
  return {written:true,reason:"saved",catalog:changeResult.catalog};
}
