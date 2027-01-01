// Dados locais no navegador de verdade (Chrome sem janela + servidor de desenvolvimento):
//   F1 abertura do app: restauração pela metade bloqueia antes de montar o app; chaves antigas são migradas antes de o app ler;
//   F2 Segurança dos dados: só o Mestre vê backup/nuvem; gerar o backup só cria a chave da data da última cópia (C17), limpa a senha e não a escreve no console;
//   F3 "Está demorando…": com restauração ou migração pela metade, não oferece abrir com os dados deste computador;
//   F4 restauração completa pela tela: volta ao endereço do site, com a mensagem e os dados restaurados;
//   F5 D-06: o aluno não exclui registro; o Mestre assistido exclui; a consulta do Mestre é só leitura.
// Substitui testes que liam o código (restauracao-backup (antes backup-restoration), migracao-navegador, data-security-clarity, grimorio-d06-registro…).
// Contra o servidor local ou TERRA_E2E_URL (por exemplo o build do GitHub Pages servido localmente, com o subcaminho).
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { BACKUP_RESTORATION_JOURNAL_KEY } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { RESTORATION_CONFIRMATION_PHRASE } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { CONCESSAO_CONSULTA_ADMINISTRADOR, CONSULTA_ADMINISTRADOR_READY } from "../src/funcionalidades/acompanhamento/consulta-calendario-administrador.mjs";
import { MARCA_MIGRACAO, chaveAntiga } from "../src/compartilhado/armazenamento/mapa-legado.mjs";
import { connectBrowser, delay, startViteApp } from "./helpers/browser.mjs";
import { comTreinadorInicial } from "./helpers/semente-teste.mjs";

// TERRA_E2E_FLUXO=F2 (ou F1,F3) roda só esses fluxos (útil nas provas por mutação).
const SO = process.env.TERRA_E2E_FLUXO;
const SESSAO = "terra-sessao-acesso-v1";
const MESTRE = { role: "guild-master", profileId: "guild-master" };
const MARCADORES_DEMO = ["terra-demo-atividades-v44", "terra-pin-padrao-v1", "terra-demo-ciclos-v44", "terra-demo-alunos-v44"];
const MARCA = JSON.stringify({ v: 1, em: "2026-12-01T00:00:00.000Z", copiadas: 0 });
const aluno = (id, name) => ({ id, name, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, initials: "AE", color: "ember", pin: "0000", birthDate: "", active: true, quarantined: false, avatarGender: "female", isTestData: false });
const registro = (perfil) => ({ id: "history-e2e-0", studentId: perfil.id, studentName: perfil.name, date: "2026-09-01", completedAt: "2026-09-01T12:00:00.000Z", workoutId: "workout-e2e", workoutName: "Treino E2E", workoutTier: "escudeiro", letter: "A", sequence: "A", cycleNumber: 1, prescriptionAssignedAt: "2026-09-01", blocks: [], xpGranted: 900 });

/** Script que roda antes do app: limpa tudo e grava `local` (localStorage) e `sessao` (sessionStorage). */
function semente({ local = {}, sessao = {}, extra = "" } = {}) {
  return `(()=>{localStorage.clear();sessionStorage.clear();for(const [k,v] of Object.entries(${JSON.stringify(local)}))localStorage.setItem(k,v);for(const [k,v] of Object.entries(${JSON.stringify(sessao)}))sessionStorage.setItem(k,v);${extra}})()`;
}
const texto = "(document.body?.innerText||\"\")";
const temTexto = (frase) => `${texto}.includes(${JSON.stringify(frase)})`;
const botaoComTexto = (frase) => `[...document.querySelectorAll('button')].find(item=>item.textContent.trim()===${JSON.stringify(frase)})`;
/** Preenche um input controlado pelo React (o setter nativo + evento "input"). */
const preencher = (seletor, valor, indice = 0) => `(()=>{const el=document.querySelectorAll(${JSON.stringify(seletor)})[${indice}];if(!el)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(valor)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`;

test("dados locais no navegador: abertura, segurança dos dados, restauração e exclusão de registro", { timeout: 420000 }, async (t) => {
  let appUrl = process.env.TERRA_E2E_URL, stopApp = async () => {};
  if (!appUrl) { const app = await startViteApp({ readyTimeoutMs: 240000 }); appUrl = app.url; stopApp = app.stop; }
  const pasta = await mkdtemp(join(tmpdir(), "terra-dados-e2e-"));
  let browser;
  try {
    browser = await connectBrowser("terra-dados-");
    await browser.send("Browser.setDownloadBehavior", { behavior: "deny" }).catch(() => {});
    const base = new URL(appUrl), prefixo = base.pathname.replace(/\/$/, "");
    const url = (caminho) => new URL(`${prefixo}${caminho}`, base).href;
    // o servidor de desenvolvimento (workerd) às vezes devolve "Network connection lost"/"internal error" sob carga:
    // nesse caso recarrega a página (no máximo 3 vezes) em vez de esperar um texto que nunca virá
    const ERRO_SERVIDOR = /^(Error: )?(Network connection lost|internal error; reference)/;
    const esperar = async (expr, ms = 30000) => {
      const inicio = Date.now();
      let recargas = 0;
      while (Date.now() - inicio < ms) {
        if (await browser.evaluate(expr).catch(() => false)) return;
        if (recargas < 3 && ERRO_SERVIDOR.test((await browser.evaluate(`${texto}.trim()`).catch(() => "")))) { recargas += 1; await browser.send("Page.reload"); await delay(1000); continue; }
        await delay(100);
      }
      throw new Error(`Timed out waiting for ${expr}\nem ${await browser.evaluate("location.href")}: ${await browser.evaluate(`${texto}.slice(0,400)`)}`);
    };
    const clicar = async (expr) => assert.equal(await browser.evaluate(`Boolean((()=>{const el=${expr};if(!el)return false;el.click();return true})())`), true, `sem alvo para clicar: ${expr}`);
    let mantido = null; // semente que continua valendo nas recargas (F3: o IndexedDB travado; F5: a aba que abriu a consulta)
    const abrirCom = async (caminho, script, { manter = false } = {}) => {
      if (mantido) { await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: mantido }); mantido = null; }
      const seed = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: script });
      await browser.navigate(url(caminho));
      if (manter) mantido = seed.identifier;
      else await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: seed.identifier });
    };
    const local = (chave) => browser.evaluate(`localStorage.getItem(${JSON.stringify(chave)})`);

    await t.test("F1: restauração pela metade bloqueia antes de o app montar; chaves antigas são migradas antes de o app ler", { skip: SO && !SO.split(",").includes("F1") && "TERRA_E2E_FLUXO" }, async () => {
      await abrirCom("/", semente({ local: { [MARCA_MIGRACAO]: MARCA, [BACKUP_RESTORATION_JOURNAL_KEY]: JSON.stringify({ schemaVersion: 1, operationId: "op-e2e", phase: "prepared", recordSha256: "ausente" }) } }));
      await esperar(temTexto("RPG TERRA bloqueado"), 90000); // 1ª abertura: o servidor ainda compila
      assert.equal(await browser.evaluate("document.querySelector('.select-screen')"), null, "o app não monta com a restauração pela metade");
      assert.notEqual(await local(BACKUP_RESTORATION_JOURNAL_KEY), null, "o journal continua guardado");
      if (process.env.TERRA_CAPTURAS) { const { data } = await browser.send("Page.captureScreenshot", { format: "png" }); await writeFile(join(process.env.TERRA_CAPTURAS, "e7-tela-bloqueada.png"), Buffer.from(data, "base64")); }
      // E7 (M-20270101-01): o que fazer se continuar assim, logo abaixo do botão «Tentar de novo»
      assert.equal(await browser.evaluate("document.querySelector('main.restoration-maintenance button.primary')?.nextElementSibling?.textContent"), "Se isto continuar, anote a hora e avise o administrador. Não limpe os dados do navegador.");
      await delay(1000);
      assert.deepEqual(await browser.evaluate("Object.keys(localStorage).sort()"), [MARCA_MIGRACAO, BACKUP_RESTORATION_JOURNAL_KEY].sort(), "com a restauração pela metade nada é gravado (o app não chegou a montar)");

      const legado = aluno("practitioner-legado-e2e", "Legado E2E");
      const antigas = { [chaveAntiga("terra-alunos")]: JSON.stringify([legado]) };
      for (const chave of MARCADORES_DEMO) antigas[chaveAntiga(chave)] = "1";
      await abrirCom("/", semente({ local: antigas }));
      await esperar("document.querySelector('.select-screen')!==null", 60000);
      await esperar(temTexto("Legado"));
      assert.ok(JSON.parse(await local("terra-alunos")).some((item) => item.id === legado.id), "a cópia migrada está em terra-alunos");
      assert.notEqual(await local(MARCA_MIGRACAO), null, "marca da migração gravada");
      assert.equal(await local(chaveAntiga("terra-alunos")), antigas[chaveAntiga("terra-alunos")], "a chave antiga continua intacta");
    });

    await t.test("F2: só o Mestre vê o backup; gerar não cria chave, limpa a senha e não a escreve no console", { skip: SO && !SO.split(",").includes("F2") && "TERRA_E2E_FLUXO" }, async () => {
      // base zerada: o app não cria mais o treinador modelo "counselor-initial"; o teste o grava antes de o app montar
      await abrirCom("/treinador/seguranca-dados?perfil=counselor-initial", semente({ local: comTreinadorInicial(), sessao: { [SESSAO]: JSON.stringify({ role: "counselor", profileId: "counselor-initial" }) } }));
      await esperar("document.querySelector('.admin-tabs')!==null", 120000);
      assert.equal(await browser.evaluate(`[...document.querySelectorAll('.admin-tabs button')].some(item=>item.textContent.includes('Segurança dos dados'))`), false, "o treinador não tem a aba Segurança dos dados");
      for (const frase of ["Gerar backup", "Verificar backup", "Restaurar dados", "Enviar os dados deste computador para a nuvem"]) assert.equal(await browser.evaluate(temTexto(frase)), false, `o treinador não vê "${frase}"`);

      const capturaConsole = "window.__consoleE2E=[];for(const nome of ['log','info','warn','error','debug']){const original=console[nome].bind(console);console[nome]=(...args)=>{try{window.__consoleE2E.push(args.map(item=>{try{return typeof item==='string'?item:JSON.stringify(item)}catch{return String(item)}}).join(' '))}catch{}return original(...args)}}";
      await abrirCom("/treinador/seguranca-dados?perfil=administrador", semente({ sessao: { [SESSAO]: JSON.stringify(MESTRE) }, extra: capturaConsole }));
      await esperar(`[...document.querySelectorAll('h3')].some(item=>item.textContent==='Gerar backup')`, 120000);
      // Item 4 (M-20261231-01): o cartão diz, em texto leigo, que a cópia tem a plataforma de treinos e NÃO o Planeta Terrinha
      const cartao = await browser.evaluate("document.querySelector('[aria-labelledby=\"data-security-title\"]')?.textContent || ''");
      assert.ok(cartao.includes("plataforma de treinos"), `o cartão não diz o que a cópia tem: ${cartao.slice(0, 300)}`);
      assert.match(cartao, /Planeta Terrinha[^.]*não entra/, "o cartão não diz que o Planeta Terrinha fica fora da cópia");
      assert.ok(cartao.includes("banco de dados da nuvem"), "o cartão não diz onde o Planeta Terrinha fica");
      assert.ok(!/cópia integral|Backup integral/.test(cartao), "o texto antigo («cópia integral») continua");
      const senhas = ".data-security-card:not(.backup-verification):not(.backup-restoration) .data-security-passwords input";
      await delay(500);
      const chaves = "JSON.stringify({local:Object.keys(localStorage).sort(),sessao:Object.keys(sessionStorage).sort()})";
      const antes = await browser.evaluate(chaves);
      assert.ok(await browser.evaluate(preencher(senhas, "12345678901", 0)) && await browser.evaluate(preencher(senhas, "12345678901", 1)));
      assert.ok(await browser.evaluate(temTexto("Nenhuma cópia registrada neste computador.")), "C17: sem cópia ainda");
      await clicar(botaoComTexto("Baixar cópia de segurança"));
      await esperar(temTexto("pelo menos 12"));
      assert.equal(await browser.evaluate(temTexto("Backup gerado com sucesso")), false, "11 caracteres não geram backup");

      const senha = "senha-e2e-segura-42";
      assert.ok(await browser.evaluate(preencher(senhas, senha, 0)) && await browser.evaluate(preencher(senhas, senha, 1)));
      await clicar(botaoComTexto("Baixar cópia de segurança"));
      await esperar(temTexto("Download iniciado"), 60000);
      assert.deepEqual(await browser.evaluate(`[...document.querySelectorAll(${JSON.stringify(senhas)})].map(item=>item.value)`), ["", ""], "os campos de senha ficam vazios depois de gerar");
      assert.ok(await browser.evaluate(temTexto("Última cópia: hoje")), "C17: a data da cópia aparece");
      // C17: gerar grava só a data da última cópia (chave terra-ultima-copia-v1, só deste navegador); nada mais muda
      const esperado = JSON.parse(antes);
      esperado.local = [...esperado.local, "terra-ultima-copia-v1"].sort();
      assert.equal(await browser.evaluate(chaves), JSON.stringify(esperado), "tentar e gerar o backup só acrescenta a data da última cópia");
      assert.equal(await browser.evaluate(`window.__consoleE2E.some(item=>item.includes(${JSON.stringify(senha)}))`), false, "a senha não vai para o console");
    });

    await t.test("F3: com restauração ou migração pela metade, \"Está demorando\" não oferece abrir com os dados deste computador", { skip: SO && !SO.split(",").includes("F3") && "TERRA_E2E_FLUXO" }, async () => {
      // IndexedDB que nunca responde: a recuperação (ou a migração do journal antigo) fica parada no portão
      const travarIndexedDb = "Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){return {}},databases(){return new Promise(()=>{})},deleteDatabase(){return {}}}});";
      const casos = [
        ["restauração pela metade", { [MARCA_MIGRACAO]: MARCA, [BACKUP_RESTORATION_JOURNAL_KEY]: JSON.stringify({ schemaVersion: 1, operationId: "op-e2e", phase: "prepared", recordSha256: "x" }) }, true],
        ["migração pela metade (journal antigo, sem a marca)", { [chaveAntiga(BACKUP_RESTORATION_JOURNAL_KEY)]: JSON.stringify({ schemaVersion: 1, operationId: "op-antigo", phase: "prepared", recordSha256: "x" }) }, false],
      ];
      for (const [nome, dados, notaRestauracao] of casos) {
        await abrirCom("/", semente({ local: dados, extra: travarIndexedDb }), { manter: true });
        await esperar(temTexto("Verificando a integridade dos dados locais"), 30000);
        await esperar(temTexto("Está demorando mais que o normal."), 30000);
        assert.ok(await browser.evaluate(`Boolean(${botaoComTexto("Tentar de novo")})`), `${nome}: oferece tentar de novo`);
        assert.equal(await browser.evaluate(`Boolean(${botaoComTexto("Abrir com os dados deste computador")})`), false, `${nome}: não oferece abrir no meio`);
        assert.equal(await browser.evaluate(temTexto("Há uma restauração de backup pela metade")), notaRestauracao, `${nome}: aviso da restauração`);
        assert.equal(await browser.evaluate("document.querySelector('.select-screen')"), null, `${nome}: o app não abriu`);
      }
    });

    await t.test("F4: restauração completa pela tela volta ao endereço do site com os dados restaurados", { skip: SO && !SO.split(",").includes("F4") && "TERRA_E2E_FLUXO" }, async () => {
      const restaurado = aluno("practitioner-restaurado-e2e", "Restaurado E2E");
      const dados = new Map([["terra-alunos", JSON.stringify([restaurado])], ...MARCADORES_DEMO.map((chave) => [chave, "1"])]);
      const memoria = { get length() { return dados.size; }, key: (i) => [...dados.keys()][i] ?? null, getItem: (k) => dados.get(k) ?? null, setItem() { throw new Error("só leitura"); }, removeItem() { throw new Error("só leitura"); } };
      const senha = "senha-restauracao-e2e-42";
      const gerado = await generateEncryptedBackup({ storage: memoria, indexedDB: { databases: async () => [] }, password: senha });
      const arquivo = join(pasta, gerado.fileName);
      await writeFile(arquivo, Buffer.from(await gerado.blob.arrayBuffer()));

      await abrirCom("/treinador/seguranca-dados?perfil=administrador", semente({ sessao: { [SESSAO]: JSON.stringify(MESTRE) } }));
      // C17: Verificar e Restaurar ficam na seção "Avançado"
      await esperar(`[...document.querySelectorAll('h3')].some(item=>item.textContent==='Avançado')`, 120000);
      await clicar(`document.querySelector('[aria-controls="data-security-advanced"]')`);
      await esperar(`[...document.querySelectorAll('h3')].some(item=>item.textContent==='Verificar backup')`, 120000);
      const { root } = await browser.send("DOM.getDocument", { depth: 1 });
      const { nodeId } = await browser.send("DOM.querySelector", { nodeId: root.nodeId, selector: ".data-security-file-input" });
      await browser.send("DOM.setFileInputFiles", { nodeId, files: [arquivo] });
      await esperar(temTexto(gerado.fileName));
      assert.ok(await browser.evaluate(preencher(".backup-verification .data-security-passwords input", senha)));
      await clicar(botaoComTexto("Verificar backup"));
      await esperar(temTexto("Backup válido: integridade e compatibilidade confirmadas."), 60000);
      assert.ok(await browser.evaluate(preencher(".backup-restoration input[type=password]", senha)));
      await clicar(botaoComTexto("Iniciar restauração segura"));
      await esperar("document.querySelector('.restoration-danger')!==null", 60000);
      await browser.evaluate("[...document.querySelectorAll('.restoration-danger input[type=checkbox]')].forEach(item=>{if(!item.checked)item.click()})");
      assert.ok(await browser.evaluate(preencher(".restoration-danger input[type=text]", RESTORATION_CONFIRMATION_PHRASE)));
      await clicar(botaoComTexto("Substituir todos os dados"));
      // C17: confirmação dupla (frase digitada e "Confirmar restauração")
      await esperar(`Boolean(${botaoComTexto("Confirmar restauração")})`);
      await clicar(botaoComTexto("Confirmar restauração"));
      await esperar(temTexto("Restauração concluída e verificada."), 90000);
      assert.equal(await browser.evaluate("location.pathname"), `${prefixo}/`, "volta à raiz do site (no Pages, /Plataforma-de-treinos/)");
      await esperar("document.querySelector('.select-screen')!==null");
      await esperar(temTexto("Restaurado"));
      assert.equal(await local(BACKUP_RESTORATION_JOURNAL_KEY), null, "journal encerrado");
      assert.equal(await browser.evaluate(`sessionStorage.getItem(${JSON.stringify(SESSAO)})`), null, "a sessão foi encerrada");
    });

    await t.test("F5: D-06 — o aluno não exclui registro; o Mestre assistido exclui; a consulta do Mestre é só leitura", { skip: SO && !SO.split(",").includes("F5") && "TERRA_E2E_FLUXO" }, async () => {
      const perfil = aluno("practitioner-d06-e2e", "Aluno D06 E2E");
      const historico = { [perfil.name]: [registro(perfil)] };
      const dados = { "terra-alunos": JSON.stringify([perfil]), "terra-historico-treinos": JSON.stringify(historico), ...Object.fromEntries(MARCADORES_DEMO.map((chave) => [chave, "1"])) };
      const teclarPin = async () => {
        await esperar("document.querySelector('.keypad')!==null", 60000);
        for (let i = 0; i < 4; i += 1) { await clicar("[...document.querySelectorAll('.keypad button')].find(item=>item.textContent.trim()==='0')"); await delay(100); }
      };
      const abrirRegistros = async () => {
        await esperar("document.querySelector('.profile-tabs')!==null");
        await clicar("document.querySelector('.profile-tabs button[data-tab=history]')");
        await esperar(temTexto("Treino E2E"));
      };

      // aluno sozinho: vê o registro, sem excluir
      await abrirCom(`/aluno/${perfil.id}`, semente({ local: dados }));
      await teclarPin();
      await abrirRegistros();
      assert.equal(await browser.evaluate(`Boolean(${botaoComTexto("Excluir registro")})`), false, "o aluno não exclui registro");
      assert.ok(await browser.evaluate(temTexto("Este registro é somente leitura.")));

      // Mestre assistido: PIN do Mestre na tela de PIN do aluno
      await abrirCom(`/aluno/${perfil.id}`, semente({ local: dados }));
      await esperar("document.querySelector('.assisted-master-entry input')!==null", 60000);
      for (let i = 0; i < 4; i += 1) { assert.ok(await browser.evaluate(preencher(".assisted-master-entry input", "0", i))); await delay(100); }
      await abrirRegistros();
      assert.ok(await browser.evaluate(temTexto("Modo administrador: este registro pode ser excluído.")));
      await clicar(botaoComTexto("Excluir registro"));
      await esperar("document.querySelector('.history-delete-modal')!==null");
      await clicar("[...document.querySelectorAll('.history-delete-modal button')].find(item=>item.textContent.trim()==='Cancelar')");
      await esperar("document.querySelector('.history-delete-modal')===null");
      assert.equal(JSON.parse(await local("terra-historico-treinos"))[perfil.id].length, 1, "cancelar não apaga o registro");

      // consulta do Mestre (aberta pelo Calendário numa aba nova): aqui a "aba que abriu" é a própria janela,
      // que responde à mensagem de pronta com a permissão, como o Calendário faria (com o registro aberto)
      const chave = "chave-e2e";
      const permissao = `Object.defineProperty(window,'opener',{configurable:true,get:()=>window});window.addEventListener('message',event=>{if(event.data?.type===${JSON.stringify(CONSULTA_ADMINISTRADOR_READY)}&&event.data.nonce===${JSON.stringify(chave)})window.postMessage({type:${JSON.stringify(CONCESSAO_CONSULTA_ADMINISTRADOR)},nonce:${JSON.stringify(chave)},profileId:${JSON.stringify(perfil.id)},recordId:"history-e2e-0"},location.origin)});`;
      await abrirCom(`/treinador/alunos/${perfil.id}/consulta?chave=${chave}&registro=history-e2e-0`, semente({ local: dados, sessao: { [SESSAO]: JSON.stringify(MESTRE) }, extra: permissao }), { manter: true }); // vale também se a página recarregar
      await esperar(temTexto("CONSULTA DO MESTRE · SOMENTE LEITURA"), 60000);
      await esperar(temTexto("Treino E2E"));
      assert.equal(await browser.evaluate(`[...document.querySelectorAll('button')].some(item=>/Excluir/.test(item.textContent))`), false, "a consulta não exclui");
    });
  } finally {
    await browser?.close();
    await stopApp();
    await rm(pasta, { recursive: true, force: true });
  }
});
