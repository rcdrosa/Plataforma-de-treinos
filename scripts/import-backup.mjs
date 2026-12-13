#!/usr/bin/env node
// RPG TERRA — importa um backup (.terra; o formato antigo .rpgterra continua aceito) para o Supabase do Ricardo.
// Os documentos sobem SEMPRE com os nomes novos (terra-*): um backup antigo é convertido antes (backup-legado).
// Fica em scripts/import-backup.mjs do repositório. Roda no computador (Node 22+), não no site.
//
// Uso (PowerShell, na pasta do repositório):
//   node scripts/import-backup.mjs "C:\caminho\terra-backup-....terra" --dry-run
//   node scripts/import-backup.mjs "C:\caminho\terra-backup-....terra"
//   (acrescente --sobrescrever para trocar documentos que já existem no Supabase)
//
// Variáveis de ambiente (nenhuma é gravada em arquivo):
//   SUPABASE_URL              https://xxxx.supabase.co
//   SUPABASE_PUBLISHABLE_KEY  a chave publicável (anon) do projeto
//   TERRA_LOGIN_EMAIL / TERRA_LOGIN_PASSWORD   o login compartilhado da equipe
//   BACKUP_PASSWORD           senha do backup (se faltar, o script pergunta, sem mostrar na tela)
//
// Segurança: usa o login da equipe + RLS. NÃO usa service-role. Não imprime valores
// de documentos (só contagens). --dry-run não precisa de credenciais do Supabase e não escreve nada.

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { readValidatedBackupFile } from "../src/funcionalidades/backup/verificacao-backup.mjs";
import { createRestWriter, planImport, runImport, summarize } from "../src/funcionalidades/nuvem/importacao-nuvem.mjs";

export { HISTORICO_KEY, createRestWriter, planImport, runImport, summarize, toJsonbValue } from "../src/funcionalidades/nuvem/importacao-nuvem.mjs";

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) { rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(question); }; }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write("\n"); resolve(answer); });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  const dry = args.includes("--dry-run"), overwrite = args.includes("--sobrescrever");
  if (!file) { console.error('Uso: node scripts/import-backup.mjs "<arquivo.terra ou .rpgterra>" [--dry-run] [--sobrescrever]'); process.exit(2); }
  const password = process.env.BACKUP_PASSWORD || await ask("Senha do backup: ", { hidden: true });
  const info = await stat(file);
  const { payload, summary } = await readValidatedBackupFile({ file: { name: path.basename(file), size: info.size, text: () => readFile(file, "utf8") }, password });
  console.log(`Backup verificado (criado em ${summary.createdAt}; integridade aprovada: ${summary.integrityApproved}).`);
  const plan = planImport(payload);
  const s = summarize(plan);
  console.log(JSON.stringify(s, null, 2));
  if (dry) { console.log("\n--dry-run: nada foi gravado."); return; }

  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) { console.error("Faltam SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY."); process.exit(2); }
  const email = process.env.TERRA_LOGIN_EMAIL || await ask("E-mail do login da equipe: ");
  const loginPassword = process.env.TERRA_LOGIN_PASSWORD || await ask("Senha do login da equipe: ", { hidden: true });
  const writer = createRestWriter({ url, key, email, password: loginPassword });
  await writer.login();
  const result = await runImport(plan, writer, { overwrite, log: console.log });
  console.log("\nResultado:", JSON.stringify(result));
  const counts = await writer.counts();
  console.log("Conferência no Supabase:", JSON.stringify(counts));
  const ok = counts.historico >= plan.history.length && counts.documentos >= plan.docs.length - result.jaExistiam.length;
  if (result.jaExistiam.length) console.log(`\n${result.jaExistiam.length} documento(s) já existiam e foram mantidos. Use --sobrescrever para trocá-los.`);
  console.log(ok ? "\nOK: contagens conferem." : "\nATENÇÃO: as contagens não batem. Não troque o app para o Supabase ainda.");
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(`Erro: ${error.message}`); process.exit(1); });
}
