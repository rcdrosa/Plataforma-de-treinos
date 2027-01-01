// Jogo Kids: o motor do mapa (canvas). Portado do protótipo (prototipo-referencia.html): cenário reampliado por IA,
// personagem de 8 direções, colisão pela máscara de caminho, trechos "por baixo" (silhueta), troca de cena pela borda
// com efeito de íris (câmera: um círculo preto fecha em volta do personagem e abre na cena nova), seta "🏠 Vila",
// minimapa em cruz, névoa de nuvens (opaca) e névoa gentil. Sem painel de teste, sem zoom pela roda, sem editor, sem
// textos de diagnóstico. O teclado não anda o personagem com o foco numa caixa de texto ou com uma janela modal aberta.
//
// O estado do mapa (`mapa`) é da aba da criança e é ALTERADO aqui (posição, névoa, cenas visitadas); quem cria o motor
// guarda esse objeto. Eventos para fora: aoEvento({ tipo: "parada", id }) | { tipo: "professor" } | { tipo: "cena", cena }.
import { CENAS_SEM_NEVOA, MINIMAPA, PROFESSOR_DESENHO, PROFESSOR_TERRA, RAIO_PARADA, SAIDAS, VEU_ROXO_NO_MAPA } from "../config/temporada-1.mjs";
import { mascarasDaCena } from "../mapa.mjs";
import { ALTURA_CENA as H, LARGURA_CENA as W, andavel, pontoAndavelProximo } from "../mascara.mjs";
import { conferirTravessia, intervaloDoQuadro, passoMovimento, tecladoOcupado, vetorDasTeclas } from "../movimento.mjs";
import { aplicarNevoaGentil, cenaTemNevoa, celulaDoPonto, criarNevoa, NEVOA_COLUNAS as FW, NEVOA_LINHAS as FH, pontoVisivelNaCena, revelarEmVolta, revelarTudo } from "../nevoa.mjs";
import { propriaDe } from "../../../compartilhado/utilitarios/propriedade-propria.mjs";
import { desenharMarcaParada, desenharPersonagem, desenharProfessor, desenharQuadro } from "./desenhos.mjs";
import { criarEfeitosVila } from "./efeitos-vila.mjs";
import { criarFaunaGelo } from "./fauna-gelo.mjs";
import { estadoNoMinimapa, layoutMinimapa } from "./minimapa.mjs";
import { criarProtecao } from "./protecao.mjs";
import { quadroDoProfessor } from "./professor.mjs";
import { QUADROS, quadroDoBichinho } from "./sprites.mjs";

const ZOOM = 3; // px de tela (CSS) por px do cenário, como o padrão do protótipo
const TECLAS = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"]);
const COR_NEVOA = [205, 216, 242]; // azul-claro das nuvens (opaco: não deixa ver o cenário por baixo)
// altura do bichinho no mapa, em px do cenário (o personagem tem ~30): decidido pela captura do Gelo
export const ALTURA_BICHINHO = 26;
export const IRIS_SEGUNDOS = 0.35; // tempo para a íris fechar (e o mesmo para abrir)
// «Mapas por treino» (M-20261225-02, item 1.6): a saída da Vila para um mapa fora do treino não passa; um balão em
// cima do personagem por ~2 s (uma vez; de novo só depois de se afastar da borda). Sem janela, sem travar o teclado,
// sem íris e sem trocar de cena.
export const AVISO_SAIDA_FECHADA = "Hoje não vamos por aí!";
export const AVISO_SEGUNDOS = 2;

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
 * `opcoes()`: { raioNevoa, velocidade, professor, biomasAbertos } (lido a cada quadro; biomasAbertos = os mapas do
 * treino da vez: a saída da Vila para os outros fica fechada e o minimapa os mostra com cadeado; sem ele, tudo aberto). `atlas()`: imagem do personagem (atlas 8 x 6
 * de 160 px; pode chegar depois, por isso é lido a cada quadro).
 * `paradas(cena)`: [{ id, x, y }] pendentes da cena. `professorVisivel()`: boolean.
 * `bichinhos(cena)`: [{ id, x, y, bioma }] dos monstros derrotados da cena (o bichinho fica no mapa; relato de
 * 23/12/2026 02:36), desenhados com a tira opcoes().bichinhoTiras[bioma] (monstro_<bioma>_derrotado.png); sem a tira,
 * nada (sem erro). Só onde a névoa já abriu.
 */
export function criarMotorMapa({ canvas, mapa, arquivos, atlas, opcoes, paradas, professorVisivel, aoEvento, bichinhos = () => [] }) {
  const ctx = canvas.getContext("2d");
  const teclas = new Set();
  let veu = 0, profQuadro = "", bichinhosVistos = [], paradasVistas = null, nevoaNaTela = true;
  let aviso = null, avisosDados = 0, estadosMinimapa = {}; // o balão da saída fechada e o minimapa (para os testes)
  let raf = 0, ultimo = 0, rodando = false, destruido = false;
  let cena = null; // { id, img, ss, mascaras, efeitos, fauna, embaixoCanvas, embaixoBorda, nevoaCanvas, nevoaSuja }
  // iris: 1 = aberta (vê tudo), 0 = fechada (tela preta). paradaPendente: a íris fecha e só então a parada abre.
  let armado = false, travessia = null, iris = 1, paradaPendente = null, andando = false, tAnim = 0;
  let vista = { ox: 0, oy: 0, sc: 1 };
  const paradasArmadas = new Map();
  let professorArmado = true;
  const thumbs = {};
  const nevoaCanvases = {};
  const nevoaSujas = {};
  const protegido = criarProtecao(); // efeitos que falham são pulados (aviso no console uma vez por efeito)
  const nevoaVista = document.createElement("canvas"); nevoaVista.width = FW * 2; nevoaVista.height = FH * 2;
  const nevoaMascara = document.createElement("canvas"); nevoaMascara.width = FW * 2; nevoaMascara.height = FH * 2;

  for (const c of Object.keys(MINIMAPA)) {
    arquivos.imagem(`thumb_${c}.jpg`).then((im) => { thumbs[c] = im; }, () => {});
    const f = document.createElement("canvas"); f.width = FW; f.height = FH; nevoaCanvases[c] = f; nevoaSujas[c] = true;
  }

  function nevoaDe(c) {
    const f = nevoaCanvases[c];
    if (nevoaSujas[c]) {
      const g = f.getContext("2d"); const id = g.createImageData(FW, FH); const n = mapa.nevoas[c];
      for (let k = 0; k < FW * FH; k++) { const q = k * 4; id.data[q] = COR_NEVOA[0]; id.data[q + 1] = COR_NEVOA[1]; id.data[q + 2] = COR_NEVOA[2]; id.data[q + 3] = 255 - n[k]; }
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
    // foco numa caixa de texto ou janela por cima do jogo: a letra é da caixa (sem preventDefault)
    if (tecladoOcupado(document)) { teclas.clear(); return; }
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
    if (travessia || paradaPendente || !cena) return;
    const op = opcoes();
    if (tecladoOcupado(document)) teclas.clear(); // abriu uma caixa com a tecla ainda apertada
    const v = vetorDasTeclas(teclas);
    const r = passoMovimento({ x: mapa.x, y: mapa.y, direcao: mapa.direcao }, v, dt, op.velocidade, cena.mascaras.andar);
    mapa.x = r.x; mapa.y = r.y; mapa.direcao = r.direcao; andando = r.moveu; if (andando) tAnim += dt;
    // névoa em volta do personagem + névoa gentil
    const n = mapa.nevoas[cena.id];
    if (revelarEmVolta(n, mapa.x, mapa.y, op.raioNevoa)) { aplicarNevoaGentil(n, cena.mascaras.estruturas); nevoaSujas[cena.id] = true; }
    // troca de cena pela borda
    const tr = conferirTravessia({ armado, saidas: propriaDe(SAIDAS, cena.id) || [], x: mapa.x, y: mapa.y, abertos: op.biomasAbertos });
    armado = tr.armado;
    if (tr.saida) { iniciarTravessia(tr.saida); return; }
    if (tr.fechada) { aviso = { texto: AVISO_SAIDA_FECHADA, resta: AVISO_SEGUNDOS }; avisosDados += 1; }
    // paradas
    for (const p of paradas(cena.id)) {
      const d = Math.hypot(p.x - mapa.x, p.y - mapa.y);
      const armadaP = paradasArmadas.has(p.id) ? paradasArmadas.get(p.id) : true;
      if (!armadaP) { if (d > RAIO_PARADA + 20) paradasArmadas.set(p.id, true); continue; }
      if (d <= RAIO_PARADA) { paradasArmadas.set(p.id, false); teclas.clear(); paradaPendente = p.id; return; } // a íris fecha e a parada abre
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
  // Íris: fecha (travessia pela borda ou parada encontrada), troca, e abre de novo em volta do personagem.
  function passoIris(dt) {
    const v = dt / IRIS_SEGUNDOS;
    if (travessia) {
      iris = Math.max(0, iris - v);
      if (iris <= 0 && travessia.pronta) {
        mapa.x = travessia.saida.ex; mapa.y = travessia.saida.ey; armado = false;
        trocarPara(travessia.pronta); travessia = null;
      }
      return;
    }
    if (paradaPendente) {
      iris = Math.max(0, iris - v);
      if (iris <= 0) { const id = paradaPendente; paradaPendente = null; aoEvento({ tipo: "parada", id }); }
      return;
    }
    iris = Math.min(1, iris + v);
  }
  function desenharIris(cx, cy) {
    if (iris >= 1) return;
    const w = canvas.width, h = canvas.height;
    const max = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy));
    const e = iris * iris * (3 - 2 * iris); // suave no começo e no fim
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#000"; ctx.beginPath();
    ctx.rect(0, 0, w, h);
    if (e > 0) ctx.arc(cx, cy, max * e, 0, Math.PI * 2, true);
    ctx.fill("evenodd"); ctx.restore();
  }

  function desenharNevoaPrincipal(ox, oy, sc, ts) {
    const g = nevoaVista.getContext("2d"), w = nevoaVista.width, h = nevoaVista.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w, h);
    g.fillStyle = `rgb(${COR_NEVOA.join(",")})`; g.fillRect(0, 0, w, h); // fundo opaco; as nuvens animam por cima
    const pat = g.createPattern(texturaNuvem(), "repeat");
    for (const [sp, al, sx] of [[6, 0.95, 1], [-4, 0.8, 1.6]]) {
      const o = (ts * sp) % 256; g.save(); g.globalAlpha = al; g.scale(sx, sx); g.translate(o, o * 0.35); g.fillStyle = pat; g.fillRect(-o - 256, -o - 256, w / sx + 512, h / sx + 512); g.restore();
    }
    // recorta o que já foi aberto. A máscara é a nítida SOMADA à desfocada: onde há névoa ela fica 100% opaca (a nítida
    // já vale 255) e a borda suave cai só do lado aberto, na beira do que já foi visto. (O desfoque sozinho puxava
    // transparência para dentro da névoa e de fora da imagem: a névoa ficava meio transparente.)
    const m = nevoaMascara.getContext("2d"), fonte = nevoaDe(cena.id);
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = "source-over"; m.filter = "none"; m.clearRect(0, 0, w, h);
    m.imageSmoothingEnabled = true; m.drawImage(fonte, 0, 0, w, h);
    m.globalCompositeOperation = "lighter"; m.filter = "blur(2px)"; m.drawImage(fonte, 0, 0, w, h); m.filter = "none";
    g.globalCompositeOperation = "destination-in"; g.drawImage(nevoaMascara, 0, 0);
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
    const L = layoutMinimapa(canvas.width / dpr, canvas.height / dpr);
    const cs = Math.round(L.cena * dpr), chh = Math.round(L.alturaCena * dpr), gap = L.gap * dpr;
    const totW = 3 * cs + 2 * gap, totH = 3 * chh + 2 * gap, X = canvas.width - totW - 10 * dpr, Y = L.y * dpr;
    const escala = L.cena / 66; // letras e ponto crescem junto com o minimapa
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(X - 6 * dpr, Y - 6 * dpr, totW + 12 * dpr, totH + 12 * dpr, 10 * dpr); else ctx.rect(X - 6 * dpr, Y - 6 * dpr, totW + 12 * dpr, totH + 12 * dpr);
    ctx.fill();
    const abertos = opcoes().biomasAbertos;
    const estados = {};
    for (const c of Object.keys(MINIMAPA)) {
      const [i, j] = MINIMAPA[c]; const x = X + i * (cs + gap), y = Y + j * (chh + gap);
      const estado = estadoNoMinimapa(c, mapa.visitadas, abertos);
      estados[c] = estado;
      if (estado === "fechado") {
        // mapa fora do treino: escuro com um cadeado
        ctx.fillStyle = "#0b0c0e"; ctx.fillRect(x, y, cs, chh);
        const u = Math.min(cs, chh) / 40, cx = x + cs / 2, cy = y + chh / 2 + 3 * u;
        ctx.strokeStyle = "#9aa0a8"; ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.arc(cx, cy - 4 * u, 5 * u, Math.PI, 0); ctx.lineTo(cx + 5 * u, cy); ctx.moveTo(cx - 5 * u, cy - 4 * u); ctx.lineTo(cx - 5 * u, cy); ctx.stroke();
        ctx.fillStyle = "#9aa0a8"; ctx.fillRect(cx - 8 * u, cy - 1 * u, 16 * u, 12 * u);
        ctx.fillStyle = "#0b0c0e"; ctx.fillRect(cx - 1.2 * u, cy + 3 * u, 2.4 * u, 4.5 * u);
      } else if (estado === "visitado") {
        if (thumbs[c]) ctx.drawImage(thumbs[c], x, y, cs, chh); else { ctx.fillStyle = "#3a4a3a"; ctx.fillRect(x, y, cs, chh); }
        if (cenaTemNevoa(c, CENAS_SEM_NEVOA)) ctx.drawImage(nevoaDe(c), x, y, cs, chh); // C3: a Vila aparece aberta
      } else {
        ctx.fillStyle = "#111"; ctx.fillRect(x, y, cs, chh); ctx.fillStyle = "#666"; ctx.font = `bold ${Math.round(16 * escala) * dpr}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", x + cs / 2, y + chh / 2);
      }
      if (c === cena.id) {
        ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 2 * dpr; ctx.strokeRect(x + 1, y + 1, cs - 2, chh - 2);
        ctx.fillStyle = "#ff4d6d"; ctx.beginPath(); ctx.arc(x + mapa.x / W * cs, y + mapa.y / H * chh, Math.max(3.5, 2.5 * escala) * dpr, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
      }
    }
    estadosMinimapa = estados;
    ctx.restore();
  }

  /** O balão «Hoje não vamos por aí!» em cima do personagem (some sozinho). */
  function desenharAviso(px, py, dpr) {
    if (!aviso) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `bold ${20 * dpr}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = ctx.measureText(aviso.texto).width + 28 * dpr, h = 40 * dpr;
    const bx = Math.max(8 * dpr, Math.min(canvas.width - w - 8 * dpr, px - w / 2)), by = Math.max(8 * dpr, py - 70 * dpr - h);
    ctx.globalAlpha = Math.min(1, aviso.resta / 0.3);
    ctx.fillStyle = "#fffdf5"; ctx.strokeStyle = "#4a2a00"; ctx.lineWidth = 3 * dpr;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 12 * dpr); else ctx.rect(bx, by, w, h);
    ctx.fill(); ctx.stroke();
    const tx = Math.max(bx + 16 * dpr, Math.min(bx + w - 16 * dpr, px));
    ctx.beginPath(); ctx.moveTo(tx - 9 * dpr, by + h - 1); ctx.lineTo(tx, by + h + 12 * dpr); ctx.lineTo(tx + 9 * dpr, by + h - 1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx - 9 * dpr, by + h); ctx.lineTo(tx, by + h + 12 * dpr); ctx.lineTo(tx + 9 * dpr, by + h); ctx.stroke();
    ctx.fillStyle = "#2b1a00"; ctx.fillText(aviso.texto, bx + w / 2, by + h / 2 + 1);
    ctx.restore();
  }

  function quadro(agora) {
    if (!rodando || destruido) return;
    raf = requestAnimationFrame(quadro);
    const dt = intervaloDoQuadro(agora, ultimo); ultimo = agora;
    const dpr = redimensionar();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#101214"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!cena) return;
    passo(dt);
    passoIris(dt);
    if (aviso) { aviso.resta -= dt; if (aviso.resta <= 0) aviso = null; }
    const t = agora / 1000;
    const sc = ZOOM * dpr;
    const viewW = canvas.width / sc, viewH = canvas.height / sc;
    const cx = mapa.x, cy = mapa.y - 10;
    const x0 = viewW >= W ? (W - viewW) / 2 : Math.max(0, Math.min(W - viewW, cx - viewW / 2));
    const y0 = viewH >= H ? (H - viewH) / 2 : Math.max(0, Math.min(H - viewH, cy - viewH / 2));
    const ox = Math.round(-x0 * sc), oy = Math.round(-y0 * sc);
    vista = { ox, oy, sc };
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cena.img, 0, 0, cena.img.naturalWidth, cena.img.naturalHeight, ox, oy, Math.round(W * sc), Math.round(H * sc));
    // efeitos animados (a Vila protege cada um por dentro): um erro neles não para o quadro (névoa, personagem...)
    if (cena.efeitos) protegido("efeitos da Vila", () => cena.efeitos.desenhar(ctx, canvas, ox, oy, sc, t, dt, mapa.x, mapa.y));
    if (cena.fauna) protegido("bichos do Gelo", () => { ctx.save(); try { cena.fauna.desenhar(ctx, ox, oy, sc, dt, mapa.x, mapa.y); } finally { ctx.restore(); } });
    // marcas das paradas que já foram vistas (debaixo da névoa)
    const n = mapa.nevoas[cena.id];
    const marcas = [];
    for (const p of paradas(cena.id)) {
      // Item 6: celulaDoPonto devolve [coluna, linha]; usado como índice dava sempre undefined e toda marca aparecia
      if (!pontoVisivelNaCena(n, cena.id, p.x, p.y, CENAS_SEM_NEVOA)) continue;
      desenharMarcaParada(ctx, ox + p.x * sc, oy + p.y * sc, sc, t);
      marcas.push(p.id);
    }
    paradasVistas = marcas;
    // personagem, Professor Terra e os bichinhos (monstros derrotados), do fundo para a frente
    const figuras = [];
    const vistos = [];
    for (const bi of bichinhos(cena.id)) {
      if (!pontoVisivelNaCena(n, cena.id, bi.x, bi.y, CENAS_SEM_NEVOA)) continue; // ainda debaixo da névoa (a Vila não tem: C3)
      const img = opcoes().bichinhoTiras?.[bi.bioma] ?? null;
      if (!img) continue; // sem a tira no depósito: não desenha (sem erro)
      const q = quadroDoBichinho(t);
      vistos.push(`${bi.id}:${q.quadro}`);
      figuras.push([bi.y, () => {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(ox + bi.x * sc, oy + bi.y * sc, 6 * sc, 2 * sc, 0, 0, 7); ctx.fill();
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
        desenharQuadro(ctx, img, QUADROS.monstro_derrotado, q.quadro, ox + bi.x * sc, oy + (bi.y + 1) * sc, ALTURA_BICHINHO * sc * q.escala);
        ctx.restore();
      }]);
    }
    bichinhosVistos = vistos;
    const prof = cena.id === PROFESSOR_TERRA.cena && professorVisivel();
    if (prof) {
      // tiras do pacote v3 (terrinha_*): ciclo de exercícios (em loop até a conversa, C4), fala na conversa
      const aj = opcoes().professorDesenho ?? PROFESSOR_DESENHO; // C4: só os testes do servidor de desenvolvimento trocam
      const q = quadroDoProfessor(t, Math.hypot(PROFESSOR_TERRA.x - mapa.x, PROFESSOR_TERRA.y - mapa.y), PROFESSOR_TERRA.raioConversa, !professorArmado, undefined, { cicloSempre: aj.cicloSempre });
      const img = opcoes().professorTiras?.[q.tira] ?? null;
      profQuadro = img ? `${q.tira}:${q.quadro}` : "provisorio";
      figuras.push([PROFESSOR_TERRA.y + aj.descerPx, () => desenharProfessor(ctx, ox + PROFESSOR_TERRA.x * sc, oy + PROFESSOR_TERRA.y * sc, sc, t, opcoes().professor, img ? { img, quadros: QUADROS[q.tira] ?? 6, quadro: q.quadro } : null, aj)]);
    }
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
    // véu roxo: o bioma tem um monstro ainda não enfrentado (some quando ele é derrotado ou vai embora)
    veu = paradas(cena.id).some((p) => p.tipo === "monstro") ? VEU_ROXO_NO_MAPA : 0;
    if (veu > 0) { ctx.save(); ctx.fillStyle = `rgba(96,40,160,${veu})`; ctx.fillRect(ox, oy, Math.round(W * sc), Math.round(H * sc)); ctx.restore(); }
    nevoaNaTela = cenaTemNevoa(cena.id, CENAS_SEM_NEVOA); // C3: a Vila aparece sem névoa (o estado dela continua gravado)
    if (nevoaNaTela) desenharNevoaPrincipal(ox, oy, sc, t);
    desenharSeta(x0, y0, sc, dpr);
    desenharAviso(ox + mapa.x * sc, oy + (mapa.y - 12) * sc, dpr);
    desenharMinimapa(dpr);
    desenharIris(ox + mapa.x * sc, oy + (mapa.y - 12) * sc);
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
      iris = 0; // volta de uma parada (ou começa): a íris abre em volta do personagem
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
    /** Só para os testes do servidor de desenvolvimento: posição, íris e névoa de um ponto da tela (px do canvas). */
    get posicao() { return { cena: mapa.cena, x: mapa.x, y: mapa.y }; },
    get iris() { return iris; },
    /** Opacidade do véu roxo na cena atual (0 sem monstro pendente). */
    get veuRoxo() { return veu; },
    /** Os bichinhos desenhados no último quadro ("<id da parada>:<quadro>"). */
    get bichinhosDesenhados() { return bichinhosVistos; },
    /** As marcas de parada desenhadas no último quadro (ids; null antes do primeiro quadro). */
    get paradasDesenhadas() { return paradasVistas; },
    /** O quadro do Professor no último desenho ("terrinha_<tira>:<quadro>" ou "provisorio"). */
    get professorQuadro() { return profQuadro; },
    /** O balão da saída fechada que está na tela (ou null) e quantas vezes ele já apareceu nesta aba. */
    get avisoSaida() { return aviso ? aviso.texto : null; },
    get avisosSaida() { return avisosDados; },
    /** Como cada cena apareceu no minimapa no último quadro ("fechado" | "visitado" | "escondido"). */
    get minimapa() { return { ...estadosMinimapa }; },
    /** C3: o último quadro desenhou a névoa sobre a cena? (false na Vila) */
    get nevoaNaTela() { return nevoaNaTela; },
    nevoaEm(id, x, y) { const [i, j] = celulaDoPonto(x, y); return mapa.nevoas[id]?.[j * FW + i] ?? null; },
    pontoDaTela(px, py) { return { x: (px - vista.ox) / vista.sc, y: (py - vista.oy) / vista.sc }; },
    destruir() {
      destruido = true; this.pausar();
      if (cena) { cena.efeitos?.liberar(); }
      cena = null;
    },
  };
}
