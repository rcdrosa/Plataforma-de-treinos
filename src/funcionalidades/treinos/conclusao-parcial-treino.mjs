export function conclusaoBlocoTreino(blocos = [], completedBlocoIds = []) {
  const completedSet = new Set(completedBlocoIds);
  const completed = blocos.filter(bloco => completedSet.has(bloco.id));
  const incomplete = blocos.filter(bloco => !completedSet.has(bloco.id));
  return {
    kind: completed.length === 0 ? "empty" : incomplete.length === 0 ? "complete" : "partial",
    totalBlockCount: blocos.length,
    completedBlockIds: completed.map(bloco => bloco.id),
    incompleteBlockIds: incomplete.map(bloco => bloco.id),
    completedBlocks: completed,
    incompleteBlocks: incomplete,
  };
}

export function completedBlocosTreino(blocos = [], completedBlocoIds) {
  if (!Array.isArray(completedBlocoIds)) return blocos;
  const completedSet = new Set(completedBlocoIds);
  return blocos.filter(bloco => completedSet.has(bloco.id));
}

export function conclusaoHistoricoTreino(entry) {
  const blocos = Array.isArray(entry?.blocks) ? entry.blocks : [];
  if (entry?.completionStatus !== "partial") {
    return {
      kind: "complete",
      totalBlockCount: Number.isInteger(entry?.totalBlockCount) ? entry.totalBlockCount : blocos.length,
      completedBlockIds: blocos.map(bloco => bloco.id),
      incompleteBlockIds: [],
      incompleteBlocks: [],
    };
  }
  return {
    kind: "partial",
    totalBlockCount: Math.max(blocos.length, Number(entry.totalBlockCount) || 0),
    completedBlockIds: Array.isArray(entry.completedBlockIds) ? [...new Set(entry.completedBlockIds)] : blocos.map(bloco => bloco.id),
    incompleteBlockIds: Array.isArray(entry.incompleteBlockIds) ? [...new Set(entry.incompleteBlockIds)] : [],
    incompleteBlocks: Array.isArray(entry.incompleteBlocks) ? entry.incompleteBlocks.filter(bloco => bloco && typeof bloco.id === "string").map(bloco => ({ id:bloco.id, name:typeof bloco.name === "string" && bloco.name ? bloco.name : bloco.id })) : [],
  };
}
