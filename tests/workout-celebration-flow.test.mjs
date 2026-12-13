import assert from "node:assert/strict";
import test from "node:test";
import { connectBrowser as connectChrome, delay, startViteApp } from "./helpers/browser.mjs";

let appUrl=process.env.TERRA_E2E_URL;

async function startApp(){
  if(appUrl)return()=>{};
  const app=await startViteApp();
  appUrl=app.url;
  return app.stop;
}

const connectBrowser=()=>connectChrome("terra-celebration-");

async function click(browser,expression){assert.equal(await browser.evaluate(`Boolean((()=>{const target=${expression};if(!target)return false;target.click();return true})())`),true,`missing click target: ${expression}`);}

async function enterWorkout(browser,{priorSessions=0,profileId,profileName}={}){
  const seed=await browser.send("Page.addScriptToEvaluateOnNewDocument",{source:`(()=>{localStorage.clear();const priorSessions=${priorSessions};const profile={id:${JSON.stringify(profileId)},name:${JSON.stringify(profileName)},role:'practitioner',className:'Forjador',classId:'forjador',level:1,xpBalance:0,xpTotal:0,initials:'CE',color:'ember',pin:'0000',birthDate:'',active:true,quarantined:false,avatarGender:'female',isTestData:false};const workout={id:'workout-e2e',name:'Treino E2E',tier:'escudeiro',blocks:[{id:'block-e2e',name:'Bloco E2E',rounds:1,exercises:[]}]};localStorage.setItem('rpg-terra-practitioners',JSON.stringify([profile]));localStorage.setItem('rpg-terra-workout-library',JSON.stringify([workout]));const history=Array.from({length:priorSessions},(_,index)=>{const date='2026-09-'+String(index+1).padStart(2,'0');return{id:'history-e2e-'+index,studentId:profile.id,studentName:profile.name,date,completedAt:date+'T12:00:00.000Z',workoutId:workout.id,workoutName:workout.name,workoutTier:'escudeiro',letter:'A',sequence:'A',cycleNumber:index+1,prescriptionAssignedAt:'2026-09-01',blocks:[],xpGranted:900};});localStorage.setItem('rpg-terra-cycle-plans',JSON.stringify({[profile.name]:{totalCycles:12,workoutIds:[workout.id],completed:history.map(item=>({workout:'A',workoutId:workout.id,workoutName:workout.name,date:item.date})),assignedAt:'2026-09-01',updatedAt:'2026-09-01'}}));localStorage.setItem('rpg-terra-training-log',JSON.stringify({[profile.name]:history.map(item=>item.date)}));localStorage.setItem('rpg-terra-workout-history',JSON.stringify({[profile.name]:history}));if(priorSessions)localStorage.setItem('rpg-terra-achievement-activations-v1',JSON.stringify({schemaVersion:1,activations:[{schemaVersion:1,practitionerId:profile.id,activationCivilDate:'2026-09-01',activationWorkoutEntryId:history[0].id,createdAt:'2026-09-01T12:00:00.000Z'}]}));for(const key of ['rpg-terra-demo-activities-v44','rpg-terra-default-pin-v1','rpg-terra-demo-cycles-v44','rpg-terra-demo-practitioners-v44'])localStorage.setItem(key,'1');})()`});
  await browser.navigate(new URL("?perfil="+encodeURIComponent(profileId),appUrl).href);
  await browser.send("Page.removeScriptToEvaluateOnNewDocument",{identifier:seed.identifier});
  await browser.waitFor("document.querySelector('.keypad')!==null");
  for(let index=0;index<4;index++){await click(browser,"[...document.querySelectorAll('.keypad button')].find(item=>item.textContent.trim()==='0')");await delay(100);}
  await browser.waitFor("document.querySelector('.profile-tabs')!==null");
  await click(browser,"[...document.querySelectorAll('.profile-tabs button')].find(item=>item.textContent.trim()==='Treino de hoje')");
  await browser.waitFor("document.querySelector('.block-complete-button')!==null");
  await click(browser,"document.querySelector('.block-complete-button')");
  await click(browser,"[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Finalizar treino'))");
  await browser.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
}

const scenarios=[
  {name:"sem conquista",coffee:false,tea:false,priorSessions:0,count:0,total:900},
  {name:"uma conquista",coffee:true,tea:false,priorSessions:0,count:1,total:2400},
  {name:"duas conquistas",coffee:true,tea:true,priorSessions:0,count:2,total:3900},
  {name:"três conquistas",coffee:true,tea:true,priorSessions:9,count:3,total:5400},
];

async function authenticate(browser){
  await browser.waitFor("document.querySelector('.keypad')!==null");
  for(let index=0;index<4;index++){await click(browser,"[...document.querySelectorAll('.keypad button')].find(item=>item.textContent.trim()==='0')");await delay(100);}
  await browser.waitFor("document.querySelector('.profile-tabs')!==null");
}

async function runScenario(scenario){
  const browser=await connectBrowser();
  const profileId=`practitioner-e2e-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const profileName=`E2E ${profileId}`;
  try{
    await enterWorkout(browser,{...scenario,profileId,profileName});
    if(scenario.coffee)await click(browser,"[...document.querySelectorAll('.workout-beverage-option input')][0]");
    if(scenario.tea)await click(browser,"[...document.querySelectorAll('.workout-beverage-option input')][1]");
    await click(browser,"document.querySelector('.workout-completion-confirmation button.primary')");
    await browser.waitFor("document.querySelector('.complete-screen')!==null",30000);
    const summary=await browser.evaluate("document.querySelector('.complete-screen .reward')?.textContent");
    const dialogBefore=await browser.evaluate("document.querySelector('.achievement-notification-dialog')?.textContent||null");
    const historyCount=await browser.evaluate(`JSON.parse(localStorage.getItem('rpg-terra-workout-history'))[${JSON.stringify(profileName)}].length`);
    const xpBefore=await browser.evaluate(`JSON.parse(localStorage.getItem('rpg-terra-practitioners')).find(item=>item.id===${JSON.stringify(profileId)}).xpTotal`);
    assert.match(summary,new RegExp(scenario.total.toLocaleString("pt-BR")));
    assert.equal(dialogBefore,null,"resumo de XP deve aparecer antes da celebração");
    assert.equal(historyCount,scenario.priorSessions+1,"conclusão deve ser persistida uma única vez");
    await browser.evaluate("window.close=()=>window.location.assign('/')");
    await click(browser,"document.querySelector('.complete-screen button.primary')");
    if(scenario.count){
      await browser.waitFor("document.querySelector('.achievement-notification-dialog')!==null");
      const celebration=await browser.evaluate("({names:[...document.querySelectorAll('.achievement-notification-dialog h3')].map(item=>item.textContent),text:document.querySelector('.achievement-notification-dialog').textContent})");
      assert.equal(celebration.names.length,scenario.count);
      if(scenario.coffee)assert.ok(celebration.names.some(name=>name.includes('Café')));
      if(scenario.tea)assert.ok(celebration.names.some(name=>name.includes('Chá')));
      assert.match(celebration.text,new RegExp(scenario.total.toLocaleString("pt-BR")));
      assert.equal(await browser.evaluate("document.querySelector('.select-screen')!==null"),false,"Hall não pode aparecer antes da confirmação");
      await click(browser,"document.querySelector('.achievement-notification-dialog footer button.primary')");
    }
    await browser.waitFor("document.querySelector('.select-screen')!==null");
    const pending=await browser.evaluate(`JSON.parse(localStorage.getItem('rpg-terra-achievement-notifications-v1'))?.profiles.find(item=>item.practitionerId===${JSON.stringify(profileId)})?.events.filter(item=>item.state==='pending').length||0`);
    assert.equal(pending,scenario.count,"celebração não reconhece notificações do perfil");
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('rpg-terra-practitioners')).find(item=>item.id===${JSON.stringify(profileId)}).xpTotal`),xpBefore);
    await browser.navigate(new URL("?perfil="+encodeURIComponent(profileId),appUrl).href);
    await authenticate(browser);
    if(scenario.count){
      await browser.waitFor("document.querySelector('.achievement-notification-dialog')!==null");
      assert.equal(await browser.evaluate("document.querySelectorAll('.achievement-notification-dialog h3').length"),scenario.count);
      await click(browser,"document.querySelector('.achievement-notification-dialog footer button.primary')");
      await browser.waitFor("document.querySelector('.achievement-notification-dialog')===null");
    }else assert.equal(await browser.evaluate("document.querySelector('.achievement-notification-dialog')===null"),true);
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('rpg-terra-practitioners')).find(item=>item.id===${JSON.stringify(profileId)}).xpTotal`),xpBefore);
    await browser.navigate(new URL("?perfil="+encodeURIComponent(profileId),appUrl).href);
    await authenticate(browser);
    assert.equal(await browser.evaluate("document.querySelector('.achievement-notification-dialog')===null"),true,"conquista reconhecida não deve reaparecer");
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('rpg-terra-workout-history'))[${JSON.stringify(profileName)}].length`),historyCount);
  }finally{await browser.close();}
}

test("fluxo real: XP, celebração, Hall e notificações do perfil",{timeout:420000},async t=>{
  const stop=await startApp();
  try{for(const scenario of scenarios)await t.test(scenario.name,()=>runScenario(scenario));}
  finally{await stop();}
});