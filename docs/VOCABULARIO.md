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
