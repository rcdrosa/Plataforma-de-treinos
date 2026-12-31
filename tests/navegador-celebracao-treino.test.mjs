import assert from "node:assert/strict";
import test from "node:test";
import { connectBrowser as connectChrome, startViteApp } from "./helpers/browser.mjs";

let appUrl=process.env.TERRA_E2E_URL;

async function startApp(){
  if(appUrl)return()=>{};
  const app=await startViteApp();
  appUrl=app.url;
  return app.stop;
}

const connectBrowser=()=>connectChrome("terra-celebration-");

async function click(browser,expression){assert.equal(await browser.evaluate(`Boolean((()=>{const target=${expression};if(!target)return false;target.click();return true})())`),true,`missing click target: ${expression}`);}

// Histórico remoto lento: só a LEITURA do histórico (GET /api/workout-history) demora; o resto da rede segue normal.
const atrasarLeituraDoHistorico=ms=>`(()=>{const original=window.fetch;window.fetch=function(url,init){const metodo=(init&&init.method)||'GET';if(String(url).includes('/api/workout-history')&&metodo==='GET'&&!String(url).includes('id=')){const args=arguments;return new Promise(resolve=>setTimeout(resolve,${ms})).then(()=>original.apply(window,args))}return original.apply(window,arguments)}})()`;


// Digita o PIN 0000 esperando CADA dígito aparecer nos campos (sem pausas fixas) e o perfil abrir.
// Limites largos (60–120 s): com a máquina ocupada, a primeira tela do servidor local demora.
async function digitarPin(browser){
  await browser.waitFor("document.querySelector('.keypad')!==null",120000);
  for(let index=0;index<4;index++){
    await click(browser,"[...document.querySelectorAll('.keypad button')].find(item=>item.textContent.trim()==='0')");
    if(index<3)await browser.waitFor(`[...document.querySelectorAll('.pin-fields')[0].querySelectorAll('input')].filter(item=>item.value!=='').length===${index+1}`,60000);
  }
  await browser.waitFor("document.querySelector('.profile-tabs')!==null",60000);
}

async function enterTreino(browser,{priorSessions=0,profileId: perfilId,profileName: perfilNome,atrasoHistoricoMs=0}={}){
  if(atrasoHistoricoMs)await browser.send("Page.addScriptToEvaluateOnNewDocument",{source:atrasarLeituraDoHistorico(atrasoHistoricoMs)});
  const seed=await browser.send("Page.addScriptToEvaluateOnNewDocument",{source:`(()=>{localStorage.clear();const priorSessions=${priorSessions};const profile={id:${JSON.stringify(perfilId)},name:${JSON.stringify(perfilNome)},role:'practitioner',className:'Forjador',classId:'forjador',level:1,xpBalance:0,xpTotal:0,initials:'CE',color:'ember',pin:'0000',birthDate:'',active:true,quarantined:false,avatarGender:'female',isTestData:false};const workout={id:'workout-e2e',name:'Treino E2E',tier:'escudeiro',blocks:[{id:'block-e2e',name:'Bloco E2E',rounds:1,exercises:[]}]};localStorage.setItem('terra-alunos',JSON.stringify([profile]));localStorage.setItem('terra-biblioteca-treinos',JSON.stringify([workout]));const history=Array.from({length:priorSessions},(_,index)=>{const date='2026-09-'+String(index+1).padStart(2,'0');return{id:'history-e2e-'+index,studentId:profile.id,studentName:profile.name,date,completedAt:date+'T12:00:00.000Z',workoutId:workout.id,workoutName:workout.name,workoutTier:'escudeiro',letter:'A',sequence:'A',cycleNumber:index+1,prescriptionAssignedAt:'2026-09-01',blocks:[],xpGranted:900};});localStorage.setItem('terra-planos-ciclo',JSON.stringify({[profile.name]:{totalCycles:12,workoutIds:[workout.id],completed:history.map(item=>({workout:'A',workoutId:workout.id,workoutName:workout.name,date:item.date})),assignedAt:'2026-09-01',updatedAt:'2026-09-01'}}));localStorage.setItem('terra-registro-frequencia',JSON.stringify({[profile.name]:history.map(item=>item.date)}));localStorage.setItem('terra-historico-treinos',JSON.stringify({[profile.name]:history}));if(priorSessions)localStorage.setItem('terra-conquistas-ativacoes-v1',JSON.stringify({schemaVersion:1,activations:[{schemaVersion:1,practitionerId:profile.id,activationCivilDate:'2026-09-01',activationWorkoutEntryId:history[0].id,createdAt:'2026-09-01T12:00:00.000Z'}]}));for(const key of ['terra-demo-atividades-v44','terra-pin-padrao-v1','terra-demo-ciclos-v44','terra-demo-alunos-v44'])localStorage.setItem(key,'1');})()`});
  await browser.navigate(new URL("?perfil="+encodeURIComponent(perfilId),appUrl).href);
  await browser.send("Page.removeScriptToEvaluateOnNewDocument",{identifier:seed.identifier});
  await digitarPin(browser);
  await click(browser,"document.querySelector('.profile-tabs button[data-tab=training]')");
  await browser.waitFor("document.querySelector('.block-complete-button')!==null",60000);
  await click(browser,"document.querySelector('.block-complete-button')");
  await click(browser,"[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Finalizar treino'))");
  await browser.waitFor("document.querySelector('.workout-completion-confirmation')!==null",60000);
}

const scenarios=[
  {name:"sem conquista",coffee:false,tea:false,priorSessions:0,count:0,total:900},
  {name:"uma conquista",coffee:true,tea:false,priorSessions:0,count:1,total:2400},
  {name:"duas conquistas",coffee:true,tea:true,priorSessions:0,count:2,total:3900},
  {name:"três conquistas",coffee:true,tea:true,priorSessions:9,count:3,total:5400},
  // Leitura do histórico remoto demora 6 s: o aluno conclui antes de as conquistas antigas serem absorvidas em silêncio.
  // As 3 conquistas continuam sendo as mesmas e o XP continua 5.400 (nada antigo vira conquista nova com bônus).
  {name:"três conquistas com histórico remoto lento",coffee:true,tea:true,priorSessions:9,count:3,total:5400,atrasoHistoricoMs:6000},
];

async function authenticate(browser){await digitarPin(browser);}

async function runScenario(scenario){
  const browser=await connectBrowser();
  const perfilId=`practitioner-e2e-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const perfilNome=`E2E ${perfilId}`;
  try{
    await enterTreino(browser,{...scenario,profileId: perfilId,profileName: perfilNome});
    if(scenario.coffee)await click(browser,"[...document.querySelectorAll('.workout-beverage-option input')][0]");
    if(scenario.tea)await click(browser,"[...document.querySelectorAll('.workout-beverage-option input')][1]");
    await click(browser,"document.querySelector('.workout-completion-confirmation button.primary')");
    await browser.waitFor("document.querySelector('.complete-screen')!==null",90000);
    const summary=await browser.evaluate("document.querySelector('.complete-screen .reward')?.textContent");
    const dialogBefore=await browser.evaluate("document.querySelector('.achievement-notification-dialog')?.textContent||null");
    const historicoCount=await browser.evaluate(`JSON.parse(localStorage.getItem('terra-historico-treinos'))[${JSON.stringify(perfilId)}].length`);
    const xpBefore=await browser.evaluate(`JSON.parse(localStorage.getItem('terra-alunos')).find(item=>item.id===${JSON.stringify(perfilId)}).xpTotal`);
    assert.match(summary,new RegExp(scenario.total.toLocaleString("pt-BR")));
    assert.equal(dialogBefore,null,"resumo de XP deve aparecer antes da celebração");
    assert.equal(historicoCount,scenario.priorSessions+1,"conclusão deve ser persistida uma única vez");
    await browser.evaluate("window.close=()=>{}"); // C2: o navegador recusa fechar esta aba (como numa aba que o script não abriu): em 300 ms volta à escolha de perfil
    await click(browser,"document.querySelector('.complete-screen button.primary')");
    if(scenario.count){
      await browser.waitFor("document.querySelector('.achievement-notification-dialog')!==null",60000);
      const celebracao=await browser.evaluate("({names:[...document.querySelectorAll('.achievement-notification-dialog h3')].map(item=>item.textContent),text:document.querySelector('.achievement-notification-dialog').textContent})");
      assert.equal(celebracao.names.length,scenario.count);
      if(scenario.coffee)assert.ok(celebracao.names.some(name=>name.includes('Café')));
      if(scenario.tea)assert.ok(celebracao.names.some(name=>name.includes('Chá')));
      assert.match(celebracao.text,new RegExp(scenario.total.toLocaleString("pt-BR")));
      assert.equal(await browser.evaluate("document.querySelector('.select-screen')!==null"),false,"Hall não pode aparecer antes da confirmação");
      await click(browser,"document.querySelector('.achievement-notification-dialog footer button.primary')");
    }
    await browser.waitFor("document.querySelector('.select-screen')!==null",60000);
    // C8: a sessão encerra e a escolha de perfil avisa; o endereço volta limpo (F5 não repete o aviso)
    await browser.waitFor("document.querySelector('.select-screen [role=status]')?.textContent==='Sessão encerrada'",30000);
    await browser.waitFor("location.search===''",30000);
    assert.equal(await browser.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')"),null,"a sessão de acesso termina");
    const pending=await browser.evaluate(`JSON.parse(localStorage.getItem('terra-conquistas-notificacoes-v1'))?.profiles.find(item=>item.practitionerId===${JSON.stringify(perfilId)})?.events.filter(item=>item.state==='pending').length||0`);
    assert.equal(pending,scenario.count,"celebração não reconhece notificações do perfil");
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('terra-alunos')).find(item=>item.id===${JSON.stringify(perfilId)}).xpTotal`),xpBefore);
    await browser.navigate(new URL("?perfil="+encodeURIComponent(perfilId),appUrl).href);
    await authenticate(browser);
    if(scenario.count){
      await browser.waitFor("document.querySelector('.achievement-notification-dialog')!==null",60000);
      assert.equal(await browser.evaluate("document.querySelectorAll('.achievement-notification-dialog h3').length"),scenario.count);
      await click(browser,"document.querySelector('.achievement-notification-dialog footer button.primary')");
      await browser.waitFor("document.querySelector('.achievement-notification-dialog')===null");
    }else assert.equal(await browser.evaluate("document.querySelector('.achievement-notification-dialog')===null"),true);
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('terra-alunos')).find(item=>item.id===${JSON.stringify(perfilId)}).xpTotal`),xpBefore);
    await browser.navigate(new URL("?perfil="+encodeURIComponent(perfilId),appUrl).href);
    await authenticate(browser);
    assert.equal(await browser.evaluate("document.querySelector('.achievement-notification-dialog')===null"),true,"conquista reconhecida não deve reaparecer");
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('terra-historico-treinos'))[${JSON.stringify(perfilId)}].length`),historicoCount);
  }finally{await browser.close();}
}

test("fluxo real: XP, celebração, Hall e notificações do perfil",{timeout:900000},async t=>{
  const stop=await startApp();
  try{for(const scenario of scenarios)await t.test(scenario.name,()=>runScenario(scenario));}
  finally{await stop();}
});