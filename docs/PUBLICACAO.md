# Publicação do RPG TERRA (GitHub Pages + Supabase)

Endereço do site depois de publicado: **https://rcdrosa.github.io/Plataforma-de-treinos/**

O site é estático (GitHub Pages). Os dados ficam no Supabase, que é um banco compartilhado entre os computadores da equipe e usa um login único da equipe. Cada navegador guarda uma cópia local, que funciona como cache, para o app abrir rápido e continuar funcionando sem internet.

## 1. Configurar o GitHub (uma vez, feito pelo Ricardo)

1. No repositório, abra **Settings > Pages**. Em **Build and deployment > Source**, escolha **GitHub Actions**.
2. Abra **Settings > Secrets and variables > Actions** e vá na aba **Variables** (não é a aba *Secrets*). Clique em **New repository variable** e crie as duas:

   | Nome | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://wcglsitykeiuuzztokst.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | a chave **publicável** do projeto (começa com `sb_publishable_`) |

   Elas ficam em *Variables*, e não em *Secrets*, porque são públicas por natureza: qualquer pessoa que abrir o site consegue vê-las. A proteção dos dados não depende delas. Ela vem do login e das regras do banco (RLS).
   **Nunca** cadastre a chave `service_role` nem nenhuma `sb_secret_...`, nem em Variables, nem em Secrets.

   Se as duas Variables faltarem (ou a URL estiver fora do formato `https://xxxx.supabase.co`), o fluxo para no passo "Build do site estático" com a mensagem "Faltam as Variables…" e **nada é publicado**. Isso evita publicar sem querer um site sem a nuvem.
3. Depois que a branch for aceita na `main`, a aba **Actions** roda sozinha o fluxo **"Publicar no GitHub Pages"**. Ele faz tipos, lint, build, testes, build do site e publicação. Para publicar de novo sem mudar nada, use **Actions > Publicar no GitHub Pages > Run workflow**.
4. **Depois de cada merge na `main`, confira a publicação uma vez:** abra **Actions > Publicar no GitHub Pages**, veja se a última execução ficou verde (se não rodou, clique em **Run workflow**) e abra https://rcdrosa.github.io/Plataforma-de-treinos/ para conferir o site. Se a publicação falhar, o site anterior continua no ar; basta reverter o commit que quebrou e rodar de novo. Isso vale em especial depois de mudanças no próprio workflow (`.github/workflows/pages.yml`), como a troca de versões das actions e de permissões feita em 14/12/2026 (se o passo "configure-pages" falhar com 403, troque `pages: read` por `pages: write` no job `build`).

## 2. Primeiro uso: levar os dados do Ricardo para a nuvem

Os dados reais estão hoje no navegador onde o Ricardo usa o app. A nuvem começa vazia e **nada é enviado sozinho**. Enquanto ninguém fizer o envio confirmado abaixo, cada navegador continua só com os seus dados.

Atenção: o navegador guarda os dados **por endereço**. O site publicado (`rcdrosa.github.io`) é um endereço novo, então começa vazio e não enxerga os dados do app de sempre. Por isso o caminho é levar os dados por um arquivo de backup:

1. No app de sempre, onde estão os dados reais, gere um backup: **Segurança dos Dados > Gerar backup**. Guarde o arquivo fora do computador. Ele é a garantia de tudo.
2. Abra o site publicado e entre com o login da equipe. Aparece o aviso "A nuvem ainda está vazia…", e isso é esperado.
3. No site publicado, restaure o backup: **Segurança dos Dados > Restaurar backup**, com as confirmações de sempre.
4. Ainda no site publicado, vá em **Segurança dos Dados > Nuvem > Enviar os dados deste computador para a nuvem**. O app mostra um resumo: quantos documentos, registros de treino e imagens serão enviados. Marque a confirmação e clique em **Confirmar envio**.
5. No fim, o app confere na nuvem se cada item chegou e mostra "Envio concluído e conferido". Nada do computador é apagado ou alterado, e a partir daí a sincronização começa.

Alternativa para quem roda o app pelo próprio computador (`localhost:5173`): crie o arquivo `.env.cloud.local` copiando o `.env.example` e preenchendo a URL e a chave publicável. Depois rode `npm.cmd run dev:nuvem`, entre com o login da equipe e faça o passo 4. Esse caminho usa os dados que já estão naquele navegador, sem precisar restaurar.

## 3. Os outros computadores

Basta abrir o site e entrar com o login da equipe. O app carrega os dados da nuvem antes de abrir. Se aquele navegador já tinha dados diferentes, eles são guardados numa cópia local antes, e nada se perde.

## 4. Como a sincronização se comporta

- Cada alteração é salva na hora neste computador e enviada à nuvem em segundo plano.
- A cada 30 segundos, ao voltar para a janela e ao voltar a internet, o app busca o que outro computador mudou.
- **Sem internet:** aparece um aviso no topo, e as alterações ficam guardadas e sobem quando a conexão voltar, mesmo depois de fechar o navegador.
- **Duas pessoas mudaram a mesma coisa:** a nuvem não é sobrescrita. Aparece "Outra pessoa alterou isto. Recarregue para ver a versão mais nova." A versão deste computador fica guardada na fila de conflitos dele.
- Registros de treino removidos não são apagados de verdade no banco: ficam marcados como removidos e podem ser recuperados.
- **Sair da nuvem neste computador** (em Segurança dos Dados) encerra a sessão. Os dados locais continuam no navegador.

## 5. Teste rápido da nuvem (opcional, recomendado)

No PowerShell, na pasta do projeto:

```
npm.cmd run smoke:nuvem
```

O script pede o e-mail e a senha da equipe ali mesmo, sem mostrar o que é digitado e sem guardar nada. Ele grava e lê **só** o documento de teste `terra-teste-nuvem` (aceito pelo banco só depois do `supabase/migrations/002_terminologia.sql`) e confere login, acesso da equipe e controle de versão. Nenhum dado de praticante é lido ou alterado.

## 6. Segurança: o que saber

- **O repositório é público.** O código pode ser lido por qualquer pessoa, e por isso nenhuma senha ou chave secreta fica nele. Os arquivos `.env*` são ignorados pelo git, exceto o `.env.example`, que só tem os nomes das variáveis.
- **Cadastro de novos usuários no Supabase:** mesmo que o cadastro esteja ligado em *Authentication > Sign In / Providers*, um usuário novo **não vê nem altera nada**. As regras do banco (RLS) só liberam quem está na tabela `team_members`. Para fechar também essa porta, desligue **"Allow new users to sign up"** no painel do Supabase.
- Para liberar outra pessoa no login da equipe, use a função `add_team_member` descrita em `supabase/LEIA-ME.md`.

## 7. Endereços do site

Desde a renomeação (Etapa 4), as telas têm endereço próprio em português, sempre depois de `https://rcdrosa.github.io/Plataforma-de-treinos`:

- `/` seleção de perfil;
- `/aluno/<id>` (e `/perfil`, `/treino-de-hoje`, `/registros`, `/conquistas`);
- `/entrar/administrador` e `/entrar/treinador/<id>` (PIN);
- `/treinador` e as abas `/acompanhamento`, `/treinos`, `/exercicios`, `/treinadores`, `/alunos`, `/conquistas`, `/avatares`, `/seguranca-dados`;
- `/treinador/treinos/novo`, `/treinador/treinos/<id>/editar`;
- `/treinador/alunos/<id>/consulta?chave=…` (consulta do Mestre).

**Atualizar a página (F5) funciona em qualquer um deles.** O GitHub Pages não conhece esses caminhos e responde com o `404.html`; o build copia o `index.html` para o `404.html`, então o app abre e lê o endereço. O `npm.cmd run build:pages` falha se os dois arquivos ficarem diferentes.

**Favoritos e links antigos continuam valendo** (`?papel=guild-master`, `?area=treinador&aba=treinos`, `?area=criador-treino…`, `?perfil=…`, `?praticante=…`, `?registro=…`, `?consulta-perfil=…`): o app abre o mesmo destino e troca o endereço pelo novo, sem recarregar. Caminho desconhecido abre a seleção de perfil. Regras em `src/app/rotas.mjs`; lista completa em `docs/TELAS.md` > Endereços.

## 8. O que continua igual

- `npm.cmd run dev` abre o app em modo local, como antes, com os dados só no navegador.
- `npm.cmd run dev:nuvem` abre o app local já ligado à nuvem. Ele lê `.env.cloud.local`, que não vai para o git.
- O Worker e o banco D1 da Cloudflare continuam no projeto, mas o site publicado não os usa: com a nuvem ligada, o histórico de treinos vai para o Supabase.
