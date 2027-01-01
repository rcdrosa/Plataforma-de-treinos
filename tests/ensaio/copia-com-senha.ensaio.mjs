// Cópia de segurança com senha nos dois navegadores (M-20270101-01, item 9): baixar, errar a senha, verificar e restaurar, com a
// nuvem falsa ligada e dados de demonstração. O Firefox é o do Playwright (motor Gecko), não o baixado da Mozilla. Se o Windows
// bloquear a softokn3.dll dele, o sorteio de crypto.getRandomValues falha e o ensaio diz isso, sem trocar nada.
// NÃO faz parte da suíte. Como rodar: docs/ensaio-lacunas/COMO-RODAR-O-ENSAIO.md.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { iniciarNuvemFalsa } from "../helpers/nuvem-falsa-servidor.mjs";
import { docsDemonstracao, JOY } from "../helpers/conflitos-demonstracao.mjs";
import { abaAdmin, abrirNavegadores, cadastrarAluno, capturar, entrarAdmin, filaVazia, lido, novoPerfil, registro } from "./comum.mjs";

const nuvem = await iniciarNuvemFalsa({ docs: docsDemonstracao() });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../helpers/browser.mjs");
const SENHA = "senha de ensaio 01"; // só deste ensaio

test("baixar, verificar e restaurar a cópia com senha", { timeout: 900_000 }, async () => {
  const app = await startViteApp(), base = app.url, navs = await abrirNavegadores(), R = registro("copia-com-senha.json");
  try {
    for (const nav of Object.values(navs)) {
      const X = nav.nome, perfil = await novoPerfil(nav, { scriptSessao: nuvem.scriptSessao }), p = perfil.p1, extra = `Extra ${X}`;
      await R.fluxo("copia", X, p, async () => {
        await entrarAdmin(p, base, { primeiraVez: false });
        const sorteio = await p.evaluate(() => { try { return crypto.getRandomValues(new Uint8Array(4)).length === 4; } catch (e) { return String(e); } });
        assert.equal(sorteio, true, "o navegador não sorteia números (softokn3.dll bloqueada?)");
        const nomes = async () => (await lido(p, "terra-alunos")).map((a) => a.name).sort(), antes = await nomes();
        await abaAdmin(p, "Segurança dos dados");
        const gerar = p.locator(".data-security-card").filter({ has: p.getByRole("heading", { name: "Gerar backup" }) });
        await gerar.getByLabel("Senha do backup").fill(SENHA); await gerar.getByLabel("Confirmar senha").fill(SENHA);
        const [d] = await Promise.all([p.waitForEvent("download"), gerar.getByRole("button", { name: "Baixar cópia de segurança" }).click()]);
        const arquivo = await d.path(), texto = await readFile(arquivo, "utf8"), nomeArquivo = d.suggestedFilename();
        assert.equal(await d.failure(), null); assert.match(nomeArquivo, /\.terra$/); assert.doesNotMatch(texto, /Joy|2468|4826/, "o arquivo está cifrado");

        // depois da cópia, um aluno novo chega também à nuvem: a restauração tem de tirá-lo
        await cadastrarAluno(p, extra); await filaVazia(p); assert.ok(nuvem.documento("terra-alunos").value.some((a) => a.name === extra));
        await abaAdmin(p, "Segurança dos dados");
        await p.locator(".data-security-card").filter({ has: p.getByRole("heading", { name: "Avançado" }) }).getByRole("button", { name: "Mostrar" }).click();
        const verificar = p.locator(".backup-verification"), restaurar = p.locator(".backup-restoration");
        const [escolher] = await Promise.all([p.waitForEvent("filechooser"), verificar.getByRole("button", { name: "Selecionar backup" }).click()]);
        await escolher.setFiles({ name: nomeArquivo, mimeType: "application/octet-stream", buffer: Buffer.from(texto) });
        const senha = verificar.getByLabel("Senha do arquivo"), botao = verificar.getByRole("button", { name: "Verificar backup", exact: true });
        await senha.fill("senha errada 99"); await botao.click(); const recusa = await verificar.locator(".data-security-error").innerText();
        await senha.fill(SENHA); await botao.click(); await verificar.getByText("Backup válido").waitFor(); await verificar.scrollIntoViewIfNeeded(); await capturar(p, `item9-verificado-${X}`);

        await restaurar.locator("input[type=password]").fill(SENHA);
        const [seguranca] = await Promise.all([p.waitForEvent("download"), restaurar.getByRole("button", { name: "Iniciar restauração segura" }).click()]);
        assert.equal(await seguranca.failure(), null, "a cópia de segurança de antes também baixou");
        for (const c of await restaurar.locator("input[type=checkbox]").all()) await c.check();
        await restaurar.locator("input[type=text]").fill("restaurar dados"); await restaurar.getByRole("button", { name: "Substituir todos os dados" }).click();
        await capturar(p, `item9-confirmar-${X}`); await restaurar.getByRole("button", { name: "Confirmar restauração" }).click();
        const pergunta = p.locator(".data-security-dialog"); await pergunta.waitFor(); await capturar(p, `item9-nuvem-${X}`);
        await pergunta.getByRole("button", { name: "Sim", exact: true }).click(); await pergunta.waitFor({ state: "detached", timeout: 60000 });
        await p.waitForFunction((n) => !(localStorage.getItem("terra-alunos") || n).includes(n), extra); await filaVazia(p);
        assert.deepEqual(await nomes(), antes, "voltou o que estava na cópia");
        assert.deepEqual(nuvem.documento("terra-alunos").value.map((a) => a.name).sort(), antes, "a nuvem recebeu a cópia");
        assert.ok(antes.includes(JOY.name)); assert.deepEqual(perfil.erros, []);
        return { arquivo: nomeArquivo, bytes: texto.length, senhaErrada: recusa };
      });
    }
    assert.deepEqual(R.linhas.filter((l) => !l.ok).map((l) => l.navegador), []);
  } finally { for (const n of Object.values(navs)) await n.b.close().catch(() => {}); await app.stop(); await nuvem.parar(); }
});
