// Arquivar, restaurar e excluir de vez um aluno (C11/C12 do lote regras-ricardo-lgpd).
//
// C11: para alunos há um só estado fora da lista: "Arquivado". Ele substitui "desativar" e "quarentena".
//   Decisão de formato (sem chave nova, sem renomear campo): arquivado = { active: false, quarantined: true }.
//   Os mesmos campos de antes; quem já filtrava por active/quarantined continua certo.
//   Migração: aluno com active=false e fora da quarentena (o antigo "desativado") vira arquivado.
// C12: "Excluir de vez" (só de dentro dos arquivados) troca o nome por "Aluno removido NNN" e tira apelido,
//   PIN e vínculo com professor. O registro do aluno continua em terra-alunos (anônimo, com removedNumber e
//   removedAt) para o número ser estável e único e para os treinos, cargas e frequência continuarem ligados
//   ao mesmo id. Ver excluirAlunoDeVez abaixo.
import { propriaDe, temPropria } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { ALUNOS_KEY, lerDocumentoPorAluno, textoDocumentoPorAluno } from "./chave-aluno.mjs";
import { TREINADORES_STORAGE_KEY } from "../treinadores/perfis-treinador.mjs";

const ehObjeto = (valor) => Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
const HISTORICO_KEY = "terra-historico-treinos";
const PLANOS_KEY = "terra-planos-ciclo";
const SUBSTITUICOES_KEY = "terra-exercicios-substituicoes";

/** Excluído de vez (anônimo): tem o número de "Aluno removido NNN". */
export function alunoExcluido(perfil) {
  return ehObjeto(perfil) && Number.isInteger(perfil.removedNumber) && perfil.removedNumber > 0;
}

/** Arquivado: fora da escolha de perfil, com todos os dados; pode ser restaurado. */
export function alunoArquivado(perfil) {
  return ehObjeto(perfil) && perfil.quarantined === true && !alunoExcluido(perfil);
}

/** Lista dos arquivados (sem os excluídos de vez). */
export function alunosArquivados(lista) {
  return (Array.isArray(lista) ? lista : []).filter(alunoArquivado);
}

/** C11, migração: o antigo "desativado" (active=false, fora da quarentena) vira arquivado. Pura e idempotente. */
export function arquivarDesativados(lista) {
  if (!Array.isArray(lista)) return { lista, mudou: false };
  let mudou = false;
  const saida = lista.map((perfil) => {
    if (!ehObjeto(perfil) || perfil.active !== false || perfil.quarantined === true) return perfil;
    mudou = true;
    return { ...perfil, quarantined: true };
  });
  return { lista: mudou ? saida : lista, mudou };
}

/** Arquiva o aluno pelo id (guarda tudo, com nome). Excluído de vez não muda. */
export function arquivarAluno(lista, id) {
  if (!Array.isArray(lista)) return lista;
  return lista.map((perfil) => (ehObjeto(perfil) && perfil.id === id && !alunoExcluido(perfil) ? { ...perfil, active: false, quarantined: true } : perfil));
}

/** Restaura um arquivado pelo id. Excluído de vez não volta. */
export function restaurarAluno(lista, id) {
  if (!Array.isArray(lista)) return lista;
  return lista.map((perfil) => (ehObjeto(perfil) && perfil.id === id && alunoArquivado(perfil) ? { ...perfil, active: true, quarantined: false } : perfil));
}

/**
 * Aluno da janela de remoção (Arquivar / Excluir de vez): pelo id guardado quando a janela abriu (a lista pode
 * mudar de ordem com a sincronização). Id que sumiu da lista -> null (nada é removido). Sem id: pela posição.
 */
export function alunoDaRemocao(lista, pendente) {
  if (!pendente || !Array.isArray(lista)) return null;
  if (typeof pendente.alunoId === "string" && pendente.alunoId) {
    return lista.find((perfil) => ehObjeto(perfil) && perfil.id === pendente.alunoId) || null;
  }
  return lista[pendente.index] || null;
}

// ---------- C12: excluir de vez (anonimizar) ----------
export const ROTULO_ALUNO_REMOVIDO = "Aluno removido";
const PADRAO_ROTULO_REMOVIDO = /^Aluno removido (\d{3,})$/;

/** "Aluno removido 001" (três dígitos; passa de 999 sem cortar). */
export function rotuloAlunoRemovido(numero) {
  return `${ROTULO_ALUNO_REMOVIDO} ${String(numero).padStart(3, "0")}`;
}

const numeroValido = (valor) => Number.isInteger(valor) && valor > 0;

/** Números já usados por um aluno: removedNumber, nome no formato "Aluno removido NNN" e a reserva (F4). */
function numerosDoAluno(perfil) {
  if (!ehObjeto(perfil)) return [];
  const numeros = [];
  if (alunoExcluido(perfil)) numeros.push(perfil.removedNumber);
  if (numeroValido(perfil.removedNumberReserved)) numeros.push(perfil.removedNumberReserved);
  const achado = typeof perfil.name === "string" ? PADRAO_ROTULO_REMOVIDO.exec(perfil.name) : null;
  if (achado) numeros.push(Number(achado[1]));
  return numeros;
}

/** Próximo NNN: um a mais que o maior já usado ou reservado. */
export function proximoNumeroRemovido(alunos) {
  let maior = 0;
  for (const perfil of Array.isArray(alunos) ? alunos : []) for (const numero of numerosDoAluno(perfil)) maior = Math.max(maior, numero);
  return maior + 1;
}

/**
 * F4, pura: reserva o NNN do aluno ARQUIVADO antes de anonimizar (campo removedNumberReserved na lista de alunos).
 * Já reservado e ninguém mais usa o número: reaproveita. Reservado, mas outro aluno já usa o mesmo número (chegou
 * de outro computador): reserva um número novo. Devolve { aplicado, motivo?, numero, lista, mudou }.
 */
export function reservarNumeroRemocao(alunos, alunoId) {
  const lista = Array.isArray(alunos) ? alunos : [];
  const alvo = lista.find((perfil) => ehObjeto(perfil) && perfil.id === alunoId);
  if (!alvo) return { aplicado: false, motivo: "nao-encontrado", numero: null, lista, mudou: false };
  if (alunoExcluido(alvo)) return { aplicado: false, motivo: "ja-excluido", numero: alvo.removedNumber, lista, mudou: false };
  if (alvo.quarantined !== true) return { aplicado: false, motivo: "nao-arquivado", numero: null, lista, mudou: false };
  const outros = lista.filter((perfil) => perfil !== alvo);
  const reservado = alvo.removedNumberReserved;
  if (numeroValido(reservado) && !outros.some((perfil) => numerosDoAluno(perfil).includes(reservado))) {
    return { aplicado: true, numero: reservado, lista, mudou: false };
  }
  const numero = proximoNumeroRemovido(outros);
  return { aplicado: true, numero, lista: lista.map((perfil) => (perfil === alvo ? { ...alvo, removedNumberReserved: numero } : perfil)), mudou: true };
}

/**
 * O que fica do aluno excluído de vez: só o id (que liga treinos, cargas e frequência) e o rótulo anônimo.
 * Sai: nome, apelido, PIN, XP/recompensas, temporada e a variante de avatar (que vinha do gênero; volta a "a").
 */
function perfilAnonimo(perfil, numero, agora) {
  return {
    id: perfil.id,
    name: rotuloAlunoRemovido(numero),
    role: "practitioner",
    className: "Aprendiz",
    level: 1,
    initials: "AR",
    color: "iron",
    pin: "",
    active: false,
    quarantined: true,
    avatarVariant: "a",
    removedNumber: numero,
    removedAt: agora,
    ...(perfil.isTestData === true ? { isTestData: true } : {}),
  };
}

/** Tira o aluno dos professores: vínculo atual (practitionerIds) e a lista guardada do professor arquivado (C13). */
export function removerVinculoAluno(treinadores, alunoId) {
  if (!Array.isArray(treinadores)) return treinadores;
  let mudou = false;
  const saida = treinadores.map((professor) => {
    if (!ehObjeto(professor)) return professor;
    const atuais = Array.isArray(professor.practitionerIds) ? professor.practitionerIds : null;
    const guardados = Array.isArray(professor.practitionerIdsArquivados) ? professor.practitionerIdsArquivados : null;
    if (!atuais?.includes(alunoId) && !guardados?.includes(alunoId)) return professor;
    mudou = true;
    return {
      ...professor,
      ...(atuais ? { practitionerIds: atuais.filter((id) => id !== alunoId) } : {}),
      ...(guardados ? { practitionerIdsArquivados: guardados.filter((id) => id !== alunoId) } : {}),
    };
  });
  return mudou ? saida : treinadores;
}

function semChave(mapa, chave) {
  if (!ehObjeto(mapa) || !temPropria(mapa, chave)) return mapa;
  const copia = { ...mapa };
  delete copia[chave];
  return copia;
}

/** Os registros de treino do aluno ficam (mesmo id, mesmo conteúdo); o rótulo vira "Aluno removido NNN". */
function anonimizarHistorico(historico, alunoId, rotulo) {
  const registros = ehObjeto(historico) ? propriaDe(historico, alunoId) : undefined;
  if (!Array.isArray(registros)) return historico;
  return { ...historico, [alunoId]: registros.map((registro) => (ehObjeto(registro) ? { ...registro, studentId: alunoId, studentName: rotulo } : registro)) };
}

/**
 * C12, pura. dados = { alunos, treinadores, historico, planos, substituicoes } (mapas por id do aluno).
 * Só exclui aluno ARQUIVADO. Devolve { aplicado, motivo?, numero, rotulo, ...dados novos }.
 * Frequência e cargas não entram: ficam como estão, pelo id. Plano e trocas de exercício do aluno saem.
 * Idempotente: aluno já excluído devolve aplicado=false, motivo "ja-excluido", com o número que ele já tem.
 */
export function excluirAlunoDeVez(dados, alunoId, agora) {
  const alunos = Array.isArray(dados?.alunos) ? dados.alunos : [];
  const igual = (motivo, numero = null) => ({
    aplicado: false, motivo, numero, rotulo: numero ? rotuloAlunoRemovido(numero) : null,
    alunos, treinadores: dados?.treinadores, historico: dados?.historico, planos: dados?.planos, substituicoes: dados?.substituicoes,
  });
  const alvo = alunos.find((perfil) => ehObjeto(perfil) && perfil.id === alunoId);
  if (!alvo) return igual("nao-encontrado");
  if (alunoExcluido(alvo)) return igual("ja-excluido", alvo.removedNumber);
  if (alvo.quarantined !== true) return igual("nao-arquivado");
  // F4: o número reservado (se ninguém mais o usa); sem reserva, o próximo livre
  const { numero } = reservarNumeroRemocao(alunos, alunoId);
  const rotulo = rotuloAlunoRemovido(numero);
  return {
    aplicado: true,
    numero,
    rotulo,
    alunos: alunos.map((perfil) => (perfil === alvo ? perfilAnonimo(alvo, numero, agora) : perfil)),
    treinadores: removerVinculoAluno(dados?.treinadores, alunoId),
    historico: anonimizarHistorico(dados?.historico, alunoId, rotulo),
    planos: semChave(dados?.planos, alunoId),
    substituicoes: semChave(dados?.substituicoes, alunoId),
  };
}

function lerLista(storage, chave) {
  const raw = storage.getItem(chave);
  if (raw === null || raw === undefined) return null;
  try { const valor = JSON.parse(raw); return Array.isArray(valor) ? valor : null; } catch { return null; }
}

/**
 * F4, passo 1 pelo armazenamento: grava na lista de alunos a reserva do número (só se ela mudou). Com a nuvem ligada,
 * o app confirma esta gravação na nuvem (motor.confirmarEnvio("terra-alunos")) antes de seguir: a nuvem aceita só
 * uma reserva por versão da lista, então dois computadores não ficam com o mesmo número.
 * Devolve { aplicado, motivo?, numero, gravou }.
 */
export function reservarExclusaoGuardada(storage, alunoId) {
  const alunos = lerLista(storage, ALUNOS_KEY);
  if (!alunos) return { aplicado: false, motivo: "sem-alunos", numero: null, gravou: false };
  const reserva = reservarNumeroRemocao(alunos, alunoId);
  if (reserva.mudou) storage.setItem(ALUNOS_KEY, JSON.stringify(reserva.lista));
  return { aplicado: reserva.aplicado, ...(reserva.motivo ? { motivo: reserva.motivo } : {}), numero: reserva.numero, gravou: reserva.mudou };
}

/**
 * C12 pelo armazenamento (no app: appStorage, a porta única que avisa a nuvem). F4: primeiro reserva o número (lista
 * de alunos), depois grava os documentos por aluno já anônimos e, por último, a lista de alunos com o aluno anônimo
 * (sem a reserva). Se parar em qualquer ponto, repetir dá o mesmo número e o mesmo resultado; outra exclusão feita
 * no intervalo não pega o número reservado. O que está em pendentesPorNome fica.
 * Devolve o resultado de excluirAlunoDeVez + registrosAnonimizados (para o histórico antigo do servidor).
 */
export function excluirAlunoDeVezGuardado(storage, alunoId, agora, { numeroConfirmado = null } = {}) {
  // Revisão: com número confirmado pela nuvem, não reserva outro em silêncio; se a lista mudou, para sem gravar.
  if (numeroConfirmado !== null && reservaDoAluno(storage, alunoId) !== numeroConfirmado) return { aplicado: false, motivo: "conflito", numero: null, rotulo: null };
  const reserva = reservarExclusaoGuardada(storage, alunoId);
  if (!reserva.aplicado && reserva.motivo === "sem-alunos") return { aplicado: false, motivo: "sem-alunos", numero: null, rotulo: null };
  const alunos = lerLista(storage, ALUNOS_KEY);
  if (!alunos) return { aplicado: false, motivo: "sem-alunos", numero: null, rotulo: null };
  const treinadores = lerLista(storage, TREINADORES_STORAGE_KEY);
  const historico = lerDocumentoPorAluno(storage, HISTORICO_KEY, { alunos }).mapa || {};
  const planos = lerDocumentoPorAluno(storage, PLANOS_KEY, { alunos }).mapa || {};
  const substituicoes = lerDocumentoPorAluno(storage, SUBSTITUICOES_KEY, { alunos }).mapa || {};
  const resultado = excluirAlunoDeVez({ alunos, treinadores: treinadores || [], historico, planos, substituicoes }, alunoId, agora);
  if (!resultado.aplicado) return { ...resultado, registrosAnonimizados: [] };
  if (numeroConfirmado !== null && resultado.numero !== numeroConfirmado) return { aplicado: false, motivo: "conflito", numero: null, rotulo: null, registrosAnonimizados: [] };
  if (resultado.historico !== historico) storage.setItem(HISTORICO_KEY, textoDocumentoPorAluno(storage, HISTORICO_KEY, resultado.historico));
  if (resultado.planos !== planos) storage.setItem(PLANOS_KEY, textoDocumentoPorAluno(storage, PLANOS_KEY, resultado.planos));
  if (resultado.substituicoes !== substituicoes) storage.setItem(SUBSTITUICOES_KEY, textoDocumentoPorAluno(storage, SUBSTITUICOES_KEY, resultado.substituicoes));
  if (treinadores && resultado.treinadores !== treinadores) storage.setItem(TREINADORES_STORAGE_KEY, JSON.stringify(resultado.treinadores));
  storage.setItem(ALUNOS_KEY, JSON.stringify(resultado.alunos));
  return { ...resultado, registrosAnonimizados: propriaDe(resultado.historico, alunoId) || [] };
}

/**
 * F9(d): renomear o aluno atualiza o rótulo (studentName) dos registros dele no histórico, pelo id. Só o rótulo:
 * id, datas e conteúdo ficam; outros alunos e pendentesPorNome não mudam. Grava só se algo mudou.
 * Devolve { gravou, registros } (registros = os renomeados, para o servidor antigo do histórico).
 */
export function renomearAlunoNoHistorico(storage, alunoId, novoNome) {
  const nome = typeof novoNome === "string" ? novoNome.trim() : "";
  if (!nome || !alunoId) return { gravou: false, registros: [] };
  const mapa = lerDocumentoPorAluno(storage, HISTORICO_KEY).mapa;
  const registros = mapa ? propriaDe(mapa, alunoId) : undefined;
  if (!Array.isArray(registros) || !registros.some((item) => ehObjeto(item) && item.studentName !== nome)) return { gravou: false, registros: [] };
  const renomeados = registros.map((item) => (ehObjeto(item) && item.studentName !== nome ? { ...item, studentName: nome } : item));
  storage.setItem(HISTORICO_KEY, textoDocumentoPorAluno(storage, HISTORICO_KEY, { ...mapa, [alunoId]: renomeados }));
  return { gravou: true, registros: renomeados.filter((item, i) => item !== registros[i]) };
}

/**
 * F4: a exclusão inteira, na ordem: reservar o número -> (com nuvem) confirmar que a nuvem aceitou a reserva ->
 * antesDeAnonimizar (no app: apagar no servidor antigo do histórico) -> anonimizar -> (com nuvem) confirmar a lista final.
 * `confirmar(chave)` é o confirmarEnvio do motor da nuvem, ou null sem nuvem.
 * Devolve { aplicado, motivo?, confirmado, rotulo, numero, registrosAnonimizados, gravouReserva }.
 *   aplicado=false: nada foi anonimizado (motivo: sem-alunos | nao-encontrado | conflito | sem-resposta | servidor-antigo ...).
 *   aplicado=true e confirmado=false: anonimizado neste computador, mas a nuvem não aceitou a lista final; repetir termina.
 */
export async function excluirAlunoDeVezConfirmado({ storage, alunoId, agora, confirmar = null, antesDeAnonimizar = null }) {
  const reserva = reservarExclusaoGuardada(storage, alunoId);
  const gravouReserva = reserva.gravou;
  if (!reserva.aplicado && reserva.motivo !== "ja-excluido") return { aplicado: false, motivo: reserva.motivo, confirmado: false, gravouReserva };
  const numeroConfirmado = reserva.aplicado && confirmar ? reserva.numero : null;
  if (numeroConfirmado !== null) {
    const envio = await confirmar(ALUNOS_KEY);
    if (!envio.ok) return { aplicado: false, motivo: envio.motivo, confirmado: false, gravouReserva };
    // Revisão: "nada a enviar" também conta como confirmado; se uma leitura da nuvem trocou a lista local pela de
    // outro computador, a reserva sumiu daqui e a nuvem nunca a recebeu. Conferir o conteúdo, não só o envio.
    if (reservaDoAluno(storage, alunoId) !== numeroConfirmado) return { aplicado: false, motivo: "conflito", confirmado: false, gravouReserva };
  }
  if (antesDeAnonimizar && !(await antesDeAnonimizar())) return { aplicado: false, motivo: "servidor-antigo", confirmado: false, gravouReserva };
  const exclusao = excluirAlunoDeVezGuardado(storage, alunoId, agora, numeroConfirmado === null ? {} : { numeroConfirmado });
  // Revisão 2: "já excluído" também passa pela conferência (um clique anterior pode ter anonimizado aqui sem a nuvem aceitar)
  const jaExcluido = !exclusao.aplicado && exclusao.motivo === "ja-excluido";
  if (!exclusao.aplicado && !jaExcluido) return { ...exclusao, confirmado: false, gravouReserva };
  if (confirmar && exclusao.numero !== null) {
    // Revisão: tudo o que a exclusão grava (histórico, plano, trocas, professores e, por último, a lista) precisa
    // chegar à nuvem; em conflito, a próxima abertura traria o nome ou os dados de volta. A tela avisa e repetir
    // termina (a reserva confirmada continua na nuvem).
    for (const chave of CHAVES_EXCLUSAO) {
      const envio = await confirmar(chave);
      if (!envio.ok) return { ...exclusao, confirmado: false, motivoConfirmacao: envio.motivo, gravouReserva };
    }
    const naLista = lerLista(storage, ALUNOS_KEY)?.find((item) => item?.id === alunoId);
    if (naLista?.name !== exclusao.rotulo) return { ...exclusao, confirmado: false, motivoConfirmacao: "conflito", gravouReserva };
  }
  return { ...exclusao, confirmado: true, gravouReserva };
}

/** Documentos que a exclusão grava, na ordem de gravação (a lista de alunos por último). */
const CHAVES_EXCLUSAO = [HISTORICO_KEY, PLANOS_KEY, SUBSTITUICOES_KEY, TREINADORES_STORAGE_KEY, ALUNOS_KEY];

/** Número reservado para o aluno na lista guardada (null se não houver). */
function reservaDoAluno(storage, alunoId) {
  const aluno = lerLista(storage, ALUNOS_KEY)?.find((item) => item?.id === alunoId);
  return Number.isInteger(aluno?.removedNumberReserved) ? aluno.removedNumberReserved : null;
}

/**
 * F3: apaga os registros do aluno no servidor antigo do histórico (Cloudflare D1). `apagar(id)` faz o DELETE de um
 * registro e devolve a resposta (no app: historicoTreinosApi(`/api/workout-history?id=…`), escrita no controlador,
 * porque o contrato de tests/nuvem-sem-api-d1.test.mjs exige o endereço junto de historicoTreinosApi). 404 = este site não tem o servidor antigo (GitHub Pages sem nuvem) ou o registro não
 * está lá: não há o que apagar, e a exclusão segue. Outro erro, ou sem internet, conta como falha.
 * Devolve { ok, falhas, semServidor }.
 */
export async function apagarRegistrosNoServidorAntigo(registros, apagar) {
  const lista = Array.isArray(registros) ? registros : [];
  const resultados = await Promise.allSettled(lista.map(async (registro) => {
    const resposta = await apagar(String(registro?.id ?? ""));
    if (resposta.status === 404) return "sem-servidor";
    if (!resposta.ok) throw new Error(`history-delete-${resposta.status}`);
    return "apagado";
  }));
  const falhas = resultados.filter((resultado) => resultado.status === "rejected").length;
  return { ok: falhas === 0, falhas, semServidor: resultados.some((resultado) => resultado.status === "fulfilled" && resultado.value === "sem-servidor") };
}
