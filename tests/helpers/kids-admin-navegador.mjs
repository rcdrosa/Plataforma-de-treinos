// Planeta Terrinha nos testes de navegador: os passos da administração (PIN, exercícios, treino, criança, fila) e o
// "Quem vai jogar agora?" até o bichinho de cada criança. Espera CONDIÇÕES (waitFor), nunca pausa fixa.
import assert from "node:assert/strict";

export function ajudasDoPlaneta(b) {
  const js = (v) => JSON.stringify(v);
  const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
  const clicar = async (sel) => assert.ok(await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});if(!el||el.disabled)return false;el.click();return true})()`), `clicar ${sel}`);
  const digitar = (sel, valor) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');d.set.call(el,${js(valor)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  const selecionar = async (sel, texto) => assert.ok(await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});const o=[...el.options].find(x=>x.textContent.startsWith(${js(texto)}));if(!o)return false;const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');d.set.call(el,o.value);el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`), `opção ${texto} em ${sel}`);
  const gravou = (onde) => b.waitFor(`document.querySelector('[data-kids=gravacao-${onde}]')?.dataset.estado==='salvo'`, 30000);

  /** O PIN do Professor (0000) e espera a administração. */
  async function pin() {
    await b.waitFor(existe("[data-kids=pin-ricardo] input"), 90000);
    for (let i = 0; i < 4; i += 1) {
      await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,'0');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value==='0'`);
    }
    await b.waitFor(`${existe("[data-kids=admin]")}&&document.querySelector('[data-kids=admin]').dataset.com006!==''`, 60000);
  }
  async function aba(id) { await clicar(`[data-aba-admin=${id}]`); await b.waitFor(existe(`[data-kids=aba-${id}]`)); }
  async function fecharQuemJoga() {
    if (await b.evaluate(existe("[data-kids=quem-joga]"))) { await clicar("[data-kids=cancelar-quem-joga]"); await b.waitFor(`!(${existe("[data-kids=quem-joga]")})`); }
  }
  async function exercicio(nome, medida) {
    await aba("exercicios");
    if (await b.evaluate(existe(`[data-kids=linha-exercicio][data-exercicio=${js(nome)}]`))) return;
    await digitar("[data-kids=nome-exercicio]", nome);
    await selecionar("[data-kids=medida-exercicio]", medida);
    await clicar("[data-kids=adicionar-exercicio]");
    await b.waitFor(existe(`[data-kids=linha-exercicio][data-exercicio=${js(nome)}]`), 30000);
  }
  /**
   * Põe um bloco no fim do editor aberto (relato de 23/12/2026 02:26): "+ Novo bloco", as séries, os exercícios
   * ([nome, quantidade], na ordem) e, com 2 ou mais, o modo ("voltas" é o de início).
   */
  async function porBloco({ series = 1, modo = "voltas", exercicios }) {
    const n = (await b.evaluate("document.querySelectorAll('[data-kids=bloco]').length")) + 1;
    const bl = `[data-kids=bloco][data-bloco="${n}"]`;
    await clicar("[data-kids=novo-bloco]");
    await b.waitFor(existe(bl));
    for (const [ex, quantidade] of exercicios) {
      await selecionar(`${bl} [data-kids=exercicio-para-bloco]`, ex);
      await clicar(`${bl} [data-kids=mais-exercicio]`);
      const item = `${bl} [data-kids=item-treino][data-exercicio=${js(ex)}] [data-kids=quantidade]`;
      await b.waitFor(existe(item));
      await digitar(item, String(quantidade));
      await b.waitFor(`document.querySelector(${js(item)}).value===${js(String(quantidade))}`);
    }
    if (series !== 1) {
      await digitar(`${bl} [data-kids=series]`, String(series));
      await b.waitFor(`document.querySelector(${js(`${bl} [data-kids=series]`)}).value===${js(String(series))}`);
    }
    if (modo === "sequencia") {
      await clicar(`${bl} [data-kids=modo-sequencia]`);
      await b.waitFor(`document.querySelector(${js(`${bl} [data-kids=modo-sequencia]`)}).checked`);
    }
  }
  /** Treino em blocos ([{ series, modo, exercicios: [[nome, quantidade]] }]); se já existe, não faz nada. */
  async function treinoEmBlocos(nome, blocos) {
    await aba("treinos");
    if (await b.evaluate(existe(`[data-kids=cartao-treino][data-treino=${js(nome)}]`))) return;
    await clicar("[data-kids=novo-treino]");
    await b.waitFor("document.querySelector('[data-kids=nome-treino]').value===''&&document.querySelectorAll('[data-kids=bloco]').length===0");
    await digitar("[data-kids=nome-treino]", nome);
    for (const bloco of blocos) await porBloco(bloco);
    await clicar("[data-kids=salvar-treino]");
    await gravou("treino");
    await b.waitFor(existe(`[data-kids=cartao-treino][data-treino=${js(nome)}]`), 30000);
  }
  /** Treino com os exercícios dados ([nome, quantidade]), um bloco de 1 série para cada; se já existe, não faz nada. */
  const treino = (nome, itens) => treinoEmBlocos(nome, itens.map((it) => ({ exercicios: [it] })));
  /** O "Treino de teste" de 3 exercícios (2 baús e 1 monstro no dado), criado uma vez. */
  async function treinoDeTeste() {
    await exercicio("Agachamento", "repetições");
    await exercicio("Polichinelo", "repetições");
    await exercicio("Prancha", "segundos");
    await treino("Treino de teste", [["Agachamento", 10], ["Polichinelo", 15], ["Prancha", 20]]);
  }
  async function crianca(nome) {
    await aba("criancas");
    if (!(await b.evaluate(existe(`[data-kids=item-crianca][data-crianca=${js(nome)}]`)))) {
      await digitar("[data-kids=nome-crianca]", nome);
      await clicar("[data-kids=adicionar-crianca]");
    }
    await b.waitFor(existe(`[data-kids=item-crianca][data-crianca=${js(nome)}]`), 30000);
    await clicar(`[data-kids=item-crianca][data-crianca=${js(nome)}]`);
    await b.waitFor(existe(`[data-kids=fila][data-crianca=${js(nome)}]`), 30000);
  }
  /** Põe o treino na fila da criança aberta na aba Crianças. */
  async function porNaFila(treinoNome) {
    const antes = await b.evaluate("document.querySelectorAll('[data-kids=item-fila]').length");
    await selecionar("[data-kids=treino-para-fila]", treinoNome);
    await clicar("[data-kids=por-na-fila]");
    await b.waitFor(`document.querySelectorAll('[data-kids=item-fila]').length===${antes + 1}`, 30000);
  }
  /** Criança nova com o "Treino de teste" na fila. */
  async function criancaComTreino(nome) {
    await fecharQuemJoga();
    await treinoDeTeste();
    await crianca(nome);
    await porNaFila("Treino de teste");
  }
  /** "▶ Começar o jogo", marca as crianças, "▶ Começar" e escolhe o bichinho de cada uma (na ordem dada). */
  async function jogar(pares) {
    if (!(await b.evaluate(existe("[data-kids=quem-joga]")))) await clicar("[data-kids=comecar-jogo]");
    await b.waitFor(existe("[data-kids=escolha-crianca]"), 30000);
    for (const [nome] of pares) {
      const caixa = `[data-kids=escolha-crianca][data-crianca=${js(nome)}] [data-kids=marcar]`;
      await b.waitFor(existe(caixa), 30000);
      await clicar(caixa);
      await b.waitFor(`document.querySelector(${js(caixa)}).checked`);
    }
    await clicar("[data-kids=comecar]");
    for (const [nome, personagem] of pares) {
      await b.waitFor(existe(`[data-kids=tela-personagem][data-crianca=${js(nome)}]`), 120000);
      await clicar(`[data-personagem=${js(personagem)}]`);
      await b.waitFor(`document.querySelector('[data-personagem=${js(personagem)}]').getAttribute('aria-checked')==='true'`);
      await clicar("[data-kids=personagem-pronto]");
    }
  }
  return { js, existe, clicar, digitar, selecionar, gravou, pin, aba, fecharQuemJoga, exercicio, porBloco, treino, treinoEmBlocos, treinoDeTeste, crianca, porNaFila, criancaComTreino, jogar };
}
