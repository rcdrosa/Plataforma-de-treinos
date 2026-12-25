// Jogo Kids: a sessão de jogo de UMA criança (uma aba). Regras puras: fases da sessão, exercício da vez, paradas
// feitas, placar, relógio ativo e o fim com o Professor Terra. O mapa (posição e névoa) fica em `sessao.mapa` e é
// mexido pelo motor; aqui só se guarda e se lê.
import { BIOMAS, CENAS, INICIO, VELOCIDADE } from "./config/temporada-1.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { biomasLidos } from "./biomas-treino.mjs";
import { criarMissao } from "./missao.mjs";
import { itensLidos, passoValido } from "./itens-treino.mjs";
import { NEVOA_COLUNAS, NEVOA_LINHAS, criarNevoa, nevoaDoTexto, nevoaParaTexto } from "./nevoa.mjs";

export const NOME_BIOMA = Object.freeze(Object.fromEntries(CENAS.map((c) => [c.id, c.nome])));

/**
 * Sessão nova (fase "dado": falta a criança rolar o dado e dar OK). `filaItemId`: o item da fila da criança que esta
 * sessão joga (Planeta Terrinha, D2); null quando o jogo não veio da fila (sem o 006).
 * «Mapas por treino» (M-20261225-02): a cópia do treino guarda os mapas lidos (o ajuste do «Quem vai jogar agora?»
 * chega aqui na cópia e não volta para o treino salvo). `baus` = { lugares, posicao } dos baús (criarMissao).
 */
export function criarSessao({ id, praticante, treino, opcoes, semente, filaItemId = null, baus }) {
  const nevoas = {};
  for (const c of CENAS) nevoas[c.id] = criarNevoa();
  const copia = { ...treino, itens: itensLidos(treino.itens), biomas: biomasLidos(treino.biomas) };
  return {
    id, praticante, treino: copia, filaItemId,
    opcoes: { velocidade: opcoes?.velocidade ?? VELOCIDADE.padrao, modoTeste: Boolean(opcoes?.modoTeste) },
    missao: criarMissao(copia, semente, baus),
    fase: "dado",
    estados: {},
    proximoExercicio: 0,
    encontro: null,
    eventos: [],
    inicio: null, fim: null,
    tempoAtivoMs: 0, ativoDesde: null,
    mapa: { cena: INICIO.cena, x: INICIO.x, y: INICIO.y, direcao: 0, nevoas, visitadas: { [INICIO.cena]: true } },
    salva: false,
  };
}

/** Os mapas abertos desta sessão (o motor fecha a saída da Vila para os outros). Partida de antes = os 4. */
export function biomasAbertos(sessao) {
  return biomasLidos(sessao?.treino?.biomas);
}

/** OK do dado: começa o relógio e o jogo (na Vila). */
export function confirmarDado(sessao, agora) {
  if (sessao.fase !== "dado") return sessao;
  return { ...sessao, fase: "jogo", inicio: new Date(agora).toISOString(), ativoDesde: agora };
}

/** Relógio ativo: só corre com a aba da criança na frente e a sessão em jogo. */
export function pausarRelogio(sessao, agora) {
  if (sessao.ativoDesde === null || sessao.ativoDesde === undefined) return sessao;
  return { ...sessao, tempoAtivoMs: sessao.tempoAtivoMs + Math.max(0, agora - sessao.ativoDesde), ativoDesde: null };
}
export function retomarRelogio(sessao, agora) {
  if (sessao.fase !== "jogo" || (sessao.ativoDesde !== null && sessao.ativoDesde !== undefined)) return sessao;
  return { ...sessao, ativoDesde: agora };
}
export function tempoAtivoMs(sessao, agora) {
  const correndo = sessao.ativoDesde === null || sessao.ativoDesde === undefined ? 0 : Math.max(0, agora - sessao.ativoDesde);
  return sessao.tempoAtivoMs + correndo;
}

export function parada(sessao, id) {
  return sessao.missao.paradas.find((p) => p.id === id) || null;
}
export function paradaFeita(sessao, id) {
  return Object.prototype.hasOwnProperty.call(sessao.estados, id) && sessao.estados[id].feita === true;
}
/** Paradas que ainda faltam numa cena (para o motor desenhar e conferir a chegada). */
export function paradasPendentes(sessao, cena) {
  return sessao.missao.paradas.filter((p) => p.bioma === cena && !paradaFeita(sessao, p.id));
}

/**
 * O bichinho que o monstro derrotado virou fica no mapa (relato de 23/12/2026 02:36): as paradas de monstro da cena
 * com resultado "derrotado" ("foi-embora" e pendente não deixam bichinho). Vem de sessao.estados (vai na partida salva).
 */
export function bichinhosDaCena(sessao, cena) {
  return sessao.missao.paradas
    .filter((p) => p.tipo === "monstro" && p.bioma === cena && paradaFeita(sessao, p.id) && sessao.estados[p.id].resultado === "derrotado")
    .map((p) => ({ id: p.id, x: p.x, y: p.y, bioma: p.bioma }));
}

/** Entra numa parada (abre a área de zoom). Não reserva exercício: isso só acontece ao mostrar o exercício. */
export function entrarParada(sessao, id) {
  const p = parada(sessao, id);
  if (!p || paradaFeita(sessao, id) || sessao.fase !== "jogo") return sessao;
  if (sessao.encontro && sessao.encontro.paradaId === id) return sessao;
  return { ...sessao, encontro: { paradaId: id, exercicio: null, etapa: p.tipo === "bau" ? "charada" : p.tipo === "monstro" ? "exercicio" : "figurinha", monstro: null } };
}

/** Sai da parada sem terminar (só o baú, antes da senha certa): ela continua pendente. */
export function sairDaParada(sessao) {
  if (!sessao.encontro || sessao.encontro.exercicio !== null) return sessao;
  return { ...sessao, encontro: null };
}

/**
 * Mostra o BLOCO da vez (baú depois da senha certa; monstro logo na chegada): a k-ésima parada de exercício recebe o
 * k-ésimo bloco da prescrição, inteiro (sessao.treino.itens[k]). Chamar de novo na mesma parada não gasta outro bloco.
 * O índice do bloco fica gravado com o nome de sempre, "exercicio" (em encontro, estados e eventos), para a partida
 * salva e o histórico de antes dos blocos continuarem valendo: lá cada exercício já era 1 bloco.
 */
export function reservarExercicio(sessao) {
  const enc = sessao.encontro;
  if (!enc || enc.exercicio !== null) return sessao;
  const p = parada(sessao, enc.paradaId);
  if (!p || p.tipo === "figurinha") return sessao;
  const k = Math.min(sessao.proximoExercicio, sessao.treino.itens.length - 1);
  return { ...sessao, proximoExercicio: sessao.proximoExercicio + 1, encontro: { ...enc, exercicio: k } };
}

/** Atualiza a etapa/estado da parada aberta (para trocar de aba e voltar sem perder nada). */
export function atualizarEncontro(sessao, mudanca) {
  if (!sessao.encontro) return sessao;
  return { ...sessao, encontro: { ...sessao.encontro, ...mudanca } };
}

/** O bloco mostrado na parada aberta (null antes da senha do baú, na figurinha ou sem parada). */
const blocoAberto = (sessao) => {
  const k = sessao.encontro?.exercicio;
  return Number.isInteger(k) ? sessao.treino.itens[k] ?? null : null;
};

/**
 * O passo da parada aberta («Volta 2 de 3», «Flexão: vez 1 de 3»; «Circo dos 5 ajustes», item 1): fica em
 * encontro.passo, que vai na partida salva e no terra-kids-jogo-v1 pelo mesmo caminho do resto do encontro. Ausente
 * (partida de antes deste lote) ou inválido = 0, o primeiro. Uma parada nova começa sem o campo (entrarParada).
 */
export function passoAtual(sessao) {
  const bloco = blocoAberto(sessao);
  return bloco ? passoValido(bloco, sessao.encontro.passo) : 0;
}

/**
 * «Acabei a volta» / «Acabei esta vez»: vai para o passo seguinte do bloco. No ÚLTIMO não muda nada: quem conclui a
 * parada é «Acabei o bloco» (terminarParada no baú, concluirExercicioMonstro no monstro). Não grava evento: o registro
 * da sessão continua 1 por bloco.
 */
export function avancarPasso(sessao) {
  const bloco = blocoAberto(sessao);
  if (!bloco) return sessao;
  const agora = passoAtual(sessao);
  return passoValido(bloco, agora + 1) === agora + 1 ? atualizarEncontro(sessao, { passo: agora + 1 }) : sessao;
}

/**
 * Termina a parada aberta com o resultado ("aberto" | "derrotado" | "foi-embora" | "achada").
 * Uma vez só por parada (repetir não muda nada).
 */
export function terminarParada(sessao, resultado, agora) {
  const enc = sessao.encontro;
  if (!enc) return sessao;
  const p = parada(sessao, enc.paradaId);
  if (!p || paradaFeita(sessao, p.id)) return { ...sessao, encontro: null };
  const t = sessao.inicio ? Math.max(0, agora - Date.parse(sessao.inicio)) : 0;
  const evento = { t, tipo: p.tipo, bioma: p.bioma, lugar: p.n, resultado };
  if (enc.exercicio !== null) evento.exercicio = enc.exercicio;
  return {
    ...sessao,
    encontro: null,
    estados: { ...sessao.estados, [p.id]: { feita: true, resultado, exercicio: enc.exercicio } },
    eventos: [...sessao.eventos, evento],
  };
}

/**
 * Placar: baús x de y, monstros x de y, figurinha; o que foi achado e onde; o ÚLTIMO que falta mostra o bioma;
 * com tudo feito, manda voltar à Vila e falar com o Professor Terra.
 */
export function calcularPlacar(sessao) {
  const ps = sessao.missao.paradas;
  const conta = (tipo) => ({ feitos: ps.filter((p) => p.tipo === tipo && paradaFeita(sessao, p.id)).length, total: ps.filter((p) => p.tipo === tipo).length });
  const baus = conta("bau"), monstros = conta("monstro"), figurinhas = conta("figurinha");
  const derrotados = ps.filter((p) => p.tipo === "monstro" && propriaDe(sessao.estados, p.id)?.resultado === "derrotado").length;
  const achados = sessao.eventos.filter((e) => e.tipo !== "professor").map((e) => ({ tipo: e.tipo, bioma: e.bioma, resultado: e.resultado }));
  const faltando = ps.filter((p) => !paradaFeita(sessao, p.id));
  const ultimo = faltando.length === 1 ? { tipo: faltando[0].tipo, bioma: faltando[0].bioma } : null;
  return { baus, monstros: { ...monstros, derrotados }, figurinha: figurinhas, achados, faltam: faltando.length, ultimoFaltando: ultimo, tudoFeito: faltando.length === 0 };
}

/** Professor Terra só aparece com tudo feito. */
export function professorVisivel(sessao) {
  return sessao.fase === "jogo" && calcularPlacar(sessao).tudoFeito;
}

/** Falou com o Professor Terra: fim da sessão (relógio para; tempo total = do OK do dado até agora). */
export function concluirSessao(sessao, agora) {
  if (sessao.fase !== "jogo" || !calcularPlacar(sessao).tudoFeito) return sessao;
  const pausada = pausarRelogio(sessao, agora);
  const t = sessao.inicio ? Math.max(0, agora - Date.parse(sessao.inicio)) : 0;
  return { ...pausada, fase: "fim", fim: new Date(agora).toISOString(), eventos: [...pausada.eventos, { t, tipo: "professor", bioma: "vila" }] };
}

/** Números da tela de conclusão. */
export function resumoConclusao(sessao) {
  const pl = calcularPlacar(sessao);
  const totalMs = sessao.inicio && sessao.fim ? Math.max(0, Date.parse(sessao.fim) - Date.parse(sessao.inicio)) : 0;
  // blocos feitos (o evento guarda o índice do bloco em "exercicio")
  const exercicios = sessao.eventos.filter((e) => e.exercicio !== undefined).length;
  return {
    porcentagemTreino: sessao.treino.itens.length ? Math.round(100 * Math.min(exercicios, sessao.treino.itens.length) / sessao.treino.itens.length) : 0,
    bausAbertos: pl.baus.feitos, bausTotal: pl.baus.total,
    monstrosDerrotados: pl.monstros.derrotados, monstrosTotal: pl.monstros.total,
    figurinha: pl.figurinha.feitos > 0,
    tempoTotalMs: totalMs,
  };
}

/** "1 h 05 min", "12 min 30 s", "45 s". */
export function textoDuracao(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), seg = s % 60;
  if (h) return `${h} h ${String(m).padStart(2, "0")} min`;
  if (m) return `${m} min ${String(seg).padStart(2, "0")} s`;
  return `${seg} s`;
}

/** Biomas na ordem do jogo (para o placar). */
export const ORDEM_BIOMAS = BIOMAS;

// ---- guardar e ler (appStorage, chave terra-kids-jogo-v1)

/** Sessão -> objeto JSON (a névoa vira texto curto). */
export function sessaoParaJson(sessao) {
  const nevoas = {};
  for (const [c, n] of Object.entries(sessao.mapa.nevoas)) nevoas[c] = nevoaParaTexto(n);
  return { ...sessao, mapa: { ...sessao.mapa, nevoas } };
}

/** Objeto JSON -> sessão (ou null se não for uma sessão válida). */
export function sessaoDoJson(obj) {
  if (!obj || typeof obj !== "object" || typeof obj.id !== "string" || !obj.missao || !Array.isArray(obj.missao.paradas) || !obj.treino || !Array.isArray(obj.treino.itens) || !obj.mapa) return null;
  const nevoas = {};
  for (const c of CENAS) {
    const texto = obj.mapa.nevoas && Object.prototype.hasOwnProperty.call(obj.mapa.nevoas, c.id) ? obj.mapa.nevoas[c.id] : null;
    const n = typeof texto === "string" ? nevoaDoTexto(texto) : criarNevoa();
    nevoas[c.id] = n.length === NEVOA_COLUNAS * NEVOA_LINHAS ? n : criarNevoa();
  }
  return {
    ...obj,
    // treino guardado antes dos blocos (itens planos) ou antes do Planeta Terrinha ({ tipo, exercicio, repeticoes })
    // volta como blocos de 1 exercício e 1 série (mesmo N, mesmos índices)
    treino: { ...obj.treino, itens: itensLidos(obj.treino.itens) },
    filaItemId: typeof obj.filaItemId === "string" ? obj.filaItemId : null,
    estados: obj.estados && typeof obj.estados === "object" ? obj.estados : {}, eventos: Array.isArray(obj.eventos) ? obj.eventos : [],
    mapa: { ...obj.mapa, nevoas, visitadas: obj.mapa.visitadas || { vila: true } },
  };
}
