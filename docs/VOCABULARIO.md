# Vocabulário das telas

Decidido pelo Vinicius em 15/12/2026. Só muda o **texto que o usuário lê**. Nenhum dado gravado mudou: chaves, ids, papéis (`counselor`, `guild-master`), classes (`Forjador`), níveis de treino (`escudeiro`, `aventureiro`, `lendario`), campo `xp`, id `season-1`, ids `workout-forja` e `forja-*` continuam exatos.

Quando o texto vem de um valor gravado, a tela usa um mapa de exibição em `src/compartilhado/utilitarios/rotulos-exibicao.mjs` (valor antigo → texto novo), sem migrar o dado.

## Texto antigo → texto novo

### Cargos e cartão
| Antes | Depois |
|---|---|
| Mestre da Guilda (cartão e frases) | Mestre |
| Comandante da Forja (subtítulo do cartão) | Mestre da Terra |
| Conselheiro / Conselheira (todas as telas) | Treinador / Treinadora |
| Mentor / Mentora da Guilda | Treinador / Treinadora |
| Aba "Professores" (e "professor(es)" nos textos da aba) | Treinadores |
| "Conselheiros da equipe e seus acessos." | "Equipe e seus acessos." |
| "O cartão voltará ao Hall…" / "sairá do Hall" | "…à lista de treinadores" / "…da lista de treinadores" |
| "Voltar ao Hall" (acesso inválido) | "Voltar à escolha de perfil" |
| Calendário do Mestre | Calendário de treinos concluídos |
| "Avatares dos Conselheiros" | "Avatares dos Treinadores" |
| "Personagens fixos, sem progressão por nível." | "Imagens fixas, sem mudança por nível." |

### Pontos, temporada, avatar
| Antes | Depois |
|---|---|
| XP (todo texto visível) | pontos (ex.: "+900 pontos", "Pontos acumulados", "NÍVEL E PONTOS") |
| Temporada 1 — Era dos Reinos | Temporada 1 (o "tema" não aparece mais) |
| Próxima evolução do avatar no nível N | Seu avatar muda no nível N |
| Avatar na evolução máxima | Avatar no estágio final |
| "Cinco estágios visuais… ou o XP excedente." | "Cinco estágios… nem os pontos excedentes." |

### Fim do treino e aviso de conquista
| Antes | Depois |
|---|---|
| Quest concluída | Treino concluído! |
| O trabalho foi feito. | Bom trabalho. |
| Recompensa: +N XP (leitor de tela) | Você ganhou N pontos |
| Voltar à seleção de personagens | Voltar à escolha de perfil |
| Conquista(s) desbloqueada(s) | Nova conquista! / Novas conquistas! |
| Confirmar conquistas e fechar treino / Confirmar conquistas | Confirmar e fechar treino / Confirmar |
| Novos marcos registrados | Novas metas registradas |

### Conquistas
| Antes | Depois |
|---|---|
| Marco(s) | Meta(s) (flexionado: "Próxima meta", "Metas alcançadas", "Metas futuras"…) |
| Família(s) de conquista | Grupo(s) de exercício (também "Sem família" → "Sem grupo", "conquistas de família" → "conquistas de grupo") |
| Conquista especial concedida pelo Mestre | Reconhecimento especial, concedido pela academia |
| Conquistas especiais / Nova / Editar / Retirar conquista | Reconhecimentos especiais / Novo / Editar / Retirar reconhecimento |
| Cadastro do Mestre | Cadastro de reconhecimentos |
| Conquista concedida. / retirada. | Reconhecimento concedido. / retirado. |

### Treinos, demonstração, entrada, palavras técnicas
| Antes | Depois |
|---|---|
| Nível do treino Escudeiro / Aventureiro / Lendário | Iniciante / Intermediário / Avançado (descrições "Fundamentos e adaptação", "Mais volume e progressão", "Alta exigência") |
| Fundamentos da Forja | Fundamentos de Força |
| Base do Corredor | Base de Corrida |
| Quem está cruzando os Portões da Força? | Quem vai treinar hoje? |
| Ranking "Dias treinados em [mês] · zera todo dia 1" | removido da tela de escolher perfil (o cálculo continua no código) |
| Quarentena de … / "na quarentena" | … ocultos / "entre os ocultos" |
| snapshot | registro |
| Registro congelado | Registro |

## Mapas de exibição (valor gravado → texto)
- `rotuloCargoExibicao`: `Conselheiro/Conselheira`, `Mentor/Mentora da Guilda`, `Mestre da Guilda`, `Comandante da Forja` → texto novo. Usado na aba Treinadores, na janela de ação do treinador e no cartão da escolha de perfil.
- `descricaoConquistaExibicao`: "da família X" → "do grupo X" nas descrições de conquista (galeria, biblioteca do Mestre, aviso de conquista), porque catálogos já gravados no navegador mantêm o texto antigo.
- Perfis de treinador novos já nascem com `roleLabel` "Treinador/Treinadora" (derivado a cada leitura). `presentation` gravado ("Conselheiro/Conselheira") não muda.

## Deixado como está de propósito
- Praticante(s), Experiência, Nível, Quase lá, Trajetória dos praticantes, nomes das conquistas, as 14 classes e "Classe", "Escola da Força", Conquistas, Emblemas, Avatares, frases com "Mestre" (PIN, Acesso, Modo, Autorização…).
- **Prescrição / prescrever**: não foi pedido; segue em muitas telas.
- Nome de aluno de teste "Marcos" e plano de ciclo "Marcos" (são dados, não o substantivo).
- Treinos de demonstração e catálogos **já gravados** mantêm o nome/descrição antigos; só instalações novas recebem o texto novo. Perfis de treinador já gravados com nome "Conselheira" também.
- Mensagens técnicas de backup e nuvem sobre "conquistas especiais" (opcional trocar depois): `backup/exportacao-backup.mjs`, `nuvem/sincronizacao-nuvem.mjs`, `nuvem/remoto-nuvem.mjs`, `nuvem/importacao-nuvem.mjs`, `nuvem/cliente-sincronizacao.ts`, `nuvem/componentes/CloudPainel.tsx`.
- Fora da tabela, não mexidos: "Professor não registrado" e "Sem professor responsável" (acompanhamento), "arquivado", "Restaurar treino", "cadastro(s) especial(is)", aba "Conquistadas", "o período fica congelado" (regra da temporada).
- Comentários de código e nomes de teste continuam com as palavras antigas.

## Lote modo-base-real — cargos

Decidido pelo Vinicius em 22/12/2026: a tela usa só três cargos, **administrador**, **treinador** (sem flexão de gênero) e **aluno**. Maiúscula só no início de frase, título, aba e botão. Completa o lote de 15/12 (que tinha trocado para "Mestre" e "Treinador/Treinadora"). Só o texto visível mudou.

### Trocado de fato (antes → depois)
| Onde | Antes | Depois |
|---|---|---|
| Cartão do administrador (escolha de perfil, tela de PIN, medalhão do painel) | Mestre / Mestre da Terra | Administrador |
| Faixa do acesso assistido | Modo Mestre no perfil de … / Sair do modo Mestre | Modo administrador no perfil de … / Sair do modo administrador |
| Tela de PIN do aluno | Acesso do Mestre / PIN do Mestre / Entrada reservada ao Mestre. | Acesso do administrador / PIN do administrador / Entrada reservada ao administrador. |
| Primeira entrada | Crie o PIN do professor administrador | Crie o PIN do administrador |
| Editar exercício da prescrição | Continuar com o Mestre / Autorização do Mestre / Digite o PIN do Mestre / PIN do Mestre / "O praticante pode solicitar…, mas somente o Mestre…" / PIN do Mestre incorreto. | …o administrador / Autorização do administrador / Digite o PIN do administrador / PIN do administrador / "O aluno pode solicitar…, mas somente o administrador…" / PIN do administrador incorreto. |
| Registros (modo assistido) | Modo Mestre: este registro pode ser excluído. | Modo administrador: este registro pode ser excluído. |
| Consulta somente leitura | Você continua autenticado como Mestre. Nenhuma sessão de praticante foi criada. | …como administrador. Nenhuma sessão de aluno foi criada. |
| Conquistas | …somente o Mestre pode administrar conquistas / …somente para o Mestre autenticado / progresso calculado dos praticantes / Pesquisar praticante, "Nome do praticante" / Praticantes elegíveis / Selecione ao menos um praticante elegível. / "Treinos em que o praticante marcou Tomei café/chá." | administrador / administrador autenticado / dos alunos / Pesquisar aluno, "Nome do aluno" / Alunos elegíveis / …um aluno elegível. / "…o aluno marcou…" |
| Avatares | Avatares do Mestre (e "Visualizar avatar … do Mestre", "Mestre: RR") / Avatares dos Praticantes / Avatar do Mestre | Avatares do administrador ("… do administrador", "Administrador: RR") / Avatares dos Alunos / Avatar do administrador |
| Painel: abas e títulos | Aba "Praticantes"; "Como cada praticante está treinando."; "…a sequência de cada praticante."; "Avatares da equipe e dos praticantes…"; "Perfis, PIN e acesso dos praticantes." | Aba "Alunos"; "…cada aluno…"; "…de cada aluno."; "…e dos alunos…"; "…acesso dos alunos." |
| Aba Alunos | Todos os praticantes / + Novo praticante / Buscar praticantes por nome | Todos os alunos / + Novo aluno / Buscar alunos por nome |
| Cadastro e PIN do aluno | Novo praticante / Editar praticante / Salvar praticante / "Praticante: NOME" / Praticante ativo não encontrado. / aria-label "Perfil do praticante" | Novo aluno / Editar aluno / Salvar aluno / "Aluno: NOME" / Aluno ativo não encontrado. / "Perfil do aluno" |
| Excluir aluno de vez | …o vínculo com o professor… | …o vínculo com o treinador… |
| Aba Treinadores e janela do treinador | Praticantes vinculados; "Nenhum/1/N praticante(s) vinculado(s)"; "A prescrição desses praticantes…"; cargo gravado "Professor" (e Conselheiro/Conselheira) na lista; "A lista de alunos do professor…", "sem outro professor", "vinculados ao professor", "históricos dos praticantes" | Alunos vinculados; "Nenhum/1/N aluno(s) vinculado(s)"; "…desses alunos…"; "Treinador" (pelo mapa); "…do treinador…", "sem outro treinador", "…ao treinador", "…dos alunos" |
| Transferir aluno (confirmação) | Transferir praticante de … | Transferir aluno de … (quando o nome falta) |
| Aba Treinos (Prescrever) | Rótulo "Praticante"; "Praticantes indisponíveis por conflito…"; "Nenhum praticante disponível para o Mestre"; "Nenhum praticante vinculado a este Treinador"; "Os praticantes vinculados a Treinadores ativos…"; "O Mestre precisa criar um vínculo antes que este Treinador…"; "Acesso negado: este praticante…"; "A responsabilidade por este praticante mudou…" | "Aluno"; "Alunos indisponíveis…"; "Nenhum aluno disponível para o administrador"; "Nenhum aluno vinculado a este treinador"; "Os alunos vinculados a treinadores ativos…"; "O administrador precisa criar um vínculo antes que este treinador…"; "…este aluno…"; "…este aluno mudou…" |
| Autoria de treino | Só o professor administrador pode remover treinos. / Este treino foi criado por outro professor. Só quem o criou ou o professor administrador… | Só o administrador pode remover treinos. / …outro treinador. Só quem o criou ou o administrador… |
| Tela do aluno | Aguardando a prescrição do seu professor / Fale com seu professor para uma nova prescrição | …do seu treinador / Fale com seu treinador… |
| Acompanhamento | Sem professor responsável; Trajetória dos praticantes (leitor de tela); praticante(s) acompanhado(s); N praticante(s) (precisam de atenção); botão "Praticantes"; Buscar praticante / "Nome do praticante" | Sem treinador responsável; Trajetória dos alunos; aluno(s) acompanhado(s); N aluno(s); "Alunos"; Buscar aluno / "Nome do aluno" |
| Calendário de treinos concluídos | Praticante indisponível / Professor não registrado | Aluno indisponível / Treinador não registrado |
| Frequência anual (arquivo baixado sem nome) | frequencia-anual-praticante-ANO.png | frequencia-anual-aluno-ANO.png |
| Segurança dos dados | Backup integral de praticantes… / Só para o professor administrador. (Avançado e Dados guardados pelo nome) / "…não altera outros praticantes." (demonstração) | Backup integral de alunos… / Só para o administrador. / "…outros alunos." |
| Envio para a nuvem (aviso) | …sem praticante identificado pelo id… | …sem aluno identificado pelo id… |
| Nome padrão de treinador sem nome | Professor | Treinador (só quando o nome falta ao normalizar; nomes gravados não mudam) |
| Busca da escolha de perfil | achava "professor" e "mestre" | acha também pelo cargo que aparece: "treinador", "administrador" |

### Mapa de exibição (valor gravado → texto)
Em `src/compartilhado/utilitarios/rotulos-exibicao.mjs`:
- `CARGOS_EXIBICAO` / `rotuloCargoExibicao`: `Mestre`, `Mestre da Guilda`, `Mestre da Terra`, `Comandante da Forja`, `Professor administrador` → "Administrador"; `Professor`, `Professora`, `Conselheiro`, `Conselheira`, `Mentor`, `Mentora`, `Mentor/Mentora da Guilda`, `Treinadora` → "Treinador"; `Praticante` → "Aluno". Valor desconhecido (um nome digitado) volta como está. Usado no cartão da escolha de perfil (cargo e texto alternativo do avatar), na busca da escolha de perfil, na lista de treinadores ativos e ocultos e na janela de ação do treinador.
- `descricaoConquistaExibicao`: além de "da família X" → "do grupo X", "o praticante" → "o aluno" (catálogos já gravados guardam "Treinos em que o praticante marcou…").
- `ROTULO_PROFESSOR` (`src/funcionalidades/treinadores/perfis-treinador.mjs`) continua "Professor": é o valor que a normalização grava em `roleLabel`; a tela mostra "Treinador" pelo mapa.
- O perfil do administrador (`guildMasterProfile`, `src/funcionalidades/alunos/perfis-selecao.mjs`) não é gravado: nome, `roleLabel` e `className` passaram a "Administrador" direto no código. O id `guild-master` não mudou.

### Deixado como está de propósito
- Ids, chaves, papéis e campos: `guild-master`, `counselor`, `practitioner`, `practitionerIds`, `practitionerIdsArquivados`, chaves `terra-*`, contagem de PIN `professor:<id>`, parâmetro antigo de endereço `?praticante=`, classes CSS (`assisted-master-*`, `practitioner-*`, `teacher-*`, `master-*`), arquivos de avatar (`mestre-ricardo-rr.png`, `conselheira-pro-dai.png`, `conselheiro-alisson-baxo.png`), nomes de função (`limparPerfilProfessor`, `alunosGuardadosDoProfessor`, `completarRolePraticante`, `MENSAGEM_TREINO_DE_OUTRO_PROFESSOR`).
- Valores gravados: `roleLabel` "Professor", `presentation` "Conselheira/Conselheiro", nomes de treinador já gravados (inclusive "Conselheira"), descrições de conquista já gravadas. Só a exibição troca.
- Modelo de teste `initialPerfisTreinador` (nome e classe "Treinadora"): o app não cria esse perfil desde este lote; só os testes o usam.
- "Treinador"/"Treinadores" com maiúscula no meio de frase que este lote não reescreveu ("Resolva editando um dos Treinadores", "Meu avatar de Treinador", "Avatares dos Treinadores").
- Vocabulário de jogo (XP, Quest, Forja, Escudeiro, metas, grupos, Classe, conquistas, Experiência, Nível) e "Marcos" (aluno de teste e plano de ciclo).
- Comentários de código e nomes de teste.
- **Jogo Kids** (ali "praticante" é a criança; não mexido). Textos visíveis com as palavras, e sugestão:

| Arquivo:linha | Texto | Sugestão |
|---|---|---|
| `src/funcionalidades/kids/componentes/KidsJogo.tsx:232` | + Adicionar praticante | + Adicionar criança |
| `src/funcionalidades/kids/componentes/KidsJogo.tsx:252` | + Adicionar praticante (tela "Nenhuma criança jogando agora.") | + Adicionar criança |
| `src/funcionalidades/kids/componentes/AreaZoom.tsx:174` | Peça a sua figurinha ao professor. | Peça a sua figurinha ao treinador. (ou "ao Professor Terra.", se for o personagem) |
| `src/funcionalidades/kids/config/temporada-1.mjs:133` | Ache um objeto verde e mostre para o professor. | …mostre para o treinador. |
| `src/funcionalidades/kids/componentes/JogoMapa.tsx:93` | Volte à Vila e fale com o Professor Terra! | manter: "Professor Terra" é o nome do personagem |
| `src/funcionalidades/kids/componentes/TelaConclusao.tsx:31` | O Professor Terra diz: … | manter (personagem) |
| `src/funcionalidades/kids/registro-sessao.mjs:7` | a sessão não terminou (falta falar com o Professor Terra) | manter (personagem; mensagem de erro técnica) |
