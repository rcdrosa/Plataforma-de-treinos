import { FAMILIA_CONQUISTA_IDS } from "../exercicios/biblioteca-exercicios.mjs";

export const CATALOGO_CONQUISTAS_STORAGE_KEY = "terra-conquistas-catalogo-v1";
export const CATALOGO_CONQUISTAS_SCHEMA_VERSION = 1;

export const CONQUISTA_TYPES = Object.freeze(["continuous", "streak"]);
export const CONQUISTA_STATUSES = Object.freeze(["active", "archived"]);
export const CONQUISTA_METRICS = Object.freeze([
  "completed_workouts", "active_months", "family_tonnage", "family_repetitions",
  "family_distance", "family_isometry", "coffee_workouts", "tea_workouts",
  "consecutive_weeks", "season_completion", "annual_seasons_completion",
]);
export const CONQUISTA_RULES = Object.freeze([
  "accumulate", "active_month_minimum", "weekly_streak", "southern_season_active_months",
  "annual_four_seasons",
]);
export const CONQUISTA_UNITS = Object.freeze([
  "workout_count", "month_count", "kilogram", "tonne", "repetition", "meter",
  "second", "coffee_count", "tea_count", "week_count", "season_count",
]);

export const CONQUISTA_DEFINITION_IDS = Object.freeze({
  completedWorkouts: "achievement-completed-workouts-v1",
  activeMonths: "achievement-active-months-v1",
  squat: "achievement-squat-tonnage-v1",
  deadlift: "achievement-deadlift-tonnage-v1",
  swing: "achievement-swing-repetitions-v1",
  farmerWalk: "achievement-farmer-walk-distance-v1",
  pullUp: "achievement-pull-up-repetitions-v1",
  supports: "achievement-supports-repetitions-v1",
  abdominalRepetitions: "achievement-abdominals-repetitions-v1",
  abdominalIsometry: "achievement-abdominals-isometry-v1",
  coffee: "achievement-coffee-workouts-v1",
  tea: "achievement-tea-workouts-v1",
  consecutiveWeeks: "achievement-consecutive-weeks-v1",
});

export const MODELO_TEMPORADA_IDS = Object.freeze({
  summer: "achievement-season-summer-v1",
  autumn: "achievement-season-autumn-v1",
  winter: "achievement-season-winter-v1",
  spring: "achievement-season-spring-v1",
  fourSeasons: "achievement-season-four-seasons-v1",
});

const METRIC_STORAGE_UNITS = Object.freeze({
  completed_workouts: ["workout_count"], active_months: ["month_count"],
  family_tonnage: ["kilogram"], family_repetitions: ["repetition"],
  family_distance: ["meter"], family_isometry: ["second"],
  coffee_workouts: ["coffee_count"], tea_workouts: ["tea_count"],
  consecutive_weeks: ["week_count"], season_completion: ["season_count"],
  annual_seasons_completion: ["season_count"],
});

const EXISTING_FAMILIA_IDS = new Set(Object.values(FAMILIA_CONQUISTA_IDS));
const clone = value => structuredClone(value);
const marco = (definitionId, value, order, label, unit, presentationValue = value) => Object.freeze({
  id: `${definitionId}-milestone-${order}`, value, presentationValue, order, label, levelKey: `level-${order}`, unit,
});
const marcos = (definitionId, values, unit, labelFor = value => `${value}`, presentationValueFor = value => value) => Object.freeze(
  values.map((value, index) => marco(definitionId, value, index + 1, labelFor(value), unit, presentationValueFor(value))),
);
const definition = (input) => Object.freeze({
  status: "active", structuralVersion: 1, symbolKey: input.id, ...input,
  milestones: input.milestones || Object.freeze([]),
});

const continuous = ({ id, name, description, metricKey, storageUnit, presentationUnit = storageUnit, values, displayOrder, familyId: familiaId, ruleKey = "accumulate", ruleConfig, labelFor, presentationValueFor }) => definition({
  id, name, description, type: "continuous", ruleKey, metricKey, storageUnit,
  presentationUnit, milestones: marcos(id, values, storageUnit, labelFor, presentationValueFor), displayOrder,
  ...(familiaId ? { familyId: familiaId } : {}), ...(ruleConfig ? { ruleConfig } : {}),
});

export const INITIAL_CONQUISTA_DEFINITIONS = Object.freeze([
  continuous({ id:CONQUISTA_DEFINITION_IDS.completedWorkouts,name:"Treinos concluídos",description:"Quantidade acumulada de treinos concluídos.",metricKey:"completed_workouts",storageUnit:"workout_count",values:[10,20,50,75,100,250,500],displayOrder:10 }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.activeMonths,name:"Meses ativos",description:"Meses com pelo menos quatro treinos concluídos.",metricKey:"active_months",storageUnit:"month_count",values:[1,3,6,12,24,36],displayOrder:20,ruleKey:"active_month_minimum",ruleConfig:{minimumCompletedWorkouts:4} }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.squat,name:"Agachamento",description:"Tonelagem acumulada da família Agachamento.",metricKey:"family_tonnage",storageUnit:"kilogram",presentationUnit:"tonne",values:[1000,5000,10000,25000,50000],displayOrder:30,familyId:FAMILIA_CONQUISTA_IDS.squat,labelFor:value=>`${value/1000} t`,presentationValueFor:value=>value/1000 }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.deadlift,name:"Levantamento terra",description:"Tonelagem acumulada da família Levantamento terra.",metricKey:"family_tonnage",storageUnit:"kilogram",presentationUnit:"tonne",values:[1000,5000,10000,25000,50000],displayOrder:40,familyId:FAMILIA_CONQUISTA_IDS.deadlift,labelFor:value=>`${value/1000} t`,presentationValueFor:value=>value/1000 }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.swing,name:"Swing",description:"Repetições acumuladas da família Swing.",metricKey:"family_repetitions",storageUnit:"repetition",values:[100,500,1000,2500,5000],displayOrder:50,familyId:FAMILIA_CONQUISTA_IDS.swing }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.farmerWalk,name:"Caminhada do fazendeiro",description:"Distância acumulada da família Caminhada do fazendeiro.",metricKey:"family_distance",storageUnit:"meter",values:[100,500,1000,5000,10000],displayOrder:60,familyId:FAMILIA_CONQUISTA_IDS.farmerWalk }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.pullUp,name:"Barra fixa",description:"Repetições compatíveis acumuladas da família Barra fixa.",metricKey:"family_repetitions",storageUnit:"repetition",values:[10,50,100,250,500],displayOrder:70,familyId:FAMILIA_CONQUISTA_IDS.pullUp }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.supports,name:"Apoios",description:"Repetições acumuladas da família Apoios.",metricKey:"family_repetitions",storageUnit:"repetition",values:[100,500,1000,2500,5000],displayOrder:80,familyId:FAMILIA_CONQUISTA_IDS.supports }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.abdominalRepetitions,name:"Abdominais por repetição",description:"Repetições compatíveis acumuladas da família Abdominais.",metricKey:"family_repetitions",storageUnit:"repetition",values:[100,500,1000,2500,5000],displayOrder:90,familyId:FAMILIA_CONQUISTA_IDS.abdominals }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.abdominalIsometry,name:"Abdominais por isometria",description:"Tempo compatível acumulado da família Abdominais.",metricKey:"family_isometry",storageUnit:"second",values:[300,900,1800,3600,7200],displayOrder:100,familyId:FAMILIA_CONQUISTA_IDS.abdominals }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.coffee,name:"Café",description:"Treinos em que o praticante marcou Tomei café.",metricKey:"coffee_workouts",storageUnit:"coffee_count",values:[1,10,25,50,100],displayOrder:110,ruleConfig:{maximumPerWorkout:1} }),
  continuous({ id:CONQUISTA_DEFINITION_IDS.tea,name:"Chá",description:"Treinos em que o praticante marcou Tomei chá.",metricKey:"tea_workouts",storageUnit:"tea_count",values:[1,10,25,50,100],displayOrder:120,ruleConfig:{maximumPerWorkout:1} }),
  definition({ id:CONQUISTA_DEFINITION_IDS.consecutiveWeeks,name:"Semanas consecutivas",description:"Semanas consecutivas com ao menos um treino.",type:"streak",ruleKey:"weekly_streak",metricKey:"consecutive_weeks",storageUnit:"week_count",presentationUnit:"week_count",milestones:marcos(CONQUISTA_DEFINITION_IDS.consecutiveWeeks,[4,8,12,26,52],"week_count"),displayOrder:130,ruleConfig:{weekStartsOn:1,weekEndsOn:0,minimumCompletedWorkouts:1,currentAndBestAreIndependent:true,earnedMilestonesArePermanent:true,repeatedLevelAwards:false,restartsAutomatically:true,decemberFreeze:{requiredThroughDay:20,freezeFromDay:21,freezeThroughDay:31,resumeMonth:1,resumeDay:1,behavior:"hold"}} }),
  definition({ id:MODELO_TEMPORADA_IDS.summer,name:"Verão",description:"Três meses ativos do verão do Hemisfério Sul.",type:"streak",ruleKey:"southern_season_active_months",metricKey:"season_completion",storageUnit:"season_count",presentationUnit:"season_count",displayOrder:140,seasonal:{months:[12,1,2],yearIdentity:"ending_year",minimumCompletedWorkoutsPerMonth:4,decemberMinimumCompletedWorkouts:2,decemberEligibleThroughDay:20,decemberFreeze:{fromDay:21,throughDay:31}} }),
  definition({ id:MODELO_TEMPORADA_IDS.autumn,name:"Outono",description:"Três meses ativos do outono do Hemisfério Sul.",type:"streak",ruleKey:"southern_season_active_months",metricKey:"season_completion",storageUnit:"season_count",presentationUnit:"season_count",displayOrder:150,seasonal:{months:[3,4,5],yearIdentity:"calendar_year",minimumCompletedWorkoutsPerMonth:4} }),
  definition({ id:MODELO_TEMPORADA_IDS.winter,name:"Inverno",description:"Três meses ativos do inverno do Hemisfério Sul.",type:"streak",ruleKey:"southern_season_active_months",metricKey:"season_completion",storageUnit:"season_count",presentationUnit:"season_count",displayOrder:160,seasonal:{months:[6,7,8],yearIdentity:"calendar_year",minimumCompletedWorkoutsPerMonth:4} }),
  definition({ id:MODELO_TEMPORADA_IDS.spring,name:"Primavera",description:"Três meses ativos da primavera do Hemisfério Sul.",type:"streak",ruleKey:"southern_season_active_months",metricKey:"season_completion",storageUnit:"season_count",presentationUnit:"season_count",displayOrder:170,seasonal:{months:[9,10,11],yearIdentity:"calendar_year",minimumCompletedWorkoutsPerMonth:4} }),
  definition({ id:MODELO_TEMPORADA_IDS.fourSeasons,name:"Quatro Estações",description:"Conclusão das quatro estações do mesmo ano.",type:"streak",ruleKey:"annual_four_seasons",metricKey:"annual_seasons_completion",storageUnit:"season_count",presentationUnit:"season_count",displayOrder:180,seasonal:{yearIdentity:"calendar_year",requires:[MODELO_TEMPORADA_IDS.summer,MODELO_TEMPORADA_IDS.autumn,MODELO_TEMPORADA_IDS.winter,MODELO_TEMPORADA_IDS.spring],preserveIndividualAwards:true} }),
]);

export const INITIAL_CATALOGO_CONQUISTAS = Object.freeze({
  schemaVersion: CATALOGO_CONQUISTAS_SCHEMA_VERSION,
  evaluatorActivationDate: null,
  definitions: INITIAL_CONQUISTA_DEFINITIONS,
});

const duplicateValues = values => new Set(values).size !== values.length;
export function validateConquistaDefinition(item) {
  const errors = [];
  if (!item || typeof item !== "object") return ["definition.invalid"];
  if (typeof item.id !== "string" || !item.id.trim()) errors.push("id.invalid");
  if (!CONQUISTA_TYPES.includes(item.type)) errors.push("type.invalid");
  if (!CONQUISTA_STATUSES.includes(item.status)) errors.push("status.invalid");
  if (!CONQUISTA_METRICS.includes(item.metricKey)) errors.push("metric.invalid");
  if (!CONQUISTA_RULES.includes(item.ruleKey)) errors.push("rule.invalid");
  if (!CONQUISTA_UNITS.includes(item.storageUnit) || !CONQUISTA_UNITS.includes(item.presentationUnit)) errors.push("unit.invalid");
  if (!METRIC_STORAGE_UNITS[item.metricKey]?.includes(item.storageUnit)) errors.push("metric-unit.incompatible");
  if (!Number.isInteger(item.displayOrder) || item.displayOrder < 0) errors.push("display-order.invalid");
  if (!Number.isInteger(item.structuralVersion) || item.structuralVersion < 1) errors.push("structural-version.invalid");
  if (item.familyId && !EXISTING_FAMILIA_IDS.has(item.familyId)) errors.push("family.invalid");
  const isSazonal = item.ruleKey === "southern_season_active_months" || item.ruleKey === "annual_four_seasons";
  if (!isSazonal && (!Array.isArray(item.milestones) || item.milestones.length === 0)) errors.push("milestones.required");
  if (Array.isArray(item.milestones)) {
    const ids = item.milestones.map(entry => entry.id);
    const values = item.milestones.map(entry => entry.value);
    if (duplicateValues(ids)) errors.push("milestone-id.duplicate");
    if (duplicateValues(values)) errors.push("milestone-value.duplicate");
    item.milestones.forEach((entry, index) => {
      if (!Number.isFinite(entry.value) || entry.value <= 0) errors.push("milestone-value.invalid");
      if (entry.order !== index + 1) errors.push("milestone-order.invalid");
      if (entry.unit !== item.storageUnit) errors.push("milestone-unit.incompatible");
      if (index > 0 && entry.value <= item.milestones[index - 1].value) errors.push("milestone-value.not-increasing");
    });
  }
  if (item.ruleKey === "active_month_minimum" && item.ruleConfig?.minimumCompletedWorkouts !== 4) errors.push("active-month.invalid");
  if (item.ruleKey === "weekly_streak") {
    const config = item.ruleConfig;
    if (config?.weekStartsOn !== 1 || config?.weekEndsOn !== 0 || config?.minimumCompletedWorkouts !== 1) errors.push("weekly-streak.invalid");
    const freeze = config?.decemberFreeze;
    if (freeze?.requiredThroughDay !== 20 || freeze?.freezeFromDay !== 21 || freeze?.freezeThroughDay !== 31 || freeze?.resumeMonth !== 1 || freeze?.resumeDay !== 1 || freeze?.behavior !== "hold") errors.push("december-freeze.invalid");
  }
  if (item.ruleKey === "southern_season_active_months") {
    const validMonths = [[12,1,2],[3,4,5],[6,7,8],[9,10,11]].some(months => JSON.stringify(months) === JSON.stringify(item.seasonal?.months));
    if (!validMonths || item.seasonal?.minimumCompletedWorkoutsPerMonth !== 4) errors.push("season-months.invalid");
    if (item.seasonal?.months?.[0] === 12) {
      const sazonal = item.seasonal;
      if (sazonal.yearIdentity !== "ending_year" || sazonal.decemberMinimumCompletedWorkouts !== 2 || sazonal.decemberEligibleThroughDay !== 20 || sazonal.decemberFreeze?.fromDay !== 21 || sazonal.decemberFreeze?.throughDay !== 31) errors.push("summer-identity.invalid");
    }
  }
  if (item.ruleKey === "annual_four_seasons") {
    if (JSON.stringify(item.seasonal?.requires) !== JSON.stringify([MODELO_TEMPORADA_IDS.summer,MODELO_TEMPORADA_IDS.autumn,MODELO_TEMPORADA_IDS.winter,MODELO_TEMPORADA_IDS.spring]) || item.seasonal?.preserveIndividualAwards !== true) errors.push("four-seasons.invalid");
  }
  return [...new Set(errors)];
}

export function validateCatalogoConquistas(catalogo) {
  const errors = [];
  if (!catalogo || typeof catalogo !== "object") return ["catalog.invalid"];
  if (catalogo.schemaVersion !== CATALOGO_CONQUISTAS_SCHEMA_VERSION) errors.push("schema-version.invalid");
  if (catalogo.evaluatorActivationDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(catalogo.evaluatorActivationDate || "")) errors.push("activation-date.invalid");
  if (!Array.isArray(catalogo.definitions)) return [...errors, "definitions.invalid"];
  const ids = catalogo.definitions.map(item => item?.id);
  if (duplicateValues(ids)) errors.push("definition-id.duplicate");
  const orders = catalogo.definitions.map(item => item?.displayOrder);
  if (duplicateValues(orders)) errors.push("display-order.duplicate");
  catalogo.definitions.forEach(item => validateConquistaDefinition(item).forEach(error => errors.push(`${item?.id || "unknown"}:${error}`)));
  return errors;
}

export function seedCatalogoConquistas(input) {
  const source = input && typeof input === "object" && Array.isArray(input.definitions) ? input : {};
  const defaults = new Map(INITIAL_CONQUISTA_DEFINITIONS.map(item => [item.id, item]));
  const seen = new Set();
  const preserved = [];
  for (const item of source.definitions || []) {
    if (!item || typeof item.id !== "string" || seen.has(item.id)) continue;
    const merged = defaults.has(item.id) ? { ...clone(defaults.get(item.id)), ...clone(item) } : clone(item);
    if (validateConquistaDefinition(merged).length === 0) { preserved.push(merged); seen.add(item.id); }
    else if (defaults.has(item.id)) { preserved.push({ ...clone(defaults.get(item.id)), status:item.status === "archived" ? "archived" : "active" }); seen.add(item.id); }
  }
  for (const item of INITIAL_CONQUISTA_DEFINITIONS) if (!seen.has(item.id)) preserved.push(clone(item));
  const result = { schemaVersion:CATALOGO_CONQUISTAS_SCHEMA_VERSION,evaluatorActivationDate:source.evaluatorActivationDate ?? null,definitions:preserved };
  return validateCatalogoConquistas(result).length === 0 ? result : clone(INITIAL_CATALOGO_CONQUISTAS);
}

export function ensureCatalogoConquistas(storage) {
  let parsed = null;
  try { parsed = JSON.parse(storage?.getItem?.(CATALOGO_CONQUISTAS_STORAGE_KEY) || "null"); } catch { /* valor inválido recebe seed seguro */ }
  const catalogo = seedCatalogoConquistas(parsed);
  const serialized = JSON.stringify(catalogo);
  if (storage?.getItem?.(CATALOGO_CONQUISTAS_STORAGE_KEY) !== serialized) storage?.setItem?.(CATALOGO_CONQUISTAS_STORAGE_KEY, serialized);
  return catalogo;
}

export function archiveConquistaDefinition(catalogo, definitionId) { return updateStatus(catalogo, definitionId, "archived"); }
export function restoreConquistaDefinition(catalogo, definitionId) { return updateStatus(catalogo, definitionId, "active"); }
function updateStatus(catalogo, definitionId, status) {
  if (!catalogo.definitions.some(item => item.id === definitionId)) return catalogo;
  const definitions = catalogo.definitions.map(item => item.id === definitionId ? { ...item, status } : item);
  return { ...catalogo, definitions };
}

const STRUCTURAL_FIELDS = Object.freeze(["type","metricKey","ruleKey","ruleConfig","storageUnit","presentationUnit","milestones","familyId","structuralVersion","seasonal"]);
const EDITABLE_AFTER_AWARD = Object.freeze(["name","description","symbolKey","displayOrder"]);
export function validateConquistaDefinitionChange(current, next, hasAwards) {
  const validationErrors = validateConquistaDefinition(next);
  if (validationErrors.length) return { allowed:false,errors:validationErrors };
  if (!hasAwards) return { allowed:true,errors:[] };
  const changed = Object.keys({ ...current, ...next }).filter(key => JSON.stringify(current[key]) !== JSON.stringify(next[key]));
  const blocked = changed.filter(key => STRUCTURAL_FIELDS.includes(key) || !EDITABLE_AFTER_AWARD.includes(key));
  return blocked.length ? { allowed:false,errors:blocked.map(key => `awarded.${key}.locked`) } : { allowed:true,errors:[] };
}

export function createEdicaoTemporada(modeloId, year) {
  if (!Number.isInteger(year) || year < 1) throw new Error("season-year.invalid");
  const modelo = INITIAL_CONQUISTA_DEFINITIONS.find(item => item.id === modeloId && item.seasonal);
  if (!modelo) throw new Error("season-template.invalid");
  if (modeloId === MODELO_TEMPORADA_IDS.fourSeasons) return { id:`${modeloId}:${year}`,templateId: modeloId,year,requires:modelo.seasonal.requires.map(id => `${id}:${year}`) };
  const months = modelo.seasonal.months.map(month => ({ year:modelo.seasonal.yearIdentity === "ending_year" && month === 12 ? year - 1 : year,month }));
  return { id:`${modeloId}:${year}`,templateId: modeloId,year,months };
}
