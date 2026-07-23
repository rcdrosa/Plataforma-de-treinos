"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { acceptPinSession, supabase, supabaseConfigured } from "../../lib/supabase/browser";
import { Stage5WorkoutPanel } from "./Stage5WorkoutPanel";
import { Stage5ForgePanel } from "./Stage5ForgePanel";
import { Stage5AssignmentsPanel } from "./Stage5AssignmentsPanel";
import { Stage5RoutineEditorPanel } from "./Stage5RoutineEditorPanel";
import { Stage5AssignmentResponsibilityPanel } from "./Stage5AssignmentResponsibilityPanel";
import { Stage5ExerciseDuplicatePanel } from "./Stage5ExerciseDuplicatePanel";

type Role = "member" | "trainer" | "owner";
type PortalProfile = { selection_token: string; display_name: string; avatar_path: string | null; class_name: string | null; level: number | null };
type SignedProfile = { id: string; display_name: string; portal_alias: string; role: Role; gym_id: string };
type AuditEvent = { id: number; event_type: string; created_at: string; target_profile_id: string | null };
type PractitionerDetails = { class_name: string; level: number; operational_status: string; avatar_catalog: { asset_path: string } | null };
type Attendance = { id: string; trained_at: string; origin: string; corrected_at: string | null };

const labels: Record<Role, string> = {
  member: "Praticante",
  trainer: "Conselheiro",
  owner: "Mestre da Guilda",
};

export function TerraPortal({ onOpenLegacy }: { onOpenLegacy: () => void }) {
  const [role, setRole] = useState<Role | null>(null);
  const [gymCode, setGymCode] = useState("");
  const [profiles, setProfiles] = useState<PortalProfile[]>([]);
  const [selected, setSelected] = useState("");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<SignedProfile | null>(null);
  const [members, setMembers] = useState<SignedProfile[]>([]);
  const [trainers, setTrainers] = useState<SignedProfile[]>([]);
  const [audits, setAudits] = useState<AuditEvent[]>([]);
  const [details, setDetails] = useState<PractitionerDetails | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [pinChangeRequired, setPinChangeRequired] = useState(false);
  const [replacementPin, setReplacementPin] = useState("");
  const [attendanceMember, setAttendanceMember] = useState("");
  const [adminMember, setAdminMember] = useState("");
  const [adminTrainer, setAdminTrainer] = useState("");
  const [adminCredential, setAdminCredential] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [newProfile, setNewProfile] = useState({ displayName: "", alias: "", role: "member" as "member" | "trainer", pin: "" });
  const [editProfile, setEditProfile] = useState({ id: "", displayName: "", alias: "" });
  const [busy, setBusy] = useState(supabaseConfigured);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setBusy(false));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !session) return;
    void (async () => {
      try {
        const { data, error } = await client.from("profiles").select("id,display_name,portal_alias,role,gym_id").eq("auth_user_id", session.user.id).maybeSingle();
        if (error || !data) throw error ?? new Error("Perfil não encontrado");
        const signed = data as SignedProfile;
        setProfile(signed);
        const detailResult = await client.from("practitioner_details").select("class_name,level,operational_status,avatar_catalog(asset_path)").eq("profile_id", signed.id).maybeSingle();
        if (!detailResult.error) setDetails(detailResult.data as PractitionerDetails | null);
        const accessResult = await client.from("profile_access_state").select("pin_change_required").eq("profile_id", signed.id).maybeSingle();
        if (!accessResult.error) setPinChangeRequired(Boolean(accessResult.data?.pin_change_required));
        const attendanceResult = await client.from("attendance_records").select("id,trained_at,origin,corrected_at").eq("practitioner_profile_id", signed.id).order("trained_at", { ascending: false }).limit(8);
        if (!attendanceResult.error) setAttendance((attendanceResult.data ?? []) as Attendance[]);
        if (signed.role === "trainer" || signed.role === "owner") {
          const result = await client.from("profiles").select("id,display_name,portal_alias,role,gym_id").eq("role", "member").order("display_name");
          if (result.error) throw result.error;
          setMembers((result.data ?? []) as SignedProfile[]);
          if (signed.role === "owner") {
            const trainerResult = await client.from("profiles").select("id,display_name,portal_alias,role,gym_id").eq("role", "trainer").order("display_name");
            if (trainerResult.error) throw trainerResult.error;
            setTrainers((trainerResult.data ?? []) as SignedProfile[]);
            const auditResult = await client.from("audit_events").select("id,event_type,created_at,target_profile_id").order("created_at", { ascending: false }).limit(12);
            if (auditResult.error) throw auditResult.error;
            setAudits((auditResult.data ?? []) as AuditEvent[]);
          }
        }
      } catch {
        setMessage("Não foi possível carregar o portal autorizado.");
      } finally {
        setBusy(false);
      }
    })();
  }, [session]);

  async function loadProfiles() {
    if (!supabase || !role || role === "owner") return;
    setBusy(true); setMessage(""); setSelected("");
    const { data, error } = await supabase.functions.invoke("portal-profiles", { body: { gymCode, role } });
    setBusy(false);
    if (error) { setMessage("Não foi possível localizar os perfis."); return; }
    setProfiles((data?.profiles ?? []) as PortalProfile[]);
  }

  async function pinLogin(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase || !role || role === "owner") return;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.functions.invoke("pin-login", {
      body: { gymCode, selectionToken: selected, role, pin },
    });
    setPin("");
    if (error || !data?.session) { setBusy(false); setMessage("Não foi possível entrar com os dados informados."); return; }
    try { await acceptPinSession(data.session); } catch { setMessage("Não foi possível confirmar a sessão."); }
    setBusy(false);
  }

  async function ownerLogin(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setPassword(""); setBusy(false);
    if (error) setMessage("Não foi possível entrar com os dados informados.");
  }

  async function logout() {
    setBusy(true);
    await supabase?.auth.signOut({ scope: "global" });
    setRole(null); setProfile(null); setMembers([]); setDetails(null); setAttendance([]); setPinChangeRequired(false); setBusy(false);
  }

  async function changeInitialPin(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase || !profile) return;
    const expected = profile.role === "trainer" ? 6 : 4;
    if (!new RegExp(`^\\d{${expected}}$`).test(replacementPin)) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.functions.invoke("stage4-operations", { body: { action: "change_initial_pin", pin: replacementPin } });
    setReplacementPin(""); setBusy(false);
    if (error) { setMessage("Não foi possível atualizar a credencial."); return; }
    setPinChangeRequired(false);
    setMessage("Credencial pessoal atualizada.");
  }

  async function recordAttendance() {
    if (!supabase || !attendanceMember) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.functions.invoke("stage4-operations", { body: { action: "record_attendance", practitionerId: attendanceMember, trainedAt: new Date().toISOString() } });
    setBusy(false); setMessage(error ? "Não foi possível registrar a presença." : "Presença registrada com auditoria.");
  }

  async function transferMember() {
    if (!supabase || !adminMember || !adminTrainer) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.rpc("transfer_member", { requested_member: adminMember, requested_trainer: adminTrainer });
    setBusy(false);
    setMessage(error ? "Não foi possível concluir a atribuição." : "Atribuição atualizada com auditoria.");
  }

  async function resetPin() {
    if (!supabase || !adminCredential || !adminPin) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.functions.invoke("reset-pin", { body: { profileId: adminCredential, pin: adminPin } });
    setAdminPin(""); setBusy(false);
    setMessage(error ? "Não foi possível concluir a operação." : "Credencial atualizada; sessões anteriores serão encerradas conforme a política Auth.");
  }

  async function createProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.functions.invoke("manage-profile", {
      body: { displayName: newProfile.displayName, alias: newProfile.alias, role: newProfile.role, pin: newProfile.pin },
    });
    setBusy(false);
    if (error || !data?.profile) { setMessage("Não foi possível criar o perfil."); return; }
    const created = { ...data.profile, gym_id: profile?.gym_id ?? "" } as SignedProfile;
    if (created.role === "member") setMembers(current => [...current, created].sort((a,b) => a.display_name.localeCompare(b.display_name)));
    else setTrainers(current => [...current, created].sort((a,b) => a.display_name.localeCompare(b.display_name)));
    setNewProfile({ displayName: "", alias: "", role: "member", pin: "" });
    setMessage("Perfil criado com identidade Auth individual.");
  }

  async function updateProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase || !editProfile.id) return;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.functions.invoke("manage-profile", {
      body: { profileId: editProfile.id, displayName: editProfile.displayName, alias: editProfile.alias },
    });
    setBusy(false);
    if (error || !data?.profile) { setMessage("Não foi possível editar o perfil."); return; }
    const replace = (items: SignedProfile[]) => items.map(item => item.id === editProfile.id ? { ...item, ...data.profile } : item).sort((a,b) => a.display_name.localeCompare(b.display_name));
    setMembers(replace); setTrainers(replace);
    setEditProfile({ id: "", displayName: "", alias: "" });
    setMessage("Perfil atualizado com auditoria.");
  }

  function chooseEditProfile(id: string) {
    const selectedProfile = [...members, ...trainers].find(item => item.id === id);
    setEditProfile(selectedProfile ? { id, displayName: selectedProfile.display_name, alias: selectedProfile.portal_alias } : { id: "", displayName: "", alias: "" });
  }

  if (busy) return <main className="portal-shell"><p className="portal-status">Confirmando sessão…</p></main>;

  if (session && profile) return (
    <main className="portal-shell">
      <section className="portal-panel portal-dashboard">
        <p className="portal-kicker">{labels[profile.role]}</p>
        <h1>Bem-vindo, {profile.display_name}</h1>
        <p>Sessão individual confirmada. Os dados abaixo são filtrados pelas policies do Supabase.</p>
        {pinChangeRequired && (profile.role === "member" || profile.role === "trainer") ? <form className="portal-create-profile" onSubmit={changeInitialPin}>
          <h2>Defina sua credencial pessoal</h2><p>Esta é a única vez em que a credencial inicial pode ser substituída por você.</p>
          <label>Nova credencial<input type="password" inputMode="numeric" maxLength={profile.role === "trainer" ? 6 : 4} value={replacementPin} onChange={event => setReplacementPin(event.target.value.replace(/\D/g, ""))} autoComplete="new-password" required /></label>
          <button type="submit" disabled={replacementPin.length !== (profile.role === "trainer" ? 6 : 4)}>Confirmar credencial</button>
        </form> : profile.role === "member" ? (
          <><div className="portal-identity">{details?.avatar_catalog?.asset_path ? <img className="portal-avatar" src={details.avatar_catalog.asset_path} alt="" /> : <span className="portal-avatar" aria-label={`Avatar de ${profile.display_name}`}>{profile.display_name.trim().slice(0, 2).toUpperCase()}</span>}<div><strong>Seu perfil</strong><span>{profile.display_name}</span><small>{details ? `${details.class_name} · nível ${details.level}` : `@${profile.portal_alias}`}</small></div></div>
          <section className="portal-list"><h2>Presenças recentes</h2>{attendance.length ? attendance.map(item => <div className="portal-card" key={item.id}><strong>{new Date(item.trained_at).toLocaleDateString("pt-BR")}</strong><span>{item.origin === "training_completion" ? "Conclusão de treino" : "Registro orientado"}{item.corrected_at ? " · corrigido" : ""}</span></div>) : <p>A presença será computada quando você concluir um treino na Etapa 5.</p>}</section>
          <Stage5WorkoutPanel /></>
        ) : (
          <div className="portal-list">
            <h2>{profile.role === "trainer" ? "Praticantes sob sua orientação" : "Praticantes da academia"}</h2>
            {members.length ? members.map(member => <div className="portal-card" key={member.id}><strong>{member.display_name}</strong><span>Praticante</span></div>) : <p>Nenhum praticante autorizado.</p>}
            <label>Registrar presença<select value={attendanceMember} onChange={event => setAttendanceMember(event.target.value)}><option value="">Selecione</option>{members.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label><button onClick={recordAttendance} disabled={!attendanceMember}>Registrar agora</button>
          </div>
        )}
        {(profile.role === "trainer" || profile.role === "owner") && <><Stage5ForgePanel /><Stage5AssignmentsPanel /><Stage5AssignmentResponsibilityPanel /><Stage5RoutineEditorPanel /><Stage5ExerciseDuplicatePanel /></>}
        {profile.role === "owner" && <section className="portal-admin-tools">
          <h2>Administração da academia</h2>
          <label>Praticante<select value={adminMember} onChange={event => setAdminMember(event.target.value)}><option value="">Selecione</option>{members.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
          <label>Conselheiro<select value={adminTrainer} onChange={event => setAdminTrainer(event.target.value)}><option value="">Selecione</option>{trainers.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
          <button onClick={transferMember} disabled={!adminMember || !adminTrainer}>Atribuir ou transferir</button>
          <label>Perfil para redefinição<select value={adminCredential} onChange={event => { setAdminCredential(event.target.value); setAdminPin(""); }}><option value="">Selecione</option><optgroup label="Praticantes">{members.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</optgroup><optgroup label="Conselheiros">{trainers.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</optgroup></select></label>
          <label>Nova credencial<input type="password" inputMode="numeric" maxLength={trainers.some(item => item.id === adminCredential) ? 6 : 4} pattern={trainers.some(item => item.id === adminCredential) ? "[0-9]{6}" : "[0-9]{4}"} value={adminPin} onChange={event => setAdminPin(event.target.value.replace(/\D/g, ""))} autoComplete="off" /></label>
          <button onClick={resetPin} disabled={!adminCredential || adminPin.length !== (trainers.some(item => item.id === adminCredential) ? 6 : 4)}>Redefinir credencial</button>
          {message && <p role="status">{message}</p>}
          <form className="portal-create-profile" onSubmit={createProfile}>
            <h3>Novo perfil controlado</h3>
            <label>Nome<input value={newProfile.displayName} onChange={event => setNewProfile(current => ({ ...current, displayName: event.target.value }))} required /></label>
            <label>Identificador público<input value={newProfile.alias} pattern="[a-z0-9-]{3,40}" onChange={event => setNewProfile(current => ({ ...current, alias: event.target.value.toLowerCase() }))} required /></label>
            <label>Papel<select value={newProfile.role} onChange={event => setNewProfile(current => ({ ...current, role: event.target.value as "member" | "trainer", pin: "" }))}><option value="member">Praticante</option><option value="trainer">Conselheiro</option></select></label>
            <label>Credencial inicial<input type="password" inputMode="numeric" maxLength={newProfile.role === "member" ? 4 : 6} pattern={newProfile.role === "member" ? "[0-9]{4}" : "[0-9]{6}"} value={newProfile.pin} onChange={event => setNewProfile(current => ({ ...current, pin: event.target.value.replace(/\D/g, "") }))} autoComplete="off" required /></label>
            <button type="submit">Criar perfil</button>
          </form>
          <form className="portal-create-profile" onSubmit={updateProfile}>
            <h3>Editar perfil</h3>
            <label>Perfil<select value={editProfile.id} onChange={event => chooseEditProfile(event.target.value)}><option value="">Selecione</option>{[...members, ...trainers].map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
            <label>Nome<input value={editProfile.displayName} onChange={event => setEditProfile(current => ({ ...current, displayName: event.target.value }))} required /></label>
            <label>Identificador público<input value={editProfile.alias} pattern="[a-z0-9-]{3,40}" onChange={event => setEditProfile(current => ({ ...current, alias: event.target.value.toLowerCase() }))} required /></label>
            <button type="submit" disabled={!editProfile.id}>Salvar perfil</button>
          </form>
          <section className="portal-audit">
            <h3>Auditoria recente</h3>
            {audits.length ? audits.map(event => <div className="portal-card" key={event.id}><strong>{event.event_type}</strong><span>{new Date(event.created_at).toLocaleString("pt-BR")}</span></div>) : <p>Nenhum evento registrado.</p>}
          </section>
        </section>}
        <button className="portal-secondary" onClick={logout}>Encerrar sessão</button>
      </section>
    </main>
  );

  return (
    <main className="portal-shell">
      <section className="portal-hero">
        <p className="portal-kicker">RPG TERRA</p>
        <h1>PORTAL DA TERRA</h1>
        <p>Escolha seu caminho para acessar apenas o que pertence à sua jornada.</p>
      </section>
      {!supabaseConfigured && <p className="portal-warning">O ambiente seguro ainda não foi configurado. Use o legado somente para dados locais de demonstração.</p>}
      {!role ? (
        <section className="portal-roles" aria-label="Ambientes">
          {(["member", "trainer", "owner"] as Role[]).map(item => (
            <button key={item} onClick={() => { setRole(item); setMessage(""); }} disabled={!supabaseConfigured}>
              <span>{item === "member" ? "◈" : item === "trainer" ? "✦" : "♜"}</span>
              <strong>{labels[item]}</strong>
              <small>{item === "owner" ? "Login completo" : `PIN de ${item === "member" ? 4 : 6} dígitos`}</small>
            </button>
          ))}
        </section>
      ) : role === "owner" ? (
        <form className="portal-panel" onSubmit={ownerLogin}>
          <button type="button" className="portal-back" onClick={() => setRole(null)}>← Voltar</button>
          <p className="portal-kicker">Mestre da Guilda</p><h2>Login completo</h2>
          <label>E-mail<input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required /></label>
          <label>Senha<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
          <button type="submit">Entrar</button>{message && <p role="alert">{message}</p>}
        </form>
      ) : profiles.length === 0 ? (
        <section className="portal-panel">
          <button type="button" className="portal-back" onClick={() => setRole(null)}>← Voltar</button>
          <p className="portal-kicker">{labels[role]}</p><h2>Encontre sua academia</h2>
          <label>Código da academia<input value={gymCode} onChange={event => setGymCode(event.target.value.toLowerCase())} autoComplete="organization" /></label>
          <button onClick={loadProfiles} disabled={!gymCode}>Continuar</button>{message && <p role="alert">{message}</p>}
        </section>
      ) : (
        <form className="portal-panel" onSubmit={pinLogin}>
          <button type="button" className="portal-back" onClick={() => setProfiles([])}>← Voltar</button>
          <p className="portal-kicker">{labels[role]}</p><h2>Escolha seu perfil</h2>
          <label>Perfil<select value={selected} onChange={event => setSelected(event.target.value)} required><option value="">Selecione</option>{profiles.map(item => <option key={item.selection_token} value={item.selection_token}>{item.display_name}</option>)}</select></label>
          <label>PIN<input type="password" inputMode="numeric" pattern={role === "member" ? "[0-9]{4}" : "[0-9]{6}"} maxLength={role === "member" ? 4 : 6} value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, ""))} autoComplete="off" required /></label>
          <button type="submit">Entrar</button>{message && <p role="alert">{message}</p>}
        </form>
      )}
      <button className="portal-legacy" onClick={onOpenLegacy}>Abrir ambiente legado de demonstração</button>
    </main>
  );
}
