// Professores (Conselheiros): rascunho do cadastro, vínculos com praticantes e quarentena/exclusão.
// Extraído de app/hooks/use-app-controller.tsx sem mudança de comportamento: os estados abaixo são
// criados na MESMA posição de antes (o controlador chama este hook onde eles ficavam), na mesma ordem,
// e as funções são as mesmas, com o mesmo texto.
import { useRef, useState } from "react";
import { COUNSELOR_AVATARS } from "../team-avatar-catalog.mjs";
import { activeCounselorsForPractitioner, addTeacherProfile, createTeacherProfile, permanentlyDeleteTeacher, quarantineTeacher, restoreTeacher, updateTeacherProfile } from "../teacher-profiles.mjs";
import type { AdminStudent, StoredStateUpdate, TeacherProfile } from "../../lib/types";
import { createId } from "../../lib/utils";

type TeacherManagementOptions = {
  teachers: TeacherProfile[];
  setTeachers: (update: StoredStateUpdate<TeacherProfile[]>) => void;
  adminStudents: AdminStudent[];
  currentRole: string;
  trainerAuthorized: boolean;
};

export function useTeacherManagement({ teachers, setTeachers, adminStudents, currentRole, trainerAuthorized }: TeacherManagementOptions) {
  const teacherNameRef = useRef<HTMLInputElement>(null);
  const [teacherDraft, setTeacherDraft] = useState<{id:string;name:string;presentation:string;avatarSrc:string;practitionerIds:string[]}>({ id: "", name: "", presentation: "Conselheira", avatarSrc: COUNSELOR_AVATARS[0].path, practitionerIds: [] as string[] });
  const [teacherView, setTeacherView] = useState<"active" | "quarantine">("active");
  const [pendingTeacherAction, setPendingTeacherAction] = useState<{ id: string; action: "quarantine" | "restore" | "permanent"; step: "initial" | "final" } | null>(null);
  const [teacherDeleteConfirmation, setTeacherDeleteConfirmation] = useState("");
  const [teacherActionBusy, setTeacherActionBusy] = useState(false);

  function resetTeacherDraft() {
    setTeacherDraft({ id: "", name: "", presentation: "Conselheira", avatarSrc: COUNSELOR_AVATARS[0].path, practitionerIds: [] });
    window.setTimeout(() => teacherNameRef.current?.focus(), 0);
  }

  function toggleTeacherPractitioner(practitionerId: string) {
    if (!teacherDraft.practitionerIds.includes(practitionerId)) {
      const previous = activeCounselorsForPractitioner(teachers, practitionerId).filter((item: TeacherProfile) => item.id !== teacherDraft.id);
      if (previous.length) {
        const student = adminStudents.find(item => item.id === practitionerId);
        const destination = teacherDraft.name.trim() || "este novo professor";
        if (!window.confirm("Transferir " + (student?.name || "praticante") + " de " + previous.map((item: TeacherProfile) => item.name).join(" e ") + " para " + destination + "? A mudança ocorrerá somente ao salvar.")) return;
      }
    }
    setTeacherDraft(current => ({
      ...current,
      practitionerIds: current.practitionerIds.includes(practitionerId)
        ? current.practitionerIds.filter(id => id !== practitionerId)
        : [...current.practitionerIds, practitionerId],
    }));
  }

  function saveTeacher(event: React.FormEvent) {
    event.preventDefault();
    if (currentRole !== "guild-master" || !trainerAuthorized) return;
    const unresolved = teacherDraft.practitionerIds.filter(id => activeCounselorsForPractitioner(teachers, id).some((owner: TeacherProfile) => owner.id !== teacherDraft.id));
    if (unresolved.length && !window.confirm("Confirmar transferencia exclusiva de " + unresolved.map(id => adminStudents.find(item => item.id === id)?.name || id).join(", ") + " para " + (teacherDraft.name.trim() || "este professor") + "?")) return;
    if (teacherDraft.id) {
      setTeachers(updateTeacherProfile(teachers, teacherDraft.id, teacherDraft, currentRole));
    } else {
      const created = createTeacherProfile(teacherDraft, () => createId("counselor"), currentRole);
      if (!created) return;
      setTeachers(addTeacherProfile(teachers, created));
    }
    resetTeacherDraft();
  }

  function editTeacher(teacher: TeacherProfile) {
    if (currentRole !== "guild-master") return;
    setTeacherDraft({ id: teacher.id, name: teacher.name, presentation: teacher.presentation, avatarSrc: teacher.avatarSrc, practitionerIds: [...teacher.practitionerIds] });
  }

  function requestTeacherAction(teacherId: string, action: "quarantine" | "restore" | "permanent") {
    if (currentRole !== "guild-master" || !trainerAuthorized) return;
    const teacher = teachers.find(item => item.id === teacherId);
    if (!teacher || (action === "quarantine" ? teacher.quarantined : !teacher.quarantined)) return;
    setTeacherDeleteConfirmation("");
    setPendingTeacherAction({ id: teacherId, action, step: "initial" });
  }

  function confirmTeacherAction() {
    if (!pendingTeacherAction || teacherActionBusy || currentRole !== "guild-master" || !trainerAuthorized) return;
    setTeacherActionBusy(true);
    try {
      if (pendingTeacherAction.action === "quarantine") {
        setTeachers(quarantineTeacher(teachers, pendingTeacherAction.id, currentRole, new Date().toISOString()));
      } else if (pendingTeacherAction.action === "restore") {
        setTeachers(restoreTeacher(teachers, pendingTeacherAction.id, currentRole));
      } else {
        setTeachers(permanentlyDeleteTeacher(teachers, pendingTeacherAction.id, teacherDeleteConfirmation, currentRole));
      }
      if (teacherDraft.id === pendingTeacherAction.id) setTeacherDraft({ id: "", name: "", presentation: "Conselheira", avatarSrc: COUNSELOR_AVATARS[0].path, practitionerIds: [] });
      setPendingTeacherAction(null);
      setTeacherDeleteConfirmation("");
    } finally {
      setTeacherActionBusy(false);
    }
  }

  return {
    teacherNameRef, teacherDraft, setTeacherDraft, teacherView, setTeacherView, pendingTeacherAction, setPendingTeacherAction,
    teacherDeleteConfirmation, setTeacherDeleteConfirmation, teacherActionBusy, setTeacherActionBusy,
    resetTeacherDraft, toggleTeacherPractitioner, saveTeacher, editTeacher, requestTeacherAction, confirmTeacherAction,
  };
}
