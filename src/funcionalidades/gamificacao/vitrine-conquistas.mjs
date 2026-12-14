export const CONQUISTA_SHOWCASE_CATEGORIAS = Object.freeze({
  special:"special",
  progressive:"progressive",
  seasonal:"seasonal",
});

export const CONQUISTA_SHOWCASE_CATEGORIA_ORDER = Object.freeze([
  CONQUISTA_SHOWCASE_CATEGORIAS.special,
  CONQUISTA_SHOWCASE_CATEGORIAS.progressive,
  CONQUISTA_SHOWCASE_CATEGORIAS.seasonal,
]);

const categoriaRank = new Map(CONQUISTA_SHOWCASE_CATEGORIA_ORDER.map((categoria,index)=>[categoria,index]));
const sectionCategoria = sectionId => ["seasons","four-seasons"].includes(sectionId)
  ? CONQUISTA_SHOWCASE_CATEGORIAS.seasonal
  : ["continuous","weeks"].includes(sectionId)
    ? CONQUISTA_SHOWCASE_CATEGORIAS.progressive
    : null;
const earnedEmblemas = card => (Array.isArray(card?.emblems) ? card.emblems : []).filter(emblema=>emblema?.visualState==="earned"&&emblema.earnedAt);
const newestFirst = (left,right) => right.earnedAt.localeCompare(left.earnedAt) || left.stableOrder-right.stableOrder || left.id.localeCompare(right.id);

function projectedItem(source, emblema, emblemaOrder) {
  const {card,category: categoria,stableOrder}=source;
  const progressive=categoria===CONQUISTA_SHOWCASE_CATEGORIAS.progressive;
  const sazonal=categoria===CONQUISTA_SHOWCASE_CATEGORIAS.seasonal;
  return {
    id:`${categoria}:${emblema.id}`,
    category: categoria,
    stableOrder:stableOrder*100+emblemaOrder,
    title:progressive?`${card.name} — ${emblema.label}`:card.name,
    earnedAt:emblema.earnedAt,
    earnedAtLabel:emblema.earnedAtLabel,
    emblem: emblema,
    currentLabel:progressive?card.currentLabel:null,
    nextLabel:progressive?card.nextLabel:null,
    progressPercent:progressive?card.progressPercent:null,
    maximum:progressive&&card.futureItems.length===0,
    completedEdition:sazonal,
  };
}

// A projeção é deliberadamente orientada por categoria. Uma fonte oficial futura
// poderá fornecer itens "special" sem mudar as regras progressivas ou sazonais.
export function projectConquistaShowcaseSources(sources=[]) {
  return sources.flatMap(source=>{
    if(!categoriaRank.has(source?.category))return[];
    const emblemas=earnedEmblemas(source.card);
    if(source.category===CONQUISTA_SHOWCASE_CATEGORIAS.progressive) {
      const highest=emblemas.at(-1);
      return highest?[projectedItem(source,highest,emblemas.length-1)]:[];
    }
    return emblemas.map((emblema,index)=>projectedItem(source,emblema,index));
  }).sort((left,right)=>(categoriaRank.get(left.category)-categoriaRank.get(right.category))||newestFirst(left,right));
}

export const HIDDEN_CONQUISTA_SHOWCASE = Object.freeze({visible:false,items:[]});

export function buildConquistaAlunoShowcase(galeriaModel) {
  if(!galeriaModel?.visible)return HIDDEN_CONQUISTA_SHOWCASE;
  const especialItems=(galeriaModel.specialAchievements||[]).map((item,index)=>({
    id:`special:${item.id}`,category:CONQUISTA_SHOWCASE_CATEGORIAS.special,stableOrder:index,title:item.name,edition:item.edition,
    earnedAt:item.grantedCivilDate,earnedAtLabel:item.grantedCivilDateLabel,imageBlob:item.imageBlob,emblem:null,currentLabel:null,nextLabel:null,
    progressPercent:null,maximum:false,completedEdition:false,
  }));
  if(galeriaModel.state!=="active")return{visible:true,items:especialItems};
  const sources=[];
  let stableOrder=0;
  for(const section of galeriaModel.sections||[]) {
    const categoria=sectionCategoria(section.id);
    if(!categoria)continue;
    for(const card of section.cards||[])sources.push({category: categoria,card,stableOrder:stableOrder++});
  }
  return {visible:true,items:[...especialItems,...projectConquistaShowcaseSources(sources)]};
}
