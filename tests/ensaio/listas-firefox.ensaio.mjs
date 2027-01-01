// Ensaio, fluxo b no Firefox de verdade: cada lista (<select>) do site é aberta com UM clique de mouse do Windows, a janelinha da
// lista aparece, e um clique nela escolhe outra opção. Firefox aberto pelo WebDriver BiDi, COM janela (firefox-bidi.mjs e
// mouse-windows.mjs dizem por quê). O Chrome monta os dados de demonstração na mesma nuvem falsa.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { abrirNavegadores, cadastrarAluno, cadastrarExercicio, CAPTURAS, concluir, criarTreino, entrarAdmin, entrarAluno, filaVazia, js, novoPerfil, PIN_ADMIN, PIN_ALUNO, prescrever, registro } from "./comum.mjs";
import { firefoxBidi } from "./firefox-bidi.mjs";
import { mouseDoWindows } from "./mouse-windows.mjs";
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const botao = (texto, raiz = "document") => `[...${raiz}.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${js(texto)})&&b.offsetParent)`;
const q = (s) => `document.querySelector(${js(s)})`;

test("todas as listas abrem com o mouse no Firefox", { timeout: 2_400_000 }, async () => {
  const app = await startViteApp(), base = app.url, R = registro("listas-firefox.json");
  const navs = await abrirNavegadores(["chrome"]); let f, mouse; const listas = [];
  try {
    const perfil = await novoPerfil(navs.chrome, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1;
    await entrarAdmin(p, base, { primeiraVez: true });
    const { id } = await cadastrarAluno(p, "Cida Demonstração"); await cadastrarExercicio(p, "Supino Demo"); await cadastrarExercicio(p, "Prancha Demo"); await criarTreino(p, "Treino Demo", "Supino Demo"); await prescrever(p, id, "Treino Demo", 5);
    const s = await perfil.aba(); await entrarAluno(s, base, id); await concluir(s, id); await filaVazia(s); await filaVazia(p); await navs.chrome.b.close();
    f = await firefoxBidi({ headless: false }); mouse = await mouseDoWindows(); const pid = await mouse.pidDoFirefox(); console.log("Firefox", f.versao, "pid", pid);
    await f.send("script.addPreloadScript", { functionDeclaration: `()=>{${nuvem.scriptSessao}}` });
    const pin = async (d) => { await f.esperar(q(".keypad"), 120000); for (const x of d) await f.clicar(`[...document.querySelectorAll('.keypad button')].find(b=>b.textContent.trim()===${js(x)})`); };
    const noLista = async (expr, tela) => {
      await f.ev(`(${expr}).scrollIntoView({block:'center'})`); await espera(150);
      const c = await f.ev(`(()=>{const e=${expr},r=e.getBoundingClientRect(),d=devicePixelRatio,t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {rotulo:e.getAttribute('aria-label')||(e.closest('label')?.childNodes[0]?.textContent||'').trim()||e.name||'?',opcoes:e.options.length,livres:[...e.options].filter(o=>!o.disabled).length,i:e.selectedIndex,valor:e.value,desativada:e.disabled,coberta:!(t===e||e.contains(t)),x:(mozInnerScreenX+r.left+r.width/2)*d,y:(mozInnerScreenY+r.top+r.height/2)*d}})()`);
      const r = { tela, rotulo: c.rotulo, opcoes: c.opcoes }; if (c.desativada) return { ...r, abriu: null, motivo: "desativada" };
      assert.equal(c.coberta, false, `${tela}/${c.rotulo}: algo cobre a lista`);
      const antes = await mouse.janelas(pid), principal = antes.filter((j) => j.classe === "MozillaWindowClass").sort((a, b) => b.r[2] * b.r[3] - a.r[2] * a.r[3])[0];
      const abrir = async () => { await mouse.clicar(principal.h, c.x, c.y); let nova; for (let i = 0; i < 30 && !nova; i += 1) { await espera(80); nova = (await mouse.janelas(pid)).find((j) => !antes.some((a) => a.h === j.h) && j.r[3] > 15); } return nova; };
      let nova = await abrir(); r.abriu = Boolean(nova) && await f.ev(`(${expr}).matches(':open')`);
      if (!nova) return r;
      if (c.livres > 1) for (const parte of c.opcoes < 21 ? [(c.i === 0 ? 1.5 : c.i - 0.5) / c.opcoes, (c.i + 1.5) / c.opcoes] : [0.3, 0.7]) {
        if (parte >= 1) continue; await espera(250); // o Firefox ignora o clique logo depois de abrir
        const [x, y, w, h] = nova.r; await mouse.clicar(principal.h, x + w / 2, y + h * parte); // a janela principal repassa o clique à lista aberta
        for (let i = 0; i < 20 && !r.escolheu; i += 1) { await espera(60); r.escolheu = await f.ev(`(${expr})?.value!==${js(c.valor)}`).catch(() => true); }
        if (r.escolheu) break;
        if (!(await f.ev(`(${expr}).matches(':open')`))) { nova = await abrir(); if (!nova) break; }
      }
      r.escolheu ??= c.livres > 1 ? false : null;
      if (r.escolheu) await f.ev(`(()=>{const e=${expr};if(!e)return 0;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${js(c.valor)});e.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); else if (await f.ev(`(${expr}).matches(':open')`)) await mouse.clicar(principal.h, c.x, c.y); // fecha com outro clique (o Esc do BiDi iria para a página)
      await espera(200); return r;
    };
    const todas = async (tela, raiz = "body") => {
      const sel = `[...document.querySelectorAll(${js(`${raiz} select`)})].filter(e=>e.offsetParent)`, n = await f.ev(`${sel}.length`), r = [];
      for (let i = 0; i < n; i += 1) r.push(await noLista(`${sel}[${i}]`, tela));
      await f.capturar(join(CAPTURAS, `b-listas-firefox-${tela.replace(/\W+/g, "-").normalize("NFD").replace(/[^\w-]/g, "")}.png`)); listas.push(...r); return r;
    };
    const aba = async (n) => { await f.clicar(botao(n, q(".admin-tabs"))); await f.esperar(`[...document.querySelectorAll('.gr-trainer-head h1')].some(h=>h.textContent.includes(${js(n)}))`); };
    const F = (n, fn) => R.fluxo(n, "firefox", null, async () => { try { return await fn(); } catch (e) { await f.capturar(join(CAPTURAS, `falha-${n}-firefox.png`)).catch(() => {}); throw e; } });
    await F("b0-entrar", async () => { await f.ir(base); await f.ir(`${base}entrar/administrador`); await pin(PIN_ADMIN); await f.esperar(q(".admin-tabs"), 60000); });
    await F("b1-exercicios", async () => {
      await aba("Exercícios"); await f.clicar(`[...document.querySelectorAll('form.admin-form summary')].find(x=>x.textContent.includes('Classificação e instrução'))`);
      const r = await todas("cadastro de exercicio", "form.admin-form"); r.push(...await todas("biblioteca", ".exercise-list-toolbar"));
      await f.clicar(`[...[...document.querySelectorAll('.exercise-admin-row')].find(x=>x.textContent.includes('Supino Demo')).querySelectorAll('button')].find(b=>b.textContent.trim()==='Editar')`);
      await f.clicar(q(".library-exercise-form summary")); r.push(...await todas("editar exercicio", ".library-exercise-form")); await f.clicar(botao("Cancelar", q(".library-exercise-actions"))); return r;
    });
    await F("b2-prescrever", async () => { await aba("Treinos"); await f.clicar(botao("Prescrever", q(".gr-subtabs"))); await f.esperar(q(".prescription-fields select")); return todas("prescrever", ".sequence-prescription"); });
    await F("b3-demais-abas", async () => { const r = []; for (const a of ["Acompanhamento", "Conquistas", "Avatares", "Alunos", "Treinadores"]) { await aba(a); r.push(...await todas(a, ".gr-trainer-main")); } await aba("Alunos"); await f.clicar(botao("+ Novo aluno")); await f.esperar(q(".practitioner-form")); r.push(...await todas("novo aluno", ".practitioner-form")); await f.clicar(botao("Cancelar", q(".practitioner-form"))); return r; });
    await F("b4-aluno", async () => { await f.ir(`${base}aluno/${id}`); await pin(PIN_ALUNO); await f.esperar(q(".profile-tabs"), 60000); await espera(1500); if (await f.ev(`!!${q(".achievement-notification-dialog footer button.primary")}`)) await f.clicar(q(".achievement-notification-dialog footer button.primary")); const r = []; for (const t of ["profile", "history", "achievements"]) { await f.clicar(q(`.profile-tabs button[data-tab=${t}]`)); await espera(400); r.push(...await todas(`aluno ${t}`, ".quest-panel")); } return r; });
    await F("b5-novo-treino", async () => { await f.ir(`${base}treinador/treinos/novo?perfil=administrador`); await f.esperar(`${q(".keypad")}||${q(".grimoire-form")}`, 60000); if (await f.ev(`!!${q(".keypad")}`)) await pin(PIN_ADMIN); await f.esperar(q(".grimoire-form"), 60000); if (!(await f.ev(`!!${q(".builder-exercise-row")}`))) await f.clicar(botao("+ Adicionar exercício ao bloco")); return todas("novo treino", ".grimoire-form"); });
    await F("b-resumo", async () => { assert.deepEqual(listas.filter((l) => l.abriu === false || l.escolheu === false), []); assert.ok(listas.length > 15, `só ${listas.length}`); return { listas: listas.length, abriram: listas.filter((l) => l.abriu).length, escolheram: listas.filter((l) => l.escolheu).length, umaOpcaoSo: listas.filter((l) => l.escolheu === null).length, desativadas: listas.filter((l) => l.abriu === null).length }; });
  } finally { await R.salvar(); await f?.fechar(); mouse?.fechar(); await navs.chrome.b.close().catch(() => {}); await app.stop(); await nuvem.parar(); }
  assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => l.fluxo), []);
});
