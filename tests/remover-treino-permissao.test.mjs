// F5 (segundo lote regras-ricardo-lgpd): "Remover treino" aparecia para o professor, mas o clique era ignorado em
// silêncio. Quem pode remover não muda (só o professor administrador); a regra fica num lugar só, a tela esconde o
// botão de quem não pode e, se o pedido chegar mesmo assim, o motivo é dito em uma frase.
import test from "node:test";
import assert from "node:assert/strict";
import { MENSAGEM_REMOVER_TREINO, podeRemoverTreino } from "../src/funcionalidades/treinos/autoria-treino.mjs";

test("só o professor administrador remove treino; o professor e o aluno não", () => {
  assert.equal(podeRemoverTreino("guild-master"), true);
  assert.equal(podeRemoverTreino("counselor"), false);
  assert.equal(podeRemoverTreino("practitioner"), false);
  assert.equal(podeRemoverTreino(undefined), false);
});

test("o motivo é uma frase com o vocabulário novo (aluno/treinador/administrador)", () => {
  assert.equal(MENSAGEM_REMOVER_TREINO, "Só o administrador pode remover treinos.");
  assert.doesNotMatch(MENSAGEM_REMOVER_TREINO, /Mestre|Conselheir|Praticante|[Pp]rofessor|XP|Quest|Hall/);
});
