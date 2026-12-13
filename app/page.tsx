"use client";

import { useEffect, useState } from "react";
import { AdministradorReadOnlyConsulta } from "../components/practitioners/MasterReadOnlyConsultation";
import { recoverPendingRestoration,sharedRestorationAbaCoordinator } from "./backup-restoration.mjs";
import { NotificacaoConquistaDialog } from "../components/achievements/AchievementNotificationDialog";
import { useAppController } from "./hooks/use-app-controller";
import { CloudGate } from "../components/cloud/CloudGate";
import { SlowLoadingActions } from "../components/cloud/SlowLoadingActions";
import { BACKUP_RESTORATION_JOURNAL_KEY } from "./backup-contract.mjs";
import { migracaoConcluida, migrarNavegador } from "./migracao-navegador.mjs";
import { baseDoSite, canonicalizarEndereco } from "./rotas.mjs";
import { TelaAluno } from "../components/screens/PractitionerScreen";
import { AppTopBar } from "../components/screens/AppTopBar";
import { TelaSelecaoPerfil } from "../components/screens/HallScreen";
import { AccessLoadingTela } from "../components/screens/AccessLoadingScreen";
import { AccessDeniedTela } from "../components/screens/AccessDeniedScreen";
import { PinTela } from "../components/screens/PinScreen";
import { TelaTreinoConcluido } from "../components/screens/CompleteScreen";
import { TreinoEditLoadingTela } from "../components/screens/WorkoutEditLoadingScreen";
import { TelaCriadorTreino } from "../components/screens/WorkoutCreatorScreen";
import { PainelTreinador } from "../components/trainer/TrainerPanel";
import { NewAlunoModal } from "../components/modals/NewPractitionerModal";
import { AlunoPinModal } from "../components/modals/PractitionerPinModal";
import { TreinadorActionModal } from "../components/modals/TeacherActionModal";
import { RemocaoAlunoModal } from "../components/modals/PractitionerRemovalModal";
import { CriadorTreinoExitModal } from "../components/modals/WorkoutCreatorExitModal";
import { PrescricaoConfirmationModal } from "../components/modals/PrescriptionConfirmationModal";
import { RemocaoTreinoModal } from "../components/modals/WorkoutRemovalModal";
import { TreinoPermanentDeleteModal } from "../components/modals/WorkoutPermanentDeleteModal";
import { TreinoPreviewModal } from "../components/modals/WorkoutPreviewModal";
import { ExercicioEditModal } from "../components/modals/ExerciseEditModal";
import { AdminExercicioEditModal } from "../components/modals/AdminExerciseEditModal";
import { RemocaoExercicioModal } from "../components/modals/ExerciseRemovalModal";
import { ExercicioPermanentDeleteModal } from "../components/modals/ExercisePermanentDeleteModal";
import { ConclusaoTreinoConfirmationModal } from "../components/modals/WorkoutCompletionConfirmationModal";
import { HistoricoDeleteModal } from "../components/modals/HistoryDeleteModal";
import { appStorage } from "../lib/app-storage";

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


  return (
    <main className={`app-shell ${tela === "workout" && abaPerfil !== "training" ? "practitioner-neutral-shell" : ""}`}>
      <AppTopBar ctx={ctx} />

      {assistidoAccessActive&&tela!=="pin"&&<aside className="assisted-master-banner" role="status"><strong>Modo Mestre no perfil de {student.name}</strong><span>As ações seguem as mesmas permissões do perfil acessado.</span><button type="button" onClick={exitSession}>Sair do modo Mestre</button></aside>}

      {tela === "select" && !treinadorStandalone && !criadorTreinoStandalone && <TelaSelecaoPerfil ctx={ctx} />}

      {route.accessRole && administrativeAuthPhase === "loading" && <AccessLoadingTela />}

      {route.accessRole && administrativeAuthPhase === "denied" && <AccessDeniedTela />}

      {route.masterConsultation && administrativeAuthPhase === "authenticated" && consultaAdministrador.authorized && <AdministradorReadOnlyConsulta consulta={consultaAdministrador} registros={allHistoricoTreinos.filter(entry=>entry.studentId===consultaAdministrador.profile.id)} onReturn={()=>{if(window.opener)window.close();else window.location.assign(`${window.location.pathname}?papel=guild-master`);}} />}
      {route.masterConsultation && administrativeAuthPhase === "authenticated" && !consultaAdministrador.authorized && <section className="access-denied page-enter" role="alert"><p className="eyebrow">CONSULTA NÃO AUTORIZADA</p><h1>Abra novamente pelo Calendário do Mestre</h1><p>O vínculo temporário desta consulta expirou ou o destino não está mais disponível.</p><button className="primary" onClick={()=>window.location.assign(`${window.location.pathname}?papel=guild-master`)}>Voltar ao Acompanhamento</button></section>}

      {tela === "pin" && !assistidoAccessInvalid && !route.accessRole && route.practitioner && <div className="gr-pin-backdrop" aria-hidden="true" inert><TelaSelecaoPerfil ctx={ctx} /></div>}
      {(tela === "pin"||assistidoAccessInvalid) && ((!route.accessRole && route.practitioner) || (route.accessRole && administrativeAuthPhase === "pin")) && <PinTela ctx={ctx} />}

      {tela === "workout" && !assistidoAccessInvalid && <TelaAluno ctx={ctx} />}

      <ConclusaoTreinoConfirmationModal ctx={ctx} />

      {tela === "complete" && !assistidoAccessInvalid && <TelaTreinoConcluido ctx={ctx} />}

      {conquistaConclusaoItems.length>0&&tela==="complete"&&conclusaoPhase==="celebration"&&
        <NotificacaoConquistaDialog items={conquistaConclusaoItems} conclusaoXp={lastXpRecompensa} busy={notificacaoConquistaBusy} onDefer={deferNotificacoesConquista} onAcknowledge={confirmCelebracaoConquistaTreino} onOpenGaleria={()=>confirmNotificacoesConquista(true)}/>
      }
      {notificacaoConquistaItems.length>0&&tela!=="complete"&&currentRole==="practitioner"&&isAbaAluno&&routedPerfilAluno?.id===perfilGaleriaConquista?.id&&
        <NotificacaoConquistaDialog items={notificacaoConquistaItems} busy={notificacaoConquistaBusy} onDefer={deferNotificacoesConquista} onAcknowledge={()=>confirmNotificacoesConquista(false)} onOpenGaleria={()=>confirmNotificacoesConquista(true)}/>
      }

      <HistoricoDeleteModal ctx={ctx} />

      <ExercicioEditModal ctx={ctx} />

      {treinoEditLoading && <TreinoEditLoadingTela />}

      {criadorTreinoVisible && !treinoEditLoading && (!criadorTreinoStandalone || treinadorAuthorized) && <TelaCriadorTreino ctx={ctx} />}

      <NewAlunoModal ctx={ctx} />

      <AlunoPinModal ctx={ctx} />

      <CriadorTreinoExitModal ctx={ctx} />

      <PrescricaoConfirmationModal ctx={ctx} />

      {!route.masterConsultation && !criadorTreinoStandalone && mountAdministrativePainel && <PainelTreinador ctx={ctx} />}

      <TreinadorActionModal ctx={ctx} />

      <RemocaoAlunoModal ctx={ctx} />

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
    // link antigo (?papel=…, ?area=…, ?perfil=…) vira o endereço novo, sem recarregar (app/rotas.mjs)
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
  if(gate==="blocked")return <main className="restoration-maintenance critical" role="alert"><h1>RPG TERRA bloqueado</h1><p>A recuperação automática não pôde ser concluída. O RPG TERRA foi bloqueado para evitar novas alterações.</p><p>Use o arquivo pré-restauração salvo para recuperação.</p></main>;
  if(gate==="peer-locked")return <main className="restoration-maintenance" role="alert"><h1>Manutenção local em andamento</h1><p>Outra aba está restaurando os dados. Feche esta aba e aguarde a conclusão.</p></main>;
  return <>{gateMessage&&<p className="restoration-gate-message" role="status">{gateMessage}</p>}<CloudGate><AplicacaoTerra/></CloudGate></>;
}
