// Jogo Kids: desenhos do jogo. O personagem usa o atlas (8 direções x 6 quadros de 160 px, como uni.png).
// Quando falta a arte (baú, monstro, Professor Terra, figurinha), estes desenhos PROVISÓRIOS entram no lugar,
// sem erro. A lista das artes que faltam está em docs/kids/ARTES.md.

const CELULA = 160, PE_Y = 150, ALTURA_ARTE = 29.7;

let tinta = null;
/** Desenha o personagem com os pés em (px, py) da tela; `sc` = px de tela por px do cenário. */
export function desenharPersonagem(ctx, atlas, px, py, sc, direcao, quadro, silhueta) {
  if (!atlas) return;
  const dw = ALTURA_ARTE * sc, sx = (quadro % 6) * CELULA, sy = (direcao % 8) * CELULA;
  if (!silhueta) { ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(px, py, dw * 0.2, dw * 0.07, 0, 0, 7); ctx.fill(); }
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  if (silhueta) {
    if (!tinta) { tinta = document.createElement("canvas"); tinta.width = tinta.height = CELULA; }
    const g = tinta.getContext("2d"); g.clearRect(0, 0, CELULA, CELULA); g.globalCompositeOperation = "source-over";
    g.drawImage(atlas, sx, sy, CELULA, CELULA, 0, 0, CELULA, CELULA);
    g.globalCompositeOperation = "source-in"; g.fillStyle = silhueta; g.fillRect(0, 0, CELULA, CELULA); g.globalCompositeOperation = "source-over";
    ctx.drawImage(tinta, 0, 0, CELULA, CELULA, px - dw / 2, py - PE_Y / CELULA * dw, dw, dw);
  } else ctx.drawImage(atlas, sx, sy, CELULA, CELULA, px - dw / 2, py - PE_Y / CELULA * dw, dw, dw);
  ctx.restore();
}

/** Personagem provisório: o uni.png com a cor girada (`matiz` em graus). Devolve um canvas do tamanho do atlas. */
export function atlasProvisorio(uni, matiz) {
  if (!uni) return null;
  if (!matiz) return uni;
  const c = document.createElement("canvas"); c.width = uni.naturalWidth || uni.width; c.height = uni.naturalHeight || uni.height;
  const g = c.getContext("2d"); g.filter = `hue-rotate(${matiz}deg) saturate(1.2)`; g.drawImage(uni, 0, 0); g.filter = "none";
  return c;
}

/** Marca de uma parada no mapa (brilho dourado pulsando). */
export function desenharMarcaParada(ctx, x, y, sc, t) {
  const p = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.save();
  const r = (7 + 3 * p) * sc;
  const gr = ctx.createRadialGradient(x, y - 4 * sc, 0, x, y - 4 * sc, r * 1.6);
  gr.addColorStop(0, `rgba(255,240,150,${0.55 + 0.3 * p})`); gr.addColorStop(1, "rgba(255,220,90,0)");
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y - 4 * sc, r * 1.6, 0, 7); ctx.fill();
  ctx.translate(x, y - (8 + 2 * p) * sc); ctx.rotate(t * 0.8);
  ctx.fillStyle = "#fff6c0"; ctx.strokeStyle = "#b07a10"; ctx.lineWidth = Math.max(1, sc * 0.5);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = (i % 2 ? 1.6 : 4.2) * sc; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** Professor Terra (pés em x, y da tela). Com `img` (professor_terra.png) usa a arte; senão, figura provisória. */
/**
 * O Professor Terrinha. `img`: professor_terra.png antigo (opcional). `tira`: { img, quadros, quadro } de uma tira do
 * pacote v3 (terrinha_*): desenhada com 32 px do cenário para um quadro de 480 px de altura (um pouco maior que o
 * personagem), pés no chão, sem o "!" (a tira já mostra que ele chama).
 */
export function desenharProfessor(ctx, x, y, sc, t, img, tira = null, { escala = 1, descerPx = 0 } = {}) {
  // C4: o desenho pode ficar maior (escala) e mais para baixo (descerPx, px do cenário); sem o ajuste, como antes
  y += descerPx * sc; const e = Number.isFinite(escala) && escala > 0 ? escala : 1;
  if (tira?.img) {
    const h = tira.img.naturalHeight || tira.img.height;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x, y, 8 * sc * e, 2.6 * sc * e, 0, 0, 7); ctx.fill();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    desenharQuadro(ctx, tira.img, tira.quadros, tira.quadro, x, y + 0.5 * sc, 32 * sc * e * (h / 480));
    ctx.restore();
    return;
  }
  const alt = 32 * sc * e;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x, y, 7 * sc * e, 2.4 * sc * e, 0, 0, 7); ctx.fill();
  if (img) {
    const w = alt * (img.naturalWidth / img.naturalHeight);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(img, x - w / 2, y - alt, w, alt);
  } else {
    const u = sc * e; // 1 px do cenário (vezes a escala do C4)
    ctx.fillStyle = "#2f7a3e"; ctx.beginPath(); ctx.moveTo(x - 7 * u, y); ctx.lineTo(x + 7 * u, y); ctx.lineTo(x + 4 * u, y - 18 * u); ctx.lineTo(x - 4 * u, y - 18 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e9c46a"; ctx.fillRect(x - 6 * u, y - 9 * u, 12 * u, 2 * u);
    ctx.fillStyle = "#f0c9a0"; ctx.beginPath(); ctx.arc(x, y - 22 * u, 4.5 * u, 0, 7); ctx.fill();
    ctx.fillStyle = "#f4f4f4"; ctx.beginPath(); ctx.moveTo(x - 4 * u, y - 21 * u); ctx.lineTo(x + 4 * u, y - 21 * u); ctx.lineTo(x, y - 14 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6b4423"; ctx.fillRect(x - 7 * u, y - 26 * u, 14 * u, 1.6 * u); ctx.fillRect(x - 4 * u, y - 31 * u, 8 * u, 5 * u);
    ctx.fillStyle = "#222"; ctx.fillRect(x - 2.2 * u, y - 23 * u, 1.2 * u, 1.2 * u); ctx.fillRect(x + 1 * u, y - 23 * u, 1.2 * u, 1.2 * u);
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(x + 8 * u, y); ctx.lineTo(x + 8 * u, y - 24 * u); ctx.stroke();
  }
  // "!" pulando em cima da cabeça
  const by = y - alt - (6 + 3 * Math.abs(Math.sin(t * 4))) * sc;
  ctx.fillStyle = "#ffd34d"; ctx.strokeStyle = "#4a2a00"; ctx.lineWidth = Math.max(1.5, sc * 0.8);
  ctx.beginPath(); ctx.arc(x, by, 6 * sc, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#4a2a00"; ctx.font = `bold ${9 * sc}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("!", x, by + 0.5 * sc);
  ctx.restore();
}

// ---- área de zoom (canvas 1920 x 1080)

/** Baú provisório (do protótipo das ruínas). `img`/`imgAberto`: bau.png e bau_aberto.png, se existirem. */
export function desenharBau(g, x, y, aberto, brilho, img, imgAberto) {
  g.save(); g.translate(x, y);
  if (brilho > 0) { const gr = g.createRadialGradient(0, -60, 10, 0, -60, 260 * brilho); gr.addColorStop(0, "rgba(255,230,120,.9)"); gr.addColorStop(1, "rgba(255,230,120,0)"); g.fillStyle = gr; g.fillRect(-300, -320, 600, 600); }
  g.fillStyle = "#0004"; g.beginPath(); g.ellipse(0, 6, 130, 28, 0, 0, 7); g.fill();
  const arte = aberto ? (imgAberto || null) : (img || null);
  if (arte) { const h = 220, w = h * arte.naturalWidth / arte.naturalHeight; g.drawImage(arte, -w / 2, -h + 10, w, h); g.restore(); return; }
  g.fillStyle = "#7a4a1e"; g.strokeStyle = "#3a2208"; g.lineWidth = 6;
  g.beginPath(); g.rect(-105, -95, 210, 95); g.fill(); g.stroke();
  g.save(); g.translate(-105, -95); g.rotate(aberto ? -1.1 : 0);
  g.fillStyle = "#8a5624"; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -45); g.quadraticCurveTo(105, -95, 210, -45); g.lineTo(210, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#555"; g.fillRect(40, -70, 18, 70); g.fillRect(152, -70, 18, 70); g.restore();
  g.fillStyle = "#555"; g.fillRect(-65, -95, 18, 95); g.fillRect(47, -95, 18, 95);
  g.fillStyle = "#e8c44a"; g.fillRect(-12, -70, 24, 26);
  g.restore();
}

/** Cor do monstro provisório de cada bioma. */
const COR_MONSTRO = { gelo: ["#6fb7e8", "#1c4a70"], floresta: ["#7a4fd0", "#2a1060"], deserto: ["#d8933a", "#5a3008"], pantano: ["#5fa04a", "#1f3a10"] };

/** Monstro provisório (do protótipo das ruínas), na cor do bioma. `img`: monstro_<bioma>.png, se existir. */
export function desenharMonstro(g, x, y, t, bioma, estado, img) {
  const b = Math.sin(t * 5) * 8; g.save(); g.translate(x, y);
  g.fillStyle = "#0004"; g.beginPath(); g.ellipse(0, 6, 120, 24, 0, 0, 7); g.fill();
  if (img) { const h = 300, w = h * img.naturalWidth / img.naturalHeight; g.drawImage(img, -w / 2, -h + 12 + b, w, h); g.restore(); return; }
  const [cor, borda] = COR_MONSTRO[bioma] || COR_MONSTRO.floresta;
  g.fillStyle = estado === "derrotado" ? "#c8f08a" : cor; g.strokeStyle = borda; g.lineWidth = 6;
  g.beginPath(); g.moveTo(-110, 0); g.bezierCurveTo(-130, -150 + b, 130, -150 + b, 110, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(-38, -85 + b, 24, 0, 7); g.arc(38, -85 + b, 24, 0, 7); g.fill();
  g.fillStyle = "#111"; g.beginPath(); g.arc(-34, -83 + b, 10, 0, 7); g.arc(42, -83 + b, 10, 0, 7); g.fill();
  g.strokeStyle = borda; g.beginPath();
  if (estado === "derrotado") { g.moveTo(-40, -45 + b); g.quadraticCurveTo(0, -60 + b, 40, -45 + b); }
  else { g.moveTo(-40, -40 + b); g.quadraticCurveTo(0, -20 + b, 40, -40 + b); }
  g.stroke();
  g.restore();
}

/** Figurinha provisória: um cartão com estrela, girando de leve. `img`: figurinha.png, se existir. */
export function desenharFigurinha(g, x, y, t, img) {
  g.save(); g.translate(x, y - 140 + Math.sin(t * 2) * 10); g.rotate(Math.sin(t * 1.3) * 0.08);
  const gr = g.createRadialGradient(0, 0, 10, 0, 0, 220); gr.addColorStop(0, "rgba(255,250,200,.8)"); gr.addColorStop(1, "rgba(255,250,200,0)");
  g.fillStyle = gr; g.fillRect(-240, -240, 480, 480);
  if (img) { const h = 220, w = h * img.naturalWidth / img.naturalHeight; g.drawImage(img, -w / 2, -h / 2, w, h); g.restore(); return; }
  g.fillStyle = "#fff"; g.strokeStyle = "#c08a1a"; g.lineWidth = 8;
  g.beginPath(); if (g.roundRect) g.roundRect(-80, -110, 160, 220, 18); else g.rect(-80, -110, 160, 220); g.fill(); g.stroke();
  g.fillStyle = "#ffcf3a"; g.strokeStyle = "#a86a00"; g.lineWidth = 5; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 62; g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 10); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#7a4a10"; g.font = "bold 22px system-ui,sans-serif"; g.textAlign = "center"; g.fillText("Terra", 0, 85);
  g.restore();
}

/**
 * Um quadro de uma tira (motor/sprites.mjs) com os pés em (x, yPes) e `altura` px de altura; a largura segue a
 * proporção do quadro. `alpha` opcional.
 */
export function desenharQuadro(g, img, quadros, i, x, yPes, altura, alpha = 1) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const sw = w / quadros, q = Math.max(0, Math.min(quadros - 1, Math.floor(i)));
  const larg = altura * sw / h;
  g.save(); g.globalAlpha *= alpha;
  g.drawImage(img, q * sw, 0, sw, h, x - larg / 2, yPes - altura, larg, altura);
  g.restore();
}

