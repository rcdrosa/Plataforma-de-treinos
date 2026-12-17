"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */
// Estado e comportamento do app inteiro (movidos sem alteração, na mesma ordem, de AplicacaoTerra, antes RPGTerraApplication).
// As telas recebem o resultado deste hook (AppController) e só desenham.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PERFIL_ADMINISTRADOR_STORAGE_KEY, administradorAvatarPath, normalizePerfilAdministrador } from "../../funcionalidades/gamificacao/catalogo-avatares-equipe.mjs";
import { buildAlunoDashboard } from "../../funcionalidades/alunos/painel-aluno.mjs";
import { CONCESSAO_CONSULTA_ADMINISTRADOR, CONSULTA_ADMINISTRADOR_READY, authorizeConsultaAdministrador, consultaRequest } from "../../funcionalidades/acompanhamento/consulta-calendario-administrador.mjs";
import { temporadaAvatarStageForNivel } from "../../funcionalidades/gamificacao/progressao-avatar.mjs";
import { migrateDemoPerfilPins } from "../../funcionalidades/alunos/pin-perfil.mjs";
import { chavePerfilPin, gravarPinAdministrador, lerBloqueioPin, tentarPin } from "../../funcionalidades/alunos/conferencia-pin.mjs";
import { replaceCargaExercicioNumber, validateCargaExercicioNumber } from "../../funcionalidades/exercicios/carga-exercicio.mjs";
import { lateralidadeExercicio, formatPrescricaoExercicio, normalizeStructuredPrescricao, prescricaoFieldsFromCatalogo, prescricaoMode, prescricaoUnit, validatePrescricaoExercicio } from "../../funcionalidades/treinos/prescricao-exercicio.mjs";
import { canonicalExercicioId, commitExecutedCargas, lastExecutedCarga, latestExecutedCargaFromHistorico, mergeHistoricalExecutedCargas, migrateLegacyCargasExercicio, practitionerMemoryId, registroExecutedCarga, stageExecutedCarga } from "../../funcionalidades/exercicios/memoria-exercicio.mjs";
import { filterPerfisSelecao, guildMasterProfile, perfilRole, sortPerfisSelecao } from "../../funcionalidades/alunos/perfis-selecao.mjs";
import { assistidoAccessContext, isAssistidoAccessActive, numericPin } from "../../funcionalidades/alunos/acesso-assistido-perfil.mjs";
import { canManageCadastroAluno, civilToday, comparePerfisAluno, filterAlunoEntries, cadastroAlunoDraft, prepareAlunoPinChange, prepareCadastroAluno, prepareCadastroAlunoEdit, sortPerfisAluno } from "../../funcionalidades/alunos/cadastro-aluno.mjs";
import { can, safeAbaTreinador } from "../controle-acesso.mjs";
import { mensalAlunoRanking } from "../../funcionalidades/acompanhamento/frequencia-mensal.mjs";
import { escopoAcompanhamento } from "../../funcionalidades/acompanhamento/escopo-acompanhamento.mjs";
import { situacaoPrescricaoAluno } from "../../funcionalidades/treinos/situacao-prescricao.mjs";
import { createSubstituicaoPrescricao, registrarSubstituicaoDoAluno, substituicoesDoAluno } from "../../funcionalidades/treinos/personalizacao-prescricao.mjs";
import { NOTAS_EXERCICIO_STORAGE_KEY, notaExercicioFor, notaExercicioKey, normalizeNotasExercicio, saveNotaExercicio } from "../../funcionalidades/exercicios/notas-exercicio.mjs";
import { normalizeNivelTreino } from "../../funcionalidades/treinos/niveis-treino.mjs";
import { seedTestPlanosCiclo, seedTestPerfis, seedTestTreinos } from "../../funcionalidades/gamificacao/cenarios-teste.mjs";
import { INITIAL_CATALOGO_CONQUISTAS } from "../../funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { persistCatalogoConquistasChange, prepareCatalogoConquistasChange, readCatalogoConquistasForBiblioteca } from "../../funcionalidades/gamificacao/biblioteca-conquistas.mjs";
import { hydrateTestConquistaPersistence, isAuthorizedTestPerfilConquista, processTestConclusaoConquista } from "../../funcionalidades/gamificacao/persistencia-conquistas-teste.mjs";
import { isEligiblePerfilConquista, isEligibleRealPerfilConquista } from "../../funcionalidades/gamificacao/acesso-perfil-conquistas.mjs";
import { hydrateRealConquistaPersistence, processRealConclusaoConquista, readRealAtivacaoConquista } from "../../funcionalidades/gamificacao/persistencia-conquistas-reais.mjs";
import { buildGaleriaConquistasAlunos } from "../../funcionalidades/gamificacao/galeria-conquistas.mjs";
import type { GaleriaConquistasModel } from "../../funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos";
import { buildConquistaAlunoShowcase } from "../../funcionalidades/gamificacao/vitrine-conquistas.mjs";
import type { ConquistaShowcaseModel } from "../../funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas";
import { CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT, createConcessaoConquistaEspecialRepository } from "../../funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs";
import { NOTIFICACOES_CONQUISTA_CHANGED_EVENT, absorbNotificacaoConquistaBaseline, acknowledgeNotificacoesConquista, adiarNotificacoesConquista, retomarNotificacoesAdiadas, buildNotificacaoConquistaQueue, buildCelebracaoConquistaTreino, initializeNotificacaoConquistaBaseline, readNotificacaoConquistaBaseline, readAutomaticInventarioConquistas, reconcileNotificacoesConquista } from "../../funcionalidades/gamificacao/notificacoes-conquista.mjs";
import type { NotificacaoConquistaView } from "../../funcionalidades/gamificacao/componentes/NotificacaoConquistaDialog";
import { XP_RECOMPENSAS, xpProgressView } from "../../funcionalidades/gamificacao/progressao-xp.mjs";
import { absorbXpRecompensaBaseline, automaticConquistaXpRecompensaId, initializeXpRecompensaBaseline, reconcileXpRecompensas, reconcileXpRecompensasFromBaseline, conquistaEspecialXpRecompensaId } from "../../funcionalidades/gamificacao/recompensas-xp.mjs";
import { editTreinoInCurrentAba, readCriadorTreinoRoute, treinadorReturnRoute } from "../../funcionalidades/treinos/rota-criador-treino.mjs";
import { buildPrescricaoConfirmation, ciclosIniciaisPrescricao, ciclosPrescricaoValidos } from "../../funcionalidades/treinos/confirmacao-prescricao.mjs";
import { prescricaoPickerGroups } from "../../funcionalidades/treinos/seletor-prescricao.mjs";
import { prescricaoDraftChanged, prescricaoNeedsExitWarning } from "../../funcionalidades/treinos/protecao-rascunho-prescricao.mjs";
import { cargasDigitadasEmBlocosNaoConcluidos, cargasParaGuardarNaConclusao, conclusaoBlocoTreino } from "../../funcionalidades/treinos/conclusao-parcial-treino.mjs";

// C7: "Salvar" na pergunta das cargas digitadas em blocos não concluídos.
type OpcoesConclusaoTreino = { salvarCargasNaoConcluidas?: boolean };
import { executionCargaSubmissionAllowed, previousExecutionCargas } from "../../funcionalidades/alunos/clareza-experiencia-aluno.mjs";
import { canChooseOwnTreino, prepareFreeTreinoSelection, projectCicloChronology, letraTreinoForId, prescricaoTreinoSignature } from "../../funcionalidades/treinos/selecao-treino-livre.mjs";
import { closeDialogAndRestoreFocus } from "../../compartilhado/ui/interacoes-modal.mjs";
import { CATALOGO_EXERCICIOS_KEY, EXERCICIO_FILTER_OPTIONS_KEY, QUARENTENA_EXERCICIOS_KEY, catalogoComAposentados, referenciasExercicioGuardadas, commitCatalogoExerciciosTransfer, duplicateExercicioCatalogo, exercicioReferenceLocations, filterExerciciosCatalogo, hydrateAndSeedCatalogoExercicios, initialExercicioFilterOptions, legacyExercicioDuplicateGroups, mutateFilterOption, normalizeExercicioFilterOptions, permanentlyDeleteExercicio, exercicioQuarentena, restoreExercicio, validateExercicioCatalogo } from "../../funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { TREINADORES_STORAGE_KEY, activeTreinadoresForAluno, authorizedAlunosForSession, canAccessAluno, clearAccessSession, completedCiclosForAlunos, initialPerfisTreinador, normalizePerfisTreinador, prescriptionPractitioners, readAccessSession, resolveAdministrativeAuthPhase, shouldMountAdministrativePainel, treinoIsPrescritoForAlunos, writeAccessSession } from "../../funcionalidades/treinadores/perfis-treinador.mjs";
import { removeLegacyMenstrualData } from "../../compartilhado/armazenamento/migracoes-privacidade.mjs";
import { removeLegacyConquistas } from "../../funcionalidades/gamificacao/limpeza-conquistas-legadas.mjs";
import { criarTravaPorRascunho } from "../../compartilhado/ui/trava-por-rascunho.mjs";
import { MENSAGEM_REMOVER_TREINO, MENSAGEM_TREINO_DE_OUTRO_PROFESSOR, autorDaSessao, podeEditarTreino, podeRemoverTreino } from "../../funcionalidades/treinos/autoria-treino.mjs";
import { TREINO_ARCHIVE_SNAPSHOTS_KEY, QUARENTENA_TREINOS_KEY, archiveTreino, commitConclusaoTreino, createConclusaoTreino, duplicateModeloTreino, matchesPermanentDeleteConfirmation, permanentlyDeleteTreino, persistBibliotecaTreinos, recoverPendingBibliotecaMutation, recoverPendingConclusaoTreino, removeTreinoSourceCargas, restoreTreino, saveTreinoToStorage, snapshotTreinosPrescricao, sortTreinosForDisplay } from "../../funcionalidades/treinos/operacoes-treino.mjs";
import type { AdminExercicio, ConclusaoCiclo, PlanoCiclo, PlanosCiclo, ExercicioEditState, HistoricoCargasExercicios, SubstituicaoExercicio, SubstituicoesExercicio, RemocaoAlunoState, TreinoQuarentenado, Tela, RegistroFrequencia, TreinoSyncMessage, BlocoTreino, ExercicioTreino, HistoricoTreinos, RegistroTreino, ModeloTreino, NivelTreino } from "../../compartilhado/tipos";
import { flattenHistoricoTreinos, mergeHistoricoTreinos, normalizeAdminExercicios, normalizePlanoCiclo, normalizePerfisAluno, normalizeHistoricoTreinos, snapshotBlocosTreino } from "../../compartilhado/utilitarios/normalizadores";
import { emitStoredState, notifyTreinoSync, persistHistoricoTreinos, readStoredJson, treinoSyncChannelName, useStoredJsonState, historicoTreinosApi } from "../../compartilhado/armazenamento/armazenamento";
import { blankAdminExercicio, blankTreino, defaultAdminExercicios, defaultPinMigrationKey, defaultPerfisAluno, defaultSequenciaIds, defaultBibliotecaTreinos, demoActivityMigrationKey, demoCicloMigrationKey, demoAlunoMigrationKey, demoPorId, demoSequenciaLengths, demoSequenciaMigrationKey, alunos } from "../../compartilhado/armazenamento/dados-iniciais";
import type { AdminAluno, ExercicioFilterOption, ExercicioFilterOptions, ExercicioFilterType, PerfilSelecao, ExercicioQuarentenado, RankedAluno, StoredStateUpdate } from "../../compartilhado/tipos/tipos-estado";
import { useTreinadorManagement } from "../../funcionalidades/treinadores/use-gestao-treinadores";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { gravarDocumentoPorAluno, lerDocumentoPorAluno, lerHistoricoGuardado, textoDocumentoPorAluno } from "../../funcionalidades/alunos/chave-aluno.mjs";
import { applySubstituicoesExercicio, createId, getLocationSearch, localIsoDate, normalizeExercicioSearch, resolveStateUpdate, sequenciaLabel, subscribeLocation, letrasTreino } from "../../compartilhado/utilitarios/utilitarios";
import { appStorage } from "../../compartilhado/armazenamento/app-storage";
import { cloudSyncEngine } from "../../funcionalidades/nuvem/cliente-sincronizacao";
import { migrarDadosPessoaisGuardados } from "../../funcionalidades/alunos/dados-pessoais-aluno.mjs";
import { alunoDaRemocao, alunosArquivados, apagarRegistrosNoServidorAntigo, arquivarAluno, excluirAlunoDeVezConfirmado, renomearAlunoNoHistorico, restaurarAluno } from "../../funcionalidades/alunos/arquivo-aluno.mjs";
import { resolverAlunoDaRota } from "../../funcionalidades/alunos/rota-aluno.mjs";
import { ABAS_ALUNO, ABAS_TREINADOR, baseDoSite, escreverRota } from "../rotas.mjs";
import { abrirAbaDaConsulta, enderecoDoPerfil, enderecoVoltarAoAcompanhamento } from "../navegacao-perfis.mjs";
import { gravarModulo, irAoMenu } from "../../funcionalidades/area-logada/modulo-ativo.mjs";
import { encerrarSessaoAposTreino, enderecoSemAviso, lerAvisoSessaoEncerrada, limparEnderecoDoTreino } from "../../funcionalidades/alunos/fim-sessao.mjs";

const ABAS_ALUNO_VALORES: string[] = Object.values(ABAS_ALUNO);
// C8: o aviso "Sessão encerrada" vem no endereço (?aviso=sessao-encerrada) e é lido UMA vez por carga da página;
// depois o endereço é limpo (o F5 não repete o aviso), mas o aviso continua na tela.
let avisoSessaoDaCarga: boolean | null = null;
function lerAvisoSessaoDaCarga() {
  if (avisoSessaoDaCarga === null) avisoSessaoDaCarga = lerAvisoSessaoEncerrada(window.location.search);
  return avisoSessaoDaCarga;
}
const semAssinatura = () => () => {};
// C2: "nenhum aluno aberto" (antes era o primeiro aluno de demonstração, com PIN 0000). Sem nome e sem PIN.
const ALUNO_NENHUM = { ...alunos[0], name: "", initials: "", level: 1, pin: "", avatarVariant: "a" as const };

export function useAppController() {
  const locationSearch = useSyncExternalStore(subscribeLocation, getLocationSearch, () => "");
  const route = useMemo(() => {
    const params = new URLSearchParams(locationSearch);
    const criadorRoute = readCriadorTreinoRoute(params);
    const practitionerName = params.get("praticante");
    const practitionerId = params.get("perfil");
    const accessRole = params.get("papel");
    const consultaAdministrador = consultaRequest(params);
    return {
      trainerStandalone: params.get("area") === "treinador",
      trainerWorkoutLibrary: params.get("area") === "treinador" && params.get("aba") === "treinos",
      trainerTab: params.get("area") === "treinador" ? (ABAS_TREINADOR[params.get("aba") || ""] as typeof adminAbaOverride | undefined) ?? null : null,
      practitionerTab: (ABAS_ALUNO_VALORES.includes(params.get("aba-aluno") || "") ? params.get("aba-aluno") : null) as "profile" | "training" | "history" | "achievements" | null,
      workoutCreator: criadorRoute.standalone,
      workoutEditId: criadorRoute.workoutId,
      workoutReturnTier: criadorRoute.returnTier as NivelTreino | "all",
      workoutRecordId: params.get("registro"),
      accessRole,
      masterConsultation: consultaAdministrador,
      accessProfileId: params.get("perfil-admin"),
      // C2: o endereço só diz QUAL aluno (id, ou o nome de um link antigo); os dados vêm do perfil guardado.
      practitioner: practitionerName || practitionerId ? { id: practitionerId || "", name: practitionerName || "" } : null,
    };
  }, [locationSearch]);
  const [telaOverride, setTela] = useState<Tela | null>(null);
  const tela = telaOverride ?? (route.practitioner || route.accessRole ? "pin" : "select");
  const isAbaAluno = Boolean(route.practitioner);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const pinSubmittingRef=useRef(false);
  const [administradorPin,setAdministradorPin]=useState("");
  const [administradorPinMessage,setAdministradorPinMessage]=useState("");
  const [administradorPinSubmitting,setAdministradorPinSubmitting]=useState(false);
  const administradorPinSubmittingRef=useRef(false);
  // C3: troca obrigatória do PIN inicial do professor administrador
  const [trocaPinAdministradorAberta,setTrocaPinAdministradorAberta]=useState(false);
  const [trocaPinRascunho,setTrocaPinRascunho]=useState({pin:"",confirmacao:""});
  const [trocaPinErro,setTrocaPinErro]=useState<{campo:"pin"|"confirmacao";erro:string}|null>(null);
  const trocaPinSalvandoRef=useRef(false);
  const continuarAposTrocaPin=useRef<(()=>void)|null>(null);
  const [assistidoAccess,setAssistidoAccess]=useState<any>(null);
  const [treinoSession, setTreinoSession] = useState<{
    signature: string;
    executionId: string;
    doneBlocks: string[];
    editingLoad: string | null;
    loadDraft: string;
    pendingLoads: Record<string, string>;
    exerciseEdit: ExercicioEditState | null;
  }>(() => ({ signature: "", executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null }));
  const completedTreinoSessions = useRef(new Set<string>());
  const [abaPerfil, setAbaPerfil] = useState<"profile" | "training" | "history" | "achievements">(() => route.practitionerTab ?? "profile");
  const [concessaoConsultaAdministrador,setConcessaoConsultaAdministrador]=useState<any>(null);
  const [showAdminOverride, setShowAdmin] = useState<boolean | null>(null);
  const treinadorStandalone = route.trainerStandalone;
  const currentRole = route.accessRole || "practitioner";
  const criadorTreinoStandalone = route.workoutCreator;
  // C14: quem está no painel; cada professor edita só os treinos que criou, o professor administrador edita todos.
  const autorTreino = useMemo(() => autorDaSessao(currentRole, route.accessProfileId), [currentRole, route.accessProfileId]);
  const treinoEditavel = useCallback((workout: ModeloTreino) => podeEditarTreino(autorTreino, workout), [autorTreino]);
  const [showGrimoire, setShowGrimoire] = useState(false);
  const [adminAbaOverride, setAdminAba] = useState<"exercises" | "workouts" | "practitioners" | "achievements" | "avatars" | "teachers" | "security" | "tracking" | null>(null);
  const requestedAdminAba = adminAbaOverride ?? route.trainerTab ?? (route.trainerWorkoutLibrary ? "workouts" : "tracking");
  const adminAba = safeAbaTreinador(currentRole, requestedAdminAba);
  const [adminAlunos, setAdminAlunos] = useStoredJsonState(
    "terra-alunos",
    defaultPerfisAluno,
    normalizePerfisAluno,
  );
  const perfisConquistaEspeciais = useMemo(() => adminAlunos.filter(profile=>profile.active&& !profile.quarantined), [adminAlunos]);
  const [administradorVisual, setAdministradorVisual] = useStoredJsonState<{version:number;avatarId:string;pin?:string}|null>(PERFIL_ADMINISTRADOR_STORAGE_KEY, null, normalizePerfilAdministrador);
  const masterProfile = useMemo(()=>({...guildMasterProfile, avatarSrc: administradorAvatarPath(administradorVisual)}),[administradorVisual]);
  // E1 (perfis em abas novas): gravação feita em OUTRA aba (evento "storage") atualiza na hora tudo o que esta aba lê
  // pelo useStoredJsonState (antes só o avatar do administrador e os professores), para esta aba não regravar dado velho.
  useEffect(()=>{const sync=(event:StorageEvent)=>{if(event.key)emitStoredState(event.key);};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);},[]);
  const [treinadores, setTreinadores] = useStoredJsonState(
    TREINADORES_STORAGE_KEY,
    initialPerfisTreinador,
    normalizePerfisTreinador,
  );
  const routedAdministrativePerfil = route.accessRole === "guild-master"
    ? masterProfile
    : treinadores.find(teacher => teacher.id === route.accessProfileId && teacher.active && !teacher.quarantined) || null;
  // C2: só aluno ativo, com PIN guardado; inexistente, arquivado ou removido = "Aluno não encontrado".
  const rotaAluno = resolverAlunoDaRota(route.practitioner, adminAlunos);
  const routedPerfilAluno = rotaAluno.aluno;
  const assistidoTargetPerfil=routedPerfilAluno||(route.accessRole==="counselor"?routedAdministrativePerfil:null);
  const assistidoAccessActive=isAssistidoAccessActive(assistidoAccess,{authorizer:guildMasterProfile,target:assistidoTargetPerfil});
  const assistidoAccessInvalid=Boolean(assistidoAccess&&!assistidoAccessActive);
  const accessSession = typeof window !== "undefined" ? readAccessSession(window.sessionStorage, treinadores) : null;
  const expectedAdministrativeId = currentRole === "guild-master" ? guildMasterProfile.id : route.accessProfileId;
  const clientReady = useSyncExternalStore(() => () => {}, () => true, () => false);
  // C8: "Sessão encerrada" na escolha de perfil depois do treino
  const avisoSessaoDaCarga = useSyncExternalStore(semAssinatura, lerAvisoSessaoDaCarga, () => false);
  const [avisoSessaoLocal, setAvisoSessaoLocal] = useState(false);
  // D4: "Permita janelas pop-up para abrir a consulta" quando o navegador bloqueia a aba da consulta
  const [avisoConsultaBloqueada, setAvisoConsultaBloqueada] = useState("");
  const avisoSessaoEncerrada = clientReady && tela === "select" && (avisoSessaoDaCarga || avisoSessaoLocal);
  useEffect(() => {
    if (!avisoSessaoDaCarga) return;
    const limpo = enderecoSemAviso(window.location.pathname, window.location.search, window.location.hash);
    if (limpo) window.history.replaceState(window.history.state, "", limpo);
  }, [avisoSessaoDaCarga]);
  // C1 (alterado pelo E1): só quando o professor administrador abriu o aluno direto NESTA aba.
  const voltarAoAcompanhamento = clientReady ? enderecoVoltarAoAcompanhamento({ sessao: accessSession, abaDoAluno: isAbaAluno }, baseDoSite()) : null;
  const normalAdministrativeAuthPhase = resolveAdministrativeAuthPhase({
    ready: clientReady,
    profile: routedAdministrativePerfil,
    session: accessSession,
    role: currentRole,
    profileId: expectedAdministrativeId,
  });
  const administrativeAuthPhase=assistidoAccessActive&&currentRole==="counselor"?"authenticated":normalAdministrativeAuthPhase;
  const treinadorAuthorized = administrativeAuthPhase === "authenticated" && can(currentRole, "trainer:open");
  const showAdmin = showAdminOverride ?? Boolean(route.accessRole && treinadorAuthorized);
  const mountAdministrativePainel = shouldMountAdministrativePainel(administrativeAuthPhase, showAdmin && treinadorAuthorized);
  const cadastroAlunoAccess = {
    role: currentRole,
    authenticated: administrativeAuthPhase === "authenticated",
    panelAuthorized: mountAdministrativePainel && adminAba === "practitioners",
    hasManagementPermission: can(currentRole, "practitioners:manage"),
  };
  // C2: sem aluno aberto não há aluno de reserva nem fantasma: ALUNO_NENHUM não tem nome nem PIN (nenhum PIN confere).
  const activeAluno = routedAdministrativePerfil || routedPerfilAluno || ALUNO_NENHUM;
  const alunoNaoEncontrado = clientReady && !route.accessRole && rotaAluno.estado === "nao-encontrado";
  const [alunoView, setAlunoView] = useState<"current" | "quarantine">("current");
  const [alunoSearch, setAlunoSearch] = useState("");
  const [pinEditingId, setPinEditingId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState({ pin: "", confirmation: "" });
  const [pinEditErrors, setPinEditErrors] = useState<Record<string,string>>({});
  const pinEditOpener = useRef<HTMLButtonElement | null>(null);
  const pinEditFirstInput = useRef<HTMLInputElement | null>(null);
  const pinEditDialog = useRef<HTMLElement | null>(null);
  const [pendingRemocaoAluno, setPendingRemocaoAluno] = useState<RemocaoAlunoState | null>(null);
  const [removingAluno, setRemovingAluno] = useState(false);
  const removendoAlunoEmAndamento = useRef(false); // trava síncrona contra duplo clique (o estado só vale depois de redesenhar)
  const [alunoDeleteConfirmation, setAlunoDeleteConfirmation] = useState("");
  const [remocaoAlunoError, setRemocaoAlunoError] = useState("");
  const [adminExercicios, setAdminExercicios] = useStoredJsonState<AdminExercicio[]>(CATALOGO_EXERCICIOS_KEY, defaultAdminExercicios, normalizeAdminExercicios);
  const [quarentenaExercicios, setQuarentenaExercicios] = useStoredJsonState<ExercicioQuarentenado[]>(QUARENTENA_EXERCICIOS_KEY, [], value => Array.isArray(value) ? value as ExercicioQuarentenado[] : []);
  // C15: para LER registros antigos (conquistas) vale o catálogo com os aposentados; para montar treino, só os ativos.
  const catalogoExerciciosLeitura = useMemo(() => catalogoComAposentados(adminExercicios, quarentenaExercicios) as AdminExercicio[], [adminExercicios, quarentenaExercicios]);
  const exercicioAcaoEmAndamento = useRef(false); // C15: trava síncrona de Aposentar/Restaurar/Excluir de vez (duplo clique chega antes de redesenhar)
  const [exercicioFilterOptions, setExercicioFilterOptions] = useStoredJsonState<ExercicioFilterOptions>(EXERCICIO_FILTER_OPTIONS_KEY, initialExercicioFilterOptions() as ExercicioFilterOptions, value => normalizeExercicioFilterOptions(value) as ExercicioFilterOptions);
  const [exercicioSortMode, setExercicioSortMode] = useState<"alphabetical" | "category">("alphabetical");
  const [exercicioSearch, setExercicioSearch] = useState("");
  const [exercicioFilters, setExercicioFilters] = useState({equipment:[] as string[],movementPattern:[] as string[],category:[] as string[],achievementFamily:[] as string[]});
  const [bibliotecaExerciciosView, setBibliotecaExerciciosView] = useState<"active"|"quarantine"|"filters">("active");
  const [bibliotecaExerciciosNotice, setBibliotecaExerciciosNotice] = useState("");
  const [showNewAluno, setShowNewAluno] = useState(false);
  const [alunoDraft, setAlunoDraft] = useState(() => cadastroAlunoDraft(null));
  const [alunoFormErrors, setAlunoFormErrors] = useState<Record<string,string>>({});
  const [alunoSaving, setAlunoSaving] = useState(false);
  const alunoSavingRef = useRef(false);
  const travaSalvarTreino = useRef(criarTravaPorRascunho()); // F6: trava síncrona do salvar treino
  const alunoModalOpener = useRef<HTMLButtonElement | null>(null);
  const alunoNomeInput = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!showNewAluno) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") closeCadastroAluno(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  });
  const [newExercicio, setNewExercicio] = useState<Omit<AdminExercicio, "id">>(blankAdminExercicio);
  const [exercicioFormResetKey, setExercicioFormResetKey] = useState(0);
  const [editingAdminExercicio, setEditingAdminExercicio] = useState<AdminExercicio | null>(null);
  const [pendingRemocaoExercicio, setPendingRemocaoExercicio] = useState<AdminExercicio | null>(null);
  const [pendingExercicioPermanentDelete, setPendingExercicioPermanentDelete] = useState<string|null>(null);
  const [exercicioDeleteConfirmation, setExercicioDeleteConfirmation] = useState("");
  const [treinoDraft, setTreinoDraft] = useState<ModeloTreino>(() => blankTreino());
  const [duplicatingTreinoNome, setDuplicatingTreinoNome] = useState<string | null>(null);
  const [bibliotecaTreinosNotice, setBibliotecaTreinosNotice] = useState("");
  const [bibliotecaTreinos, setBibliotecaTreinos] = useState<ModeloTreino[]>(defaultBibliotecaTreinos);
  const [quarentenaTreinos, setQuarentenaTreinos] = useState<TreinoQuarentenado[]>([]);
  const [treinoArchiveSnapshots, setTreinoArchiveSnapshots] = useState<Record<string, ModeloTreino>>({});
  const [quarentenaTreinosView, setQuarentenaTreinosView] = useState(false);
  const [pendingRemocaoTreino, setPendingRemocaoTreino] = useState<{ workoutId: string; step: "initial" | "final" } | null>(null);
  const [pendingTreinoPermanentDelete, setPendingTreinoPermanentDelete] = useState<string | null>(null);
  const [treinoDeleteConfirmation, setTreinoDeleteConfirmation] = useState("");
  const [treinoDraftInitial, setTreinoDraftInitial] = useState(() => JSON.stringify(blankTreino()));
  const [criadorTreinoExitConfirmation, setCriadorTreinoExitConfirmation] = useState(false);
  const [savingTreino, setSavingTreino] = useState(false);
  const [treinoSaveNotice, setTreinoSaveNotice] = useState("");
  const [treinoSaveAttempted, setTreinoSaveAttempted] = useState(false);
  const [loadedTreinoEditId, setLoadedTreinoEditId] = useState<string | null>(null);
  const [previewTreino, setPreviewTreino] = useState<ModeloTreino | null>(null);
  const previewCloseRef = useRef<HTMLButtonElement>(null);
  const [nivelTreinoFilter, setNivelTreinoFilter] = useState<NivelTreino | "all">(() => route.workoutReturnTier || "all");
  const [registroFrequencia, setRegistroFrequencia] = useState<RegistroFrequencia>({});
  const [historicoTreinos, setHistoricoTreinos] = useState<HistoricoTreinos>({});
  const [historicoStorage, setHistoricoStorage] = useState<"loading" | "synced" | "local">("loading");
  // Conclusão de treino espera a hidratação silenciosa das conquistas antigas (que só roda depois de o histórico carregar);
  // sem isso, com o histórico remoto lento, conquistas antigas entram como novas, com XP e aviso.
  const hidratacaoConquistasPronta = useRef<{ promise: Promise<void>; resolve: () => void }>((() => { let resolve = () => {}; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; })());
  const completeTreinoRef = useRef<(opcoes?: OpcoesConclusaoTreino) => Promise<void>>(async () => {});
  const aguardandoHidratacaoConclusao = useRef(false);
  const [historicoTreinosLoaded, setHistoricoTreinosLoaded] = useState(false);
  const [pendingHistoricoDelete, setPendingHistoricoDelete] = useState<string | null>(null);
  const [historicoDeleteStep, setHistoricoDeleteStep] = useState<"initial" | "final">("initial");
  const [historicoDeleteConfirmation, setHistoricoDeleteConfirmation] = useState("");
  const [historicoDeleteBusy, setHistoricoDeleteBusy] = useState(false);
  const historicoDeleteEmAndamento = useRef(false); // trava síncrona: o estado só vale depois de redesenhar, e um duplo clique chega antes
  const [highlightedHistoricoId, setHighlightedHistoricoId] = useState<string | null>(null);
  const [historicoNotice, setHistoricoNotice] = useState("");
  const historicoDeleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [conclusaoNotice, setConclusaoNotice] = useState("");
  const [showConclusaoTreinoConfirmation, setShowConclusaoTreinoConfirmation] = useState(false);
  const [hadCafe, setHadCafe] = useState(false);
  const [hadCha, setHadCha] = useState(false);
  const [conclusaoTreinoSubmitting, setConclusaoTreinoSubmitting] = useState(false);
  const [planosCiclo, setPlanosCiclo] = useState<PlanosCiclo>({});
  // C5: o formulário de prescrição começa sem treinos (antes vinha a sequência padrão). F9(c): e sem ciclos (antes, 6).
  const [prescricaoCiclo, setPrescricaoCiclo] = useState<{ student: string; totalCycles: number; workoutIds: string[] }>({ student: defaultPerfisAluno[0]?.id || "", totalCycles: 0, workoutIds: [] }); // F9(c): 0 = campo de ciclos vazio
  const prescricaoDrafts = useRef<Record<string, typeof prescricaoCiclo>>({});
  const prescricaoBaselines = useRef<Record<string, typeof prescricaoCiclo>>({});
  const prescricaoEditedAlunos = useRef<Set<string>>(new Set());
  const [prescricaoSearch, setPrescricaoSearch] = useState("");
  const [nivelPrescricao, setNivelPrescricao] = useState<NivelTreino | "all">("all");
  const prescricaoSearchRef = useRef<HTMLInputElement>(null);
  const [pendingPrescricaoConfirmation, setPendingPrescricaoConfirmation] = useState<{ studentId: string; studentName: string; totalCycles: number; workoutIds: string[]; workouts: ModeloTreino[] } | null>(null);
  const [prescricaoConfirmationBusy, setPrescricaoConfirmationBusy] = useState(false);
  const [prescricaoConfirmationError, setPrescricaoConfirmationError] = useState("");
  const prescricaoConfirmationLock = useRef(false);
  const prescricaoSubmitRef = useRef<HTMLButtonElement>(null);
  const prescricaoCancelRef = useRef<HTMLButtonElement>(null);
  const [prescricaoNotice, setPrescricaoNotice] = useState("");
  const [historicoCargasExercicios, setHistoricoCargasExercicios] = useState<HistoricoCargasExercicios>({});
  const cargaEditButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const currentExecutionRegistrosCarga = useRef<Record<string, Record<string, string[]>>>({});
  const [cargaFocusRequest, setCargaFocusRequest] = useState<{ stripId: string; requestId: string } | null>(null);
  useLayoutEffect(() => {
    if (!cargaFocusRequest) return;
    cargaEditButtons.current[cargaFocusRequest.stripId]?.focus({ preventScroll:true });
  }, [cargaFocusRequest]);
  const [substituicoesExercicio, setSubstituicoesExercicio] = useState<SubstituicoesExercicio>({});
  const [notasExercicio, setNotasExercicio] = useStoredJsonState<Record<string, string>>(NOTAS_EXERCICIO_STORAGE_KEY, {}, normalizeNotasExercicio);
  const [editingNotasExercicio, setEditingNotasExercicio] = useState<string[]>([]);
  const [notaExercicioDrafts, setNotaExercicioDrafts] = useState<Record<string, string>>({});
  const [administradorExercicioPin, setAdministradorExercicioPin] = useState("");
  const [administradorExercicioPinError, setAdministradorExercicioPinError] = useState("");
  const [administradorExercicioAuthorized, setAdministradorExercicioAuthorized] = useState(false);
  const [catalogoConquistasAdministrador,setCatalogoConquistasAdministrador]=useState(() => {
    if(typeof window==="undefined")return structuredClone(INITIAL_CATALOGO_CONQUISTAS);
    const read=readCatalogoConquistasForBiblioteca(appStorage);
    return read.compatible?read.catalog:structuredClone(INITIAL_CATALOGO_CONQUISTAS);
  });
  const [lastCompletedTreino, setLastCompletedTreino] = useState("Treino");
  const [lastXpRecompensa,setLastXpRecompensa]=useState<{workout:number;achievements:number;total:number}>({workout:XP_RECOMPENSAS.workout,achievements:0,total:XP_RECOMPENSAS.workout});
  const [buscaPerfis, setBuscaPerfis] = useState("");
  const {
    treinadorNomeRef, treinadorDraft, setTreinadorDraft, treinadorView, setTreinadorView, pendingTreinadorAction, setPendingTreinadorAction,
    treinadorDeleteConfirmation, setTreinadorDeleteConfirmation, treinadorActionBusy,
    resetTreinadorDraft, toggleAlunoTreinador, saveTreinador, editTreinador, requestTreinadorAction, confirmTreinadorAction,
  } = useTreinadorManagement({ teachers: treinadores, setTeachers: setTreinadores, adminStudents: adminAlunos, currentRole, trainerAuthorized: treinadorAuthorized });
  useEffect(() => {
    hydrateAndSeedCatalogoExercicios(appStorage, defaultAdminExercicios);
    emitStoredState(CATALOGO_EXERCICIOS_KEY);
    emitStoredState(QUARENTENA_EXERCICIOS_KEY);
  }, []);
  useEffect(() => {
    if (historicoStorage === "loading") return;
    try {
      const inventariosBefore=new Map(adminAlunos.filter(isEligiblePerfilConquista).map(profile=>[profile.id,readAutomaticInventarioConquistas(appStorage,profile).inventory]));
      hydrateTestConquistaPersistence({
        storage: appStorage,
        profiles: adminAlunos,
        history: historicoTreinos,
        catalog: (()=>{const read=readCatalogoConquistasForBiblioteca(appStorage);return read.compatible?read.catalog:INITIAL_CATALOGO_CONQUISTAS;})(),
        exerciseCatalog: catalogoExerciciosLeitura,
      });
      hydrateRealConquistaPersistence({
        storage: appStorage,
        profiles: adminAlunos,
        history: historicoTreinos,
        catalog: (()=>{const read=readCatalogoConquistasForBiblioteca(appStorage);return read.compatible?read.catalog:INITIAL_CATALOGO_CONQUISTAS;})(),
        exerciseCatalog: catalogoExerciciosLeitura,
      });
      for(const profile of adminAlunos){
        if(!isEligiblePerfilConquista(profile))continue;
        const inventario=readAutomaticInventarioConquistas(appStorage,profile).inventory;
        const knownBefore=new Set(inventariosBefore.get(profile.id)?.items?.map((item:any)=>item.id)||[]),discoveredItems=inventario?.items?.filter((item:any)=>!knownBefore.has(item.id))||[],baselineAt=readNotificacaoConquistaBaseline({storage:appStorage,profile}).baselineInitializedAt,historicoPerfis=Object.values(historicoTreinos).flat().filter((entry:any)=>entry?.studentId===profile.id),silentHistoricalItems=discoveredItems.filter((item:any)=>{const registroId=item?.source?.recordId,entry=historicoPerfis.find((candidate:any)=>candidate?.id===registroId);return !baselineAt||!entry?.completedAt||Date.parse(entry.completedAt)<Date.parse(baselineAt);});
        if(silentHistoricalItems.length){const historicalInventario={...inventario,items:silentHistoricalItems};absorbXpRecompensaBaseline({storage:appStorage,profile,baselineSources:{automatic:inventario?.items||[]},sources:{automatic:silentHistoricalItems}});absorbNotificacaoConquistaBaseline({storage:appStorage,profile,baselineInventory:inventario,inventory:historicalInventario});}
        const sources={workout:Object.values(historicoTreinos).flat().filter((entry:any)=>entry?.studentId===profile.id),automatic:inventario?.items||[]};
        const rewarded=reconcileXpRecompensas({storage:appStorage,profile,sources});
        if(rewarded.credited>0&&rewarded.profiles)setAdminAlunos(rewarded.profiles as AdminAluno[]);
      }
    } catch { /* falha técnica de conquistas não afeta a aplicação */ }
    hidratacaoConquistasPronta.current.resolve();
  }, [catalogoExerciciosLeitura, adminAlunos, historicoStorage, setAdminAlunos, historicoTreinos]);
  const student = activeAluno;
  // C3: fim do bloqueio de PIN gravado (0 = livre); a tela de PIN compara com o relógio e mostra a contagem.
  const bloqueioPinAte = clientReady ? lerBloqueioPin(appStorage, chavePerfilPin(student)) : 0;
  const bloqueioAssistidoAte = clientReady ? lerBloqueioPin(appStorage, chavePerfilPin(guildMasterProfile)) : 0;
  // Chave dos dados do aluno aberto (plano, frequência, histórico, trocas): o ID dele. O nome é só rótulo.
  // Sem id (aluno só com nome: vindo do endereço ou o aluno de reserva da tela inicial) usa o id do ÚNICO aluno
  // cadastrado com esse nome; nome repetido ou desconhecido fica o próprio nome (não adivinha; a Parte C2 trata).
  const studentKey = useMemo(() => {
    if ("id" in student && typeof student.id === "string" && student.id) return student.id;
    const mesmoNome = adminAlunos.filter(item => item.name === student.name);
    return mesmoNome.length === 1 ? mesmoNome[0].id : student.name;
  }, [adminAlunos, student]);
  const studentMemoryId = practitionerMemoryId(adminAlunos.find(item => item.id === studentKey) || student);
  const alunoAvatarStage = temporadaAvatarStageForNivel(student.level);
  const monthPrefix = localIsoDate().slice(0, 7);
  const currentAdminAlunos = useMemo(() => {
    const indexed = adminAlunos.map((item,index) => ({ item, index })).filter(({item}) => !item.quarantined);
    const alphabetical = (entries: typeof indexed) => [...entries].sort((left,right) => comparePerfisAluno(left.item,right.item));
    return [...alphabetical(indexed.filter(({item})=>item.active)), ...alphabetical(indexed.filter(({item})=>!item.active))];
  }, [adminAlunos]);
  const visibleAdminAlunos = useMemo(() => filterAlunoEntries(currentAdminAlunos, alunoSearch), [currentAdminAlunos, alunoSearch]);
  const pinEditingAluno = pinEditingId ? adminAlunos.find(item => item.id === pinEditingId && item.active && !item.quarantined) : null;
  // C11: os arquivados (o aluno excluído de vez, já anônimo, não aparece em lista nenhuma).
  const quarentenadoAdminAlunos = useMemo(() => {
    const byId = new Map(adminAlunos.map((item,index)=>[item.id,index]));
    return sortPerfisAluno(alunosArquivados(adminAlunos)).map(item=>({item,index:byId.get(item.id)!}));
  }, [adminAlunos]);
  const sortedActiveAlunos = useMemo(() => filterPerfisSelecao(sortPerfisSelecao([
    masterProfile,
    ...treinadores.filter(teacher => teacher.active && !teacher.quarantined),
    ...adminAlunos.filter(item => item.active && !item.quarantined).map(item => ({ ...item, role: "practitioner" })),
  ]), buscaPerfis) as PerfilSelecao[], [adminAlunos, buscaPerfis, treinadores, masterProfile]);
  const accessibleAdminAlunos = useMemo(() => sortPerfisAluno(authorizedAlunosForSession(
    adminAlunos, currentRole, route.accessProfileId, treinadores,
  ) as typeof adminAlunos),
  [adminAlunos, currentRole, route.accessProfileId, treinadores]);
  const prescriptionStudents = useMemo(() => sortPerfisAluno(prescriptionPractitioners(adminAlunos, currentRole, route.accessProfileId, treinadores) as typeof adminAlunos), [adminAlunos, currentRole, route.accessProfileId, treinadores]);
  const duplicateTreinadorLinks = useMemo(() => adminAlunos.filter(item => activeTreinadoresForAluno(treinadores, item.id).length > 1), [adminAlunos, treinadores]);
  const relevantPrescricaoConflicts = currentRole === "guild-master" ? duplicateTreinadorLinks.length : duplicateTreinadorLinks.filter(item => treinadores.some(teacher => teacher.id === route.accessProfileId && teacher.practitionerIds.includes(item.id))).length;
  const activeTreinadores = useMemo(() => treinadores.filter(teacher => teacher.active && !teacher.quarantined), [treinadores]);
  const treinadoresQuarentenados = useMemo(() => treinadores.filter(teacher => teacher.quarantined), [treinadores]);
  const pendingTreinador = pendingTreinadorAction ? treinadores.find(teacher => teacher.id === pendingTreinadorAction.id) || null : null;
  // Ranking do Hall: mesma fonte do Perfil (histórico de treinos); vazio até o histórico ser lido, para nunca mostrar número errado.
  const ranking = useMemo(() => (historicoTreinosLoaded ? mensalAlunoRanking(adminAlunos, historicoTreinos) : []) as RankedAluno[], [adminAlunos, historicoTreinos, historicoTreinosLoaded]);
  // C4: o professor administrador acompanha todos os alunos ativos; o professor, só os vinculados a ele.
  const escopoDoAcompanhamento = useMemo(() => escopoAcompanhamento({ role: currentRole, perfilId: route.accessProfileId, alunos: adminAlunos, treinadores, registros: Object.values(historicoTreinos).flat() }), [adminAlunos, currentRole, route.accessProfileId, treinadores, historicoTreinos]);
  const acompanhamentoDashboards = useMemo(() => {
    const permitidos = new Set(escopoDoAcompanhamento.alunos.map(item => item.id));
    return currentAdminAlunos.filter(({item})=>item.active&&permitidos.has(item.id)).map(({item})=>{const inventarioRead=typeof window!=="undefined"?readAutomaticInventarioConquistas(appStorage,item):null;const conquistaDocument=inventarioRead?.compatible?{schemaVersion:1,inventories:[inventarioRead.inventory]}:null;const ativacao=typeof window!=="undefined"?readRealAtivacaoConquista(appStorage,item.id):null;return buildAlunoDashboard({profile:item,history:propriaDe<typeof historicoTreinos[string]>(historicoTreinos,item.id)||[],plan:propriaDe<typeof planosCiclo[string]>(planosCiclo,item.id),workouts:bibliotecaTreinos,teachers: treinadores,catalog:catalogoConquistasAdministrador,evaluationDate:localIsoDate(),achievementDocument: conquistaDocument,activationDate:ativacao?.compatible?ativacao.activation?.activationCivilDate:null});});
  },[currentAdminAlunos,escopoDoAcompanhamento,planosCiclo,catalogoConquistasAdministrador,treinadores,historicoTreinos,bibliotecaTreinos]);
  const visibleAdminExercicios = useMemo(() => filterExerciciosCatalogo(adminExercicios,{search:exercicioSearch,...exercicioFilters})
    .sort((a:AdminExercicio,b:AdminExercicio) => exercicioSortMode === "category" ? String(a.categoryId||a.category).localeCompare(String(b.categoryId||b.category),"pt-BR",{sensitivity:"base"}) || a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"}) : a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})) as AdminExercicio[], [adminExercicios,exercicioFilters,exercicioSearch,exercicioSortMode]);
  const legacyExercicioDuplicates = useMemo(() => legacyExercicioDuplicateGroups([...adminExercicios,...quarentenaExercicios.map(entry=>entry.exercise)]),[adminExercicios,quarentenaExercicios]);
  const sortedBibliotecaTreinos = useMemo(() => sortTreinosForDisplay(bibliotecaTreinos) as ModeloTreino[], [bibliotecaTreinos]);
  const visibleBibliotecaTreinos = useMemo(() => nivelTreinoFilter === "all"
    ? sortedBibliotecaTreinos
    : sortedBibliotecaTreinos.filter(workout => normalizeNivelTreino(workout.tier) === nivelTreinoFilter), [sortedBibliotecaTreinos, nivelTreinoFilter]);
  const treinoAlunoDates = propriaDe<string[]>(registroFrequencia, studentKey) || [];
  const totalTreinos = treinoAlunoDates.length;
  const xpView=xpProgressView(student.level,"xpBalance" in student?student.xpBalance:0,{xpTotal:"xpTotal" in student?student.xpTotal:undefined});
  const totalXp=xpView.totalXp,nivelXpTarget=xpView.cost,xpProgress=xpView.percentage;
  const historicoTreinosAlunos = useMemo(() => [...(propriaDe<typeof historicoTreinos[string]>(historicoTreinos, studentKey) || [])].sort((a, b) => b.completedAt.localeCompare(a.completedAt)), [studentKey, historicoTreinos]);
  const allHistoricoTreinos = useMemo(() => Object.values(historicoTreinos).flat(), [historicoTreinos]);
  const consultaAdministrador = useMemo(() => authorizeConsultaAdministrador({
    request: route.masterConsultation,
    grant: concessaoConsultaAdministrador,
    role: currentRole,
    authenticated: administrativeAuthPhase === "authenticated",
    hasTrackingPermission: can(currentRole,"tracking:view"),
    profiles: adminAlunos,
    records: allHistoricoTreinos,
  }), [adminAlunos, administrativeAuthPhase, allHistoricoTreinos, currentRole, concessaoConsultaAdministrador, route.masterConsultation]);
  const perfilGaleriaConquista = "id" in student ? adminAlunos.find(item => item.id === student.id) : undefined;
  const concessaoEspecialRepository = useMemo(() => createConcessaoConquistaEspecialRepository(), []);
  const [conquistasEspeciais,setConquistasEspeciais] = useState<any[]>([]);
  const [notificacaoEspecialSources,setNotificacaoEspecialSources]=useState<{definitions:any[];grants:any[]}>({definitions:[],grants:[]});
  const [notificacaoConquistaItems,setNotificacaoConquistaItems]=useState<NotificacaoConquistaView[]>([]);
  const [conquistaConclusaoItems,setConquistaConclusaoItems]=useState<NotificacaoConquistaView[]>([]);
  const [conclusaoPhase,setConclusaoPhase]=useState<"summary"|"celebration">("summary");
  const [notificacaoConquistaBusy,setNotificacaoConquistaBusy]=useState(false);
  const notificacaoConquistaBusyRef=useRef(false);
  const cargaSubmissionRef=useRef(false);
  useEffect(()=>{
    let mounted=true;
    const load=async()=>{if(!isEligiblePerfilConquista(perfilGaleriaConquista)){if(mounted)setConquistasEspeciais([]);return;}try{const [result,sources]=await Promise.all([concessaoEspecialRepository.forProfile({profile:perfilGaleriaConquista}),concessaoEspecialRepository.notificationSourcesForProfile({profile:perfilGaleriaConquista})]);if(mounted)setConquistasEspeciais(result.items);if(sources.authorized){const recompensaResult=reconcileXpRecompensas({storage:appStorage,profile:perfilGaleriaConquista,sources:{special:sources.grants}});if(recompensaResult.profiles)emitStoredState("terra-alunos");}}catch{if(mounted)setConquistasEspeciais([]);}};
    const refresh=()=>void load();
    queueMicrotask(refresh);
    window.addEventListener(CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT,refresh);
    return()=>{mounted=false;window.removeEventListener(CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT,refresh);};
  },[perfilGaleriaConquista,concessaoEspecialRepository]);
  const refreshNotificacoesConquista=useCallback(async({present=true}:{present?:boolean}={})=>{
    const ownEligiblePerfil=currentRole==="practitioner"&&isAbaAluno&&tela==="workout"&&routedPerfilAluno?.id===perfilGaleriaConquista?.id&&isEligiblePerfilConquista(perfilGaleriaConquista);
    if(!ownEligiblePerfil){if(present)setNotificacaoConquistaItems([]);return{pending:[]};}
    try{
      const sources=await concessaoEspecialRepository.notificationSourcesForProfile({profile:perfilGaleriaConquista});
      const inventarioRead=readAutomaticInventarioConquistas(appStorage,perfilGaleriaConquista);
      if(!sources.authorized||!inventarioRead.compatible)return{pending:[]};
      setNotificacaoEspecialSources({definitions:sources.definitions,grants:sources.grants});
      const reconciled=reconcileNotificacoesConquista({storage:appStorage,profile:perfilGaleriaConquista,inventory:inventarioRead.inventory,specialDefinitions:sources.definitions,specialGrants:sources.grants});
      const catalogoRead=readCatalogoConquistasForBiblioteca(appStorage),catalogo=catalogoRead.compatible?catalogoRead.catalog:INITIAL_CATALOGO_CONQUISTAS;
      const queue=buildNotificacaoConquistaQueue({profile:perfilGaleriaConquista,events:reconciled.pending,inventory:inventarioRead.inventory,catalog: catalogo,specialDefinitions:sources.definitions,specialGrants:sources.grants});
      const recompensaIds=new Set(perfilGaleriaConquista!.xpRewardIds||[]),activeRecompensaEspecialIds=new Set(perfilGaleriaConquista!.activeSpecialXpRewardIds||[]);
      const withXp=queue.map((item:any)=>({...item,xpBonus:item.source==="automatic"&&recompensaIds.has(automaticConquistaXpRecompensaId(perfilGaleriaConquista!.id,item.sourceId))?XP_RECOMPENSAS.automaticAchievement:item.source==="special"&&activeRecompensaEspecialIds.has(conquistaEspecialXpRecompensaId(perfilGaleriaConquista!.id,item.sourceId))?XP_RECOMPENSAS.specialAchievement:0}));
      if(present)setNotificacaoConquistaItems(withXp as NotificacaoConquistaView[]);
      return{pending:withXp,sources,inventory:inventarioRead.inventory};
    }catch{return{pending:[]};}
  },[perfilGaleriaConquista,currentRole,isAbaAluno,routedPerfilAluno?.id,tela,concessaoEspecialRepository]);
  useEffect(()=>{
    if(tela!=="workout"){if(tela!=="complete")queueMicrotask(()=>setNotificacaoConquistaItems([]));return;}
    const refresh=()=>void refreshNotificacoesConquista();queueMicrotask(refresh);
    window.addEventListener(NOTIFICACOES_CONQUISTA_CHANGED_EVENT,refresh);
    window.addEventListener(CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT,refresh);
    return()=>{window.removeEventListener(NOTIFICACOES_CONQUISTA_CHANGED_EVENT,refresh);window.removeEventListener(CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT,refresh);};
  },[refreshNotificacoesConquista,tela]);
  const galeriaConquistasModel = useMemo(() => buildGaleriaConquistasAlunos({
    profile:perfilGaleriaConquista,
    storage:typeof window === "undefined" ? undefined : appStorage,
    history:historicoTreinos,
    exerciseCatalog:catalogoExerciciosLeitura,
    getEvaluationDate:localIsoDate,
    specialAchievements: conquistasEspeciais,
  }) as GaleriaConquistasModel, [perfilGaleriaConquista, catalogoExerciciosLeitura, conquistasEspeciais, historicoTreinos]);
  const galeriaConquistasVisible = galeriaConquistasModel.visible;
  const conquistaShowcaseModel = useMemo(() => buildConquistaAlunoShowcase(galeriaConquistasModel) as ConquistaShowcaseModel, [galeriaConquistasModel]);
  const pendingHistoricoEntry = pendingHistoricoDelete ? historicoTreinosAlunos.find(entry => entry.id === pendingHistoricoDelete) || null : null;
  const recentTreinos = historicoTreinosAlunos.slice(0, 2);
  const cicloAluno = normalizePlanoCiclo(propriaDe(planosCiclo, studentKey));
  const treinoSelectionPerfil = "id" in student ? adminAlunos.find(item => item.id === student.id) : undefined;
  // C5: sem plano gravado o aluno fica "Aguardando a prescrição do seu professor" (nenhum plano padrão).
  // C6: com todos os treinos feitos, "Fale com seu professor para uma nova prescrição" (perfil de teste segue repetindo).
  const situacaoPrescricao = situacaoPrescricaoAluno(cicloAluno, { permiteRepetir: isAuthorizedTestPerfilConquista(treinoSelectionPerfil) });
  const prescricaoAlunoSignature = prescricaoTreinoSignature(treinoSelectionPerfil?.id, cicloAluno)
    || `${studentKey}|${cicloAluno.updatedAt}|${cicloAluno.totalCycles}|${cicloAluno.workoutIds.join("|")}`;
  const cicloProjection = projectCicloChronology({ profile:treinoSelectionPerfil, plan:cicloAluno, history:historicoTreinosAlunos });
  const treinoPrescritoId = cicloProjection.nextWorkoutId || cicloAluno.workoutIds[0];
  const canSelectProjectedTreino = canChooseOwnTreino({
    role:currentRole,
    authenticated:tela === "workout" && !assistidoAccessInvalid && routedPerfilAluno?.id === treinoSelectionPerfil?.id,
    sessionPractitionerId:routedPerfilAluno?.id,
    targetPractitionerId:treinoSelectionPerfil?.id,
  });
  const treinoExecutionSignature = `${prescricaoAlunoSignature}|${cicloAluno.completed.length}|${treinoPrescritoId}`;
  const currentTreinoSession = treinoSession.signature === treinoExecutionSignature
    ? treinoSession
    : { signature:treinoExecutionSignature,executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null };
  const { doneBlocks: doneBlocos, editingLoad: editingCarga, loadDraft: cargaDraft, pendingLoads: pendingCargas, exerciseEdit: exercicioEdit } = currentTreinoSession;
  const updateTreinoSession = <Key extends keyof Omit<typeof currentTreinoSession, "signature">>(
    key: Key,
    update: StoredStateUpdate<(typeof currentTreinoSession)[Key]>,
  ) => {
    setTreinoSession((storedSession) => {
      const session = storedSession.signature === treinoExecutionSignature
        ? storedSession
        : { signature:treinoExecutionSignature,executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null };
      return { ...session, [key]: resolveStateUpdate(update, session[key]) };
    });
  };
  const setDoneBlocos = (update: StoredStateUpdate<string[]>) => updateTreinoSession("doneBlocks", update);
  const setEditingCarga = (update: StoredStateUpdate<string | null>) => updateTreinoSession("editingLoad", update);
  const setCargaDraft = (update: StoredStateUpdate<string>) => updateTreinoSession("loadDraft", update);
  const setPendingCargas = (update: StoredStateUpdate<Record<string, string>>) => updateTreinoSession("pendingLoads", update);
  const setExercicioEdit = (update: StoredStateUpdate<ExercicioEditState | null>) => updateTreinoSession("exerciseEdit", update);
  const treinoAlunoCount = Math.max(1, cicloAluno.workoutIds.length);
  const sequenciaAluno = sequenciaLabel(treinoAlunoCount);
  const totalTreinosCiclo = cicloAluno.totalCycles * treinoAlunoCount;
  const nextLetraTreino = letraTreinoForId(cicloAluno, treinoPrescritoId);
  const archivedCurrentTreino = quarentenaTreinos.find(item => item.workout.id === treinoPrescritoId)?.workout || treinoArchiveSnapshots[treinoPrescritoId];
  const prescritoSnapshot = cicloAluno.workoutSnapshots?.[treinoPrescritoId];
  const baseCurrentTreino = removeTreinoSourceCargas(prescritoSnapshot || bibliotecaTreinos.find(workout => workout.id === treinoPrescritoId) || archivedCurrentTreino || bibliotecaTreinos[0] || defaultBibliotecaTreinos[0]);
  const currentTreinoArchived = Boolean(archivedCurrentTreino && !bibliotecaTreinos.some(workout => workout.id === treinoPrescritoId));
  // C16: trocas de exercício só do aluno aberto (chave = id dele) e da prescrição atual dele.
  const currentTreinoChanges = substituicoesDoAluno(substituicoesExercicio, studentKey, baseCurrentTreino.id, prescricaoAlunoSignature) as SubstituicaoExercicio[];
  const currentTreino = applySubstituicoesExercicio(baseCurrentTreino, currentTreinoChanges);
  const currentNivelTreino = normalizeNivelTreino(currentTreino.tier);
  const currentBlocos = currentTreino.blocks;
  const hasUnsavedNotaExercicio = editingNotasExercicio.some(notaKey => (notaExercicioDrafts[notaKey] ?? notaExercicioFor(notasExercicio, notaKey)) !== notaExercicioFor(notasExercicio, notaKey));
  const conclusaoBloco = conclusaoBlocoTreino(currentBlocos, doneBlocos);
  // C7: cargas digitadas em blocos não concluídos (a janela de encerrar pergunta se salva).
  const cargasNaoConcluidas = cargasDigitadasEmBlocosNaoConcluidos(conclusaoBloco, pendingCargas) as Record<string, string>;
  const completedBlocos = conclusaoBloco.completedBlockIds.length;
  const progress = currentBlocos.length ? Math.round((completedBlocos / currentBlocos.length) * 100) : 0;
  // prescricaoCiclo.student guarda o ID do aluno (o nome aparece só na tela).
  const prescricaoBase = useCallback((alunoId: string) => {
    const plan = propriaDe(planosCiclo, alunoId) ? normalizePlanoCiclo(planosCiclo[alunoId]) : undefined;
    return { student: alunoId, totalCycles: ciclosIniciaisPrescricao(plan), workoutIds: plan?.workoutIds || [] };
  }, [planosCiclo]);
  const prescricaoDirty = (draft: typeof prescricaoCiclo) =>
    prescricaoDraftChanged(draft, prescricaoBaselines.current[draft.student] || prescricaoBase(draft.student));
  const hasUnsavedPrescricao = prescricaoNeedsExitWarning({
    areaActive: mountAdministrativePainel && adminAba === "workouts",
    role: currentRole,
    currentDraft: prescricaoCiclo,
    drafts: prescricaoDrafts.current,
    baselines: prescricaoBaselines.current,
    editedStudents: prescricaoEditedAlunos.current,
    availableStudents: prescriptionStudents.map(item => item.id),
  });
  useEffect(() => {
    if (!mountAdministrativePainel || adminAba !== "workouts") return;
    let cancelled = false;
    const selected = prescriptionStudents.some(item => item.id === prescricaoCiclo.student)
      ? prescricaoCiclo.student : prescriptionStudents[0]?.id || "";
    if (!selected) {
      if (prescricaoCiclo.student) queueMicrotask(() => {
        if (!cancelled) setPrescricaoCiclo({ student: "", totalCycles: 0, workoutIds: [] });
      });
      return () => { cancelled = true; };
    }
    if (prescricaoEditedAlunos.current.has(selected)) return;
    const base = prescricaoBase(selected);
    prescricaoBaselines.current[selected] = { ...base, workoutIds: [...base.workoutIds] };
    if (prescricaoCiclo.student !== selected || prescricaoCiclo.totalCycles !== base.totalCycles
      || prescricaoCiclo.workoutIds.join("|") !== base.workoutIds.join("|")) queueMicrotask(() => {
        if (!cancelled && !prescricaoEditedAlunos.current.has(selected)) setPrescricaoCiclo(base);
      });
    return () => { cancelled = true; };
  }, [mountAdministrativePainel, adminAba, prescriptionStudents, prescricaoBase, prescricaoCiclo.student, prescricaoCiclo.totalCycles, prescricaoCiclo.workoutIds]);
  const { selected: selectedPickerTreinos, available: filteredPickerTreinos } = prescricaoPickerGroups(sortedBibliotecaTreinos, prescricaoCiclo.workoutIds, prescricaoSearch, nivelPrescricao, normalizeNivelTreino) as { selected: ModeloTreino[]; available: ModeloTreino[] };
  const currentPlanoPrescricao = propriaDe(planosCiclo, prescricaoCiclo.student) ? normalizePlanoCiclo(planosCiclo[prescricaoCiclo.student]) : null;
  const completedPlanosCiclo = completedCiclosForAlunos(planosCiclo, accessibleAdminAlunos, normalizePlanoCiclo);
  const perfilCompletedPlanosCiclo = completedCiclosForAlunos(planosCiclo, [{ id: studentKey }], normalizePlanoCiclo);
  const pendingAlunoRemocao = alunoDaRemocao(adminAlunos, pendingRemocaoAluno);
  const pendingRemocaoTrajectory = pendingAlunoRemocao ? (() => {
    const alunoId = pendingAlunoRemocao.id;
    const treinoDates = propriaDe<string[]>(registroFrequencia, alunoId) || [];
    const historicoEntries = propriaDe<typeof historicoTreinos[string]>(historicoTreinos, alunoId) || [];
    const plan = propriaDe(planosCiclo, alunoId) ? normalizePlanoCiclo(planosCiclo[alunoId]) : null;
    const timelineDates = [...treinoDates, ...historicoEntries.map(entry => entry.date)].filter(Boolean).sort();
    return {
      workouts: treinoDates.length,
      xp: Number(pendingAlunoRemocao.xpTotal) || 0,
      records: historicoEntries.length,
      completedSessions: plan?.completed.length || 0,
      prescribedSessions: plan ? plan.totalCycles * plan.workoutIds.length : 0,
      firstTraining: timelineDates[0] || "",
      lastTraining: timelineDates[timelineDates.length - 1] || "",
    };
  })() : null;

  useEffect(() => {
    // A4 (LGPD): limpa nascimento, gênero e forma de apresentação guardados (local, nuvem ou backup antigo)
    // pelo appStorage, para a versão limpa chegar também à nuvem.
    if (migrarDadosPessoaisGuardados(appStorage).includes(TREINADORES_STORAGE_KEY)) emitStoredState(TREINADORES_STORAGE_KEY);
    let nextPerfis = readStoredJson(
      appStorage.getItem("terra-alunos"),
      defaultPerfisAluno,
      normalizePerfisAluno,
    );
    if (!appStorage.getItem(demoAlunoMigrationKey)) {
      const additions = defaultPerfisAluno.filter((item) => ["Beatriz", "Davi"].includes(item.name) && !nextPerfis.some((profile) => profile.name === item.name));
      nextPerfis = [...nextPerfis, ...additions];
      appStorage.setItem(demoAlunoMigrationKey, "1");
    }
    if (!appStorage.getItem(defaultPinMigrationKey)) {
      nextPerfis = migrateDemoPerfilPins(nextPerfis, alunos.map((profile) => profile.name));
      appStorage.setItem(defaultPinMigrationKey, "1");
    }
    nextPerfis = seedTestPerfis(nextPerfis) as AdminAluno[];
    appStorage.setItem("terra-alunos", JSON.stringify(nextPerfis));
    emitStoredState("terra-alunos");
  }, []);

  useEffect(() => {
    if (abaPerfil !== "history" || !highlightedHistoricoId) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`history-record-${highlightedHistoricoId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [abaPerfil, highlightedHistoricoId]);

  useEffect(() => {
    const request=route.masterConsultation;
    if(!request||!window.opener)return;
    const receive=(event:MessageEvent)=>{if(event.origin!==window.location.origin||event.source!==window.opener)return;const data=event.data;if(data?.type!==CONCESSAO_CONSULTA_ADMINISTRADOR||data.nonce!==request.nonce)return;setConcessaoConsultaAdministrador({nonce:data.nonce,profileId:data.profileId,recordId:data.recordId||null});};
    window.addEventListener("message",receive);
    const ready=()=>window.opener?.postMessage({type:CONSULTA_ADMINISTRADOR_READY,nonce:request.nonce},window.location.origin);
    ready();const retry=window.setInterval(ready,200);const stop=window.setTimeout(()=>window.clearInterval(retry),2000);
    return()=>{window.clearInterval(retry);window.clearTimeout(stop);window.removeEventListener("message",receive);};
  },[route.masterConsultation]);

  useEffect(() => {
    if (tela !== "workout" || !route.workoutRecordId) return;
    const entry = historicoTreinosAlunos.find(item => item.id === route.workoutRecordId);
    queueMicrotask(() => {
      setAbaPerfil("history");
      setHighlightedHistoricoId(entry?.id || null);
      setHistoricoNotice(entry ? "Registro aberto a partir do Calendário de treinos concluídos." : "O registro solicitado não está disponível.");
    });
  }, [route.workoutRecordId, tela, historicoTreinosAlunos]);

  useEffect(() => {
    function readBibliotecaTreinos() {
      try {
        recoverPendingBibliotecaMutation(appStorage);
      } catch {
        setBibliotecaTreinosNotice("Uma alteração pendente da Biblioteca não pôde ser recuperada.");
      }
      const storedQuarentena = appStorage.getItem(QUARENTENA_TREINOS_KEY);
      let normalizedQuarentena: TreinoQuarentenado[] = [];
      try {
        const parsedQuarentena = storedQuarentena ? JSON.parse(storedQuarentena) as TreinoQuarentenado[] : [];
        normalizedQuarentena = Array.isArray(parsedQuarentena) ? parsedQuarentena.map(entry => ({
          ...entry,
          workout: removeTreinoSourceCargas(entry.workout),
        })) : [];
      } catch { /* mantém a quarentena vazia quando o valor persistido é inválido */ }
      const stored = appStorage.getItem("terra-biblioteca-treinos");
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Array<ModeloTreino & { tier?: NivelTreino }>;
          if (Array.isArray(parsed)) {
            const normalized = parsed.map(workout => ({
              ...removeTreinoSourceCargas(workout),
              tier: normalizeNivelTreino(workout.tier, defaultBibliotecaTreinos.find(item => item.id === workout.id)?.tier || "escudeiro"),
            }));
            const seededBiblioteca = seedTestTreinos(normalized, normalizedQuarentena) as ModeloTreino[];
            setBibliotecaTreinos(seededBiblioteca);
            appStorage.setItem("terra-biblioteca-treinos", JSON.stringify(seededBiblioteca));
          }
          setQuarentenaTreinos(normalizedQuarentena);
          const storedSnapshots = appStorage.getItem(TREINO_ARCHIVE_SNAPSHOTS_KEY);
          const parsedSnapshots = storedSnapshots ? JSON.parse(storedSnapshots) as Record<string, ModeloTreino> : {};
          setTreinoArchiveSnapshots(parsedSnapshots && typeof parsedSnapshots === "object" ? parsedSnapshots : {});
          return;
        } catch {
          appStorage.removeItem("terra-biblioteca-treinos");
        }
      }
      const seededBiblioteca = seedTestTreinos(defaultBibliotecaTreinos, normalizedQuarentena) as ModeloTreino[];
      appStorage.setItem("terra-biblioteca-treinos", JSON.stringify(seededBiblioteca));
      appStorage.setItem(QUARENTENA_TREINOS_KEY, JSON.stringify(normalizedQuarentena));
      appStorage.setItem(TREINO_ARCHIVE_SNAPSHOTS_KEY, "{}");
      setBibliotecaTreinos(seededBiblioteca);
      setQuarentenaTreinos(normalizedQuarentena);
      setTreinoArchiveSnapshots({});
    }
    readBibliotecaTreinos();
    const handleLocalSync = (event: Event) => {
      const message = (event as CustomEvent<TreinoSyncMessage>).detail;
      if (!message || message.type === "library") readBibliotecaTreinos();
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") readBibliotecaTreinos(); };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(treinoSyncChannelName) : null;
    const handleChannelSync = (event: MessageEvent<TreinoSyncMessage>) => {
      if (event.data?.type === "library") readBibliotecaTreinos();
    };
    channel?.addEventListener("message", handleChannelSync);
    window.addEventListener("storage", readBibliotecaTreinos);
    window.addEventListener("focus", readBibliotecaTreinos);
    window.addEventListener(treinoSyncChannelName, handleLocalSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", readBibliotecaTreinos);
      window.removeEventListener("focus", readBibliotecaTreinos);
      window.removeEventListener(treinoSyncChannelName, handleLocalSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.removeEventListener("message", handleChannelSync);
      channel?.close();
    };
  }, []);

  useEffect(() => {
    function readCicloData() {
      const activeBiblioteca = readStoredJson(
        appStorage.getItem("terra-biblioteca-treinos"),
        defaultBibliotecaTreinos,
        value => Array.isArray(value) ? value as ModeloTreino[] : defaultBibliotecaTreinos,
      );
      const archivedBiblioteca = Object.values(readStoredJson(
        appStorage.getItem(TREINO_ARCHIVE_SNAPSHOTS_KEY),
        {} as Record<string, ModeloTreino>,
        value => value && typeof value === "object" ? value as Record<string, ModeloTreino> : {},
      ));
      const prescricaoSource = [...activeBiblioteca, ...archivedBiblioteca]
        .filter((workout, index, all) => all.findIndex(item => item.id === workout.id) === index);
      const withPrescricaoSnapshots = (plan: PlanoCiclo): PlanoCiclo => plan.workoutSnapshots
        ? plan
        : { ...plan, workoutSnapshots: snapshotTreinosPrescricao(prescricaoSource, plan.workoutIds) as Record<string, ModeloTreino> };
      // Demonstração escrita por nome e guardada pelo id fixo do aluno de demonstração (demoPorId).
      const demoPlans: PlanosCiclo = demoPorId({
        Beatriz: {
          totalCycles: 3,
          workoutIds: defaultBibliotecaTreinos.slice(0, 4).map((workout) => workout.id),
          completed: [
            { workout: "A", workoutId: defaultBibliotecaTreinos[0].id, workoutName: defaultBibliotecaTreinos[0].name, date: localIsoDate(new Date(Date.now() - 8 * 86400000)) },
            { workout: "B", workoutId: defaultBibliotecaTreinos[1].id, workoutName: defaultBibliotecaTreinos[1].name, date: localIsoDate(new Date(Date.now() - 6 * 86400000)) },
            { workout: "C", workoutId: defaultBibliotecaTreinos[2].id, workoutName: defaultBibliotecaTreinos[2].name, date: localIsoDate(new Date(Date.now() - 3 * 86400000)) },
          ],
          assignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)),
          updatedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        },
        Davi: {
          totalCycles: 1,
          workoutIds: defaultBibliotecaTreinos.slice(0, 2).map((workout) => workout.id),
          completed: [
            { workout: "A", workoutId: defaultBibliotecaTreinos[0].id, workoutName: defaultBibliotecaTreinos[0].name, date: localIsoDate(new Date(Date.now() - 5 * 86400000)) },
            { workout: "B", workoutId: defaultBibliotecaTreinos[1].id, workoutName: defaultBibliotecaTreinos[1].name, date: localIsoDate(new Date(Date.now() - 1 * 86400000)) },
          ],
          assignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)),
          updatedAt: new Date(Date.now() - 9 * 86400000).toISOString(),
        },
      });
      const sequenciaDemoPorId = demoPorId(demoSequenciaLengths);
      const storedPlans = appStorage.getItem("terra-planos-ciclo");
      if (storedPlans) {
        try {
          // Migração (Parte B): chave por nome -> id do aluno; nome repetido/sem aluno -> pendentesPorNome. Idempotente.
          const lido = lerDocumentoPorAluno<Partial<PlanoCiclo>>(appStorage, "terra-planos-ciclo");
          if (!lido.mapa) throw new Error("planos-invalidos");
          if (lido.conflitos.length) console.warn("Planos guardados por nome sem aluno único: ficaram em pendentesPorNome.", lido.conflitos);
          const parsed = lido.mapa;
          let normalized = Object.fromEntries(Object.entries(parsed).map(([alunoId, plan]) => [alunoId, withPrescricaoSnapshots(normalizePlanoCiclo(plan))])) as PlanosCiclo;
          if (!appStorage.getItem(demoSequenciaMigrationKey)) {
            normalized = Object.fromEntries(Object.entries(normalized).map(([name,plan]) => {
              const sequenciaLength = propriaDe<number>(sequenciaDemoPorId, name);
              if (!sequenciaLength) return [name,plan];
              const treinoIds = defaultBibliotecaTreinos.slice(0,sequenciaLength).map(workout => workout.id);
              const sequenciaChanged = plan.workoutIds.length !== treinoIds.length || plan.workoutIds.some((id,index) => id !== treinoIds[index]);
              return [name,{...plan,workoutIds: treinoIds,workoutSnapshots:sequenciaChanged ? undefined : plan.workoutSnapshots,completed:sequenciaChanged ? [] : plan.completed,assignedAt:sequenciaChanged ? localIsoDate() : plan.assignedAt}];
            })) as PlanosCiclo;
            appStorage.setItem(demoSequenciaMigrationKey,"1");
          }
          if (!appStorage.getItem(demoCicloMigrationKey)) {
            normalized = {
              ...normalized,
              ...Object.fromEntries(Object.entries(demoPlans).filter(([alunoId]) => !propriaDe(normalized, alunoId))),
            };
            appStorage.setItem(demoCicloMigrationKey, "1");
          }
          normalized = Object.fromEntries(Object.entries(normalized).map(([name, plan]) => [name, withPrescricaoSnapshots(plan)])) as PlanosCiclo;
          normalized = seedTestPlanosCiclo(normalized, prescricaoSource) as PlanosCiclo;
          setPlanosCiclo(normalized);
          appStorage.setItem("terra-planos-ciclo", textoDocumentoPorAluno(appStorage, "terra-planos-ciclo", normalized));
        } catch {
          appStorage.removeItem("terra-planos-ciclo");
        }
      } else {
        const seeded: PlanosCiclo = {
          ...demoPorId<PlanoCiclo>({
            Ana: { totalCycles: 6, workoutIds: defaultSequenciaIds, completed: [{workout:"A",workoutId:defaultSequenciaIds[0],workoutName:defaultBibliotecaTreinos[0].name,date:localIsoDate(new Date(Date.now()-4*86400000))},{workout:"B",workoutId:defaultSequenciaIds[1],workoutName:defaultBibliotecaTreinos[1].name,date:localIsoDate(new Date(Date.now()-2*86400000))}], assignedAt: localIsoDate() },
            Carlos: { totalCycles: 4, workoutIds: defaultSequenciaIds.slice(0,2), completed: [], assignedAt: localIsoDate() },
            Luiza: { totalCycles: 6, workoutIds: defaultSequenciaIds.slice(0,2), completed: [], assignedAt: localIsoDate() },
            Marcos: { totalCycles: 5, workoutIds: defaultSequenciaIds, completed: [], assignedAt: localIsoDate() },
          }),
          ...demoPlans,
        };
        const seededWithSnapshots = seedTestPlanosCiclo(
          Object.fromEntries(Object.entries(seeded).map(([name, plan]) => [name, withPrescricaoSnapshots(normalizePlanoCiclo(plan))])) as PlanosCiclo,
          prescricaoSource,
        ) as PlanosCiclo;
        appStorage.setItem("terra-planos-ciclo", JSON.stringify(seededWithSnapshots));
        appStorage.setItem(demoSequenciaMigrationKey,"1");
        appStorage.setItem(demoCicloMigrationKey,"1");
        setPlanosCiclo(seededWithSnapshots);
      }
      const storedCargas = appStorage.getItem("terra-exercicios-cargas");
      if (storedCargas) {
        // Aluno: a migração comum (nome -> id sem adivinhar). Exercício: a conversão antiga de nome -> id do catálogo.
        const lidoCargas = lerDocumentoPorAluno<HistoricoCargasExercicios[string]>(appStorage, "terra-exercicios-cargas");
        const migratedCargas = migrateLegacyCargasExercicio(lidoCargas.mapa || {}, [], adminExercicios) as HistoricoCargasExercicios;
        setHistoricoCargasExercicios(migratedCargas);
        if (lidoCargas.mapa) appStorage.setItem("terra-exercicios-cargas", textoDocumentoPorAluno(appStorage, "terra-exercicios-cargas", migratedCargas));
      }
      else {
        const seededCargas: HistoricoCargasExercicios = {};
        appStorage.setItem("terra-exercicios-cargas", JSON.stringify(seededCargas));
        setHistoricoCargasExercicios(seededCargas);
      }
    }
    readCicloData();
    const handleLocalSync = (event: Event) => {
      const message = (event as CustomEvent<TreinoSyncMessage>).detail;
      if (!message || message.type === "prescription") readCicloData();
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") readCicloData(); };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(treinoSyncChannelName) : null;
    const handleChannelSync = (event: MessageEvent<TreinoSyncMessage>) => {
      if (event.data?.type === "prescription") readCicloData();
    };
    channel?.addEventListener("message", handleChannelSync);
    window.addEventListener("storage", readCicloData);
    window.addEventListener("focus", readCicloData);
    window.addEventListener(treinoSyncChannelName, handleLocalSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", readCicloData);
      window.removeEventListener("focus", readCicloData);
      window.removeEventListener(treinoSyncChannelName, handleLocalSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.removeEventListener("message", handleChannelSync);
      channel?.close();
    };
  }, [adminExercicios, adminAlunos]);

  useEffect(() => {
    function readSubstituicoesExercicio() {
      const stored = appStorage.getItem("terra-exercicios-substituicoes");
      if (!stored) {
        setSubstituicoesExercicio({});
        return;
      }
      try {
        JSON.parse(stored);
        const lido = lerDocumentoPorAluno<SubstituicaoExercicio[]>(appStorage, "terra-exercicios-substituicoes");
        setSubstituicoesExercicio((lido.mapa || {}) as SubstituicoesExercicio);
      } catch {
        appStorage.removeItem("terra-exercicios-substituicoes");
        setSubstituicoesExercicio({});
      }
    }
    readSubstituicoesExercicio();
    window.addEventListener("storage", readSubstituicoesExercicio);
    window.addEventListener("focus", readSubstituicoesExercicio);
    return () => {
      window.removeEventListener("storage", readSubstituicoesExercicio);
      window.removeEventListener("focus", readSubstituicoesExercicio);
    };
  }, []);

  useEffect(() => {
    function readLog() {
      try {
        recoverPendingConclusaoTreino(appStorage);
      } catch {
        setHistoricoStorage("local");
      }
      const addDemoActivities = !appStorage.getItem(demoActivityMigrationKey);
      const stored = appStorage.getItem("terra-registro-frequencia");
      const today = new Date().getDate();
      const makeDates = (days: number[]) => days.filter(day => day <= today).map(day => `${monthPrefix}-${String(day).padStart(2,"0")}`);
      let nextLog: RegistroFrequencia;
      if (stored) {
        // Migração (Parte B): chave por nome -> id do aluno; o que não tem aluno único vai para pendentesPorNome.
        const lido = lerDocumentoPorAluno<string[]>(appStorage, "terra-registro-frequencia");
        if (lido.conflitos.length) console.warn("Frequência guardada por nome sem aluno único: ficou em pendentesPorNome.", lido.conflitos);
        nextLog = { ...(lido.mapa || {}) };
      } else {
        nextLog = demoPorId({ Ana: makeDates([1,2,4,5,7,8,10]), Luiza: makeDates([1,3,5,7,9]), Carlos: makeDates([2,4,6,8]), Marcos: makeDates([1,4,8]) });
      }
      if (addDemoActivities) {
        const demoAtividades = demoPorId({ Beatriz: makeDates([2,4,6,8,11,13]), Davi: makeDates([5,9]) });
        for (const [alunoId, datas] of Object.entries(demoAtividades)) if (!propriaDe(nextLog, alunoId)) nextLog[alunoId] = datas;
      }
      appStorage.setItem("terra-registro-frequencia", textoDocumentoPorAluno(appStorage, "terra-registro-frequencia", nextLog));
      setRegistroFrequencia(nextLog);

      let bibliotecaForHistorico = defaultBibliotecaTreinos;
      let cargasForHistorico: HistoricoCargasExercicios = {};
      try {
        const storedBiblioteca = appStorage.getItem("terra-biblioteca-treinos");
        const parsedBiblioteca = storedBiblioteca ? JSON.parse(storedBiblioteca) as ModeloTreino[] : null;
        if (Array.isArray(parsedBiblioteca) && parsedBiblioteca.length) bibliotecaForHistorico = parsedBiblioteca;
      } catch { /* mantém a biblioteca padrão para recuperar registros antigos */ }
      try {
        const storedCargas = appStorage.getItem("terra-exercicios-cargas");
        if (storedCargas) cargasForHistorico = JSON.parse(storedCargas) as HistoricoCargasExercicios;
      } catch { /* registros antigos continuam legíveis sem a carga em cache */ }

      // Demonstração escrita por nome: guarda pelo id do aluno de demonstração, com o nome como rótulo do registro.
      const historicoDemo = (porNome: Record<string, Array<Record<string, unknown>>>) => demoPorId(Object.fromEntries(
        Object.entries(porNome).map(([nome, registros]) => [nome, registros.map(registro => ({ ...registro, studentName: nome }))]),
      ));
      const storedHistorico = appStorage.getItem("terra-historico-treinos");
      const historicoSeed = historicoDemo({ Ana: [
        { date: "2026-07-26", completedAt: "2026-07-26T10:00:00.000Z", workoutId: defaultSequenciaIds[0], workoutName: defaultBibliotecaTreinos[0].name, workoutTier: defaultBibliotecaTreinos[0].tier, letter: "A", sequence: "ABC", cycleNumber: 1 },
        { date: "2026-07-26", completedAt: "2026-07-26T11:30:00.000Z", workoutId: defaultSequenciaIds[1], workoutName: defaultBibliotecaTreinos[1].name, workoutTier: defaultBibliotecaTreinos[1].tier, letter: "B", sequence: "ABC", cycleNumber: 1 },
      ] });
      let cachedHistorico: HistoricoTreinos;
      try {
        // Migração (Parte B): chave por nome -> id; cada registro passa a ter studentId = id (nome fica de rótulo).
        // Histórico guardado como LISTA (versão antiga aceitava) é lido como lista, nunca trocado pela demonstração.
        const lido = storedHistorico ? lerHistoricoGuardado(appStorage) : null;
        if (lido?.conflitos.length) console.warn("Histórico guardado por nome sem aluno único: ficou em pendentesPorNome.", lido.conflitos);
        cachedHistorico = normalizeHistoricoTreinos(lido?.valor || historicoSeed, bibliotecaForHistorico, cargasForHistorico);
      } catch {
        cachedHistorico = normalizeHistoricoTreinos(historicoSeed, bibliotecaForHistorico, cargasForHistorico);
      }
      if (addDemoActivities) {
        const scenarioHistorico = normalizeHistoricoTreinos(historicoDemo({
          Beatriz: [
            { date: localIsoDate(new Date(Date.now() - 8 * 86400000)), workoutId: defaultBibliotecaTreinos[0].id, workoutName: defaultBibliotecaTreinos[0].name, letter: "A", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 6 * 86400000)), workoutId: defaultBibliotecaTreinos[1].id, workoutName: defaultBibliotecaTreinos[1].name, letter: "B", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 3 * 86400000)), workoutId: defaultBibliotecaTreinos[2].id, workoutName: defaultBibliotecaTreinos[2].name, letter: "C", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
          ],
          Davi: [
            { date: localIsoDate(new Date(Date.now() - 5 * 86400000)), workoutId: defaultBibliotecaTreinos[0].id, workoutName: defaultBibliotecaTreinos[0].name, letter: "A", sequence: "AB", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 1 * 86400000)), workoutId: defaultBibliotecaTreinos[1].id, workoutName: defaultBibliotecaTreinos[1].name, letter: "B", sequence: "AB", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)) },
          ],
        }), bibliotecaForHistorico, cargasForHistorico);
        cachedHistorico = mergeHistoricoTreinos(cachedHistorico, scenarioHistorico);
        appStorage.setItem(demoActivityMigrationKey, "1");
      }
      cachedHistorico = gravarDocumentoPorAluno(appStorage, "terra-historico-treinos", cachedHistorico).mapa as HistoricoTreinos;
      setHistoricoTreinos(cachedHistorico);
      setHistoricoTreinosLoaded(true);

      void (async () => {
        try {
          const response = await historicoTreinosApi("/api/workout-history", { cache: "no-store" });
          if (!response.ok) throw new Error("Histórico indisponível");
          const payload = await response.json() as { entries?: RegistroTreino[] };
          const remoteHistorico = normalizeHistoricoTreinos(payload.entries || [], bibliotecaForHistorico, cargasForHistorico);
          const latestLocalHistorico = normalizeHistoricoTreinos(
            lerDocumentoPorAluno<RegistroTreino[]>(appStorage, "terra-historico-treinos").mapa || cachedHistorico,
            bibliotecaForHistorico,
            cargasForHistorico,
          );
          const remoteIds = new Set(flattenHistoricoTreinos(remoteHistorico).map((entry) => entry.id));
          const missingEntries = flattenHistoricoTreinos(latestLocalHistorico).filter((entry) => !remoteIds.has(entry.id));
          if (missingEntries.length) await persistHistoricoTreinos(missingEntries);
          // grava pela migração comum: registro antigo do servidor que ainda traga o nome no studentId vai para o id
          const mergedHistorico = gravarDocumentoPorAluno(appStorage, "terra-historico-treinos", mergeHistoricoTreinos(remoteHistorico, latestLocalHistorico)).mapa as HistoricoTreinos;
          setHistoricoTreinos(mergedHistorico);
          setHistoricoStorage("synced");
        } catch {
          setHistoricoStorage("local");
        }
      })();
    }
    readLog();
    window.addEventListener("storage", readLog);
    window.addEventListener("focus", readLog);
    return () => { window.removeEventListener("storage", readLog); window.removeEventListener("focus", readLog); };
  }, [monthPrefix]);

  const treinoDraftDirty = Boolean(treinoDraftInitial) && JSON.stringify(treinoDraft) !== treinoDraftInitial;
  const criadorTreinoVisible = showGrimoire || criadorTreinoStandalone;
  const treinoEditLoading = Boolean(criadorTreinoStandalone && route.workoutEditId && loadedTreinoEditId !== route.workoutEditId);

  useEffect(() => {
    if (!criadorTreinoStandalone || !route.workoutEditId || loadedTreinoEditId === route.workoutEditId) return;
    const editId = route.workoutEditId;
    const storedBiblioteca = readStoredJson(
      appStorage.getItem("terra-biblioteca-treinos"),
      bibliotecaTreinos,
      value => Array.isArray(value) ? value as ModeloTreino[] : bibliotecaTreinos,
    );
    const storedQuarentena = readStoredJson(
      appStorage.getItem(QUARENTENA_TREINOS_KEY),
      quarentenaTreinos,
      value => Array.isArray(value) ? value as TreinoQuarentenado[] : quarentenaTreinos,
    );
    const activeTreino = storedBiblioteca.find(item => item.id === editId);
    const archived = storedQuarentena.some(item => item.workout.id === editId);
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (activeTreino && !podeEditarTreino(autorTreino, activeTreino)) {
        const blockedDraft = { ...blankTreino(), id: editId };
        setTreinoDraft(blockedDraft);
        setTreinoDraftInitial(JSON.stringify(blockedDraft));
        setTreinoSaveNotice(MENSAGEM_TREINO_DE_OUTRO_PROFESSOR);
      } else if (activeTreino) {
        const draft = JSON.parse(JSON.stringify(activeTreino)) as ModeloTreino;
        setTreinoDraft(draft);
        setTreinoDraftInitial(JSON.stringify(draft));
        setDuplicatingTreinoNome(null);
        setTreinoSaveNotice("");
        setTreinoSaveAttempted(false);
      } else {
        const blockedDraft = { ...blankTreino(), id: editId };
        setTreinoDraft(blockedDraft);
        setTreinoDraftInitial(JSON.stringify(blockedDraft));
        setTreinoSaveNotice(archived
          ? "Este treino está arquivado. Restaure-o antes de editar."
          : "O treino solicitado não foi encontrado na Biblioteca.");
      }
      setLoadedTreinoEditId(editId);
    });
    return () => { cancelled = true; };
  }, [loadedTreinoEditId, route.workoutEditId, criadorTreinoStandalone, bibliotecaTreinos, quarentenaTreinos, autorTreino]);

  useEffect(() => {
    if (!criadorTreinoStandalone || !treinoDraftDirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [criadorTreinoStandalone, treinoDraftDirty]);

  useEffect(() => {
    if (!previewTreino) return;
    previewCloseRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewTreino(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewTreino]);

  useEffect(() => {
    removeLegacyConquistas(appStorage);
    removeLegacyMenstrualData(appStorage);
  }, []);

  useEffect(() => {
    if (!hasUnsavedNotaExercicio && !hasUnsavedPrescricao) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasUnsavedNotaExercicio, hasUnsavedPrescricao]);

  useEffect(() => {
    if (!pendingPrescricaoConfirmation) return;
    prescricaoCancelRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !prescricaoConfirmationLock.current) {
        closeDialogAndRestoreFocus(() => setPendingPrescricaoConfirmation(null), prescricaoSubmitRef.current);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [pendingPrescricaoConfirmation]);

  useEffect(() => {
    if (tela !== "workout" || perfilRole(student) !== "practitioner") return;
    const merged = mergeHistoricalExecutedCargas(
      historicoCargasExercicios,
      studentMemoryId,
      propriaDe<typeof historicoTreinos[string]>(historicoTreinos, studentKey) || [],
      currentTreino.blocks.flatMap(bloco => bloco.exercises),
    ) as HistoricoCargasExercicios;
    if (merged === historicoCargasExercicios) return;
    appStorage.setItem("terra-exercicios-cargas", textoDocumentoPorAluno(appStorage, "terra-exercicios-cargas", merged));
    const updateState = window.setTimeout(() => setHistoricoCargasExercicios(merged), 0);
    return () => window.clearTimeout(updateState);
  }, [currentTreino, historicoCargasExercicios, tela, student, studentKey, studentMemoryId, historicoTreinos]);

  function openConsultaCalendarioAdministrador(perfilId:string,registroId:string|null=null){
    const nonce=window.crypto.randomUUID(),params=new URLSearchParams({papel:"guild-master","consulta-perfil":perfilId,"consulta-chave":nonce});
    if(registroId)params.set("consulta-registro",registroId);
    // D4: bloqueada pelo navegador, a tela avisa (antes não acontecia nada)
    const aberta=abrirAbaDaConsulta((url,alvo)=>window.open(url,alvo),escreverRota(params,baseDoSite()));
    setAvisoConsultaBloqueada(aberta.aviso);
    const child=aberta.filha;if(!child)return;
    let concedido=false;const receive=(event:MessageEvent)=>{if(concedido||event.origin!==window.location.origin||event.source!==child||event.data?.type!==CONSULTA_ADMINISTRADOR_READY||event.data?.nonce!==nonce)return;concedido=true;child.postMessage({type:CONCESSAO_CONSULTA_ADMINISTRADOR,nonce,profileId: perfilId,recordId: registroId},window.location.origin);window.removeEventListener("message",receive);};
    window.addEventListener("message",receive);window.setTimeout(()=>window.removeEventListener("message",receive),5000);
  }

  // E1: abrir um perfil (escolha de perfil e Acompanhamento) é um link para aba nova (perfilHref, src/app/navegacao-perfis.mjs).
  // Aqui sobra só o botão "Perfil" do Calendário de treinos concluídos, que abre a CONSULTA somente leitura.
  function chooseAluno(item: { id: string }, source?: "master-calendar") {
    if (source === "master-calendar") openConsultaCalendarioAdministrador(item.id, null);
  }
  const perfilHref = (perfil: { id?: unknown; role?: string }) => enderecoDoPerfil(perfil, baseDoSite());

  function openRegistroTreinoAcompanhado(row: {profile?:{id?:string};id?:string}) {
    if (!row.profile?.id || !row.id) return;
    openConsultaCalendarioAdministrador(row.profile.id,row.id);
  }

  // C9: o × adia os avisos até o próximo treino e o adiamento fica GRAVADO no documento das notificações
  // (terra-conquistas-notificacoes-v1, já sincronizado e no backup): recarregar a página não os traz de volta.
  // Voltam quando o aluno conclui o próximo treino (retomarNotificacoesAdiadas em completeTreino).
  function deferNotificacoesConquista(){
    if(notificacaoConquistaBusyRef.current)return;
    const presentedItems=notificacaoConquistaItems;
    const ownPerfil=currentRole==="practitioner"&&isAbaAluno&&routedPerfilAluno?.id===perfilGaleriaConquista?.id&&isEligiblePerfilConquista(perfilGaleriaConquista);
    if(ownPerfil&&presentedItems.length){
      notificacaoConquistaBusyRef.current=true;
      try{adiarNotificacoesConquista({storage:appStorage,profile:perfilGaleriaConquista,eventIds:presentedItems.map(item=>item.eventId)});}
      catch{/* sem gravar, o aviso só fecha (como antes) */}
      finally{notificacaoConquistaBusyRef.current=false;}
    }
    setNotificacaoConquistaItems([]);
  }

  function confirmNotificacoesConquista(openGaleria=false){
    const presentedItems=notificacaoConquistaItems;
    if(notificacaoConquistaBusyRef.current||!presentedItems.length)return;
    const ownPerfil=currentRole==="practitioner"&&isAbaAluno&&routedPerfilAluno?.id===perfilGaleriaConquista?.id&&isEligiblePerfilConquista(perfilGaleriaConquista);
    if(!ownPerfil)return;
    notificacaoConquistaBusyRef.current=true;setNotificacaoConquistaBusy(true);
    try{
      const result=acknowledgeNotificacoesConquista({storage:appStorage,profile:perfilGaleriaConquista,eventIds:presentedItems.map(item=>item.eventId)});
      if(result.reason||result.acknowledged!==presentedItems.length)return;
      setNotificacaoConquistaItems([]);window.dispatchEvent(new Event(NOTIFICACOES_CONQUISTA_CHANGED_EVENT));
      if(openGaleria){setTela("workout");setAbaPerfil("achievements");setHighlightedHistoricoId(null);}
    }finally{notificacaoConquistaBusyRef.current=false;setNotificacaoConquistaBusy(false);}
  }

  function advanceConclusaoTreino(){
    if(conquistaConclusaoItems.length){setConclusaoPhase("celebration");return;}
    encerrarAposTreino();
  }

  function confirmCelebracaoConquistaTreino(){
    if(conclusaoPhase!=="celebration"||!conquistaConclusaoItems.length)return;
    setConquistaConclusaoItems([]);
    setConclusaoPhase("summary");
    encerrarAposTreino();
  }

  // C8: depois do treino a sessão encerra e a escolha de perfil mostra "Sessão encerrada" (fim-sessao.mjs).
  function encerrarAposTreino(){
    setAssistidoAccess(null);setAdministradorPin("");setAdministradorPinMessage("");
    pinSubmittingRef.current=false;administradorPinSubmittingRef.current=false;
    if (route.accessRole || isAbaAluno || treinadorStandalone) {
      encerrarSessaoAposTreino({ sessionStorage: window.sessionStorage, location: window.location, base: baseDoSite() });
      return;
    }
    setPin("");setDoneBlocos([]);setExercicioEdit(null);setAvisoSessaoLocal(true);setTela("select");
  }

  function submitPerfilPin(candidate:string) {
    if (route.accessRole && !routedAdministrativePerfil) {
      setPinError(true);
      return;
    }
    if(candidate.length!==4||pinSubmittingRef.current)return;
    pinSubmittingRef.current=true;setPinSubmitting(true);
    setTimeout(() => {
      // C3: conferência única + 5 erros seguidos bloqueiam 1 minuto (src/funcionalidades/alunos/conferencia-pin.mjs)
      const tentativa = tentarPin({ storage: appStorage, perfil: student, candidato: candidate, agora: Date.now() });
      if (tentativa.resultado === "ok") {
        setPinError(false);
        if (routedAdministrativePerfil) {
          const perfil = routedAdministrativePerfil;
          const entrar = () => {
            writeAccessSession(window.sessionStorage, perfil);
            const params = new URLSearchParams({ area: "treinador", papel: perfil.role });
            if (perfil.role === "counselor") {
              params.set("perfil-admin", perfil.id);
              params.set("aba", "treinos");
            }
            window.location.assign(escreverRota(params, baseDoSite()));
          };
          // C3: na primeira entrada o professor administrador troca o PIN inicial 0000 antes de entrar
          if (tentativa.precisaTrocar) { abrirTrocaPinAdministrador(entrar); return; }
          entrar();
          return;
        }
        setAbaPerfil(route.practitionerTab ?? "profile");
        setTela("workout");
      } else {
        // bloqueado: a tela mostra a contagem regressiva no lugar de "PIN incorreto"
        pinSubmittingRef.current=false;setPinError(tentativa.resultado==="errado");setPin("");setPinSubmitting(false);
      }
    },180);
  }

  // C3: troca obrigatória do PIN 0000 do professor administrador (tela TrocaPinAdministrador).
  function abrirTrocaPinAdministrador(continuar: () => void) {
    continuarAposTrocaPin.current = continuar;
    setTrocaPinRascunho({ pin: "", confirmacao: "" });
    setTrocaPinErro(null);
    setTrocaPinAdministradorAberta(true);
  }

  function cancelarTrocaPinAdministrador() {
    if (trocaPinSalvandoRef.current) return;
    continuarAposTrocaPin.current = null;
    setTrocaPinAdministradorAberta(false);
    setTrocaPinErro(null);
    pinSubmittingRef.current=false;setPin("");setPinSubmitting(false);
  }

  function salvarTrocaPinAdministrador(event: React.FormEvent) {
    event.preventDefault();
    if (trocaPinSalvandoRef.current) return; // trava síncrona: duplo clique chega antes de a tela redesenhar
    trocaPinSalvandoRef.current = true;
    let resultado: ReturnType<typeof gravarPinAdministrador>;
    try {
      resultado = gravarPinAdministrador(appStorage, trocaPinRascunho.pin, trocaPinRascunho.confirmacao);
    } catch {
      trocaPinSalvandoRef.current = false;
      setTrocaPinErro({ campo: "pin", erro: "Não foi possível salvar o PIN. Tente novamente." });
      return;
    }
    if (!resultado.ok) {
      trocaPinSalvandoRef.current = false;
      setTrocaPinErro({ campo: resultado.campo, erro: resultado.erro });
      return;
    }
    emitStoredState(PERFIL_ADMINISTRADOR_STORAGE_KEY);
    const continuar = continuarAposTrocaPin.current;
    continuarAposTrocaPin.current = null;
    setTrocaPinAdministradorAberta(false);
    continuar?.(); // segue a entrada (navega); a trava fica presa até a página trocar
  }

  function enterDigit(digit:string){
    if(pin.length>=4||pinSubmittingRef.current)return;
    const next=pin+digit;setPinError(false);setPin(next);
    if(next.length===4)submitPerfilPin(next);
  }

  function enterAssistidoMode(candidate=administradorPin){
    if(administradorPinSubmittingRef.current||candidate.length!==4||!assistidoTargetPerfil)return;
    administradorPinSubmittingRef.current=true;setAdministradorPinSubmitting(true);
    window.setTimeout(()=>{
      // C3: mesma conferência e mesma contagem do PIN do professor administrador (bloqueio vale em todas as abas)
      const tentativa=tentarPin({storage:appStorage,perfil:guildMasterProfile,candidato:candidate,agora:Date.now()});
      if(tentativa.resultado==="ok"){
        const context=assistidoAccessContext({authorizer:guildMasterProfile,target:assistidoTargetPerfil,validated:true});
        setAdministradorPin("");setAdministradorPinMessage("");setAdministradorPinSubmitting(false);setAssistidoAccess(context);setAbaPerfil("profile");setShowAdmin(assistidoTargetPerfil.role==="counselor"?true:null);setTela("workout");return;
      }
      // bloqueado: a tela mostra a contagem regressiva (bloqueioAssistidoAte)
      administradorPinSubmittingRef.current=false;setAdministradorPin("");setAdministradorPinSubmitting(false);setAdministradorPinMessage(tentativa.resultado==="bloqueado"?"":"Não foi possível autorizar o acesso.");
    },180);
  }

  // C2: "Aluno não encontrado" volta à escolha de perfil (em Treinos, sem passar pelo menu dos módulos).
  function voltarParaEscolhaDePerfil(){
    gravarModulo(window.sessionStorage,"treinos");
    window.location.assign(escreverRota({}, baseDoSite()));
  }

  function changeAdministradorPin(value:string){setAdministradorPin(numericPin(value));setAdministradorPinMessage("");}

  function leavePinTela(){
    pinSubmittingRef.current=false;administradorPinSubmittingRef.current=false;
    setPin("");setPinError(false);setPinSubmitting(false);setAdministradorPin("");setAdministradorPinMessage("");setAdministradorPinSubmitting(false);setAssistidoAccess(null);setTela("select");
  }

  // D1: os três botões de saída (ícone Terra, "Encerrar sessão" e o ícone do painel do personagem) vão ao menu,
  // sem PIN. Sem a nuvem não há menu: a raiz mostra a escolha de perfil.
  function sairParaMenu() {
    if (adminAba === "workouts" && !confirmPrescricaoExit()) return;
    setAssistidoAccess(null);setAdministradorPin("");setAdministradorPinMessage("");
    pinSubmittingRef.current=false;administradorPinSubmittingRef.current=false;
    irAoMenu({ sessionStorage: window.sessionStorage, location: window.location, base: baseDoSite() });
  }

  function exitSession() {
    if (adminAba === "workouts" && !confirmPrescricaoExit()) return;
    setAssistidoAccess(null);
    setAdministradorPin("");
    setAdministradorPinMessage("");
    pinSubmittingRef.current=false;administradorPinSubmittingRef.current=false;
    if (route.accessRole) {
      clearAccessSession(window.sessionStorage);
      window.location.assign(escreverRota({}, baseDoSite()));
      return;
    }
    if (isAbaAluno || treinadorStandalone) {
      clearAccessSession(window.sessionStorage);
      window.location.assign(escreverRota({}, baseDoSite()));
      return;
    }
    setPin("");
    setDoneBlocos([]);
    setExercicioEdit(null);
    setTela("select");
  }

  function openCadastroAluno(profile?: AdminAluno) {
    if (!canManageCadastroAluno(cadastroAlunoAccess)) return;
    setAlunoDraft(cadastroAlunoDraft(profile || null, treinadores));
    setAlunoFormErrors({});
    setShowNewAluno(true);
    window.setTimeout(() => alunoNomeInput.current?.focus(), 0);
  }

  function closeCadastroAluno() {
    if (alunoSavingRef.current) return;
    setShowNewAluno(false);
    setAlunoFormErrors({});
    window.setTimeout(() => alunoModalOpener.current?.focus(), 0);
  }

  function openAlunoPinDialog(profile: AdminAluno, opener: HTMLButtonElement) {
    if (!canManageCadastroAluno(cadastroAlunoAccess) || !profile.active || profile.quarantined) return;
    pinEditOpener.current = opener;
    setPinEditingId(profile.id);
    setPinDraft({ pin: "", confirmation: "" });
    setPinEditErrors({});
    window.setTimeout(() => pinEditFirstInput.current?.focus(), 0);
  }

  function closeAlunoPinDialog() {
    setPinEditingId(null);
    setPinDraft({ pin: "", confirmation: "" });
    setPinEditErrors({});
    window.setTimeout(() => pinEditOpener.current?.focus(), 0);
  }

  function handleAlunoPinDialogKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") { event.preventDefault(); closeAlunoPinDialog(); return; }
    if (event.key !== "Tab") return;
    const controls = [...(pinEditDialog.current?.querySelectorAll<HTMLElement>('input:not(:disabled), button:not(:disabled)') || [])];
    if (!controls.length) return;
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function saveAlunoPin(event: React.FormEvent) {
    event.preventDefault();
    if (!pinEditingId) return;
    const result = prepareAlunoPinChange({ access: cadastroAlunoAccess, profiles: adminAlunos, practitionerId: pinEditingId, pin: pinDraft.pin, confirmation: pinDraft.confirmation });
    if (!result.ok || !result.profiles) {
      setPinEditErrors(result.errors || { form: "Não foi possível alterar o PIN." });
      window.setTimeout(() => (result.errors?.confirmation ? pinEditDialog.current?.querySelector<HTMLInputElement>('#pin-edit-confirmation') : pinEditFirstInput.current)?.focus(), 0);
      return;
    }
    setAdminAlunos(current => {
      const latest = prepareAlunoPinChange({ access: cadastroAlunoAccess, profiles: current, practitionerId: pinEditingId, pin: pinDraft.pin, confirmation: pinDraft.confirmation });
      return latest.ok && latest.profiles ? latest.profiles as AdminAluno[] : current;
    });
    closeAlunoPinDialog();
  }

  function addAluno(event: React.FormEvent) {
    event.preventDefault();
    if (alunoSavingRef.current) return;
    alunoSavingRef.current = true;
    setAlunoSaving(true);
    try {
      const input = { access: cadastroAlunoAccess, draft: alunoDraft, profiles: adminAlunos, teachers: treinadores, today: civilToday() };
      const result = alunoDraft.id
        ? prepareCadastroAlunoEdit(input)
        : prepareCadastroAluno({ ...input, createId: () => createId("practitioner") });
      if (!result.ok) { setAlunoFormErrors(result.errors || { form: "Não foi possível salvar." }); return; }
      if (result.changed === false) { setShowNewAluno(false); setAlunoFormErrors({}); window.setTimeout(() => alunoModalOpener.current?.focus(), 0); return; }
      const perfisKey = "terra-alunos";
      const previousPerfis = appStorage.getItem(perfisKey);
      const previousTreinadores = appStorage.getItem(TREINADORES_STORAGE_KEY);
      try {
        appStorage.setItem(perfisKey, JSON.stringify(result.profiles));
        if (result.teachersChanged) appStorage.setItem(TREINADORES_STORAGE_KEY, JSON.stringify(result.teachers));
        if (!alunoDraft.id && result.profile) {
          const baseline = initializeXpRecompensaBaseline({ storage: appStorage, profile: result.profile, sources: { workout: [], automatic: [], special: [] } });
          if (baseline.compatible !== true || baseline.written !== true) throw new Error("xp-baseline-write-failed");
        }
      } catch (error) {
        if (previousPerfis === null) appStorage.removeItem(perfisKey); else appStorage.setItem(perfisKey, previousPerfis);
        if (result.teachersChanged) { if (previousTreinadores === null) appStorage.removeItem(TREINADORES_STORAGE_KEY); else appStorage.setItem(TREINADORES_STORAGE_KEY, previousTreinadores); }
        throw error;
      }
      emitStoredState(perfisKey);
      if (result.teachersChanged) emitStoredState(TREINADORES_STORAGE_KEY);
      // F9(d): renomeou? O rótulo (studentName) dos registros dele no histórico acompanha. O nome já está salvo:
      // se isto falhar, o perfil continua certo e o rótulo antigo fica (não desfaz a edição).
      const nomeAntigo = alunoDraft.id ? adminAlunos.find(item => item.id === alunoDraft.id)?.name : undefined;
      const nomeNovo = alunoDraft.id ? (result.profiles as AdminAluno[] | undefined)?.find(item => item.id === alunoDraft.id)?.name : undefined;
      if (alunoDraft.id && nomeNovo && nomeNovo !== nomeAntigo) {
        try {
          const renomeado = renomearAlunoNoHistorico(appStorage, alunoDraft.id, nomeNovo);
          if (renomeado.gravou) {
            const relido = lerDocumentoPorAluno<RegistroTreino[]>(appStorage, "terra-historico-treinos").mapa;
            if (relido) setHistoricoTreinos(relido as HistoricoTreinos);
            void persistHistoricoTreinos(renomeado.registros as RegistroTreino[]).catch(() => undefined);
          }
        } catch { /* o rótulo antigo fica; o perfil já foi salvo */ }
      }
      setShowNewAluno(false);
      setAlunoFormErrors({});
      window.setTimeout(() => alunoModalOpener.current?.focus(), 0);
    } catch {
      setAlunoFormErrors({ form: "Não foi possível persistir o perfil. Tente novamente." });
    } finally { alunoSavingRef.current = false; setAlunoSaving(false); }
  }

  function addExercicio(event: React.FormEvent) {
    event.preventDefault();
    const validation=validateExercicioCatalogo(newExercicio,adminExercicios,quarentenaExercicios);
    if(!validation.valid){setBibliotecaExerciciosNotice(validation.reason==="duplicate"?`Já existe o exercício ${validation.conflict.name}.`:"Preencha nome, lateralidade e tipo de medida corretamente.");return;}
    const now=new Date().toISOString();
    setAdminExercicios([...adminExercicios,{...newExercicio,id:createId("catalog-exercise"),name:newExercicio.name.trim().replace(/\s+/g," "),instruction:String(newExercicio.instruction||"").trim(),prescriptionUnit:newExercicio.measureType==="time"?"s":newExercicio.measureType==="distance"?"m":"rep",createdAt:now,updatedAt:now} as AdminExercicio]);
    setNewExercicio(blankAdminExercicio()); setExercicioFormResetKey(key=>key+1); setBibliotecaExerciciosNotice("Exercício salvo na Biblioteca.");
  }

  function saveAdminExercicioEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingAdminExercicio) return;
    const validation=validateExercicioCatalogo(editingAdminExercicio,adminExercicios,quarentenaExercicios,editingAdminExercicio.id);
    if(!validation.valid){setBibliotecaExerciciosNotice(validation.reason==="duplicate"?`Já existe o exercício ${validation.conflict.name}.`:"Revise os campos obrigatórios e a instrução.");return;}
    setAdminExercicios(adminExercicios.map(item => item.id === editingAdminExercicio.id ? {
      ...editingAdminExercicio,
      name: editingAdminExercicio.name.trim().replace(/\s+/g," "), instruction:String(editingAdminExercicio.instruction||"").trim(), prescriptionUnit:editingAdminExercicio.measureType==="time"?"s":editingAdminExercicio.measureType==="distance"?"m":"rep", updatedAt:new Date().toISOString(),
    } : item));
    setEditingAdminExercicio(null); setBibliotecaExerciciosNotice("Exercício atualizado.");
  }

  // C15: "Aposentar" (antes "enviar para os ocultos"): mesmo documento terra-exercicios-quarentena-v1, reversível.
  function confirmRemocaoExercicio() {
    if (!pendingRemocaoExercicio || exercicioAcaoEmAndamento.current) return;
    exercicioAcaoEmAndamento.current = true;
    try {
      const result=exercicioQuarentena(adminExercicios,quarentenaExercicios,pendingRemocaoExercicio.id,new Date().toISOString());
      if(result.applied){commitCatalogoExerciciosTransfer(appStorage,result.active,result.quarantine);emitStoredState(CATALOGO_EXERCICIOS_KEY);emitStoredState(QUARENTENA_EXERCICIOS_KEY);setBibliotecaExerciciosNotice("Exercício aposentado. Ele não aparece mais para montar treinos novos; treinos antigos, planos e histórico continuam com o nome dele.");}
      setPendingRemocaoExercicio(null);
    } finally {
      exercicioAcaoEmAndamento.current = false;
    }
  }

  function duplicateAdminExercicio(exercicio:AdminExercicio){const copy=duplicateExercicioCatalogo(adminExercicios,exercicio,()=>createId("catalog-exercise"));setAdminExercicios([...adminExercicios,copy]);setBibliotecaExerciciosNotice(`${copy.name} foi criado.`);}
  function restoreAdminExercicio(id:string){if(exercicioAcaoEmAndamento.current)return;exercicioAcaoEmAndamento.current=true;try{restaurarExercicioAposentado(id);}finally{exercicioAcaoEmAndamento.current=false;}}
  function restaurarExercicioAposentado(id:string){const result=restoreExercicio(adminExercicios,quarentenaExercicios,id);if(result.applied){commitCatalogoExerciciosTransfer(appStorage,result.active,result.quarantine);emitStoredState(CATALOGO_EXERCICIOS_KEY);emitStoredState(QUARENTENA_EXERCICIOS_KEY);setBibliotecaExerciciosNotice("Exercício restaurado com o mesmo ID.");}else setBibliotecaExerciciosNotice(`Restauração bloqueada: já existe ${result.conflict?.name||"um exercício equivalente"}.`);}
  // C15: referências = o que a tela tem carregado + o que está GUARDADO (pendentes por nome, treinos arquivados).
  function exercicioReferences(id:string){const naTela=exercicioReferenceLocations(id,{"Biblioteca de Treinos":bibliotecaTreinos,"Treinos ocultos":quarentenaTreinos,"Treinos arquivados":treinoArchiveSnapshots,"Prescrições atuais":planosCiclo,"Adaptações individuais":substituicoesExercicio,"Memória de cargas":historicoCargasExercicios,"Registros e histórico":historicoTreinos});const guardadas=typeof window==="undefined"?[]:referenciasExercicioGuardadas(appStorage,id);return [...new Set([...guardadas,...naTela])];}
  function deleteExercicioQuarentenado(){if(!pendingExercicioPermanentDelete||exercicioAcaoEmAndamento.current)return;exercicioAcaoEmAndamento.current=true;try{const refs=exercicioReferences(pendingExercicioPermanentDelete);const result=permanentlyDeleteExercicio(quarentenaExercicios,pendingExercicioPermanentDelete,exercicioDeleteConfirmation,refs);if(result.applied){setQuarentenaExercicios(result.quarantine);setBibliotecaExerciciosNotice("Exercício excluído de vez.");setPendingExercicioPermanentDelete(null);setExercicioDeleteConfirmation("");}else setBibliotecaExerciciosNotice(result.reason==="in-use"?`Exclusão bloqueada: usado em ${refs.join(", ")}. Ele continua entre os aposentados.`:"Digite excluir para confirmar.");}finally{exercicioAcaoEmAndamento.current=false;}}
  function toggleExercicioFilter(type:keyof typeof exercicioFilters,id:string){setExercicioFilters(current=>({...current,[type]:current[type].includes(id)?current[type].filter(item=>item!==id):[...current[type],id]}));}
  function manageExercicioFilter(type:ExercicioFilterType,action:"add"|"rename"|"archive"|"restore"|"delete",option?:ExercicioFilterOption){if(action==="delete"&&!window.confirm(`Excluir definitivamente a opção ${option?.label}?`))return;const label=action==="add"||action==="rename"?window.prompt(action==="add"?"Nome da nova opção":"Novo nome",option?.label||""):undefined;if((action==="add"||action==="rename")&&!label)return;const payload={id:option?.id||createId(`exercise-${type}`),label};const result=mutateFilterOption(exercicioFilterOptions,type,action,payload,adminExercicios,quarentenaExercicios);if(result.applied){setExercicioFilterOptions(result.options as ExercicioFilterOptions);setBibliotecaExerciciosNotice("Opções de filtro atualizadas.");}else setBibliotecaExerciciosNotice(result.reason==="in-use"?`Exclusão bloqueada: ${result.usage} exercício(s) utilizam esta opção.`:result.reason==="duplicate"?"Já existe uma opção com nome equivalente.":"Não foi possível alterar a opção.");}

  function resetExercicioListView() {
    setExercicioSortMode("alphabetical");
    setExercicioSearch(""); setExercicioFilters({equipment:[],movementPattern:[],category:[],achievementFamily:[]});
  }

  function closeTreinadorArea() {
    if (adminAba === "workouts" && !confirmPrescricaoExit()) return;
    if (treinadorStandalone) {
      clearAccessSession(window.sessionStorage);
      window.location.assign(escreverRota({}, baseDoSite()));
      return;
    }
    resetExercicioListView();
    setEditingAdminExercicio(null);
    setPendingRemocaoExercicio(null);
    setShowAdmin(false);
  }

  function confirmPrescricaoExit() {
    return !hasUnsavedPrescricao || window.confirm("Há alterações não salvas na prescrição. Deseja sair desta área?");
  }
  function changeAbaTreinador(aba: typeof adminAba) {
    if (aba !== "workouts" && adminAba === "workouts" && !confirmPrescricaoExit()) return;
    setAdminAba(aba);
  }
  function openExercicioAdminAba() {
    if (adminAba === "workouts" && !confirmPrescricaoExit()) return;
    resetExercicioListView();
    setAdminAba("exercises");
  }

  function openTreinoAdminAba() {
    const selectedAluno = prescriptionStudents.some((item) => item.id === prescricaoCiclo.student)
      ? prescricaoCiclo.student
      : prescriptionStudents[0]?.id || "";
    setAdminAba("workouts");
    selectAlunoPrescricao(selectedAluno);
  }

  function changeCatalogoConquistasAdministrador(request:{definitionId:string;action:"edit"|"milestones"|"archive"|"restore";changes?:Record<string,unknown>;confirmed?:boolean}) {
    if(currentRole!=="guild-master"||!treinadorAuthorized)return{ok:false,message:"Acesso negado: somente o Mestre pode administrar conquistas."};
    const read=readCatalogoConquistasForBiblioteca(appStorage);
    if(!read.compatible)return{ok:false,message:"O catálogo armazenado é incompatível e foi preservado sem alterações."};
    const change=prepareCatalogoConquistasChange({role:currentRole,catalog:read.catalog,...request});
    if(!change.applied){
      const messages:Record<string,string>={"name-invalid":"Informe um nome válido.","description-invalid":"Informe uma descrição válida.","display-order-conflict":"Esta ordem já pertence a outra conquista.","milestones-invalid":"As metas devem ser positivas, únicas e estar em ordem crescente.","definition-invalid":"Revise os valores: as metas devem ser positivas, únicas e crescentes.","catalog-invalid":"A alteração deixaria o catálogo inválido.","awaiting-protected":"Café e Chá permanecem bloqueados até existir uma fonte oficial.",unchanged:"Nenhuma alteração para salvar."};
      return{ok:false,message:messages[change.reason||""]||"Não foi possível aplicar esta alteração."};
    }
    const persisted=persistCatalogoConquistasChange(appStorage,read,change);
    if(!persisted.written)return{ok:false,message:persisted.reason==="unchanged"?"Nenhuma alteração para salvar.":"O catálogo não pôde ser salvo e permaneceu intacto."};
    setCatalogoConquistasAdministrador(persisted.catalog);
    const message=request.action==="archive"?"Conquista arquivada com o mesmo ID.":request.action==="restore"?"Conquista restaurada com o mesmo ID.":request.action==="milestones"?"Metas atualizadas no catálogo oficial.":"Conquista atualizada no catálogo oficial.";
    return{ok:true,message};
  }

  function historicoForConclusao(conclusao: ConclusaoCiclo, conclusaoIndex: number) {
    if (conclusao.historyEntryId) {
      const exactEntry = historicoTreinosAlunos.find((entry) => entry.id === conclusao.historyEntryId);
      if (exactEntry) return exactEntry;
    }

    const matchingEntries = historicoTreinosAlunos
      .filter((entry) => entry.date === conclusao.date && entry.letter === conclusao.workout && (!conclusao.workoutId || entry.workoutId === conclusao.workoutId))
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const previousMatches = cicloAluno.completed.slice(0, conclusaoIndex).filter((item) =>
      item.date === conclusao.date && item.workout === conclusao.workout && (!conclusao.workoutId || item.workoutId === conclusao.workoutId),
    ).length;
    return matchingEntries[previousMatches] || matchingEntries[0] || null;
  }

  function openCompletedRegistroTreino(conclusao: ConclusaoCiclo, conclusaoIndex: number) {
    const entry = historicoForConclusao(conclusao, conclusaoIndex);
    setPendingHistoricoDelete(null);
    setAbaPerfil("history");
    if (!entry) {
      setHighlightedHistoricoId(null);
      setHistoricoNotice("O treino foi concluído, mas o registro detalhado desta sessão ainda não está disponível.");
      return;
    }
    setHighlightedHistoricoId(entry.id);
    setHistoricoNotice(`Registro de ${new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR")} aberto a partir do ciclo de treino.`);
  }

  function chooseProjectedTreino(treinoId: string) {
    if (!treinoSelectionPerfil) return;
    const access = {
      role: currentRole,
      authenticated: tela === "workout" && !assistidoAccessInvalid && routedPerfilAluno?.id === treinoSelectionPerfil.id,
      sessionPractitionerId: routedPerfilAluno?.id,
      targetPractitionerId: treinoSelectionPerfil.id,
    };
    if (!canChooseOwnTreino(access)) return;
    try {
      const storedPlans = (lerDocumentoPorAluno<PlanoCiclo>(appStorage, "terra-planos-ciclo").mapa || planosCiclo) as PlanosCiclo;
      const storedPlan = normalizePlanoCiclo(propriaDe(storedPlans, treinoSelectionPerfil.id));
      const result = prepareFreeTreinoSelection({ access, profile:treinoSelectionPerfil, plan:storedPlan, workoutId: treinoId });
      if (!result.applied) {
        if (result.reason === "unchanged") setAbaPerfil("training");
        else if (result.reason === "cycle-complete") setConclusaoNotice("Este ciclo já foi concluído.");
        return;
      }
      const nextPlans = { ...storedPlans, [treinoSelectionPerfil.id]:result.plan } as PlanosCiclo;
      appStorage.setItem("terra-planos-ciclo", textoDocumentoPorAluno(appStorage, "terra-planos-ciclo", nextPlans));
      setPlanosCiclo(nextPlans);
      setConclusaoNotice("");
      setAbaPerfil("training");
    } catch {
      setConclusaoNotice("Não foi possível guardar a escolha. O ciclo permaneceu intacto.");
    }
  }

  // Trava síncrona do clique que grava: completedTreinoSessions (useRef) marca a sessão ANTES de qualquer espera,
  // então um duplo clique em Confirmar/Salvar/Descartar não registra duas vezes.
  async function completeTreino(opcoes: OpcoesConclusaoTreino = {}) {
    if (!showConclusaoTreinoConfirmation) return;
    if (conclusaoBloco.kind === "empty") return;
    const executionId = currentTreinoSession.executionId;
    if (completedTreinoSessions.current.has(executionId)) return;
    if (historicoStorage === "loading") {
      if (aguardandoHidratacaoConclusao.current) return;
      aguardandoHidratacaoConclusao.current = true;
      setConclusaoTreinoSubmitting(true);
      try {
        await Promise.race([hidratacaoConquistasPronta.current.promise, new Promise<void>(done => window.setTimeout(done, 15000))]);
      } finally {
        aguardandoHidratacaoConclusao.current = false;
        setConclusaoTreinoSubmitting(false);
      }
      await completeTreinoRef.current(opcoes); // versão mais recente: enxerga o histórico e as conquistas já hidratados
      return;
    }
    completedTreinoSessions.current.add(executionId);
    setConclusaoTreinoSubmitting(true);
    setConclusaoNotice("");
    setConquistaConclusaoItems([]);
    setConclusaoPhase("summary");
    setLastXpRecompensa({workout:0,achievements:0,total:0});
    const today = localIsoDate();
    const completedAt = new Date().toISOString();
    try {
      // Documentos por aluno lidos já no formato por id (pendentesPorNome fica guardado e é preservado na gravação).
      const storedLog = (lerDocumentoPorAluno<string[]>(appStorage, "terra-registro-frequencia").mapa || registroFrequencia) as RegistroFrequencia;
      const storedHistorico = normalizeHistoricoTreinos(
        lerDocumentoPorAluno<RegistroTreino[]>(appStorage, "terra-historico-treinos").mapa || historicoTreinos,
        bibliotecaTreinos,
        historicoCargasExercicios,
      );
      const storedPlans = (lerDocumentoPorAluno<PlanoCiclo>(appStorage, "terra-planos-ciclo").mapa || planosCiclo) as PlanosCiclo;
      const currentPlan = normalizePlanoCiclo(propriaDe(storedPlans, studentKey));
      const perfilConquista = "id" in student ? adminAlunos.find(item => item.id === student.id) : undefined;
      if(isEligiblePerfilConquista(perfilConquista)){
        const inventario=readAutomaticInventarioConquistas(appStorage,perfilConquista).inventory;
        initializeXpRecompensaBaseline({storage:appStorage,profile:perfilConquista,sources:{workout:Object.values(storedHistorico).flat().filter((entry:any)=>entry?.studentId===perfilConquista!.id),automatic:inventario?.items||[]}});
      }
      const result = createConclusaoTreino({
        studentName: student.name,
        workout: currentTreino,
        workoutTier: currentNivelTreino,
        plan: currentPlan,
        letter: letrasTreino[currentPlan.completed.length % Math.max(1, currentPlan.workoutIds.length)],
        sequence: sequenciaLabel(currentPlan.workoutIds.length),
        date: today,
        completedAt,
        blocks: snapshotBlocosTreino(currentTreino, studentMemoryId, historicoCargasExercicios, propriaDe<RegistroTreino[]>(storedHistorico, studentKey) || [], pendingCargas,catalogoExerciciosLeitura),
        trainingLog: storedLog,
        workoutHistory: storedHistorico,
        cyclePlans: storedPlans,
        executionId,
        practitionerId:perfilConquista?.id,
        allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(perfilConquista),
        prescriptionSignature:prescricaoTreinoSignature(perfilConquista?.id,currentPlan),
        expectedCompletedCount:cicloAluno.completed.length,
        hadCoffee: hadCafe,
        hadTea: hadCha,
        completedBlockIds: conclusaoBloco.completedBlockIds,
      });
      if (!result.applied) {
        completedTreinoSessions.current.delete(executionId);
        setConclusaoTreinoSubmitting(false);
        setConclusaoNotice(result.reason === "no-prescription"
          ? situacaoPrescricaoAluno(null).mensagem
          : result.reason === "cycle-complete"
          ? "Este ciclo já foi concluído."
          : result.reason === "stale-workout"
            ? "A prescrição avançou em outra aba. Reabra o treino atual antes de concluir."
            : "Esta conclusão já foi registrada.");
        return;
      }
      // C7: "Descartar" (padrão, como antes) guarda só as cargas dos blocos concluídos; "Salvar" também as dos não concluídos.
      const cargasGuardadas = cargasParaGuardarNaConclusao({ conclusaoBloco, pendingCargas, salvarNaoConcluidos: opcoes.salvarCargasNaoConcluidas === true });
      const nextHistoricoCargas = commitExecutedCargas(
        historicoCargasExercicios,
        studentMemoryId,
        cargasGuardadas.pending,
        cargasGuardadas.exercicios,
        today,
      ) as HistoricoCargasExercicios;
      commitConclusaoTreino(appStorage, result, nextHistoricoCargas);
      try {
        if (isEligiblePerfilConquista(perfilConquista)) {
          let sources=notificacaoEspecialSources;
          try{const loaded=await concessaoEspecialRepository.notificationSourcesForProfile({profile:perfilConquista});if(loaded.authorized){sources={definitions:loaded.definitions,grants:loaded.grants};setNotificacaoEspecialSources(sources);}}catch{/* a linha de base automática ainda pode ser estabelecida */}
          const before=readAutomaticInventarioConquistas(appStorage,perfilConquista);
          initializeNotificacaoConquistaBaseline({storage:appStorage,profile:perfilConquista,inventory:before.inventory,specialDefinitions:sources.definitions,specialGrants:sources.grants});
          const catalogo=(()=>{const read=readCatalogoConquistasForBiblioteca(appStorage);return read.compatible?read.catalog:INITIAL_CATALOGO_CONQUISTAS;})();
          const conquistasConclusao=isAuthorizedTestPerfilConquista(perfilConquista)?processTestConclusaoConquista({
            storage: appStorage,
            profile: perfilConquista,
            completionResult: result,
            history: result.workoutHistory,
            catalog: catalogo,
            exerciseCatalog: catalogoExerciciosLeitura,
          }):isEligibleRealPerfilConquista(perfilConquista)?processRealConclusaoConquista({
            storage: appStorage,
            profile: perfilConquista,
            access: {
              role: currentRole,
              authenticated: tela === "workout" && !assistidoAccessInvalid && routedPerfilAluno?.id === perfilConquista?.id,
              sessionPractitionerId: routedPerfilAluno?.id,
              targetPractitionerId: perfilConquista?.id,
            },
            completionResult: result,
            history: result.workoutHistory,
            catalog: catalogo,
            exerciseCatalog: catalogoExerciciosLeitura,
          }):null;
          const after=readAutomaticInventarioConquistas(appStorage,perfilConquista);
          const celebracaoItems=buildCelebracaoConquistaTreino({profile:perfilConquista,beforeInventory:before.inventory,completionInventory:conquistasConclusao?.inventory,catalog: catalogo}) as NotificacaoConquistaView[];
          const xpResult=reconcileXpRecompensasFromBaseline({storage:appStorage,profile:perfilConquista,baselineSources:{workout:Object.values(storedHistorico).flat().filter((entry:any)=>entry?.studentId===perfilConquista!.id),automatic:before.inventory?.items||[]},sources:{workout:Object.values(result.workoutHistory).flat().filter((entry:any)=>entry?.studentId===perfilConquista!.id),automatic:after.inventory?.items||[]}});
          if(xpResult.profiles)setAdminAlunos(xpResult.profiles as AdminAluno[]);
          const conquistaXp=xpResult.bySource?.automatic||0,treinoXp=XP_RECOMPENSAS.workout;
          setLastXpRecompensa({workout:treinoXp,achievements:conquistaXp,total:treinoXp+conquistaXp});
          // C9: treino concluído = "próximo treino" dos avisos adiados pelo ×: voltam a aparecer.
          retomarNotificacoesAdiadas({storage:appStorage,profile:perfilConquista});
          const reconciled=reconcileNotificacoesConquista({storage:appStorage,profile:perfilConquista,inventory:after.inventory,specialDefinitions:sources.definitions,specialGrants:sources.grants});
          const queue=buildNotificacaoConquistaQueue({profile:perfilConquista,events:reconciled.pending,inventory:after.inventory,catalog: catalogo,specialDefinitions:sources.definitions,specialGrants:sources.grants});
          const rewardedPerfil=xpResult.profiles?.find((item:any)=>item.id===perfilConquista!.id)||perfilConquista,recompensaIds=new Set((rewardedPerfil as any).xpRewardIds||[]),activeRecompensaEspecialIds=new Set((rewardedPerfil as any).activeSpecialXpRewardIds||[]);
          const presentedQueue=queue.map((item:any)=>({...item,xpBonus:item.source==="automatic"&&recompensaIds.has(automaticConquistaXpRecompensaId(perfilConquista!.id,item.sourceId))?XP_RECOMPENSAS.automaticAchievement:item.source==="special"&&activeRecompensaEspecialIds.has(conquistaEspecialXpRecompensaId(perfilConquista!.id,item.sourceId))?XP_RECOMPENSAS.specialAchievement:0})) as NotificacaoConquistaView[];
          setNotificacaoConquistaItems(presentedQueue);
          setConquistaConclusaoItems(celebracaoItems.map(item=>({...item,xpBonus:XP_RECOMPENSAS.automaticAchievement})));
          window.dispatchEvent(new Event(NOTIFICACOES_CONQUISTA_CHANGED_EVENT));
        }
      } catch { /* conclusão principal já confirmada; hidratação posterior pode recuperar */ }
      setRegistroFrequencia(result.trainingLog);
      setHistoricoTreinos(result.workoutHistory as HistoricoTreinos);
      setPlanosCiclo(result.cyclePlans as PlanosCiclo);
      setHistoricoCargasExercicios(nextHistoricoCargas);
      void persistHistoricoTreinos([result.entry as RegistroTreino]).then(() => setHistoricoStorage("synced")).catch(() => setHistoricoStorage("local"));
      setLastCompletedTreino(currentTreino.name);
      setTreinoSession({signature:"",executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null});
      setShowConclusaoTreinoConfirmation(false);
      setConclusaoTreinoSubmitting(false);
      setTela("complete");
    } catch {
      completedTreinoSessions.current.delete(executionId);
      setConclusaoTreinoSubmitting(false);
      setConclusaoNotice("Não foi possível salvar a conclusão. Nenhum progresso foi confirmado; tente novamente.");
    }
  }

  completeTreinoRef.current = completeTreino;

  function abandonTreino() {
    setTreinoSession({signature:"",executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null});
    setHadCafe(false);
    setHadCha(false);
    setShowConclusaoTreinoConfirmation(false);
    setConclusaoNotice("");
    // D3: o endereço do treino (/aluno/<id>/treino-de-hoje) não fica para trás
    if (isAbaAluno) limparEnderecoDoTreino({ janela: window, sessionStorage: window.sessionStorage, base: baseDoSite() });
    setTela("select");
  }

  async function deleteHistoricoTreinosEntry(entry: RegistroTreino) {
    if (historicoDeleteEmAndamento.current || historicoDeleteBusy || pendingHistoricoDelete !== entry.id || historicoDeleteStep !== "final" || !matchesPermanentDeleteConfirmation(historicoDeleteConfirmation)) return;
    historicoDeleteEmAndamento.current = true;
    setHistoricoNotice("");
    setHistoricoDeleteBusy(true);
    try {
      const response = await historicoTreinosApi(`/api/workout-history?id=${encodeURIComponent(entry.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete failed");
      // o grupo é o do id do aluno; procura pelo id do REGISTRO (nunca pelo nome, que pode ser de outro aluno)
      const grupo = Object.keys(historicoTreinos).find(chave => (propriaDe<RegistroTreino[]>(historicoTreinos, chave) || []).some(item => item.id === entry.id)) ?? studentKey;
      const nextEntries = (propriaDe<RegistroTreino[]>(historicoTreinos, grupo) || []).filter((item) => item.id !== entry.id);
      const nextHistorico = { ...historicoTreinos, [grupo]: nextEntries };
      setHistoricoTreinos(nextHistorico);
      appStorage.setItem("terra-historico-treinos", textoDocumentoPorAluno(appStorage, "terra-historico-treinos", nextHistorico));
      setPendingHistoricoDelete(null);
      setHistoricoDeleteStep("initial");
      setHistoricoDeleteConfirmation("");
      if (highlightedHistoricoId === entry.id) setHighlightedHistoricoId(null);
      setHistoricoNotice("Registro excluído. A prescrição atual e os pontos não foram alterados.");
      setHistoricoStorage("synced");
      window.requestAnimationFrame(() => document.getElementById("workout-history-title")?.focus());
    } catch {
      setHistoricoNotice("Não foi possível excluir agora. O registro continua preservado.");
    } finally {
      historicoDeleteEmAndamento.current = false;
      setHistoricoDeleteBusy(false);
    }
  }

  function closeHistoricoDeleteModal() {
    if (historicoDeleteBusy) return;
    setPendingHistoricoDelete(null);
    setHistoricoDeleteConfirmation("");
    window.requestAnimationFrame(() => historicoDeleteTriggerRef.current?.focus());
  }

  function historicoCargasForExercicio(exercicio: ExercicioTreino) {
    const exercicioId = canonicalExercicioId(exercicio);
    const history = historicoCargasExercicios[studentMemoryId]?.[exercicioId] || [];
    const currentRegistroIds = currentExecutionRegistrosCarga.current[currentTreinoSession.executionId]?.[exercicioId] || [];
    return previousExecutionCargas(history, currentRegistroIds) as HistoricoCargasExercicios[string][string];
  }

  function preferredCargaExercicio(exercicio: ExercicioTreino) {
    const exercicioId = canonicalExercicioId(exercicio);
    if (Object.hasOwn(pendingCargas, exercicioId)) return pendingCargas[exercicioId];
    return lastExecutedCarga(historicoCargasExercicios, studentMemoryId, exercicio)
      || latestExecutedCargaFromHistorico(historicoTreinosAlunos, exercicio);
  }

  function saveCargaExercicio(exercicio: ExercicioTreino, cargaReference: string, stripId: string) {
    if (!executionCargaSubmissionAllowed(cargaDraft, validateCargaExercicioNumber(cargaDraft), cargaSubmissionRef.current)) return;
    cargaSubmissionRef.current=true;
    try {
      if (!cargaDraft.trim()) {
        setPendingCargas(current => stageExecutedCarga(current, exercicio, ""));
        setEditingCarga(null);
        return;
      }
      const value = replaceCargaExercicioNumber(cargaReference, cargaDraft);
      if (!value) return;
      const recordedAt = new Date().toISOString();
      const nextHistoricoCargas = registroExecutedCarga(historicoCargasExercicios, studentMemoryId, exercicio, value, recordedAt) as HistoricoCargasExercicios;
      const exercicioId = canonicalExercicioId(exercicio);
      const executionRegistros = currentExecutionRegistrosCarga.current[currentTreinoSession.executionId] || {};
      const currentRegistroIds = executionRegistros[exercicioId] || [];
      currentExecutionRegistrosCarga.current[currentTreinoSession.executionId] = { ...executionRegistros, [exercicioId]: [...currentRegistroIds, `recorded:${recordedAt}`] };
      appStorage.setItem("terra-exercicios-cargas", textoDocumentoPorAluno(appStorage, "terra-exercicios-cargas", nextHistoricoCargas));
      setHistoricoCargasExercicios(nextHistoricoCargas);
      setPendingCargas(current => stageExecutedCarga(current, exercicio, value));
      setEditingCarga(null);
      setCargaFocusRequest({ stripId, requestId:createId("load-focus") });
    } finally {
      queueMicrotask(() => { cargaSubmissionRef.current=false; });
    }
    setCargaDraft("");
  }

  function openExercicioEditor(blocoId: string, exercicio: ExercicioTreino) {
    setEditingCarga(null);
    setCargaDraft("");
    setAdministradorExercicioPin("");
    setAdministradorExercicioPinError("");
    setAdministradorExercicioAuthorized(false);
    setExercicioEdit({
      step: "first-confirmation",
      workoutId: currentTreino.id,
      blockId: blocoId,
      original: { ...exercicio },
      draft: { ...exercicio },
    });
  }

  function notaKeyFor(blocoId: string, exercicioId: string) {
    return notaExercicioKey({
      practitionerId: studentMemoryId,
      prescriptionId: prescricaoAlunoSignature,
      workoutId: baseCurrentTreino.id,
      blockId: blocoId,
      exerciseSlotId: exercicioId,
    });
  }

  function openNotaExercicio(notaKey: string) {
    setNotaExercicioDrafts(current => ({ ...current, [notaKey]: notaExercicioFor(notasExercicio, notaKey) }));
    setEditingNotasExercicio(current => current.includes(notaKey) ? current : [...current, notaKey]);
  }

  function closeNotaExercicio(notaKey: string) {
    const saved = notaExercicioFor(notasExercicio, notaKey);
    const draft = notaExercicioDrafts[notaKey] ?? saved;
    if (draft !== saved && !window.confirm("Descartar o texto ainda não salvo?")) return;
    setEditingNotasExercicio(current => current.filter(key => key !== notaKey));
    setNotaExercicioDrafts(current => { const next = { ...current }; delete next[notaKey]; return next; });
  }

  function persistNotaExercicio(notaKey: string) {
    setNotasExercicio(current => saveNotaExercicio(current, notaKey, notaExercicioDrafts[notaKey] || ""));
    setEditingNotasExercicio(current => current.filter(key => key !== notaKey));
    setNotaExercicioDrafts(current => { const next = { ...current }; delete next[notaKey]; return next; });
  }

  function deleteNotaExercicio(notaKey: string) {
    if (!window.confirm("Apagar esta observação?")) return;
    setNotasExercicio(current => saveNotaExercicio(current, notaKey, ""));
    setEditingNotasExercicio(current => current.filter(key => key !== notaKey));
    setNotaExercicioDrafts(current => { const next = { ...current }; delete next[notaKey]; return next; });
  }

  function verifyAdministradorExercicioPin() {
    if (!exercicioEdit) return;
    // C3: mesma conferência e mesmo bloqueio de 1 minuto do PIN do professor administrador
    const tentativa = tentarPin({ storage: appStorage, perfil: guildMasterProfile, candidato: administradorExercicioPin, agora: Date.now() });
    if (tentativa.resultado !== "ok") {
      setAdministradorExercicioPinError(tentativa.resultado === "bloqueado" ? `Muitas tentativas. Tente de novo em ${tentativa.segundosRestantes} s.` : "PIN do Mestre incorreto. Tente novamente.");
      setAdministradorExercicioPin("");
      return;
    }
    setAdministradorExercicioPinError("");
    setAdministradorExercicioPin("");
    setAdministradorExercicioAuthorized(true);
    setExercicioEdit({ ...exercicioEdit, step: "selection" });
  }

  function updateExercicioEditName(value: string) {
    if (!exercicioEdit) return;
    const exact = adminExercicios.find(item => normalizeExercicioSearch(item.name) === normalizeExercicioSearch(value));
    setExercicioEdit({
      ...exercicioEdit,
      draft: {
        ...exercicioEdit.draft,
        ...(exact ? prescricaoFieldsFromCatalogo(exact, exercicioEdit.draft) : { name: value, catalogExerciseId: undefined }),
      },
    });
  }

  function selectExercicioReplacement(item: AdminExercicio) {
    if (!exercicioEdit) return;
    setExercicioEdit({
      ...exercicioEdit,
      draft: {
        ...exercicioEdit.draft,
        ...prescricaoFieldsFromCatalogo(item, exercicioEdit.draft),
      },
    });
  }

  function confirmExercicioReplacement() {
    if (!exercicioEdit || !administradorExercicioAuthorized) return;
    const replacementName = exercicioEdit.draft.name.trim();
    const normalizedDraft = normalizeStructuredPrescricao(exercicioEdit.draft) as ExercicioTreino;
    const repeticoes = formatPrescricaoExercicio(normalizedDraft);
    if (!replacementName || !validatePrescricaoExercicio(normalizedDraft).valid || normalizeExercicioSearch(replacementName) === normalizeExercicioSearch(exercicioEdit.original.name)) return;
    const change = createSubstituicaoPrescricao({
      id: createId("exercise-change"),
      workoutId: exercicioEdit.workoutId,
      blockId: exercicioEdit.blockId,
      exerciseId: exercicioEdit.original.id,
      previousName: exercicioEdit.original.name,
      replacementName,
      replacementCatalogExerciseId: normalizedDraft.catalogExerciseId,
      repetitions: repeticoes,
      laterality: lateralidadeExercicio(normalizedDraft),
      prescriptionMode: prescricaoMode(normalizedDraft),
      prescriptionUnit: prescricaoUnit(normalizedDraft),
      exactValue: normalizedDraft.exactValue,
      rangeMin: normalizedDraft.rangeMin,
      rangeMax: normalizedDraft.rangeMax,
      changedAt: new Date().toISOString(),
    }, prescricaoAlunoSignature) as SubstituicaoExercicio;
    const next = registrarSubstituicaoDoAluno(substituicoesExercicio, studentKey, change) as SubstituicoesExercicio;
    setSubstituicoesExercicio(next);
    appStorage.setItem("terra-exercicios-substituicoes", textoDocumentoPorAluno(appStorage, "terra-exercicios-substituicoes", next));
    setDoneBlocos(current => current.filter(blocoId => blocoId !== exercicioEdit.blockId));
    setExercicioEdit(null);
    setAdministradorExercicioAuthorized(false);
  }

  function prescribeCiclos(event: React.FormEvent) {
    event.preventDefault();
    const target = prescriptionStudents.find(item => item.id === prescricaoCiclo.student);
    if (!target || !canAccessAluno(currentRole, expectedAdministrativeId, target.id, treinadores)) {
      setPrescricaoNotice("Acesso negado: este praticante não está vinculado ao seu perfil.");
      return;
    }
    // F9(c): sem ciclos não prescreve. O campo é obrigatório (o navegador avisa) e a linha de resumo mostra
    // MENSAGEM_CICLOS_PRESCRICAO; a caixa de aviso daqui é a de "Prescrição sincronizada", então não serve.
    if (!ciclosPrescricaoValidos(prescricaoCiclo.totalCycles)) return;
    const confirmation = buildPrescricaoConfirmation({ studentId: target.id, studentName: target.name, totalCycles: prescricaoCiclo.totalCycles, workoutIds: prescricaoCiclo.workoutIds, workoutLibrary: bibliotecaTreinos }) as typeof pendingPrescricaoConfirmation;
    if (!confirmation) return;
    setPrescricaoNotice("");
    setPrescricaoConfirmationError("");
    prescricaoConfirmationLock.current = false;
    setPrescricaoConfirmationBusy(false);
    setPendingPrescricaoConfirmation(confirmation);
  }

  function closePrescricaoConfirmation() {
    if (prescricaoConfirmationLock.current) return;
    closeDialogAndRestoreFocus(() => setPendingPrescricaoConfirmation(null), prescricaoSubmitRef.current);
  }

  function confirmPrescricaoCiclo() {
    const confirmation = pendingPrescricaoConfirmation;
    if (!confirmation || prescricaoConfirmationLock.current) return;
    const alunoId = confirmation.studentId;
    if (!prescriptionStudents.some(item => item.id === alunoId && canAccessAluno(currentRole, expectedAdministrativeId, item.id, treinadores))) {
      setPrescricaoConfirmationError("A responsabilidade por este praticante mudou. Revise o vínculo antes de prescrever.");
      return;
    }
    prescricaoConfirmationLock.current = true;
    setPrescricaoConfirmationBusy(true);
    const previousPlans = appStorage.getItem("terra-planos-ciclo");
    const previousSubstituicoes = appStorage.getItem("terra-exercicios-substituicoes");
    const totalCiclos = confirmation.totalCycles;
    const treinoIds = [...confirmation.workoutIds];
    const updatedAt = new Date().toISOString();
    const next = { ...planosCiclo, [alunoId]: {
      totalCycles: totalCiclos,
      workoutIds: treinoIds,
      workoutSnapshots: snapshotTreinosPrescricao(confirmation.workouts, treinoIds) as Record<string, ModeloTreino>,
      completed: [],
      assignedAt: localIsoDate(),
      updatedAt,
    } };
    const nextSubstituicoes = { ...substituicoesExercicio };
    delete nextSubstituicoes[alunoId];
    let completed = false;
    try {
      appStorage.setItem("terra-planos-ciclo", textoDocumentoPorAluno(appStorage, "terra-planos-ciclo", next));
      appStorage.setItem("terra-exercicios-substituicoes", textoDocumentoPorAluno(appStorage, "terra-exercicios-substituicoes", nextSubstituicoes));
      setPlanosCiclo(next);
      if (propriaDe<SubstituicaoExercicio[]>(substituicoesExercicio, alunoId)?.length) setSubstituicoesExercicio(nextSubstituicoes);
      setDoneBlocos([]);
      setPrescricaoNotice(`${confirmation.studentName} recebeu a sequência ${sequenciaLabel(treinoIds.length)} · ${totalCiclos * treinoIds.length} sessões enviadas para a ficha.`);
      notifyTreinoSync({ type: "prescription", student: alunoId, sentAt: Date.now() });
      completed = true;
      delete prescricaoDrafts.current[alunoId];
      delete prescricaoBaselines.current[alunoId];
      prescricaoEditedAlunos.current.delete(alunoId);
      setPendingPrescricaoConfirmation(null);
    } catch {
      if (previousPlans === null) appStorage.removeItem("terra-planos-ciclo");
      else appStorage.setItem("terra-planos-ciclo", previousPlans);
      if (previousSubstituicoes === null) appStorage.removeItem("terra-exercicios-substituicoes");
      else appStorage.setItem("terra-exercicios-substituicoes", previousSubstituicoes);
      setPrescricaoConfirmationError("Não foi possível concluir a prescrição. Nenhuma confirmação foi concluída; tente novamente.");
    } finally {
      if (!completed) prescricaoConfirmationLock.current = false;
      setPrescricaoConfirmationBusy(false);
    }
  }

  // Rascunhos, linhas de base e "editados" da prescrição são guardados pelo ID do aluno.
  function markPrescricaoEdited() {
    const name = prescricaoCiclo.student;
    if (!prescriptionStudents.some(item => item.id === name)) return;
    if (!prescricaoBaselines.current[name]) {
      const base = prescricaoBase(name);
      prescricaoBaselines.current[name] = { ...base, workoutIds: [...base.workoutIds] };
    }
    prescricaoEditedAlunos.current.add(name);
  }

  function selectAlunoPrescricao(name: string) {
    if (!prescriptionStudents.some(item => item.id === name)) {
      setPrescricaoNotice("");
      setPrescricaoCiclo({ student: "", totalCycles: 0, workoutIds: [] });
      return;
    }
    if (prescricaoCiclo.student && prescriptionStudents.some(item => item.id === prescricaoCiclo.student) && prescricaoEditedAlunos.current.has(prescricaoCiclo.student)) {
      if (prescricaoDirty(prescricaoCiclo)) prescricaoDrafts.current[prescricaoCiclo.student] = { ...prescricaoCiclo, workoutIds: [...prescricaoCiclo.workoutIds] };
      else {
        delete prescricaoDrafts.current[prescricaoCiclo.student];
        delete prescricaoBaselines.current[prescricaoCiclo.student];
        prescricaoEditedAlunos.current.delete(prescricaoCiclo.student);
      }
    }
    setPrescricaoNotice("");
    if (prescricaoDrafts.current[name]) {
      setPrescricaoCiclo(prescricaoDrafts.current[name]);
    } else {
      const base = prescricaoBase(name);
      prescricaoBaselines.current[name] = { ...base, workoutIds: [...base.workoutIds] };
      setPrescricaoCiclo(base);
    }
  }
  function focusAlunoPrescricao(name: string) {
    if (!prescriptionStudents.some(item => item.id === name)) return;
    selectAlunoPrescricao(name);
    requestAnimationFrame(() => {
      prescricaoSearchRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      prescricaoSearchRef.current?.focus({ preventScroll: true });
    });
  }
  function clearSequenciaPrescricao() {
    if (prescricaoCiclo.workoutIds.length && prescricaoDirty(prescricaoCiclo) && !window.confirm("Limpar a sequência em montagem? A prescrição salva continuará intacta.")) return;
    markPrescricaoEdited();
    setPrescricaoCiclo(current => ({ ...current, workoutIds: [] }));
  }

  function toggleTreinoPrescricao(id: string) {
    const selected = prescricaoCiclo.workoutIds.includes(id);
    if (!selected && prescricaoCiclo.workoutIds.length >= 4) return;
    setPrescricaoNotice("");
    markPrescricaoEdited();
    setPrescricaoCiclo({
      ...prescricaoCiclo,
      workoutIds: selected ? prescricaoCiclo.workoutIds.filter(treinoId => treinoId !== id) : [...prescricaoCiclo.workoutIds, id],
    });
  }

  function moveTreinoPrescricao(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= prescricaoCiclo.workoutIds.length) return;
    const treinoIds = [...prescricaoCiclo.workoutIds];
    [treinoIds[index], treinoIds[target]] = [treinoIds[target], treinoIds[index]];
    markPrescricaoEdited();
    setPrescricaoCiclo({ ...prescricaoCiclo, workoutIds: treinoIds });
  }

  function requestRemocaoAluno(index: number, action: RemocaoAlunoState["action"]) {
    setRemovingAluno(false);
    setAlunoDeleteConfirmation("");
    setRemocaoAlunoError("");
    // Guarda o id do aluno ao abrir a janela: se a lista mudar de ordem (sincronização), a remoção não troca de aluno.
    setPendingRemocaoAluno({ index, alunoId: adminAlunos[index]?.id, step: "initial", action });
  }

  function reviewRemocaoAluno() {
    if (!pendingRemocaoAluno) return;
    setPendingRemocaoAluno({ ...pendingRemocaoAluno, step: "trajectory" });
  }

  async function confirmRemocaoAluno() {
    if (!pendingRemocaoAluno || removingAluno || removendoAlunoEmAndamento.current) return;
    removendoAlunoEmAndamento.current = true;
    try {
      await executarRemocaoAluno(pendingRemocaoAluno);
    } finally {
      removendoAlunoEmAndamento.current = false;
    }
  }

  async function executarRemocaoAluno(pendingRemocaoAluno: RemocaoAlunoState) {
    const removedAluno = alunoDaRemocao(adminAlunos, pendingRemocaoAluno);
    if (!removedAluno) {
      setPendingRemocaoAluno(null);
      return;
    }

    setRemovingAluno(true);
    // Remove pelo ID: com dois alunos de mesmo nome, só os dados deste saem. O que está em pendentesPorNome fica.
    const alunoId = removedAluno.id;
    if (pendingRemocaoAluno.action === "quarantine") {
      // C11: "Arquivar" guarda tudo, com nome (active=false, quarantined=true).
      const alunosQuarentenados = arquivarAluno(adminAlunos, alunoId);
      const nextActiveAluno = alunosQuarentenados.find(item => item.active && !item.quarantined);
      setAdminAlunos(alunosQuarentenados);
      appStorage.setItem("terra-alunos", JSON.stringify(alunosQuarentenados));
      if (prescricaoCiclo.student === alunoId) setPrescricaoCiclo({ ...prescricaoCiclo, student: nextActiveAluno?.id || "" });
      setPendingRemocaoAluno(null);
      setRemovingAluno(false);
      return;
    }

    if (!removedAluno.quarantined) {
      setPendingRemocaoAluno(null);
      setRemovingAluno(false);
      return;
    }

    if (!matchesPermanentDeleteConfirmation(alunoDeleteConfirmation)) return;
    // F4: a sequência inteira fica em excluirAlunoDeVezConfirmado (arquivo-aluno.mjs), testada com dois computadores:
    // 1) reserva o número de "Aluno removido NNN" na lista de alunos; com a nuvem ligada, só segue depois de a nuvem
    //    aceitar a reserva E de a reserva ainda estar na lista daqui (uma leitura da nuvem pode ter trocado a lista);
    // 2) histórico antigo do servidor (Cloudflare D1, só fora da nuvem): os registros com o nome saem de lá antes
    //    (F3: 404 = GitHub Pages sem servidor antigo, não é falha); a versão anônima volta para lá logo abaixo;
    // 3) C12: troca o nome por "Aluno removido NNN", tira apelido, PIN, vínculo com professor, plano e trocas de
    //    exercício, e mantém treinos, cargas e frequência pelo id. Documentos primeiro, lista de alunos por último;
    // 4) com a nuvem ligada, confirma que tudo o que gravou chegou (histórico, plano, trocas, professores, lista).
    //    Se parar no meio, repetir reaproveita o número.
    const historicoEntries = propriaDe<typeof historicoTreinos[string]>(historicoTreinos, alunoId) || [];
    // Revisão 2: com a nuvem configurada, o motor existe desde a abertura; antes de a carga terminar ele responde
    // "sem resposta" e nada é anonimizado (antes, nesse intervalo, a exclusão seguia sem confirmar o número).
    const motorNuvem = cloudSyncEngine();
    // Revisão 2: a tela passa a mostrar o que ficou gravado (histórico, plano, trocas, professores e lista), também
    // quando a exclusão para no meio; uma cópia velha na tela poderia gravar o nome de volta depois.
    const releDadosDaExclusao = () => {
      const historicoGuardado = lerDocumentoPorAluno<RegistroTreino[]>(appStorage, "terra-historico-treinos").mapa;
      if (historicoGuardado) setHistoricoTreinos(historicoGuardado as HistoricoTreinos);
      const planosGuardados = lerDocumentoPorAluno<PlanoCiclo>(appStorage, "terra-planos-ciclo").mapa;
      if (planosGuardados) setPlanosCiclo(planosGuardados as PlanosCiclo);
      const trocasGuardadas = lerDocumentoPorAluno<SubstituicaoExercicio[]>(appStorage, "terra-exercicios-substituicoes").mapa;
      if (trocasGuardadas) setSubstituicoesExercicio(trocasGuardadas as SubstituicoesExercicio);
      emitStoredState(TREINADORES_STORAGE_KEY);
      emitStoredState("terra-alunos");
    };
    let exclusao: Awaited<ReturnType<typeof excluirAlunoDeVezConfirmado>>;
    try {
      exclusao = await excluirAlunoDeVezConfirmado({
        storage: appStorage,
        alunoId,
        agora: new Date().toISOString(),
        confirmar: motorNuvem ? (chave: string) => motorNuvem.confirmarEnvio(chave) : null,
        antesDeAnonimizar: async () => (await apagarRegistrosNoServidorAntigo(historicoEntries, (id: string) =>
          historicoTreinosApi(`/api/workout-history?id=${encodeURIComponent(id)}`, { method: "DELETE" }))).ok,
      });
    } catch {
      // gravação recusada pelo navegador no meio: repetir termina com o mesmo número (F4); a janela não fica presa
      releDadosDaExclusao();
      setRemocaoAlunoError("A exclusão parou no meio. Clique em Excluir de vez de novo para terminar.");
      setRemovingAluno(false);
      return;
    }
    if (!exclusao.aplicado && exclusao.motivo !== "ja-excluido") {
      if (exclusao.gravouReserva) emitStoredState("terra-alunos");
      setRemocaoAlunoError(exclusao.motivo === "conflito"
        ? "Outro computador alterou a lista de alunos ao mesmo tempo. Recarregue a página e tente excluir de novo."
        : exclusao.motivo === "sem-resposta"
          ? "A nuvem não respondeu. Nada foi excluído ainda; tente de novo quando a internet voltar."
          : exclusao.motivo === "servidor-antigo"
            ? "Não foi possível remover todos os registros relacionados. Tente novamente."
            : "Não foi possível excluir este aluno. Nenhum dado foi alterado.");
      setRemovingAluno(false);
      return;
    }
    releDadosDaExclusao();
    if (exclusao.registrosAnonimizados?.length) void persistHistoricoTreinos(exclusao.registrosAnonimizados as RegistroTreino[]).catch(() => undefined);
    if (!exclusao.confirmado) {
      // Revisão F4: anonimizado aqui (agora ou num clique anterior), mas a nuvem não aceitou tudo; sem repetir, a
      // próxima abertura traria o nome ou os dados de volta.
      setRemocaoAlunoError(exclusao.motivoConfirmacao === "conflito"
        ? "A exclusão foi feita neste computador, mas a nuvem não aceitou (outro computador alterou os mesmos dados ao mesmo tempo). Recarregue a página e clique em Excluir de vez de novo para terminar."
        : "A exclusão foi feita neste computador, mas ainda não chegou à nuvem (sem resposta). Quando a internet voltar, recarregue a página e clique em Excluir de vez de novo para terminar.");
      setRemovingAluno(false);
      return;
    }

    const remainingAlunos = adminAlunos.filter(item => item.id !== alunoId && item.active && !item.quarantined);
    const nextActiveAluno = remainingAlunos[0];
    if (prescricaoCiclo.student === alunoId) setPrescricaoCiclo({ ...prescricaoCiclo, student: nextActiveAluno?.id || "" });
    setPendingRemocaoAluno(null);
    setAlunoDeleteConfirmation("");
    setRemocaoAlunoError("");
    setRemovingAluno(false);
  }

  function restoreAluno(index: number) {
    const alunoId = adminAlunos[index]?.id;
    if (alunoId) setAdminAlunos(current => restaurarAluno(current, alunoId));
  }

  function openWorkoutBuilder(workout?: ModeloTreino) {
    if (workout && quarentenaTreinos.some(item => item.workout.id === workout.id)) {
      setBibliotecaTreinosNotice("Restaure o treino antes de editá-lo.");
      return;
    }
    if (workout && !podeEditarTreino(autorTreino, workout)) {
      setBibliotecaTreinosNotice(MENSAGEM_TREINO_DE_OUTRO_PROFESSOR);
      return;
    }
    setTreinoSaveAttempted(false);
    const navigation = {
      role: currentRole,
      profileId: currentRole === "counselor" ? route.accessProfileId : null,
      workoutId: workout?.id || null,
      returnTier: nivelTreinoFilter,
    };
    if (workout) editTreinoInCurrentAba(window, navigation);
    else editTreinoInCurrentAba(window, navigation);
  }

  function duplicateTreino(workout: ModeloTreino) {
    setBibliotecaTreinosNotice("");
    const result = duplicateModeloTreino(bibliotecaTreinos, workout.id, createId, autorTreino);
    if (!result) {
      setBibliotecaTreinosNotice("O treino original não foi encontrado. A Biblioteca não foi alterada.");
      return;
    }
    try {
      persistBibliotecaTreinos(appStorage, result.library);
      setBibliotecaTreinos(result.library as ModeloTreino[]);
      setBibliotecaTreinosNotice(`${result.copy.name} foi adicionada à Biblioteca.`);
      notifyTreinoSync({ type: "library", sentAt: Date.now() });
    } catch {
      setBibliotecaTreinosNotice("Não foi possível salvar a cópia. O treino original permanece intacto.");
    }
  }

  function closeCriadorTreino() {
    if (treinoDraftDirty) {
      setCriadorTreinoExitConfirmation(true);
      return;
    }
    finishClosingCriadorTreino();
  }

  function finishClosingCriadorTreino() {
    setDuplicatingTreinoNome(null);
    setShowGrimoire(false);
    setCriadorTreinoExitConfirmation(false);
    if (criadorTreinoStandalone) {
      window.location.assign(treinadorReturnRoute({ role: currentRole, profileId: currentRole === "counselor" ? route.accessProfileId : null, returnTier: route.workoutReturnTier }));
      return;
    }
    if (treinadorStandalone) {
      setAdminAba("workouts");
      setShowAdmin(true);
    }
  }

  function updateBlocoTreino(blocoId: string, changes: Partial<BlocoTreino>) {
    setTreinoDraft({ ...treinoDraft, blocks: treinoDraft.blocks.map(bloco => bloco.id === blocoId ? { ...bloco, ...changes } : bloco) });
  }

  function addBlocoTreino() {
    setTreinoDraft({
      ...treinoDraft,
      blocks: [...treinoDraft.blocks, { id: createId("block"), name: `Bloco ${treinoDraft.blocks.length + 1}`, rounds: 3, exercises: [] }],
    });
  }

  function removeBlocoTreino(blocoId: string) {
    setTreinoDraft({ ...treinoDraft, blocks: treinoDraft.blocks.filter(bloco => bloco.id !== blocoId) });
  }

  function addExercicioToBloco(blocoId: string) {
    const exercicio: ExercicioTreino = { id: createId("exercise"), name: "", repetitions: "", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep" };
    setTreinoDraft({ ...treinoDraft, blocks: treinoDraft.blocks.map(bloco => bloco.id === blocoId ? { ...bloco, exercises: [...bloco.exercises, exercicio] } : bloco) });
  }

  function updateExercicioBloco(blocoId: string, exercicioId: string, changes: Partial<ExercicioTreino>) {
    setTreinoDraft({ ...treinoDraft, blocks: treinoDraft.blocks.map(bloco => bloco.id === blocoId ? { ...bloco, exercises: bloco.exercises.map(exercicio => exercicio.id === exercicioId ? { ...exercicio, ...changes } : exercicio) } : bloco) });
  }

  function removeExercicioBloco(blocoId: string, exercicioId: string) {
    setTreinoDraft({ ...treinoDraft, blocks: treinoDraft.blocks.map(bloco => bloco.id === blocoId ? { ...bloco, exercises: bloco.exercises.filter(exercicio => exercicio.id !== exercicioId) } : bloco) });
  }

  function salvarTreino(event: React.FormEvent) {
    event.preventDefault();
    if (savingTreino) return;
    setTreinoSaveAttempted(true);
    setTreinoSaveNotice("");
    const validBlocos = treinoDraft.blocks.filter(bloco => bloco.name.trim() && bloco.exercises.length > 0 && bloco.exercises.every(exercicio => exercicio.name.trim() && (exercicio.exactValue != null || exercicio.rangeMin != null || exercicio.rangeMax != null ? validatePrescricaoExercicio(exercicio).valid : exercicio.repetitions.trim())));
    if (!treinoDraft.name.trim() || validBlocos.length !== treinoDraft.blocks.length || validBlocos.length === 0) {
      setTreinoSaveNotice("Preencha o nome e mantenha ao menos um bloco completo com exercícios.");
      return;
    }
    if (!travaSalvarTreino.current.pegar(treinoDraft)) return; // F6: trava síncrona (o 2º clique ainda vê o rascunho antigo)
    setSavingTreino(true);
    try {
      const editingExistingTreino = Boolean(treinoDraft.id);
      const result = saveTreinoToStorage(appStorage, treinoDraft, createId, bibliotecaTreinos, autorTreino);
      setBibliotecaTreinos(result.library as ModeloTreino[]);
      setTreinoDraft(result.workout as ModeloTreino);
      setTreinoDraftInitial(JSON.stringify(result.workout));
      setTreinoSaveNotice(editingExistingTreino
        ? `${result.workout.name} foi atualizado. Prescrições existentes mantêm o registro anterior.`
        : `${result.workout.name} foi adicionado à Biblioteca e está disponível para prescrição.`);
      notifyTreinoSync({ type: "library", sentAt: Date.now() });
      if (criadorTreinoStandalone) {
        window.location.assign(treinadorReturnRoute({ role: currentRole, profileId: currentRole === "counselor" ? route.accessProfileId : null, returnTier: route.workoutReturnTier }));
        return;
      }
      if (!criadorTreinoStandalone) {
        setDuplicatingTreinoNome(null);
        setShowGrimoire(false);
        if (treinadorStandalone) {
          setAdminAba("workouts");
          setShowAdmin(true);
        }
      }
    } catch (error) {
      travaSalvarTreino.current.soltar();
      setTreinoSaveNotice(error instanceof Error && error.message === "workout-edit-forbidden"
        ? MENSAGEM_TREINO_DE_OUTRO_PROFESSOR
        : "Não foi possível salvar. O formulário foi preservado para uma nova tentativa.");
    } finally {
      setSavingTreino(false);
    }
  }

  function treinoInUse(id: string) {
    return treinoIsPrescritoForAlunos(id, planosCiclo, accessibleAdminAlunos, normalizePlanoCiclo);
  }

  function removeTreino(id: string) {
    if (!podeRemoverTreino(currentRole)) { setBibliotecaTreinosNotice(MENSAGEM_REMOVER_TREINO); return; } // F5: diz o motivo em vez de ignorar
    setPendingRemocaoTreino({ workoutId: id, step: "initial" });
    setBibliotecaTreinosNotice("");
  }

  function confirmTreinoArchive() {
    if (!podeRemoverTreino(currentRole)) { setBibliotecaTreinosNotice(MENSAGEM_REMOVER_TREINO); return; }
    if (!pendingRemocaoTreino) return;
    try {
      const result = archiveTreino(
        appStorage,
        bibliotecaTreinos,
        quarentenaTreinos,
        pendingRemocaoTreino.workoutId,
        defaultBibliotecaTreinos.map(workout => workout.id),
        new Date().toISOString(),
      );
      if (!result.applied) throw new Error("reason" in result ? result.reason : "archive failed");
      setBibliotecaTreinos(result.library as ModeloTreino[]);
      setQuarentenaTreinos(result.quarantine as TreinoQuarentenado[]);
      if ("snapshots" in result) setTreinoArchiveSnapshots(result.snapshots as Record<string, ModeloTreino>);
      setPrescricaoCiclo({ ...prescricaoCiclo, workoutIds: prescricaoCiclo.workoutIds.filter(id => id !== pendingRemocaoTreino.workoutId) });
      setBibliotecaTreinosNotice("Treino enviado para os ocultos. Prescrições existentes foram preservadas.");
      setPendingRemocaoTreino(null);
      notifyTreinoSync({ type: "library", sentAt: Date.now() });
    } catch {
      setBibliotecaTreinosNotice("Não foi possível enviar o treino para os ocultos. A Biblioteca foi preservada.");
    }
  }

  function restoreTreinoQuarentenado(id: string) {
    if (currentRole !== "guild-master") return;
    try {
      const result = restoreTreino(appStorage, bibliotecaTreinos, quarentenaTreinos, id);
      if (!result.applied) {
        setBibliotecaTreinosNotice("reason" in result && result.reason === "id-conflict" ? "Já existe um treino ativo com este ID. O item continua entre os ocultos." : "O treino arquivado não foi encontrado.");
        return;
      }
      setBibliotecaTreinos(result.library as ModeloTreino[]);
      setQuarentenaTreinos(result.quarantine as TreinoQuarentenado[]);
      if ("snapshots" in result) setTreinoArchiveSnapshots(result.snapshots as Record<string, ModeloTreino>);
      setBibliotecaTreinosNotice("Treino restaurado com o mesmo ID e novamente disponível para prescrição.");
      notifyTreinoSync({ type: "library", sentAt: Date.now() });
    } catch {
      setBibliotecaTreinosNotice("Não foi possível restaurar. O item permanece entre os ocultos.");
    }
  }

  function confirmPermanentTreinoDelete() {
    if (currentRole !== "guild-master") return;
    if (!pendingTreinoPermanentDelete) return;
    try {
      const result = permanentlyDeleteTreino(appStorage, bibliotecaTreinos, quarentenaTreinos, pendingTreinoPermanentDelete, treinoDeleteConfirmation);
      if (!result.applied) {
        setBibliotecaTreinosNotice("reason" in result && result.reason === "essential" ? "Treinos essenciais de demonstração não podem ser excluídos permanentemente." : "Digite exatamente excluir para confirmar.");
        return;
      }
      setQuarentenaTreinos(result.quarantine as TreinoQuarentenado[]);
      if ("snapshots" in result) setTreinoArchiveSnapshots(result.snapshots as Record<string, ModeloTreino>);
      setPendingTreinoPermanentDelete(null);
      setTreinoDeleteConfirmation("");
      setBibliotecaTreinosNotice("Treino excluído permanentemente. Prescrições e históricos permaneceram intactos.");
      notifyTreinoSync({ type: "library", sentAt: Date.now() });
    } catch {
      setBibliotecaTreinosNotice("Não foi possível excluir. O treino continua entre os ocultos.");
    }
  }
  return {
    abandonTreino,
    accessibleAdminAlunos,
    galeriaConquistasModel,
    perfilGaleriaConquista,
    galeriaConquistasVisible,
    notificacaoConquistaBusy,
    notificacaoConquistaItems,
    conquistaShowcaseModel,
    activeTreinadores,
    addExercicio,
    addExercicioToBloco,
    addAluno,
    addBlocoTreino,
    adminExercicios,
    adminAlunos,
    adminAba,
    administrativeAuthPhase,
    advanceConclusaoTreino,
    allHistoricoTreinos,
    assistidoAccessActive,
    assistidoAccessInvalid,
    assistidoTargetPerfil,
    conclusaoBloco,
    canSelectProjectedTreino,
    changeCatalogoConquistasAdministrador,
    changeAdministradorPin,
    changeAbaTreinador,
    chooseProjectedTreino,
    chooseAluno,
    perfilHref,
    voltarAoAcompanhamento,
    alunoNaoEncontrado,
    voltarParaEscolhaDePerfil,
    avisoSessaoEncerrada,
    avisoConsultaBloqueada,
    setAvisoConsultaBloqueada,
    bloqueioPinAte,
    bloqueioAssistidoAte,
    trocaPinAdministradorAberta,
    trocaPinRascunho,
    setTrocaPinRascunho,
    trocaPinErro,
    setTrocaPinErro,
    salvarTrocaPinAdministrador,
    cancelarTrocaPinAdministrador,
    clearSequenciaPrescricao,
    closeNotaExercicio,
    closeHistoricoDeleteModal,
    closeAlunoPinDialog,
    closeCadastroAluno,
    closePrescricaoConfirmation,
    closeTreinadorArea,
    closeCriadorTreino,
    completeTreino,
    completedBlocos,
    completedPlanosCiclo,
    completedTreinoSessions,
    conquistaConclusaoItems,
    conclusaoNotice,
    conclusaoPhase,
    confirmNotificacoesConquista,
    confirmPrescricaoCiclo,
    confirmRemocaoExercicio,
    confirmExercicioReplacement,
    confirmPermanentTreinoDelete,
    confirmRemocaoAluno,
    confirmTreinadorAction,
    confirmCelebracaoConquistaTreino,
    confirmTreinoArchive,
    currentAdminAlunos,
    currentBlocos,
    currentPlanoPrescricao,
    currentRole,
    currentTreino,
    currentTreinoArchived,
    currentTreinoChanges,
    currentTreinoSession,
    currentNivelTreino,
    planosCiclo,
    prescricaoCiclo,
    cicloProjection,
    deferNotificacoesConquista,
    deleteNotaExercicio,
    deleteExercicioQuarentenado,
    deleteHistoricoTreinosEntry,
    doneBlocos,
    duplicateAdminExercicio,
    duplicateTreinadorLinks,
    duplicateTreino,
    duplicatingTreinoNome,
    editTreinador,
    editingAdminExercicio,
    editingNotasExercicio,
    editingCarga,
    enterAssistidoMode,
    enterDigit,
    exercicioDeleteConfirmation,
    exercicioEdit,
    exercicioFilterOptions,
    exercicioFilters,
    exercicioFormResetKey,
    bibliotecaExerciciosNotice,
    bibliotecaExerciciosView,
    administradorExercicioPin,
    administradorExercicioPinError,
    notaExercicioDrafts,
    notasExercicio,
    quarentenaExercicios,
    exercicioReferences,
    exercicioSearch,
    exercicioSortMode,
    exitSession,
    sairParaMenu,
    filteredPickerTreinos,
    finishClosingCriadorTreino,
    focusAlunoPrescricao,
    hadCafe,
    hadCha,
    buscaPerfis,
    handleAlunoPinDialogKeyDown,
    highlightedHistoricoId,
    historicoDeleteBusy,
    historicoDeleteConfirmation,
    historicoDeleteStep,
    historicoDeleteTriggerRef,
    historicoNotice,
    historicoStorage,
    isAbaAluno,
    lastCompletedTreino,
    lastXpRecompensa,
    leavePinTela,
    legacyExercicioDuplicates,
    nivelXpTarget,
    cargaDraft,
    cargaEditButtons,
    historicoCargasForExercicio,
    manageExercicioFilter,
    markPrescricaoEdited,
    catalogoConquistasAdministrador,
    consultaAdministrador,
    administradorPin,
    administradorPinMessage,
    administradorPinSubmitting,
    masterProfile,
    mountAdministrativePainel,
    moveTreinoPrescricao,
    newExercicio,
    nextLetraTreino,
    notaKeyFor,
    openCompletedRegistroTreino,
    openExercicioAdminAba,
    openExercicioEditor,
    openNotaExercicio,
    openAlunoPinDialog,
    openCadastroAluno,
    openRegistroTreinoAcompanhado,
    openTreinoAdminAba,
    openWorkoutBuilder,
    pendingExercicioPermanentDelete,
    pendingRemocaoExercicio,
    pendingHistoricoEntry,
    pendingRemocaoAluno,
    pendingPrescricaoConfirmation,
    pendingAlunoRemocao,
    pendingRemocaoTrajectory,
    pendingTreinador,
    pendingTreinadorAction,
    pendingTreinoPermanentDelete,
    pendingRemocaoTreino,
    persistNotaExercicio,
    pin,
    pinDraft,
    pinEditDialog,
    pinEditErrors,
    pinEditFirstInput,
    pinEditingAluno,
    pinError,
    pinSubmitting,
    alunoDeleteConfirmation,
    alunoDraft,
    alunoFormErrors,
    alunoModalOpener,
    alunoNomeInput,
    cadastroAlunoAccess,
    remocaoAlunoError,
    alunoSaving,
    alunoSearch,
    alunoView,
    preferredCargaExercicio,
    prescribeCiclos,
    prescricaoCancelRef,
    prescricaoConfirmationBusy,
    prescricaoConfirmationError,
    prescricaoNotice,
    prescricaoSearch,
    prescricaoSearchRef,
    prescriptionStudents,
    prescricaoSubmitRef,
    nivelPrescricao,
    previewCloseRef,
    previewTreino,
    perfilCompletedPlanosCiclo,
    abaPerfil,
    progress,
    quarentenadoAdminAlunos,
    treinadoresQuarentenados,
    ranking,
    recentTreinos,
    relevantPrescricaoConflicts,
    removeExercicioBloco,
    removeTreino,
    removeBlocoTreino,
    removingAluno,
    requestRemocaoAluno,
    requestTreinadorAction,
    resetExercicioListView,
    resetTreinadorDraft,
    restoreAdminExercicio,
    restoreAluno,
    restoreTreinoQuarentenado,
    reviewRemocaoAluno,
    route,
    routedAdministrativePerfil,
    routedPerfilAluno,
    saveAdminExercicioEdit,
    saveCargaExercicio,
    salvarTreino,
    saveAlunoPin,
    saveTreinador,
    savingTreino,
    tela,
    selectExercicioReplacement,
    selectAlunoPrescricao,
    selectedPickerTreinos,
    setPrescricaoCiclo,
    setDoneBlocos,
    setEditingAdminExercicio,
    setEditingCarga,
    setExercicioDeleteConfirmation,
    setExercicioEdit,
    setBibliotecaExerciciosView,
    setAdministradorExercicioPin,
    setAdministradorExercicioPinError,
    setNotaExercicioDrafts,
    setExercicioSearch,
    setExercicioSortMode,
    setHadCafe,
    setHadCha,
    setBuscaPerfis,
    setHighlightedHistoricoId,
    setHistoricoDeleteConfirmation,
    setHistoricoDeleteStep,
    setHistoricoNotice,
    setCargaDraft,
    setAdministradorVisual,
    setNewExercicio,
    setPendingExercicioPermanentDelete,
    setPendingRemocaoExercicio,
    setPendingHistoricoDelete,
    setPendingRemocaoAluno,
    setPendingTreinadorAction,
    setPendingTreinoPermanentDelete,
    setPendingRemocaoTreino,
    setPin,
    setPinDraft,
    setPinEditErrors,
    setPinError,
    setAlunoDeleteConfirmation,
    setAlunoDraft,
    setRemocaoAlunoError,
    setAlunoSearch,
    setAlunoView,
    setPrescricaoSearch,
    setNivelPrescricao,
    setPreviewTreino,
    setAbaPerfil,
    setShowConclusaoTreinoConfirmation,
    setTreinadorDeleteConfirmation,
    setTreinadorDraft,
    setTreinadorView,
    setTreinadores,
    setCriadorTreinoExitConfirmation,
    setTreinoDeleteConfirmation,
    setTreinoDraft,
    setTreinoDraftInitial,
    setQuarentenaTreinosView,
    setNivelTreinoFilter,
    showNewAluno,
    showConclusaoTreinoConfirmation,
    sortedActiveAlunos,
    perfisConquistaEspeciais,
    student,
    alunoAvatarStage,
    cicloAluno,
    studentMemoryId,
    sequenciaAluno,
    treinoAlunoCount,
    historicoTreinosAlunos,
    submitPerfilPin,
    treinadorActionBusy,
    treinadorDeleteConfirmation,
    treinadorDraft,
    treinadorNomeRef,
    treinadorView,
    treinadores,
    toggleExercicioFilter,
    toggleTreinoPrescricao,
    toggleAlunoTreinador,
    totalTreinosCiclo,
    totalTreinos,
    totalXp,
    acompanhamentoDashboards,
    escopoDoAcompanhamento,
    situacaoPrescricao,
    cargasNaoConcluidas,
    treinadorAuthorized,
    treinadorStandalone,
    registroFrequencia,
    updateExercicioBloco,
    updateExercicioEditName,
    updateBlocoTreino,
    verifyAdministradorExercicioPin,
    visibleAdminExercicios,
    visibleAdminAlunos,
    visibleBibliotecaTreinos,
    treinoArchiveSnapshots,
    criadorTreinoVisible,
    conclusaoTreinoSubmitting,
    criadorTreinoExitConfirmation,
    criadorTreinoStandalone,
    treinoDeleteConfirmation,
    treinoDraft,
    treinoEditLoading,
    historicoTreinos,
    treinoInUse,
    treinoEditavel,
    bibliotecaTreinos,
    bibliotecaTreinosNotice,
    quarentenaTreinos,
    quarentenaTreinosView,
    treinoSaveAttempted,
    treinoSaveNotice,
    nivelTreinoFilter,
    xpProgress,
    xpView,
  };
}

export type AppController = ReturnType<typeof useAppController>;
