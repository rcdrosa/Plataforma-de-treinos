// Jogo Kids: efeitos animados da Vila (fonte, fumaça das chaminés, bandeiras, flores, folhas, pássaros, rio e
// cachoeira). Portado do protótipo (prototipo-referencia.html, "EFEITOS" e "EFEITOS 2"), sem o painel de teste.
// Coordenadas em pixels do cenário (1672 x 941). Só roda no navegador (usa canvas).
import { ALTURA_CENA as H, LARGURA_CENA as W } from "../mascara.mjs";
import { criarProtecao } from "./protecao.mjs";

const rnd = (a, b) => a + Math.random() * (b - a);

const SPLASH = [[800, 452], [874, 452], [842, 451]];
const CHIM = [[509, 110], [579, 82], [395, 289], [995, 145], [1238, 189], [1329, 414], [1127, 541]];
const FLAGS = [[760, 74, 790, 132], [889, 74, 918, 132], [897, 224, 926, 280], [764, 614, 793, 676], [895, 614, 923, 676], [754, 800, 787, 867], [893, 800, 926, 867]];
const FLOWERS = [[786, 394], [912, 408], [741, 438], [930, 434], [774, 498], [890, 507], [808, 506]];
const TREES = [[300, 334, 26, "#f2a6c8"], [580, 396, 22, "#f2a6c8"], [1340, 190, 30, "#f2a6c8"], [955, 160, 24, "#f2a6c8"], [1082, 482, 18, "#8cc43c"], [1455, 690, 26, "#7ab23a"], [232, 150, 26, "#8cc43c"]];
const PERCH = [[638, 402, 494], [1040, 406, 497], [762, 552, 640], [924, 554, 640], [838, 352, 402],
  [509, 108, 124], [579, 80, 96], [395, 287, 303], [995, 143, 159], [1238, 187, 203], [1329, 412, 428], [1127, 539, 555]];
const FLYAREA = [330, 170, 1350, 700];
const BW = 17;
const persp = (y) => 0.5 + 1.0 * (y / 941);
const RIO = [0, 100, 260, 720], WF = [118, 128, 52, 140];

const FS_RIO = `precision highp float;
uniform sampler2D tx,mk;uniform vec2 org;uniform float sc,H,t;uniform vec4 rio;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec2 a=vec2((gl_FragCoord.x-org.x)/sc,(H-gl_FragCoord.y-org.y)/sc);
  vec2 uv=vec2(a.x/rio.z,(a.y)/rio.w);
  if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){discard;}
  float m=texture2D(mk,uv).a;
  if(m<0.02){discard;}
  vec2 w=a+vec2(0.,rio.y);
  float f1=sin(w.y*0.30+t*2.0+sin(w.x*0.11+t*0.8)*2.2);
  float f2=sin(w.x*0.26-t*1.6+sin(w.y*0.09-t*0.6)*2.0);
  vec2 d=vec2(f1*1.9+sin(w.y*0.7+t*3.1)*0.7, f2*1.5+sin(w.x*0.6-t*2.7)*0.6);
  vec2 uv2=uv+d/rio.zw;
  float m2=texture2D(mk,uv2).a;
  vec3 col=texture2D(tx,m2>0.5?uv2:uv).rgb;
  float c1=sin(w.x*0.42+f1*1.6+t*1.4)+sin(w.y*0.37+f2*1.6-t*1.1);
  float c2=sin((w.x+w.y)*0.31+t*1.9+f1)+sin((w.x-w.y)*0.29-t*1.5+f2);
  float c=smoothstep(1.55,2.0,c1)*0.8+smoothstep(1.45,1.95,c2)*0.7;
  col+=vec3(0.55,0.95,1.0)*c*0.42;
  col*=0.93+0.10*f1*f2;
  vec2 cell=floor(w/3.0);float h=hash(cell);
  float tw=pow(max(0.,sin(t*(1.5+h*2.5)+h*40.)),14.);
  vec2 q=fract(w/3.0)-0.5;float sp=tw*smoothstep(0.42,0.0,length(q))*step(0.72,h);
  col+=vec3(1.)*sp*0.9;
  gl_FragColor=vec4(col*m,m);
}`;

/**
 * Cria os efeitos da Vila para uma imagem de cenário (`src`, já carregada; pode ser a versão IA, maior).
 * `aves`: imagem aves.png (opcional). Devolve { desenhar(ctx, cv, ox, oy, sc, t, dt, px, py) }.
 */
export function criarEfeitosVila(src, aves) {
  const ss = src.naturalWidth / W;
  const protegido = criarProtecao();
  const drops = [], smoke = [], rings = [], leaves = [], mist = [];
  let tDrop = 0, tRing = 0, tLeaf = 0, tMist = 0;
  const tSmoke = CHIM.map((_, i) => i * 0.19);
  let ctx = null, cv = null, ox_ = 0, oy_ = 0, sc = 1;
  const X = (a) => ox_ + a * sc, Y = (a) => oy_ + a * sc;
  const vis = (x0, y0, x1, y1) => X(x1) > 0 && X(x0) < cv.width && Y(y1) > 0 && Y(y0) < cv.height;
  const ell = (cx, cy, rx, ry) => { ctx.moveTo(ox_ + (cx + rx) * sc, oy_ + cy * sc); ctx.ellipse(ox_ + cx * sc, oy_ + cy * sc, rx * sc, ry * sc, 0, 0, Math.PI * 2); };

  // Cenário no tamanho original, para medir cores (bandeiras, rio).
  let base = null;
  function cenarioBase() {
    if (!base) {
      base = document.createElement("canvas"); base.width = W; base.height = H;
      base.getContext("2d", { willReadFrequently: true }).drawImage(src, 0, 0, W, H);
    }
    return base.getContext("2d", { willReadFrequently: true });
  }

  const cropCache = new Map();
  function crop(key, x, y, w, h) {
    let c = cropCache.get(key);
    if (!c) {
      c = document.createElement("canvas"); c.width = Math.ceil(w * ss); c.height = Math.ceil(h * ss);
      c.getContext("2d").drawImage(src, x * ss, y * ss, w * ss, h * ss, 0, 0, c.width, c.height); cropCache.set(key, c);
    }
    return c;
  }

  // ---- bandeiras
  let flagBox = null;
  function buildFlagBoxes() {
    const g = cenarioBase();
    flagBox = FLAGS.map(([x0, y0, x1, y1]) => {
      const w = x1 - x0 + 8, h = y1 - y0, D = g.getImageData(x0 - 4, y0, w, h).data; const cnt = new Array(w).fill(0);
      for (let y = 4; y < h; y++) for (let x = 0; x < w; x++) {
        const i = 4 * (y * w + x), r = D[i], gg = D[i + 1], b = D[i + 2];
        if ((b > 140 && r < 110 && b > gg) || (r > 170 && gg < 100 && b < 110) || (r > 210 && gg > 170 && b < 90)) cnt[x]++;
      }
      let a = 0, z = w - 1; while (a < w && cnt[a] < 6) a++; while (z > 0 && cnt[z] < 6) z--;
      return [x0 - 4 + a + 1, x0 - 4 + z];
    });
  }
  function drawFlags(t) {
    if (!flagBox) buildFlagBoxes();
    FLAGS.forEach(([, y0, , y1], i) => {
      const [bx0, bx1] = flagBox[i], BWd = bx1 - bx0, HH = y1 - y0;
      if (BWd <= 0 || !vis(bx0, y0, bx1, y1)) return;
      const c = crop("flag" + i, bx0 - 4, y0, BWd + 8, HH);
      for (let y = 0; y < HH; y++) {
        const k = y / HH;
        let dx = Math.sin(t * 3.6 + i * 1.7 - y * 0.16) * 3.8 * Math.pow(k, 1.2) + Math.sin(t * 1.4 + i) * 1.4 * k + Math.sin(t * 6.5 + i - y * 0.3) * 0.8 * k;
        dx = Math.max(-2.6, Math.min(2.6, dx));
        ctx.drawImage(c, (4 - dx) * ss, y * ss, BWd * ss, ss, X(bx0), Y(y0 + y), BWd * sc, sc + 0.6);
      }
    });
  }

  // ---- flores
  let tmpC = null;
  function drawFlowers(t) {
    const r = 13, N = Math.ceil(2 * r * ss);
    FLOWERS.forEach(([fx, fy], i) => {
      if (!vis(fx - r, fy - r, fx + r, fy + r)) return;
      const c = crop("fl" + i, fx - r, fy - r, 2 * r, 2 * r);
      const s = 1 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 1.3));
      if (!tmpC || tmpC.width !== N) { tmpC = document.createElement("canvas"); tmpC.width = tmpC.height = N; }
      const g = tmpC.getContext("2d"); g.clearRect(0, 0, N, N); g.globalCompositeOperation = "source-over"; g.imageSmoothingEnabled = true;
      g.drawImage(c, N / 2 - N * s / 2, N / 2 - N * s / 2, N * s, N * s);
      g.globalCompositeOperation = "destination-in";
      const gr = g.createRadialGradient(N / 2, N / 2, N * 0.1, N / 2, N / 2, N * 0.5);
      gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.55, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(0, 0, N, N); g.globalCompositeOperation = "source-over";
      ctx.drawImage(tmpC, X(fx - r), Y(fy - r), 2 * r * sc, 2 * r * sc);
    });
  }

  // ---- folhas
  function drawLeaves(t, dt) {
    tLeaf += dt;
    if (tLeaf > 0.11) {
      tLeaf = rnd(-0.03, 0.03);
      const vt = TREES.filter((T) => vis(T[0] - T[2], T[1] - T[2], T[0] + T[2], T[1] + 90));
      if (vt.length && leaves.length < 260) {
        const T = vt[(Math.random() * vt.length) | 0], y = T[1] + rnd(-T[2] * 0.4, T[2] * 0.5);
        leaves.push({ x: T[0] + rnd(-T[2], T[2]), y, y0: y, vy: rnd(7, 13), seed: Math.random() * 6, rot: rnd(0, 6), vr: rnd(-3, 3), col: T[3], land: rnd(32, 62), state: 0, age: 0 });
      }
    }
    for (let i = leaves.length - 1; i >= 0; i--) {
      const l = leaves[i];
      if (l.state === 0) { l.y += l.vy * dt; l.x += (Math.sin(t * 2.2 + l.seed) * 7 + 1.5) * dt; l.rot += l.vr * dt; if (l.y - l.y0 > l.land) { l.state = 1; l.age = 0; } }
      else { l.age += dt; if (l.age > 10.5) { leaves.splice(i, 1); continue; } }
      const a = l.state === 1 ? Math.min(1, (10.5 - l.age) / 2.5) : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(X(l.x), Y(l.y)); ctx.rotate(l.state === 0 ? l.rot : l.rot * 0.3);
      const sq = l.state === 0 ? Math.max(0.35, Math.abs(Math.cos(l.rot * 1.7))) : 0.7;
      ctx.fillStyle = l.col; ctx.fillRect(-1.3 * sc, -0.7 * sc * sq, 2.6 * sc, 1.4 * sc * sq);
      ctx.restore();
    }
  }

  // ---- pássaros (aves.png: 4 aves x 6 quadros, 142 x 118 cada)
  function mkBird(type, i, sz) {
    const b = { type, sz, st: "fly", x: 0, gy: 0, h: 24, th: i * 2.1, om: 0, tm: rnd(6, 12), flap: true, ft: rnd(0.5, 1.5), fr: Math.random() * 6, dir: 1, v: 30, pc: null };
    const pc = PERCH[(i * 3) % PERCH.length]; b.pc = pc; b.x = pc[0] + rnd(-120, 120); b.gy = pc[2] + rnd(-60, 60); return b;
  }
  const birds = [mkBird(0, 0, 1.0), mkBird(3, 1, 0.8), mkBird(1, 2, 1.3), mkBird(2, 3, 0.9), mkBird(0, 4, 1.15), mkBird(1, 5, 0.75)];
  const taken = () => birds.filter((b) => b.st === "perch" || b.st === "land").map((b) => b.pc);
  function drawBird(gx, gy, h, dir, fr, type, tiltv, sz) {
    const k = Math.floor(fr) % 6, s = persp(gy) * (sz || 1), w = BW * s, hh = w * 118 / 142;
    ctx.globalAlpha = Math.max(0.05, 0.22 - h * 0.004); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(X(gx), Y(gy), w * 0.28 * sc, w * 0.06 * sc, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(X(gx), Y(gy - h * persp(gy))); ctx.rotate((tiltv || 0) * dir); ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(aves, k * 142, type * 118, 142, 118, -w * 0.5 * sc, -hh * 0.62 * sc, w * sc, hh * sc);
    ctx.restore();
  }
  function drawBirds(dt, px, py) {
    if (!aves) return;
    dt = Math.max(0, Math.min(dt || 0, 0.05));
    birds.forEach((b) => {
      if (b.st === "perch") {
        b.tm -= dt;
        const near = Math.hypot(b.x - px, b.gy - py) < 30;
        if (b.tm < 0 || near) { b.st = "fly"; b.tm = rnd(6, 13); b.om = 0; b.flap = true; b.ft = rnd(1, 1.8); b.v = 12; b.th = Math.cos(b.th) >= 0 ? -0.6 : -2.5; if (near) b.th = Math.atan2(b.gy - py, b.x - px) - 0.4; }
      } else {
        b.om += -b.om * 0.8 * dt + rnd(-1, 1) * 1.1 * Math.sqrt(dt); b.om = Math.max(-1.1, Math.min(1.1, b.om));
        let wantAlt = b.flap ? 26 : 18;
        if (b.st === "fly") {
          b.tm -= dt;
          const cx = (FLYAREA[0] + FLYAREA[2]) / 2, cy = (FLYAREA[1] + FLYAREA[3]) / 2;
          if (b.x < FLYAREA[0] || b.x > FLYAREA[2] || b.gy < FLYAREA[1] || b.gy > FLYAREA[3]) { const to = Math.atan2(cy - b.gy, cx - b.x); let d = to - b.th; d = Math.atan2(Math.sin(d), Math.cos(d)); b.om += d * dt * 2.2; }
          if (b.tm < 0) { const tk = taken(); const fr = PERCH.filter((q) => !tk.includes(q) && Math.hypot(q[0] - b.x, q[2] - b.gy) < 300); if (fr.length) { b.pc = fr[(Math.random() * fr.length) | 0]; b.st = "land"; } else b.tm = rnd(3, 6); }
        }
        if (b.st === "land") {
          const q = b.pc, tgx = q[0], tgy = q[2], thh = (q[2] - q[1]) / persp(q[2]), d = Math.hypot(tgx - b.x, tgy - b.gy);
          if (d > 16) { const to = Math.atan2(tgy - b.gy, tgx - b.x); let dd = to - b.th; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); b.om = Math.max(-2.2, Math.min(2.2, dd * 2.5)); wantAlt = thh + Math.min(26, (d - 16) * 0.3); }
          else {
            b.x += (tgx - b.x) * dt * 3.2; b.gy += (tgy - b.gy) * dt * 3.2; b.h += (thh - b.h) * dt * 3.2; b.v = Math.max(6, b.v - dt * 20); b.flap = true;
            if (d < 2 && Math.abs(b.h - thh) < 1.5) { b.st = "perch"; b.x = tgx; b.gy = tgy; b.h = thh; b.tm = rnd(4, 9); b.dir = Math.cos(b.th) >= 0 ? 1 : -1; }
          }
        }
        if (b.st !== "perch") {
          b.th += b.om * dt;
          b.ft -= dt; if (b.ft < 0 && b.st !== "land") { b.flap = !b.flap; b.ft = b.flap ? rnd(1.0, 2.0) : rnd(0.6, 1.4); }
          const vt = b.st === "land" ? 30 : (b.flap ? 36 : 28); b.v += (vt - b.v) * dt * 1.5;
          const fin = b.st === "land" && Math.hypot(b.pc[0] - b.x, b.pc[2] - b.gy) <= 16;
          if (!fin) { b.x += Math.cos(b.th) * b.v * dt; b.gy += Math.sin(b.th) * b.v * dt * 0.6; b.h += Math.max(-9, Math.min(9, (wantAlt - b.h) * 1.2)) * dt; }
          if (b.flap) b.fr += dt * (b.st === "land" ? 8 : 11); else b.fr = 2;
          if (Math.abs(Math.cos(b.th)) > 0.2) b.dir = Math.cos(b.th) >= 0 ? 1 : -1;
        }
      }
      if (!vis(b.x - 30, b.gy - b.h - 30, b.x + 30, b.gy + 10)) return;
      if (b.st === "perch") drawBird(b.x, b.gy, b.h, b.dir, 5, b.type, -0.5, b.sz * 0.85);
      else drawBird(b.x, b.gy, b.h, b.dir, b.fr, b.type, b.flap ? -0.04 : 0.06, b.sz);
    });
  }

  // ---- rio e cachoeira (máscaras feitas pela cor da própria arte)
  let rioMask = null, wfMask = null, rioWhite = null, rioLayer = null, wfCv = null;
  const rioPts = [];
  function buildMasks() {
    const g0 = cenarioBase();
    const [rx, ry, rw, rh] = RIO;
    const D = g0.getImageData(rx, ry, rw, rh).data;
    rioMask = document.createElement("canvas"); rioMask.width = rw; rioMask.height = rh;
    const mg = rioMask.getContext("2d"); const M = mg.createImageData(rw, rh);
    for (let i = 0; i < rw * rh; i++) {
      const r = D[4 * i], gg = D[4 * i + 1], b = D[4 * i + 2];
      const w = b > 120 && gg > 120 && r < 130 && Math.abs(gg - b) < 50 && ((gg + b) / 2 - r) > 70;
      if (w) { M.data[4 * i + 3] = 255; if (i % 40 === 0) rioPts.push([i % rw, ry + ((i / rw) | 0)]); }
    }
    mg.putImageData(M, 0, 0);
    const [wx, wy, ww, wh] = WF;
    const D2 = g0.getImageData(wx, wy, ww, wh).data;
    wfMask = document.createElement("canvas"); wfMask.width = ww; wfMask.height = wh;
    const wg = wfMask.getContext("2d"); const M2 = wg.createImageData(ww, wh);
    for (let i = 0; i < ww * wh; i++) if (D2[4 * i + 2] > 200 && D2[4 * i + 1] > 185 && D2[4 * i] > 120) M2.data[4 * i + 3] = 255;
    wg.putImageData(M2, 0, 0);
  }
  let GL = null, glCv = null, glFail = false, glTex = null, glMaskTex = null, glProg = null; const glLoc = {};
  function glInit() {
    try {
      glCv = document.createElement("canvas"); glCv.width = cv.width; glCv.height = cv.height;
      GL = glCv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!GL) { glFail = true; return; }
      const mk = (ty, s) => { const sh = GL.createShader(ty); GL.shaderSource(sh, s); GL.compileShader(sh); if (!GL.getShaderParameter(sh, GL.COMPILE_STATUS)) throw new Error(GL.getShaderInfoLog(sh) || "shader"); return sh; };
      glProg = GL.createProgram(); GL.attachShader(glProg, mk(GL.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}")); GL.attachShader(glProg, mk(GL.FRAGMENT_SHADER, FS_RIO)); GL.linkProgram(glProg);
      if (!GL.getProgramParameter(glProg, GL.LINK_STATUS)) throw new Error("link");
      // eslint-disable-next-line react-hooks/rules-of-hooks -- é o WebGL (gl.useProgram), não um hook do React
      GL.useProgram(glProg);
      const buf = GL.createBuffer(); GL.bindBuffer(GL.ARRAY_BUFFER, buf); GL.bufferData(GL.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), GL.STATIC_DRAW);
      const pl = GL.getAttribLocation(glProg, "p"); GL.enableVertexAttribArray(pl); GL.vertexAttribPointer(pl, 2, GL.FLOAT, false, 0, 0);
      ["tx", "mk", "org", "sc", "H", "t", "rio"].forEach((n) => { glLoc[n] = GL.getUniformLocation(glProg, n); });
      GL.enable(GL.BLEND); GL.blendFunc(GL.ONE, GL.ONE_MINUS_SRC_ALPHA);
    } catch { glFail = true; GL = null; }
  }
  function mkTex(c) {
    const tx = GL.createTexture(); GL.bindTexture(GL.TEXTURE_2D, tx); GL.texImage2D(GL.TEXTURE_2D, 0, GL.RGBA, GL.RGBA, GL.UNSIGNED_BYTE, c);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MIN_FILTER, GL.LINEAR); GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MAG_FILTER, GL.LINEAR);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_WRAP_S, GL.CLAMP_TO_EDGE); GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_WRAP_T, GL.CLAMP_TO_EDGE); return tx;
  }
  function drawRioGL(t) {
    if (glFail) return false;
    if (!GL) { glInit(); if (!GL) return false; }
    if (glCv.width !== cv.width || glCv.height !== cv.height) { glCv.width = cv.width; glCv.height = cv.height; }
    const x0 = Math.max(0, Math.floor(X(0))), y0 = Math.max(0, Math.floor(Y(RIO[1]))), x1 = Math.min(cv.width, Math.ceil(X(RIO[2]))), y1 = Math.min(cv.height, Math.ceil(Y(RIO[1] + RIO[3])));
    if (x1 <= x0 || y1 <= y0) return true;
    if (!glTex) {
      const raw = document.createElement("canvas"); raw.width = RIO[2] * ss; raw.height = RIO[3] * ss;
      raw.getContext("2d").drawImage(src, RIO[0] * ss, RIO[1] * ss, RIO[2] * ss, RIO[3] * ss, 0, 0, raw.width, raw.height); glTex = mkTex(raw);
    }
    if (!glMaskTex) glMaskTex = mkTex(rioMask);
    // eslint-disable-next-line react-hooks/rules-of-hooks -- é o WebGL (gl.useProgram), não um hook do React
    GL.useProgram(glProg);
    GL.activeTexture(GL.TEXTURE0); GL.bindTexture(GL.TEXTURE_2D, glTex); GL.uniform1i(glLoc.tx, 0);
    GL.activeTexture(GL.TEXTURE1); GL.bindTexture(GL.TEXTURE_2D, glMaskTex); GL.uniform1i(glLoc.mk, 1);
    GL.uniform2f(glLoc.org, X(0), Y(RIO[1])); GL.uniform1f(glLoc.sc, sc); GL.uniform1f(glLoc.H, cv.height); GL.uniform1f(glLoc.t, t); GL.uniform4f(glLoc.rio, RIO[0], RIO[1], RIO[2], RIO[3]);
    GL.viewport(0, 0, glCv.width, glCv.height); GL.disable(GL.SCISSOR_TEST); GL.clearColor(0, 0, 0, 0); GL.clear(GL.COLOR_BUFFER_BIT);
    GL.drawArrays(GL.TRIANGLE_STRIP, 0, 4);
    ctx.drawImage(glCv, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    return true;
  }
  function drawRio(t, dt) {
    if (!vis(0, 100, 260, 820) && !vis(100, 120, 180, 280)) return;
    if (!rioMask) buildMasks();
    if (!rioLayer) {
      const [rx, ry, rw, rh] = RIO; rioLayer = document.createElement("canvas"); rioLayer.width = rw * ss; rioLayer.height = rh * ss;
      const g = rioLayer.getContext("2d"); g.drawImage(src, rx * ss, ry * ss, rw * ss, rh * ss, 0, 0, rioLayer.width, rioLayer.height);
      g.globalCompositeOperation = "destination-in"; g.imageSmoothingEnabled = true; g.drawImage(rioMask, 0, 0, rioLayer.width, rioLayer.height);
    }
    if (!drawRioGL(t)) {
      const y0 = Math.max(RIO[1], Math.floor(-oy_ / sc) - 2), y1 = Math.min(RIO[1] + RIO[3], Math.ceil((cv.height - oy_) / sc) + 2), st = 2;
      for (let y = y0; y < y1; y += st) {
        const dx = 1.7 * Math.sin(t * 1.9 + y * 0.33) + 0.9 * Math.sin(t * 3.4 + y * 0.8);
        ctx.drawImage(rioLayer, dx * ss, (y - RIO[1]) * ss, RIO[2] * ss, st * ss, X(0), Y(y), RIO[2] * sc, st * sc + 0.6);
      }
      if (!rioWhite) { rioWhite = document.createElement("canvas"); rioWhite.width = rioMask.width; rioWhite.height = rioMask.height; const wg = rioWhite.getContext("2d"); wg.drawImage(rioMask, 0, 0); wg.globalCompositeOperation = "source-in"; wg.fillStyle = "#e8fbff"; wg.fillRect(0, 0, rioWhite.width, rioWhite.height); }
      for (let y = y0; y < y1; y += 3) {
        const a = Math.pow(Math.max(0, Math.sin(t * 2.6 - y * 0.22 + Math.sin(y * 0.05) * 2)), 3) * 0.26 + Math.pow(Math.max(0, Math.sin(t * 1.7 + y * 0.37)), 6) * 0.18;
        if (a < 0.03) continue;
        ctx.globalAlpha = a; ctx.drawImage(rioWhite, 0, y - RIO[1], RIO[2], 3, X(0), Y(y), RIO[2] * sc, 3 * sc + 0.6);
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 34 && rioPts.length; i++) {
        const a = Math.pow(Math.max(0, Math.sin(t * 2.4 + i * 2.1)), 8); if (a < 0.05) continue;
        const p = rioPts[(i * 131 + Math.floor((t * 2.4 + i * 2.1) / 6.2832) * 17) % rioPts.length];
        ctx.fillStyle = `rgba(255,255,255,${0.75 * a})`; ctx.fillRect(X(p[0]) - sc, Y(p[1]) - sc * 0.25, 2 * sc, sc * 0.5); ctx.fillRect(X(p[0]) - sc * 0.25, Y(p[1]) - sc, sc * 0.5, 2 * sc);
      }
    }
    const [wx, wy, ww, wh] = WF, K = 3;
    if (vis(wx, wy, wx + ww, wy + wh)) {
      if (!wfCv) { wfCv = document.createElement("canvas"); wfCv.width = ww * K; wfCv.height = wh * K; }
      const g = wfCv.getContext("2d"); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, wfCv.width, wfCv.height);
      for (let k = 0; k < 26; k++) {
        const x = ((k * 53) % ww) * K, yy = ((t * (26 + (k % 5) * 5) + k * 29) % (wh + 14)) - 14;
        const gr = g.createLinearGradient(0, yy * K, 0, (yy + 14) * K); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr; g.fillRect(x, yy * K, K * 1.6, 14 * K);
      }
      g.globalCompositeOperation = "destination-in"; g.imageSmoothingEnabled = true; g.drawImage(wfMask, 0, 0, wfCv.width, wfCv.height); g.globalCompositeOperation = "source-over";
      ctx.drawImage(wfCv, X(wx), Y(wy), ww * sc, wh * sc);
      tMist += dt; while (tMist > 0.12) { tMist -= 0.12; mist.push({ x: rnd(124, 158), y: rnd(250, 262), t: 0, l: rnd(1.2, 2.0), vx: rnd(-3, 3) }); }
      for (let i = mist.length - 1; i >= 0; i--) {
        const m = mist[i]; m.t += dt; if (m.t > m.l) { mist.splice(i, 1); continue; }
        m.y -= dt * 7; m.x += m.vx * dt; const k = m.t / m.l, r = (2 + 3 * k) * sc, a = 0.28 * Math.sin(Math.PI * k);
        const gr = ctx.createRadialGradient(X(m.x), Y(m.y), 0, X(m.x), Y(m.y), r); gr.addColorStop(0, `rgba(240,252,255,${a})`); gr.addColorStop(1, "rgba(240,252,255,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), r, 0, 7); ctx.fill();
      }
    }
  }

  // ---- fonte
  let water = null;
  function getWater() {
    if (!water) { water = document.createElement("canvas"); water.width = 140 * ss; water.height = 90 * ss; water.getContext("2d").drawImage(src, 770 * ss, 384 * ss, 140 * ss, 90 * ss, 0, 0, 140 * ss, 90 * ss); }
    return water;
  }
  function drawFonte(t, dt) {
    if (!vis(740, 330, 940, 490)) return;
    ctx.save(); ctx.beginPath();
    ell(838, 446, 63, 22); ell(837, 399, 27, 10); ell(838, 442, 27, 20);
    ctx.clip("evenodd");
    const amp = 0.55, wc = getWater();
    for (let y = 422; y <= 470; y++) { const dx = amp * Math.sin(t * 1.7 + y * 0.55) + amp * 0.5 * Math.sin(t * 2.9 + y * 1.3); ctx.drawImage(wc, dx * ss, (y - 384) * ss, 140 * ss, ss, X(770), Y(y), 140 * sc, sc + 0.6); }
    for (let y = 386; y <= 412; y++) { const dx = amp * 0.8 * Math.sin(t * 2.1 + y * 0.7); ctx.drawImage(wc, (36 + dx) * ss, (y - 384) * ss, 64 * ss, ss, X(806), Y(y), 64 * sc, sc + 0.6); }
    for (let i = 0; i < 9; i++) {
      const ph = t * 0.6 + i * 0.37, a = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.9);
      const bx = 838 + Math.cos(ph * 2 + i) * 50, by = 446 + Math.sin(ph * 2 + i) * 14;
      ctx.fillStyle = `rgba(255,255,255,${0.35 * a})`; ctx.fillRect(X(bx), Y(by), sc * 3.2, sc * 0.9);
    }
    tRing += dt; if (tRing > 0.55) { tRing = 0; const p = SPLASH[(Math.random() * 3) | 0]; rings.push({ x: p[0], y: p[1], t: 0 }); }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.t += dt; if (r.t > 1.6) { rings.splice(i, 1); continue; }
      const k = r.t / 1.6; ctx.strokeStyle = `rgba(235,250,255,${0.5 * (1 - k)})`; ctx.lineWidth = Math.max(1, sc * 0.5);
      ctx.beginPath(); ctx.ellipse(X(r.x), Y(r.y), (3 + k * 16) * sc, (3 + k * 16) * 0.38 * sc, 0, 0, 7); ctx.stroke();
    }
    ctx.restore();
    const streams = [[802, 405, 450, 2.6], [872, 405, 450, 2.6], [822, 377, 398, 1.6], [853, 377, 398, 1.6]];
    streams.forEach(([sx, y0, y1, w], j) => {
      const L = y1 - y0;
      for (let k = 0; k < 7; k++) { const yy = y0 + ((t * 38 + k * L / 7 + j * 5) % L), h = Math.min(5, y1 - yy); ctx.fillStyle = "rgba(225,246,255,0.5)"; ctx.fillRect(X(sx + Math.sin(yy * 0.7 + j) * 0.5 - w / 2), Y(yy), sc * w, sc * Math.max(0.5, h)); }
    });
    tDrop += dt; while (tDrop > 0.03) { tDrop -= 0.03; const p = SPLASH[(Math.random() * 3) | 0]; drops.push({ x: p[0] + rnd(-4, 4), y: p[1], vx: rnd(-9, 9), vy: -rnd(14, 30), t: 0, l: rnd(0.35, 0.7) }); }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.t += dt; if (d.t > d.l) { drops.splice(i, 1); continue; }
      d.vy += 90 * dt; d.x += d.vx * dt; d.y += d.vy * dt; const a = 1 - d.t / d.l;
      ctx.fillStyle = `rgba(240,252,255,${0.85 * a})`; ctx.fillRect(X(d.x), Y(d.y), Math.max(1, sc * 0.9), Math.max(1, sc * 0.9));
    }
    const tw = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * tw})`; const sx = X(838), sy = Y(349), r = sc * (1 + 1.5 * tw);
    ctx.fillRect(sx - r, sy - sc * 0.3, 2 * r, sc * 0.6); ctx.fillRect(sx - sc * 0.3, sy - r, sc * 0.6, 2 * r);
  }

  // ---- fumaça
  function drawFumaca(dt) {
    CHIM.forEach((c, i) => { tSmoke[i] += dt; if (tSmoke[i] > 0.14 && vis(c[0] - 60, c[1] - 90, c[0] + 60, c[1] + 5)) { tSmoke[i] = rnd(-0.1, 0.1); smoke.push({ sz: rnd(0.75, 1.3), x: c[0] + rnd(-1, 1), y: c[1], t: 0, l: rnd(4.5, 6.2), seed: Math.random() * 6 }); } });
    for (let i = smoke.length - 1; i >= 0; i--) {
      const q = smoke[i]; q.t += dt; if (q.t > q.l) { smoke.splice(i, 1); continue; }
      const k = q.t / q.l; q.y -= dt * (17 - 5 * k); q.x += dt * (3 + 9 * k * k) + Math.sin(q.t * 1.6 + q.seed) * dt * (2 + 14 * k) + Math.sin(q.t * 4.1 + q.seed * 2) * dt * 3 * k;
      const r = (3.2 + 15 * Math.pow(k, 0.8)) * q.sz * sc, a = 0.85 * Math.sin(Math.PI * Math.min(1, k * 1.25)) * (1 - k * 0.3);
      const g = ctx.createRadialGradient(X(q.x), Y(q.y), 0, X(q.x), Y(q.y), r);
      g.addColorStop(0, `rgba(250,250,250,${a})`); g.addColorStop(0.55, `rgba(240,240,240,${a * 0.6})`); g.addColorStop(1, "rgba(240,240,240,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), r, 0, 7); ctx.fill();
    }
  }

  return {
    desenhar(c2d, canvas, ox, oy, scp, t, dtQuadro, px, py) {
      ctx = c2d; cv = canvas; ox_ = ox; oy_ = oy; sc = scp;
      // intervalo nunca negativo nem NaN: com intervalo negativo, a fumaça recém-nascida ficava com idade negativa e
      // Math.pow(idade, 0.8) = NaN no raio do gradiente (relatos de 21/12/2026). O motor já manda >= 0; isto é a garantia.
      const dt = Number.isFinite(dtQuadro) ? Math.max(0, Math.min(0.05, dtQuadro)) : 0;
      // cada efeito é protegido: um que falha é pulado (aviso no console uma vez) e os outros continuam
      const efeito = (nome, desenhar) => protegido(nome, () => { ctx.save(); try { desenhar(); } finally { ctx.restore(); } });
      efeito("fonte", () => drawFonte(t, dt));
      efeito("flores", () => drawFlowers(t));
      efeito("bandeiras", () => drawFlags(t));
      efeito("rio e cachoeira", () => drawRio(t, dt));
      efeito("fumaça das chaminés", () => drawFumaca(dt));
      efeito("folhas", () => drawLeaves(t, dt));
      efeito("pássaros", () => drawBirds(dt, px, py));
    },
    liberar() { base = null; cropCache.clear(); water = null; rioLayer = null; glTex = null; GL = null; glCv = null; },
  };
}
