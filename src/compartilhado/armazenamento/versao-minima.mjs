// Versão mínima do site (F2 do segundo lote regras-ricardo-lgpd): proteção contra aba ou computador com uma versão
// ANTIGA do site gravando por cima do formato novo dos dados.
//
// Como funciona:
//   - VERSAO_DADOS_APP é o número do formato dos dados que ESTE código entende. Suba o número (e só ele) quando um
//     lote mudar o formato de um documento de um jeito que a versão anterior estragaria ao regravar.
//       1 = dados por aluno guardados pelo NOME (antes do lote regras-ricardo-lgpd);
//       2 = dados por aluno guardados pelo ID, com pendentesPorNome (lote regras-ricardo-lgpd).
//   - Ao abrir, o app grava { versao: VERSAO_DADOS_APP } em terra-versao-minima-v1 quando o número guardado é menor
//     (nunca diminui). O documento sincroniza com a nuvem; ele NÃO entra no backup (classificado "exclude").
//   - Um app que encontra ali um número MAIOR que o dele fica "desatualizado": appStorage deixa de gravar, o motor da
//     nuvem não envia nem recebe mais nada e o portão mostra "Esta versão do site está desatualizada. Feche e abra
//     de novo.".
// O que NÃO cobre: versões publicadas antes desta regra (não sabem dela) continuam sem proteção.
// Regra pura (sem navegador): recebe o storage de fora. A marca "desatualizado" vale para a aba inteira.

export const VERSAO_MINIMA_KEY = "terra-versao-minima-v1";
//       3 = lote modo-base-real: marcador de época da base (terra-base-zerada-v1). Versão 2 não o conhece e RESSUSCITARIA dados
//           apagados da nuvem; ao abrir, o app novo grava versão mínima 3 e as abas/versões 2 param de gravar (ver docs/base-real/).
//       4 = lote plataforma-lote-final (A1, M-20261230-02): a nuvem só marca registro de treino como apagado por exclusão
//           EXPLÍCITA (lista na fila). A versão 3 apagava na nuvem todo registro que só sumiu do computador; ao abrir, o app
//           novo grava versão mínima 4 e as abas/versões 3 param de gravar.
//       5 = lote plataforma-sync-conflitos (M-20261231-01; número subido no M-20261231-02): o motor junta por aluno. A versão 4
//           guarda o documento INTEIRO como conflito, e «Usar esta versão» nele apaga o que outro computador mudou; ao abrir, o
//           app novo grava versão mínima 5 e as abas/versões 4 param de gravar (tests/versao-5-motor-antigo.test.mjs).
export const VERSAO_DADOS_APP = 5;

/** Número guardado no texto do documento; ausente, inválido ou estranho = 0. */
export function versaoExigida(raw) {
  if (typeof raw !== "string") return 0;
  try {
    const valor = JSON.parse(raw);
    return valor && typeof valor === "object" && Number.isInteger(valor.versao) && valor.versao > 0 ? valor.versao : 0;
  } catch {
    return 0;
  }
}

/** O texto guardado exige uma versão maior que a deste app? */
export function exigeVersaoMaior(raw, versaoApp = VERSAO_DADOS_APP) {
  return versaoExigida(raw) > versaoApp;
}

// ---------- a marca "esta aba está desatualizada" ----------
let desatualizada = false;
const ouvintes = new Set();

export function versaoDesatualizadaAgora() {
  return desatualizada;
}
/** Liga a marca (uma vez) e avisa a tela. Não desliga sozinha: só recarregando a página. */
export function marcarVersaoDesatualizada() {
  if (desatualizada) return;
  desatualizada = true;
  for (const ouvinte of [...ouvintes]) {
    try { ouvinte(); } catch { /* um ouvinte com erro não impede os outros */ }
  }
}
export function assinarVersaoDesatualizada(ouvinte) {
  ouvintes.add(ouvinte);
  return () => { ouvintes.delete(ouvinte); };
}
/** Só para testes: volta ao estado de uma aba recém-aberta. */
export function esquecerVersaoDesatualizadaParaTeste() {
  desatualizada = false;
  ouvintes.clear();
}

/**
 * Só confere a versão guardada neste navegador, sem gravar (revisão do segundo lote: com a nuvem ligada, o portão
 * chama isto no primeiro desenho, antes de "Abrir com os dados deste computador" poder montar o app).
 * Maior que a do app: marca desatualizado e devolve "desatualizada"; senão "ok".
 */
export function conferirVersaoMinimaGuardada(storage, versaoApp = VERSAO_DADOS_APP) {
  if (!exigeVersaoMaior(storage.getItem(VERSAO_MINIMA_KEY), versaoApp)) return "ok";
  marcarVersaoDesatualizada();
  return "desatualizada";
}

/**
 * Ao abrir (e quando outra aba grava o documento): confere o número guardado.
 *   "desatualizada" -> número maior que o deste app: liga a marca e não grava nada;
 *   "gravou"        -> número menor ou ausente: grava o deste app (pelo storage recebido; no app, appStorage);
 *   "ok"            -> número igual: nada a fazer.
 */
export function garantirVersaoMinima(storage, versaoApp = VERSAO_DADOS_APP) {
  const atual = versaoExigida(storage.getItem(VERSAO_MINIMA_KEY));
  if (atual > versaoApp) {
    marcarVersaoDesatualizada();
    return "desatualizada";
  }
  if (atual === versaoApp) return "ok";
  storage.setItem(VERSAO_MINIMA_KEY, JSON.stringify({ versao: versaoApp }));
  return "gravou";
}
