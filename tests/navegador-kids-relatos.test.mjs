// Relatos de 21/12/2026 (R1 e R2, Vinicius, Chrome no Windows): erro no console «Failed to execute createRadialGradient
// on CanvasRenderingContext2D: The provided double value is non-finite» e névoa do canto inferior esquerdo da Vila.
// Causa achada: o primeiro quadro depois de (re)começar o mapa pode ter intervalo NEGATIVO (o horário que o navegador
// passa ao requestAnimationFrame é o do começo do quadro, que pode ser anterior ao performance.now() lido em
// continuar()). A fumaça das chaminés somava esse intervalo à idade da partícula recém-nascida e fazia
// Math.pow(idade negativa, 0.8) = NaN no raio do gradiente.
// Em Chrome de verdade (canvas de verdade), com os arquivos FALSOS (tests/helpers/kids-arquivos-falsos.mjs).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = process.env.TERRA_KIDS_ARQUIVOS_REAIS || pastaFalsa; // arte de verdade só para as capturas (fora do git)
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-relatos-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const js = (v) => JSON.stringify(v);
const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
const planeta = ajudasDoPlaneta({ evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) });
const CODIGO = { a: ["KeyA", 65], d: ["KeyD", 68] };
const teclaReal = (tipo, k) => b.send("Input.dispatchKeyEvent", { type: tipo, key: k, code: CODIGO[k][0], windowsVirtualKeyCode: CODIGO[k][1], ...(tipo === "keyDown" ? { text: k } : {}) });

/** Guarda na página os erros não tratados e os console.error (com a pilha), desde antes de o jogo abrir. */
const VIGIA = "window.__erros=[];window.__consoleErros=[];window.addEventListener('error',(e)=>window.__erros.push(String(e.error&&e.error.stack||e.message)));"
  + "{const ce=console.error.bind(console);console.error=(...a)=>{window.__consoleErros.push(a.map((x)=>String(x&&x.stack||x)).join(' '));ce(...a);};}";

/** Da administração até o mapa da Vila (uma criança, PIN 0000, treino de teste na fila). `antes`: roda antes do dado. */
async function noMapa(nome, antes = "") {
  await b.navigate(`${appUrl}?limpar#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}?${nome}#kids`);
  await b.evaluate(VIGIA);
  await planeta.pin();
  await planeta.criancaComTreino(nome);
  await planeta.jogar([[nome, "unicornio-azul"]]);
  await b.waitFor(existe("[data-kids=rolar]:not([disabled])"), 30000);
  await b.evaluate("document.querySelector('[data-kids=rolar]').click()");
  await b.waitFor(existe("[data-kids=ok-dado]"), 30000);
  if (antes) await b.evaluate(antes);
  await b.evaluate("document.querySelector('[data-kids=ok-dado]').click()");
  await b.waitFor(`${existe("[data-kids=mapa]")}&&window.__terraKids!==undefined&&window.__terraKids.cena==='vila'&&window.__terraKids.iris===1`, 60000);
}

test("R1/R2: efeitos da Vila no canvas de verdade, primeiro quadro com intervalo negativo perto de uma chaminé: desenha sem erro", async () => {
  await b.navigate(`${appUrl}?efeitos#kids`);
  await b.evaluate(VIGIA);
  const pilha = await b.evaluate(`(async()=>{
    const {criarEfeitosVila}=await import('/src/funcionalidades/kids/motor/efeitos-vila.mjs');
    const base=document.createElement('canvas');base.width=1672;base.height=941;const bg=base.getContext('2d');bg.fillStyle='#609f5a';bg.fillRect(0,0,1672,941);
    const img=new Image();img.src=base.toDataURL();await img.decode();
    const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const ctx=cv.getContext('2d');
    // a vista do começo do jogo (personagem em 836, 620; tela 1920 x 1080; zoom 3): a chaminé de 1127, 541 aparece
    const sc=3,ox=Math.round(-(836*sc-960)),oy=Math.round(-(610*sc-540));
    const ef=criarEfeitosVila(img,null);
    try{let t=100;ef.desenhar(ctx,cv,ox,oy,sc,t,-0.016,836,620);for(let i=0;i<30;i++){t+=0.016;ef.desenhar(ctx,cv,ox,oy,sc,t,0.016,836,620);}return null}
    catch(e){return String(e.stack)}
  })()`);
  assert.equal(pilha, null, `o quadro lançou erro:\n${pilha}`);
  // e não foi só engolido pela proteção dos efeitos: nenhum efeito falhou (a causa do NaN foi corrigida)
  const avisos = await b.evaluate("window.__consoleErros");
  assert.deepEqual(avisos, [], `avisos de efeito que falhou:\n${avisos.join("\n")}`);
});

test("R1/R2: no jogo (1920 x 1080), com o horário do primeiro quadro anterior ao performance.now() de continuar(): nenhum erro no console", async () => {
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  try {
    // simula o que o Chrome faz quando a página está ocupada: o quadro começa (e ganha o horário) antes de o motor
    // ler performance.now() em continuar(). O relógio da página fica 1 s adiantado em relação ao horário dos quadros,
    // para que o primeiro quadro tenha SEMPRE intervalo negativo (com 50 ms, um primeiro quadro demorado já não tinha)
    await noMapa("Lia", "{const o=performance.now.bind(performance);performance.now=()=>o()+1000;}");
    await b.evaluate("window.__terraKids.irPara('vila',836,600)"); // trecho reto: 60 px livres para cada lado
    await b.waitFor("window.__terraKids.posicao.x===836&&window.__terraKids.posicao.y===600", 10000);
    // deixa desenhar uns quadros e anda um pouco (o laço continua vivo)
    const x0 = (await b.evaluate("window.__terraKids.posicao")).x;
    await teclaReal("keyDown", "d");
    try { await b.waitFor(`window.__terraKids.posicao.x>${x0 + 10}`, 10000); }
    catch (e) {
      const estado = await b.evaluate("JSON.stringify({pos:window.__terraKids.posicao,iris:window.__terraKids.iris,modal:(document.querySelector('[aria-modal=\"true\"]')||{}).textContent,foco:document.activeElement&&document.activeElement.tagName,erros:window.__erros.length,primeiro:window.__erros[0]})");
      throw Error(`${e.message}\nestado: ${estado}`);
    } finally { await teclaReal("keyUp", "d"); }
    const erros = await b.evaluate("window.__erros");
    assert.deepEqual(erros, [], `erros no console:\n${erros.join("\n")}`);
    const avisos = (await b.evaluate("window.__consoleErros")).filter((m) => /jogo kids|non-finite/.test(m));
    assert.deepEqual(avisos, [], `efeitos que falharam (pulados pela proteção):\n${avisos.join("\n")}`);
  } finally {
    await b.send("Emulation.clearDeviceMetricsOverride");
  }
});

// Só com TERRA_CAPTURAS=<pasta> (e TERRA_CAPTURA_NOME=<arquivo.png>): a Vila em 1920 x 1080, com o relógio adiantado
// como no teste acima, depois de passar pelos caminhos do canto inferior esquerdo. Sem asserções: é a foto da tela.
test("captura: canto inferior esquerdo da Vila (só com TERRA_CAPTURAS)", { skip: !process.env.TERRA_CAPTURAS }, async () => {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const path = await import("node:path");
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  try {
    await noMapa("Caio", "{const o=performance.now.bind(performance);performance.now=()=>o()+1000;}");
    for (const [x, y] of [[420, 700], [440, 760], [480, 800], [560, 840], [620, 860], [480, 800], [360, 760]]) {
      await b.evaluate(`window.__terraKids.irPara('vila',${x},${y})`);
      await new Promise((r) => setTimeout(r, 700));
    }
    await b.waitFor("window.__terraKids.iris===1", 10000);
    await new Promise((r) => setTimeout(r, 500));
    const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await mkdir(process.env.TERRA_CAPTURAS, { recursive: true });
    await writeFile(path.join(process.env.TERRA_CAPTURAS, process.env.TERRA_CAPTURA_NOME || "vila-canto.png"), Buffer.from(data, "base64"));
  } finally {
    await b.send("Emulation.clearDeviceMetricsOverride");
  }
});

test("um efeito de desenho que falha não para o resto do quadro: o que vem depois dos efeitos (minimapa) continua desenhado, o personagem anda, o erro aparece no console uma vez por efeito; e a Vila aparece SEM névoa (C3)", async () => {
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  try {
    // falha artificial: todo gradiente pedido pelos efeitos da Vila lança erro (os outros desenhos seguem normais)
    await noMapa("Bia", "{const og=CanvasRenderingContext2D.prototype.createRadialGradient;CanvasRenderingContext2D.prototype.createRadialGradient=function(...a){if(/efeitos-vila/.test(new Error().stack))throw new TypeError('falha de teste num efeito');return og.apply(this,a)};}");
    await b.evaluate("window.__terraKids.irPara('vila',1127,600)"); // ao lado da chaminé de 1127, 541 (fumaça na tela)
    await b.waitFor("window.__terraKids.nevoaEm('vila',1127,600)===255&&window.__terraKids.iris===1", 15000);
    // C3 (M-20261230-02): a Vila não tem névoa na tela. Os pixels bem dentro da parte que o estado da névoa ainda marca
    // como coberta mostram o CENÁRIO (o falso é verde 96,160,90), não a cor das nuvens; o estado da névoa não muda.
    const amostra = await b.evaluate(`(()=>{
      const c=document.querySelector('.kj-canvas'),g=c.getContext('2d'),k=window.__terraKids,cores=[];
      for(let py=10;py<c.height-10;py+=Math.round(c.height/14))for(let px=10;px<c.width-10;px+=Math.round(c.width/18)){
        if(px>c.width*0.5&&py<c.height*0.5)continue;
        const p=k.pontoDaTela(px,py); if(p.x<0||p.y<0||p.x>1672||p.y>941)continue;
        let fundo=true; for(const dx of [-24,0,24])for(const dy of [-24,0,24])if(k.nevoaEm('vila',Math.min(1671,Math.max(0,p.x+dx)),Math.min(940,Math.max(0,p.y+dy)))!==0)fundo=false;
        if(!fundo)continue; const d=g.getImageData(px,py,1,1).data; cores.push([d[0],d[1],d[2]]);
      } return cores; })()`);
    assert.ok(amostra.length >= 5, `achou ${amostra.length} pixels onde o estado da névoa diz «coberto»`);
    const nuvem = amostra.filter(([r, g, bl]) => r >= 200 && g >= 210 && bl >= 238);
    assert.equal(nuvem.length, 0, `Vila sem névoa: nenhum pixel com a cor das nuvens (cores: ${JSON.stringify(amostra.slice(0, 6))})`);
    assert.equal(await b.evaluate("window.__terraKids.nevoaNaTela"), false, "o motor não desenhou a névoa na Vila");
    assert.equal(await b.evaluate("window.__terraKids.nevoaEm('vila',60,880)"), 0, "o estado da névoa (gravado) continua como era: canto não visitado coberto");
    // o minimapa é desenhado DEPOIS dos efeitos que falham, a cada quadro: a Vila aparece nele aberta, sem a névoa por cima
    assert.equal(await b.evaluate("window.__terraKids.minimapa.vila"), "visitado", "minimapa desenhado depois dos efeitos; Vila aberta nele");
    await b.evaluate("window.__terraKids.irPara('vila',836,600)");
    await b.waitFor("window.__terraKids.posicao.x===836&&window.__terraKids.posicao.y===600", 10000);
    await teclaReal("keyDown", "a");
    try { await b.waitFor("window.__terraKids.posicao.x<826", 10000); }
    finally { await teclaReal("keyUp", "a"); }
    const registrados = (await b.evaluate("window.__consoleErros")).filter((m) => /falha de teste num efeito/.test(m));
    // dezenas de quadros já rodaram: o erro aparece, mas uma vez por efeito (são 7 efeitos na Vila), não a cada quadro
    assert.ok(registrados.length >= 1 && registrados.length <= 7, `o erro do efeito aparece no console uma vez por efeito (apareceu ${registrados.length})`);
  } finally {
    await b.send("Emulation.clearDeviceMetricsOverride");
  }
});
