// Planeta Terrinha: o dado D20 em 3D (protótipo aprovado: referencias/dado-3d do pacote v3). Cristal roxo com
// gravura dourada; rola, quica e para com a face N virada para a tela; dá para arrastar para girar.
// Este arquivo é o ÚNICO que importa o three.js, e só é carregado (import dinâmico) na tela do dado: o three não
// entra no pacote principal do site. Sem WebGL, `criarDado3D` lança erro e a tela usa o dado 2D.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Dado3D = { rolar(): void; destruir(): void };
type Face = { n: THREE.Vector3; tris: number[]; pts: THREE.Vector3[]; up: THREE.Vector3; num: number };

const CELL = 512, COLS = 5;
const COR = ["#2a0f4a", "#4b1f7a"] as const; // roxo do protótipo
const OURO = "#e9c46a";

/** Agrupa os triângulos de mesma normal em faces (o icosaedro tem 20). Exportada só para o teste (tests/kids-dado-3d-faces.test.mjs). */
export function agruparFaces(geo0: THREE.BufferGeometry) {
  // o icosaedro do three já vem sem índice: pedir a versão sem índice de novo só gerava o aviso (e devolvia a mesma)
  const geo = geo0.index ? geo0.toNonIndexed() : geo0;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const fs: Face[] = [];
  for (let t = 0; t < p.count / 3; t += 1) {
    const a = new THREE.Vector3().fromBufferAttribute(p, t * 3), b = new THREE.Vector3().fromBufferAttribute(p, t * 3 + 1), c = new THREE.Vector3().fromBufferAttribute(p, t * 3 + 2);
    const nr = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    let f = fs.find((x) => x.n.dot(nr) > 0.999);
    if (!f) { f = { n: nr, tris: [], pts: [], up: new THREE.Vector3(), num: 0 }; fs.push(f); }
    f.tris.push(t);
    for (const v of [a, b, c]) if (!f.pts.some((q) => q.distanceTo(v) < 1e-4)) f.pts.push(v.clone());
  }
  return { geo, fs };
}

function estrela(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.38 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function lua(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, Math.PI * 2, true); g.fill("evenodd");
}
/** Uma face no atlas: fundo em degradê, moldura dupla dourada, sóis, estrelas, luas e o número. */
function desenharFace(g: CanvasRenderingContext2D, m: CanvasRenderingContext2D, P: number[][], ox: number, oy: number, num: number) {
  for (const ctx of [g, m]) {
    const ouro = ctx === g ? OURO : "#fff";
    ctx.save();
    if (ctx === g) {
      const gr = ctx.createRadialGradient(ox, oy - 40, 10, ox, oy, CELL * 0.5);
      gr.addColorStop(0, COR[1]); gr.addColorStop(1, COR[0]);
      ctx.fillStyle = gr; ctx.beginPath(); P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = ouro; ctx.fillStyle = ouro; ctx.lineJoin = "round";
    for (const [k, lw] of [[0.84, 5], [0.76, 2.2]]) {
      ctx.lineWidth = lw; ctx.beginPath();
      P.forEach(([x, y], i) => { const X = ox + (x - ox) * k, Y = oy + (y - oy) * k; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.stroke();
    }
    P.forEach(([x, y]) => {
      const X = ox + (x - ox) * 0.66, Y = oy + (y - oy) * 0.66, a0 = Math.atan2(oy - y, ox - x);
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(X, Y, 11, a0 - 1.1, a0 + 1.1); ctx.stroke();
      estrela(ctx, ox + (x - ox) * 0.93, oy + (y - oy) * 0.93, 12);
    });
    ctx.lineWidth = 1.5;
    P.forEach(([x, y], i) => { const [x2, y2] = P[(i + 1) % P.length]; lua(ctx, ox + ((x + x2) / 2 - ox) * 0.8, oy + ((y + y2) / 2 - oy) * 0.8, 7); });
    ctx.font = '700 118px Georgia,"Times New Roman",serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (ctx === g) { ctx.shadowColor = "#000a"; ctx.shadowBlur = 6; }
    ctx.fillText(String(num), ox, oy + 6); ctx.shadowBlur = 0;
    if (num === 6 || num === 9) ctx.fillRect(ox - 22, oy + 118 * 0.42, 44, 6);
    ctx.restore();
  }
}

/** O cristal com os números `rotulos` (um por face, na ordem das faces da geometria). */
function montar(rotulos: readonly number[]) {
  const { geo, fs } = agruparFaces(new THREE.IcosahedronGeometry(1.4));
  const rows = Math.ceil(fs.length / COLS), W = CELL * COLS, H = CELL * rows;
  const cc = document.createElement("canvas"); cc.width = W; cc.height = H; const g = cc.getContext("2d");
  const mc = document.createElement("canvas"); mc.width = W; mc.height = H; const m = mc.getContext("2d");
  if (!g || !m) throw new Error("sem canvas 2D");
  g.fillStyle = COR[0]; g.fillRect(0, 0, W, H); m.fillStyle = "#000"; m.fillRect(0, 0, W, H);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  fs.forEach((f, k) => {
    const cen = f.pts.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / f.pts.length);
    let ref = new THREE.Vector3(0, 1, 0);
    if (Math.abs(f.n.dot(ref)) > 0.9) ref = new THREE.Vector3(0, 0, -1);
    const up = ref.clone().sub(f.n.clone().multiplyScalar(ref.dot(f.n))).normalize();
    const rt = up.clone().cross(f.n).normalize();
    f.up = up; f.num = rotulos[k % rotulos.length];
    const p2 = f.pts.map((v) => { const d = v.clone().sub(cen); return { x: d.dot(rt), y: d.dot(up) }; });
    p2.sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
    const R = Math.max(...p2.map((q) => Math.hypot(q.x, q.y))), s = (CELL * 0.47) / R;
    const ox = (k % COLS) * CELL + CELL / 2, oy = Math.floor(k / COLS) * CELL + CELL / 2;
    desenharFace(g, m, p2.map((q) => [ox + q.x * s, oy - q.y * s]), ox, oy, f.num);
    for (const t of f.tris) for (let j = 0; j < 3; j += 1) {
      const i = t * 3 + j;
      const v = new THREE.Vector3().fromBufferAttribute(pos, i).sub(cen);
      uv[i * 2] = (ox + v.dot(rt) * s) / W; uv[i * 2 + 1] = 1 - (oy - v.dot(up) * s) / H;
    }
  });
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const tx = new THREE.CanvasTexture(cc); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const mt = new THREE.CanvasTexture(mc);
  const mat = new THREE.MeshPhysicalMaterial({ map: tx, metalnessMap: mt, metalness: 1, roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.38, emissiveMap: mt, emissive: new THREE.Color("#3a2600"), emissiveIntensity: 0.35 });
  return { mesh: new THREE.Mesh(geo, mat), fs, texturas: [tx, mt] };
}

/** Rotação que leva a normal da face para a câmera (+z) e o "cima" da face para +y. */
function quatAlvo(f: Face) {
  const q1 = new THREE.Quaternion().setFromUnitVectors(f.n, new THREE.Vector3(0, 0, 1));
  const up = f.up.clone().applyQuaternion(q1);
  const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(up.x, up.y));
  return q2.multiply(q1);
}

/**
 * Monta o dado no `canvas`. `rotulos`: os 20 números (facesDoDado); `alvo`: a face (índice) que tem de parar virada
 * para a tela; `aoParar` é chamado quando ela para. Lança erro se o navegador não tem WebGL.
 */
export function criarDado3D(canvas: HTMLCanvasElement, { rotulos, alvo, aoParar }: { rotulos: readonly number[]; alvo: number; aoParar: () => void }): Dado3D {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const ambiente = pm.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = ambiente.texture;
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  cam.position.set(0, 0, 8.4);
  const luz = new THREE.DirectionalLight(0xfff1d6, 2.2); luz.position.set(3, 4, 5); scene.add(luz);
  const contra = new THREE.DirectionalLight(0x9db4ff, 1.4); contra.position.set(-4, 2, -3); scene.add(contra);
  scene.add(new THREE.AmbientLight(0x6a5a90, 0.35));
  const { mesh, fs, texturas } = montar(rotulos);
  mesh.rotation.set(0.5, 0.7, 0.1);
  scene.add(mesh);
  const faceAlvo = fs[Math.max(0, Math.min(fs.length - 1, alvo))];

  function medir() {
    const W = canvas.clientWidth || 420, H = canvas.clientHeight || 420;
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    const tg = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.position.z = (3.0 * H) / (Math.min(H * 0.82, W * 0.82) * 2 * tg);
    cam.updateProjectionMatrix();
  }
  medir();
  const observador = new ResizeObserver(medir);
  observador.observe(canvas);

  // 0 = solto (gira devagar ou pelo arrasto), 1 = rolando, 2 = assentando na face, 3 = parado na face N
  let fase = 0, t0 = 0, ultimo = performance.now(), quadro = 0;
  const giro = new THREE.Vector3();
  let qIni: THREE.Quaternion | null = null, qFim: THREE.Quaternion | null = null;
  let arrasto: { x: number; y: number } | null = null;
  canvas.dataset.fase = "solto";

  const aoApertar = (e: PointerEvent) => { if (fase !== 1 && fase !== 2) { arrasto = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); } };
  const aoSoltar = () => { arrasto = null; };
  const aoMover = (e: PointerEvent) => {
    if (!arrasto) return;
    const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
    arrasto = { x: e.clientX, y: e.clientY };
    mesh.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(dy * 0.01, dx * 0.01, 0)));
  };
  canvas.addEventListener("pointerdown", aoApertar);
  window.addEventListener("pointerup", aoSoltar);
  window.addEventListener("pointermove", aoMover);

  /** O número da face cuja normal, depois da rotação real do dado, aponta mais para a câmera (+z). */
  function faceVoltadaParaTela() {
    let melhor = fs[0], z = -Infinity;
    for (const f of fs) { const nz = f.n.clone().applyQuaternion(mesh.quaternion).z; if (nz > z) { z = nz; melhor = f; } }
    return melhor.num;
  }

  function laco(t: number) {
    const dt = Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
    if (fase === 1) {
      const e = (t - t0) / 1000, k = Math.exp(-e * 1.6);
      mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(giro.clone().normalize(), giro.length() * k * dt));
      mesh.position.y = Math.abs(Math.sin(e * 7)) * 1.2 * Math.exp(-e * 2.2);
      mesh.position.x = Math.sin(e * 3) * 0.25 * k;
      if (e > 1.7) { fase = 2; t0 = t; qIni = mesh.quaternion.clone(); qFim = quatAlvo(faceAlvo); }
    } else if (fase === 2 && qIni && qFim) {
      const e = Math.min(1, (t - t0) / 650), s = 1 - Math.pow(1 - e, 3);
      mesh.quaternion.slerpQuaternions(qIni, qFim, s);
      mesh.position.y *= 0.85; mesh.position.x *= 0.85;
      if (e >= 1) {
        fase = 3; mesh.position.set(0, 0, 0);
        canvas.dataset.fase = "parado"; canvas.dataset.face = String(faceVoltadaParaTela());
        aoParar();
      }
    } else if (fase === 0 && !arrasto) {
      mesh.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), dt * 0.25);
    }
    renderer.render(scene, cam);
    quadro = requestAnimationFrame(laco);
  }
  quadro = requestAnimationFrame(laco);

  return {
    rolar() {
      if (fase === 1 || fase === 2) return;
      giro.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(22 + Math.random() * 8);
      fase = 1; t0 = performance.now(); canvas.dataset.fase = "rolando";
    },
    destruir() {
      cancelAnimationFrame(quadro);
      observador.disconnect();
      canvas.removeEventListener("pointerdown", aoApertar);
      window.removeEventListener("pointerup", aoSoltar);
      window.removeEventListener("pointermove", aoMover);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      for (const t of texturas) t.dispose();
      ambiente.dispose(); pm.dispose();
      renderer.dispose();
    },
  };
}
