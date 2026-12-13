// Decisão D-06 (redesenho Grimório): o praticante não exclui registro de treino.
// Só o Mestre, no modo assistido (que usa a tela do praticante), mantém o "Excluir registro" de antes;
// a consulta somente leitura do Mestre continua igual e sem excluir.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("D-06: o Registro do praticante só recebe a ação de excluir no modo Mestre assistido", async () => {
  const [history, tela] = await Promise.all([
    read("src/funcionalidades/treinos/componentes/HistoricoTreinosAlunos.tsx"),
    read("src/funcionalidades/alunos/componentes/TelaAluno.tsx"),
  ]);
  const historicoCall = tela.split("<HistoricoTreinosAlunos")[1].split("/>")[0];
  assert.equal((historicoCall.match(/onDelete=/g) || []).length, 1);
  assert.match(historicoCall, /onDelete=\{assistidoAccessActive \? \(entry,button\)=>\{historicoDeleteTriggerRef\.current=button;setPendingHistoricoDelete\(entry\.id\);setHistoricoDeleteStep\("initial"\);setHistoricoDeleteConfirmation\(""\);setHistoricoNotice\(""\)\} : undefined\}/);
  assert.match(history, /onDelete\?:\(entry:RegistroTreino,button:HTMLButtonElement\)=>void/);
  assert.match(history, /\{onDelete&&<button type="button" className="gr-link gr-link-danger history-delete-button" onClick=\{e=>onDelete\(entry,e\.currentTarget\)\}>Excluir registro<\/button>\}/);
  assert.equal((history.match(/Excluir registro/g) || []).length, 1);
  assert.match(history, /onDelete\?"Modo Mestre: este registro pode ser excluído\.":"Este registro é somente leitura\."/);
  assert.match(history, /Cada treino concluído fica salvo aqui e não pode ser alterado\./);
});

test("D-06: a janela de exclusão continua montada (usada só pelo Mestre assistido)", async () => {
  const page = await read("src/app/page.tsx");
  assert.match(page, /<HistoricoDeleteModal ctx=\{ctx\} \/>/);
  assert.match(page, /\{tela === "workout" && !assistidoAccessInvalid && <TelaAluno ctx=\{ctx\} \/>\}/);
  assert.equal((page.match(/<TelaAluno /g) || []).length, 1);
});

test("D-06: a consulta somente leitura do Mestre continua igual e sem excluir", async () => {
  const consulta = await read("src/funcionalidades/acompanhamento/componentes/AdministradorReadOnlyConsulta.tsx");
  assert.doesNotMatch(consulta, /onDelete|Excluir|deleteHistoricoTreinosEntry/);
  assert.match(consulta, /CONSULTA DO MESTRE · SOMENTE LEITURA/);
  assert.match(consulta, /Nenhuma sessão de praticante foi criada\./);
});
