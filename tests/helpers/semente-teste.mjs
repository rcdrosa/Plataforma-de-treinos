// Semente dos testes de navegador: o que o app criava sozinho ao abrir antes da "base zerada" (lote modo-base-real)
// e que alguns testes usam como ponto de partida. Desde então o app abre vazio; cada teste grava no localStorage,
// antes de o app montar, só o que precisa.
//   - comPerfisDeTeste(valores): acrescenta os perfis "Teste Inicial"/"Teste Avançado", os 2 treinos e os 8 exercícios
//     de teste e os planos deles, com as MESMAS funções que o app chamava ao abrir (seedTest*, seedInitialTestExercicios);
//   - comTreinadorInicial(valores): acrescenta o treinador modelo "counselor-initial" (initialPerfisTreinador);
//   - aluno(id, nome): um aluno real (não de teste), ativo, PIN 0000;
//   - scriptGravarLocal(valores): trecho de script (para Page.addScriptToEvaluateOnNewDocument) que grava os valores.
// `valores` é sempre um objeto chave do localStorage -> texto (como o localStorage guarda).
import { seedTestPerfis, seedTestPlanosCiclo, seedTestTreinos } from "../../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import { CATALOGO_EXERCICIOS_KEY, seedInitialTestExercicios } from "../../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { TREINADORES_STORAGE_KEY, initialPerfisTreinador } from "../../src/funcionalidades/treinadores/perfis-treinador.mjs";

const lido = (valores, chave, padrao) => (Object.hasOwn(valores, chave) && valores[chave] ? JSON.parse(valores[chave]) : padrao);

export function comPerfisDeTeste(valores = {}) {
  const treinos = seedTestTreinos(lido(valores, "terra-biblioteca-treinos", []));
  return {
    ...valores,
    "terra-alunos": JSON.stringify(seedTestPerfis(lido(valores, "terra-alunos", []))),
    "terra-biblioteca-treinos": JSON.stringify(treinos),
    "terra-planos-ciclo": JSON.stringify(seedTestPlanosCiclo(lido(valores, "terra-planos-ciclo", {}), treinos)),
    [CATALOGO_EXERCICIOS_KEY]: JSON.stringify(seedInitialTestExercicios(lido(valores, CATALOGO_EXERCICIOS_KEY, []))),
  };
}

export function comTreinadorInicial(valores = {}) {
  return { ...valores, [TREINADORES_STORAGE_KEY]: JSON.stringify([...lido(valores, TREINADORES_STORAGE_KEY, []), ...structuredClone(initialPerfisTreinador)]) };
}

export const aluno = (id, name) => ({ id, name, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, initials: "AE", color: "ember", pin: "0000", birthDate: "", active: true, quarantined: false, avatarGender: "female", isTestData: false });

export const scriptGravarLocal = (valores) => `for(const [k,v] of Object.entries(${JSON.stringify(valores)}))localStorage.setItem(k,v);`;
