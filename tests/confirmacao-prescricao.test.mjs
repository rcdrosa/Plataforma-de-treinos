import assert from "node:assert/strict";
import test from "node:test";
import { buildPrescricaoConfirmation, prescricaoCountLabel, treinoPrescricaoNomes } from "../src/funcionalidades/treinos/confirmacao-prescricao.mjs";
import { canAccessAluno, initialPerfisTreinador } from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import { closeOnDirectBackdrop } from "../src/compartilhado/ui/interacoes-modal.mjs";

const biblioteca = [{ id: "a", name: "Força A", blocks: [] }, { id: "b", name: "Mobilidade", blocks: [] }, { id: "c", name: "Força A", blocks: [] }];
const valid = overrides => buildPrescricaoConfirmation({ studentName: "Ana", totalCycles: 3, workoutIds: ["a", "b"], workoutLibrary: biblioteca, ...overrides });

test("primeiro clique prepara retrato sem persistir prescrição", () => { const result=valid({}); assert.equal(result.studentName,"Ana"); assert.equal("cyclePlans" in result,false); });
test("sequência válida abre dados de confirmação", () => assert.ok(valid({})));
test("nome correto do praticante é preservado", () => assert.equal(valid({studentName:"Davi"}).studentName,"Davi"));
test("quantidade correta usa plural", () => assert.equal(prescricaoCountLabel(valid({}).workoutIds.length),"2 treinos"));
test("nomes preservam a ordem definida", () => assert.deepEqual(treinoPrescricaoNomes(valid({workoutIds:["b","a"]})),["Mobilidade","Força A"]));
test("um treino também exige confirmação", () => { const result=valid({workoutIds:["a"]}); assert.ok(result); assert.equal(prescricaoCountLabel(1),"1 treino"); });
test("nomes repetidos permanecem em posições distintas", () => assert.deepEqual(treinoPrescricaoNomes(valid({workoutIds:["a","c"]})),["Força A","Força A"]));
test("quantidade de ciclos é preservada", () => assert.equal(valid({totalCycles:7}).totalCycles,7));
test("cancelamento não transforma o retrato em plano", () => { const result=valid({}); assert.equal(result.workouts.length,2); assert.equal(result.completed,undefined); });
test("clique direto no backdrop fecha", () => { let closed=0; const backdrop={}; assert.equal(closeOnDirectBackdrop({target:backdrop,currentTarget:backdrop},()=>closed++),true); assert.equal(closed,1); });
test("clique dentro não fecha", () => { let closed=0; const backdrop={}; assert.equal(closeOnDirectBackdrop({target:{},currentTarget:backdrop},()=>closed++),false); assert.equal(closed,0); });
test("sequência confirmada é congelada contra mudanças posteriores", () => { const result=valid({}); biblioteca[0].name="Alterado depois"; assert.deepEqual(treinoPrescricaoNomes(result),["Força A","Mobilidade"]); biblioteca[0].name="Força A"; });
test("IDs prescritos são exatamente os IDs exibidos", () => { const result=valid({workoutIds:["c","b","a"]}); assert.deepEqual(result.workoutIds,result.workouts.map(item=>item.id)); });
test("sequência inválida sem praticante não abre confirmação", () => assert.equal(valid({studentName:""}),null));
test("sequência inválida sem treino não abre confirmação", () => assert.equal(valid({workoutIds:[]}),null));
test("treino inexistente torna o retrato inválido", () => assert.equal(valid({workoutIds:["ausente"]}),null));
test("ciclos inválidos não abrem confirmação", () => { assert.equal(valid({totalCycles:0}),null); assert.equal(valid({totalCycles:21}),null); });
test("permissão atual do Conselheiro vinculado permanece válida", () => { const teacher={...initialPerfisTreinador[0],id:"prof",practitionerIds:["ana-id"]}; assert.equal(canAccessAluno("counselor","prof","ana-id",[teacher]),true); });
test("Conselheiro sem vínculo continua bloqueado", () => assert.equal(canAccessAluno("counselor","prof","ana-id",[]),false));
