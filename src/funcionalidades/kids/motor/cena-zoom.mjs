// Jogo Kids: a área de zoom de uma parada (canvas 1920 x 1080). Portado de ruinas-referencia.html: o personagem
// entra pela trilha, a câmera aproxima, o baú ou o monstro aparece com tremida, e a maldição escurece a cena
// (cross-fade para a imagem amaldiçoada, olhos no escuro, névoa roxa). Sem os chips de efeito e sem a trivia.
// Sem a arte de zoom do lugar, o fundo é um recorte ampliado do cenário em volta da parada (feito por quem chama).
import { desenharBau, desenharFigurinha, desenharMonstro, desenharPersonagem, desenharQuadro } from "./desenhos.mjs";
import { ALTURA_MONSTRO, QUADROS, quadroDoMonstroNaCena } from "./sprites.mjs";

const LARGURA = 1920, ALTURA = 1080;
const rnd = (a, b) => a + Math.random() * (b - a);
const CAMINHO_PADRAO = [[2060, 880], [1760, 830], [1420, 800], [1130, 770]];
const EVENTO_PADRAO = [820, 700];
const EYES = [[132, 71], [1768, 1010], [330, 610], [1650, 650], [430, 310], [1580, 340], [310, 850], [1690, 890], [790, 270], [1330, 260]];
const DIRECAO = { S: 0, N: 1, E: 2, W: 3, SE: 4, SW: 5, NE: 6, NW: 7 };
const CORES_FOLHAS = {
  floresta: ["#6fbf3a", "#c9d840", "#f2a8c8", "#e8b84a", "#4a9a3a"],
  gelo: ["#ffffff", "#e8f4ff", "#d6ecff", "#ffffff", "#cfe6ff"],
  deserto: ["#e8c47a", "#d8a85a", "#f0d8a0", "#c8904a", "#e0b070"],
  pantano: ["#5f8f3a", "#7aa04a", "#9ab85a", "#4a6a2a", "#6a8a3a"],
};

function dirOf(dx, dy) {
  const a = Math.atan2(dy, dx) * 180 / Math.PI;
  if (a > -22.5 && a <= 22.5) return "E"; if (a > 22.5 && a <= 67.5) return "SE"; if (a > 67.5 && a <= 112.5) return "S";
  if (a > 112.5 && a <= 157.5) return "SW"; if (a > 157.5 || a <= -157.5) return "W"; if (a > -157.5 && a <= -112.5) return "NW";
  if (a > -112.5 && a <= -67.5) return "N"; return "NE";
}

/**
 * `fundo`/`fundoMaldito`: imagens ou canvases 1920x1080 (ou proporcionais). `parada`: { tipo, bioma }.
 * `cena`: { caminho, evento } do lugar (opcional). `atlas`: personagem. `artes`: { bau, bauAberto, monstro, figurinha,
 * monstroBase, monstroDerrotado } (as duas últimas: tiras do pacote v3; sem elas, o monstro provisório).
 * A maldição entra e sai em ~1 s (cross-fade linear). O canvas recebe data-monstro="<tira>:<quadro>" e
 * data-maldicao (0 a 1), para os testes.
 * `jaChegou`: reabrindo a parada (troca de aba): começa com o personagem parado e o evento já na tela.
 * `aoPronto()`: chamado uma vez quando a chegada termina (hora de mostrar a charada ou o exercício).
 */
export function criarCenaZoom({ canvas, fundo, fundoMaldito, parada, cena, atlas, artes, jaChegou, aoPronto }) {
  canvas.width = LARGURA; canvas.height = ALTURA;
  const g = canvas.getContext("2d");
  const caminho = cena?.caminho || CAMINHO_PADRAO;
  const ev = cena?.evento || EVENTO_PADRAO;
  const cores = CORES_FOLHAS[parada.bioma] || CORES_FOLHAS.floresta;
  const S = { t: jaChegou ? 9 : 0, fase: jaChegou ? "pronto" : "entra", seg: 0, pos: jaChegou ? caminho[caminho.length - 1].slice() : caminho[0].slice(), dir: jaChegou ? "W" : "SW", ft: 0, evt: jaChegou ? 3 : 0 };
  const estado = { amaldicoado: false, bauAberto: false, monstro: "presente", tFim: 0 };
  let curse = 0, ultimaMarca = "", shake = 0, raf = 0, ultimo = performance.now(), avisou = Boolean(jaChegou), vivo = true, bauBrilho = 0;
  const leaves = [], flies = [], dust = [];
  for (let i = 0; i < 46; i++) leaves.push({ x: rnd(0, 1920), y: rnd(-200, 1080), v: rnd(40, 110), ph: rnd(0, 6.28), sz: rnd(10, 22), c: cores[i % 5], near: i % 4 === 0, r: rnd(0, 6.28), rv: rnd(-2, 2) });
  for (let i = 0; i < 26; i++) flies.push({ x: rnd(100, 1800), y: rnd(300, 950), ph: rnd(0, 6.28), sp: rnd(0.2, 0.6), a: rnd(30, 90) });
  for (let i = 0; i < 70; i++) dust.push({ x: rnd(0, 1920), y: rnd(0, 1080), v: rnd(3, 12), ph: rnd(0, 6.28), r: rnd(1, 2.6) });
  const temVagalume = parada.bioma === "floresta" || parada.bioma === "pantano";

  function cam() {
    const t = S.t; let z, cx, cy, rot = 0, ox = 0;
    const e = Math.min(1, t / 6.5), k = 1 - Math.pow(1 - e, 3);
    z = 1.1 + (1.3 - 1.1) * k; cx = 960 + (1010 - 960) * k; cy = 520 + (650 - 520) * k;
    rot = Math.sin(t * 0.35) * 0.022; ox = Math.sin(t * 0.25) * 30; z *= 1.03;
    if (shake > 0) { ox += rnd(-1, 1) * shake * 28; cy += rnd(-1, 1) * shake * 20; rot += rnd(-1, 1) * shake * 0.01; }
    const hw = 960 / z * 1.06, hh = 540 / z * 1.06; cx = Math.max(hw + 30, Math.min(1920 - hw - 30, cx)); cy = Math.max(hh, Math.min(1080 - hh, cy));
    return { z, cx: cx + ox, cy, rot };
  }
  function drawBg1(bg, t) {
    const w = bg.naturalWidth || bg.width, h = bg.naturalHeight || bg.height;
    const N = 45, hs = 1080 / N, sw = Math.sin(t * 0.4) * 20;
    for (let i = 0; i < N; i++) { const y = i * hs, d = 0.15 + 0.85 * (y / 1080); const dx = sw * (d - 0.55) * 1.6; const k = h / 1080; g.drawImage(bg, 0, y * k, w, (hs + 1) * k, dx, y, 1920, hs + 1); }
  }
  function drawBg(t) {
    if (fundo) drawBg1(fundo, t);
    if (fundoMaldito && curse > 0.01) { g.save(); g.globalAlpha = Math.min(1, curse * 1.05); drawBg1(fundoMaldito, t); g.restore(); }
  }
  function drawFog(t) {
    if (curse < 0.02) return; g.save();
    for (let i = 0; i < 7; i++) {
      const x = ((i * 330 + t * (12 + i * 3)) % 2400) - 240, y = 620 + Math.sin(t * 0.3 + i) * 60 + (i % 3) * 110, r = 380;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(170,150,230,${0.42 * curse * 0.45})`); gr.addColorStop(1, "rgba(190,170,225,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    g.restore();
  }
  function drawEyes(t) {
    if (curse < 0.3) return; g.save(); g.globalCompositeOperation = "lighter";
    EYES.forEach((p, i) => {
      const bl = Math.sin(t * (0.7 + i * 0.13) + i * 2.1); const a = Math.max(0, Math.min(1, (curse - 0.3) * 1.4)) * (bl > 0.92 ? 0 : 0.9); if (a <= 0) return;
      const col = i % 2 ? "255,60,40" : "255,210,60";
      for (const dx of [-14, 14]) { const gr = g.createRadialGradient(p[0] + dx, p[1], 0, p[0] + dx, p[1], 16); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(p[0] + dx - 18, p[1] - 18, 36, 36); }
    });
    g.restore();
  }
  function cursedOverlay() {
    if (curse < 0.02) return; const K = 0.3;
    g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = `rgba(105,60,170,${0.75 * curse * K})`; g.fillRect(0, 0, 1920, 1080);
    g.globalCompositeOperation = "source-over"; g.fillStyle = `rgba(8,30,40,${0.38 * curse * K})`; g.fillRect(0, 0, 1920, 1080);
    const gr = g.createRadialGradient(960, 540, 200, 960, 540, 1100); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(10,0,25,${0.7 * curse * K})`); g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080); g.restore();
  }
  function particles(dt, t) {
    const alvo = estado.amaldicoado ? 1 : 0; // ~1 s de uma imagem para a outra
    curse = alvo > curse ? Math.min(alvo, curse + dt) : Math.max(alvo, curse - dt);
    leaves.forEach((l) => { l.y += l.v * (l.near ? 1.8 : 1) * dt; l.x += Math.sin(t * 1.3 + l.ph) * 40 * dt + 12 * dt; l.r += l.rv * dt; if (l.y > 1120) { l.y = -30; l.x = rnd(0, 1920); } if (l.x > 1980) l.x = -40; });
    dust.forEach((d) => { d.y -= d.v * dt; d.x += Math.sin(t * 0.5 + d.ph) * 8 * dt; if (d.y < -10) { d.y = 1090; d.x = rnd(0, 1920); } });
  }
  function drawLeaf(l) {
    g.save(); g.translate(l.x, l.y); g.rotate(l.r); const k = l.near ? 1.9 : 1; g.scale(k * Math.cos(l.r * 0.7 + 0.4) * 0.5 + k * 0.6, k);
    g.fillStyle = curse > 0.5 ? (l.near ? "#2a1a44" : "#3b2a5c") : l.c; g.beginPath(); g.ellipse(0, 0, l.sz, l.sz * 0.5, 0, 0, 7); g.fill();
    g.strokeStyle = "#0003"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-l.sz, 0); g.lineTo(l.sz, 0); g.stroke(); g.restore();
  }
  function lights(t) {
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const x = 300 + i * 330 + Math.sin(t * 0.3 + i) * 40, a = 0.05 + 0.04 * Math.sin(t * 0.7 + i * 1.7);
      const gr = g.createLinearGradient(x, 0, x + 420, 1000); gr.addColorStop(0, `rgba(${255 - 110 * curse | 0},${240 - 120 * curse | 0},${170 + 60 * curse | 0},${a * 2 * (1 - 0.55 * curse)})`); gr.addColorStop(1, "rgba(200,200,255,0)");
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 110, 0); g.lineTo(x + 560, 1000); g.lineTo(x + 330, 1000); g.closePath(); g.fill();
    }
    g.restore();
    if (temVagalume) {
      g.save(); g.globalCompositeOperation = "lighter";
      flies.forEach((f) => { const x = f.x + Math.sin(t * f.sp + f.ph) * f.a, y = f.y + Math.cos(t * f.sp * 1.3 + f.ph) * f.a * 0.6, p = 0.5 + 0.5 * Math.sin(t * 2 + f.ph); const gr = g.createRadialGradient(x, y, 0, x, y, 22); gr.addColorStop(0, `rgba(${255 - 150 * curse | 0},255,${150 + 40 * curse | 0},${0.9 * p})`); gr.addColorStop(1, "rgba(120,255,180,0)"); g.fillStyle = gr; g.fillRect(x - 24, y - 24, 48, 48); });
      g.restore();
    }
    g.fillStyle = "rgba(255,250,210,.45)"; dust.forEach((d) => { g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); });
  }
  function step(dt) {
    if (S.fase === "entra") {
      const A = S.pos, B = caminho[S.seg + 1]; const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy), v = 330 * dt;
      S.dir = dirOf(dx, dy); S.ft += dt * 10;
      if (d <= v) { S.pos = B.slice(); S.seg += 1; if (S.seg >= caminho.length - 1) { S.fase = "evento"; S.evt = 0; } }
      else S.pos = [A[0] + dx / d * v, A[1] + dy / d * v];
    } else if (S.fase === "evento") {
      const p = S.evt; S.evt += dt; S.dir = "W";
      if (parada.tipo === "monstro" && p < 0.05 && S.evt >= 0.05) shake = 1;
      if (parada.tipo === "monstro" && p < 0.9 && S.evt >= 0.9) shake = 0.6;
      if (S.evt > 2.6) { S.fase = "pronto"; }
    }
    if (S.fase === "pronto" && !avisou) { avisou = true; aoPronto?.(); }
    if (estado.monstro !== "presente") estado.tFim += dt;
    if (estado.bauAberto) bauBrilho = Math.min(1, bauBrilho + dt / 0.8);
  }
  function render() {
    const [ux, uy] = S.pos, andando = S.fase === "entra";
    const itens = [];
    if (S.fase !== "entra") {
      const e = Math.min(1, S.evt / 0.6);
      if (parada.tipo === "bau") itens.push([ev[1], () => desenharBau(g, ev[0], ev[1], estado.bauAberto, bauBrilho, artes?.bau, artes?.bauAberto)]);
      else if (parada.tipo === "figurinha") itens.push([ev[1], () => { g.globalAlpha = e; desenharFigurinha(g, ev[0], ev[1], S.t, artes?.figurinha); g.globalAlpha = 1; }]);
      else {
        let alpha = e, dx = 0;
        if (estado.monstro === "derrotado") alpha = Math.max(0, 1 - Math.max(0, estado.tFim - 1.2) / 0.8);
        if (estado.monstro === "foi-embora") { dx = -estado.tFim * 420; alpha = Math.max(0, 1 - estado.tFim / 1.6); }
        const base = artes?.monstroBase, derrota = artes?.monstroDerrotado;
        if (base) {
          const q = quadroDoMonstroNaCena(estado.monstro, estado.monstro === "presente" ? S.evt : estado.tFim, parada.bioma);
          const img = q.tira === "derrotado" && derrota ? derrota : base;
          const quadro = q.tira === "derrotado" && !derrota ? 5 : q.quadro; // sem a tira "derrotado": a versão fofa da base
          marcar(`${img === derrota ? "derrotado" : "base"}:${quadro}`);
          const a = (estado.monstro === "presente" ? e : 1) * q.alpha;
          if (a > 0) itens.push([ev[1], () => {
            g.save(); g.globalAlpha = a; g.fillStyle = "#0004"; g.beginPath(); g.ellipse(ev[0] + dx, ev[1] + 6, 120, 24, 0, 0, 7); g.fill(); g.restore();
            desenharQuadro(g, img, QUADROS.monstro_base, quadro, ev[0] + dx, ev[1] + 12 + (1 - e) * -60, ALTURA_MONSTRO, a);
            if (q.poeira > 0) poeira(ev[0], ev[1], q.poeira, estado.tFim);
          }]);
        } else if (alpha > 0) itens.push([ev[1], () => { marcar("provisorio"); g.globalAlpha = alpha; desenharMonstro(g, ev[0] + dx, ev[1] + (1 - e) * -60, S.t, parada.bioma, estado.monstro === "derrotado" ? "derrotado" : "presente", artes?.monstro); g.globalAlpha = 1; }]);
      }
    }
    itens.push([uy, () => desenharPersonagem(g, atlas, ux, uy, 300 / 29.7, DIRECAO[S.dir], andando ? Math.floor(S.ft) % 6 : 0, null)]);
    itens.sort((a, b) => a[0] - b[0]).forEach((i) => i[1]());
  }
  function marcar(m) { if (m !== ultimaMarca) { ultimaMarca = m; canvas.dataset.monstro = m; } }
  /** Nuvem de areia desenhada por código (o deserto não tem os quadros da transformação). */
  function poeira(x, y, forca, t) {
    g.save();
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + t * 1.5, r = 60 + (i % 5) * 28 + t * 40;
      const px = x + Math.cos(a) * r * 1.4, py = y - 120 + Math.sin(a) * r * 0.6, rr = 50 + (i % 3) * 22;
      const gr = g.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, `rgba(226,190,120,${0.55 * forca})`); gr.addColorStop(1, "rgba(226,190,120,0)");
      g.fillStyle = gr; g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    g.restore();
  }
  function quadro(agora) {
    if (!vivo) return;
    raf = requestAnimationFrame(quadro);
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    S.t += dt; step(dt);
    const t = S.t;
    particles(dt, t); if (shake > 0) shake = Math.max(0, shake - dt * 1.8);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1920, 1080); g.fillStyle = "#0b1409"; g.fillRect(0, 0, 1920, 1080);
    g.save();
    const c = cam(); g.translate(960, 540); g.rotate(c.rot); g.scale(c.z, c.z); g.translate(-c.cx, -c.cy);
    drawBg(t);
    leaves.filter((l) => !l.near).forEach(drawLeaf);
    render();
    drawEyes(t); drawFog(t); lights(t);
    leaves.filter((l) => l.near).forEach(drawLeaf);
    g.restore();
    cursedOverlay();
    const m = curse.toFixed(2); if (canvas.dataset.maldicao !== m) canvas.dataset.maldicao = m;
    const gr = g.createRadialGradient(960, 540, 300, 960, 540, 1150); gr.addColorStop(0, "rgba(255,200,120,0)"); gr.addColorStop(1, "rgba(20,10,0,.55)"); g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080);
    g.fillStyle = "rgba(255,170,60,.06)"; g.fillRect(0, 0, 1920, 1080);
  }
  raf = requestAnimationFrame(quadro);
  return {
    /** { amaldicoado, bauAberto, monstro: "presente" | "derrotado" | "foi-embora" } */
    definir(m) {
      if (m.bauAberto && !estado.bauAberto) shake = 0.45;
      if (m.monstro && m.monstro !== estado.monstro) { estado.tFim = 0; if (m.monstro === "derrotado") shake = 0.5; }
      Object.assign(estado, m);
    },
    get fase() { return S.fase; },
    destruir() { vivo = false; cancelAnimationFrame(raf); },
  };
}

/** Versão amaldiçoada provisória de uma arte de zoom que não tem o arquivo _maldito: escura e arroxeada. */
export function versaoMaldita(fonte) {
  const w = fonte.naturalWidth || fonte.width, h = fonte.naturalHeight || fonte.height;
  const c = document.createElement("canvas"); c.width = LARGURA; c.height = Math.round(LARGURA * h / w);
  const g = c.getContext("2d"); g.filter = "brightness(0.62) saturate(0.65) contrast(1.08)";
  g.drawImage(fonte, 0, 0, c.width, c.height); g.filter = "none";
  g.globalCompositeOperation = "multiply"; g.fillStyle = "rgba(120,70,190,0.85)"; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Fundo provisório: recorte ampliado do cenário em volta da parada (x, y em px do cenário 1672x941).
 * `maldito`: o mesmo recorte escuro e arroxeado.
 */
export function recorteDoCenario(cenario, x, y, maldito = false) {
  const W = 1672, H = 941, rw = 320, rh = 180;
  const ss = (cenario.naturalWidth || cenario.width) / W;
  const sx = Math.max(0, Math.min(W - rw, x - rw / 2)), sy = Math.max(0, Math.min(H - rh, y - rh * 0.62));
  const c = document.createElement("canvas"); c.width = LARGURA; c.height = ALTURA;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  if (maldito) g.filter = "brightness(0.62) saturate(0.65) contrast(1.08)";
  g.drawImage(cenario, sx * ss, sy * ss, rw * ss, rh * ss, 0, 0, LARGURA, ALTURA);
  g.filter = "none";
  if (maldito) { g.globalCompositeOperation = "multiply"; g.fillStyle = "rgba(120,70,190,0.85)"; g.fillRect(0, 0, LARGURA, ALTURA); g.globalCompositeOperation = "source-over"; }
  return c;
}
