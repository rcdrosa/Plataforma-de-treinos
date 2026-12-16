import test from "node:test";
import assert from "node:assert/strict";
import {addPerfilTreinador,activeTreinadoresForAluno,createPerfilTreinador,normalizePerfisTreinador,prescriptionPractitioners,treinadorQuarentena,restoreTreinador,updatePerfilTreinador,authorizedAlunosForSession} from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
const people=[{id:"ana",name:"Ana",active:true,quarantined:false},{id:"bia",name:"Bia",active:true,quarantined:false}];
const make=(id,ids=[])=>createPerfilTreinador({name:id,practitionerIds:ids},()=>id,"guild-master");
test("responsabilidade operacional, transferencia e desvinculacao preservam dados externos",()=>{
 const history={Ana:[{id:"h1"}]},xp={Ana:300},plans={Ana:{workoutIds:["w1"]}};
 const first=make("first",["ana"]),second=make("second");
 // C4 (regra do Ricardo): o professor administrador prescreve para qualquer aluno ativo, com ou sem professor.
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",[first,second]).map(x=>x.id),["ana","bia"]);
 assert.deepEqual(prescriptionPractitioners(people,"counselor","first",[first,second]).map(x=>x.id),["ana"]);
 assert.deepEqual(prescriptionPractitioners(people,"counselor","second",[first,second]),[]);
 const transferred=updatePerfilTreinador([first,second],"second",{practitionerIds:["ana"]},"guild-master");
 assert.deepEqual(transferred.map(x=>x.practitionerIds),[[],["ana"]]);
 assert.deepEqual(activeTreinadoresForAluno(transferred,"ana").map(x=>x.id),["second"]);
 const unlinked=updatePerfilTreinador(transferred,"second",{practitionerIds:[]},"guild-master");
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",unlinked).map(x=>x.id),["ana","bia"]);
 assert.deepEqual({history,xp,plans},{history:{Ana:[{id:"h1"}]},xp:{Ana:300},plans:{Ana:{workoutIds:["w1"]}}});
});
test("cadastro transfere atomicamente; cancelar o rascunho nao altera a lista",()=>{
 const first=make("first",["ana"]),draft=make("second",["ana"]),existing=[first];
 assert.deepEqual(existing[0].practitionerIds,["ana"]);
 const saved=addPerfilTreinador(existing,draft);
 assert.deepEqual(saved.map(x=>x.practitionerIds),[[],["ana"]]);
 assert.deepEqual(existing[0].practitionerIds,["ana"]);
});
// C13 (regra do Ricardo): a restauração retoma os alunos guardados que continuam sem outro professor.
test("quarentena devolve ao Mestre e restauracao retoma os alunos guardados sem outro professor",()=>{
 const first=make("first",["ana"]),quarentenado=treinadorQuarentena([first],"first","guild-master","2026-09-20");
 assert.deepEqual(quarentenado[0].practitionerIds,[]);
 assert.equal(quarentenado[0].pin,first.pin);
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",quarentenado).map(x=>x.id),["ana","bia"]);
 const restored=restoreTreinador(quarentenado,"first","guild-master");
 assert.deepEqual(restored[0].practitionerIds,["ana"]);
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",restored).map(x=>x.id),["ana","bia"]);
 assert.deepEqual(prescriptionPractitioners(people,"counselor","first",restored).map(x=>x.id),["ana"]);
});
test("duplicidade legada fica visivel e suspende novas prescricoes dos professores sem destruir vinculos",()=>{
 const duplicate=normalizePerfisTreinador([make("first",["ana"]),make("second",["ana"])]);
 assert.equal(activeTreinadoresForAluno(duplicate,"ana").length,2);
 // C4: o professor administrador continua podendo prescrever para todos.
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",duplicate).map(x=>x.id),["ana","bia"]);
 assert.deepEqual(prescriptionPractitioners(people,"counselor","first",duplicate),[]);
 assert.deepEqual(authorizedAlunosForSession(people,"guild-master","guild-master",duplicate).map(x=>x.id),["ana","bia"]);
});
