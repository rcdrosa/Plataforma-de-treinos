# Fase de teste da nuvem

## O que há na nuvem agora
- 15 documentos (alunos de demonstração Ana, Carlos, Luiza, Marcos, Beatriz, Davi + 2 perfis de teste, biblioteca de treinos, catálogo, ciclos, frequência) e 7 registros de treino. Tudo fictício, gerado pelo próprio app. PIN dos alunos: 0000.
- Inserido por `dados-ficticios.sql` (idempotente: `on conflict do nothing`).

## Botão "Registrar erro"
- Aparece em todas as telas depois do login (canto direito, acima do rodapé no celular).
- O Ricardo descreve o problema e clica em **Registrar erro**: grava em `public.terra_relatos_erro` com tela, endereço (senhas/PIN/tokens do endereço são mascarados), perfil (só papel e id), navegador, versão e os últimos erros do console.
- **Copiar relato** copia o mesmo texto para colar em outro lugar. Se a nuvem falhar, o texto fica na caixa.
- Desligar: variável `NEXT_PUBLIC_TERRA_RELATOS=0` no build, ou remover `<RelatarErro />` de `CloudGate.tsx`. Remover a tabela: `drop table public.terra_relatos_erro;`.

## Ler os relatos (pelo conector do Supabase, no chat)
```sql
select criado_em, status, tela, descricao, perfil, url, console_erros
from public.terra_relatos_erro order by criado_em desc;
```
Marcar: `update public.terra_relatos_erro set status='visto' where id='...';` (status: novo, visto, resolvido; campo `nota` livre).

## Apagar os dados fictícios depois
Rodar `apagar-dados-ficticios.sql` (só com OK do Vinicius) **e** limpar os dados do site em cada aparelho que já abriu o app.
