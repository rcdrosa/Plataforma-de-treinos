// Jogo Kids: bichos do Gelo (uma raposa e dois arminhos) que andam só no caminho e fogem do personagem.
// Portado do protótipo (prototipo-referencia.html, "fauna do Gelo"). Sprites: fox_192.png e erm_192.png
// (6 quadros x 5 linhas de 192 px). Sem os arquivos, o Gelo fica sem bichos.
import { andavel } from "../mascara.mjs";

const rnd = (a, b) => a + Math.random() * (b - a);
const SPR = {
  fox: { anc: [[113, 152], [112, 149], [102, 128], [100, 125], [105, 137]], cell: 46, stride: 30, v: 20, vf: 58 },
  erm: { anc: [[113, 155], [108, 150], [99, 122], [98, 127], [100, 140]], cell: 34, stride: 21, v: 46, vf: 70 },
};
const SPOTS = [[838, 640], [838, 430], [838, 720], [300, 600], [160, 520], [1100, 500], [1480, 520], [760, 170], [1250, 330], [560, 430], [1010, 330], [330, 690]];

function angd(a, b) { let d = b - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return d; }

/** `mascara`: caminho do Gelo; `imagens`: { fox, erm } (HTMLImageElement ou null). */
export function criarFaunaGelo(mascara, imagens) {
  const walk = (x, y) => andavel(mascara, x, y);
  function nearWalk(x, y) {
    for (let r = 0; r < 60; r += 3) for (let a = 0; a < 6.3; a += 0.5) { const xx = x + Math.cos(a) * r, yy = y + Math.sin(a) * r; if (walk(xx, yy)) return [xx, yy]; }
    return [838, 560];
  }
  function mkAn(k, i) {
    const sp = SPOTS[(i * 5 + 2) % SPOTS.length], p = nearWalk(sp[0] + rnd(-20, 20), sp[1] + rnd(-20, 20));
    const th = rnd(0, 6.28);
    return { k, x: p[0], y: p[1], th, fa: th, v: 0, st: "idle", tm: rnd(0.5, 2.5), ph: Math.random() * 6, fl: 0 };
  }
  const bichos = [mkAn("fox", 0), mkAn("erm", 1), mkAn("erm", 2)].filter((a) => imagens[a.k]);

  function stepAn(a, dt, px, py) {
    const S0 = SPR[a.k], fox = a.k === "fox";
    const dp = Math.hypot(a.x - px, a.y - py);
    if (dp < (fox ? 70 : 85) && a.fl <= 0) { a.fl = rnd(1.2, 2.2); a.st = "flee"; a.tm = a.fl; a.th = Math.atan2(a.y - py, a.x - px); }
    if (a.fl > 0) { a.fl -= dt; if (a.fl <= 0) { a.st = "idle"; a.tm = rnd(0.8, 2); } }
    a.tm -= dt;
    if (a.st === "idle" && a.tm <= 0) { a.st = "walk"; a.tm = fox ? rnd(4, 9) : rnd(0.7, 1.5); a.th += rnd(-1.2, 1.2); }
    else if (a.st === "walk" && a.tm <= 0) { a.st = "idle"; a.tm = fox ? rnd(1.5, 4) : rnd(0.6, 2.2); }
    const moving = a.st !== "idle";
    const tv = a.st === "flee" ? S0.vf : S0.v;
    if (moving) a.v += (tv - a.v) * Math.min(1, dt * 4); else a.v = Math.max(0, a.v - S0.v * dt * 5);
    if (a.v > 0.5) {
      if (a.st === "walk") a.th += (Math.random() - 0.5) * 1.6 * Math.sqrt(dt) * 2;
      const L = a.v * 0.35 + 12, f = walk(a.x + Math.cos(a.th) * L, a.y + Math.sin(a.th) * L) && walk(a.x + Math.cos(a.th) * L * 1.8, a.y + Math.sin(a.th) * L * 1.8);
      if (!f) {
        let best = null;
        for (const o of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2.0, -2.0, 2.6, -2.6, 3.14]) { const q = a.th + o; if (walk(a.x + Math.cos(q) * L, a.y + Math.sin(q) * L)) { best = o; break; } }
        if (best === null) best = 3.14; a.th += Math.sign(best || 1) * Math.min(Math.abs(best), dt * 6);
      } else {
        const l = walk(a.x + Math.cos(a.th - 1.2) * 10, a.y + Math.sin(a.th - 1.2) * 10), r = walk(a.x + Math.cos(a.th + 1.2) * 10, a.y + Math.sin(a.th + 1.2) * 10);
        if (l && !r) a.th -= dt * 1.2; else if (r && !l) a.th += dt * 1.2;
      }
      const nx = a.x + Math.cos(a.th) * a.v * dt, ny = a.y + Math.sin(a.th) * a.v * dt * 0.8;
      if (walk(nx, ny)) { a.x = nx; a.y = ny; a.ph += a.v * dt / S0.stride; } else { a.th += 3.14 * 0.5; a.v *= 0.5; }
    }
    a.fa += angd(a.fa, a.th) * Math.min(1, dt * 7);
  }
  function drawAn(ctx, a, ox, oy, sc) {
    const S0 = SPR[a.k], img = imagens[a.k];
    const X = (v) => ox + v * sc, Y = (v) => oy + v * sc;
    const d = ((a.fa * 180 / Math.PI) % 360 + 360) % 360;
    const sec = Math.round(d / 45) % 8;
    const rowOf = [2, 3, 4, 3, 2, 1, 0, 1][sec], flip = (sec === 3 || sec === 4 || sec === 5);
    const fr = a.v > 0.5 ? Math.floor(a.ph) % 6 : 0;
    const pp = 0.8 + 0.4 * (a.y / 941), w = S0.cell * pp, k = w / 192, an = S0.anc[rowOf];
    ctx.fillStyle = "rgba(20,20,40,.28)"; ctx.beginPath(); ctx.ellipse(X(a.x), Y(a.y), w * 0.30 * sc, w * 0.085 * sc, 0, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(X(a.x), Y(a.y)); ctx.scale(flip ? -1 : 1, 1);
    ctx.drawImage(img, fr * 192, rowOf * 192, 192, 192, -an[0] * k * sc, -an[1] * k * sc, w * sc, w * sc); ctx.restore();
  }
  return {
    desenhar(ctx, ox, oy, sc, dt, px, py) {
      for (const a of bichos) stepAn(a, dt, px, py);
      [...bichos].sort((p, q) => p.y - q.y).forEach((a) => drawAn(ctx, a, ox, oy, sc));
    },
  };
}
