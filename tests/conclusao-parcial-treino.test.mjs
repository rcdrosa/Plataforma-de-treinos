import assert from "node:assert/strict";
import test from "node:test";
import { conclusaoBlocoTreino, conclusaoHistoricoTreino } from "../src/funcionalidades/treinos/conclusao-parcial-treino.mjs";
import { createConclusaoTreino } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { treinoContribution } from "../src/funcionalidades/gamificacao/avaliador-conquistas-continuas.mjs";
import { FAMILIA_CONQUISTA_IDS } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";

const blocos = [
  { id:"b1", name:"Força", rounds:2, exercises:[{id:"e1",catalogExerciseId:"squat",name:"Agachamento",prescriptionMode:"exact",prescriptionUnit:"rep",exactValue:5,measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat],load:"40 kg"}] },
  { id:"b2", name:"Caminhada", rounds:3, exercises:[{id:"e2",catalogExerciseId:"walk",name:"Caminhada",prescriptionMode:"exact",prescriptionUnit:"m",exactValue:20,measureType:"distance",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.farmerWalk],load:"100 kg"}] },
  { id:"b3", name:"Core", rounds:2, exercises:[{id:"e3",catalogExerciseId:"core",name:"Prancha",prescriptionMode:"exact",prescriptionUnit:"s",exactValue:30,measureType:"time",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.abdominals],load:"—"}] },
];
const workout={id:"w",name:"Treino",tier:"aventureiro",blocks: blocos};
const plan={totalCycles:2,workoutIds:["w"],completed:[],assignedAt:"2026-09-20",updatedAt:"2026-09-20T12:00:00.000Z"};
const input=(ids,overrides={})=>({studentName:"Ana",practitionerId:"ana",workout,workoutTier:"aventureiro",plan,letter:"A",sequence:"A",date:"2026-09-22",completedAt:"2026-09-22T12:00:00.000Z",blocks:structuredClone(blocos),completedBlockIds:ids,trainingLog:{ana:[]},workoutHistory:{ana:[]},cyclePlans:{ana:plan},executionId:"run",...overrides}); // documentos por id do aluno (Parte B)

test("classifica todos, primeiro, intermediário, múltiplos e zero por ID estável",()=>{
 assert.equal(conclusaoBlocoTreino(blocos,["b1","b2","b3"]).kind,"complete");
 assert.deepEqual(conclusaoBlocoTreino(blocos,["b1"]).completedBlockIds,["b1"]);
 assert.deepEqual(conclusaoBlocoTreino(blocos,["b2"]).completedBlockIds,["b2"]);
 assert.deepEqual(conclusaoBlocoTreino(blocos,["b1","b3"]).incompleteBlockIds,["b2"]);
 assert.equal(conclusaoBlocoTreino(blocos,[]).kind,"empty");
});

test("treino de um bloco é completo quando seu bloco é concluído",()=>assert.equal(conclusaoBlocoTreino([blocos[0]],["b1"]).kind,"complete"));

test("parcial concede 900 XP, frequência e avanço uma única vez",()=>{
 const result=createConclusaoTreino(input(["b2"],{hadCoffee:true,hadTea:true}));
 assert.equal(result.applied,true);assert.equal(result.entry.xpGranted,900);
 assert.deepEqual(result.trainingLog.ana,["2026-09-22"]);assert.equal(result.cyclePlans.ana.completed.length,1);
 assert.equal(result.entry.completionStatus,"partial");assert.equal(result.entry.totalBlockCount,3);
 assert.deepEqual(result.entry.completedBlockIds,["b2"]);assert.deepEqual(result.entry.incompleteBlockIds,["b1","b3"]);
 assert.deepEqual(result.entry.blocks.map(bloco=>bloco.id),["b2"]);
 const duplicate=createConclusaoTreino({...input(["b2"]),workoutHistory:result.workoutHistory});
 assert.equal(duplicate.applied,false);
});

test("completo preserva fluxo e não polui registro com marcador parcial",()=>{
 const result=createConclusaoTreino(input(["b1","b2","b3"]));
 assert.equal(result.applied,true);assert.equal(result.entry.xpGranted,900);assert.equal(result.entry.completionStatus,undefined);
 assert.equal(result.entry.blocks.length,3);
});

test("zero blocos não grava XP, frequência, ciclo, histórico, café ou chá",()=>{
 const result=createConclusaoTreino(input([],{hadCoffee:true,hadTea:true}));
 assert.equal(result.applied,false);assert.equal(result.reason,"no-completed-blocks");
 assert.deepEqual(result.trainingLog,{ana:[]});assert.deepEqual(result.workoutHistory,{ana:[]});assert.equal(result.cyclePlans.ana.completed.length,0);
});

test("somente famílias e métricas dos blocos concluídos avançam",()=>{
 const result=createConclusaoTreino(input(["b1","b3"]));
 const contribution=treinoContribution(result.entry);
 assert.equal(contribution.totals.completed_workouts,1);
 assert.equal(contribution.totals.family_tonnage[FAMILIA_CONQUISTA_IDS.squat],400);
 assert.equal(contribution.totals.family_distance[FAMILIA_CONQUISTA_IDS.farmerWalk]||0,0);
 assert.equal(contribution.totals.family_isometry[FAMILIA_CONQUISTA_IDS.abdominals],60);
});

test("valores digitados em bloco incompleto não entram no retrato final",()=>{
 const result=createConclusaoTreino(input(["b2"]));
 assert.equal(result.entry.blocks.some(bloco=>bloco.id==="b1"),false);
 assert.equal(JSON.stringify(result.entry).includes("40 kg"),false);
 assert.equal(JSON.stringify(result.entry).includes("100 kg"),true);
});

test("registro antigo sem campos parciais continua completo",()=>{
 const legacy={blocks:[blocos[0],blocos[1]]};
 assert.deepEqual(conclusaoHistoricoTreino(legacy),{kind:"complete",totalBlockCount:2,completedBlockIds:["b1","b2"],incompleteBlockIds:[],incompleteBlocks:[]});
});

test("metadados parciais sobrevivem à serialização sem nova chave",()=>{
 const result=createConclusaoTreino(input(["b2"]));
 const restored=JSON.parse(JSON.stringify(result.entry));
 assert.deepEqual(conclusaoHistoricoTreino(restored),{kind:"partial",totalBlockCount:3,completedBlockIds:["b2"],incompleteBlockIds:["b1","b3"],incompleteBlocks:[{id:"b1",name:"Força"},{id:"b3",name:"Core"}]});
});
