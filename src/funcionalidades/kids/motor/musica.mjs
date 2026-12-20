// Jogo Kids: música (Web Audio). Uma faixa de cada vez, em laço, com troca suave (cross-fade, como nas ruínas:
// a música do monstro entra em 0,6 s; a do bioma volta em 1,5 s). Faixa que falta no depósito = silêncio, sem erro.
// O navegador só deixa tocar som depois de um clique: `ligar()` é chamado no clique do OK do dado.

/** `obterBytes(nome)` -> Promise<ArrayBuffer|null>. */
export function criarMusica(obterBytes) {
  let ac = null, mestre = null, ligada = false, desejada = null, tocando = null;
  const buffers = new Map();

  async function buffer(nome) {
    if (!buffers.has(nome)) {
      buffers.set(nome, (async () => {
        const bytes = await obterBytes(nome);
        if (!bytes) return null;
        try { return await ac.decodeAudioData(bytes.slice(0)); } catch { return null; }
      })());
    }
    return buffers.get(nome);
  }

  function apagar(faixa, segundos) {
    if (!faixa) return;
    const t = ac.currentTime, gp = faixa.ganho.gain;
    gp.cancelScheduledValues(t); gp.setValueAtTime(gp.value, t); gp.linearRampToValueAtTime(0, t + segundos);
    setTimeout(() => { try { faixa.fonte.stop(); } catch { /* já parou */ } }, segundos * 1000 + 100);
  }

  async function aplicar(segundos) {
    if (!ac) return;
    const quer = ligada ? desejada : null;
    if ((tocando?.nome ?? null) === quer) return;
    apagar(tocando, segundos); tocando = null;
    if (!quer) return;
    const buf = await buffer(quer);
    if (!buf || (ligada ? desejada : null) !== quer || tocando) return;
    const fonte = ac.createBufferSource(); fonte.buffer = buf; fonte.loop = true;
    const ganho = ac.createGain(); ganho.gain.value = 0; fonte.connect(ganho).connect(mestre); fonte.start();
    const t = ac.currentTime; ganho.gain.setValueAtTime(0, t); ganho.gain.linearRampToValueAtTime(0.9, t + segundos);
    tocando = { nome: quer, fonte, ganho };
  }

  return {
    get ligada() { return ligada; },
    /** Precisa vir de um clique (regra dos navegadores). */
    ligar() {
      if (!ac) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ac = new Ctx(); mestre = ac.createGain(); mestre.gain.value = 0.7; mestre.connect(ac.destination);
      }
      ac.resume().catch(() => {});
      ligada = true; aplicar(1).catch(() => {});
    },
    desligar() { ligada = false; aplicar(0.4).catch(() => {}); },
    /** Troca a faixa (null = silêncio). `rapido`: troca em 0,6 s (monstro); senão 1,5 s. */
    tocar(nome, rapido = false) { desejada = nome || null; aplicar(rapido ? 0.6 : 1.5).catch(() => {}); },
    destruir() { ligada = false; if (tocando) { try { tocando.fonte.stop(); } catch { /* já parou */ } } tocando = null; if (ac) ac.close().catch(() => {}); ac = null; },
  };
}
