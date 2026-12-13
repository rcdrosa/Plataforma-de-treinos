"use client";

import { GameAvatar } from "../shared/GameAvatar";
import { DEFAULT_COUNSELOR_AVATAR, DEFAULT_MASTER_AVATAR, counselorAvatarPath } from "../../app/team-avatar-catalog.mjs";
import { PinFields } from "../auth/PinFields";
import { numericPin } from "../../app/assisted-profile-access.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

import { assetUrl } from "../../lib/asset-url";
// Tela de PIN do praticante (e entrada assistida do Mestre).
export function PinScreen({ ctx }: { ctx: AppController }) {
  const {
    assistedTargetProfile,
    changeMasterPin,
    currentRole,
    enterAssistedMode,
    enterDigit,
    leavePinScreen,
    masterPin,
    masterPinMessage,
    masterPinSubmitting,
    pin,
    pinError,
    pinSubmitting,
    setPin,
    setPinError,
    student,
    submitProfilePin,
  } = ctx;
  return (
    <section className="pin-screen page-enter">
          <button className="back" onClick={leavePinScreen}>← Voltar</button>
          {"avatarSrc" in student && student.avatarSrc ? <span className="game-avatar small pin-role-avatar"><img src={assetUrl(student.role==="counselor"?counselorAvatarPath(student.avatarSrc):student.avatarSrc)} alt={`Avatar de ${student.name}`} onError={event=>{const fallback=student.role==="counselor"?DEFAULT_COUNSELOR_AVATAR:DEFAULT_MASTER_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar className={student.className} gender={student.avatarGender} level={student.level} size="small" />}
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
  );
}
