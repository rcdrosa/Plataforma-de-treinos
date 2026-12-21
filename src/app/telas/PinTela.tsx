"use client";

import { GameAvatar } from "../../funcionalidades/gamificacao/componentes/GameAvatar";
import { DEFAULT_TREINADOR_AVATAR, DEFAULT_ADMINISTRADOR_AVATAR, treinadorAvatarPath } from "../../funcionalidades/gamificacao/catalogo-avatares-equipe.mjs";
import { PinFields } from "../../compartilhado/ui/PinFields";
import { useSegundosRestantes } from "../../compartilhado/ui/use-segundos-restantes";
import { numericPin } from "../../funcionalidades/alunos/acesso-assistido-perfil.mjs";
import { nomeExibicaoAluno } from "../../funcionalidades/alunos/cadastro-aluno.mjs";
import type { AppController } from "../hooks/use-app-controller";

import { assetUrl } from "../../compartilhado/utilitarios/asset-url";
// Tela de PIN do praticante (e entrada assistida do Mestre).
export function PinTela({ ctx }: { ctx: AppController }) {
  const {
    assistidoTargetPerfil,
    changeAdministradorPin,
    currentRole,
    enterAssistidoMode,
    enterDigit,
    leavePinTela,
    administradorPin,
    administradorPinMessage,
    administradorPinSubmitting,
    pin,
    pinError,
    pinSubmitting,
    setPin,
    setPinError,
    student,
    submitPerfilPin,
    bloqueioPinAte,
    bloqueioAssistidoAte,
  } = ctx;
  // C3: 5 erros seguidos bloqueiam por 1 minuto (contagem em conferencia-pin.mjs, vale em todas as abas)
  const segundosBloqueio = useSegundosRestantes(bloqueioPinAte);
  const segundosBloqueioAssistido = useSegundosRestantes(bloqueioAssistidoAte);
  const bloqueado = segundosBloqueio > 0;
  const bloqueadoAssistido = segundosBloqueioAssistido > 0;
  return (
    <section className="pin-screen gr-pin page-enter" aria-labelledby="pin-title">
          <div className="gr-pin-medal">{"avatarSrc" in student && student.avatarSrc ? <span className="game-avatar small pin-role-avatar"><img src={assetUrl(student.role==="counselor"?treinadorAvatarPath(student.avatarSrc):student.avatarSrc)} alt={`Avatar de ${student.name}`} onError={event=>{const fallback=student.role==="counselor"?DEFAULT_TREINADOR_AVATAR:DEFAULT_ADMINISTRADOR_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar className={student.className} variante={"avatarVariant" in student ? student.avatarVariant : "a"} level={student.level} size="small" />}</div>
          <h1 id="pin-title">{nomeExibicaoAluno(student)}</h1>
          <p className="gr-pin-help">Digite seu PIN de 4 números</p>
          <div className={`gr-pin-marks ${pinError ? "gr-shake" : ""}`} key={pinError ? "erro" : "ok"}>
            <PinFields value={pin} onChange={value=>{setPinError(false);setPin(numericPin(value));}} onSubmit={submitPerfilPin} error={pinError || bloqueado} disabled={pinSubmitting || bloqueado} label="PIN do perfil" errorId="profile-pin-error" autoFocus />
          </div>
          {bloqueado ? <p className="pin-error" id="profile-pin-error" role="alert">Muitas tentativas. Tente de novo em {segundosBloqueio} s.</p> : pinError && <p className="pin-error" id="profile-pin-error" role="alert">PIN incorreto. Tente novamente.</p>}
          <div className="keypad">
            {["1","2","3","4","5","6","7","8","9","", "0", "⌫"].map((key, i) =>
              key ? <button key={i} disabled={pinSubmitting || bloqueado}aria-label={key === "⌫" ? "Apagar o último número" : undefined} onClick={() => {if(key === "⌫"){setPinError(false);setPin(current => current.slice(0,-1));}else enterDigit(key);}}>{key}</button> : <span key={i} />
            )}
          </div>
          <button type="button" className="gr-link gr-pin-back" onClick={leavePinTela}>Voltar aos perfis</button>
          {assistidoTargetPerfil&&currentRole!=="guild-master"&&<section className="assisted-master-entry" aria-labelledby="assisted-master-title"><p id="assisted-master-title">Acesso do administrador</p><PinFields value={administradorPin} onChange={changeAdministradorPin} onSubmit={enterAssistidoMode} error={administradorPinMessage||(bloqueadoAssistido?"bloqueado":"")} disabled={administradorPinSubmitting||bloqueadoAssistido} variant="compact" label="PIN do administrador" errorId="assisted-master-message"/><small id="assisted-master-help">Entrada reservada ao administrador.</small>{bloqueadoAssistido?<em id="assisted-master-message" role="alert">Muitas tentativas. Tente de novo em {segundosBloqueioAssistido} s.</em>:administradorPinMessage&&<em id="assisted-master-message" role="alert">{administradorPinMessage}</em>}</section>}
        </section>
  );
}
