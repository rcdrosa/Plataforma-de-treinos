"use client";

import { useEffect, useState } from "react";
import { AdministradorReadOnlyConsulta } from "../funcionalidades/acompanhamento/componentes/AdministradorReadOnlyConsulta";
import { recoverPendingRestoration,sharedRestorationAbaCoordinator } from "../funcionalidades/backup/restauracao-backup.mjs";
import { NotificacaoConquistaDialog } from "../funcionalidades/gamificacao/componentes/NotificacaoConquistaDialog";
import { useAppController } from "./hooks/use-app-controller";
import { AreaLogada } from "../funcionalidades/area-logada/componentes/AreaLogada";
import { publicarQuemVeAviso } from "../funcionalidades/nuvem/aviso-guardadas";
import { allowedAbaTreinador } from "./controle-acesso.mjs";
import { CloudGate } from "../funcionalidades/nuvem/componentes/CloudGate";
import { SlowLoadingActions } from "../funcionalidades/nuvem/componentes/SlowLoadingActions";
import { BACKUP_RESTORATION_JOURNAL_KEY } from "../funcionalidades/backup/contrato-backup.mjs";
import { migracaoConcluida, migrarNavegador } from "../compartilhado/armazenamento/migracao-navegador.mjs";
import { baseDoSite, canonicalizarEndereco, escreverRota } from "./rotas.mjs";
import { TelaAluno } from "../funcionalidades/alunos/componentes/TelaAluno";
import { AppTopBar } from "./telas/AppTopBar";
import { TelaSelecaoPerfil } from "./telas/TelaSelecaoPerfil";
import { AccessLoadingTela } from "./telas/AccessLoadingTela";
import { AccessDeniedTela } from "./telas/AccessDeniedTela";
import { PinTela } from "./telas/PinTela";
import { TrocaPinAdministrador } from "./telas/TrocaPinAdministrador";
import { TelaTreinoConcluido } from "../funcionalidades/alunos/componentes/TelaTreinoConcluido";
import { TreinoEditLoadingTela } from "../funcionalidades/treinos/componentes/TreinoEditLoadingTela";
import { TelaCriadorTreino } from "../funcionalidades/treinos/componentes/TelaCriadorTreino";
import { PainelTreinador } from "../funcionalidades/treinadores/componentes/PainelTreinador";
import { NewAlunoModal } from "../funcionalidades/alunos/componentes/NewAlunoModal";
import { AlunoPinModal } from "../funcionalidades/alunos/componentes/AlunoPinModal";
import { TreinadorActionModal } from "../funcionalidades/treinadores/componentes/TreinadorActionModal";
import { RemocaoAlunoModal } from "../funcionalidades/alunos/componentes/RemocaoAlunoModal";
import { ApagarSemRegistroModal } from "../funcionalidades/alunos/componentes/ApagarSemRegistroModal";
import { CriadorTreinoExitModal } from "../funcionalidades/treinos/componentes/CriadorTreinoExitModal";
import { PrescricaoConfirmationModal } from "../funcionalidades/treinos/componentes/PrescricaoConfirmationModal";
import { RemocaoTreinoModal } from "../funcionalidades/treinos/componentes/RemocaoTreinoModal";
import { TreinoPermanentDeleteModal } from "../funcionalidades/treinos/componentes/TreinoPermanentDeleteModal";
import { TreinoPreviewModal } from "../funcionalidades/treinos/componentes/TreinoPreviewModal";
import { ExercicioEditModal } from "../funcionalidades/treinos/componentes/ExercicioEditModal";
import { AdminExercicioEditModal } from "../funcionalidades/exercicios/componentes/AdminExercicioEditModal";
import { RemocaoExercicioModal } from "../funcionalidades/exercicios/componentes/RemocaoExercicioModal";
import { ExercicioPermanentDeleteModal } from "../funcionalidades/exercicios/componentes/ExercicioPermanentDeleteModal";
import { ConclusaoTreinoConfirmationModal } from "../funcionalidades/treinos/componentes/ConclusaoTreinoConfirmationModal";
import { HistoricoDeleteModal } from "../funcionalidades/treinos/componentes/HistoricoDeleteModal";
import { appStorage } from "../compartilhado/armazenamento/app-storage";

function AplicacaoTerra() {
  const ctx = useAppController();
  const {
    perfilGaleriaConquista,
    notificacaoConquistaBusy,
    notificacaoConquistaItems,
    administrativeAuthPhase,
    allHistoricoTreinos,
    assistidoAccessActive,
    assistidoAccessInvalid,
    conquistaConclusaoItems,
    conclusaoPhase,
    confirmNotificacoesConquista,
    confirmCelebracaoConquistaTreino,
    currentRole,
    deferNotificacoesConquista,
    exitSession,
    voltarAoAcompanhamento,
    alunoNaoEncontrado,
    voltarParaEscolhaDePerfil,
    isAbaAluno,
    lastXpRecompensa,
    consultaAdministrador,
    mountAdministrativePainel,
    abaPerfil,
    route,
    routedPerfilAluno,
    tela,
    student,
    treinadorAuthorized,
    treinadorStandalone,
    criadorTreinoVisible,
    criadorTreinoStandalone,
    treinoEditLoading,
  } = ctx;

  // Item 7B: quem vê a faixa das alterações guardadas: quem pode abrir Segurança dos dados, e a escolha de perfil (ninguém entrou)
  const podeVerGuardadas = route.accessRole || treinadorStandalone
    ? treinadorAuthorized && allowedAbaTreinador(currentRole, "security")
    : tela === "select" && !isAbaAluno;
  useEffect(() => { publicarQuemVeAviso(podeVerGuardadas); return () => publicarQuemVeAviso(false); }, [podeVerGuardadas]);

  return (
    <main className={`app-shell ${tela === "workout" && abaPerfil !== "training" ? "practitioner-neutral-shell" : ""}`}>
      <AppTopBar ctx={ctx} />

      {assistidoAccessActive&&tela!=="pin"&&<aside className="assisted-master-banner" role="status"><strong>Modo administrador no perfil de {student.name}</strong><span>As ações seguem as mesmas permissões do perfil acessado.</span>{voltarAoAcompanhamento?<a className="secondary" href={voltarAoAcompanhamento}>Voltar ao Acompanhamento</a>:<button type="button" onClick={exitSession}>Sair do modo administrador</button>}</aside>}

      {tela === "select" && !treinadorStandalone && !criadorTreinoStandalone && <TelaSelecaoPerfil ctx={ctx} />}

      {route.accessRole && administrativeAuthPhase === "loading" && <AccessLoadingTela />}

      {route.accessRole && administrativeAuthPhase === "denied" && <AccessDeniedTela />}

      {route.masterConsultation && administrativeAuthPhase === "authenticated" && consultaAdministrador.authorized && <AdministradorReadOnlyConsulta consulta={consultaAdministrador} registros={allHistoricoTreinos.filter(entry=>entry.studentId===consultaAdministrador.profile.id)} onReturn={()=>{if(window.opener)window.close();else window.location.assign(escreverRota({ papel: "guild-master" }, baseDoSite()));}} />}
      {route.masterConsultation && administrativeAuthPhase === "authenticated" && !consultaAdministrador.authorized && <section className="access-denied page-enter" role="alert"><p className="eyebrow">CONSULTA NÃO AUTORIZADA</p><h1>Abra novamente pelo Calendário de treinos concluídos</h1><p>O vínculo temporário desta consulta expirou ou o destino não está mais disponível.</p><button className="primary" onClick={()=>window.location.assign(escreverRota({ papel: "guild-master" }, baseDoSite()))}>Voltar ao Acompanhamento</button></section>}

      {alunoNaoEncontrado && <section className="access-denied page-enter" role="alert"><h1>Aluno não encontrado</h1><p>Este endereço não corresponde a um aluno ativo.</p><button type="button" className="primary" onClick={voltarParaEscolhaDePerfil}>Voltar à escolha de perfil</button></section>}

      {tela === "pin" && !alunoNaoEncontrado && !assistidoAccessInvalid && !route.accessRole && routedPerfilAluno && <div className="gr-pin-backdrop" aria-hidden="true" inert><TelaSelecaoPerfil ctx={ctx} /></div>}
      {(tela === "pin"||assistidoAccessInvalid) && !alunoNaoEncontrado && ((!route.accessRole && routedPerfilAluno) || (route.accessRole && administrativeAuthPhase === "pin")) && <PinTela ctx={ctx} />}

      {tela === "workout" && !alunoNaoEncontrado && !assistidoAccessInvalid && <TelaAluno ctx={ctx} />}

      <ConclusaoTreinoConfirmationModal ctx={ctx} />

      {tela === "complete" && !assistidoAccessInvalid && <TelaTreinoConcluido ctx={ctx} />}

      {conquistaConclusaoItems.length>0&&tela==="complete"&&conclusaoPhase==="celebration"&&
        <NotificacaoConquistaDialog items={conquistaConclusaoItems} conclusaoXp={lastXpRecompensa} busy={notificacaoConquistaBusy} onDefer={deferNotificacoesConquista} onAcknowledge={confirmCelebracaoConquistaTreino} onOpenGaleria={()=>confirmNotificacoesConquista(true)}/>
      }
      {notificacaoConquistaItems.length>0&&tela!=="complete"&&currentRole==="practitioner"&&isAbaAluno&&routedPerfilAluno?.id===perfilGaleriaConquista?.id&&
        <NotificacaoConquistaDialog items={notificacaoConquistaItems} busy={notificacaoConquistaBusy} onDefer={deferNotificacoesConquista} onAcknowledge={()=>confirmNotificacoesConquista(false)} onOpenGaleria={()=>confirmNotificacoesConquista(true)}/>
      }

      {/* o painel vem ANTES das janelas: quando ele também é janela (volta a /entrar/administrador com a sessão aberta), elas ficam por cima */}
      {!route.masterConsultation && !criadorTreinoStandalone && mountAdministrativePainel && <PainelTreinador ctx={ctx} />}

      <HistoricoDeleteModal ctx={ctx} />

      <ExercicioEditModal ctx={ctx} />

      {treinoEditLoading && <TreinoEditLoadingTela />}

      {criadorTreinoVisible && !treinoEditLoading && (!criadorTreinoStandalone || treinadorAuthorized) && <TelaCriadorTreino ctx={ctx} />}

      <NewAlunoModal ctx={ctx} />

      <AlunoPinModal ctx={ctx} />

      <TrocaPinAdministrador ctx={ctx} />

      <CriadorTreinoExitModal ctx={ctx} />

      <PrescricaoConfirmationModal ctx={ctx} />

      <TreinadorActionModal ctx={ctx} />

      <RemocaoAlunoModal ctx={ctx} />

      <ApagarSemRegistroModal ctx={ctx} />

      <RemocaoTreinoModal ctx={ctx} />

      <TreinoPermanentDeleteModal ctx={ctx} />

      <TreinoPreviewModal ctx={ctx} />

      <AdminExercicioEditModal ctx={ctx} />

      <RemocaoExercicioModal ctx={ctx} />

      <ExercicioPermanentDeleteModal ctx={ctx} />
    </main>
  );
}

export default function Home() {
  const [gate,setGate]=useState<"checking"|"ready"|"blocked"|"peer-locked">("checking"),[gateMessage,setGateMessage]=useState("");
  useEffect(()=>{
    let mounted=true;sharedRestorationAbaCoordinator();
    const lock=()=>{if(mounted)setGate("peer-locked");};window.addEventListener("terra:restauracao-bloqueio",lock);
    // link antigo (?papel=…, ?area=…, ?perfil=…) vira o endereço novo, sem recarregar (src/app/rotas.mjs)
    canonicalizarEndereco(window,baseDoSite());
    // 1º migração dos nomes antigos (copia, não apaga, marca por último); 2º recuperação de restauração; 3º nuvem.
    void migrarNavegador({storage:appStorage,indexedDB:window.indexedDB}).then(()=>recoverPendingRestoration({storage:appStorage,sessionStorage:window.sessionStorage,indexedDB:window.indexedDB})).then(result=>{if(!mounted)return;if(result.status==="blocked")setGate("blocked");else{if(result.status==="completed")setGateMessage("Restauração concluída e verificada. Será necessário entrar novamente.");if(result.status==="rolled-back"||window.location.hash==="#restoration-rolled-back"){setGateMessage("A restauração não pôde ser concluída. O estado anterior foi recuperado.");history.replaceState(null,"",location.pathname+location.search);}setGate("ready");}}).catch(()=>mounted&&setGate("blocked"));
    return()=>{mounted=false;window.removeEventListener("terra:restauracao-bloqueio",lock);};
  },[]);
  // Demora demais: sem restauração pela metade, a verificação não tem o que fazer e o app pode abrir;
  // com restauração pela metade, abrir sem terminá-la misturaria dados, então só "Tentar de novo".
  const pendingRestoration=gate==="checking"&&typeof window!=="undefined"&&appStorage.getItem(BACKUP_RESTORATION_JOURNAL_KEY)!==null;
  // sem a marca da migração, abrir agora leria chaves novas pela metade: só "Tentar de novo"
  const pendingMigration=gate==="checking"&&typeof window!=="undefined"&&!migracaoConcluida(appStorage);
  if(gate==="checking")return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Verificando a integridade dos dados locais…</p><SlowLoadingActions onRetry={()=>window.location.reload()} onLocal={pendingRestoration||pendingMigration?undefined:()=>setGate("ready")} localNota={pendingRestoration?"Há uma restauração de backup pela metade. Feche as outras abas do RPG TERRA e tente de novo.":undefined}/></main>;
  // D2: as duas telas explicam o que está acontecendo e oferecem "Tentar de novo" (recarrega a página)
  if(gate==="blocked")return <main className="restoration-maintenance critical" role="alert"><h1>RPG TERRA bloqueado</h1><p>O que está acontecendo: ao abrir, o app encontrou uma restauração ou atualização dos dados deste computador que não terminou, e não conseguiu concluí-la sozinho. Para não misturar dados, ele não abre até isso ser resolvido.</p><p>A recuperação automática não pôde ser concluída. O RPG TERRA foi bloqueado para evitar novas alterações.</p><p>Use o arquivo pré-restauração salvo para recuperação.</p><button className="primary" type="button" onClick={()=>window.location.reload()}>Tentar de novo</button><p>Se isto continuar, anote a hora e avise o administrador. Não limpe os dados do navegador.</p></main>;
  if(gate==="peer-locked")return <main className="restoration-maintenance" role="alert"><h1>Manutenção local em andamento</h1><p>O que está acontecendo: uma cópia de segurança está sendo restaurada em outra aba. Esta aba fica parada para não gravar nada por cima. Quando a restauração terminar, use Tentar de novo.</p><p>Outra aba está restaurando os dados. Feche esta aba e aguarde a conclusão.</p><button className="primary" type="button" onClick={()=>window.location.reload()}>Tentar de novo</button></main>;
  return <>{gateMessage&&<p className="restoration-gate-message" role="status">{gateMessage}</p>}<CloudGate><AreaLogada><AplicacaoTerra/></AreaLogada></CloudGate></>;
}
