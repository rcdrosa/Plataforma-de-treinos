// Planeta Terrinha nos testes de navegador: os passos dentro do jogo (dado, levar o personagem às paradas pelo atalho
// de desenvolvimento window.__terraKids e resolvê-las). Espera CONDIÇÕES (waitFor), nunca pausa fixa.
import { LUGARES_REAIS, PROFESSOR_TERRA } from "../../src/funcionalidades/kids/config/temporada-1.mjs";

export function ajudasDoJogo(b) {
  const js = (v) => JSON.stringify(v);
  const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
  const clicar = (sel) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});if(!el||el.disabled)return false;el.click();return true})()`);
  const tecla = (k) => b.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${js(k)},bubbles:true}))`);
  /** Clica até a condição valer (os botões das paradas ignoram um segundo clique por 400 ms). */
  async function clicarAte(sel, condicao, tentativas = 20) {
    for (let i = 0; i < tentativas; i += 1) {
      await b.waitFor(existe(sel), 30000);
      await clicar(sel);
      try { await b.waitFor(condicao, 1000); return; } catch { /* clique ignorado pela trava: tenta de novo */ }
    }
    throw Error(`o clique em ${sel} não levou a ${condicao}`);
  }
  const jogoGuardado = () => b.evaluate("JSON.parse(localStorage.getItem('terra-kids-jogo-v1')||'null')");
  const sessaoDe = async (nome) => (await jogoGuardado())?.abas.find((s) => s.praticante.nome === nome);

  async function rolarDado() {
    await b.waitFor(existe("[data-kids=rolar]:not([disabled])"), 30000);
    await clicar("[data-kids=rolar]");
    await b.waitFor(existe("[data-kids=ok-dado]"), 30000);
    const missao = await b.evaluate("(()=>{const m=document.querySelector('[data-kids=missao]');return {baus:Number(m.dataset.baus),monstros:Number(m.dataset.monstros)}})()");
    await clicar("[data-kids=ok-dado]");
    await esperarMapa();
    return missao;
  }
  const esperarMapa = () => b.waitFor(`${existe("[data-kids=mapa]")}&&window.__terraKids!==undefined&&window.__terraKids.cena!==null&&window.__terraKids.iris===1`, 60000);
  const irPara = (cena, x, y) => b.evaluate(`window.__terraKids.irPara(${js(cena)},${x},${y})`);

  /** Leva o personagem à parada e a resolve de ponta a ponta. */
  async function resolverParada(p) {
    await irPara(p.bioma, p.x, p.y);
    await b.waitFor(existe("[data-kids=area-zoom]"), 30000);
    if (p.tipo === "bau") {
      await b.waitFor(existe("[data-kids=painel-bau]"), 30000);
      const senha = LUGARES_REAIS.find((l) => l.id === p.lugarReal).senha;
      for (const t of senha) await clicar(`[data-tecla=${js(t)}]`);
      await b.waitFor(`document.querySelector('[data-kids=visor]').textContent===${js(senha)}`);
      await clicar("[data-tecla=OK]");
      await b.waitFor(existe("[data-kids=texto-exercicio]"));
      await clicarAte("[data-kids=acabei]", "document.querySelector('[data-kids=area-zoom]')===null");
    } else if (p.tipo === "monstro") {
      await b.waitFor(existe("[data-kids=texto-exercicio]"), 30000);
      await clicarAte("[data-kids=acabei]", existe("[data-kids=ppt]"));
      for (let rodada = 0; rodada < 40; rodada += 1) {
        await b.waitFor(`${existe("[data-kids=ppt]")}||${existe("[data-kids=tarefinha]")}||${existe("[data-kids=fim-monstro]")}`, 30000);
        if (await b.evaluate(existe("[data-kids=fim-monstro]"))) break;
        if (await b.evaluate(existe("[data-kids=tarefinha]"))) { await clicarAte("[data-kids=fiz]", `!(${existe("[data-kids=tarefinha]")})`); continue; }
        await tecla("1");
        await b.waitFor(existe("[data-kids=resultado-jogada]"), 10000);
        await b.waitFor(`!(${existe("[data-kids=resultado-jogada]")})`, 10000);
      }
      await clicarAte("[data-kids=continuar]", "document.querySelector('[data-kids=area-zoom]')===null");
    } else {
      await b.waitFor(existe("[data-kids=figurinha]"), 30000);
      await clicarAte("[data-kids=fechar-figurinha]", "document.querySelector('[data-kids=area-zoom]')===null");
    }
  }
  /** Todas as paradas e a conversa com o Professor Terrinha, até a conclusão gravada. */
  async function jogarAteOFim(nome) {
    const s = await sessaoDe(nome);
    for (const p of s.missao.paradas) if (!s.estados[p.id]?.feita) await resolverParada(p);
    await b.waitFor(existe("[data-kids=volte-vila]"), 30000);
    await irPara(PROFESSOR_TERRA.cena, PROFESSOR_TERRA.x, PROFESSOR_TERRA.y);
    await b.waitFor(`document.querySelector('[data-kids=estado-salvo]')?.dataset.estado==='salvo'`, 30000);
  }
  return { js, existe, clicar, clicarAte, tecla, jogoGuardado, sessaoDe, rolarDado, esperarMapa, irPara, resolverParada, jogarAteOFim };
}
