# RPG TERRA 1.0 — Manual rápido de operação local

Este manual vale para o uso LOCAL no computador da academia. O site publicado (GitHub Pages, com nuvem) tem outro endereço e outro login; veja docs/PUBLICACAO.md.

Este manual é para o uso diário do RPG TERRA no computador da academia.

## Como iniciar

1. Abra o arquivo `iniciar.bat` na pasta do RPG TERRA.
2. Aguarde o terminal informar o endereço do aplicativo.
3. No navegador e perfil usados habitualmente na academia, acesse [http://localhost:5173/](http://localhost:5173/).
4. Mantenha a janela do terminal aberta enquanto estiver usando o aplicativo.

## Como encerrar

1. Volte à janela do terminal que iniciou o RPG TERRA.
2. Pressione `Ctrl+C` para encerrar o servidor.
3. Se o terminal pedir confirmação, confirme o encerramento.

Fechar somente a aba do navegador **não encerra o aplicativo**. O servidor continua ativo até ser encerrado no terminal.

## Depois de reiniciar o Windows

O RPG TERRA não inicia automaticamente. Depois de reiniciar o computador, abra novamente `iniciar.bat`, aguarde o endereço aparecer no terminal e acesse [http://localhost:5173/](http://localhost:5173/) no navegador e perfil habituais.

## Use sempre o mesmo navegador, perfil e endereço

Os dados locais dependem do usuário do Windows, do navegador, do perfil do navegador e do endereço usado. Para encontrar os mesmos praticantes e treinos, use sempre:

- o mesmo usuário do Windows;
- o mesmo navegador;
- o mesmo perfil do navegador;
- o endereço `http://localhost:5173/`.

Se alunos, treinos ou registros não aparecerem, **pare e confira esses quatro itens**. Não recadastre pessoas e não restaure um backup por impulso, pois os dados podem apenas estar em outro usuário do Windows, perfil ou endereço.

## Backup ao fim de cada dia de uso

Na área do Mestre, abra **Segurança dos Dados** e siga esta ordem:

1. Em **Gerar backup**, informe e confirme a senha e clique em **Gerar backup seguro**.
2. Localize no computador o arquivo com extensão `.terra` que foi baixado (backups antigos, `.rpgterra`, também servem).
3. Em **Verificar backup**, clique em **Selecionar backup** e escolha esse arquivo.
4. Informe a senha do arquivo e clique em **Verificar backup**.
5. Confirme que aparece a mensagem **“Backup válido: integridade e compatibilidade confirmadas.”**
6. Guarde uma cópia do arquivo fora deste computador, em um local seguro.

Mantenha pelo menos:

- os últimos **7 backups diários**;
- os últimos **4 backups semanais**.

Organize as cópias com data identificável. Guarde a senha separadamente dos arquivos de backup. Uma senha perdida não pode ser recuperada pelo aplicativo.

## Se a verificação do backup falhar

- Não apague nem substitua o backup anterior que já foi verificado.
- Não tente restaurar o arquivo que falhou.
- Preserve os arquivos envolvidos e anote a mensagem exibida.
- Investigue a causa antes de gerar substituições ou apagar qualquer cópia.

## Se a porta 5173 estiver ocupada

O endereço esperado é `http://localhost:5173/`. Se o terminal mostrar erro de porta em uso, ou qualquer outra porta, como `5174`, **não cadastre nem altere dados em outro endereço**.

Encerre o servidor com `Ctrl+C` e peça a verificação do que está ocupando a porta 5173. O servidor local agora está configurado para recusar outra porta: se a 5173 estiver ocupada, ele para com erro em vez de abrir em outra.

## Em caso de problema

- Pare antes de cadastrar novamente, restaurar ou apagar dados.
- Anote o endereço exibido no navegador e a mensagem mostrada no terminal ou na tela.
- Confirme o usuário do Windows, o navegador, o perfil e o endereço usados habitualmente.
- Preserve o último backup verificado e todas as cópias recentes.
- Peça ajuda ao responsável pelo RPG TERRA antes de limpar dados do navegador, reinstalar programas, mover a pasta do projeto ou restaurar um backup.
