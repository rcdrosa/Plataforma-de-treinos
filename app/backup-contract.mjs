import { AVATAR_ASSET_AGGREGATE_SHA256 } from "./avatar-asset-hashes.mjs";
import { ACHIEVEMENT_EMBLEM_AGGREGATE_SHA256, ACHIEVEMENT_EMBLEM_ASSET_COUNT } from "./achievement-emblems.mjs";

export const BACKUP_FORMAT="rpg-terra-backup",BACKUP_FORMAT_VERSION=1;
export const BACKUP_ENVELOPE_FORMAT="rpg-terra-encrypted-backup",BACKUP_ENVELOPE_VERSION=1;
export const BACKUP_CANONICALIZATION="rpg-terra-canonical-json-v1";
export const BACKUP_MIME="application/vnd.rpg-terra.backup+json";
export const BACKUP_KDF=Object.freeze({name:"PBKDF2",hash:"SHA-256",iterations:600000,saltBytes:16});
export const BACKUP_CIPHER=Object.freeze({name:"AES-GCM",keyBits:256,ivBytes:12});
export const BACKUP_VERIFICATION_LIMITS_V1=Object.freeze({maxFileBytes:256*1024*1024,maxCiphertextBytes:192*1024*1024,maxDocuments:28,maxDatabases:1,maxStores:2,maxRecordsPerStore:100000,maxBinaries:10000,maxImageBytes:5*1024*1024,maxTotalDeclaredBytes:256*1024*1024,maxDepth:40,maxStringChars:192*1024*1024,maxObjectEntries:250000});
export const BACKUP_COMPONENT_VERSIONS=Object.freeze({serialized:Object.freeze({envelope:1,payload:1,canonicalization:BACKUP_CANONICALIZATION}),physical:Object.freeze({specialAchievementDatabase:2,recoveryDatabase:1}),internal:Object.freeze({storageCatalog:1,keyPolicies:1,journal:1,assetReferences:1,validators:1,converterRegistry:1})});
export const BACKUP_V1_IDENTITY=Object.freeze({format:BACKUP_ENVELOPE_FORMAT,envelopeVersion:BACKUP_ENVELOPE_VERSION,internalFormat:BACKUP_FORMAT,internalVersion:BACKUP_FORMAT_VERSION});
export const BACKUP_V1_HEADER=Object.freeze({...BACKUP_V1_IDENTITY,algorithm:Object.freeze({name:BACKUP_CIPHER.name,keyBits:BACKUP_CIPHER.keyBits}),kdf:Object.freeze({name:BACKUP_KDF.name,hash:BACKUP_KDF.hash,iterations:BACKUP_KDF.iterations})});

const include=["rpg-terra-master-profile-v1","rpg-terra-practitioners","rpg-terra-teachers-v1","rpg-terra-exercise-catalog","rpg-terra-exercise-quarantine-v1","rpg-terra-exercise-filter-options-v1","rpg-terra-exercise-notes","rpg-terra-workout-library","rpg-terra-workout-quarantine-v1","rpg-terra-workout-archive-snapshots-v1","rpg-terra-cycle-plans","rpg-terra-training-log","rpg-terra-workout-history","rpg-terra-exercise-loads","rpg-terra-exercise-substitutions","rpg-terra-achievement-catalog-v1","rpg-terra-achievement-activations-v1","rpg-terra-test-achievement-activations-v1","rpg-terra-achievement-inventory-v1","rpg-terra-achievement-notifications-v1","rpg-terra-xp-reward-state-v1","rpg-terra-demo-practitioners-v44","rpg-terra-default-pin-v1","rpg-terra-demo-sequences-v22","rpg-terra-demo-cycles-v44","rpg-terra-demo-activities-v44","rpg-terra-demo-achievements-v44","rpg-terra-privacy-cleanup-v1"];
export const BACKUP_RESTORATION_JOURNAL_KEY="rpg-terra-pending-data-restoration-v1";
const transient=["rpg-terra-pending-workout-library-mutation-v1","rpg-terra-pending-workout-completion-v1","rpg-terra-pending-exercise-catalog-transfer-v1",BACKUP_RESTORATION_JOURNAL_KEY];
const exclude=["rpg-terra-training-sync-pulse","rpg-terra-access-session-v1","rpg-terra-sync-queue-v1","rpg-terra-sync-base-v1","rpg-terra-local-before-cloud-v1"];
const forbidden=["rpg-terra-menstrual-settings","rpg-terra-demo-menstrual-v44","rpg-terra-achievements"];
export const BACKUP_STORAGE_CATALOG=Object.freeze(Object.fromEntries([...include.map(key=>[key,"include"]),...transient.map(key=>[key,"transient-blocking"]),...exclude.map(key=>[key,"exclude"]),...forbidden.map(key=>[key,"forbidden-legacy"])]));
export const BACKUP_INCLUDED_KEYS=Object.freeze(include);
export const BACKUP_STORAGE_DESCRIPTORS=Object.freeze({"rpg-terra-demo-achievements-v44":Object.freeze({dataClass:"test-seed-marker",testData:true,legacy:true})});
export const BACKUP_OFFICIAL_ASSETS=Object.freeze({avatars:{season:"season-1",catalogVersion:1,count:135,aggregateSha256:AVATAR_ASSET_AGGREGATE_SHA256,path:"public/avatars/season-1"},achievements:{version:"v1",count:ACHIEVEMENT_EMBLEM_ASSET_COUNT,aggregateSha256:ACHIEVEMENT_EMBLEM_AGGREGATE_SHA256,path:"public/achievements/v1"}});

export const BACKUP_LEGACY_OFFICIAL_ASSETS=Object.freeze({...BACKUP_OFFICIAL_ASSETS,achievements:Object.freeze({...BACKUP_OFFICIAL_ASSETS.achievements,count:73,aggregateSha256:"d0f841e6d8425d10a86bd5e2f3dc4d7ba4a2e3776a9b70236e4eac3e8f0e8205"})});
