const clone=value=>structuredClone(value);

/** @param {{workoutId?:string,blockId?:string,exercise?:any,library?:any[],stableLibrary?:any[]}} [input] */
export function resolveHistoricalExerciseTechnicalIdentity({workoutId,blockId,exercise,library=[],stableLibrary=[]}={}){
  const source=clone(exercise||{}),workouts=[...(Array.isArray(library)?library:[]),...(Array.isArray(stableLibrary)?stableLibrary:[])],templates=workouts.filter(workout=>workout?.id===workoutId),matches=templates.flatMap(workout=>(workout.blocks||[]).filter(block=>block?.id===blockId).flatMap(block=>(block.exercises||[]).filter(item=>item?.id===source.id))),technical=matches.find(item=>typeof item?.catalogExerciseId==="string"&&item.catalogExerciseId)||null,catalogExerciseId=typeof source.catalogExerciseId==="string"&&source.catalogExerciseId?source.catalogExerciseId:typeof source.exerciseId==="string"&&source.exerciseId?source.exerciseId:technical?.catalogExerciseId;
  return{...source,...(catalogExerciseId?{catalogExerciseId,exerciseId:catalogExerciseId}:{})};
}

/** @param {any} history @param {{library?:any[],stableLibrary?:any[]}} [options] */
export function hydrateWorkoutHistoryAchievementSnapshots(history,{library=[],stableLibrary=[]}={}){
  if(!history||typeof history!=="object")return history;return Object.fromEntries(Object.entries(history).map(([profile,entries])=>[profile,Array.isArray(entries)?entries.map(entry=>({...clone(entry),blocks:Array.isArray(entry?.blocks)?entry.blocks.map(block=>({...clone(block),exercises:Array.isArray(block?.exercises)?block.exercises.map(exercise=>resolveHistoricalExerciseTechnicalIdentity({workoutId:entry.workoutId,blockId:block.id,exercise,library,stableLibrary})):block.exercises})):entry?.blocks})):entries]));
}
