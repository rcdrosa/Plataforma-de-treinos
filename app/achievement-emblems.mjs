import {
  ACHIEVEMENT_DEFINITION_IDS,
  INITIAL_ACHIEVEMENT_CATALOG,
  SEASON_TEMPLATE_IDS,
} from "./achievement-catalog.mjs";

export const ACHIEVEMENT_EMBLEM_BASE_PATH = "/achievements/v1";
export const ACHIEVEMENT_EMBLEM_ASSET_COUNT = 83;
export const ACHIEVEMENT_EMBLEM_AGGREGATE_SHA256 = "b98d6f763fad337eb997201d798a4daf8fb0483ba9a4f292c5e086dc4660d5f8";
export const ACHIEVEMENT_EMBLEM_YEARS = Object.freeze([2026, 2027, 2028]);
export const ACHIEVEMENT_EMBLEM_NUMBERING_MODES = Object.freeze({
  dynamicPlate:"dynamic_plate",
  embeddedNumber:"embedded_number",
  embeddedYear:"embedded_year",
});

const dynamic = ACHIEVEMENT_EMBLEM_NUMBERING_MODES.dynamicPlate;
const embeddedNumber = ACHIEVEMENT_EMBLEM_NUMBERING_MODES.embeddedNumber;
const embeddedYear = ACHIEVEMENT_EMBLEM_NUMBERING_MODES.embeddedYear;
const plate = (x, y, maxWidth, fontSize=104) => Object.freeze({x,y,maxWidth,fontSize});

const VISUAL_FAMILIES = Object.freeze({
  [ACHIEVEMENT_DEFINITION_IDS.completedWorkouts]:{family:"Treinos concluídos",folder:"treinos-concluidos",files:["treinos-concluidos-10.png","treinos-concluidos-20.png","treinos-concluidos-50.png","treinos-concluidos-75.png","treinos-concluidos-100.png","treinos-concluidos-250.png","treinos-concluidos-500.png"],values:[10,20,50,75,100,250,500],mode:embeddedNumber},
  [ACHIEVEMENT_DEFINITION_IDS.activeMonths]:{family:"Meses ativos",folder:"meses-ativos",files:["meses-ativos-1-sem-numero.png","meses-ativos-3-sem-numero.png","meses-ativos-6-sem-numero.png","meses-ativos-12-sem-numero.png","meses-ativos-24-sem-numero.png","meses-ativos-36-sem-numero.png"],values:[1,3,6,12,24,36],mode:dynamic,plate:plate(512,891,210,112)},
  [ACHIEVEMENT_DEFINITION_IDS.squat]:{family:"Agachamento",folder:"agachamento",files:["agachamento-01-1t-placa-vazia.png","agachamento-02-5t-placa-vazia.png","agachamento-03-10t-placa-vazia.png","agachamento-04-25t-placa-vazia.png","agachamento-05-50t-placa-vazia.png"],values:[1000,5000,10000,25000,50000],mode:dynamic,plate:plate(512,870,245,78)},
  [ACHIEVEMENT_DEFINITION_IDS.deadlift]:{family:"Levantamento terra",folder:"levantamento-terra",files:["levantamento-terra-01-1t-placa-vazia.png","levantamento-terra-02-5t-placa-vazia.png","levantamento-terra-03-10t-placa-vazia.png","levantamento-terra-04-25t-placa-vazia.png","levantamento-terra-05-50t-placa-vazia.png"],values:[1000,5000,10000,25000,50000],mode:dynamic,plate:plate(512,916,290,80)},
  [ACHIEVEMENT_DEFINITION_IDS.swing]:{family:"Kettlebell swing",folder:"kettlebell-swing",files:["kettlebell-swing-100.png","kettlebell-swing-500.png","kettlebell-swing-1000.png","kettlebell-swing-2500.png","kettlebell-swing-5000.png"],values:[100,500,1000,2500,5000],mode:dynamic,plate:plate(512,870,278,92)},
  [ACHIEVEMENT_DEFINITION_IDS.farmerWalk]:{family:"Caminhada do fazendeiro",folder:"caminhada-fazendeiro",files:["caminhada-fazendeiro-100m.png","caminhada-fazendeiro-500m.png","caminhada-fazendeiro-1000m.png","caminhada-fazendeiro-5000m.png","caminhada-fazendeiro-10000m.png"],values:[100,500,1000,5000,10000],mode:dynamic,plate:plate(512,876,296,86)},
  [ACHIEVEMENT_DEFINITION_IDS.pullUp]:{family:"Barra fixa",folder:"barra-fixa",files:["barra-fixa-10.png","barra-fixa-50.png","barra-fixa-100.png","barra-fixa-250.png","barra-fixa-500.png"],values:[10,50,100,250,500],mode:dynamic,plate:plate(512,881,322,100)},
  [ACHIEVEMENT_DEFINITION_IDS.supports]:{family:"Apoios",folder:"apoios",files:["apoios-100.png","apoios-500.png","apoios-1000.png","apoios-2500.png","apoios-5000.png"],values:[100,500,1000,2500,5000],mode:dynamic,plate:plate(512,877,292,92)},
  [ACHIEVEMENT_DEFINITION_IDS.abdominalRepetitions]:{family:"Abdominais",subfamily:"Repetições",folder:"abdominais/repeticoes",files:["abdominais-repeticoes-100.png","abdominais-repeticoes-500.png","abdominais-repeticoes-1000.png","abdominais-repeticoes-2500.png","abdominais-repeticoes-5000.png"],values:[100,500,1000,2500,5000],mode:dynamic,plate:plate(512,876,286,92)},
  [ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry]:{family:"Abdominais",subfamily:"Isometria",folder:"abdominais/isometria",files:["abdominais-isometria-300s.png","abdominais-isometria-900s.png","abdominais-isometria-1800s.png","abdominais-isometria-3600s.png","abdominais-isometria-7200s.png"],values:[300,900,1800,3600,7200],mode:dynamic,plate:plate(512,877,300,88)},
  [ACHIEVEMENT_DEFINITION_IDS.coffee]:{family:"Caf\u00e9",folder:"cafe",files:["cafe-1.png","cafe-10.png","cafe-25.png","cafe-50.png","cafe-100.png"],values:[1,10,25,50,100],mode:embeddedNumber},
  [ACHIEVEMENT_DEFINITION_IDS.tea]:{family:"Ch\u00e1",folder:"cha",files:["cha-1.png","cha-10.png","cha-25.png","cha-50.png","cha-100.png"],values:[1,10,25,50,100],mode:embeddedNumber},
  [ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks]:{family:"Semanas consecutivas",folder:"semanas-consecutivas",files:["semanas-consecutivas-4.png","semanas-consecutivas-8.png","semanas-consecutivas-12.png","semanas-consecutivas-26.png","semanas-consecutivas-52.png"],values:[4,8,12,26,52],mode:embeddedNumber},
});

const SEASON_ASSETS = Object.freeze({
  [SEASON_TEMPLATE_IDS.summer]:{family:"Estações",subfamily:"Verão",file:"verao"},
  [SEASON_TEMPLATE_IDS.autumn]:{family:"Estações",subfamily:"Outono",file:"outono"},
  [SEASON_TEMPLATE_IDS.winter]:{family:"Estações",subfamily:"Inverno",file:"inverno"},
  [SEASON_TEMPLATE_IDS.spring]:{family:"Estações",subfamily:"Primavera",file:"primavera"},
  [SEASON_TEMPLATE_IDS.fourSeasons]:{family:"Estações",subfamily:"Quatro Estações",file:"quatro-estacoes"},
});

const pathFor = relativePath => `${ACHIEVEMENT_EMBLEM_BASE_PATH}/${relativePath}`;
const catalogDefinition = id => INITIAL_ACHIEVEMENT_CATALOG.definitions.find(item => item.id === id);

function baseRecords() {
  const continuous = Object.entries(VISUAL_FAMILIES).flatMap(([definitionId,config]) => config.files.map((file,index) => ({
    id:`${definitionId}:emblem:${index + 1}`,
    definitionId,
    family:config.family,
    subfamily:config.subfamily || null,
    level:index + 1,
    milestone:config.values[index],
    unit:catalogDefinition(definitionId)?.storageUnit || null,
    seasonEdition:null,
    year:null,
    path:pathFor(`${config.folder}/${file}`),
    numberingMode:config.mode,
    platePosition:config.plate || null,
  })));
  const seasonal = Object.entries(SEASON_ASSETS).flatMap(([definitionId,config]) => ACHIEVEMENT_EMBLEM_YEARS.map(year => ({
    id:`${definitionId}:emblem:${year}`,
    definitionId,
    family:config.family,
    subfamily:config.subfamily,
    level:null,
    milestone:config.subfamily,
    unit:"season_count",
    seasonEdition:`${definitionId}:${year}`,
    year,
    path:pathFor(`estacoes/${year}/${config.file}-${year}.png`),
    numberingMode:embeddedYear,
    platePosition:null,
  })));
  return [...continuous,...seasonal];
}

export const ACHIEVEMENT_EMBLEM_MAP = Object.freeze(baseRecords().map(item => Object.freeze(item)));

export function formatAchievementEmblemValue(definition, value) {
  if (!Number.isFinite(value)) return null;
  switch (definition?.storageUnit) {
    case "kilogram": return `${new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(value / 1000)} t`;
    case "meter": return value >= 1000 && value % 1000 === 0 ? `${new Intl.NumberFormat("pt-BR").format(value / 1000)} km` : `${new Intl.NumberFormat("pt-BR").format(value)} m`;
    case "second": return value % 60 === 0 ? `${new Intl.NumberFormat("pt-BR").format(value / 60)} min` : `${new Intl.NumberFormat("pt-BR").format(value)} s`;
    default: return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(value);
  }
}

export function resolveAchievementEmblems(definition, {years=ACHIEVEMENT_EMBLEM_YEARS}={}) {
  if (!definition?.id) return [];
  if (SEASON_ASSETS[definition.id]) return ACHIEVEMENT_EMBLEM_MAP
    .filter(item => item.definitionId === definition.id && years.includes(item.year))
    .map(item => ({...item,label:`${definition.name} ${item.year}`,displayValue:null}));
  const records=ACHIEVEMENT_EMBLEM_MAP.filter(item => item.definitionId === definition.id).sort((a,b)=>a.level-b.level);
  const milestones=Array.isArray(definition.milestones) ? definition.milestones : [];
  return records.map((item,index) => ({
    ...item,
    milestoneId:milestones[index]?.id || null,
    milestone:milestones[index]?.value ?? item.milestone,
    unit:milestones[index]?.unit || definition.storageUnit || item.unit,
    label:milestones[index]?.label || String(item.milestone),
    displayValue:item.numberingMode === dynamic ? formatAchievementEmblemValue(definition,milestones[index]?.value ?? item.milestone) : null,
  }));
}

export function validateAchievementEmblemMap({catalog=INITIAL_ACHIEVEMENT_CATALOG,assetPaths,seasonYears=ACHIEVEMENT_EMBLEM_YEARS}={}) {
  const errors=[];
  const paths=ACHIEVEMENT_EMBLEM_MAP.map(item=>item.path);
  if(new Set(paths).size!==paths.length) errors.push("asset-path.duplicate");
  for(const definition of catalog?.definitions || []) {
    const records=ACHIEVEMENT_EMBLEM_MAP.filter(item=>item.definitionId===definition.id);
    if(SEASON_ASSETS[definition.id]) {
      for(const year of seasonYears) if(!records.some(item=>item.year===year)) errors.push(`${definition.id}:season-year.missing:${year}`);
    } else {
      if(records.length!==(definition.milestones || []).length) errors.push(`${definition.id}:level-asset.mismatch`);
      const config=VISUAL_FAMILIES[definition.id];
      if(config?.mode===embeddedNumber && JSON.stringify(definition.milestones?.map(item=>item.value))!==JSON.stringify(config.values)) errors.push(`${definition.id}:embedded-number.incompatible`);
    }
  }
  if(assetPaths) for(const item of ACHIEVEMENT_EMBLEM_MAP) if(!assetPaths.has(item.path)) errors.push(`${item.definitionId}:asset-path.missing:${item.path}`);
  return errors;
}

export function achievementEmblemHasDynamicPlate(emblem) {
  return emblem?.numberingMode === dynamic && Boolean(emblem?.platePosition && emblem?.displayValue);
}

export function achievementEmblemSupportsDynamicMilestones(definitionId) {
  return VISUAL_FAMILIES[definitionId]?.mode === dynamic;
}
