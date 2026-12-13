"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { useEffect, useState } from "react";
import { GameAvatar, avatarStageForLevel } from "../components/shared/GameAvatar";
import { AvatarLibrary } from "../components/avatars/AvatarLibrary";
import { TeamAvatarSelector } from "../components/avatars/TeamAvatarSelector";
import { DEFAULT_COUNSELOR_AVATAR, DEFAULT_MASTER_AVATAR, counselorAvatarPath, chooseMasterAvatar } from "./team-avatar-catalog.mjs";
import { DataSecurityBackup } from "../components/security/DataSecurityBackup";
import { DemoPractitionerControl } from "../components/security/DemoPractitionerControl";
import { PractitionerTracking } from "../components/practitioners/PractitionerTracking";
import { PractitionerAnnualFrequency } from "../components/practitioners/AnnualFrequency";
import { LoadHistory } from "../components/practitioners/LoadHistory";
import { PractitionerWorkoutHistory } from "../components/practitioners/PractitionerWorkoutHistory";
import { MasterReadOnlyConsultation } from "../components/practitioners/MasterReadOnlyConsultation";
import { PinFields } from "../components/auth/PinFields";
import { recoverPendingRestoration,sharedRestorationTabCoordinator } from "./backup-restoration.mjs";
import { AVATAR_SEASON, resolveAvatarClass } from "./avatar-catalog.mjs";
import { CURRENT_SEASON } from "./season-config.mjs";
import { TrainingCalendar } from "../components/workout/TrainingCalendar";
import { splitExerciseLoad, validateExerciseLoadNumber } from "./exercise-load.mjs";
import { exerciseLaterality, exercisePrescriptionSummary, formatExercisePrescription, prescriptionFieldsFromCatalog, validateExercisePrescription } from "./exercise-prescription.mjs";
import { profileRole } from "./hall-profiles.mjs";
import { numericPin } from "./assisted-profile-access.mjs";
import { canManagePractitionerRegistration, civilToday, formatCivilBirthDate, practitionerAge, practitionerFirstName, validCounselors } from "./practitioner-registration.mjs";
import { allowedTrainerTab, can } from "./access-control.mjs";
import { EXERCISE_NOTE_MAX_LENGTH, exerciseNoteFor } from "./exercise-notes.mjs";
import { normalizeWorkoutTier, workoutTierMeta } from "./workout-tiers.mjs";
import { PractitionerAchievementGallery } from "../components/achievements/PractitionerAchievementGallery";
import { PractitionerEarnedEmblems } from "../components/achievements/PractitionerEarnedEmblems";
import { MasterAchievementLibrary } from "../components/achievements/MasterAchievementLibrary";
import { AchievementNotificationDialog } from "../components/achievements/AchievementNotificationDialog";
import { XP_REWARDS } from "./xp-progression.mjs";
import { prescriptionCountLabel } from "./prescription-confirmation.mjs";
import { workoutHistoryCompletion } from "./partial-workout-completion.mjs";
import { executionLoadSubmissionAllowed, prescriptionProgressLabel, recentWorkoutStatus } from "./practitioner-experience-clarity.mjs";
import { closeOnDirectBackdrop } from "./modal-interactions.mjs";
import { EXERCISE_INSTRUCTION_LIMIT } from "./exercise-library.mjs";
import {
  activeCounselorsForPractitioner,
  practitionerLinkLabel, updateCounselorAvatar,
} from "./teacher-profiles.mjs";
import {
  matchesPermanentDeleteConfirmation,
} from "./workout-operations.mjs";
import type {
  AdminExercise, ExerciseMeasureType, WorkoutTier,
} from "../types";
import { useAppController } from "./hooks/use-app-controller";
import { ExerciseAutocomplete } from "../components/workout/ExerciseAutocomplete";
import { ExercisePrescriptionEditor } from "../components/workout/ExercisePrescriptionEditor";
import { WorkoutLoadHistoryStrip } from "../components/workout/WorkoutLoadHistoryStrip";
import { ExerciseListHeading } from "../components/shared/ExerciseListHeading";
import { AchievementFamilyChoice } from "../components/shared/AchievementFamilyChoice";
import { normalizeCyclePlan } from "../lib/normalizers";
import { emitStoredState } from "../lib/storage";
import { avatarStages, trainingClasses, workoutTiers } from "../lib/seed-data";
import type { SingleExerciseFilterType, TeacherProfile } from "../lib/types";
import { exerciseFilterField, localIsoDate, normalizeExerciseSearch, sequenceLabel, workoutLetters } from "../lib/utils";

function RPGTerraApplication() {
  const ctx = useAppController();
  const {
    abandonWorkout,
    accessibleAdminStudents,
    achievementGalleryModel,
    achievementGalleryProfile,
    achievementGalleryVisible,
    achievementNotificationBusy,
    achievementNotificationItems,
    achievementShowcaseModel,
    activeTeachers,
    addExercise,
    addExerciseToBlock,
    addStudent,
    addWorkoutBlock,
    adminExercises,
    adminStudents,
    adminTab,
    administrativeAuthPhase,
    advanceWorkoutCompletion,
    allWorkoutHistory,
    assistedAccessActive,
    assistedAccessInvalid,
    assistedTargetProfile,
    blockCompletion,
    canSelectProjectedWorkout,
    changeMasterAchievementCatalog,
    changeMasterPin,
    changeTrainerTab,
    chooseProjectedWorkout,
    chooseStudent,
    clearPrescriptionSequence,
    closeExerciseNote,
    closeHistoryDeleteModal,
    closePractitionerPinDialog,
    closePractitionerRegistration,
    closePrescriptionConfirmation,
    closeTrainerArea,
    closeWorkoutBuilder,
    completeWorkout,
    completedBlocks,
    completedCyclePlans,
    completedWorkoutSessions,
    completionAchievementItems,
    completionNotice,
    completionPhase,
    confirmAchievementNotifications,
    confirmCyclePrescription,
    confirmExerciseRemoval,
    confirmExerciseReplacement,
    confirmPermanentWorkoutDelete,
    confirmPractitionerRemoval,
    confirmTeacherAction,
    confirmWorkoutAchievementCelebration,
    confirmWorkoutArchive,
    currentAdminStudents,
    currentBlocks,
    currentPrescriptionPlan,
    currentRole,
    currentWorkout,
    currentWorkoutArchived,
    currentWorkoutChanges,
    currentWorkoutSession,
    currentWorkoutTier,
    cyclePlans,
    cyclePrescription,
    cycleProjection,
    deferAchievementNotifications,
    deleteExerciseNote,
    deleteQuarantinedExercise,
    deleteWorkoutHistoryEntry,
    doneBlocks,
    duplicateAdminExercise,
    duplicateTeacherLinks,
    duplicateWorkout,
    duplicatingWorkoutName,
    editTeacher,
    editingAdminExercise,
    editingExerciseNotes,
    editingLoad,
    enterAssistedMode,
    enterDigit,
    exerciseDeleteConfirmation,
    exerciseEdit,
    exerciseFilterOptions,
    exerciseFilters,
    exerciseFormResetKey,
    exerciseLibraryNotice,
    exerciseLibraryView,
    exerciseMasterPin,
    exerciseMasterPinError,
    exerciseNoteDrafts,
    exerciseNotes,
    exerciseQuarantine,
    exerciseReferences,
    exerciseSearch,
    exerciseSortMode,
    exitSession,
    filteredPickerWorkouts,
    finishClosingWorkoutBuilder,
    focusPrescriptionStudent,
    hadCoffee,
    hadTea,
    hallSearch,
    handlePractitionerPinDialogKeyDown,
    highlightedHistoryId,
    historyDeleteBusy,
    historyDeleteConfirmation,
    historyDeleteStep,
    historyDeleteTriggerRef,
    historyNotice,
    historyStorage,
    isPractitionerTab,
    lastCompletedWorkout,
    lastXpReward,
    leavePinScreen,
    legacyExerciseDuplicates,
    levelXpTarget,
    loadDraft,
    loadEditButtons,
    loadHistoryForExercise,
    manageExerciseFilter,
    markPrescriptionEdited,
    masterAchievementCatalog,
    masterConsultation,
    masterPin,
    masterPinMessage,
    masterPinSubmitting,
    masterProfile,
    mountAdministrativePanel,
    movePrescriptionWorkout,
    newExercise,
    nextWorkoutLetter,
    noteKeyFor,
    openCompletedWorkoutRecord,
    openExerciseAdminTab,
    openExerciseEditor,
    openExerciseNote,
    openPractitionerPinDialog,
    openPractitionerRegistration,
    openTrackedWorkoutRecord,
    openWorkoutAdminTab,
    openWorkoutBuilder,
    pendingExercisePermanentDelete,
    pendingExerciseRemoval,
    pendingHistoryEntry,
    pendingPractitionerRemoval,
    pendingPrescriptionConfirmation,
    pendingRemovalStudent,
    pendingRemovalTrajectory,
    pendingTeacher,
    pendingTeacherAction,
    pendingWorkoutPermanentDelete,
    pendingWorkoutRemoval,
    persistExerciseNote,
    pin,
    pinDraft,
    pinEditDialog,
    pinEditErrors,
    pinEditFirstInput,
    pinEditingPractitioner,
    pinError,
    pinSubmitting,
    practitionerDeleteConfirmation,
    practitionerDraft,
    practitionerFormErrors,
    practitionerModalOpener,
    practitionerNameInput,
    practitionerRegistrationAccess,
    practitionerRemovalError,
    practitionerSaving,
    practitionerSearch,
    practitionerView,
    preferredExerciseLoad,
    prescribeCycles,
    prescriptionCancelRef,
    prescriptionConfirmationBusy,
    prescriptionConfirmationError,
    prescriptionNotice,
    prescriptionSearch,
    prescriptionSearchRef,
    prescriptionStudents,
    prescriptionSubmitRef,
    prescriptionTier,
    previewCloseRef,
    previewWorkout,
    profileCompletedCyclePlans,
    profileTab,
    progress,
    quarantinedAdminStudents,
    quarantinedTeachers,
    ranking,
    recentWorkouts,
    relevantPrescriptionConflicts,
    removeBlockExercise,
    removeWorkout,
    removeWorkoutBlock,
    removingPractitioner,
    requestPractitionerRemoval,
    requestTeacherAction,
    resetExerciseListView,
    resetTeacherDraft,
    restoreAdminExercise,
    restorePractitioner,
    restoreQuarantinedWorkout,
    reviewPractitionerRemoval,
    route,
    routedAdministrativeProfile,
    routedPractitionerProfile,
    saveAdminExerciseEdit,
    saveExerciseLoad,
    saveGrimoireWorkout,
    savePractitionerPin,
    saveTeacher,
    savingWorkout,
    screen,
    selectExerciseReplacement,
    selectPrescriptionStudent,
    selectedPickerWorkouts,
    setCyclePrescription,
    setDoneBlocks,
    setEditingAdminExercise,
    setEditingLoad,
    setExerciseDeleteConfirmation,
    setExerciseEdit,
    setExerciseLibraryView,
    setExerciseMasterPin,
    setExerciseMasterPinError,
    setExerciseNoteDrafts,
    setExerciseSearch,
    setExerciseSortMode,
    setHadCoffee,
    setHadTea,
    setHallSearch,
    setHighlightedHistoryId,
    setHistoryDeleteConfirmation,
    setHistoryDeleteStep,
    setHistoryNotice,
    setLoadDraft,
    setMasterVisual,
    setNewExercise,
    setPendingExercisePermanentDelete,
    setPendingExerciseRemoval,
    setPendingHistoryDelete,
    setPendingPractitionerRemoval,
    setPendingTeacherAction,
    setPendingWorkoutPermanentDelete,
    setPendingWorkoutRemoval,
    setPin,
    setPinDraft,
    setPinEditErrors,
    setPinError,
    setPractitionerDeleteConfirmation,
    setPractitionerDraft,
    setPractitionerRemovalError,
    setPractitionerSearch,
    setPractitionerView,
    setPrescriptionSearch,
    setPrescriptionTier,
    setPreviewWorkout,
    setProfileTab,
    setShowWorkoutCompletionConfirmation,
    setTeacherDeleteConfirmation,
    setTeacherDraft,
    setTeacherView,
    setTeachers,
    setWorkoutCreatorExitConfirmation,
    setWorkoutDeleteConfirmation,
    setWorkoutDraft,
    setWorkoutDraftInitial,
    setWorkoutQuarantineView,
    setWorkoutTierFilter,
    showNewPractitioner,
    showWorkoutCompletionConfirmation,
    sortedActiveStudents,
    specialAchievementProfiles,
    student,
    studentAvatarStage,
    studentCycle,
    studentMemoryId,
    studentSequence,
    studentWorkoutCount,
    studentWorkoutHistory,
    submitProfilePin,
    teacherActionBusy,
    teacherDeleteConfirmation,
    teacherDraft,
    teacherNameRef,
    teacherView,
    teachers,
    toggleExerciseFilter,
    togglePractitioner,
    togglePrescriptionWorkout,
    toggleTeacherPractitioner,
    totalCycleWorkouts,
    totalWorkouts,
    totalXp,
    trackingDashboards,
    trainerAuthorized,
    trainerStandalone,
    trainingLog,
    updateBlockExercise,
    updateExerciseEditName,
    updateWorkoutBlock,
    verifyExerciseMasterPin,
    visibleAdminExercises,
    visibleAdminStudents,
    visibleWorkoutLibrary,
    workoutArchiveSnapshots,
    workoutBuilderVisible,
    workoutCompletionSubmitting,
    workoutCreatorExitConfirmation,
    workoutCreatorStandalone,
    workoutDeleteConfirmation,
    workoutDraft,
    workoutEditLoading,
    workoutHistory,
    workoutInUse,
    workoutLibrary,
    workoutLibraryNotice,
    workoutQuarantine,
    workoutQuarantineView,
    workoutSaveAttempted,
    workoutSaveNotice,
    workoutTierFilter,
    xpProgress,
    xpView,
  } = ctx;


  return (
    <main className={`app-shell ${screen === "workout" && profileTab !== "training" ? "practitioner-neutral-shell" : ""}`}>
      <header className="topbar">
        <button className="brand" onClick={workoutCreatorStandalone ? closeWorkoutBuilder : exitSession} aria-label={workoutCreatorStandalone ? "Fechar criador de treino" : trainerStandalone ? "Fechar área do treinador" : "Voltar ao início"}>
          <img className="brand-logo" src="/terra-logo.png" alt="TERRA" />
        </button>
        {workoutCreatorStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeWorkoutBuilder}>Fechar criador</button>
        ) : trainerStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeTrainerArea}>Fechar aba</button>
        ) : screen !== "select" && (!route.accessRole || administrativeAuthPhase === "authenticated") ? (
          <button className="admin-link" onClick={exitSession}>Encerrar sessão</button>
        ) : null}
      </header>

      {assistedAccessActive&&screen!=="pin"&&<aside className="assisted-master-banner" role="status"><strong>Modo Mestre no perfil de {student.name}</strong><span>As ações seguem as mesmas permissões do perfil acessado.</span><button type="button" onClick={exitSession}>Sair do modo Mestre</button></aside>}

      {screen === "select" && !trainerStandalone && !workoutCreatorStandalone && (
        <section className="select-screen page-enter">
          <div className="eyebrow">RPG TERRA · ESTAÇÃO DE TREINO</div>
          <h1>Quem está cruzando os Portões da Força?</h1>
          <p className="lead">Escolha um perfil para entrar no RPG TERRA.</p>
          <label className="hall-search"><span>LOCALIZAR PERFIL</span><input type="search" value={hallSearch} onChange={event => setHallSearch(event.target.value)} placeholder="Digite um nome" /></label>
          <div className="student-grid">
            {sortedActiveStudents.map((item, index) => { const plan=normalizeCyclePlan(cyclePlans[item.name]); const sequence=sequenceLabel(plan.workoutIds.length); return (
              <button className={`student-card ${profileRole(item) !== "practitioner" ? "administrative-profile" : ""} ${"isTestData" in item && item.isTestData ? "test-profile" : ""}`} key={`${item.name}-${index}`} onClick={() => chooseStudent(item)}>
                {"isTestData" in item && item.isTestData && <span className="test-profile-badge">PERFIL DE TESTE</span>}
                {"avatarSrc" in item ? <span className="game-avatar card role-avatar"><img src={profileRole(item)==="counselor"?counselorAvatarPath(item.avatarSrc):item.avatarSrc} alt={`Avatar de ${item.roleLabel}`} onError={event=>{const fallback=profileRole(item)==="counselor"?DEFAULT_COUNSELOR_AVATAR:DEFAULT_MASTER_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar classId={item.classId} className={item.className} gender={item.avatarGender} level={item.level} context="hall" />}
                <span className={`student-footer ${profileRole(item) !== "practitioner" ? "administrative-footer" : ""}`}><span className="student-copy"><strong>{profileRole(item) === "guild-master" ? "RR" : profileRole(item) === "practitioner" ? practitionerFirstName(item.name) : item.name}</strong><small>{"roleLabel" in item ? item.roleLabel : item.className}</small></span>{profileRole(item) === "practitioner" && <span className="student-stats"><span className="card-sequence">TREINO {sequence}</span><span className="level">NÍVEL <b>{item.level}</b></span></span>}</span>
              </button>
            )})}
            {!sortedActiveStudents.length && <p className="hall-empty">Nenhum perfil encontrado.</p>}
          </div>
          <div className="station-note"><span>●</span> Estação disponível</div>
          {profileCompletedCyclePlans.length > 0 && <section className="completion-notices" aria-label="Notificações de tarefas concluídas"><div className="completion-heading"><p className="eyebrow">FEITOS RECENTES</p><h2>Tarefas concluídas</h2></div><div className="completion-balloon-list">{profileCompletedCyclePlans.map(([name,rawPlan]) => { const practitioner=adminStudents.find(item=>item.name===name); const plan=normalizeCyclePlan(rawPlan); return <article className="completion-balloon" key={name}>{practitioner && <GameAvatar className={practitioner.className} gender={practitioner.avatarGender} level={practitioner.level} size="tiny" />}<span className="completion-mark">✓</span><div><small>TAREFA CONCLUÍDA</small><strong>{name}</strong><p>{plan.totalCycles} ciclos {sequenceLabel(plan.workoutIds.length)} finalizados</p></div></article> })}</div></section>}
          <div className="home-summaries">
            <section className="loot-ranking"><div className="ranking-title"><div><p className="eyebrow">FREQUÊNCIA DO MÊS</p><h2>Dias treinados</h2></div><p>Zera no primeiro dia de cada mês.</p></div><div className="ranking-list">{ranking.map((item,index) => <div className={`ranking-row place-${index+1}`} key={item.name}><span className="rank-position">{index+1}</span><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="rank-name"><strong>{item.name}</strong><small>{item.className}</small></div><div className="loot-gems"><span>{Array.from({length:Math.min(item.points,8)}).map((_,pointIndex) => <i key={pointIndex}>◆</i>)}</span><b>{item.points}</b><small>dias</small></div></div>)}</div></section>
          </div>
        </section>
      )}

      {route.accessRole && administrativeAuthPhase === "loading" && <section className="access-loading page-enter" aria-live="polite"><p className="eyebrow">VERIFICANDO ACESSO</p><h1>Validando sessão…</h1></section>}

      {route.accessRole && administrativeAuthPhase === "denied" && <section className="access-denied page-enter" role="alert"><p className="eyebrow">ACESSO INVÁLIDO</p><h1>Perfil administrativo não encontrado</h1><p>O papel e o identificador do professor precisam corresponder a um perfil ativo.</p><button className="primary" onClick={() => window.location.assign(window.location.pathname)}>Voltar ao Hall</button></section>}

      {route.masterConsultation && administrativeAuthPhase === "authenticated" && masterConsultation.authorized && <MasterReadOnlyConsultation consultation={masterConsultation} records={allWorkoutHistory.filter(entry=>entry.studentId===masterConsultation.profile.id)} onReturn={()=>{if(window.opener)window.close();else window.location.assign(`${window.location.pathname}?papel=guild-master`);}} />}
      {route.masterConsultation && administrativeAuthPhase === "authenticated" && !masterConsultation.authorized && <section className="access-denied page-enter" role="alert"><p className="eyebrow">CONSULTA NÃO AUTORIZADA</p><h1>Abra novamente pelo Calendário do Mestre</h1><p>O vínculo temporário desta consulta expirou ou o destino não está mais disponível.</p><button className="primary" onClick={()=>window.location.assign(`${window.location.pathname}?papel=guild-master`)}>Voltar ao Acompanhamento</button></section>}

      {(screen === "pin"||assistedAccessInvalid) && ((!route.accessRole && route.practitioner) || (route.accessRole && administrativeAuthPhase === "pin")) && (
        <section className="pin-screen page-enter">
          <button className="back" onClick={leavePinScreen}>← Voltar</button>
          {"avatarSrc" in student && student.avatarSrc ? <span className="game-avatar small pin-role-avatar"><img src={student.role==="counselor"?counselorAvatarPath(student.avatarSrc):student.avatarSrc} alt={`Avatar de ${student.name}`} onError={event=>{const fallback=student.role==="counselor"?DEFAULT_COUNSELOR_AVATAR:DEFAULT_MASTER_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar className={student.className} gender={student.avatarGender} level={student.level} size="small" />}
          <p className="eyebrow">OLÁ, {student.name.toUpperCase()}</p>
          <h1>Digite seu PIN</h1>
          <PinFields value={pin} onChange={value=>{setPinError(false);setPin(numericPin(value));}} onSubmit={submitProfilePin} error={pinError} disabled={pinSubmitting} label="PIN do perfil" errorId="profile-pin-error" autoFocus />
          {pinError && <p className="pin-error" id="profile-pin-error">PIN incorreto. Tente novamente.</p>}
          <div className="keypad">
            {["1","2","3","4","5","6","7","8","9","", "0", "⌫"].map((key, i) =>
              key ? <button key={i} disabled={pinSubmitting} onClick={() => {if(key === "⌫"){setPinError(false);setPin(current => current.slice(0,-1));}else enterDigit(key);}}>{key}</button> : <span key={i} />
            )}
          </div>
          <small className="prototype-hint">Digite o PIN definido pelo treinador.</small>
          {assistedTargetProfile&&currentRole!=="guild-master"&&<section className="assisted-master-entry" aria-labelledby="assisted-master-title"><p id="assisted-master-title">Acesso do Mestre</p><PinFields value={masterPin} onChange={changeMasterPin} onSubmit={enterAssistedMode} error={masterPinMessage} disabled={masterPinSubmitting} variant="compact" label="PIN do Mestre" errorId="assisted-master-message"/><small id="assisted-master-help">Entrada reservada ao Mestre da Guilda.</small>{masterPinMessage&&<em id="assisted-master-message" role="alert">{masterPinMessage}</em>}</section>}
        </section>
      )}

      {screen === "workout" && !assistedAccessInvalid && (
        <section className="workout-screen page-enter">
          <aside className="character-panel">
            <GameAvatar classId={"classId" in student ? student.classId : undefined} className={student.className} gender={student.avatarGender} level={student.level} size="hero" context="profile" />
            <p className="eyebrow">PRATICANTE</p>
            <h2>{student.name}</h2>
            <p className="class-name">{student.className} · Nível {student.level}</p>
            <span className="avatar-evolution-chip">Avatar {studentAvatarStage}/{CURRENT_SEASON.avatarStageCount} · {studentAvatarStage < CURRENT_SEASON.avatarStageCount ? `próxima evolução no nível ${studentAvatarStage * CURRENT_SEASON.levelsPerAvatarStage + 1}` : "evolução máxima"}</span>
            <div className="xp-label"><span>Experiência</span><b>{xpView.isMaxLevel?`${totalXp.toLocaleString("pt-BR")} XP · ${xpView.maxLevelLabel}`:`${xpView.xp.toLocaleString("pt-BR")} / ${levelXpTarget?.toLocaleString("pt-BR")} XP · ${totalXp.toLocaleString("pt-BR")} XP total`}</b></div>
            {!xpView.isMaxLevel&&<div className="xp-bar"><span style={{width:`${xpProgress}%`}} /></div>}
            <div className="workout-counter"><span>Treinos realizados</span><strong>{totalWorkouts}</strong><small>{XP_REWARDS.workout.toLocaleString("pt-BR")} XP por treino</small></div>
            <PractitionerEarnedEmblems model={achievementShowcaseModel} onOpenGallery={achievementGalleryVisible?()=>setProfileTab("achievements"):undefined} />
          </aside>

          <div className={`quest-panel ${profileTab === "training" ? `workout-tier-view ${currentWorkoutTier}` : ""}`}>
            <nav className="profile-tabs" aria-label="Perfil do praticante">
              <button className={profileTab === "profile" ? "active" : ""} onClick={() => { setProfileTab("profile"); setHighlightedHistoryId(null); }}>Perfil</button>
              <button className={profileTab === "training" ? "active" : ""} onClick={() => setProfileTab("training")}>Treino de hoje</button>
              <button className={profileTab === "history" ? "active" : ""} onClick={() => { setProfileTab("history"); setHighlightedHistoryId(null); setHistoryNotice(""); }}>Registro de treinos</button>
              {achievementGalleryVisible && <button className={profileTab === "achievements" ? "active" : ""} onClick={() => { setProfileTab("achievements"); setHighlightedHistoryId(null); }}>Galeria de Conquistas</button>}
            </nav>
            {profileTab === "profile" ? (
              <div className="profile-home">
                <section className="cycle-progress">
                  <div className="next-workout-card"><div><p className="eyebrow">PRÓXIMO TREINO</p>{cycleProjection.nextWorkoutId?<><h2>{nextWorkoutLetter} — {currentWorkout.name}</h2><p>Posição {Math.min(studentCycle.completed.length+1,totalCycleWorkouts)} de {totalCycleWorkouts} na prescrição</p></>:<><h2>Prescrição concluída</h2><p>Não há outro treino disponível neste ciclo.</p></>}</div>{cycleProjection.nextWorkoutId&&<button type="button" className="primary" onClick={()=>setProfileTab("training")}>Iniciar próximo treino</button>}</div>
                  <div className="cycle-title"><div><p className="eyebrow">CICLO DE TREINO</p><h2>Sequência {studentSequence}</h2></div><strong>{prescriptionProgressLabel(studentCycle.completed.length,totalCycleWorkouts)}</strong></div>
                  <div className="cycle-grid" style={{"--cycle-count":studentWorkoutCount} as React.CSSProperties}>
                    <div className="cycle-grid-head"><span>Ordem</span>{workoutLetters.slice(0,studentWorkoutCount).map((_,index) => <b key={index}>{index+1}</b>)}</div>
                    {Array.from({length:studentCycle.totalCycles},(_,cycleIndex) => <div className="cycle-row" key={cycleIndex}><span>{cycleIndex+1}</span>{cycleProjection.items.slice(cycleIndex*studentWorkoutCount,(cycleIndex+1)*studentWorkoutCount).map((item:any,itemIndex:number) => {
                      const projectionIndex=cycleIndex*studentWorkoutCount+itemIndex;
                      if(item.kind==="completed")return <button type="button" className="complete" key={item.sessionId} onClick={() => openCompletedWorkoutRecord(item.completion, item.originalIndex)} aria-label={`Abrir registro do treino ${item.letter} concluído em ${new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")}`}><b>{item.letter}</b><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</small><em>↗</em></button>;
                      const label=item.selected?`Treino ${item.letter} escolhido como próximo`:`Escolher treino ${item.letter} como próximo`;
                      return canSelectProjectedWorkout?<button type="button" className={`cycle-future ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`} onClick={()=>chooseProjectedWorkout(item.workoutId)} aria-label={label} aria-current={item.selected?"step":undefined}><b>{item.letter}</b><small>{item.selected?"escolhido":"disponível"}</small></button>:<i className={`cycle-future ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`}><b>{item.letter}</b><small>{item.selected?"escolhido":"disponível"}</small></i>;
                    })}</div>)}
                  </div>
                  <p className="cycle-history-hint">Treinos futuros podem ser escolhidos livremente. Concluídos abrem o registro original da sessão.</p>
                </section>
                <PractitionerAnnualFrequency records={studentWorkoutHistory} practitionerName={student.name} showCalendar={false} />
                {currentRole!=="counselor"&&<LoadHistory key={studentMemoryId} records={studentWorkoutHistory} exerciseCatalog={adminExercises} scopeKey={studentMemoryId} onOpenRecord={recordId=>{setProfileTab("history");setHighlightedHistoryId(recordId);setHistoryNotice("Registro congelado aberto a partir do histórico de cargas.");}} />}
                <div className="profile-columns">
                  <TrainingCalendar entries={studentWorkoutHistory} />
                  <section className="recent-workouts"><div className="calendar-heading"><strong>Últimos treinos</strong><small>atividades recentes</small></div>{recentWorkouts.length ? recentWorkouts.map((entry,index) => {const completion=workoutHistoryCompletion(entry);return <button type="button" className="recent-workout-entry" key={`${entry.date}-${entry.workoutId}-${index}`} onClick={()=>{setPendingHistoryDelete(null);setProfileTab("history");setHighlightedHistoryId(entry.id);setHistoryNotice("Registro congelado aberto a partir dos últimos treinos.");}}><span>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}</span><div><strong>{entry.letter} · {entry.workoutName}</strong><small>{recentWorkoutStatus(entry,completion)} · +{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</small></div><em aria-hidden="true">↗</em></button>}) : <p className="empty-message">Nenhum treino registrado.</p>}</section>
                </div>
              </div>
            ) : profileTab === "achievements" ? (
              <PractitionerAchievementGallery model={achievementGalleryModel} />
            ) : profileTab === "history" ? (
              <PractitionerWorkoutHistory
                entries={studentWorkoutHistory}
                storage={historyStorage}
                notice={historyNotice}
                highlightedId={highlightedHistoryId}
                onDelete={(entry,button)=>{historyDeleteTriggerRef.current=button;setPendingHistoryDelete(entry.id);setHistoryDeleteStep("initial");setHistoryDeleteConfirmation("");setHistoryNotice("")}}
              />
            ) : (<>
            <div className="quest-heading">
              <div><p className="eyebrow">TREINO DO DIA · SEQUÊNCIA {studentSequence}</p><h1>Treino {nextWorkoutLetter} · {currentWorkout.name}</h1><p>Conclua cada bloco depois de executar todas as voltas.</p>{currentWorkoutArchived && <strong className="archived-model">MODELO ARQUIVADO · prescrição existente preservada</strong>}</div>
              <div className="progress-ring" role="progressbar" aria-label={`${completedBlocks} de ${currentBlocks.length} blocos concluídos`} aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks} style={{"--progress": `${progress * 3.6}deg`} as React.CSSProperties}><span>{progress}%</span></div>
            </div>
            {completionNotice && <p className="history-notice" role="alert">{completionNotice}</p>}
            <div className="workout-action-bar" role="region" aria-label="Progresso e finalização do treino"><div><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><span className="linear-progress" role="progressbar" aria-label="Progresso dos blocos" aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks}><i style={{width:`${progress}%`}} /></span></div><button className="primary" disabled={currentBlocks.length === 0} onClick={() => { setHadCoffee(false); setHadTea(false); setShowWorkoutCompletionConfirmation(true); }}>{blockCompletion.kind === "empty" ? "Encerrar ou abandonar" : <>Finalizar treino <b>+{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</b></>}</button></div>
            <div className="workout-block-list">
              {currentBlocks.map((block,blockIndex) => {
                const blockDone=doneBlocks.includes(block.id);
                const blockChanges=currentWorkoutChanges.filter(change => change.blockId === block.id);
                return <section className={`workout-block-card ${blockDone ? "block-done" : ""}`} aria-label={`${block.name}: ${blockDone?"bloco concluído":"bloco pendente"}`} key={block.id}>
                <header className="workout-block-header"><span className="block-code">{nextWorkoutLetter}{blockIndex+1}</span><div><small>BLOCO {blockIndex+1}</small><h3>{block.name}</h3><p>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</p>{blockDone&&<strong className="block-complete-status">Bloco concluído</strong>}</div><button type="button" className="block-complete-button" aria-pressed={blockDone} onClick={() => setDoneBlocks(blockDone ? doneBlocks.filter(id => id !== block.id) : [...new Set([...doneBlocks,block.id])])}>{blockDone ? "✓ Bloco concluído" : "Concluir bloco"}</button></header>
                <div className="block-exercises">{block.exercises.map((exercise,exerciseIndex) => {
                  const history=loadHistoryForExercise(exercise);
                  const loadHistoryStripId=`${block.id}:${exercise.id}`;
                  const current=preferredExerciseLoad(exercise);
                  const loadReference=current;
                  const loadParts=splitExerciseLoad(current || "0 kg");
                  const loadValidation=validateExerciseLoadNumber(loadDraft);
                  const canConfirmLoad=executionLoadSubmissionAllowed(loadDraft,loadValidation);
                  const exerciseNoteKeyValue=noteKeyFor(block.id,exercise.id);
                  const savedExerciseNote=exerciseNoteFor(exerciseNotes,exerciseNoteKeyValue);
                  const editingExerciseNote=editingExerciseNotes.includes(exerciseNoteKeyValue);
                  return <div className="block-exercise-row" key={exercise.id}>
                    <span className="exercise-order">{exerciseIndex+1}</span>
                    <div className="exercise-name"><strong>{exercise.name}</strong><small>{formatExercisePrescription(exercise)}</small><button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button></div>
                    <span className="load-editor">{editingLoad === exercise.id ? <form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmLoad) saveExerciseLoad(exercise,loadReference,loadHistoryStripId); }}><span className="load-number-field"><input autoFocus type="number" min="0" step="any" value={loadDraft} placeholder="Registrar carga" onChange={e => setLoadDraft(e.target.value)} aria-label={`Carga executada de ${exercise.name}`} /><b>{loadParts.reference || "kg"}</b></span>{!loadValidation.valid && loadDraft && <small className="field-error">{loadValidation.message}</small>}<span className="load-input-actions"><button type="button" className="secondary" onClick={() => { setEditingLoad(null); setLoadDraft(""); }}>Cancelar</button><button type="submit" disabled={!canConfirmLoad}>{loadDraft.trim() ? "Registrar para esta execução" : "Limpar nesta execução"}</button></span></form> : <span className="current-load"><small>CARGA EXECUTADA</small><b>{current || "Sem registro"}</b><button ref={node => { loadEditButtons.current[loadHistoryStripId] = node; }} title="Registrar a carga realmente utilizada nesta execução" onClick={() => { setEditingLoad(exercise.id); setLoadDraft(current ? splitExerciseLoad(current).number : ""); }}>{current ? "Alterar carga" : "Registrar carga"}</button></span>}
                      {history.length > 0 && <WorkoutLoadHistoryStrip exerciseId={loadHistoryStripId} exerciseName={exercise.name} history={history} />}
                    </span>
                    <aside className={`exercise-note ${savedExerciseNote ? "has-note" : ""}`}>
                      {editingExerciseNote ? <>
                        <label htmlFor={`exercise-note-${block.id}-${exercise.id}`}>Observação pessoal</label>
                        <textarea id={`exercise-note-${block.id}-${exercise.id}`} autoFocus maxLength={EXERCISE_NOTE_MAX_LENGTH} rows={3} value={exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote} onChange={event => setExerciseNoteDrafts(current => ({ ...current, [exerciseNoteKeyValue]: event.target.value }))} />
                        <small>{(exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote).length}/{EXERCISE_NOTE_MAX_LENGTH}</small>
                        <span><button type="button" className="secondary" onClick={() => closeExerciseNote(exerciseNoteKeyValue)}>Cancelar</button><button type="button" onClick={() => persistExerciseNote(exerciseNoteKeyValue)}>Salvar</button></span>
                      </> : savedExerciseNote ? <>
                        <small>OBSERVAÇÃO PESSOAL</small><p>{savedExerciseNote}</p><span><button type="button" className="secondary" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>Editar</button><button type="button" className="exercise-note-delete" onClick={() => deleteExerciseNote(exerciseNoteKeyValue)}>Apagar</button></span>
                      </> : <button type="button" className="exercise-note-add" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>+ Observação</button>}
                    </aside>
                  </div>
                })}</div>
                {blockChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blockIndex+1}`}>
                  {blockChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>EXERCÍCIO MODIFICADO PELO TREINADOR · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            </>)}
          </div>
        </section>
      )}

      {showWorkoutCompletionConfirmation && screen === "workout" && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !workoutCompletionSubmitting && !completedWorkoutSessions.current.has(currentWorkoutSession.executionId)) setShowWorkoutCompletionConfirmation(false); }}>
        <section className="library-exercise-modal library-exercise-confirm workout-completion-confirmation" role="dialog" aria-modal="true" aria-labelledby="workout-completion-title" onKeyDown={event => { if (event.key === "Escape" && !workoutCompletionSubmitting && !completedWorkoutSessions.current.has(currentWorkoutSession.executionId)) setShowWorkoutCompletionConfirmation(false); }}>
          {blockCompletion.kind === "empty" ? <>
            <h2 id="workout-completion-title">Nenhum bloco concluído</h2>
            <p>Este treino não pode ser concluído sem ao menos um bloco. Volte à execução ou abandone somente esta sessão.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus onClick={() => setShowWorkoutCompletionConfirmation(false)}>Voltar ao treino</button><button type="button" className="remove-confirm-button" onClick={() => { if (window.confirm("Abandonar esta sessão sem registrar treino, XP ou frequência?")) abandonWorkout(); }}>Abandonar treino</button></div>
          </> : <>
            <h2 id="workout-completion-title">{blockCompletion.kind === "partial" ? "Encerrar treino parcial?" : "Concluir treino?"}</h2>
            {blockCompletion.kind === "partial" && <div className="partial-completion-review"><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><dl><dt>Concluídos</dt><dd>{blockCompletion.completedBlocks.map(block => block.name).join(", ")}</dd><dt>Não concluídos</dt><dd>{blockCompletion.incompleteBlocks.map(block => block.name).join(", ")}</dd></dl><p>Somente os blocos concluídos contarão para métricas, cargas e conquistas de família. O treino continuará contando para 900 XP, frequência e avanço da prescrição.</p></div>}
            <p>Registro opcional. Marque o que acompanhou este treino.</p>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadCoffee} disabled={workoutCompletionSubmitting} onChange={event => setHadCoffee(event.target.checked)} /> Tomei caf&eacute;</label>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadTea} disabled={workoutCompletionSubmitting} onChange={event => setHadTea(event.target.checked)} /> Tomei ch&aacute;</label>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus={blockCompletion.kind === "partial"} disabled={workoutCompletionSubmitting} onClick={() => setShowWorkoutCompletionConfirmation(false)}>{blockCompletion.kind === "partial" ? "Voltar ao treino" : "Cancelar"}</button><button type="button" className="primary" autoFocus={blockCompletion.kind === "complete"} disabled={workoutCompletionSubmitting} onClick={() => void completeWorkout()}>{blockCompletion.kind === "partial" ? "Encerrar treino mesmo assim" : "Confirmar conclusão"}</button></div>
          </>}
        </section>
      </div>}

      {screen === "complete" && !assistedAccessInvalid && (
        <section className="complete-screen page-enter">
          <div className="complete-icon">✓</div>
          <p className="eyebrow">QUEST CONCLUÍDA</p>
          <h1>O trabalho foi feito.</h1>
          <p>{lastCompletedWorkout} foi concluído com sucesso.</p>
          <div className="reward"><small>RECOMPENSA</small><strong>+{lastXpReward.total.toLocaleString("pt-BR")} XP</strong><span>{lastXpReward.achievements>0?`Treino: +${lastXpReward.workout.toLocaleString("pt-BR")} XP · Conquistas: +${lastXpReward.achievements.toLocaleString("pt-BR")} XP`:`Treino concluído: +${lastXpReward.workout.toLocaleString("pt-BR")} XP`}</span></div>
          {completionPhase==="summary"&&<button className="primary" onClick={advanceWorkoutCompletion}>{completionAchievementItems.length>0?"Ver conquistas":isPractitionerTab?"Fechar treino":"Voltar \u00e0 sele\u00e7\u00e3o de personagens"}</button>}
        </section>
      )}

      {completionAchievementItems.length>0&&screen==="complete"&&completionPhase==="celebration"&&
        <AchievementNotificationDialog items={completionAchievementItems} completionXp={lastXpReward} busy={achievementNotificationBusy} onDefer={deferAchievementNotifications} onAcknowledge={confirmWorkoutAchievementCelebration} onOpenGallery={()=>confirmAchievementNotifications(true)}/>
      }
      {achievementNotificationItems.length>0&&screen!=="complete"&&currentRole==="practitioner"&&isPractitionerTab&&routedPractitionerProfile?.id===achievementGalleryProfile?.id&&
        <AchievementNotificationDialog items={achievementNotificationItems} busy={achievementNotificationBusy} onDefer={deferAchievementNotifications} onAcknowledge={()=>confirmAchievementNotifications(false)} onOpenGallery={()=>confirmAchievementNotifications(true)}/>
      }

      {pendingHistoryEntry && (
        <div className="modal-backdrop history-delete-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeHistoryDeleteModal(); }} onKeyDown={event=>{if(event.key==="Escape")closeHistoryDeleteModal()}}>
          <section className="history-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="history-delete-title">
            <p className="eyebrow">{historyDeleteStep === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "EXCLUSÃO PERMANENTE"}</p>
            <h2 id="history-delete-title">{historyDeleteStep === "initial" ? "Excluir este registro?" : "Confirme a exclusão definitiva"}</h2>
            <div className="history-delete-identity"><time dateTime={pendingHistoryEntry.date}>{new Date(`${pendingHistoryEntry.date}T12:00:00`).toLocaleDateString("pt-BR")}</time><strong>{pendingHistoryEntry.letter} · {pendingHistoryEntry.workoutName}</strong></div>
            <p>{historyDeleteStep === "initial" ? "O snapshot desta sessão será excluído permanentemente. XP, frequência, ciclo, próximo treino e cargas consolidadas seguem a regra atual e não serão recalculados." : "Esta ação não possui quarentena e não poderá ser desfeita. Digite excluir para liberar o botão final."}</p>
            {historyDeleteStep === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={historyDeleteConfirmation} onChange={event => setHistoryDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={historyDeleteBusy} onClick={closeHistoryDeleteModal}>Cancelar</button>{historyDeleteStep === "initial" ? <button type="button" className="primary" onClick={() => setHistoryDeleteStep("final")}>Continuar</button> : <button type="button" className="history-delete-confirm" disabled={historyDeleteBusy || !matchesPermanentDeleteConfirmation(historyDeleteConfirmation)} onClick={() => void deleteWorkoutHistoryEntry(pendingHistoryEntry)}>{historyDeleteBusy ? "Excluindo…" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
      )}

      {exerciseEdit && (
        <div className="modal-backdrop exercise-edit-backdrop" onClick={() => setExerciseEdit(null)}>
          <section className="exercise-edit-modal" role="dialog" aria-modal="true" aria-labelledby="exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição de exercício" onClick={() => setExerciseEdit(null)}>×</button>
            {exerciseEdit.step === "first-confirmation" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">↻</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 1ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Editar exercício?</h2></div></div>
              <div className="exercise-current-card"><small>EXERCÍCIO PRESCRITO</small><strong>{exerciseEdit.original.name}</strong><span>{formatExercisePrescription(exerciseEdit.original)}</span></div>
              <p className="exercise-edit-copy">Esta ação abre a troca somente para a prescrição atual de <b>{student.name}</b>. Todos os treinos já registrados continuam intactos.</p>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit(null)}>Cancelar</button><button type="button" className="primary" onClick={() => setExerciseEdit({...exerciseEdit,step:"master-pin"})}>Continuar com o Mestre</button></div>
            </> : exerciseEdit.step === "master-pin" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌾</span><div><p className="eyebrow">AUTORIZAÇÃO DO MESTRE</p><h2 id="exercise-edit-title">Digite o PIN do Mestre</h2></div></div>
              <p className="exercise-edit-copy">O praticante pode solicitar a adaptação, mas somente o Mestre pode liberar a alteração desta prescrição.</p>
              <label className="exercise-master-pin">PIN do Mestre<input autoFocus type="password" inputMode="numeric" maxLength={4} value={exerciseMasterPin} onChange={event => { setExerciseMasterPin(event.target.value.replace(/\D/g, "")); setExerciseMasterPinError(false); }} onKeyDown={event => { if (event.key === "Enter") verifyExerciseMasterPin(); }} /></label>
              {exerciseMasterPinError && <p className="field-error" role="alert">PIN do Mestre incorreto. Tente novamente.</p>}
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={exerciseMasterPin.length !== 4} onClick={verifyExerciseMasterPin}>Autorizar edição</button></div>
            </> : exerciseEdit.step === "selection" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌕</span><div><p className="eyebrow">ESCOLHA DO SUBSTITUTO</p><h2 id="exercise-edit-title">Buscar novo exercício</h2></div></div>
              <p className="exercise-edit-copy">Digite qualquer parte do nome. A lista será filtrada a cada letra.</p>
              <div className="exercise-replacement-form">
                <div className="builder-field"><span className="builder-field-label">Novo exercício</span><ExerciseAutocomplete autoFocus exercise={exerciseEdit.draft} catalog={adminExercises} onNameChange={updateExerciseEditName} onSelect={selectExerciseReplacement} /></div>
                <ExercisePrescriptionEditor exercise={exerciseEdit.draft} onChange={draft => setExerciseEdit({...exerciseEdit,draft})} />
              </div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={!exerciseEdit.draft.name.trim() || !validateExercisePrescription(exerciseEdit.draft).valid || normalizeExerciseSearch(exerciseEdit.draft.name) === normalizeExerciseSearch(exerciseEdit.original.name)} onClick={() => setExerciseEdit({...exerciseEdit,step:"final-confirmation"})}>Continuar</button></div>
            </> : <>
              <div className="exercise-edit-heading"><span aria-hidden="true">!</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 2ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Tem certeza?</h2></div></div>
              <div className="exercise-change-preview"><div><small>EXERCÍCIO ATUAL</small><strong>{exerciseEdit.original.name}</strong><span>{formatExercisePrescription(exerciseEdit.original)}</span></div><b aria-hidden="true">→</b><div><small>NOVO EXERCÍCIO</small><strong>{exerciseEdit.draft.name.trim()}</strong><span>{formatExercisePrescription(exerciseEdit.draft)}</span></div></div>
              <p className="exercise-edit-copy">Ao confirmar, o bloco será reaberto caso já esteja concluído. A mudança ficará registrada abaixo dele como uma alteração feita pelo treinador.</p>
              <div className="history-safety-note"><span aria-hidden="true">◇</span><div><strong>O histórico está protegido</strong><small>Sessões anteriores com {exerciseEdit.original.name} não serão alteradas.</small></div></div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"selection"})}>Voltar</button><button type="button" className="primary" onClick={confirmExerciseReplacement}>Sim, confirmar alteração</button></div>
            </>}
          </section>
        </div>
      )}

      {workoutEditLoading && <section className="workout-creator-page page-enter"><div className="workout-creator-content workout-creator-loading" role="status"><p className="eyebrow">CRIADOR DE TREINOS</p><h1>Carregando treino selecionado…</h1></div></section>}

      {workoutBuilderVisible && !workoutEditLoading && (!workoutCreatorStandalone || trainerAuthorized) && (
        <div className={workoutCreatorStandalone ? "workout-creator-page page-enter" : "modal-backdrop"} onClick={workoutCreatorStandalone ? undefined : closeWorkoutBuilder}>
          <section className={workoutCreatorStandalone ? "grimoire-modal workout-creator-content" : "grimoire-modal"} onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeWorkoutBuilder}>×</button>
            <div className="grimoire-title"><span aria-hidden="true">📖</span><div><p className="eyebrow">BIBLIOTECA DE TREINOS</p><h2>{workoutDraft.id ? "Editar treino" : duplicatingWorkoutName ? "Duplicar treino" : "Novo treino"}</h2>{duplicatingWorkoutName && <small className="duplicate-workout-source">Baseado em “{duplicatingWorkoutName}” · edite antes de salvar a nova cópia</small>}</div></div>
            <form className="grimoire-form" onSubmit={saveGrimoireWorkout}>
              <div className="grimoire-fields">
                <label>Nome do treino<input value={workoutDraft.name} onChange={e => setWorkoutDraft({...workoutDraft, name:e.target.value})} placeholder="Ex.: Força de Base" /></label>
                <label>Nível do treino<select value={workoutDraft.tier} onChange={e => setWorkoutDraft({...workoutDraft, tier:e.target.value as WorkoutTier})}>{workoutTiers.map(tier => <option value={tier.value} key={tier.value}>{tier.label}</option>)}</select></label>
              </div>
              <div className="block-builder-list">
                {workoutDraft.blocks.map((block,blockIndex) => <section className="block-builder-card" key={block.id}>
                  <header><span>{String(blockIndex+1).padStart(2,"0")}</span><label>Nome do bloco<input value={block.name} onChange={e => updateWorkoutBlock(block.id,{name:e.target.value})} placeholder={`Bloco ${blockIndex+1}`} /></label><label className="rounds-field">Voltas<input type="number" min="1" max="20" value={block.rounds} onChange={e => updateWorkoutBlock(block.id,{rounds:Number(e.target.value)})} /></label>{workoutDraft.blocks.length > 1 && <button type="button" className="remove-button" onClick={() => removeWorkoutBlock(block.id)}>Remover bloco</button>}</header>
                  <div className="builder-exercises">{block.exercises.map((exercise,index) => <div className="builder-exercise-row" key={exercise.id}><span>{index+1}</span><div className="builder-field"><span className="builder-field-label">Exercício</span><ExerciseAutocomplete exercise={exercise} catalog={adminExercises} onNameChange={(value) => { const exact=adminExercises.find(item => normalizeExerciseSearch(item.name) === normalizeExerciseSearch(value)); updateBlockExercise(block.id,exercise.id,exact ? prescriptionFieldsFromCatalog(exact,exercise) : {name:value,catalogExerciseId:undefined}); }} onSelect={(item) => updateBlockExercise(block.id,exercise.id,prescriptionFieldsFromCatalog(item,exercise))} /></div><ExercisePrescriptionEditor exercise={exercise} showValidation={workoutSaveAttempted} onChange={next => updateBlockExercise(block.id,exercise.id,next)} /><button type="button" className="remove-button" onClick={() => removeBlockExercise(block.id,exercise.id)}>Remover</button></div>)}</div>
                  <button type="button" className="add-exercise-button" onClick={() => addExerciseToBlock(block.id)}>+ Adicionar exercício ao bloco</button>
                </section>)}
              </div>
              <button type="button" className="add-block-button" onClick={addWorkoutBlock}>+ Adicionar novo bloco</button>
              {workoutSaveNotice && <p className="history-notice" role="status">{workoutSaveNotice}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closeWorkoutBuilder}>Voltar</button><button className="primary" type="submit" disabled={savingWorkout}>{savingWorkout ? "Salvando…" : workoutDraft.id ? "Salvar alterações" : duplicatingWorkoutName ? "Salvar cópia" : "Adicionar à biblioteca"}</button></div>
            </form>
          </section>
        </div>
      )}

      {showNewPractitioner && canManagePractitionerRegistration(practitionerRegistrationAccess) && (
        <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closePractitionerRegistration(); }}>
          <section className="practitioner-modal" role="dialog" aria-modal="true" aria-labelledby="practitioner-form-title">
            <button type="button" className="modal-close" aria-label="Fechar cadastro" disabled={practitionerSaving} onClick={closePractitionerRegistration}>×</button>
            <p className="eyebrow">GESTÃO DE PERFIS</p>
            <h2 id="practitioner-form-title">{practitionerDraft.id ? "Editar praticante" : "Novo praticante"}</h2>
            <form className="practitioner-form" onSubmit={addStudent} noValidate>
              <div className="practitioner-form-grid"><div className="practitioner-form-data">
              <label>Nome completo *<input ref={practitionerNameInput} maxLength={120} value={practitionerDraft.name} onChange={e => setPractitionerDraft({...practitionerDraft,name:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.name)} />{practitionerFormErrors.name && <small className="field-error">{practitionerFormErrors.name}</small>}</label>
              <label>Data de nascimento *<input type="date" max={civilToday()} value={practitionerDraft.birthDate} onClick={event=>event.currentTarget.showPicker?.()} onChange={e => setPractitionerDraft({...practitionerDraft,birthDate:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.birthDate)} />{practitionerFormErrors.birthDate && <small className="field-error">{practitionerFormErrors.birthDate}</small>}</label>
              <label>PIN *<input inputMode="numeric" autoComplete="off" maxLength={4} value={practitionerDraft.pin} onChange={e => setPractitionerDraft({...practitionerDraft,pin:e.target.value.replace(/\D/g,"").slice(0,4)})} aria-invalid={Boolean(practitionerFormErrors.pin)} />{practitionerFormErrors.pin && <small className="field-error">{practitionerFormErrors.pin}</small>}</label>
              <label>Conselheiro vinculado<select value={practitionerDraft.counselorId} onChange={e => setPractitionerDraft({...practitionerDraft,counselorId:e.target.value})}><option value="">Sem vínculo</option>{validCounselors(teachers).map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select>{practitionerFormErrors.counselorId && <small className="field-error">{practitionerFormErrors.counselorId}</small>}</label>
              </div><div className="practitioner-form-identity">
              <label>Classe *<select value={practitionerDraft.className} onChange={e=>setPractitionerDraft({...practitionerDraft,className:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.className)}>{trainingClasses.map(className=>{const option=resolveAvatarClass(className)!;const incompatible=practitionerDraft.avatarGender==="male"&&!option.genders.includes("male");return <option key={option.id} value={className} disabled={incompatible}>{className}{incompatible ? " — somente feminino" : ""}</option>})}</select>{practitionerFormErrors.className && <small className="field-error">{practitionerFormErrors.className}</small>}</label>
              <fieldset className="avatar-choice"><legend>Gênero *</legend>{(["female","male"] as const).map(gender => {const incompatible=!resolveAvatarClass(practitionerDraft.className)?.genders.includes(gender);return <button type="button" key={gender} disabled={incompatible} title={incompatible ? "Cunhã está disponível somente com o gênero feminino." : undefined} className={practitionerDraft.avatarGender === gender ? "selected" : ""} aria-pressed={practitionerDraft.avatarGender === gender} onClick={() => setPractitionerDraft({...practitionerDraft,avatarGender:gender})}><span className="avatar-choice-visual"><GameAvatar className={practitionerDraft.className} gender={gender} level={practitionerDraft.id ? adminStudents.find(item=>item.id===practitionerDraft.id)?.level : 1} size="small" /></span><span className="avatar-choice-copy"><strong>{gender === "female" ? "Feminino" : "Masculino"}</strong><small>{incompatible ? "Indisponível para esta classe" : practitionerDraft.className}</small></span></button>})}</fieldset>
              {practitionerFormErrors.avatarGender && <p className="field-error" role="alert">{practitionerFormErrors.avatarGender}</p>}
              </div></div>
              {!practitionerDraft.id && <p className="practitioner-initial-state">Início: Aprendiz · nível 1 · 0 XP · PIN 0000</p>}
              {practitionerFormErrors.form && <p className="history-notice" role="alert">{practitionerFormErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" disabled={practitionerSaving} onClick={closePractitionerRegistration}>Cancelar</button><button className="primary" type="submit" disabled={practitionerSaving}>{practitionerSaving ? "Salvando…" : "Salvar praticante"}</button></div>
            </form>
          </section>
        </div>
      )}

      {pinEditingPractitioner && canManagePractitionerRegistration(practitionerRegistrationAccess) && (
        <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closePractitionerPinDialog(); }}>
          <section ref={pinEditDialog} className="practitioner-pin-modal" role="dialog" aria-modal="true" aria-labelledby="pin-edit-title" onKeyDown={handlePractitionerPinDialogKeyDown}>
            <button type="button" className="modal-close" aria-label="Fechar edição do PIN" onClick={closePractitionerPinDialog}>×</button>
            <p className="eyebrow">GESTÃO DE PERFIS</p><h2 id="pin-edit-title">Editar PIN</h2>
            <p>Praticante: <strong>{pinEditingPractitioner.name}</strong></p>
            <form onSubmit={savePractitionerPin} noValidate>
              <label htmlFor="pin-edit-new">NOVO PIN</label><input ref={pinEditFirstInput} id="pin-edit-new" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.pin} onChange={event => { setPinDraft({...pinDraft,pin:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.pin)} aria-describedby={pinEditErrors.pin ? "pin-edit-new-error" : undefined} />
              {pinEditErrors.pin && <small className="field-error" id="pin-edit-new-error" role="alert">{pinEditErrors.pin}</small>}
              <label htmlFor="pin-edit-confirmation">CONFIRMAR NOVO PIN</label><input id="pin-edit-confirmation" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.confirmation} onChange={event => { setPinDraft({...pinDraft,confirmation:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.confirmation)} aria-describedby={pinEditErrors.confirmation ? "pin-edit-confirmation-error" : undefined} />
              {pinEditErrors.confirmation && <small className="field-error" id="pin-edit-confirmation-error" role="alert">{pinEditErrors.confirmation}</small>}
              {pinEditErrors.form && <p className="field-error" role="alert">{pinEditErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closePractitionerPinDialog}>CANCELAR</button><button type="submit" className="primary">CONFIRMAR</button></div>
            </form>
          </section>
        </div>
      )}

      {workoutCreatorExitConfirmation && (
        <div className="modal-backdrop">
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="discard-workout-title">
            <h2 id="discard-workout-title">Descartar alterações não salvas?</h2>
            <p>O treino ainda não foi salvo. Cancelar mantém todos os dados preenchidos.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setWorkoutCreatorExitConfirmation(false)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={() => { setWorkoutDraftInitial(JSON.stringify(workoutDraft)); finishClosingWorkoutBuilder(); }}>Descartar e sair</button></div>
          </section>
        </div>
      )}

      {pendingPrescriptionConfirmation && (
        <div className="modal-backdrop prescription-confirmation-backdrop" onMouseDown={event => closeOnDirectBackdrop(event, closePrescriptionConfirmation)}>
          <section className="prescription-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="prescription-confirmation-title">
            <button type="button" className="modal-close" aria-label="Fechar confirmação de prescrição" disabled={prescriptionConfirmationBusy} onClick={closePrescriptionConfirmation}>×</button>
            <p className="eyebrow">CONFIRMAR PRESCRIÇÃO</p>
            <h2 id="prescription-confirmation-title">Revisar sequência</h2>
            <p>Você está prestes a prescrever esta sequência para <strong>{pendingPrescriptionConfirmation.studentName}</strong>.</p>
            <p className="prescription-final-line"><strong>{pendingPrescriptionConfirmation.studentName} · {sequenceLabel(pendingPrescriptionConfirmation.workoutIds.length)} · {pendingPrescriptionConfirmation.totalCycles} ciclos · {pendingPrescriptionConfirmation.totalCycles * pendingPrescriptionConfirmation.workoutIds.length} sessões</strong></p>
            {cyclePlans[pendingPrescriptionConfirmation.studentName] && (() => { const previous=normalizeCyclePlan(cyclePlans[pendingPrescriptionConfirmation.studentName]); const total=previous.totalCycles*previous.workoutIds.length; return previous.completed.length < total ? <p className="prescription-replacement-warning" role="alert">Esta prescrição substituirá a sequência ativa. Progresso atual: {previous.completed.length} de {total} sessões. O histórico já realizado permanece preservado.</p> : null; })()}
            <div className="prescription-confirmation-summary"><span><small>QUANTIDADE</small><strong>{prescriptionCountLabel(pendingPrescriptionConfirmation.workoutIds.length)}</strong></span><span><small>CICLOS</small><strong>{pendingPrescriptionConfirmation.totalCycles}</strong></span></div>
            <div className="prescription-confirmation-list" aria-label="Treinos na ordem da prescrição"><small>NESTA ORDEM</small><ol>{pendingPrescriptionConfirmation.workouts.map((workout,index) => <li key={`${workout.id}-${index}`}><b>{index+1}</b><span>{workout.name}</span></li>)}</ol></div>
            <p className="prescription-confirmation-warning">Confirme se estes são os treinos e a ordem correta.</p>
            {prescriptionConfirmationError && <p className="history-notice" role="alert">{prescriptionConfirmationError}</p>}
            <div className="prescription-confirmation-actions"><button ref={prescriptionCancelRef} type="button" className="secondary" disabled={prescriptionConfirmationBusy} onClick={closePrescriptionConfirmation}>Cancelar</button><button type="button" className="primary" disabled={prescriptionConfirmationBusy} onClick={confirmCyclePrescription}>{prescriptionConfirmationBusy ? "Prescrevendo…" : "Confirmar prescrição"}</button></div>
          </section>
        </div>
      )}

      {!route.masterConsultation && !workoutCreatorStandalone && mountAdministrativePanel && (
        <div className={trainerStandalone ? "trainer-page-shell page-enter" : "modal-backdrop"} onClick={trainerStandalone ? undefined : closeTrainerArea}>
          <section className={`admin-modal role-${currentRole} ${trainerStandalone ? "trainer-page" : ""}`} onClick={e => e.stopPropagation()}>
            {!trainerStandalone && <button className="modal-close" onClick={closeTrainerArea}>×</button>}
            <p className="eyebrow">MODO TREINADOR</p>
            <h2>Painel do treinador</h2>
            {currentRole==="guild-master"&&<TeamAvatarSelector role="guild-master" title="Avatar do Mestre" currentPath={masterProfile.avatarSrc} onConfirm={(_,id)=>{const choice=chooseMasterAvatar(id);if(choice)setMasterVisual(choice);}}/>}
            {currentRole==="counselor"&&routedAdministrativeProfile&&<TeamAvatarSelector role="counselor" title="Meu avatar de Conselheiro" currentPath={counselorAvatarPath(routedAdministrativeProfile.avatarSrc)} onConfirm={(path)=>setTeachers(current=>updateCounselorAvatar(current,routedAdministrativeProfile.id,path,"counselor",route.accessProfileId))}/>}
            <nav className="admin-tabs" aria-label="Abas administrativas">
              {allowedTrainerTab(currentRole,"exercises") && <button className={adminTab === "exercises" ? "active" : ""} onClick={openExerciseAdminTab}>Exercícios <b>{adminExercises.length}</b></button>}
              {allowedTrainerTab(currentRole,"workouts") && <button className={adminTab === "workouts" ? "active" : ""} onClick={openWorkoutAdminTab}>Treinos <b>{workoutLibrary.length}</b></button>}
              {allowedTrainerTab(currentRole,"tracking") && <button className={adminTab === "tracking" ? "active" : ""} onClick={() => changeTrainerTab("tracking")}>Acompanhamento <b>{trackingDashboards.length}</b></button>}
              {allowedTrainerTab(currentRole,"teachers") && <button className={adminTab === "teachers" ? "active" : ""} onClick={() => changeTrainerTab("teachers")}>Professores <b>{activeTeachers.length}</b></button>}
              {allowedTrainerTab(currentRole,"practitioners") && <button className={adminTab === "practitioners" ? "active" : ""} onClick={() => changeTrainerTab("practitioners")}>Praticantes <b>{currentAdminStudents.length}</b></button>}
              {allowedTrainerTab(currentRole,"achievements") && <button className={adminTab === "achievements" ? "active" : ""} onClick={() => changeTrainerTab("achievements")}>Biblioteca de Conquistas <b>{masterAchievementCatalog.definitions.length}</b></button>}
              {allowedTrainerTab(currentRole,"avatars") && <button className={adminTab === "avatars" ? "active" : ""} onClick={() => changeTrainerTab("avatars")}>Avatares <b>{AVATAR_SEASON.totalAvatars}</b></button>}
              {allowedTrainerTab(currentRole,"security") && <button className={adminTab === "security" ? "active" : ""} onClick={() => changeTrainerTab("security")}>Segurança dos Dados</button>}
            </nav>

            {adminTab === "achievements" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"achievements:manage") && <MasterAchievementLibrary role={currentRole} catalog={masterAchievementCatalog} onChange={changeMasterAchievementCatalog} specialAccess={{role:currentRole,hasManagementPermission:can(currentRole,"achievements:manage"),authenticated:administrativeAuthPhase==="authenticated",panelAuthorized:mountAdministrativePanel&&adminTab==="achievements"}} controlledProfiles={specialAchievementProfiles} onXpProfilesChanged={()=>emitStoredState("rpg-terra-practitioners")} />}
            {adminTab === "tracking" && <PractitionerTracking
              authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"tracking:view")}
              items={trackingDashboards}
              evaluationDate={localIsoDate()}
              onOpenProfile={chooseStudent}
              onOpenRecord={openTrackedWorkoutRecord}
              records={allWorkoutHistory}
              profiles={adminStudents}
              teachers={teachers}
              exerciseCatalog={adminExercises}
            />}

            {adminTab === "exercises" && (
              <div className="admin-workspace">
                <form className="admin-form" onSubmit={addExercise}>
                  <div><p className="eyebrow">BIBLIOTECA</p><h3>Cadastrar exercício</h3></div>
                  <label>Nome *<input value={newExercise.name} onChange={e=>setNewExercise({...newExercise,name:e.target.value})} placeholder="Ex.: Goblet squat" /></label>
                  <label>Lateralidade *<select aria-label="Exercício unilateral ou bilateral" value={newExercise.laterality} onChange={e=>setNewExercise({...newExercise,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
                  <label>Tipo de medida *<select value={newExercise.measureType} onChange={e=>setNewExercise({...newExercise,measureType:e.target.value as ExerciseMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
                  <details className="exercise-optional-fields" key={exerciseFormResetKey}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">{(["equipment","movementPattern","category"] as SingleExerciseFilterType[]).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={newExercise[exerciseFilterField(type)]||""} onChange={e=>setNewExercise({...newExercise,[exerciseFilterField(type)]:e.target.value})}><option value="">Sem classificação</option>{exerciseFilterOptions[type].filter(option=>!option.archived).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>)}<label className="checkbox-field"><input type="checkbox" checked={newExercise.isTestData===true} onChange={e=>setNewExercise({...newExercise,isTestData:e.target.checked})} />Dado de teste</label><label>Instrução <small>{String(newExercise.instruction||"").length}/{EXERCISE_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCISE_INSTRUCTION_LIMIT} value={newExercise.instruction||""} onChange={e=>setNewExercise({...newExercise,instruction:e.target.value})} /></label></div></details>
                  <AchievementFamilyChoice key={exerciseFormResetKey} selectedIds={newExercise.achievementFamilyIds||[]} options={exerciseFilterOptions.achievementFamily} onChange={ids=>setNewExercise({...newExercise,achievementFamilyIds:ids})} />
                  <button className="primary" type="submit">Salvar</button>
                </form>
                <div className="admin-list exercise-library-list">
                  {exerciseLibraryNotice&&<p className="history-notice" role="status">{exerciseLibraryNotice}</p>}{legacyExerciseDuplicates.length>0&&<p className="history-notice">Duplicidades legadas preservadas: {legacyExerciseDuplicates.map(group=>group.map((item:AdminExercise)=>item.name).join(" / ")).join(", ")}.</p>}
                  <div className="exercise-library-nav"><button type="button" className={exerciseLibraryView==="active"?"active":""} onClick={()=>setExerciseLibraryView("active")}>Biblioteca ({adminExercises.length})</button><button type="button" className={exerciseLibraryView==="quarantine"?"active":""} onClick={()=>setExerciseLibraryView("quarantine")}>Quarentena ({exerciseQuarantine.length})</button><button type="button" className={exerciseLibraryView==="filters"?"active":""} onClick={()=>setExerciseLibraryView("filters")}>Gerenciar filtros</button></div>
                  {exerciseLibraryView==="active"&&<><div className="exercise-list-toolbar"><div><strong>Biblioteca de exercícios</strong><small>{visibleAdminExercises.length} resultado(s)</small></div><label>Busca<input value={exerciseSearch} onChange={e=>setExerciseSearch(e.target.value)} placeholder="Buscar por nome" /></label><label>Organizar<select value={exerciseSortMode} onChange={e=>setExerciseSortMode(e.target.value as any)}><option value="alphabetical">Ordem alfabética</option><option value="category">Por categoria</option></select></label><button type="button" className="secondary" onClick={resetExerciseListView}>Limpar filtros</button></div><div className="exercise-filter-groups">{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><fieldset key={type}><legend>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Família de conquista"}</legend>{exerciseFilterOptions[type].filter((o:any)=>!o.archived).map((o:any)=><label key={o.id}><input type="checkbox" checked={exerciseFilters[type].includes(o.id)} onChange={()=>toggleExerciseFilter(type,o.id)} />{o.label}</label>)}</fieldset>)}</div>{visibleAdminExercises.length?visibleAdminExercises.map((item,index)=><div className="admin-row exercise-admin-row" key={item.id}><span className="exercise-glyph">{String(index+1).padStart(2,"0")}</span><div><ExerciseListHeading exercise={item} families={exerciseFilterOptions.achievementFamily} showLaterality /><small>{item.measureType==="time"?"Tempo":item.measureType==="distance"?"Distância":"Repetições"}{item.instruction?" · com instrução":""}{(item.achievementFamilyIds||[]).length?` · ${(item.achievementFamilyIds||[]).map(id=>exerciseFilterOptions.achievementFamily.find(option=>option.id===id)?.label||id).join(", ")}`:""}</small></div><div className="exercise-row-actions"><button type="button" className="secondary" onClick={()=>setEditingAdminExercise({...item,laterality:exerciseLaterality(item)})}>Editar</button><button type="button" className="secondary" onClick={()=>duplicateAdminExercise(item)}>Duplicar</button><button type="button" className="remove-button" onClick={()=>setPendingExerciseRemoval(item)}>Remover</button></div></div>):<div className="exercise-filter-empty"><strong>Nenhum exercício com estes filtros</strong></div>}</>}
                  {exerciseLibraryView==="quarantine"&&<div className="exercise-quarantine-list">{exerciseQuarantine.length?exerciseQuarantine.map((entry:any)=><article key={entry.exercise.id}><div><small>EM QUARENTENA</small><ExerciseListHeading exercise={entry.exercise} families={exerciseFilterOptions.achievementFamily} /><span>ID preservado</span></div><button type="button" className="secondary" onClick={()=>restoreAdminExercise(entry.exercise.id)}>Restaurar</button><button type="button" className="remove-button" onClick={()=>{setPendingExercisePermanentDelete(entry.exercise.id);setExerciseDeleteConfirmation("")}}>Excluir definitivamente</button></article>):<div className="exercise-filter-empty"><strong>A quarentena está vazia</strong></div>}</div>}
                  {exerciseLibraryView==="filters"&&<div className="exercise-filter-manager"><p>As opções possuem IDs estáveis. Arquivadas permanecem nos exercícios existentes.</p>{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><section key={type}><header><strong>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Família de conquista"}</strong><button type="button" className="secondary" onClick={()=>manageExerciseFilter(type,"add")}>Adicionar opção</button></header>{exerciseFilterOptions[type].map((option:any)=><div key={option.id}><span>{option.label}{option.archived&&<em> ARQUIVADA</em>}</span><button type="button" onClick={()=>manageExerciseFilter(type,"rename",option)}>Renomear</button><button type="button" onClick={()=>manageExerciseFilter(type,option.archived?"restore":"archive",option)}>{option.archived?"Restaurar":"Arquivar"}</button><button type="button" className="remove-button" onClick={()=>manageExerciseFilter(type,"delete",option)}>Excluir</button></div>)}</section>)}</div>}
                </div>
              </div>
            )}

            {adminTab === "workouts" && (
              <div className="workouts-admin">
                {workoutLibraryNotice && <p className="history-notice" role="status">{workoutLibraryNotice}</p>}
                {completedCyclePlans.some(([name]) => prescriptionStudents.some(item => item.name === name)) && <div className="cycle-alert"><span aria-hidden="true">!</span><div><strong>Ciclos concluídos</strong><div className="cycle-alert-actions">{completedCyclePlans.filter(([name]) => prescriptionStudents.some(item => item.name === name)).map(([name]) => <button type="button" key={name} onClick={() => focusPrescriptionStudent(name)}>{name} aguarda nova prescrição</button>)}</div></div></div>}
                <form className="sequence-prescription" onSubmit={prescribeCycles}>
                  <div className="prescription-heading"><div><p className="eyebrow">PRESCRIÇÃO INDIVIDUAL</p><h3>Montar sequência de treinos</h3><small>Escolha de 1 a 4 treinos. A ordem selecionada define A, B, C e D.</small></div><div className="sequence-summary"><small>SEQUÊNCIA ATUAL</small><strong>{cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "—"}</strong></div></div>
                  {prescriptionStudents.length ? <><div className="prescription-fields"><label>Praticante<select value={cyclePrescription.student} onChange={e => selectPrescriptionStudent(e.target.value)}>{prescriptionStudents.map(item=><option key={item.name}>{item.name}</option>)}</select></label><label>Número de ciclos<input type="number" min="1" max="20" value={cyclePrescription.totalCycles} onChange={e=>{markPrescriptionEdited();setCyclePrescription({...cyclePrescription,totalCycles:Number(e.target.value)})}} /></label></div>
                  <div className="workout-picker">
                    <div className="list-heading"><strong>Selecione os treinos da sequência</strong><small>{cyclePrescription.workoutIds.length}/4 escolhidos</small></div>
                    <div className="prescription-picker-controls"><label>Buscar treino<input ref={prescriptionSearchRef} type="search" value={prescriptionSearch} onChange={event => setPrescriptionSearch(event.target.value)} placeholder="Buscar por nome" /></label><button type="button" className="secondary" disabled={!prescriptionSearch} onClick={() => setPrescriptionSearch("")}>Limpar busca</button><label>Nível<select value={prescriptionTier} onChange={event => setPrescriptionTier(event.target.value as WorkoutTier | "all")}><option value="all">Todos os níveis</option>{workoutTiers.map(tier => <option key={tier.value} value={tier.value}>{tier.label}</option>)}</select></label></div>
                    {selectedPickerWorkouts.length > 0 && <><h4 className="picker-group-heading">Selecionados na ordem A–D</h4><div className="workout-picker-grid">{selectedPickerWorkouts.map((workout, index) => <button type="button" className="selected" aria-pressed={true} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>{workoutLetters[index]}</span><div><strong title={workout.name}>{workout.name}</strong><small>{workoutTierMeta(normalizeWorkoutTier(workout.tier)).label} · {workout.blocks.length} blocos · {workout.blocks.reduce((sum, block) => sum + block.exercises.length, 0)} exercícios{currentPrescriptionPlan?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Selecionado</b></button>)}</div></>}
                    <h4 className="picker-group-heading">Outros treinos</h4>
                    {filteredPickerWorkouts.length ? <div className="workout-picker-grid">{filteredPickerWorkouts.map(workout => <button type="button" aria-pressed={false} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>+</span><div><strong title={workout.name}>{workout.name}</strong><small>{workoutTierMeta(normalizeWorkoutTier(workout.tier)).label} · {workout.blocks.length} blocos · {workout.blocks.reduce((sum, block) => sum + block.exercises.length, 0)} exercícios{currentPrescriptionPlan?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Adicionar</b></button>)}</div> : <p className="picker-empty" role="status">Nenhum treino encontrado para a busca e o nível selecionados.</p>}
                  </div>
                  {cyclePrescription.workoutIds.length > 0 && <div className="sequence-order"><small>ORDEM DA SEQUÊNCIA</small><div>{cyclePrescription.workoutIds.map((id,index) => { const workout=workoutLibrary.find(item=>item.id===id); return <span key={id}><b>{workoutLetters[index]}</b><em>{workout?.name || "Treino"}</em><i><button type="button" aria-label={`Mover ${workout?.name} para a esquerda`} disabled={index===0} onClick={()=>movePrescriptionWorkout(index,-1)}>←</button><button type="button" aria-label={`Mover ${workout?.name} para a direita`} disabled={index===cyclePrescription.workoutIds.length-1} onClick={()=>movePrescriptionWorkout(index,1)}>→</button></i></span> })}</div></div>}
                  <div className="prescription-actions"><p><strong>{cyclePrescription.student}</strong> · {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "Sem treinos"} · {cyclePrescription.totalCycles} ciclos × {cyclePrescription.workoutIds.length} treinos = <strong>{cyclePrescription.totalCycles*cyclePrescription.workoutIds.length} sessões</strong></p><button type="button" className="secondary" disabled={!cyclePrescription.workoutIds.length} onClick={clearPrescriptionSequence}>Limpar sequência</button><button ref={prescriptionSubmitRef} className="primary" type="submit" disabled={!cyclePrescription.student || cyclePrescription.workoutIds.length===0}>Prescrever sequência {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : ""}</button></div>
                  {prescriptionNotice && <div className="prescription-sync-confirmation" role="status" aria-live="polite"><span>✓</span><div><strong>Prescrição sincronizada</strong><small>{prescriptionNotice}</small></div></div>}</> : <div className="counselor-empty"><strong>{relevantPrescriptionConflicts ? "Praticantes indisponíveis por conflito de responsabilidade" : currentRole === "guild-master" ? "Nenhum praticante disponível para o Mestre" : "Nenhum praticante vinculado a este Conselheiro"}</strong><small>{currentRole === "guild-master" ? "Os praticantes vinculados a Conselheiros ativos permanecem disponíveis nas áreas de supervisão." : "O Mestre da Guilda precisa criar um vínculo antes que este Conselheiro possa prescrever treinos."} A Biblioteca geral permanece disponível abaixo.</small></div>}
                </form>
                <div className="section-toolbar prescription-section-title"><div><strong>Prescrições em andamento</strong><small>Progresso das sequências atuais</small></div></div><div className="student-cycle-list">{accessibleAdminStudents.map(item=>{ const rawPlan=cyclePlans[item.name]; if(!rawPlan) return null; const plan=normalizeCyclePlan(rawPlan); const count=plan.workoutIds.length; const total=plan.totalCycles*count; const nextIndex=plan.completed.length%count; const nextId=plan.workoutIds[nextIndex]; const nextTemplate=plan.workoutSnapshots?.[nextId] || workoutLibrary.find(workout=>workout.id===nextId) || workoutQuarantine.find(entry=>entry.workout.id===nextId)?.workout || workoutArchiveSnapshots[nextId]; const archived=!workoutLibrary.some(workout=>workout.id===nextId) && Boolean(nextTemplate); return <div key={item.name}><strong>{item.name} · {sequenceLabel(count)}</strong><span>{Math.min(plan.completed.length,total)} / {total} treinos</span><progress max={total} value={plan.completed.length} /><small>{plan.completed.length >= total ? "Ciclo concluído · prescrever novos treinos" : `Próximo: ${workoutLetters[nextIndex]} · ${nextTemplate?.name || "Treino"}${archived ? " · MODELO ARQUIVADO" : ""}`}</small></div>})}</div>
                <div className="section-toolbar"><div><strong>{workoutQuarantineView ? "Quarentena de treinos" : "Biblioteca de treinos"}</strong><small>{workoutQuarantineView ? "Restaure modelos ou exclua definitivamente os não essenciais" : "Crie modelos universais com blocos, voltas, exercícios e repetições"}</small></div><span className="workout-quarantine-toolbar">{currentRole === "guild-master" && <button type="button" className="secondary" onClick={() => setWorkoutQuarantineView(!workoutQuarantineView)}>{workoutQuarantineView ? "Voltar à Biblioteca" : `Quarentena (${workoutQuarantine.length})`}</button>}{!workoutQuarantineView && <button className="primary" onClick={() => openWorkoutBuilder()}>+ Novo treino</button>}</span></div>
                {workoutQuarantineView ? <div className="workout-quarantine-grid">{workoutQuarantine.length ? workoutQuarantine.map(entry => <article className="workout-quarantine-card" key={entry.workout.id}><header><div><small>ARQUIVADO EM {new Date(entry.archivedAt).toLocaleDateString("pt-BR")}</small><strong>{entry.workout.name}</strong></div><em className={`workout-tier-badge ${normalizeWorkoutTier(entry.workout.tier)}`}>{workoutTierMeta(normalizeWorkoutTier(entry.workout.tier)).label}</em></header><p>{entry.workout.blocks.length} blocos · {entry.workout.blocks.reduce((total,block)=>total+block.exercises.length,0)} exercícios · ID preservado</p>{entry.essential && <strong className="archived-model">TREINO ESSENCIAL · exclusão permanente protegida</strong>}<footer><button type="button" className="secondary" onClick={() => restoreQuarantinedWorkout(entry.workout.id)}>Restaurar treino</button><button type="button" className="remove-button" disabled={entry.essential} onClick={() => { setPendingWorkoutPermanentDelete(entry.workout.id); setWorkoutDeleteConfirmation(""); }}>Excluir permanentemente</button></footer></article>) : <div className="quarantine-empty"><strong>A quarentena está vazia</strong></div>}</div> : <>
                <div className="workout-tier-filter" role="group" aria-label="Filtrar biblioteca por nível do treino">
                  {workoutTiers.map(tier => {
                    const active = workoutTierFilter === tier.value;
                    const count = workoutLibrary.filter(workout => normalizeWorkoutTier(workout.tier) === tier.value).length;
                    return <button type="button" className={`${tier.value} ${active ? "active" : ""}`} aria-pressed={active} title={tier.description} key={tier.value} onClick={() => setWorkoutTierFilter(active ? "all" : tier.value)}><span><strong>{tier.label}</strong><small>{tier.description}</small></span><b>{count}</b></button>;
                  })}
                  <p>{workoutTierFilter === "all" ? "Todos os níveis estão visíveis." : `Exibindo somente treinos ${workoutTierMeta(workoutTierFilter).label}. Clique novamente no nível ativo para ver todos.`}</p>
                </div>
                {visibleWorkoutLibrary.length ? <div className="workout-library-grid">{visibleWorkoutLibrary.map((workout,index) => { const tier=normalizeWorkoutTier(workout.tier); const exerciseCount=workout.blocks.reduce((sum,block)=>sum+block.exercises.length,0); const inUse=workoutInUse(workout.id); return <article className={`tier-${tier}`} key={workout.id}><header><span>{String(index+1).padStart(2,"0")}</span><div><strong>{workout.name}</strong><small>Treino universal{inUse ? " · em prescrição" : ""}</small></div><em className={`workout-tier-badge ${tier}`}>{workoutTierMeta(tier).label}</em></header><div className="template-stats"><span><b>{workout.blocks.length}</b> blocos</span><span><b>{exerciseCount}</b> exercícios</span></div><div className="template-blocks">{workout.blocks.map((block,blockIndex)=><p key={block.id}><b>{blockIndex+1}</b><span>{block.name}</span><small>{block.rounds}× · {block.exercises.length} exercícios</small></p>)}</div><footer><button type="button" className="secondary workout-preview-button" aria-label={`Visualizar ${workout.name}`} onClick={()=>setPreviewWorkout(workout)}>Visualizar</button><button type="button" className="secondary" onClick={()=>openWorkoutBuilder(workout)}>Editar</button><button type="button" className="duplicate-workout-button" aria-label={`Duplicar ${workout.name}`} onClick={()=>duplicateWorkout(workout)}>Duplicar</button><button type="button" className="remove-button" title="Enviar treino para a quarentena" onClick={()=>removeWorkout(workout.id)}>Remover treino</button></footer></article> })}</div> : <div className="workout-tier-empty"><span>◇</span><strong>Nenhum treino neste nível</strong><small>Crie um novo treino ou escolha outro selo da biblioteca.</small></div>}</>}
              </div>
            )}

            {adminTab === "teachers" && currentRole === "guild-master" && (
              <div className="teacher-section">
                <header className="teacher-management-header"><div><p className="eyebrow">PROFESSORES DA GUILDA</p><h3>{teacherView === "active" ? "Professores ativos" : "Quarentena de professores"}</h3><small>{teacherView === "active" ? "Cadastre professores e administre seus vínculos." : "Perfis sem acesso, com histórico preservado e vínculos encerrados."}</small></div><div className="teacher-header-actions"><button type="button" className="secondary" onClick={() => { setTeacherView("active"); resetTeacherDraft(); }}>NOVO</button><button type="button" className={`quarantine-view-button ${teacherView === "quarantine" ? "active" : ""}`} onClick={() => setTeacherView(teacherView === "active" ? "quarantine" : "active")}>{teacherView === "active" ? <>▣ Quarentena <b>{quarantinedTeachers.length}</b></> : <>← Voltar aos professores</>}</button></div></header>
                {duplicateTeacherLinks.length > 0 && <p role="alert" className="teacher-link-warning">Vínculos duplicados legados: {duplicateTeacherLinks.map(item=>item.name).join(", ")}. Resolva editando um dos Conselheiros. A prescrição desses praticantes está suspensa até a correção.</p>}
                {teacherView === "active" ? <div className="teacher-management"><form className="admin-form teacher-form" onSubmit={saveTeacher}>
                  <div><p className="eyebrow">PROFESSORES DA GUILDA</p><h3>{teacherDraft.id ? "Editar professor" : "Cadastrar professor"}</h3><small>Todo perfil é criado com PIN inicial 0000.</small></div>
                  <label>Nome<input ref={teacherNameRef} value={teacherDraft.name} onChange={event => setTeacherDraft({...teacherDraft,name:event.target.value})} placeholder="Nome do professor" required /></label>
                  <label>Forma de apresentação<select value={teacherDraft.presentation} onChange={event => setTeacherDraft({...teacherDraft,presentation:event.target.value})}><option>Conselheiro</option><option>Conselheira</option></select></label>
                  <TeamAvatarSelector role="counselor" title="Avatar do Conselheiro" currentPath={counselorAvatarPath(teacherDraft.avatarSrc)} onConfirm={(path)=>setTeacherDraft({...teacherDraft,avatarSrc:path})}/>

                  <div className="form-actions">{teacherDraft.id && <button type="button" className="secondary" onClick={resetTeacherDraft}>Cancelar</button>}<button className="primary" type="submit">{teacherDraft.id ? "Salvar professor" : "Cadastrar professor"}</button></div>
                </form>
                <fieldset className="teacher-links"><legend>PRATICANTES VINCULADOS <span>{teacherDraft.practitionerIds.length ? teacherDraft.practitionerIds.length + (teacherDraft.practitionerIds.length === 1 ? " SELECIONADO" : " SELECIONADOS") : "Nenhum selecionado"}</span></legend><div className="teacher-card-grid">{adminStudents.filter(item => item.active && !item.quarantined).map(item => { const selected=teacherDraft.practitionerIds.includes(item.id); const other=activeCounselorsForPractitioner(teachers,item.id).filter((owner: TeacherProfile)=>owner.id!==teacherDraft.id); return <button type="button" key={item.id} className={"teacher-mini-card " + (selected ? "selected " : "") + (other.length ? "assigned" : "")} aria-pressed={selected} onClick={() => toggleTeacherPractitioner(item.id)}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><span><strong>{item.name}</strong><small>{item.className} · nível {item.level}</small>{other.length > 0 && <em>Com {other.map((owner: TeacherProfile)=>owner.name).join(" e ")}</em>}</span><b>{selected ? "✓" : "+"}</b></button> })}</div></fieldset>
                <div className="admin-list teacher-list"><div className="list-heading"><strong>Professores cadastrados</strong><small>Quarentena encerra vínculos sem apagar registros</small></div>{activeTeachers.length ? activeTeachers.map(teacher => <article className="teacher-row" key={teacher.id}><img src={counselorAvatarPath(teacher.avatarSrc)} alt="" /><div><strong>{teacher.name}</strong><small>{teacher.presentation}</small><span>{practitionerLinkLabel(teacher.practitionerIds.length)}</span></div><div><button type="button" className="secondary" onClick={() => editTeacher(teacher)}>Editar</button> <button type="button" className="remove-button" onClick={() => requestTeacherAction(teacher.id,"quarantine")}>Quarentena</button></div></article>) : <div className="quarantine-empty"><strong>Nenhum professor ativo</strong><small>Cadastre um novo professor ou restaure um perfil da quarentena.</small></div>}</div></div> : <div className="teacher-quarantine-list">{quarantinedTeachers.length ? quarantinedTeachers.map(teacher => <article className="teacher-quarantine-card" key={teacher.id}><img src={counselorAvatarPath(teacher.avatarSrc)} alt="" /><div><small>EM QUARENTENA{teacher.quarantinedAt ? ` DESDE ${new Date(teacher.quarantinedAt).toLocaleDateString("pt-BR")}` : ""}</small><strong>{teacher.name}</strong><span>{teacher.presentation} · {practitionerLinkLabel(teacher.practitionerIds.length,true)}</span></div><footer><button type="button" className="restore-practitioner-button" onClick={() => requestTeacherAction(teacher.id,"restore")}>Restaurar</button><button type="button" className="remove-button" onClick={() => requestTeacherAction(teacher.id,"permanent")}>Excluir definitivamente</button></footer></article>) : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum professor está aguardando decisão.</small></div>}</div>}
              </div>
            )}

            {adminTab === "practitioners" && (
              <div className="practitioner-management">
                <header className="practitioner-management-header">
                  <div><p className="eyebrow">GESTÃO DE PERFIS</p><h3>{practitionerView === "current" ? "Todos os praticantes" : "Quarentena"}</h3><small>{practitionerView === "current" ? `${currentAdminStudents.filter(({item}) => item.active).length} ativos · ${currentAdminStudents.filter(({item}) => !item.active).length} desativados` : "Perfis ocultos, com todos os dados preservados"}</small></div>
                  <div className="practitioner-header-actions">{practitionerView === "current" && canManagePractitionerRegistration(practitionerRegistrationAccess) && <button ref={practitionerModalOpener} type="button" className="primary" onClick={() => openPractitionerRegistration()}>+ Novo praticante</button>}<button type="button" className={`quarantine-view-button ${practitionerView === "quarantine" ? "active" : ""}`} onClick={() => setPractitionerView(practitionerView === "current" ? "quarantine" : "current")}>{practitionerView === "current" ? <><span aria-hidden="true">▣</span> Quarentena <b>{quarantinedAdminStudents.length}</b></> : <>← Voltar aos praticantes</>}</button></div>
                </header>
                {practitionerView === "current" ? <>
                  <div className="practitioner-search"><label htmlFor="practitioner-search-input">Buscar praticantes por nome</label><div><input id="practitioner-search-input" type="search" value={practitionerSearch} onChange={event => setPractitionerSearch(event.target.value)} placeholder="Digite um nome" />{practitionerSearch && <button type="button" className="secondary" onClick={() => setPractitionerSearch("")}>Limpar busca</button>}</div><small role="status">{practitionerSearch ? `${visibleAdminStudents.length} resultados de ${currentAdminStudents.length} perfis` : `${currentAdminStudents.length} perfis no total`}</small></div>
                  <div className="list-heading"><strong>Perfis cadastrados</strong><small>Remover envia para a quarentena</small></div>
                  {visibleAdminStudents.length ? visibleAdminStudents.map(({item,index}) => { const counselor=teachers.find(teacher=>teacher.practitionerIds.includes(item.id)); const age=practitionerAge(item.birthDate); return <article className={`management-row practitioner-detail-row ${item.active ? "" : "inactive"}`} key={item.id}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="practitioner-row-identity"><strong>{item.name}</strong><small>{item.birthDate ? `${formatCivilBirthDate(item.birthDate)} · ${age} anos` : "Nascimento: Não informada"}</small><small>{item.className} · Nível {item.level} · {(item.xpBalance || 0).toLocaleString("pt-BR")} XP · {counselor?.name || "Sem Conselheiro"}</small></div><div className="practitioner-row-meta"><span className="pin-readout"><small>PIN</small><b>{item.pin}</b></span><span className="status">{item.active ? "Ativo" : "Desativado"}</span></div><div className="practitioner-row-actions"><div className="practitioner-row-action-group"><button type="button" className="secondary" aria-label={`Editar dados de ${item.name}`} onClick={() => openPractitionerRegistration(item)}>Editar</button>{item.active && <button type="button" className="secondary" aria-label={`Editar PIN de ${item.name}`} onClick={event => openPractitionerPinDialog(item,event.currentTarget)}>Editar PIN</button>}<button type="button" className="secondary" aria-label={`${item.active ? "Desativar" : "Reativar"} ${item.name}`} onClick={() => togglePractitioner(index)}>{item.active ? "Desativar" : "Reativar"}</button></div><button type="button" className="remove-button" aria-label={`Remover praticante ${item.name}`} title="Enviar para a quarentena" onClick={() => requestPractitionerRemoval(index,"quarantine")}>Remover</button></div></article> }) : <div className="quarantine-empty"><span>◇</span><strong>{practitionerSearch ? "Nenhum praticante encontrado" : "Nenhum praticante cadastrado"}</strong>{practitionerSearch && <small>Revise o nome digitado ou limpe a busca.</small>}</div>}
                </> : <>
                  <div className="quarantine-explainer"><span aria-hidden="true">▣</span><div><strong>Área de proteção</strong><small>Os praticantes daqui não aparecem na seleção, no ranking nem nas prescrições. Restaure o perfil ou faça a exclusão definitiva.</small></div></div>
                  {quarantinedAdminStudents.length ? <div className="quarantine-list">{quarantinedAdminStudents.map(({item,index}) => { const workouts=(trainingLog[item.name] || []).length; const records=(workoutHistory[item.name] || []).length; return <article className="quarantine-card" key={`${item.name}-${index}`}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="quarantine-person"><span>EM QUARENTENA</span><strong>{item.name}</strong><small>{item.className} · Nível {item.level}</small></div><div className="quarantine-stats"><span><b>{workouts}</b> treinos</span><span><b>{(workouts*200).toLocaleString("pt-BR")}</b> XP</span><span><b>{records}</b> registros</span></div><div className="quarantine-actions"><button type="button" className="restore-practitioner-button" onClick={() => restorePractitioner(index)}>Restaurar perfil</button><button type="button" className="remove-button" aria-label={`Remover definitivamente ${item.name}`} onClick={() => requestPractitionerRemoval(index,"permanent")}>Remover definitivamente</button></div></article> })}</div> : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum perfil está aguardando decisão.</small></div>}
                </>}
              </div>
            )}

            {adminTab === "avatars" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"avatars:view") && <AvatarLibrary />}
            {adminTab === "security" && <><DataSecurityBackup authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")}/>{process.env.NODE_ENV==="development"&&<DemoPractitionerControl authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")} workouts={workoutLibrary} exerciseCatalog={adminExercises} catalog={masterAchievementCatalog}/>}</>}
          </section>
        </div>
      )}

      {pendingTeacherAction && pendingTeacher && (
        <div className="modal-backdrop" onClick={() => { if (!teacherActionBusy) setPendingTeacherAction(null); }}>
          <section className="library-exercise-modal library-exercise-confirm teacher-action-modal" role="alertdialog" aria-modal="true" aria-labelledby="teacher-action-title" onClick={event => event.stopPropagation()}>
            <p className="eyebrow">{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "REVISÃO DA QUARENTENA" : pendingTeacherAction.action === "restore" ? "RESTAURAR ACESSO" : pendingTeacherAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "AÇÃO IRREVERSÍVEL"}</p>
            <h2 id="teacher-action-title">{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? `Enviar ${pendingTeacher.name} para a quarentena?` : `Confirmar quarentena de ${pendingTeacher.name}?` : pendingTeacherAction.action === "restore" ? `Restaurar ${pendingTeacher.name}?` : pendingTeacherAction.step === "initial" ? `Excluir ${pendingTeacher.name} definitivamente?` : `Esta ação não poderá ser desfeita`}</h2>
            <div className="teacher-action-identity"><img src={counselorAvatarPath(pendingTeacher.avatarSrc)} alt="" /><div><strong>{pendingTeacher.name}</strong><small>{pendingTeacher.presentation}</small><span>{practitionerLinkLabel(pendingTeacher.practitionerIds.length)}</span></div></div>
            <p>{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? "Este perfil perderá o acesso imediatamente e sairá do Hall, mas poderá ser restaurado depois." : "Nome, apresentação, avatar, PIN e referências históricas serão preservados. Os vínculos serão encerrados." : pendingTeacherAction.action === "restore" ? "O cartão voltará ao Hall sem praticantes vinculados. Escolha os praticantes novamente após restaurar." : pendingTeacherAction.step === "initial" ? "A exclusão permanente só pode ser concluída aqui. Os vínculos do perfil serão eliminados, mas os históricos dos praticantes permanecerão intactos." : "O perfil e seu acesso não poderão ser restaurados. Históricos, treinos, prescrições, ciclos, cargas e frequência dos praticantes serão preservados."}</p>
            {pendingTeacherAction.action === "permanent" && pendingTeacherAction.step === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={teacherDeleteConfirmation} onChange={event => setTeacherDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={teacherActionBusy} onClick={() => { setPendingTeacherAction(null); setTeacherDeleteConfirmation(""); }}>Cancelar</button>{pendingTeacherAction.action === "restore" ? <button type="button" className="primary" disabled={teacherActionBusy} onClick={confirmTeacherAction}>{teacherActionBusy ? "Restaurando…" : "Confirmar restauração"}</button> : pendingTeacherAction.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingTeacherAction({...pendingTeacherAction,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" disabled={teacherActionBusy || (pendingTeacherAction.action === "permanent" && !matchesPermanentDeleteConfirmation(teacherDeleteConfirmation))} onClick={confirmTeacherAction}>{teacherActionBusy ? "Processando…" : pendingTeacherAction.action === "quarantine" ? "Enviar para a quarentena" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
      )}

      {pendingPractitionerRemoval && pendingRemovalStudent && pendingRemovalTrajectory && (
        <div className="modal-backdrop practitioner-removal-backdrop" onClick={() => { if (!removingPractitioner) setPendingPractitionerRemoval(null); }}>
          <section className={`practitioner-removal-modal ${pendingPractitionerRemoval.step === "trajectory" ? "trajectory-step" : "initial-step"}`} role="alertdialog" aria-modal="true" aria-labelledby="practitioner-removal-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação de remoção" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval(null)}>×</button>
            {pendingPractitionerRemoval.step === "initial" ? <>
              <div className={`practitioner-removal-icon ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine" : ""}`} aria-hidden="true">{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</div>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "CONFIRMAÇÃO DE QUARENTENA" : "PRIMEIRA CONFIRMAÇÃO DEFINITIVA"}</p>
              <h2 id="practitioner-removal-title">{pendingPractitionerRemoval.action === "quarantine" ? `Enviar ${pendingRemovalStudent.name} para a quarentena?` : `Excluir ${pendingRemovalStudent.name} definitivamente?`}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? <>O perfil sairá das áreas de alunos e ficará guardado em segurança. <strong>Nenhum dado será apagado.</strong></> : <>Você iniciou a exclusão permanente deste perfil. <strong>Nada será apagado nesta etapa.</strong></>}</p>
              <div className="practitioner-removal-safety"><span>◇</span><div><strong>Próximo passo: revisar a trajetória</strong><small>{pendingPractitionerRemoval.action === "quarantine" ? "Você verá o resumo antes de confirmar o envio para a quarentena." : "Você verá todos os dados antes da última confirmação definitiva."}</small></div></div>
              <div className="practitioner-removal-actions"><button type="button" className="secondary" onClick={() => setPendingPractitionerRemoval(null)}>Cancelar</button><button type="button" className="removal-review-button" onClick={reviewPractitionerRemoval}>{pendingPractitionerRemoval.action === "quarantine" ? "Sim, revisar quarentena" : "Sim, revisar exclusão"}</button></div>
            </> : <>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "REVISÃO ANTES DA QUARENTENA" : "SEGUNDA E ÚLTIMA CONFIRMAÇÃO"}</p>
              <h2 id="practitioner-removal-title">Trajetória de {pendingRemovalStudent.name}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? "Confira o resumo antes de ocultar o praticante e preservar sua trajetória na quarentena." : "Confira o resumo antes de apagar o praticante e toda a sua trajetória definitivamente."}</p>
              <div className="trajectory-identity"><GameAvatar className={pendingRemovalStudent.className} gender={pendingRemovalStudent.avatarGender} level={pendingRemovalStudent.level} size="small" /><div><span>{pendingRemovalStudent.quarantined ? "EM QUARENTENA" : pendingRemovalStudent.active ? "PRATICANTE ATIVO" : "PRATICANTE DESATIVADO"}</span><strong>{pendingRemovalStudent.name}</strong><small>{pendingRemovalStudent.className} · Nível {pendingRemovalStudent.level} · Avatar {avatarStageForLevel(pendingRemovalStudent.level)}/{avatarStages.length}</small>{pendingRemovalStudent.birthDate && <em>Nascimento: {new Date(`${pendingRemovalStudent.birthDate}T12:00:00`).toLocaleDateString("pt-BR")}</em>}</div></div>
              <div className="trajectory-summary-grid">
                <article><strong>{pendingRemovalTrajectory.workouts}</strong><small>treinos realizados</small></article>
                <article><strong>{pendingRemovalTrajectory.xp.toLocaleString("pt-BR")}</strong><small>XP acumulado</small></article>
                <article><strong>{pendingRemovalTrajectory.records}</strong><small>registros salvos</small></article>
                <article><strong>{pendingRemovalTrajectory.completedSessions}{pendingRemovalTrajectory.prescribedSessions ? `/${pendingRemovalTrajectory.prescribedSessions}` : ""}</strong><small>sessões do ciclo</small></article>
              </div>
              <div className="trajectory-period"><div><small>PRIMEIRO TREINO</small><strong>{pendingRemovalTrajectory.firstTraining ? new Date(`${pendingRemovalTrajectory.firstTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div><span>→</span><div><small>ÚLTIMO TREINO</small><strong>{pendingRemovalTrajectory.lastTraining ? new Date(`${pendingRemovalTrajectory.lastTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div></div>
              <div className={`practitioner-removal-warning ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine-preserve" : ""}`}><span>{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</span><p>{pendingPractitionerRemoval.action === "quarantine" ? <><strong>Todos os dados serão preservados.</strong> O perfil ficará oculto da seleção, do ranking e das prescrições, mas poderá ser restaurado pela Quarentena.</> : <><strong>Esta ação não poderá ser desfeita.</strong> O perfil e todos os seus dados associados serão apagados.</>}</p></div>
              {pendingPractitionerRemoval.action === "permanent" && <><label className="confirmation-word">Digite excluir para confirmar<input value={practitionerDeleteConfirmation} onChange={event=>{ setPractitionerDeleteConfirmation(event.target.value); setPractitionerRemovalError(""); }} /></label>{practitionerRemovalError && <p className="field-error" role="alert">{practitionerRemovalError}</p>}</>}
              <div className="practitioner-removal-actions"><button type="button" className="secondary" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval({...pendingPractitionerRemoval, step:"initial"})}>Voltar</button><button type="button" className={pendingPractitionerRemoval.action === "quarantine" ? "quarantine-practitioner-final" : "remove-practitioner-final"} disabled={removingPractitioner || (pendingPractitionerRemoval.action === "permanent" && !matchesPermanentDeleteConfirmation(practitionerDeleteConfirmation))} onClick={() => void confirmPractitionerRemoval()}>{removingPractitioner ? pendingPractitionerRemoval.action === "quarantine" ? "Enviando…" : "Removendo dados…" : pendingPractitionerRemoval.action === "quarantine" ? "Enviar para a quarentena" : "Remover definitivamente"}</button></div>
            </>}
          </section>
        </div>
      )}

      {pendingWorkoutRemoval && (() => { const workout=workoutLibrary.find(item=>item.id===pendingWorkoutRemoval.workoutId); return workout ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">{pendingWorkoutRemoval.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "SEGUNDA CONFIRMAÇÃO"}</p><h2>{pendingWorkoutRemoval.step === "initial" ? `Remover ${workout.name}?` : "Enviar treino para a quarentena?"}</h2><p>{pendingWorkoutRemoval.step === "initial" ? "O treino ainda não será alterado. Continue para revisar o destino." : "O modelo sairá da Biblioteca ativa, mas prescrições e históricos existentes serão preservados."}</p><div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingWorkoutRemoval(null)}>Cancelar</button>{pendingWorkoutRemoval.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingWorkoutRemoval({...pendingWorkoutRemoval,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" onClick={confirmWorkoutArchive}>Confirmar remoção</button>}</div></section></div> : null; })()}

      {pendingWorkoutPermanentDelete && (() => { const archived=workoutQuarantine.find(item=>item.workout.id===pendingWorkoutPermanentDelete); return archived ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">AÇÃO IRREVERSÍVEL</p><h2>Excluir {archived.workout.name} permanentemente?</h2><p>Somente este modelo será excluído. Prescrições e históricos existentes serão preservados.</p>{archived.essential ? <strong className="archived-model">Este treino é essencial e não pode ser excluído permanentemente.</strong> : <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={workoutDeleteConfirmation} onChange={event=>setWorkoutDeleteConfirmation(event.target.value)} /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => { setPendingWorkoutPermanentDelete(null); setWorkoutDeleteConfirmation(""); }}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={archived.essential || !matchesPermanentDeleteConfirmation(workoutDeleteConfirmation)} onClick={confirmPermanentWorkoutDelete}>Excluir permanentemente</button></div></section></div> : null; })()}

      {previewWorkout && (
        <div className="modal-backdrop workout-preview-backdrop" onClick={() => setPreviewWorkout(null)}>
          <section className="workout-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="workout-preview-title" onClick={event => event.stopPropagation()}>
            <button ref={previewCloseRef} type="button" className="modal-close" aria-label="Fechar visualização do treino" onClick={() => setPreviewWorkout(null)}>×</button>
            <p className="eyebrow">VISUALIZAÇÃO DO TREINO</p>
            <h2 id="workout-preview-title">{previewWorkout.name}</h2>
            <small className="workout-preview-summary">{workoutTierMeta(normalizeWorkoutTier(previewWorkout.tier)).label} · {previewWorkout.blocks.length} {previewWorkout.blocks.length === 1 ? "bloco" : "blocos"}</small>
            <div className="workout-preview-blocks">{previewWorkout.blocks.map((block, blockIndex) => (
              <article key={block.id}>
                <header><span>{String(blockIndex + 1).padStart(2, "0")}</span><div><strong>{block.name}</strong><small>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</small></div></header>
                <ol>{block.exercises.map(exercise => (
                  <li key={exercise.id}>
                    <strong>{exercise.name}</strong>
                    <dl>
                      <div><dt>Prescrição</dt><dd>{formatExercisePrescription(exercise) || "Não informado"}</dd></div>
                      <div><dt>Configuração</dt><dd>{exercisePrescriptionSummary(exercise)}</dd></div>
                    </dl>
                  </li>
                ))}</ol>
              </article>
            ))}</div>
          </section>
        </div>
      )}

      {editingAdminExercise && (
        <div className="modal-backdrop library-exercise-backdrop" onClick={() => setEditingAdminExercise(null)}>
          <section className="library-exercise-modal" role="dialog" aria-modal="true" aria-labelledby="library-exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição" onClick={() => setEditingAdminExercise(null)}>×</button>
            <p className="eyebrow">BIBLIOTECA DE EXERCÍCIOS</p>
            <h2 id="library-exercise-edit-title">Editar exercício</h2>
            <p className="library-exercise-note">A alteração vale para a biblioteca e para as próximas prescrições. Treinos já registrados permanecem como foram executados.</p>
            <form className="library-exercise-form" onSubmit={saveAdminExerciseEdit}>
              <label>Nome do exercício<input autoFocus value={editingAdminExercise.name} onChange={event => setEditingAdminExercise({...editingAdminExercise,name:event.target.value})} /></label>
              <label>Lateralidade<select value={exerciseLaterality(editingAdminExercise)} onChange={e=>setEditingAdminExercise({...editingAdminExercise,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
              <label>Tipo de medida<select value={editingAdminExercise.measureType||"repetitions"} onChange={e=>setEditingAdminExercise({...editingAdminExercise,measureType:e.target.value as ExerciseMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
              <details className="exercise-optional-fields" key={editingAdminExercise.id}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">
              {(["equipment","movementPattern","category"] as const).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={(editingAdminExercise as any)[`${type}Id`]||""} onChange={e=>setEditingAdminExercise({...editingAdminExercise,[`${type}Id`]:e.target.value})}><option value="">Sem classificação</option>{exerciseFilterOptions[type].filter((option:any)=>!option.archived||(editingAdminExercise as any)[`${type}Id`]===option.id).map((option:any)=><option key={option.id} value={option.id}>{option.label}{option.archived?" · ARQUIVADA":""}</option>)}</select></label>)}
              <label className="checkbox-field"><input type="checkbox" checked={editingAdminExercise.isTestData===true} onChange={e=>setEditingAdminExercise({...editingAdminExercise,isTestData:e.target.checked})} />Dado de teste</label>
              <label>Instrução <small>{String(editingAdminExercise.instruction||"").length}/{EXERCISE_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCISE_INSTRUCTION_LIMIT} value={editingAdminExercise.instruction||""} onChange={e=>setEditingAdminExercise({...editingAdminExercise,instruction:e.target.value})} /></label>
              </div></details>
              <AchievementFamilyChoice key={editingAdminExercise.id} selectedIds={editingAdminExercise.achievementFamilyIds||[]} options={exerciseFilterOptions.achievementFamily} onChange={ids=>setEditingAdminExercise({...editingAdminExercise,achievementFamilyIds:ids})} />
              <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setEditingAdminExercise(null)}>Cancelar</button><button type="submit" className="primary">Salvar alterações</button></div>
            </form>
          </section>
        </div>
      )}

      {pendingExerciseRemoval && (
        <div className="modal-backdrop library-exercise-backdrop" onClick={() => setPendingExerciseRemoval(null)}>
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="library-exercise-remove-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação" onClick={() => setPendingExerciseRemoval(null)}>×</button>
            <div className="library-confirm-icon" aria-hidden="true">!</div>
            <p className="eyebrow">CONFIRMAÇÃO NECESSÁRIA</p>
            <h2 id="library-exercise-remove-title">Enviar para a quarentena?</h2>
            <p><strong>{pendingExerciseRemoval.name}</strong> deixará de aparecer para novas montagens. ID, dados, cargas, treinos e históricos existentes serão preservados.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingExerciseRemoval(null)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={confirmExerciseRemoval}>Enviar para a quarentena</button></div>
          </section>
        </div>
      )}

      {pendingExercisePermanentDelete&&<div className="modal-backdrop library-exercise-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">AÇÃO IRREVERSÍVEL</p><h2>Excluir exercício definitivamente?</h2><p>{exerciseReferences(pendingExercisePermanentDelete).length?`Bloqueado: este exercício é usado em ${exerciseReferences(pendingExercisePermanentDelete).join(", ")}.`:"A exclusão só é permitida quando não existe nenhuma referência. Digite excluir para confirmar."}</p>{!exerciseReferences(pendingExercisePermanentDelete).length&&<label className="confirmation-word">Confirmação<input value={exerciseDeleteConfirmation} onChange={e=>setExerciseDeleteConfirmation(e.target.value)} placeholder="excluir" /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={()=>setPendingExercisePermanentDelete(null)}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={exerciseReferences(pendingExercisePermanentDelete).length>0||exerciseDeleteConfirmation.trim()!=="excluir"} onClick={deleteQuarantinedExercise}>Excluir definitivamente</button></div></section></div>}
    </main>
  );
}

export default function Home() {
  const [gate,setGate]=useState<"checking"|"ready"|"blocked"|"peer-locked">("checking"),[gateMessage,setGateMessage]=useState("");
  useEffect(()=>{
    let mounted=true;sharedRestorationTabCoordinator();
    const lock=()=>{if(mounted)setGate("peer-locked");};window.addEventListener("rpg-terra:restoration-lock",lock);
    void recoverPendingRestoration({storage:window.localStorage,sessionStorage:window.sessionStorage,indexedDB:window.indexedDB}).then(result=>{if(!mounted)return;if(result.status==="blocked")setGate("blocked");else{if(result.status==="completed")setGateMessage("Restauração concluída e verificada. Será necessário entrar novamente.");if(result.status==="rolled-back"||window.location.hash==="#restoration-rolled-back"){setGateMessage("A restauração não pôde ser concluída. O estado anterior foi recuperado.");history.replaceState(null,"",location.pathname+location.search);}setGate("ready");}}).catch(()=>mounted&&setGate("blocked"));
    return()=>{mounted=false;window.removeEventListener("rpg-terra:restoration-lock",lock);};
  },[]);
  if(gate==="checking")return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Verificando a integridade dos dados locais…</p></main>;
  if(gate==="blocked")return <main className="restoration-maintenance critical" role="alert"><h1>RPG TERRA bloqueado</h1><p>A recuperação automática não pôde ser concluída. O RPG TERRA foi bloqueado para evitar novas alterações.</p><p>Use o arquivo pré-restauração salvo para recuperação.</p></main>;
  if(gate==="peer-locked")return <main className="restoration-maintenance" role="alert"><h1>Manutenção local em andamento</h1><p>Outra aba está restaurando os dados. Feche esta aba e aguarde a conclusão.</p></main>;
  return <>{gateMessage&&<p className="restoration-gate-message" role="status">{gateMessage}</p>}<RPGTerraApplication/></>;
}
