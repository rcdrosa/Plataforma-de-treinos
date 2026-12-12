import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { ACHIEVEMENT_DEFINITION_IDS, INITIAL_ACHIEVEMENT_CATALOG } from "../app/achievement-catalog.mjs";
import { evaluateAchievementEngine } from "../app/achievement-engine.mjs";
import { ACHIEVEMENT_EMBLEM_ASSET_COUNT, resolveAchievementEmblems } from "../app/achievement-emblems.mjs";
import { createWorkoutCompletion } from "../app/workout-operations.mjs";
import { acknowledgeAchievementNotifications,buildAchievementNotificationQueue,buildWorkoutAchievementCelebration,initializeAchievementNotificationBaseline,readAutomaticAchievementInventory,readPendingAchievementNotifications,reconcileAchievementNotifications } from "../app/achievement-notifications.mjs";
import { XP_REWARDS } from "../app/xp-progression.mjs";
import { initializeXpRewardBaseline, reconcileXpRewards } from "../app/xp-rewards.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const catalog={...INITIAL_ACHIEVEMENT_CATALOG,evaluatorActivationDate:"2026-01-01"};
const record=(id,day,choices={})=>({id,studentId:"p1",studentName:"P",date:`2026-01-${String(day).padStart(2,"0")}`,completedAt:`2026-01-${String(day).padStart(2,"0")}T12:00:00.000Z`,workoutId:"w",blocks:[],...choices});
const engine=records=>evaluateAchievementEngine({catalog,records,evaluationDate:"2026-02-01"});
test("opcoes independentes, valores antigos e datas dos marcos",()=>{
  const records=[record("old",1),record("false",2,{hadCoffee:false,hadTea:false}),record("invalid",3,{hadCoffee:"true",hadTea:1}),record("coffee",4,{hadCoffee:true}),record("tea",5,{hadTea:true}),record("both",6,{hadCoffee:true,hadTea:true}),record("both",6,{hadCoffee:true,hadTea:true})];
  const result=engine(records),person=result.practitioners[0];
  for(const [id,date] of [[ACHIEVEMENT_DEFINITION_IDS.coffee,"2026-01-04"],[ACHIEVEMENT_DEFINITION_IDS.tea,"2026-01-05"]]){
    assert.equal(person.progress.continuous.find(line=>line.achievementId===id).total,2);
    assert.equal(result.candidates.filter(item=>item.definitionId===id).length,1);
    assert.equal(result.candidates.find(item=>item.definitionId===id).earnedAt,date);
  }
  assert.deepEqual(person.progress.awaitingDataSource,[]);
});
test("os cinco marcos sao concedidos uma vez na data exata",()=>{
  const records=Array.from({length:100},(_,i)=>({ ...record(`r${i}`,1),completedAt:new Date(Date.UTC(2026,0,1+i)).toISOString(),date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),hadCoffee:true,hadTea:true}));
  const result=evaluateAchievementEngine({catalog,records,evaluationDate:"2026-05-01"});
  for(const id of [ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea]){
    const items=result.candidates.filter(item=>item.definitionId===id);
    assert.deepEqual(items.map(item=>item.requiredValue),[1,10,25,50,100]);
    assert.deepEqual(items.map(item=>item.earnedAt),[1,10,25,50,100].map(n=>records[n-1].date));
  }
});
test("registro da conclusao guarda booleanos sem alterar XP e recusa duplicata",()=>{
  const input={studentName:"P",workout:{id:"w",name:"Treino",blocks:[]},plan:{workoutIds:["w"],completed:[],totalCycles:2,assignedAt:"2026-01-01"},letter:"A",sequence:"A",date:"2026-01-01",completedAt:"2026-01-01T12:00:00.000Z",blocks:[],trainingLog:{},workoutHistory:{},cyclePlans:{},executionId:"run1",hadCoffee:true,hadTea:false};
  const first=createWorkoutCompletion(input);assert.equal(first.applied,true);assert.equal(first.entry.hadCoffee,true);assert.equal(first.entry.hadTea,false);assert.equal(first.entry.xpGranted,900);
  const duplicate=createWorkoutCompletion({...input,workoutHistory:first.workoutHistory});assert.equal(duplicate.applied,false);
});
test("nenhuma, uma ou duas bebidas mant\u00eam exatamente 900 XP por conclus\u00e3o",()=>{
  assert.deepEqual(XP_REWARDS,{workout:900,automaticAchievement:1500,specialAchievement:3000});
  for(const [hadCoffee,hadTea] of [[false,false],[true,false],[false,true],[true,true]]){
    const profile={id:"p1",name:"P",role:"practitioner",level:1,xpBalance:0,xpTotal:0};
    const values=new Map([["rpg-terra-practitioners",JSON.stringify([profile])]]);
    const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
    initializeXpRewardBaseline({storage,profile,sources:{workout:[]}});
    const result=createWorkoutCompletion({studentName:"P",practitionerId:"p1",workout:{id:"w",name:"Treino",blocks:[]},plan:{workoutIds:["w"],completed:[],totalCycles:2,assignedAt:"2026-01-01"},letter:"A",sequence:"A",date:"2026-01-01",completedAt:"2026-01-01T12:00:00.000Z",blocks:[],trainingLog:{},workoutHistory:{},cyclePlans:{},executionId:"run",hadCoffee,hadTea});
    assert.equal(result.applied,true);assert.equal(result.entry.xpGranted,900);assert.equal(result.entry.hadCoffee,hadCoffee);assert.equal(result.entry.hadTea,hadTea);
    const sources={workout:[result.entry]};const credited=reconcileXpRewards({storage,profile,sources});assert.equal(credited.bySource.workout,900);assert.equal(credited.credited,900);assert.equal(JSON.parse(storage.getItem("rpg-terra-practitioners"))[0].xpTotal,900);assert.equal(reconcileXpRewards({storage,profile,sources}).credited,0);
  }
});
test("b\u00f4nus autom\u00e1tico permanece separado dos 900 XP do treino",()=>{
  const profile={id:"p1",name:"P",role:"practitioner",level:1,xpBalance:0,xpTotal:0};
  const values=new Map([["rpg-terra-practitioners",JSON.stringify([profile])]]);
  const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
  initializeXpRewardBaseline({storage,profile,sources:{workout:[],automatic:[]}});
  const credited=reconcileXpRewards({storage,profile,sources:{workout:[{id:"w1",hadCoffee:true,hadTea:true}],automatic:[{id:"cafe-milestone"}]}});
  assert.equal(credited.bySource.workout,900);assert.equal(credited.bySource.automatic,1500);assert.equal(credited.credited,2400);
});
test("uma conclus\u00e3o preserva zero, uma, duas ou tr\u00eas conquistas em invent\u00e1rio, XP e celebra\u00e7\u00e3o",()=>{
  const profile={id:"real-p1",name:"Pessoa",role:"practitioner",active:true,quarantined:false,level:1,xpBalance:0,xpTotal:0};
  const evaluate=(records,inventories=[])=>evaluateAchievementEngine({catalog,records,evaluationDate:"2026-02-01",inventories});
  for(const [count,hadCoffee,hadTea,expectedIds] of [
    [1,false,false,[]],[1,true,false,[ACHIEVEMENT_DEFINITION_IDS.coffee]],[1,true,true,[ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea]],[10,true,true,[ACHIEVEMENT_DEFINITION_IDS.completedWorkouts,ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea]],
  ]){
    const records=Array.from({length:count},(_,i)=>({...record(`record-${i+1}`,i+1),studentId:profile.id,hadCoffee:i===count-1&&hadCoffee,hadTea:i===count-1&&hadTea}));
    const beforeRecords=records.slice(0,-1),before=evaluate(beforeRecords),beforeInventory=before.inventories.find(item=>item.practitionerId===profile.id)||{schemaVersion:1,practitionerId:profile.id,items:[],firstEarnedAt:null};
    const after=evaluate(records,[beforeInventory]),afterInventory=after.inventories.find(item=>item.practitionerId===profile.id),oldIds=new Set(beforeInventory.items.map(item=>item.id)),earned=afterInventory.items.filter(item=>!oldIds.has(item.id));
    assert.deepEqual(earned.map(item=>item.definitionId).sort(),[...expectedIds].sort());assert.equal(new Set(earned.map(item=>item.id)).size,expectedIds.length);assert.equal(earned.every(item=>item.earnedAt===records.at(-1).date),true);
    const celebration=buildWorkoutAchievementCelebration({profile,beforeInventory,completionInventory:afterInventory,catalog});
    assert.deepEqual(celebration.map(item=>item.emblem.definitionId),expectedIds);
    assert.equal(celebration.length,expectedIds.length);
    assert.equal(buildWorkoutAchievementCelebration({profile,beforeInventory:afterInventory,completionInventory:afterInventory,catalog}).length,0);
    const values=new Map([["rpg-terra-practitioners",JSON.stringify([profile])]]),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
    initializeXpRewardBaseline({storage,profile,sources:{workout:beforeRecords,automatic:beforeInventory.items}});
    initializeAchievementNotificationBaseline({storage,profile,inventory:beforeInventory,now:()=>records.at(-1).completedAt});
    storage.setItem("rpg-terra-achievement-inventory-v1",JSON.stringify({schemaVersion:1,inventories:[afterInventory]}));
    const read=readAutomaticAchievementInventory(storage,profile);assert.deepEqual(read.inventory.items,afterInventory.items);
    const xp=reconcileXpRewards({storage,profile,sources:{workout:records,automatic:afterInventory.items}});assert.equal(xp.bySource.workout,900);assert.equal(xp.bySource.automatic||0,expectedIds.length*1500);assert.equal(xp.credited,900+expectedIds.length*1500);assert.equal(reconcileXpRewards({storage,profile,sources:{workout:records,automatic:afterInventory.items}}).credited,0);
    const notices=reconcileAchievementNotifications({storage,profile,inventory:read.inventory,now:()=>records.at(-1).completedAt}),queue=buildAchievementNotificationQueue({profile,events:notices.pending,inventory:read.inventory,catalog});
    assert.equal(queue.length,expectedIds.length);assert.deepEqual(queue.map(item=>item.emblem.definitionId),expectedIds);assert.equal(queue.every(item=>item.emblem.path&&item.name&&item.description),true);
    assert.deepEqual(buildAchievementNotificationQueue({profile,events:notices.pending,inventory:read.inventory,catalog}).map(item=>item.eventId),queue.map(item=>item.eventId));
    // Confirming the completion dialog only closes it. The canonical queue is still pending at profile opening.
    assert.deepEqual(readPendingAchievementNotifications({storage,profile}).pending.map(item=>item.eventId),queue.map(item=>item.eventId).sort());
    const reopened=buildAchievementNotificationQueue({profile,events:readPendingAchievementNotifications({storage,profile}).pending,inventory:read.inventory,catalog});
    assert.deepEqual(reopened.map(item=>item.eventId),queue.map(item=>item.eventId));
    assert.deepEqual(readAutomaticAchievementInventory(storage,profile).inventory.items,afterInventory.items);
    assert.equal(reconcileXpRewards({storage,profile,sources:{workout:records,automatic:afterInventory.items}}).credited,0);
    if(queue.length){assert.equal(acknowledgeAchievementNotifications({storage,profile,eventIds:reopened.map(item=>item.eventId),now:()=>records.at(-1).completedAt}).acknowledged,queue.length);assert.equal(reconcileAchievementNotifications({storage,profile,inventory:read.inventory,now:()=>records.at(-1).completedAt}).pending.length,0);assert.equal(readPendingAchievementNotifications({storage,profile}).pending.length,0);}
    assert.deepEqual(readAutomaticAchievementInventory(storage,profile).inventory.items,afterInventory.items);
  }
});
test("dez PNGs oficiais sao identicos aos hashes aprovados, RGBA sRGB e transparentes",async()=>{
 const expected={ "cafe-1.png":"ed9370246375b86904780b5302c91e8feed75408740316281e8c105df57f81c5","cafe-10.png":"2ad36dc469e78face3abecf43ebb461ceab6a36233ab54d2d8fc9aec65dd075a","cafe-25.png":"989b65a3e46f74c7969c25636c3b82a5dfa4d633e69a5b6dea3bddedd3fddf5b","cafe-50.png":"1d9ac8c2fb1d270e62e9a345646fcf2e0ef35bf11e88312b1e1c6d394699d32f","cafe-100.png":"bf9c18118be52b8fede72d29c64445cecdec81d093aedfd6eacc2c177da99d66","cha-1.png":"af1fa94cdb4bdd6dedb70648a5f2a5a52a8d60977741e7988df1148d7d3c09b3","cha-10.png":"c908dddf0d46de7e430961d7c884b8ac4fa1099290b56e7636fc29c87aecdc1d","cha-25.png":"ce9777bbbc7240af70569cfbcbd2e4705d5437593def348042c1e3c70cb005f2","cha-50.png":"01916f9987d59fe155a7aea3f6200ebba042fa56682b7d2cdec9ffa80224c2f1","cha-100.png":"b7c492aec39927dbacadf3584ab6eca293565811a1557eee1c63d1402f156f6a"};
 assert.equal(ACHIEVEMENT_EMBLEM_ASSET_COUNT,83);assert.equal(new Set(Object.values(expected)).size,10);
 for(const [name,hash] of Object.entries(expected)){const family=name.split("-")[0],bytes=await readFile(new URL(`../public/achievements/v1/${family}/${name}`,import.meta.url));assert.equal(createHash("sha256").update(bytes).digest("hex"),hash);const m=await sharp(bytes).metadata();assert.equal(m.format,"png");assert.equal(m.width,1024);assert.equal(m.height,1024);assert.equal(m.channels,4);assert.equal(m.space,"srgb");const {data}=await sharp(bytes).raw().toBuffer({resolveWithObject:true});let transparent=false,visible=false;for(let i=3;i<data.length;i+=4){if(data[i]===0)transparent=true;if(data[i]>0)visible=true;if(transparent&&visible)break;}assert.ok(transparent&&visible);}
 for(const id of [ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea])assert.deepEqual(resolveAchievementEmblems(catalog.definitions.find(item=>item.id===id)).map(item=>item.milestone),[1,10,25,50,100]);
});
test("confirmacao final oferece cancelamento, checkboxes e retorno atual",async()=>{const page=await readAppSource();assert.match(page,/setHadCoffee\(false\); setHadTea\(false\)/);assert.match(page,/type="checkbox" checked=\{hadCoffee\}/);assert.match(page,/type="checkbox" checked=\{hadTea\}/);assert.match(page,/setShowWorkoutCompletionConfirmation\(false\)/);assert.match(page,/setScreen\("complete"\)/);assert.match(page,/role="dialog" aria-modal="true"/);});
