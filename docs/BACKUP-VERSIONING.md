# Versionamento do backup local

O contrato serializado atual é o v1: envelope `terra-backup-criptografado` v1, payload `terra-backup` v1 e canonicalização `terra-json-canonico-v1`, em arquivo `.terra`. O v1 antigo (envelope `rpg-terra-encrypted-backup`, payload `rpg-terra-backup`, canonicalização `rpg-terra-canonical-json-v1`, arquivo `.rpgterra`) continua sendo lido para sempre: `src/funcionalidades/backup/backup-legado.mjs` confere os hashes como foram gravados e converte para o atual. A matriz executável fica em `src/funcionalidades/backup/compatibilidade-backup.mjs` e é usada antes da descriptografia e novamente antes da validação integral do payload. Backups v1 produzidos antes desta política continuam válidos: nenhum campo foi acrescentado ao arquivo.

## Matriz de compatibilidade

| Envelope | Payload | Canonicalização | Resultado |
| --- | --- | --- | --- |
| v1 | v1 | canonical-json-v1 | aceito e validado integralmente |
| futura desconhecida | qualquer | qualquer | recusado antes de mutação |
| anterior inexistente | qualquer | qualquer | recusado como não suportado |
| ausente, inválida ou combinação não registrada | qualquer | qualquer | recusado antes de mutação |

Não existe v0 e o registro de produção de conversores começa vazio. Um conversor futuro deve declarar origem, destino, contrato, validação de entrada, função pura e validação de saída. O registro recusa duplicidade, ambiguidade e ciclos; resolve uma única rota determinística, trabalha sobre cópias em memória e exige validação final antes de qualquer gravação. Conversores sintéticos pertencem somente aos testes.

## Versões independentes

Versões serializadas (envelope, payload e canonicalização), versões físicas (IndexedDB de conquistas especiais e banco técnico de recuperação) e revisões internas (catálogo, políticas, journal, assets, validadores e conversores) têm responsabilidades distintas. A associação atual está em `BACKUP_COMPONENT_VERSIONS`; revisões internas não criam campos obrigatórios no v1. Assets permanecem apenas referenciados por versão/temporada, quantidade e hash.

## Política de evolução

Todo dado persistido novo precisa declarar chave estável, classificação, sensibilidade, inclusão/exclusão, codec, versão, hash/integridade, validação, ordem de restauração, relações e testes de exportação, verificação, restauração e rollback. Uma chave `terra-*` (ou `rpg-terra-*`) sem catálogo bloqueia a captura, portanto dados novos não são omitidos silenciosamente.

- Correção interna que mantém a representação e as invariantes: mantém as versões serializadas e incrementa apenas a revisão interna relevante quando útil.
- Nova chave ou mudança de política/codec compatível com o mesmo formato: atualiza catálogo/política e sua revisão, com cobertura completa; se backups v1 antigos deixarem de ser interpretáveis, exige novo payload.
- Mudança estrutural do conteúdo descriptografado: incrementa o payload e requer matriz explícita; conversor só existe quando a conversão pura pode preservar integralmente o contrato.
- Mudança no cabeçalho autenticado, KDF, cifra ou empacotamento: incrementa o envelope.
- Mudança que não pode ser convertida sem perda ou ambiguidade: é incompatível e deve ser recusada.

`extensions` v1 é o único ponto extensível: deve continuar sendo um objeto JSON autenticado, limitado pelos limites estruturais e de tamanho. Ele pode carregar metadados opcionais que não alterem interpretação, segurança, integridade ou restauração. Não pode introduzir chaves persistidas, substituir seções críticas, mudar versões, algoritmos, hashes, relações ou políticas. Campos críticos desconhecidos fora de `extensions` são recusados.
