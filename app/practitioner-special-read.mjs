export function createSpecialAchievementReadCoordinator(repository){
  let revision=0;
  return{
    async load(profile,publish){
      const request=++revision,profileId=profile?.id;
      publish({profileId,status:"loading",items:[]});
      try{
        const result=await repository.forProfile({profile});
        if(request!==revision)return{status:"stale"};
        if(result?.authorized!==true)throw new Error("special-achievements-not-authorized");
        if(!Array.isArray(result.items))throw new Error("special-achievements-invalid-result");
        const state={profileId,status:"ready",items:result.items};publish(state);return state;
      }catch(error){
        if(request!==revision)return{status:"stale"};
        const state={profileId,status:"error",items:[],error};publish(state);return state;
      }
    },
    cancel(){revision++;},
  };
}
