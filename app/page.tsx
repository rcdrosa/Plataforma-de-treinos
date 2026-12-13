"use client";

import { useEffect, useState } from "react";
import { MasterReadOnlyConsultation } from "../components/practitioners/MasterReadOnlyConsultation";
import { recoverPendingRestoration,sharedRestorationTabCoordinator } from "./backup-restoration.mjs";
import { AchievementNotificationDialog } from "../components/achievements/AchievementNotificationDialog";
import { useAppController } from "./hooks/use-app-controller";
import { CloudGate } from "../components/cloud/CloudGate";
import { SlowLoadingActions } from "../components/cloud/SlowLoadingActions";
import { BACKUP_RESTORATION_JOURNAL_KEY } from "./backup-contract.mjs";
import { migracaoConcluida, migrarNavegador } from "./migracao-navegador.mjs";
import { PractitionerScreen } from "../components/screens/PractitionerScreen";
import { AppTopBar } from "../components/screens/AppTopBar";
import { HallScreen } from "../components/screens/HallScreen";
import { AccessLoadingScreen } from "../components/screens/AccessLoadingScreen";
import { AccessDeniedScreen } from "../components/screens/AccessDeniedScreen";
import { PinScreen } from "../components/screens/PinScreen";
import { CompleteScreen } from "../components/screens/CompleteScreen";
import { WorkoutEditLoadingScreen } from "../components/screens/WorkoutEditLoadingScreen";
import { WorkoutCreatorScreen } from "../components/screens/WorkoutCreatorScreen";
import { TrainerPanel } from "../components/trainer/TrainerPanel";
import { NewPractitionerModal } from "../components/modals/NewPractitionerModal";
import { PractitionerPinModal } from "../components/modals/PractitionerPinModal";
import { TeacherActionModal } from "../components/modals/TeacherActionModal";
import { PractitionerRemovalModal } from "../components/modals/PractitionerRemovalModal";
import { WorkoutCreatorExitModal } from "../components/modals/WorkoutCreatorExitModal";
import { PrescriptionConfirmationModal } from "../components/modals/PrescriptionConfirmationModal";
import { WorkoutRemovalModal } from "../components/modals/WorkoutRemovalModal";
import { WorkoutPermanentDeleteModal } from "../components/modals/WorkoutPermanentDeleteModal";
import { WorkoutPreviewModal } from "../components/modals/WorkoutPreviewModal";
import { ExerciseEditModal } from "../components/modals/ExerciseEditModal";
import { AdminExerciseEditModal } from "../components/modals/AdminExerciseEditModal";
import { ExerciseRemovalModal } from "../components/modals/ExerciseRemovalModal";
import { ExercisePermanentDeleteModal } from "../components/modals/ExercisePermanentDeleteModal";
import { WorkoutCompletionConfirmationModal } from "../components/modals/WorkoutCompletionConfirmationModal";
import { HistoryDeleteModal } from "../components/modals/HistoryDeleteModal";
import { appStorage } from "../lib/app-storage";

function RPGTerraApplication() {
  const ctx = useAppController();
  const {
    achievementGalleryProfile,
    achievementNotificationBusy,
    achievementNotificationItems,
    administrativeAuthPhase,
    allWorkoutHistory,
    assistedAccessActive,
    assistedAccessInvalid,
    completionAchievementItems,
    completionPhase,
    confirmAchievementNotifications,
    confirmWorkoutAchievementCelebration,
    currentRole,
    deferAchievementNotifications,
    exitSession,
    isPractitionerTab,
    lastXpReward,
    masterConsultation,
    mountAdministrativePanel,
    profileTab,
    route,
    routedPractitionerProfile,
    screen,
    student,
    trainerAuthorized,
    trainerStandalone,
    workoutBuilderVisible,
    workoutCreatorStandalone,
    workoutEditLoading,
  } = ctx;


  return (
    <main className={`app-shell ${screen === "workout" && profileTab !== "training" ? "practitioner-neutral-shell" : ""}`}>
      <AppTopBar ctx={ctx} />

      {assistedAccessActive&&screen!=="pin"&&<aside className="assisted-master-banner" role="status"><strong>Modo Mestre no perfil de {student.name}</strong><span>As ações seguem as mesmas permissões do perfil acessado.</span><button type="button" onClick={exitSession}>Sair do modo Mestre</button></aside>}

      {screen === "select" && !trainerStandalone && !workoutCreatorStandalone && <HallScreen ctx={ctx} />}

      {route.accessRole && administrativeAuthPhase === "loading" && <AccessLoadingScreen />}

      {route.accessRole && administrativeAuthPhase === "denied" && <AccessDeniedScreen />}

      {route.masterConsultation && administrativeAuthPhase === "authenticated" && masterConsultation.authorized && <MasterReadOnlyConsultation consultation={masterConsultation} records={allWorkoutHistory.filter(entry=>entry.studentId===masterConsultation.profile.id)} onReturn={()=>{if(window.opener)window.close();else window.location.assign(`${window.location.pathname}?papel=guild-master`);}} />}
      {route.masterConsultation && administrativeAuthPhase === "authenticated" && !masterConsultation.authorized && <section className="access-denied page-enter" role="alert"><p className="eyebrow">CONSULTA NÃO AUTORIZADA</p><h1>Abra novamente pelo Calendário do Mestre</h1><p>O vínculo temporário desta consulta expirou ou o destino não está mais disponível.</p><button className="primary" onClick={()=>window.location.assign(`${window.location.pathname}?papel=guild-master`)}>Voltar ao Acompanhamento</button></section>}

      {screen === "pin" && !assistedAccessInvalid && !route.accessRole && route.practitioner && <div className="gr-pin-backdrop" aria-hidden="true" inert><HallScreen ctx={ctx} /></div>}
      {(screen === "pin"||assistedAccessInvalid) && ((!route.accessRole && route.practitioner) || (route.accessRole && administrativeAuthPhase === "pin")) && <PinScreen ctx={ctx} />}

      {screen === "workout" && !assistedAccessInvalid && <PractitionerScreen ctx={ctx} />}

      <WorkoutCompletionConfirmationModal ctx={ctx} />

      {screen === "complete" && !assistedAccessInvalid && <CompleteScreen ctx={ctx} />}

      {completionAchievementItems.length>0&&screen==="complete"&&completionPhase==="celebration"&&
        <AchievementNotificationDialog items={completionAchievementItems} completionXp={lastXpReward} busy={achievementNotificationBusy} onDefer={deferAchievementNotifications} onAcknowledge={confirmWorkoutAchievementCelebration} onOpenGallery={()=>confirmAchievementNotifications(true)}/>
      }
      {achievementNotificationItems.length>0&&screen!=="complete"&&currentRole==="practitioner"&&isPractitionerTab&&routedPractitionerProfile?.id===achievementGalleryProfile?.id&&
        <AchievementNotificationDialog items={achievementNotificationItems} busy={achievementNotificationBusy} onDefer={deferAchievementNotifications} onAcknowledge={()=>confirmAchievementNotifications(false)} onOpenGallery={()=>confirmAchievementNotifications(true)}/>
      }

      <HistoryDeleteModal ctx={ctx} />

      <ExerciseEditModal ctx={ctx} />

      {workoutEditLoading && <WorkoutEditLoadingScreen />}

      {workoutBuilderVisible && !workoutEditLoading && (!workoutCreatorStandalone || trainerAuthorized) && <WorkoutCreatorScreen ctx={ctx} />}

      <NewPractitionerModal ctx={ctx} />

      <PractitionerPinModal ctx={ctx} />

      <WorkoutCreatorExitModal ctx={ctx} />

      <PrescriptionConfirmationModal ctx={ctx} />

      {!route.masterConsultation && !workoutCreatorStandalone && mountAdministrativePanel && <TrainerPanel ctx={ctx} />}

      <TeacherActionModal ctx={ctx} />

      <PractitionerRemovalModal ctx={ctx} />

      <WorkoutRemovalModal ctx={ctx} />

      <WorkoutPermanentDeleteModal ctx={ctx} />

      <WorkoutPreviewModal ctx={ctx} />

      <AdminExerciseEditModal ctx={ctx} />

      <ExerciseRemovalModal ctx={ctx} />

      <ExercisePermanentDeleteModal ctx={ctx} />
    </main>
  );
}

export default function Home() {
  const [gate,setGate]=useState<"checking"|"ready"|"blocked"|"peer-locked">("checking"),[gateMessage,setGateMessage]=useState("");
  useEffect(()=>{
    let mounted=true;sharedRestorationTabCoordinator();
    const lock=()=>{if(mounted)setGate("peer-locked");};window.addEventListener("terra:restauracao-bloqueio",lock);
    // 1º migração dos nomes antigos (copia, não apaga, marca por último); 2º recuperação de restauração; 3º nuvem.
    void migrarNavegador({storage:appStorage,indexedDB:window.indexedDB}).then(()=>recoverPendingRestoration({storage:appStorage,sessionStorage:window.sessionStorage,indexedDB:window.indexedDB})).then(result=>{if(!mounted)return;if(result.status==="blocked")setGate("blocked");else{if(result.status==="completed")setGateMessage("Restauração concluída e verificada. Será necessário entrar novamente.");if(result.status==="rolled-back"||window.location.hash==="#restoration-rolled-back"){setGateMessage("A restauração não pôde ser concluída. O estado anterior foi recuperado.");history.replaceState(null,"",location.pathname+location.search);}setGate("ready");}}).catch(()=>mounted&&setGate("blocked"));
    return()=>{mounted=false;window.removeEventListener("terra:restauracao-bloqueio",lock);};
  },[]);
  // Demora demais: sem restauração pela metade, a verificação não tem o que fazer e o app pode abrir;
  // com restauração pela metade, abrir sem terminá-la misturaria dados, então só "Tentar de novo".
  const pendingRestoration=gate==="checking"&&typeof window!=="undefined"&&appStorage.getItem(BACKUP_RESTORATION_JOURNAL_KEY)!==null;
  // sem a marca da migração, abrir agora leria chaves novas pela metade: só "Tentar de novo"
  const pendingMigration=gate==="checking"&&typeof window!=="undefined"&&!migracaoConcluida(appStorage);
  if(gate==="checking")return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Verificando a integridade dos dados locais…</p><SlowLoadingActions onRetry={()=>window.location.reload()} onLocal={pendingRestoration||pendingMigration?undefined:()=>setGate("ready")} localNote={pendingRestoration?"Há uma restauração de backup pela metade. Feche as outras abas do RPG TERRA e tente de novo.":undefined}/></main>;
  if(gate==="blocked")return <main className="restoration-maintenance critical" role="alert"><h1>RPG TERRA bloqueado</h1><p>A recuperação automática não pôde ser concluída. O RPG TERRA foi bloqueado para evitar novas alterações.</p><p>Use o arquivo pré-restauração salvo para recuperação.</p></main>;
  if(gate==="peer-locked")return <main className="restoration-maintenance" role="alert"><h1>Manutenção local em andamento</h1><p>Outra aba está restaurando os dados. Feche esta aba e aguarde a conclusão.</p></main>;
  return <>{gateMessage&&<p className="restoration-gate-message" role="status">{gateMessage}</p>}<CloudGate><RPGTerraApplication/></CloudGate></>;
}
