// Mapa dos nomes antigos (RPG TERRA, em inglês) para os nomes novos (TERRA, em português).
// NÃO renomear nem apagar nada daqui: é o contrato de leitura dos dados antigos (navegador e backups).
// Os nomes antigos só aparecem neste arquivo, nos seus testes e nas constantes do formato antigo de backup.

/** Chaves do localStorage: antiga -> nova. A migração COPIA para a nova e nunca apaga a antiga. */
export const MAPA_CHAVES = Object.freeze({
  // dados do usuário (entram no backup e na nuvem)
  "rpg-terra-master-profile-v1": "terra-perfil-administrador-v1",
  "rpg-terra-practitioners": "terra-alunos",
  "rpg-terra-teachers-v1": "terra-treinadores-v1",
  "rpg-terra-exercise-catalog": "terra-exercicios-catalogo",
  "rpg-terra-exercise-quarantine-v1": "terra-exercicios-quarentena-v1",
  "rpg-terra-exercise-filter-options-v1": "terra-exercicios-filtros-v1",
  "rpg-terra-exercise-notes": "terra-exercicios-notas",
  "rpg-terra-workout-library": "terra-biblioteca-treinos",
  "rpg-terra-workout-quarantine-v1": "terra-treinos-quarentena-v1",
  "rpg-terra-workout-archive-snapshots-v1": "terra-treinos-arquivados-v1",
  "rpg-terra-cycle-plans": "terra-planos-ciclo",
  "rpg-terra-training-log": "terra-registro-frequencia",
  "rpg-terra-workout-history": "terra-historico-treinos",
  "rpg-terra-exercise-loads": "terra-exercicios-cargas",
  "rpg-terra-exercise-substitutions": "terra-exercicios-substituicoes",
  "rpg-terra-achievement-catalog-v1": "terra-conquistas-catalogo-v1",
  "rpg-terra-achievement-activations-v1": "terra-conquistas-ativacoes-v1",
  "rpg-terra-test-achievement-activations-v1": "terra-conquistas-ativacoes-teste-v1",
  "rpg-terra-achievement-inventory-v1": "terra-conquistas-inventario-v1",
  "rpg-terra-achievement-notifications-v1": "terra-conquistas-notificacoes-v1",
  "rpg-terra-xp-reward-state-v1": "terra-xp-recompensas-v1",
  "rpg-terra-demo-practitioners-v44": "terra-demo-alunos-v44",
  "rpg-terra-default-pin-v1": "terra-pin-padrao-v1",
  "rpg-terra-demo-sequences-v22": "terra-demo-sequencias-v22",
  "rpg-terra-demo-cycles-v44": "terra-demo-ciclos-v44",
  "rpg-terra-demo-activities-v44": "terra-demo-atividades-v44",
  "rpg-terra-demo-achievements-v44": "terra-demo-conquistas-v44",
  "rpg-terra-privacy-cleanup-v1": "terra-limpeza-privacidade-v1",
  // operações pela metade (o app termina na abertura; o conteúdo guarda valores, não nomes de chave)
  "rpg-terra-pending-workout-library-mutation-v1": "terra-pendente-biblioteca-treinos-v1",
  "rpg-terra-pending-workout-completion-v1": "terra-pendente-conclusao-treino-v1",
  "rpg-terra-pending-exercise-catalog-transfer-v1": "terra-pendente-transferencia-exercicios-v1",
  "rpg-terra-pending-data-restoration-v1": "terra-pendente-restauracao-dados-v1",
  // técnicas, só deste navegador (renomeadas, mas NÃO copiadas: veja CHAVES_SEM_COPIA)
  "rpg-terra-training-sync-pulse": "terra-sinal-sincronizacao-treino",
  "rpg-terra-access-session-v1": "terra-sessao-acesso-v1",
  "rpg-terra-sync-queue-v1": "terra-nuvem-fila-v1",
  "rpg-terra-sync-base-v1": "terra-nuvem-base-v1",
  "rpg-terra-local-before-cloud-v1": "terra-local-antes-da-nuvem-v1",
});

/**
 * Chaves antigas que NÃO são copiadas:
 * - sinal entre abas e sessão de acesso (descartáveis; a pessoa digita o PIN de novo);
 * A fila, a base e a cópia "antes da nuvem" SÃO copiadas, com os nomes de chave traduzidos por dentro
 * (migrarValor): assim uma alteração ainda não enviada continua na fila e a versão conhecida de cada documento
 * continua valendo (o SQL 002 copia as linhas da nuvem para os nomes novos mantendo a versão).
 */
export const CHAVES_SEM_COPIA = Object.freeze([
  "rpg-terra-training-sync-pulse",
  "rpg-terra-access-session-v1",
  // diário de restauração pela metade: aponta para um registro no formato antigo; é convertido à parte
  // (migrateLegacyPendingRestoration, em backup-restoration.mjs), nunca copiado como texto.
  "rpg-terra-pending-data-restoration-v1",
]);

/** Chaves técnicas da nuvem cujo conteúdo guarda NOMES de chaves (traduzidos na cópia). */
const CHAVES_COM_NOMES_DENTRO = Object.freeze({
  "rpg-terra-sync-queue-v1": "fila",
  "rpg-terra-sync-base-v1": "base",
  "rpg-terra-local-before-cloud-v1": "copia",
});

/** Chaves antigas já proibidas antes da renomeação (dado sensível removido pela limpeza de privacidade). Ficam com o nome antigo. */
export const CHAVES_ANTIGAS_PROIBIDAS = Object.freeze(["rpg-terra-menstrual-settings", "rpg-terra-demo-menstrual-v44", "rpg-terra-achievements"]);

/** Nomes de eventos, canais e chaves de sessão (só em memória ou na aba; não há dado a copiar). */
export const MAPA_NOMES_TECNICOS = Object.freeze({
  "rpg-terra:restoration-lock": "terra:restauracao-bloqueio",
  "rpg-terra:achievement-notifications-changed": "terra:conquistas-notificacoes-alteradas",
  "rpg-terra:special-achievement-grants-changed": "terra:conquistas-especiais-concessoes-alteradas",
  "rpg-terra:master-consultation-ready": "terra:consulta-administrador-pronta",
  "rpg-terra:master-consultation-grant": "terra:consulta-administrador-permissao",
  "rpg-terra:assisted-master-attempts-v1": "terra:tentativas-acesso-assistido-v1",
  "rpg-terra-training-sync": "terra-sincronizacao-treino",
  "rpg-terra-data-restoration-v1": "terra-restauracao-dados-v1",
});

/** Formato de backup: antigo -> novo. O leitor do formato antigo fica para sempre. */
export const MAPA_FORMATO_BACKUP = Object.freeze({
  "rpg-terra-backup": "terra-backup",
  "rpg-terra-encrypted-backup": "terra-backup-criptografado",
  "rpg-terra-canonical-json-v1": "terra-json-canonico-v1",
  "application/vnd.rpg-terra.backup+json": "application/vnd.terra.backup+json",
  ".rpgterra": ".terra",
});

/** Marca gravada por último: só com ela as chaves novas valem. */
export const MARCA_MIGRACAO = "terra-migracao-v1";

export const PREFIXO_ANTIGO = "rpg-terra-";
export const PREFIXO_NOVO = "terra-";

const INVERSO = Object.freeze(Object.fromEntries(Object.entries(MAPA_CHAVES).map(([antiga, nova]) => [nova, antiga])));
const SEM_COPIA = new Set(CHAVES_SEM_COPIA);

/** Nome novo de uma chave antiga conhecida; null se não for chave antiga conhecida. */
export function chaveNova(chave) {
  return Object.hasOwn(MAPA_CHAVES, chave) ? MAPA_CHAVES[chave] : null;
}

/** Nome antigo de uma chave nova; null se não houver. */
export function chaveAntiga(chave) {
  return Object.hasOwn(INVERSO, chave) ? INVERSO[chave] : null;
}

/** Verdadeiro para chaves antigas que este mapa reconhece (copiadas, sem cópia ou proibidas). */
export function chaveAntigaConhecida(chave) {
  return Object.hasOwn(MAPA_CHAVES, chave) || CHAVES_ANTIGAS_PROIBIDAS.includes(chave);
}

const traduzir = (chave) => (typeof chave === "string" && chaveNova(chave)) || chave;
const traduzirObjeto = (objeto) => Object.fromEntries(Object.entries(objeto).map(([chave, valor]) => [traduzir(chave), valor]));
const ehObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);

/**
 * Conteúdo de um documento ao mudar de nome. Os documentos do usuário são copiados byte a byte: os nomes de
 * campos e valores dentro do JSON não mudam nesta entrega. Só a fila, a base e a cópia "antes da nuvem"
 * (técnicas) têm os NOMES de chave que guardam traduzidos; se o texto não for o JSON esperado, vai intacto.
 */
export function migrarValor(chaveAntigaDoValor, valor) {
  const tipo = CHAVES_COM_NOMES_DENTRO[chaveAntigaDoValor];
  if (!tipo || typeof valor !== "string") return valor;
  let dado;
  try { dado = JSON.parse(valor); } catch { return valor; }
  if (!ehObjeto(dado)) return valor;
  const novo = { ...dado };
  if (tipo === "fila") {
    if (Array.isArray(dado.pending)) novo.pending = dado.pending.map(traduzir);
    if (Array.isArray(dado.conflicts)) novo.conflicts = dado.conflicts.map((item) => (ehObjeto(item) ? { ...item, key: traduzir(item.key) } : item));
  } else if (tipo === "base") {
    if (ehObjeto(dado.docs)) novo.docs = traduzirObjeto(dado.docs);
  } else if (ehObjeto(dado.documents)) novo.documents = traduzirObjeto(dado.documents);
  return JSON.stringify(novo);
}

/**
 * Migração pura e idempotente de um conjunto de documentos { chave: texto }.
 * - Cada chave antiga conhecida (exceto as sem cópia) ganha uma cópia com o nome novo.
 * - Nada é apagado: as chaves antigas continuam na saída.
 * - Chave desconhecida passa intacta. Rodar de novo sobre a saída dá a mesma saída.
 * Retorna { documentos, copiadas: [[antiga, nova]] }.
 */
export function migrarLegado(documentos) {
  if (!documentos || typeof documentos !== "object" || Array.isArray(documentos)) throw new TypeError("migrarLegado espera um objeto { chave: texto }.");
  const saida = { ...documentos };
  const copiadas = [];
  for (const [antiga, valor] of Object.entries(documentos)) {
    const nova = chaveNova(antiga);
    if (!nova || SEM_COPIA.has(antiga) || typeof valor !== "string") continue;
    saida[nova] = migrarValor(antiga, valor);
    copiadas.push([antiga, nova]);
  }
  return { documentos: saida, copiadas };
}
