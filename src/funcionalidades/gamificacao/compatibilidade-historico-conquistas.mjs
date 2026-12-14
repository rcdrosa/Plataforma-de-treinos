const clone=value=>structuredClone(value);

/** @param {{workoutId?:string,blockId?:string,exercise?:any,library?:any[],stableLibrary?:any[]}} [input] */
export function resolveHistoricalExercicioTechnicalIdentity({workoutId: treinoId,blockId: blocoId,exercise: exercicio,library: biblioteca=[],stableLibrary: stableBiblioteca=[]}={}){
  const source=clone(exercicio||{}),treinos=[...(Array.isArray(biblioteca)?biblioteca:[]),...(Array.isArray(stableBiblioteca)?stableBiblioteca:[])],modelos=treinos.filter(workout=>workout?.id===treinoId),matches=modelos.flatMap(workout=>(workout.blocks||[]).filter(bloco=>bloco?.id===blocoId).flatMap(bloco=>(bloco.exercises||[]).filter(item=>item?.id===source.id))),technical=matches.find(item=>typeof item?.catalogExerciseId==="string"&&item.catalogExerciseId)||null,exercicioCatalogoId=typeof source.catalogExerciseId==="string"&&source.catalogExerciseId?source.catalogExerciseId:typeof source.exerciseId==="string"&&source.exerciseId?source.exerciseId:technical?.catalogExerciseId;
  return{...source,...(exercicioCatalogoId?{catalogExerciseId: exercicioCatalogoId,exerciseId:exercicioCatalogoId}:{})};
}

/** @param {any} history @param {{library?:any[],stableLibrary?:any[]}} [options] */
export function hydrateConquistaHistoricoTreinoSnapshots(history,{library: biblioteca=[],stableLibrary: stableBiblioteca=[]}={}){
  if(!history||typeof history!=="object")return history;return Object.fromEntries(Object.entries(history).map(([profile,entries])=>[profile,Array.isArray(entries)?entries.map(entry=>({...clone(entry),blocks:Array.isArray(entry?.blocks)?entry.blocks.map(bloco=>({...clone(bloco),exercises:Array.isArray(bloco?.exercises)?bloco.exercises.map(exercicio=>resolveHistoricalExercicioTechnicalIdentity({workoutId:entry.workoutId,blockId:bloco.id,exercise: exercicio,library: biblioteca,stableLibrary: stableBiblioteca})):bloco.exercises})):entry?.blocks})):entries]));
}
