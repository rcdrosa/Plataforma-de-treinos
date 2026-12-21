// Jogo Kids: música (Web Audio). Uma faixa de cada vez, em laço, com troca suave (cross-fade, como nas ruínas:
// a música do monstro entra em 0,6 s; a do bioma volta em 1,5 s). Faixa que falta no depósito = silêncio, sem erro.
// O navegador só deixa tocar som depois de um clique: `ligar()` é chamado no clique do OK do dado, e `noGesto()` no
// primeiro clique ou tecla depois de reabrir a página no meio do jogo (antes de 21/12/2026 a música não voltava:
// só o OK do dado ligava, e quem reabre já cai no mapa). `quer` guarda a escolha do botão (desligou = fica desligada).
// A escolha do botão é lembrada ao recarregar (G2): `preferencia` lê e grava "ligada" | "desligada" (quem chama guarda
// em terra-kids-musica-v1 pelo appStorage; chave "exclude": só deste navegador).

/** Onde a escolha do botão fica guardada (só deste navegador). */
export const CHAVE_MUSICA = "terra-kids-musica-v1";

/** `obterBytes(nome)` -> Promise<ArrayBuffer|null>. `preferencia`: { ler(): "ligada"|"desligada"|null, gravar(v) }. */
export function criarMusica(obterBytes, preferencia = null) {
  let ac = null, mestre = null, ligada = false, desejada = null, tocando = null, quer = preferencia?.ler() !== "desligada";
  const guardar = (v) => { try { preferencia?.gravar(v); } catch { /* sem armazenamento: só não lembra */ } };
  const buffers = new Map();
  const ouvintes = new Set();
  const avisar = () => { for (const f of ouvintes) f(ligada); };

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
      if (!quer) guardar("ligada");
      quer = true; ligada = true; aplicar(1).catch(() => {}); avisar();
    },
    desligar() { quer = false; guardar("desligada"); ligada = false; aplicar(0.4).catch(() => {}); avisar(); },
    /** Clique ou tecla da criança (e o OK do dado): liga se ela não desligou pelo botão (o navegador já deixa tocar). */
    noGesto() { if (quer && !ligada) this.ligar(); },
    /** Avisa quando liga ou desliga (o botão mostra o estado). Devolve a função que para de avisar. */
    ouvir(f) { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
    /** Troca a faixa (null = silêncio). `rapido`: troca em 0,6 s (monstro); senão 1,5 s. */
    tocar(nome, rapido = false) { desejada = nome || null; aplicar(rapido ? 0.6 : 1.5).catch(() => {}); },
    destruir() { ouvintes.clear(); ligada = false; if (tocando) { try { tocando.fonte.stop(); } catch { /* já parou */ } } tocando = null; if (ac) ac.close().catch(() => {}); ac = null; },
  };
}
