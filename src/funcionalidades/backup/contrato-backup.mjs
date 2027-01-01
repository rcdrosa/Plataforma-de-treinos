import { AVATAR_ASSET_AGGREGATE_SHA256 } from "../gamificacao/hashes-arquivos-avatar.mjs";
import { EMBLEMA_CONQUISTA_AGGREGATE_SHA256, EMBLEMA_CONQUISTA_ASSET_COUNT } from "../gamificacao/emblemas-conquista.mjs";
import { CHAVES_ANTIGAS_PROIBIDAS, MAPA_CHAVES, MARCA_MIGRACAO } from "../../compartilhado/armazenamento/mapa-legado.mjs";

export const BACKUP_FORMAT="terra-backup",BACKUP_FORMAT_VERSION=1;
export const BACKUP_ENVELOPE_FORMAT="terra-backup-criptografado",BACKUP_ENVELOPE_VERSION=1;
export const BACKUP_CANONICALIZATION="terra-json-canonico-v1";
export const BACKUP_MIME="application/vnd.terra.backup+json";
export const BACKUP_EXTENSION=".terra";
// NÃO renomear: contrato de leitura de backups antigos (gerados antes da renomeação, com chaves rpg-terra-*).
// O leitor do formato antigo fica para sempre; os backups novos usam só os nomes acima.
export const LEGACY_BACKUP_FORMAT="rpg-terra-backup",LEGACY_BACKUP_ENVELOPE_FORMAT="rpg-terra-encrypted-backup",LEGACY_BACKUP_CANONICALIZATION="rpg-terra-canonical-json-v1",LEGACY_BACKUP_MIME="application/vnd.rpg-terra.backup+json",LEGACY_BACKUP_EXTENSION=".rpgterra";
export const BACKUP_KDF=Object.freeze({name:"PBKDF2",hash:"SHA-256",iterations:600000,saltBytes:16});
export const BACKUP_CIPHER=Object.freeze({name:"AES-GCM",keyBits:256,ivBytes:12});
export const BACKUP_VERIFICATION_LIMITS_V1=Object.freeze({maxFileBytes:256*1024*1024,maxCiphertextBytes:192*1024*1024,maxDocuments:28,maxDatabases:1,maxStores:2,maxRecordsPerStore:100000,maxBinaries:10000,maxImageBytes:5*1024*1024,maxTotalDeclaredBytes:256*1024*1024,maxDepth:40,maxStringChars:192*1024*1024,maxObjectEntries:250000});
export const BACKUP_COMPONENT_VERSIONS=Object.freeze({serialized:Object.freeze({envelope:1,payload:1,canonicalization:BACKUP_CANONICALIZATION}),physical:Object.freeze({specialAchievementDatabase:2,recoveryDatabase:1}),internal:Object.freeze({storageCatalog:1,keyPolicies:1,journal:1,assetReferences:1,validators:1,converterRegistry:1})});
export const BACKUP_V1_IDENTITY=Object.freeze({format:BACKUP_ENVELOPE_FORMAT,envelopeVersion:BACKUP_ENVELOPE_VERSION,internalFormat:BACKUP_FORMAT,internalVersion:BACKUP_FORMAT_VERSION});
export const BACKUP_V1_HEADER=Object.freeze({...BACKUP_V1_IDENTITY,algorithm:Object.freeze({name:BACKUP_CIPHER.name,keyBits:BACKUP_CIPHER.keyBits}),kdf:Object.freeze({name:BACKUP_KDF.name,hash:BACKUP_KDF.hash,iterations:BACKUP_KDF.iterations})});

const include=["terra-perfil-administrador-v1","terra-alunos","terra-treinadores-v1","terra-exercicios-catalogo","terra-exercicios-quarentena-v1","terra-exercicios-filtros-v1","terra-exercicios-notas","terra-biblioteca-treinos","terra-treinos-quarentena-v1","terra-treinos-arquivados-v1","terra-planos-ciclo","terra-registro-frequencia","terra-historico-treinos","terra-exercicios-cargas","terra-exercicios-substituicoes","terra-conquistas-catalogo-v1","terra-conquistas-ativacoes-v1","terra-conquistas-ativacoes-teste-v1","terra-conquistas-inventario-v1","terra-conquistas-notificacoes-v1","terra-xp-recompensas-v1","terra-demo-alunos-v44","terra-pin-padrao-v1","terra-demo-sequencias-v22","terra-demo-ciclos-v44","terra-demo-atividades-v44","terra-demo-conquistas-v44","terra-limpeza-privacidade-v1"];
export const BACKUP_RESTORATION_JOURNAL_KEY="terra-pendente-restauracao-dados-v1";
const transient=["terra-pendente-biblioteca-treinos-v1","terra-pendente-conclusao-treino-v1","terra-pendente-transferencia-exercicios-v1",BACKUP_RESTORATION_JOURNAL_KEY];
// terra-tentativas-pin-v1 (C3): erros de PIN e bloqueio de 1 minuto, só deste navegador (fora do backup e da nuvem).
// terra-ultima-copia-v1 (C17): data da última cópia de segurança gerada neste navegador (src/funcionalidades/backup/ultima-copia.mjs).
// terra-versao-minima-v1 (F2, segundo lote): versão mínima do site. É a ÚNICA "exclude" que sincroniza com a nuvem
// (SYNCED_DOCUMENT_KEYS a acrescenta à parte); fica fora do backup de propósito: incluí-la mudaria a lista de 28 chaves
// e os backups antigos deixariam de passar na verificação, e restaurar uma cópia não deve baixar a versão mínima.
// terra-kids-* (Jogo Kids): o jogo em andamento (abas, sorteios, névoa) e, no modo local, as crianças, os treinos e
// as sessões. Só deste navegador: com a nuvem ligada as crianças e as sessões vão para as tabelas kids_* do Supabase.
// Planeta Terrinha (006): no modo local também os exercícios Kids, as filas e as partidas salvas, e a escolha
// "música desligada" (técnica). Mesma classificação das outras terra-kids-*.
// terra-kids-lugares-v1 (M-20261225-02): no modo local, a lista dos lugares dos baús (com as senhas); só deste
// navegador, como as outras terra-kids-* (na nuvem ela fica na tabela kids_lugares_reais, só para a equipe).
// terra-nuvem-base-valores-v1 (M-20261231-01, Item 1): o texto de cada documento na última vez em que este navegador e a
// nuvem estavam iguais (a "base" da junção por aluno). Técnica, só deste navegador, como terra-nuvem-base-v1.
// terra-blocos-marcados-v1 (M-20270101-01, E6): os blocos já marcados do treino em andamento, para reabrir onde parou
// (src/funcionalidades/treinos/blocos-marcados.mjs). Só deste navegador: em outro computador o treino recomeça do zero.
const exclude=["terra-sinal-sincronizacao-treino","terra-sessao-acesso-v1","terra-nuvem-fila-v1","terra-nuvem-base-v1","terra-nuvem-base-valores-v1","terra-local-antes-da-nuvem-v1","terra-tentativas-pin-v1","terra-ultima-copia-v1","terra-blocos-marcados-v1","terra-versao-minima-v1","terra-base-zerada-v1","terra-base-epoca-vista-v1","terra-kids-jogo-v1","terra-kids-praticantes-v1","terra-kids-treinos-v1","terra-kids-sessoes-v1","terra-kids-exercicios-v1","terra-kids-filas-v1","terra-kids-partidas-v1","terra-kids-musica-v1","terra-kids-lugares-v1"];
const forbidden=[...CHAVES_ANTIGAS_PROIBIDAS];
// Chaves antigas já copiadas para os nomes novos pela migração: ficam no navegador (nunca apagadas), mas não entram no backup.
const legacyRenamed=Object.keys(MAPA_CHAVES);
exclude.push(MARCA_MIGRACAO);
export const BACKUP_STORAGE_CATALOGO=Object.freeze(Object.fromEntries([...include.map(key=>[key,"include"]),...transient.map(key=>[key,"transient-blocking"]),...exclude.map(key=>[key,"exclude"]),...forbidden.map(key=>[key,"forbidden-legacy"]),...legacyRenamed.map(key=>[key,"legacy-renamed"])]));
export const BACKUP_INCLUDED_KEYS=Object.freeze(include);
export const BACKUP_STORAGE_DESCRIPTORS=Object.freeze({"terra-demo-conquistas-v44":Object.freeze({dataClass:"test-seed-marker",testData:true,legacy:true})});
export const BACKUP_OFFICIAL_ASSETS=Object.freeze({avatars:{season:"season-1",catalogVersion:1,count:135,aggregateSha256:AVATAR_ASSET_AGGREGATE_SHA256,path:"public/avatars/season-1"},achievements:{version:"v1",count:EMBLEMA_CONQUISTA_ASSET_COUNT,aggregateSha256:EMBLEMA_CONQUISTA_AGGREGATE_SHA256,path:"public/achievements/v1"}});

export const BACKUP_LEGACY_OFFICIAL_ASSETS=Object.freeze({...BACKUP_OFFICIAL_ASSETS,achievements:Object.freeze({...BACKUP_OFFICIAL_ASSETS.achievements,count:73,aggregateSha256:"d0f841e6d8425d10a86bd5e2f3dc4d7ba4a2e3776a9b70236e4eac3e8f0e8205"})});
