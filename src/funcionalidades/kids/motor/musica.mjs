// Jogo Kids: música (Web Audio). Uma faixa de cada vez, em laço, com troca suave (cross-fade, como nas ruínas:
// a música do monstro entra em 0,6 s; a do bioma volta em 1,5 s). Faixa que falta no depósito = silêncio, sem erro.
// O navegador só deixa tocar som depois de um clique: `ligar()` é chamado no clique do OK do dado, e `noGesto()` no
// primeiro clique ou tecla depois de reabrir a página no meio do jogo (antes de 21/12/2026 a música não voltava:
// só o OK do dado ligava, e quem reabre já cai no mapa). `quer` guarda a escolha do botão (desligou = fica desligada).
// A escolha do botão é lembrada ao recarregar (G2): `preferencia` lê e grava "ligada" | "desligada" (quem chama guarda
// em terra-kids-musica-v1 pelo appStorage; chave "exclude": só deste navegador).
// O estado que o botão mostra (relato de 23/12/2026 02:35, "música não toca"; `estado`):
//   "desligada"  a criança desligou pelo botão;
//   "sem-musica" a cena atual não tem arquivo na biblioteca (Deserto e Pântano hoje: silêncio por desenho);
//   "bloqueada"  o navegador não deixou tocar (o AudioContext não está "running": falta um toque, ou o resume() foi
//                recusado; antes esse erro era engolido e o botão dizia "ligada");
//   "tocando"    o resto.
// Falha ao ler ou decodificar um arquivo NÃO fica guardada: na próxima troca de faixa tenta de novo (antes o cache
// guardava null e aquela música nunca mais tocava na visita).

/** Onde a escolha do botão fica guardada (só deste navegador). */
export const CHAVE_MUSICA = "terra-kids-musica-v1";

/**
 * `obterBytes(nome)` -> Promise<ArrayBuffer|null>. `preferencia`: { ler(): "ligada"|"desligada"|null, gravar(v) }.
 * `existe(nome)` -> a biblioteca tem o arquivo? (sem ela, só se descobre ao tentar ler).
 */
export function criarMusica(obterBytes, preferencia = null, existe = null) {
  let ac = null, mestre = null, ligada = false, desejada = null, tocando = null, quer = preferencia?.ler() !== "desligada";
  // a faixa desejada não pôde ser lida (arquivo ausente, leitura ou decodificação que falhou) / o resume() foi recusado
  let semArquivo = false, recusado = false;
  const guardar = (v) => { try { preferencia?.gravar(v); } catch { /* sem armazenamento: só não lembra */ } };
  const buffers = new Map();
  const ouvintes = new Set();

  function estado() {
    if (!quer) return "desligada";
    if (!desejada || semArquivo || (existe && !existe(desejada))) return "sem-musica";
    if (!ac || recusado || ac.state !== "running") return "bloqueada";
    return "tocando";
  }
  let ultimo = null;
  const avisar = () => { const e = estado(); ultimo = e; for (const f of ouvintes) f(ligada, e); };
  const avisarSeMudou = () => { if (estado() !== ultimo) avisar(); };

  function buffer(nome) {
    if (!buffers.has(nome)) {
      const promessa = (async () => {
        const bytes = await obterBytes(nome);
        if (!bytes) return null; // não está na biblioteca: silêncio por desenho (não muda nesta visita)
        return ac.decodeAudioData(bytes.slice(0));
      })();
      buffers.set(nome, promessa);
      // leitura ou decodificação que falhou sai do cache: a próxima troca de faixa tenta de novo
      promessa.catch(() => { if (buffers.get(nome) === promessa) buffers.delete(nome); });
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
    let buf = null;
    try { buf = await buffer(quer); } catch { buf = null; }
    if ((ligada ? desejada : null) !== quer) return;
    if (!buf) { semArquivo = true; avisarSeMudou(); return; }
    if (tocando) return;
    const fonte = ac.createBufferSource(); fonte.buffer = buf; fonte.loop = true;
    const ganho = ac.createGain(); ganho.gain.value = 0; fonte.connect(ganho).connect(mestre); fonte.start();
    const t = ac.currentTime; ganho.gain.setValueAtTime(0, t); ganho.gain.linearRampToValueAtTime(0.9, t + segundos);
    tocando = { nome: quer, fonte, ganho };
    semArquivo = false; avisarSeMudou();
  }

  return {
    get ligada() { return ligada; },
    /** O que o botão mostra: "tocando" | "desligada" | "sem-musica" | "bloqueada". */
    get estado() { return estado(); },
    /** Para os testes: o estado do AudioContext e a faixa que está tocando. */
    get diagnostico() { return { ac: ac?.state ?? null, faixa: tocando?.nome ?? null }; },
    /** Precisa vir de um clique (regra dos navegadores). */
    ligar() {
      if (!ac) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ac = new Ctx(); mestre = ac.createGain(); mestre.gain.value = 0.7; mestre.connect(ac.destination);
        ac.onstatechange = () => avisarSeMudou();
      }
      recusado = false;
      // o navegador recusou tocar: vira "bloqueada" (o botão pede um toque); o próximo gesto tenta de novo
      ac.resume().then(() => { recusado = false; avisarSeMudou(); }, () => { recusado = true; avisarSeMudou(); });
      if (!quer) guardar("ligada");
      quer = true; ligada = true; aplicar(1).catch(() => {}); avisar();
    },
    desligar() { quer = false; guardar("desligada"); ligada = false; aplicar(0.4).catch(() => {}); avisar(); },
    /** Clique ou tecla da criança (e o OK do dado): liga (ou destrava) se ela não desligou pelo botão. */
    noGesto() { if (quer && (!ligada || estado() === "bloqueada")) this.ligar(); },
    /** Avisa quando liga, desliga ou o estado muda (o botão mostra o estado). Devolve a função que para de avisar. */
    ouvir(f) { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
    /** Troca a faixa (null = silêncio). `rapido`: troca em 0,6 s (monstro); senão 1,5 s. */
    tocar(nome, rapido = false) {
      const nova = nome || null;
      if (nova !== desejada) semArquivo = false;
      desejada = nova;
      aplicar(rapido ? 0.6 : 1.5).catch(() => {});
      avisarSeMudou();
    },
    destruir() { ouvintes.clear(); ligada = false; if (tocando) { try { tocando.fonte.stop(); } catch { /* já parou */ } } tocando = null; if (ac) ac.close().catch(() => {}); ac = null; },
  };
}
