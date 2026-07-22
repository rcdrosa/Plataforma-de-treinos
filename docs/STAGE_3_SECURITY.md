# Etapa 3 — portais, autenticação e isolamento

## Status e fronteira

A Etapa 3 adiciona uma fronteira Supabase ao aplicativo Vinext/Cloudflare existente. Os novos perfis, papéis, academias, atribuições e eventos de auditoria são protegidos por Auth e RLS. Os dados de treino existentes continuam no `localStorage`/D1 e **não** ganham proteção RLS até a migração da Etapa 4. O botão de legado existe para preservar o comportamento atual e usa apenas dados locais de demonstração.

Nenhum dado real é semeado por esta etapa. A migration e os testes usam somente endereços `.invalid` e UUIDs controlados.

## Recurso de ciclo menstrual suspenso

O aplicativo não solicita, exibe, grava nem processa dados de ciclo menstrual e não altera cargas ou treinos com base neles. A chave legada de `localStorage` não é lida nem removida, evitando exclusão destrutiva de dados locais preexistentes; tipos e regras antigas permanecem dormentes somente por compatibilidade técnica. Uma eventual retomada exige etapa própria de privacidade, consentimento, anamnese e tratamento de dados sensíveis de saúde antes de qualquer coleta ou uso.

## Autenticação e sessões

- Praticante e Conselheiro possuem um usuário individual em Supabase Auth. O cliente escolhe um perfil público limitado ao código da academia e envia o PIN somente à Edge Function `pin-login`.
- A seleção pública passa pela Edge Function `portal-profiles`, limitada a cinco consultas por origem em 15 minutos. Ela expõe somente o nome de exibição e um token opaco aleatório válido por cinco minutos; UUID e alias internos não chegam ao navegador. Códigos válidos e inválidos usam o mesmo formato de resposta. O `portal_code` é um localizador compartilhado, não uma senha; sua descoberta pode revelar os nomes de exibição intencionalmente usados na tela de seleção.
- A função combina `profile_id`, versão da credencial e PIN usando HMAC-SHA-256 com `TERRA_PIN_PEPPER`, disponível apenas como secret da função. A senha forte derivada é validada pelo fluxo oficial `signInWithPassword`; o Auth armazena apenas bcrypt.
- O PIN não é armazenado pelo schema da aplicação, devolvido, auditado ou registrado em logs. A chave `service_role` existe apenas nas Edge Functions.
- O Mestre usa e-mail/senha diretamente no Supabase Auth. A autorização não consulta `user_metadata`; ela resolve `auth.uid()` na tabela `profiles`.
- A sessão recebida é uma sessão Auth normal, individual, com access e refresh token. O SDK restaura e renova a sessão. Logout usa escopo global.
- Redefinir PIN usa uma saga fail-closed. `prepare_pin_reset` grava uma operação `pending` e a versão futura sem alterar a versão ativa; um índice parcial e o lock da credencial recusam qualquer segunda operação enquanto ela estiver pendente. O operation ID é validado antes e depois da mudança no Auth, antes da revogação e antes da finalização. Não há takeover durante a janela executável: como o Auth externo não oferece compare-and-swap por fencing token, um lease curto reabriria a corrida. Uma operação pendente há mais de dez minutos pode ser recuperada pelo Mestre; esse prazo excede o limite oficial atual de 400 segundos do Edge Runtime, garantindo que o worker antigo já foi terminado antes da nova mutação Auth. Mudança futura desse limite exige revisar este gate. Enquanto o estado não for `active`, login e helpers RLS recusam o perfil. Depois da alteração no Auth e da revogação das sessões, `finalize_pin_reset` promove a versão e grava a auditoria na mesma transação SQL. Falhas anteriores ao Auth restauram o estado ativo; falhas posteriores colocam uma senha aleatória de recuperação, revogam sessões por melhor esforço e mantêm `recovery_required` até nova redefinição pelo Mestre. Nenhum sucesso é devolvido antes da finalização.

## Proteção contra força bruta

`pin-login` aplica, em uma janela móvel de 15 minutos, limites de cinco falhas por combinação perfil/origem, dez por perfil entre todas as origens e vinte por origem entre todos os perfis. A reserva é transacional e usa advisory locks por perfil e origem, portanto rajadas paralelas não ultrapassam os limites. Cada token de seleção permite no máximo três tentativas atômicas dentro de cinco minutos, preservando correção de digitação sem replay ilimitado. A origem é armazenada apenas como SHA-256 com pepper. Respostas de credencial são genéricas. Eventos de bloqueio não contêm PIN.

O código hospedado usa o último valor de `x-forwarded-for`, aquele adjacente ao gateway, e nunca o primeiro valor fornecido pelo cliente. A documentação oficial confirma que toda chamada passa pelo Edge gateway, mas não publica um contrato estável que garanta qual header contém o IP normalizado. Antes do deploy, é gate obrigatório confirmar em projeto não produtivo que o gateway sobrescreve ou acrescenta esse valor; o gateway/WAF deve manter rate limiting próprio. Mesmo se a origem for falsificada, o limite agregado de dez falhas por perfil continua independente dela.

As criações e edições administrativas usam RPCs transacionais que escrevem perfil, credencial e auditoria juntas. A identidade Auth de um novo perfil nasce com senha aleatória e banimento efetivo; o perfil SQL nasce inativo. Somente depois da transação SQL confirmada a função aplica a credencial derivada, ativa o perfil e remove o banimento como última operação. Portanto, falha da transação ou da exclusão nunca transforma a identidade órfã em utilizável. Se a preparação/ativação Auth falhar depois da transação, o perfil fica inativo e só o Mestre pode reenviar o PIN pelo caminho server-side de recuperação. Falha da remoção cria pendência server-side sem credenciais para reconciliação.

## Autorização e matriz

| Ação | Praticante | Conselheiro | Mestre |
| --- | --- | --- | --- |
| Ver próprio perfil | sim | sim | sim |
| Ver outro Praticante | não | somente atribuído atualmente | somente da própria academia |
| Ver outra academia | não | não | não |
| Atribuir/transferir | não | não | sim, via RPC atômica |
| Ler auditoria | não | não | própria academia |
| Redefinir PIN | não | não | própria academia, via Edge Function |

As helpers RLS ficam no schema não exposto `private`, têm `search_path = ''` e grants mínimos. Isso evita a recursão clássica entre membership e policies: a policy chama uma função controlada que lê `profiles`/`trainer_assignments`, em vez de `profiles` depender recursivamente de sua própria policy. Não há `is_gym_member()` preexistente neste repositório; a migration não o cria.

`trainer_assignments` é histórico append-only para clientes. Um índice único parcial garante no banco no máximo uma atribuição atual (`ended_at is null`) por Praticante. A RPC `transfer_member` encerra a relação anterior e cria a nova na mesma transação, sem alterar histórico ou autoria anteriores.

## Implantação controlada

1. Configure um projeto Supabase não produtivo e confirme o project ref antes de `supabase link`.
2. Aplique a migration com o CLI e execute `supabase test db` e `supabase db advisors`.
3. Configure `TERRA_PIN_PEPPER` com pelo menos 32 caracteres aleatórios e publique `pin-login` e `reset-pin`.
4. Configure somente URL e publishable key no navegador. Nunca exponha `service_role` ou secret key.
5. Provisione usuários Auth individualmente no servidor. Para PINs, calcule a mesma derivação na função administrativa; nunca grave o PIN em seed ou SQL.
6. Ajuste expiração e política de sessão no Auth, teste logout/reset em múltiplos dispositivos e só então habilite o portal para usuários reais. A suíte local `npm run test:auth` cobre reset, access/refresh tokens anteriores, logout, expiração e os três limites de força bruta.

Não há aplicação remota nesta etapa local. Os testes pgTAP e de Auth/Edge Functions usam somente a stack Docker local e identidades `.invalid` descartáveis.

## Referências oficiais consultadas (21/07/2026)

- Supabase Auth, sessões, logout e `signInWithPassword`.
- Row Level Security, views `security_invoker`, segurança da Data API e RBAC.
- Auth Hooks e custom access token hooks (avaliados, não necessários para este desenho).
- Edge Functions, secrets e rate limits do Auth.
- Segurança de senha/bcrypt e administração server-side de usuários.
- Changelog e releases do CLI; o projeto fixa o CLI 2.109.1.

Itens futuros: avatares exclusivos do Mestre/Conselheiro, exibição ampliada desses perfis e novas classes. A migração dos aproximadamente 50 Praticantes e de seus treinos/cargas pertence à Etapa 4.
