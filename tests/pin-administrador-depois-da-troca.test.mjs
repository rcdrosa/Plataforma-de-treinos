// F7 (segundo lote regras-ricardo-lgpd): depois da troca obrigatória do PIN do professor administrador, 0000 não
// abre nada: nem a entrada, nem o acesso assistido, nem o PIN de edição de exercício. Antes da troca, tudo igual.
// As três entradas do app chamam tentarPin com o perfil do professor administrador:
//   entrada (submitPerfilPin): o perfil da rota, que é guildMasterProfile com o avatar trocado;
//   acesso assistido (enterAssistidoMode) e edição de exercício (verifyAdministradorExercicioPin): guildMasterProfile.
// guildMasterProfile carrega pin "0000" no próprio objeto: o teste prova que esse campo não é usado depois da troca.
import test from "node:test";
import assert from "node:assert/strict";
import { gravarPinAdministrador, tentarPin } from "../src/funcionalidades/alunos/conferencia-pin.mjs";
import { guildMasterProfile } from "../src/funcionalidades/alunos/perfis-selecao.mjs";
import { assistidoAccessContext } from "../src/funcionalidades/alunos/acesso-assistido-perfil.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const T0 = Date.parse("2026-12-17T12:00:00Z");
const ENTRADAS = {
  entrada: { ...guildMasterProfile, avatarSrc: "/avatars/outro.png" },
  "acesso assistido": guildMasterProfile,
  "PIN de edição de exercício": guildMasterProfile,
};
const alvoAssistido = { id: "practitioner-ana", role: "practitioner", name: "Ana", pin: "1234", active: true };

test("antes da troca: 0000 abre as três entradas e pede a troca (comportamento atual)", () => {
  for (const [nome, perfil] of Object.entries(ENTRADAS)) {
    const s = memoryStorage({});
    const r = tentarPin({ storage: s, perfil, candidato: "0000", agora: T0 });
    assert.equal(r.resultado, "ok", nome);
    assert.equal(r.precisaTrocar, true, nome);
  }
});

test("depois da troca: 0000 não abre nenhuma entrada; o PIN novo abre", () => {
  for (const [nome, perfil] of Object.entries(ENTRADAS)) {
    const s = memoryStorage({});
    assert.equal(gravarPinAdministrador(s, "2468", "2468").ok, true);
    const zero = tentarPin({ storage: s, perfil, candidato: "0000", agora: T0 });
    assert.equal(zero.resultado, "errado", `${nome}: 0000 recusado`);
    if (nome === "acesso assistido") {
      // o app só monta o acesso assistido com resultado "ok"; recusado, não há contexto
      assert.equal(zero.resultado === "ok" ? assistidoAccessContext({ authorizer: perfil, target: alvoAssistido, validated: true }) : null, null);
    }
    const novo = tentarPin({ storage: s, perfil, candidato: "2468", agora: T0 + 1 });
    assert.equal(novo.resultado, "ok", `${nome}: PIN novo aceito`);
    assert.equal(novo.precisaTrocar, false, nome);
  }
});

test("depois da troca, cinco tentativas com 0000 bloqueiam (não há porta de escape)", () => {
  const s = memoryStorage({});
  gravarPinAdministrador(s, "2468", "2468");
  let ultimo;
  for (let i = 0; i < 5; i++) ultimo = tentarPin({ storage: s, perfil: guildMasterProfile, candidato: "0000", agora: T0 + i });
  assert.equal(ultimo.resultado, "bloqueado");
  assert.equal(tentarPin({ storage: s, perfil: guildMasterProfile, candidato: "2468", agora: T0 + 10 }).resultado, "bloqueado", "nem o PIN certo durante o bloqueio");
});
