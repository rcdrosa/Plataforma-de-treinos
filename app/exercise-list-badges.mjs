export function exerciseListBadges(exercise, familyOptions=[]) {
  const showTest=exercise?.isTestData===true;
  const options=new Map((Array.isArray(familyOptions)?familyOptions:[]).filter(option=>option&&typeof option.id==="string"&&typeof option.label==="string"&&option.label.trim()).map(option=>[option.id,option]));
  const ids=Array.isArray(exercise?.achievementFamilyIds)?exercise.achievementFamilyIds:[];
  const families=[...new Set(ids)].map(id=>options.get(id)).filter(Boolean).map(option=>({id:option.id,label:option.label}));
  return {showTest,families};
}

export function achievementFamilySelectionSummary(ids=[]) {
  const count=new Set(Array.isArray(ids)?ids:[]).size;
  return count===0?"Família de conquista":`Família de conquista — ${count} ${count===1?"selecionada":"selecionadas"}`;
}
