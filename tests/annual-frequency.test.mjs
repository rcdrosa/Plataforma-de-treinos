import test from "node:test";import assert from "node:assert/strict";import {readFile} from "node:fs/promises";
import {FREQUENCIA_ANUAL_COLORS,availableFrequenciaYears,buildFrequenciaAnual,civilDate,completedRegistrosAnuais,dayDetail,groupCompletedByCivilDate,isCompletedTreino,conclusaoAdministradorRows,monthView,safeFrequenciaFilename,temporalColor,validTime} from "../src/funcionalidades/acompanhamento/frequencia-anual.mjs";
import {readAppSource} from "./helpers/app-source.mjs";
const registro=(id,date,extra={})=>({id,date,completedAt:`${date}T10:30:00-03:00`,status:"completed",studentId:"p1",studentName:"Ana",workoutName:"Treino A",...extra});
test("somente conclusões válidas entram na fonte anual",()=>{const registros=[registro("ok","2026-01-01"),registro("started","2026-01-02",{status:"started"}),registro("abandoned","2026-01-03",{status:"abandoned"}),registro("open","2026-01-04",{completedAt:null})];assert.deepEqual(completedRegistrosAnuais(registros).map(item=>item.id),["ok"]);assert.equal(isCompletedTreino(registros[1]),false)});
test("data civil válida não sofre deslocamento de fuso",()=>assert.deepEqual(civilDate("2026-01-01"),{value:"2026-01-01",year:2026,month:1,day:1,time:Date.UTC(2026,0,1)}));
test("datas civis impossíveis são recusadas",()=>{assert.equal(civilDate("2026-02-30"),null);assert.equal(civilDate("x"),null)});
test("ano comum representa 365 dias uma vez",()=>{const model=buildFrequenciaAnual([],2025);assert.equal(model.days.length,365);assert.equal(new Set(model.days.map(day=>day.date)).size,365)});
test("ano bissexto representa 366 dias e 29 de fevereiro",()=>{const model=buildFrequenciaAnual([],2024);assert.equal(model.days.length,366);assert(model.days.some(day=>day.date==="2024-02-29"))});
test("primeiro e último dia pertencem ao ano",()=>{const model=buildFrequenciaAnual([registro("a","2026-01-01"),registro("b","2026-12-31")],2026);assert.equal(model.days[0].count,1);assert.equal(model.days.at(-1).count,1)});
test("quatro trimestres cobrem o ano sem duplicação",()=>{const model=buildFrequenciaAnual([],2026),all=model.quarters.flatMap(item=>item.days);assert.equal(model.quarters.length,4);assert.equal(all.length,365);assert.equal(new Set(all.map(day=>day.date)).size,365)});
test("dia vazio e dia treinado têm estados explícitos",()=>{const model=buildFrequenciaAnual([registro("a","2026-03-10")],2026);assert.equal(model.days.find(day=>day.date==="2026-03-09").trained,false);assert.equal(model.days.find(day=>day.date==="2026-03-10").trained,true)});
test("múltiplos treinos no dia mantêm um dia e contam todos",()=>{const model=buildFrequenciaAnual([registro("a","2026-03-10"),registro("b","2026-03-10")],2026),day=model.days.find(item=>item.date==="2026-03-10");assert.equal(day.count,2);assert.equal(model.total,2);assert.equal(model.activeDays,1)});
test("agrupamento remove duplicação pelo identificador estável",()=>assert.equal(groupCompletedByCivilDate([registro("a","2026-01-01"),registro("a","2026-01-01")]).get("2026-01-01").length,1));
test("cores percorrem a paleta temporal e retornam ao vermelho",()=>{assert.equal(temporalColor(0,365),FREQUENCIA_ANUAL_COLORS[0]);assert.equal(temporalColor(364,365),FREQUENCIA_ANUAL_COLORS.at(-1));assert(FREQUENCIA_ANUAL_COLORS.includes(temporalColor(180,365)))});
test("dia e semana compartilham a cor temporal",()=>{const model=buildFrequenciaAnual([registro("a","2026-06-17")],2026),day=model.days.find(item=>item.date==="2026-06-17"),week=model.weeks.find(item=>item.start===day.weekStart);assert.equal(day.color,week.color)});
test("semanas são segunda a domingo e preservam fronteiras",()=>{const model=buildFrequenciaAnual([registro("dec","2025-12-31"),registro("jan","2026-01-01")],2026),first=model.weeks[0];assert.equal(new Date(`${first.start}T12:00:00Z`).getUTCDay(),1);assert.equal(first.count,1);assert(first.start.startsWith("2025-"));assert(first.end.startsWith("2026-"))});
test("semana parcial não duplica treino do ano vizinho",()=>{const current=buildFrequenciaAnual([registro("old","2025-12-31"),registro("new","2026-01-01")],2026);assert.equal(current.total,1);assert.equal(current.weeks[0].count,1)});
test("quantidades semanais zero, um, cinco e seis são reais",()=>{const registros=Array.from({length:6},(_,index)=>registro(String(index),`2026-01-${String(index+5).padStart(2,"0")}`)),model=buildFrequenciaAnual(registros,2026),week=model.weeks.find(item=>item.count===6);assert(model.weeks.some(item=>item.count===0));assert.equal(week.heightPercent,120);assert.equal(model.maxCount,6)});
test("linha principal permanece em cinco",()=>assert.equal(buildFrequenciaAnual([],2026).reference,5));
test("escala não reduz valores de um a cinco quando máximo é cinco",()=>{const model=buildFrequenciaAnual([registro("a","2026-02-02")],2026);assert.equal(model.maxCount,5);assert.equal(model.weeks.find(item=>item.count===1).heightPercent,20)});
test("posição adicional anual não é descartada",()=>{for(const year of [2024,2025,2026,2027,2028]){const model=buildFrequenciaAnual([],year);assert(model.weeks.length>=52);assert(model.weeks.length<=54);assert.equal(model.weeks.at(-1).end>=`${year}-12-31`,true)}});
test("anos disponíveis iniciam no atual, descem e nunca incluem futuro",()=>assert.deepEqual(availableFrequenciaYears([registro("old","2023-01-01"),registro("future","2027-01-01")],2026),[2026,2023]));
test("ano atual aparece mesmo sem dados",()=>assert.deepEqual(availableFrequenciaYears([],2026),[2026]));
test("troca de ano não mistura totais",()=>{const registros=[registro("a","2025-01-01"),registro("b","2026-01-01")];assert.equal(buildFrequenciaAnual(registros,2025).total,1);assert.equal(buildFrequenciaAnual(registros,2026).total,1)});
test("detalhe diário inclui nomes e horários",()=>{const day=buildFrequenciaAnual([registro("a","2026-01-01"),registro("b","2026-01-01",{workoutName:null,completedAt:"2026-01-01T17:45:00Z"})],2026).days[0],detail=dayDetail(day);assert.deepEqual(detail.times,["10:30","17:45"]);assert.equal(detail.names[1],"Treino histórico indisponível")});
test("horário inválido fica ausente sem inventar valor",()=>{assert.equal(validTime("inválido"),null);assert.equal(validTime("2026-01-01T08:05:00Z"),"08:05")});
test("mês usa segunda como primeira coluna",()=>{const january=monthView(2026,0,[]);assert.equal(january.firstWeekday,3);assert.equal(january.days.length,31)});
test("mês conta conclusões automaticamente",()=>assert.equal(monthView(2026,0,[registro("a","2026-01-10"),registro("b","2026-01-10")]).days[9].count,2));
test("linhas do Mestre ordenam horário, nome e id",()=>{const rows=conclusaoAdministradorRows([registro("z","2026-01-01",{studentId:"p2",studentName:"Zeca",completedAt:"2026-01-01T09:00:00Z"}),registro("b","2026-01-01",{completedAt:"2026-01-01T08:00:00Z"}),registro("a","2026-01-01",{completedAt:"2026-01-01T08:00:00Z"})],[{id:"p1",name:"Ana"},{id:"p2",name:"Zeca"}],[]);assert.deepEqual(rows.map(item=>item.id),["a","b","z"])});
test("Mestre preserva professor existente e ausência explícita",()=>{const perfis=[{id:"p1",name:"Ana"}],treinadores=[{id:"t1",name:"Mestra",practitionerIds:["p1"]}],row=conclusaoAdministradorRows([registro("a","2026-01-01")],perfis,treinadores)[0];assert.equal(row.teacher.name,"Mestra");assert.equal(conclusaoAdministradorRows([registro("a","2026-01-01")],perfis,[])[0].teacher,null)});
test("praticante histórico removido e registro indisponível são explícitos",()=>{const row=conclusaoAdministradorRows([registro("a","2026-01-01",{studentId:"removed",studentName:"Histórico"})],[],[])[0];assert.equal(row.profile,null);assert.equal(row.practitionerName,"Histórico");assert.equal(row.recordAvailable,false)});
test("nome de PNG é legível, seguro e sem id interno",()=>assert.equal(safeFrequenciaFilename("Álvaro / Silva","2026"),"frequencia-anual-alvaro-silva-2026.png"));
test("domínio é determinístico e não altera histórico",()=>{const input=[registro("a","2026-01-01")],before=structuredClone(input);assert.deepEqual(buildFrequenciaAnual(input,2026),buildFrequenciaAnual(input,2026));assert.deepEqual(input,before)});
test("integração mantém calendário fora do perfil e exportação só no Mestre",async()=>{const [anual,acompanhamento,page,css]=await Promise.all([readFile(new URL("../src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",import.meta.url),"utf8"),readFile(new URL("../src/funcionalidades/acompanhamento/componentes/AcompanhamentoAluno.tsx",import.meta.url),"utf8"),readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);assert.match(acompanhamento,/showCalendario allowExport/);assert.doesNotMatch(page,/allowExport/);assert.match(page,/buildFrequenciaAnual\(historicoTreinosAlunos, year\)/);assert.match(page,/cycle-progress[\s\S]*gr-frequency annual-frequency bars-only[\s\S]*profile-columns/);assert.match(anual,/canvas\.toBlob/);assert.match(anual,/URL\.revokeObjectURL/);assert.match(anual,/1600,height:1200/);assert.match(anual,/Referência: 5 treinos/);assert.match(css,/\.annual-quarters/);assert.match(css,/@media\(max-width:620px\)/)});
test("exportação não usa rede, persistência ou biblioteca de screenshot",async()=>{const source=await readFile(new URL("../src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",import.meta.url),"utf8");assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|localStorage|sessionStorage|html2canvas|dom-to-image/);assert.match(source,/document\.createElement\("canvas"\)/)});
test("calendário do Mestre não possui lançamento manual",async()=>{const source=await readFile(new URL("../src/funcionalidades/acompanhamento/componentes/CalendarioConclusaoAdministrador.tsx",import.meta.url),"utf8");assert.match(source,/Conclusões registradas/);assert.match(source,/Gerado automaticamente/);assert.doesNotMatch(source,/input|form|Salvar frequência|Adicionar frequência/);assert.match(source,/Horário inválido|Praticante indisponível|Treino histórico indisponível|Professor não registrado|Registro indisponível/)});
test("acessibilidade evita centenas de pontos focáveis",async()=>{const source=await readFile(new URL("../src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",import.meta.url),"utf8");assert.match(source,/day\.trained\?<button/);assert.match(source,/aria-label/);assert.match(source,/aria-live="polite"/);assert.match(source,/aria-busy/)});
test("integração não altera XP, conquistas, ranking, ABC ou snapshots",async()=>{const source=await readFile(new URL("../src/funcionalidades/acompanhamento/frequencia-anual.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/\bxp\b|achievement|ranking|recommendedWorkout|\.setItem\(|\.delete\(|mutation/i);assert.match(source,/completedAt/)});

test("meses seguem datas gregorianas reais em todos os trimestres",()=>{
  const labels=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  for(const [year,february,total] of [[2026,28,365],[2028,29,366],[2100,28,365],[2000,29,366]]){
    const model=buildFrequenciaAnual([],year);
    assert.equal(model.days.length,total);
    assert.equal(model.total,0);
    assert.deepEqual(model.quarters.map(quarter=>quarter.days[0].month),[0,3,6,9]);
    const all=model.quarters.flatMap(quarter=>quarter.days);
    assert.deepEqual(all.map(day=>day.date),model.days.map(day=>day.date));
    assert.equal(new Set(all.map(day=>day.date)).size,total);
    const months=labels.map((label,index)=>{
      const days=all.filter(day=>day.month===index);
      assert.equal(days[0].date,`${year}-${String(index+1).padStart(2,"0")}-01`,label);
      assert.equal(days.at(-1).day,new Date(Date.UTC(year,index+1,0)).getUTCDate(),label);
      assert(days.every(day=>day.quarter===Math.floor(index/3)+1),label);
      return days.length;
    });
    assert.equal(months[1],february);
    assert.equal(months.reduce((sum,count)=>sum+count,0),total);
  }
});
test("transições mensais preservam coluna e semana reais",()=>{
  for(let weekday=0;weekday<7;weekday++){
    const first=Array.from({length:12},(_,month)=>buildFrequenciaAnual([],2026).days.find(day=>day.month===month&&day.day===1)).find(day=>day.weekday===weekday);
    assert(first);
    assert.equal(first.weekday,(new Date(`${first.date}T12:00:00Z`).getUTCDay()+6)%7);
  }
  const days=buildFrequenciaAnual([],2026).days;
  const feb=days.find(day=>day.date==="2026-02-01");
  const jan=days.find(day=>day.date==="2026-01-31");
  assert.equal(jan.weekStart,feb.weekStart);
  assert.equal(feb.weekday,(jan.weekday+1)%7);
});
test("marcação mensal aparece no calendário e na exportação sem mudar os totais",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",import.meta.url),"utf8");
  assert.match(source,/MONTHS=\["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"\]/);
  assert.match(source,/WEEKDAYS=\["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"\]/);
  assert.match(source,/day\.day===1&&<small className="annual-month-name"/);
  assert.match(source,/if\(day\.day===1\).*ctx\.fillText\(MONTHS\[day\.month\]/);
  assert.match(source,/fullDateLabel\(day\.date\)/);
  assert.match(source,/role="img" aria-label=/);
  const model=buildFrequenciaAnual([registro("a","2026-01-31"),registro("b","2026-02-01")],2026);
  assert.equal(model.total,2);
  assert.equal(model.activeDays,2);
  assert.equal(model.weeks.reduce((sum,week)=>sum+week.count,0),2);
});
test("colunas do calendário apresentam nomes completos acessíveis",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",import.meta.url),"utf8");
  assert.match(source,/FULL_WEEKDAYS=\["Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado","Domingo"\]/);
  assert.match(source,/aria-label=\{FULL_WEEKDAYS\[index\]\}/);
});
