export type BackupVerificationSummary={createdAt:string;formatVersion:number;applicationVersion:string;localStorageDocuments:number;specialDefinitions:number;specialGrants:number;specialImages:number;testDataIncluded:boolean;avatarsCompatible:boolean;achievementsCompatible:boolean;integrityApproved:boolean;encryptionApproved:boolean;relationsApproved:boolean};
export declare class BackupVerificationError extends Error{code:string;constructor(code:string)}
export declare function verifyBackupFile(options:{file:File|{name:string;size:number;text():Promise<string>};password:string;cryptoApi?:Crypto}):Promise<BackupVerificationSummary>;
export declare function readValidatedBackupFile(options:{file:File|{name:string;size:number;text():Promise<string>};password:string;cryptoApi?:Crypto}):Promise<{payload:unknown;summary:BackupVerificationSummary}>;
export declare function backupVerificationErrorMessage(error:unknown):string;
export declare function parseAndValidateEnvelope(text:string):unknown;
export declare function strictBase64(value:string,code?:string):Uint8Array;
export declare function validateBackupPayload(payload:unknown,cryptoApi?:Crypto):Promise<BackupVerificationSummary>;
export declare function validateLocalStorageSection(section:unknown,cryptoApi?:Crypto):Promise<true>;
export declare function validateDatabase(database:unknown,cryptoApi?:Crypto):Promise<true>;
export declare function validateRelations(documents:unknown[],database:unknown):true;
