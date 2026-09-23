export function workoutBlockCompletion(blocks = [], completedBlockIds = []) {
  const completedSet = new Set(completedBlockIds);
  const completed = blocks.filter(block => completedSet.has(block.id));
  const incomplete = blocks.filter(block => !completedSet.has(block.id));
  return {
    kind: completed.length === 0 ? "empty" : incomplete.length === 0 ? "complete" : "partial",
    totalBlockCount: blocks.length,
    completedBlockIds: completed.map(block => block.id),
    incompleteBlockIds: incomplete.map(block => block.id),
    completedBlocks: completed,
    incompleteBlocks: incomplete,
  };
}

export function completedWorkoutBlocks(blocks = [], completedBlockIds) {
  if (!Array.isArray(completedBlockIds)) return blocks;
  const completedSet = new Set(completedBlockIds);
  return blocks.filter(block => completedSet.has(block.id));
}

export function workoutHistoryCompletion(entry) {
  const blocks = Array.isArray(entry?.blocks) ? entry.blocks : [];
  if (entry?.completionStatus !== "partial") {
    return {
      kind: "complete",
      totalBlockCount: Number.isInteger(entry?.totalBlockCount) ? entry.totalBlockCount : blocks.length,
      completedBlockIds: blocks.map(block => block.id),
      incompleteBlockIds: [],
      incompleteBlocks: [],
    };
  }
  return {
    kind: "partial",
    totalBlockCount: Math.max(blocks.length, Number(entry.totalBlockCount) || 0),
    completedBlockIds: Array.isArray(entry.completedBlockIds) ? [...new Set(entry.completedBlockIds)] : blocks.map(block => block.id),
    incompleteBlockIds: Array.isArray(entry.incompleteBlockIds) ? [...new Set(entry.incompleteBlockIds)] : [],
    incompleteBlocks: Array.isArray(entry.incompleteBlocks) ? entry.incompleteBlocks.filter(block => block && typeof block.id === "string").map(block => ({ id:block.id, name:typeof block.name === "string" && block.name ? block.name : block.id })) : [],
  };
}
