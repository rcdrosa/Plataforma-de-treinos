export function createConquistaEspecialReadCoordinator(repository){
  let revision=0;
  return{
    async load(profile,publish){
      const request=++revision,perfilId=profile?.id;
      publish({profileId: perfilId,status:"loading",items:[]});
      try{
        const result=await repository.forProfile({profile});
        if(request!==revision)return{status:"stale"};
        if(result?.authorized!==true)throw new Error("special-achievements-not-authorized");
        if(!Array.isArray(result.items))throw new Error("special-achievements-invalid-result");
        const state={profileId: perfilId,status:"ready",items:result.items};publish(state);return state;
      }catch(error){
        if(request!==revision)return{status:"stale"};
        const state={profileId: perfilId,status:"error",items:[],error};publish(state);return state;
      }
    },
    cancel(){revision++;},
  };
}
