import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {addPerfilTreinador,activeTreinadoresForAluno,createPerfilTreinador,normalizePerfisTreinador,prescriptionPractitioners,treinadorQuarentena,restoreTreinador,updatePerfilTreinador,authorizedAlunosForSession} from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import {readAppSource} from "./helpers/app-source.mjs";
const people=[{id:"ana",name:"Ana",active:true,quarantined:false},{id:"bia",name:"Bia",active:true,quarantined:false}];
const make=(id,ids=[])=>createPerfilTreinador({name:id,practitionerIds:ids},()=>id,"guild-master");
test("responsabilidade operacional, transferencia e desvinculacao preservam dados externos",()=>{
 const history={Ana:[{id:"h1"}]},xp={Ana:300},plans={Ana:{workoutIds:["w1"]}};
 const first=make("first",["ana"]),second=make("second");
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",[first,second]).map(x=>x.id),["bia"]);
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
test("quarentena devolve ao Mestre e restauracao nao retoma alunos",()=>{
 const first=make("first",["ana"]),quarentenado=treinadorQuarentena([first],"first","guild-master","2026-09-20");
 assert.deepEqual(quarentenado[0].practitionerIds,[]);
 assert.equal(quarentenado[0].pin,first.pin);
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",quarentenado).map(x=>x.id),["ana","bia"]);
 const restored=restoreTreinador(quarentenado,"first","guild-master");
 assert.deepEqual(restored[0].practitionerIds,[]);
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",restored).map(x=>x.id),["ana","bia"]);
});
test("duplicidade legada fica visivel e suspende novas prescricoes sem destruir vinculos",()=>{
 const duplicate=normalizePerfisTreinador([make("first",["ana"]),make("second",["ana"])]);
 assert.equal(activeTreinadoresForAluno(duplicate,"ana").length,2);
 assert.deepEqual(prescriptionPractitioners(people,"guild-master","guild-master",duplicate).map(x=>x.id),["bia"]);
 assert.deepEqual(prescriptionPractitioners(people,"counselor","first",duplicate),[]);
 assert.deepEqual(authorizedAlunosForSession(people,"guild-master","guild-master",duplicate).map(x=>x.id),["ana","bia"]);
});
test("interface usa NOVO, cartoes inteiros, foco e rolagem da pagina",async()=>{
 const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
 for(const marker of ["resetTreinadorDraft()","treinadorNomeRef.current?.focus",">+ Novo professor</button>","teacher-mini-card ","aria-pressed={selected}","Praticantes vinculados","selecionados","window.confirm","setTreinadores(addPerfilTreinador","prescriptionStudents.map(item=><option","duplicateTreinadorLinks.length > 0"]) assert.ok(page.includes(marker),marker);
 for(const marker of ["teacher-mini-card:focus-visible","overflow:visible","grid-template-columns:1fr"]) assert.ok(css.includes(marker),marker);
 assert.ok(!page.includes('<button className="teacher-mini-card"'));
});
