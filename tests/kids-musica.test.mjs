// Planeta Terrinha: a música (src/funcionalidades/kids/motor/musica.mjs; relato de 23/12/2026 02:35, "música não toca").
// Com um AudioContext FALSO (sem som de verdade): o estado que o botão mostra (tocando, desligada, sem-musica,
// bloqueada), o erro do resume() que vira "bloqueada" (antes era engolido) e a falha de leitura ou de decodificação que
// NÃO fica em cache como silêncio para sempre (antes ficava: buffer() guardava null).
import assert from "node:assert/strict";
import test from "node:test";
import { criarMusica } from "../src/funcionalidades/kids/motor/musica.mjs";

function contextoFalso({ resume = "ok", decodificar = () => ({ duracao: 1 }) } = {}) {
  const criados = [];
  class Ctx {
    constructor() { this.state = "suspended"; this.currentTime = 0; this.destination = {}; this.onstatechange = null; this.decodificados = 0; criados.push(this); }
    resume() {
      if (resume === "falha") return Promise.reject(new Error("NotAllowedError"));
      if (resume === "pendente") return new Promise(() => {});
      this.state = "running"; this.onstatechange?.(); return Promise.resolve();
    }
    close() { this.state = "closed"; return Promise.resolve(); }
    createGain() { const g = { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: (x) => x }; return g; }
    createBufferSource() { const fonte = { buffer: null, loop: false, connect: (x) => x, start: () => { this.tocando = fonte.buffer; }, stop() {} }; return fonte; }
    async decodeAudioData(bytes) { this.decodificados += 1; return decodificar(bytes, this.decodificados); }
  }
  globalThis.window = { AudioContext: Ctx };
  return criados;
}
const esperar = () => new Promise((r) => setTimeout(r, 0));
const arquivos = (nomes) => ({ bytes: async (n) => (nomes.includes(n) ? new ArrayBuffer(8) : null), existe: (n) => nomes.includes(n) });

test("estado: tocando / sem-musica (cena sem arquivo) / desligada (escolha guardada) e o botão volta a ligar", async () => {
  contextoFalso();
  const a = arquivos(["vila_musica.mp3"]);
  let guardada = null;
  const m = criarMusica(a.bytes, { ler: () => guardada, gravar: (v) => { guardada = v; } }, a.existe);
  m.tocar("vila_musica.mp3");
  assert.equal(m.estado, "bloqueada", "antes do primeiro gesto o navegador não deixa tocar");
  m.ligar();
  await esperar(); await esperar();
  assert.equal(m.estado, "tocando");
  assert.equal(m.diagnostico.faixa, "vila_musica.mp3");
  assert.equal(m.diagnostico.ac, "running");
  m.tocar("deserto_musica.mp3");
  await esperar();
  assert.equal(m.estado, "sem-musica", "o Deserto não tem música no depósito: silêncio por desenho, e o botão diz isso");
  m.desligar();
  assert.equal(m.estado, "desligada");
  assert.equal(guardada, "desligada");
  // reabriu com a escolha "desligada" guardada: continua desligada, e o gesto não liga
  const m2 = criarMusica(a.bytes, { ler: () => guardada, gravar: (v) => { guardada = v; } }, a.existe);
  m2.tocar("vila_musica.mp3");
  m2.noGesto();
  assert.equal(m2.estado, "desligada");
});

test("resume() recusado: vira \"bloqueada\" (antes o erro era engolido e o botão dizia ligada); o próximo gesto tenta de novo", async () => {
  let modo = "falha";
  class Ctx {
    constructor() { this.state = "suspended"; this.currentTime = 0; this.destination = {}; }
    resume() { if (modo === "falha") return Promise.reject(new Error("NotAllowedError")); this.state = "running"; this.onstatechange?.(); return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createGain() { return { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: (x) => x }; }
    createBufferSource() { return { connect: (x) => x, start() {}, stop() {} }; }
    async decodeAudioData() { return {}; }
  }
  globalThis.window = { AudioContext: Ctx };
  const a = arquivos(["vila_musica.mp3"]);
  const vistos = [];
  const m = criarMusica(a.bytes, null, a.existe);
  m.ouvir((_ligada, estado) => vistos.push(estado));
  m.tocar("vila_musica.mp3");
  m.ligar();
  await esperar(); await esperar();
  assert.equal(m.estado, "bloqueada");
  assert.equal(vistos.at(-1), "bloqueada", "o botão foi avisado");
  modo = "ok";
  m.noGesto();
  await esperar(); await esperar();
  assert.equal(m.estado, "tocando", "o toque seguinte destrava");
});

test("falha ao ler ou decodificar NÃO fica em cache como silêncio para sempre: tenta de novo na próxima troca de faixa", async () => {
  const criados = contextoFalso({ decodificar: (_b, n) => { if (n === 1) throw new Error("EncodingError"); return { ok: n }; } });
  let leituras = 0;
  const m = criarMusica(async (nome) => { leituras += 1; return nome === "vila_musica.mp3" ? new ArrayBuffer(8) : null; }, null, (n) => n === "vila_musica.mp3" || n === "gelo_musica.mp3");
  m.ligar();
  m.tocar("vila_musica.mp3");
  await esperar(); await esperar(); await esperar();
  assert.equal(criados[0].tocando ?? null, null, "a 1ª decodificação falhou: nada toca");
  assert.equal(m.estado, "sem-musica");
  m.tocar("gelo_musica.mp3");
  await esperar(); await esperar();
  m.tocar("vila_musica.mp3");
  await esperar(); await esperar(); await esperar();
  assert.equal(criados[0].decodificados, 2, "decodificou de novo (antes: null no cache, nunca mais tentava)");
  assert.deepEqual(criados[0].tocando, { ok: 2 });
  assert.equal(m.estado, "tocando");
  assert.ok(leituras >= 2);
});
