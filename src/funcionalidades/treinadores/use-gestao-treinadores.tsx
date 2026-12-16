// Professores (Conselheiros): rascunho do cadastro, vínculos com praticantes e quarentena/exclusão.
// Extraído de src/app/hooks/use-app-controller.tsx sem mudança de comportamento: os estados abaixo são
// criados na MESMA posição de antes (o controlador chama este hook onde eles ficavam), na mesma ordem,
// e as funções são as mesmas, com o mesmo texto.
import { useRef, useState } from "react";
import { TREINADOR_AVATARS } from "../gamificacao/catalogo-avatares-equipe.mjs";
import { activeTreinadoresForAluno, addPerfilTreinador, createPerfilTreinador, permanentlyDeleteTreinador, treinadorQuarentena, restoreTreinador, updatePerfilTreinador } from "./perfis-treinador.mjs";
import type { AdminAluno, StoredStateUpdate, PerfilTreinador } from "../../compartilhado/tipos/tipos-estado";
import { createId } from "../../compartilhado/utilitarios/utilitarios";

type TreinadorManagementOptions = {
  teachers: PerfilTreinador[];
  setTeachers: (update: StoredStateUpdate<PerfilTreinador[]>) => void;
  adminStudents: AdminAluno[];
  currentRole: string;
  trainerAuthorized: boolean;
};

export function useTreinadorManagement({ teachers: treinadores, setTeachers: setTreinadores, adminStudents: adminAlunos, currentRole, trainerAuthorized: treinadorAuthorized }: TreinadorManagementOptions) {
  const treinadorNomeRef = useRef<HTMLInputElement>(null);
  const [treinadorDraft, setTreinadorDraft] = useState<{id:string;name:string;avatarSrc:string;practitionerIds:string[]}>({ id: "", name: "", avatarSrc: TREINADOR_AVATARS[0].path, practitionerIds: [] as string[] });
  const [treinadorView, setTreinadorView] = useState<"active" | "quarantine">("active");
  const [pendingTreinadorAction, setPendingTreinadorAction] = useState<{ id: string; action: "quarantine" | "restore" | "permanent"; step: "initial" | "final" } | null>(null);
  const [treinadorDeleteConfirmation, setTreinadorDeleteConfirmation] = useState("");
  const [treinadorActionBusy, setTreinadorActionBusy] = useState(false);
  const acaoTreinadorEmAndamento = useRef(false);

  function resetTreinadorDraft() {
    setTreinadorDraft({ id: "", name: "", avatarSrc: TREINADOR_AVATARS[0].path, practitionerIds: [] });
    window.setTimeout(() => treinadorNomeRef.current?.focus(), 0);
  }

  function toggleAlunoTreinador(practitionerId: string) {
    if (!treinadorDraft.practitionerIds.includes(practitionerId)) {
      const previous = activeTreinadoresForAluno(treinadores, practitionerId).filter((item: PerfilTreinador) => item.id !== treinadorDraft.id);
      if (previous.length) {
        const student = adminAlunos.find(item => item.id === practitionerId);
        const destination = treinadorDraft.name.trim() || "este novo treinador";
        if (!window.confirm("Transferir " + (student?.name || "praticante") + " de " + previous.map((item: PerfilTreinador) => item.name).join(" e ") + " para " + destination + "? A mudança ocorrerá somente ao salvar.")) return;
      }
    }
    setTreinadorDraft(current => ({
      ...current,
      practitionerIds: current.practitionerIds.includes(practitionerId)
        ? current.practitionerIds.filter(id => id !== practitionerId)
        : [...current.practitionerIds, practitionerId],
    }));
  }

  function saveTreinador(event: React.FormEvent) {
    event.preventDefault();
    if (currentRole !== "guild-master" || !treinadorAuthorized) return;
    const unresolved = treinadorDraft.practitionerIds.filter(id => activeTreinadoresForAluno(treinadores, id).some((owner: PerfilTreinador) => owner.id !== treinadorDraft.id));
    if (unresolved.length && !window.confirm("Confirmar transferencia exclusiva de " + unresolved.map(id => adminAlunos.find(item => item.id === id)?.name || id).join(", ") + " para " + (treinadorDraft.name.trim() || "este treinador") + "?")) return;
    if (treinadorDraft.id) {
      setTreinadores(updatePerfilTreinador(treinadores, treinadorDraft.id, treinadorDraft, currentRole));
    } else {
      const created = createPerfilTreinador(treinadorDraft, () => createId("counselor"), currentRole);
      if (!created) return;
      setTreinadores(addPerfilTreinador(treinadores, created));
    }
    resetTreinadorDraft();
  }

  function editTreinador(teacher: PerfilTreinador) {
    if (currentRole !== "guild-master") return;
    setTreinadorDraft({ id: teacher.id, name: teacher.name, avatarSrc: teacher.avatarSrc, practitionerIds: [...teacher.practitionerIds] });
  }

  function requestTreinadorAction(treinadorId: string, action: "quarantine" | "restore" | "permanent") {
    if (currentRole !== "guild-master" || !treinadorAuthorized) return;
    const teacher = treinadores.find(item => item.id === treinadorId);
    if (!teacher || (action === "quarantine" ? teacher.quarantined : !teacher.quarantined)) return;
    setTreinadorDeleteConfirmation("");
    setPendingTreinadorAction({ id: treinadorId, action, step: "initial" });
  }

  function confirmTreinadorAction() {
    if (!pendingTreinadorAction || treinadorActionBusy || acaoTreinadorEmAndamento.current || currentRole !== "guild-master" || !treinadorAuthorized) return;
    acaoTreinadorEmAndamento.current = true; // trava síncrona: o duplo clique chega antes de a tela redesenhar
    setTreinadorActionBusy(true);
    try {
      if (pendingTreinadorAction.action === "quarantine") {
        setTreinadores(treinadorQuarentena(treinadores, pendingTreinadorAction.id, currentRole, new Date().toISOString()));
      } else if (pendingTreinadorAction.action === "restore") {
        // C13: voltam os alunos guardados que ainda estão sem outro professor (e que não foram excluídos de vez)
        setTreinadores(restoreTreinador(treinadores, pendingTreinadorAction.id, currentRole, adminAlunos));
      } else {
        setTreinadores(permanentlyDeleteTreinador(treinadores, pendingTreinadorAction.id, treinadorDeleteConfirmation, currentRole));
      }
      if (treinadorDraft.id === pendingTreinadorAction.id) setTreinadorDraft({ id: "", name: "", avatarSrc: TREINADOR_AVATARS[0].path, practitionerIds: [] });
      setPendingTreinadorAction(null);
      setTreinadorDeleteConfirmation("");
    } finally {
      acaoTreinadorEmAndamento.current = false;
      setTreinadorActionBusy(false);
    }
  }

  return {
    treinadorNomeRef, treinadorDraft, setTreinadorDraft, treinadorView, setTreinadorView, pendingTreinadorAction, setPendingTreinadorAction,
    treinadorDeleteConfirmation, setTreinadorDeleteConfirmation, treinadorActionBusy, setTreinadorActionBusy,
    resetTreinadorDraft, toggleAlunoTreinador, saveTreinador, editTreinador, requestTreinadorAction, confirmTreinadorAction,
  };
}
