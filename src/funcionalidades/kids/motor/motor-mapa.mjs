// Jogo Kids: o motor do mapa (canvas). Portado do protótipo (prototipo-referencia.html): cenário reampliado por IA,
// personagem de 8 direções, colisão pela máscara de caminho, trechos "por baixo" (silhueta), troca de cena pela borda
// com escurecimento, seta "🏠 Vila", minimapa em cruz, névoa de nuvens e névoa gentil. Sem painel de teste, sem zoom
// pela roda, sem editor, sem textos de diagnóstico.
//
// O estado do mapa (`mapa`) é da aba da criança e é ALTERADO aqui (posição, névoa, cenas visitadas); quem cria o motor
// guarda esse objeto. Eventos para fora: aoEvento({ tipo: "parada", id }) | { tipo: "professor" } | { tipo: "cena", cena }.
import { MINIMAPA, PROFESSOR_TERRA, RAIO_PARADA, SAIDAS } from "../config/temporada-1.mjs";
import { mascarasDaCena } from "../mapa.mjs";
import { ALTURA_CENA as H, LARGURA_CENA as W, andavel, pontoAndavelProximo } from "../mascara.mjs";
import { conferirTravessia, passoMovimento, vetorDasTeclas } from "../movimento.mjs";
import { aplicarNevoaGentil, celulaDoPonto, criarNevoa, NEVOA_COLUNAS as FW, NEVOA_LINHAS as FH, revelarEmVolta, revelarTudo } from "../nevoa.mjs";
import { propriaDe } from "../../../compartilhado/utilitarios/propriedade-propria.mjs";
import { desenharPersonagem, desenharProfessor, desenharMarcaParada } from "./desenhos.mjs";
import { criarEfeitosVila } from "./efeitos-vila.mjs";
import { criarFaunaGelo } from "./fauna-gelo.mjs";

const ZOOM = 3; // px de tela (CSS) por px do cenário, como o padrão do protótipo
const TECLAS = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"]);

// Textura de nuvens da névoa (ruído de valor em 5 oitavas), igual ao protótipo.
let nuvem = null;
function texturaNuvem() {
  if (nuvem) return nuvem;
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); const id = g.createImageData(N, N);
  const rnd = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, p, s) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = rnd(i % p, j % p, s), b = rnd((i + 1) % p, j % p, s), c2 = rnd(i % p, (j + 1) % p, s), d = rnd((i + 1) % p, (j + 1) % p, s);
    return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let n = 0, amp = 0.5, f = 4; for (let o = 0; o < 5; o++) { n += amp * vn(x / N * f, y / N * f, f, o); amp *= 0.5; f *= 2; }
    const k = (y * N + x) * 4, l = Math.max(0, Math.min(1, (n - 0.3) * 1.8)); id.data[k] = 255; id.data[k + 1] = 255; id.data[k + 2] = 255; id.data[k + 3] = Math.round(l * 255);
  }
  g.putImageData(id, 0, 0); nuvem = c; return c;
}

/** Estado novo do mapa de uma aba (começa na Vila). */
export function criarEstadoMapa(inicio) {
  const nevoas = {};
  for (const c of Object.keys(MINIMAPA)) nevoas[c] = criarNevoa();
  return { cena: inicio.cena, x: inicio.x, y: inicio.y, direcao: 0, nevoas, visitadas: { [inicio.cena]: true } };
}

/** Abre a névoa de todas as cenas (botão do modo teste). */
export function revelarMapaInteiro(mapa) {
  for (const c of Object.keys(MINIMAPA)) { revelarTudo(mapa.nevoas[c]); mapa.visitadas[c] = true; }
}

/**
 * Cria o motor. `arquivos`: { imagem(nome) -> Promise<HTMLImageElement|null>, esquecer(nome) }.
 * `opcoes()`: { raioNevoa, velocidade, professor } (lido a cada quadro). `atlas()`: imagem do personagem (atlas 8 x 6
 * de 160 px; pode chegar depois, por isso é lido a cada quadro).
 * `paradas(cena)`: [{ id, x, y }] pendentes da cena. `professorVisivel()`: boolean.
 */
export function criarMotorMapa({ canvas, mapa, arquivos, atlas, opcoes, paradas, professorVisivel, aoEvento }) {
  const ctx = canvas.getContext("2d");
  const teclas = new Set();
  let raf = 0, ultimo = 0, rodando = false, destruido = false;
  let cena = null; // { id, img, ss, mascaras, efeitos, fauna, embaixoCanvas, embaixoBorda, nevoaCanvas, nevoaSuja }
  let armado = false, travessia = null, escuro = 0, andando = false, tAnim = 0;
  const paradasArmadas = new Map();
  let professorArmado = true;
  const thumbs = {};
  const nevoaCanvases = {};
  const nevoaSujas = {};
  const nevoaVista = document.createElement("canvas"); nevoaVista.width = FW * 2; nevoaVista.height = FH * 2;

  for (const c of Object.keys(MINIMAPA)) {
    arquivos.imagem(`thumb_${c}.jpg`).then((im) => { thumbs[c] = im; }, () => {});
    const f = document.createElement("canvas"); f.width = FW; f.height = FH; nevoaCanvases[c] = f; nevoaSujas[c] = true;
  }

  function nevoaDe(c) {
    const f = nevoaCanvases[c];
    if (nevoaSujas[c]) {
      const g = f.getContext("2d"); const id = g.createImageData(FW, FH); const n = mapa.nevoas[c];
      for (let k = 0; k < FW * FH; k++) { id.data[k * 4 + 3] = 255 - n[k]; }
      g.putImageData(id, 0, 0); nevoaSujas[c] = false;
    }
    return f;
  }

  function mascaraParaCanvas(m, cor) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); const id = g.createImageData(W, H);
    for (let k = 0; k < W * H; k++) if (m.dados[k]) { id.data[k * 4] = cor[0]; id.data[k * 4 + 1] = cor[1]; id.data[k * 4 + 2] = cor[2]; id.data[k * 4 + 3] = 255; }
    g.putImageData(id, 0, 0); return c;
  }
  function bordaEmbaixo(m) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); const eo = g.createImageData(W, H); const U = m.dados;
    for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) {
      const k = yy * W + xx; if (!U[k]) continue;
      if (U[k - 1] && U[k + 1] && U[k - W] && U[k + W]) continue;
      if ((((xx + yy) >> 3) & 1) !== 0) continue;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const q = ((yy + dy) * W + (xx + dx)) * 4; eo.data[q] = 255; eo.data[q + 1] = 233; eo.data[q + 2] = 74; eo.data[q + 3] = 255; }
    }
    g.putImageData(eo, 0, 0); return c;
  }

  async function carregarCena(id) {
    const [img, mascaras] = await Promise.all([arquivos.imagem(`${id}_ia.webp`), mascarasDaCena(id)]);
    if (!img) throw new Error(`Faltou a imagem do cenário: ${id}_ia.webp`);
    const nova = { id, img, ss: img.naturalWidth / W, mascaras, efeitos: null, fauna: null, embaixoCanvas: null, embaixoBorda: null };
    if (id === "vila") nova.efeitos = criarEfeitosVila(img, await arquivos.imagem("aves.png"));
    if (id === "gelo") {
      const [fox, erm] = await Promise.all([arquivos.imagem("fox_192.png"), arquivos.imagem("erm_192.png")]);
      nova.fauna = criarFaunaGelo(mascaras.andar, { fox, erm });
    }
    if (mascaras.embaixo) {
      const c = document.createElement("canvas"); const s = 2; c.width = W * s; c.height = H * s; const g = c.getContext("2d");
      g.drawImage(img, 0, 0, W * s, H * s); g.globalCompositeOperation = "destination-in"; g.drawImage(mascaraParaCanvas(mascaras.embaixo, [255, 255, 255]), 0, 0, W * s, H * s);
      nova.embaixoCanvas = c; nova.embaixoBorda = bordaEmbaixo(mascaras.embaixo);
    }
    return nova;
  }

  function trocarPara(novaCena) {
    const anterior = cena;
    cena = novaCena;
    if (anterior && anterior.id !== novaCena.id) { anterior.efeitos?.liberar(); arquivos.esquecer(`${anterior.id}_ia.webp`); }
    mapa.cena = novaCena.id; mapa.visitadas[novaCena.id] = true;
    if (!andavel(novaCena.mascaras.andar, mapa.x, mapa.y)) {
      const p = pontoAndavelProximo(novaCena.mascaras.andar, mapa.x, mapa.y, 80);
      if (p) { mapa.x = p[0]; mapa.y = p[1]; }
    }
    paradasArmadas.clear();
    for (const p of paradas(novaCena.id)) paradasArmadas.set(p.id, Math.hypot(p.x - mapa.x, p.y - mapa.y) > RAIO_PARADA);
    aoEvento({ tipo: "cena", cena: novaCena.id });
  }

  function aoTeclaDescer(e) {
    const k = e.key.toLowerCase();
    if (TECLAS.has(k)) { teclas.add(k); e.preventDefault(); }
  }
  function aoTeclaSubir(e) { teclas.delete(e.key.toLowerCase()); }
  function aoSairJanela() { teclas.clear(); }

  function redimensionar() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return dpr;
  }

  function passo(dt) {
    if (travessia || !cena) return;
    const op = opcoes();
    const v = vetorDasTeclas(teclas);
    const r = passoMovimento({ x: mapa.x, y: mapa.y, direcao: mapa.direcao }, v, dt, op.velocidade, cena.mascaras.andar);
    mapa.x = r.x; mapa.y = r.y; mapa.direcao = r.direcao; andando = r.moveu; if (andando) tAnim += dt;
    // névoa em volta do personagem + névoa gentil
    const n = mapa.nevoas[cena.id];
    if (revelarEmVolta(n, mapa.x, mapa.y, op.raioNevoa)) { aplicarNevoaGentil(n, cena.mascaras.estruturas); nevoaSujas[cena.id] = true; }
    // troca de cena pela borda
    const tr = conferirTravessia({ armado, saidas: propriaDe(SAIDAS, cena.id) || [], x: mapa.x, y: mapa.y });
    armado = tr.armado;
    if (tr.saida) { iniciarTravessia(tr.saida); return; }
    // paradas
    for (const p of paradas(cena.id)) {
      const d = Math.hypot(p.x - mapa.x, p.y - mapa.y);
      const armadaP = paradasArmadas.has(p.id) ? paradasArmadas.get(p.id) : true;
      if (!armadaP) { if (d > RAIO_PARADA + 20) paradasArmadas.set(p.id, true); continue; }
      if (d <= RAIO_PARADA) { paradasArmadas.set(p.id, false); teclas.clear(); aoEvento({ tipo: "parada", id: p.id }); return; }
    }
    // Professor Terra
    if (cena.id === PROFESSOR_TERRA.cena && professorVisivel()) {
      const d = Math.hypot(PROFESSOR_TERRA.x - mapa.x, PROFESSOR_TERRA.y - mapa.y);
      if (!professorArmado) { if (d > PROFESSOR_TERRA.raioConversa + 20) professorArmado = true; }
      else if (d <= PROFESSOR_TERRA.raioConversa) { professorArmado = false; teclas.clear(); aoEvento({ tipo: "professor" }); }
    }
  }

  function iniciarTravessia(saida) {
    travessia = { saida, fase: "saindo", pronta: null };
    carregarCena(saida.to).then((c) => { if (travessia) travessia.pronta = c; }, (e) => { travessia = null; aoEvento({ tipo: "erro", mensagem: e.message }); });
  }
  function passoTravessia(dt) {
    if (!travessia) { escuro = Math.max(0, escuro - dt / 0.35); return; }
    if (travessia.fase === "saindo") {
      escuro = Math.min(1, escuro + dt / 0.35);
      if (escuro >= 1 && travessia.pronta) {
        mapa.x = travessia.saida.ex; mapa.y = travessia.saida.ey; armado = false;
        trocarPara(travessia.pronta); travessia = null;
      }
    }
  }

  function desenharNevoaPrincipal(ox, oy, sc, ts) {
    const g = nevoaVista.getContext("2d"), w = nevoaVista.width, h = nevoaVista.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(205,216,242,0.62)"; g.fillRect(0, 0, w, h);
    const pat = g.createPattern(texturaNuvem(), "repeat");
    for (const [sp, al, sx] of [[6, 0.95, 1], [-4, 0.8, 1.6]]) {
      const o = (ts * sp) % 256; g.save(); g.globalAlpha = al; g.scale(sx, sx); g.translate(o, o * 0.35); g.fillStyle = pat; g.fillRect(-o - 256, -o - 256, w / sx + 512, h / sx + 512); g.restore();
    }
    g.globalCompositeOperation = "destination-in"; g.imageSmoothingEnabled = true; g.drawImage(nevoaDe(cena.id), 0, 0, w, h);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(nevoaVista, ox, oy, Math.round(W * sc), Math.round(H * sc)); ctx.restore();
  }

  function desenharSeta(x0, y0, sc, dpr) {
    if (cena.id === "vila") return;
    const e = (propriaDe(SAIDAS, cena.id) || [])[0]; if (!e) return;
    const tx = e.s === "N" || e.s === "S" ? e.c : (e.s === "W" ? 0 : W), ty = e.s === "W" || e.s === "E" ? e.c : (e.s === "N" ? 0 : H);
    let sx = (tx - x0) * sc, sy = (ty - y0) * sc; const m = 70 * dpr, cw = canvas.width, ch = canvas.height;
    const inside = sx > m && sx < cw - m && sy > m && sy < ch - m;
    const pxs = (mapa.x - x0) * sc, pys = (mapa.y - y0) * sc; const ang = Math.atan2(sy - pys, sx - pxs);
    if (!inside) { sx = Math.max(m, Math.min(cw - m, sx)); sy = Math.max(m, Math.min(ch - m, sy)); }
    const pulse = 1 + 0.08 * Math.sin(performance.now() / 250);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(sx, sy);
    ctx.save(); ctx.rotate(ang); ctx.scale(pulse * dpr, pulse * dpr);
    ctx.fillStyle = "#ffd34d"; ctx.strokeStyle = "#4a2a00"; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(30, 0); ctx.lineTo(-6, -24); ctx.lineTo(-6, -10); ctx.lineTo(-30, -10); ctx.lineTo(-30, 10); ctx.lineTo(-6, 10); ctx.lineTo(-6, 24); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.font = `bold ${18 * dpr}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = 5 * dpr; ctx.strokeStyle = "#000a"; ctx.fillStyle = "#fff";
    const ly = sy > ch / 2 ? -40 * dpr : 46 * dpr; ctx.translate(0, ly); ctx.strokeText("🏠 Vila", 0, 0); ctx.fillText("🏠 Vila", 0, 0); ctx.restore();
  }

  function desenharMinimapa(dpr) {
    const cs = Math.round(66 * dpr), chh = Math.round(cs * FH / FW), pad = 10 * dpr, gap = 2 * dpr;
    const totW = 3 * cs + 2 * gap, totH = 3 * chh + 2 * gap, X = canvas.width - totW - pad, Y = pad;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(X - 6 * dpr, Y - 6 * dpr, totW + 12 * dpr, totH + 12 * dpr, 10 * dpr); else ctx.rect(X - 6 * dpr, Y - 6 * dpr, totW + 12 * dpr, totH + 12 * dpr);
    ctx.fill();
    for (const c of Object.keys(MINIMAPA)) {
      const [i, j] = MINIMAPA[c]; const x = X + i * (cs + gap), y = Y + j * (chh + gap);
      if (mapa.visitadas[c]) {
        if (thumbs[c]) ctx.drawImage(thumbs[c], x, y, cs, chh); else { ctx.fillStyle = "#3a4a3a"; ctx.fillRect(x, y, cs, chh); }
        ctx.drawImage(nevoaDe(c), x, y, cs, chh);
      } else {
        ctx.fillStyle = "#111"; ctx.fillRect(x, y, cs, chh); ctx.fillStyle = "#666"; ctx.font = `bold ${16 * dpr}px system-ui`; ctx.textAlign = "center"; ctx.fillText("?", x + cs / 2, y + chh / 2 + 6 * dpr);
      }
      if (c === cena.id) {
        ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 2 * dpr; ctx.strokeRect(x + 1, y + 1, cs - 2, chh - 2);
        ctx.fillStyle = "#ff4d6d"; ctx.beginPath(); ctx.arc(x + mapa.x / W * cs, y + mapa.y / H * chh, 3.5 * dpr, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
      }
    }
    ctx.restore();
  }

  function quadro(agora) {
    if (!rodando || destruido) return;
    raf = requestAnimationFrame(quadro);
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    const dpr = redimensionar();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#101214"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!cena) return;
    passo(dt);
    passoTravessia(dt);
    const t = agora / 1000;
    const sc = ZOOM * dpr;
    const viewW = canvas.width / sc, viewH = canvas.height / sc;
    const cx = mapa.x, cy = mapa.y - 10;
    const x0 = viewW >= W ? (W - viewW) / 2 : Math.max(0, Math.min(W - viewW, cx - viewW / 2));
    const y0 = viewH >= H ? (H - viewH) / 2 : Math.max(0, Math.min(H - viewH, cy - viewH / 2));
    const ox = Math.round(-x0 * sc), oy = Math.round(-y0 * sc);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cena.img, 0, 0, cena.img.naturalWidth, cena.img.naturalHeight, ox, oy, Math.round(W * sc), Math.round(H * sc));
    if (cena.efeitos) cena.efeitos.desenhar(ctx, canvas, ox, oy, sc, t, dt, mapa.x, mapa.y);
    if (cena.fauna) cena.fauna.desenhar(ctx, ox, oy, sc, dt, mapa.x, mapa.y);
    // marcas das paradas que já foram vistas (debaixo da névoa)
    const n = mapa.nevoas[cena.id];
    for (const p of paradas(cena.id)) {
      if (n[celulaDoPonto(p.x, p.y)] < 128) continue;
      desenharMarcaParada(ctx, ox + p.x * sc, oy + p.y * sc, sc, t);
    }
    // personagem e Professor Terra, do fundo para a frente
    const figuras = [];
    const prof = cena.id === PROFESSOR_TERRA.cena && professorVisivel();
    if (prof) figuras.push([PROFESSOR_TERRA.y, () => desenharProfessor(ctx, ox + PROFESSOR_TERRA.x * sc, oy + PROFESSOR_TERRA.y * sc, sc, t, opcoes().professor)]);
    const desenharEu = (sil) => desenharPersonagem(ctx, atlas(), ox + mapa.x * sc, oy + (mapa.y + 0.4) * sc, sc, mapa.direcao, andando ? Math.floor(tAnim * 10) % 6 : 0, sil);
    figuras.push([mapa.y, () => {
      desenharEu(null);
      const emb = cena.mascaras.embaixo;
      if (emb && cena.embaixoCanvas && emb.dados[(mapa.y | 0) * W + (mapa.x | 0)]) {
        ctx.drawImage(cena.embaixoCanvas, ox, oy, Math.round(W * sc), Math.round(H * sc));
        ctx.save(); ctx.globalAlpha = 0.6; desenharEu("#4cc3ff"); ctx.restore();
        ctx.save(); ctx.globalAlpha = 0.9; ctx.imageSmoothingEnabled = false; ctx.drawImage(cena.embaixoBorda, ox, oy, Math.round(W * sc), Math.round(H * sc)); ctx.restore();
      }
    }]);
    figuras.sort((a, b) => a[0] - b[0]).forEach((f) => f[1]());
    desenharNevoaPrincipal(ox, oy, sc, t);
    desenharSeta(x0, y0, sc, dpr);
    desenharMinimapa(dpr);
    if (escuro > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(0,0,0,${escuro})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }

  function ligarTeclado(sim) {
    if (sim) { window.addEventListener("keydown", aoTeclaDescer); window.addEventListener("keyup", aoTeclaSubir); window.addEventListener("blur", aoSairJanela); }
    else { window.removeEventListener("keydown", aoTeclaDescer); window.removeEventListener("keyup", aoTeclaSubir); window.removeEventListener("blur", aoSairJanela); teclas.clear(); }
  }

  return {
    /** Carrega a cena atual do mapa e começa a desenhar. Rejeita se faltar a imagem do cenário. */
    async iniciar() {
      const c = await carregarCena(mapa.cena);
      if (destruido) return;
      trocarPara(c);
      armado = false;
      this.continuar();
    },
    pausar() { rodando = false; cancelAnimationFrame(raf); ligarTeclado(false); },
    continuar() {
      if (destruido || rodando || !cena) return;
      rodando = true; ultimo = performance.now(); ligarTeclado(true); raf = requestAnimationFrame(quadro);
    },
    /** Depois de fechar uma parada sem resolver: ela só dispara de novo quando o personagem se afastar. */
    desarmarParada(id) { paradasArmadas.set(id, false); },
    /** A névoa mudou por fora (botão "revelar o mapa"): redesenha. */
    nevoaMudou() { for (const c of Object.keys(nevoaSujas)) nevoaSujas[c] = true; },
    get cenaAtual() { return cena ? cena.id : null; },
    /** Leva o personagem a (x, y) de uma cena (só os testes do servidor de desenvolvimento usam). */
    async irPara(id, x, y) {
      if (!cena || cena.id !== id) { const c = await carregarCena(id); mapa.x = x; mapa.y = y; trocarPara(c); }
      else { mapa.x = x; mapa.y = y; }
      armado = false; paradasArmadas.clear(); professorArmado = true;
    },
    destruir() {
      destruido = true; this.pausar();
      if (cena) { cena.efeitos?.liberar(); }
      cena = null;
    },
  };
}
