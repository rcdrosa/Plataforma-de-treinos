export function exercicioListBadges(exercicio, familiaOptions=[]) {
  const showTest=exercicio?.isTestData===true;
  const options=new Map((Array.isArray(familiaOptions)?familiaOptions:[]).filter(option=>option&&typeof option.id==="string"&&typeof option.label==="string"&&option.label.trim()).map(option=>[option.id,option]));
  const ids=Array.isArray(exercicio?.achievementFamilyIds)?exercicio.achievementFamilyIds:[];
  const familias=[...new Set(ids)].map(id=>options.get(id)).filter(Boolean).map(option=>({id:option.id,label:option.label}));
  return {showTest,families: familias};
}

export function familiaConquistaSelectionSummary(ids=[]) {
  const count=new Set(Array.isArray(ids)?ids:[]).size;
  return count===0?"Família de conquista":`Família de conquista — ${count} ${count===1?"selecionada":"selecionadas"}`;
}
