export const ACHIEVEMENT_SHOWCASE_CATEGORIES = Object.freeze({
  special:"special",
  progressive:"progressive",
  seasonal:"seasonal",
});

export const ACHIEVEMENT_SHOWCASE_CATEGORY_ORDER = Object.freeze([
  ACHIEVEMENT_SHOWCASE_CATEGORIES.special,
  ACHIEVEMENT_SHOWCASE_CATEGORIES.progressive,
  ACHIEVEMENT_SHOWCASE_CATEGORIES.seasonal,
]);

const categoryRank = new Map(ACHIEVEMENT_SHOWCASE_CATEGORY_ORDER.map((category,index)=>[category,index]));
const sectionCategory = sectionId => ["seasons","four-seasons"].includes(sectionId)
  ? ACHIEVEMENT_SHOWCASE_CATEGORIES.seasonal
  : ["continuous","weeks"].includes(sectionId)
    ? ACHIEVEMENT_SHOWCASE_CATEGORIES.progressive
    : null;
const earnedEmblems = card => (Array.isArray(card?.emblems) ? card.emblems : []).filter(emblem=>emblem?.visualState==="earned"&&emblem.earnedAt);
const newestFirst = (left,right) => right.earnedAt.localeCompare(left.earnedAt) || left.stableOrder-right.stableOrder || left.id.localeCompare(right.id);

function projectedItem(source, emblem, emblemOrder) {
  const {card,category,stableOrder}=source;
  const progressive=category===ACHIEVEMENT_SHOWCASE_CATEGORIES.progressive;
  const seasonal=category===ACHIEVEMENT_SHOWCASE_CATEGORIES.seasonal;
  return {
    id:`${category}:${emblem.id}`,
    category,
    stableOrder:stableOrder*100+emblemOrder,
    title:progressive?`${card.name} — ${emblem.label}`:card.name,
    earnedAt:emblem.earnedAt,
    earnedAtLabel:emblem.earnedAtLabel,
    emblem,
    currentLabel:progressive?card.currentLabel:null,
    nextLabel:progressive?card.nextLabel:null,
    progressPercent:progressive?card.progressPercent:null,
    maximum:progressive&&card.futureItems.length===0,
    completedEdition:seasonal,
  };
}

// A projeção é deliberadamente orientada por categoria. Uma fonte oficial futura
// poderá fornecer itens "special" sem mudar as regras progressivas ou sazonais.
export function projectAchievementShowcaseSources(sources=[]) {
  return sources.flatMap(source=>{
    if(!categoryRank.has(source?.category))return[];
    const emblems=earnedEmblems(source.card);
    if(source.category===ACHIEVEMENT_SHOWCASE_CATEGORIES.progressive) {
      const highest=emblems.at(-1);
      return highest?[projectedItem(source,highest,emblems.length-1)]:[];
    }
    return emblems.map((emblem,index)=>projectedItem(source,emblem,index));
  }).sort((left,right)=>(categoryRank.get(left.category)-categoryRank.get(right.category))||newestFirst(left,right));
}

export const HIDDEN_ACHIEVEMENT_SHOWCASE = Object.freeze({visible:false,items:[]});

export function buildPractitionerAchievementShowcase(galleryModel) {
  if(!galleryModel?.visible)return HIDDEN_ACHIEVEMENT_SHOWCASE;
  const specialItems=(galleryModel.specialAchievements||[]).map((item,index)=>({
    id:`special:${item.id}`,category:ACHIEVEMENT_SHOWCASE_CATEGORIES.special,stableOrder:index,title:item.name,edition:item.edition,
    earnedAt:item.grantedCivilDate,earnedAtLabel:item.grantedCivilDateLabel,imageBlob:item.imageBlob,emblem:null,currentLabel:null,nextLabel:null,
    progressPercent:null,maximum:false,completedEdition:false,
  }));
  if(galleryModel.state!=="active")return{visible:true,items:specialItems};
  const sources=[];
  let stableOrder=0;
  for(const section of galleryModel.sections||[]) {
    const category=sectionCategory(section.id);
    if(!category)continue;
    for(const card of section.cards||[])sources.push({category,card,stableOrder:stableOrder++});
  }
  return {visible:true,items:[...specialItems,...projectAchievementShowcaseSources(sources)]};
}
