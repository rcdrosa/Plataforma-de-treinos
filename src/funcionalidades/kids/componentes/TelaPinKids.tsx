"use client";
// Planeta Terrinha: o PIN do Professor (o mesmo do administrador da Terra) antes da administração. Também é pedido
// para voltar do jogo para a administração. Trocar de aba entre as crianças no jogo não pede PIN.
import { useState } from "react";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { PinFields } from "../../../compartilhado/ui/PinFields";
import { tentarPin } from "../../alunos/conferencia-pin.mjs";
import { guildMasterProfile } from "../../alunos/perfis-selecao.mjs";

export function TelaPinKids({ onOk, onCancelar, rotuloCancelar = "Cancelar", onMenu, texto = "Digite o PIN do Professor para abrir a administração." }: { onOk: () => void; onCancelar?: () => void; rotuloCancelar?: string; onMenu: () => void; texto?: string }) {
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState("");
  function conferir(candidato: string) {
    const r = tentarPin({ storage: appStorage, perfil: guildMasterProfile, candidato, agora: Date.now() });
    if (r.resultado === "ok") { setErro(""); onOk(); return; }
    setPin("");
    setErro(r.resultado === "bloqueado" ? `Muitas tentativas. Tente de novo em ${r.segundosRestantes} s.` : "PIN errado.");
  }
  return (
    <div className="kj-tela kj-admin" data-kids="pin-tela">
      <div className="kj-ad-main">
        <div className="kj-ad-card kj-pin" data-kids="pin-ricardo" style={{ margin: "40px auto", textAlign: "center" }}>
          <div className="kj-ad-logo" style={{ justifyContent: "center", marginBottom: 12 }}><div className="kj-ad-bola" aria-hidden="true">🪐</div><h1>Planeta Terrinha</h1></div>
          <p>{texto}</p>
          <PinFields value={pin} onChange={(v) => { setErro(""); setPin(v); }} onSubmit={conferir} error={erro} label="PIN do Professor" errorId="kj-erro-pin" autoFocus />
          {erro && <p id="kj-erro-pin" className="kj-ad-gravacao kj-ad-gravacao-erro" role="alert">{erro}</p>}
          <div className="kj-ad-acoes" style={{ justifyContent: "center" }}>
            {onCancelar && <button type="button" className="kj-ad-btn" data-kids="cancelar-pin" onClick={onCancelar}>{rotuloCancelar}</button>}
            <button type="button" className="kj-ad-btn" data-menu-botao onClick={onMenu}>← Menu</button>
          </div>
        </div>
      </div>
    </div>
  );
}
