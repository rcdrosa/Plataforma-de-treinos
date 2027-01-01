// Ensaio geral pela tela (M-20261231-02, Item 1): Firefox de verdade (Gecko, build do Playwright) e o Chrome instalado.
// NÃO faz parte da suíte (o nome não termina em .test.mjs): precisa do playwright-core e do Firefox do Playwright, que não são
// dependências do projeto. Como rodar: docs/ensaio-lacunas/COMO-RODAR-O-ENSAIO.md.
// Cliques com o MOUSE: locator.click() do Playwright move o ponteiro e confere que nada cobre o alvo.
// Nuvem falsa com estado e dados de demonstração; nada toca o Supabase real.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const js = (v) => JSON.stringify(v);
export const SAIDA = process.env.ENSAIO_SAIDA || "ensaio-saida";
export const CAPTURAS = process.env.ENSAIO_CAPTURAS || join(SAIDA, "capturas");
export const PIN_ADMIN = "4826", PIN_ALUNO = "2468";

export async function abrirNavegadores(quais = (process.env.ENSAIO_NAVEGADORES || "chrome,firefox").split(",")) {
  const pw = await import("playwright-core").catch(() => null);
  if (!pw) throw Error("falta o playwright-core (docs/ensaio-lacunas/COMO-RODAR-O-ENSAIO.md)");
  const abertos = {};
  for (const nome of quais) {
    const b = nome === "firefox" ? await pw.firefox.launch({ headless: true }) : await pw.chromium.launch({ headless: true, channel: "chrome" });
    abertos[nome] = { nome, b, versao: b.version() };
  }
  return abertos;
}

const INSTRUMENTO = `(()=>{if(window.__ligado)return;window.__ligado=true;const set=Storage.prototype.setItem;window.__grav={};Storage.prototype.setItem=function(k,v){if(this===window.localStorage)window.__grav[k]=(window.__grav[k]||0)+1;return set.call(this,k,v)};
window.__pausaMax=0;let u=performance.now();setInterval(()=>{const a=performance.now();window.__pausaMax=Math.max(window.__pausaMax,a-u-100);u=a},100);})()`;

/** Um contexto = um navegador com o localStorage dele; cada página = uma aba. A sessão falsa da equipe só na 1ª aba. */
export async function novoPerfil(nav, { scriptSessao, viewport = { width: 1366, height: 768 } } = {}) {
  const ctx = await nav.b.newContext({ viewport, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  ctx.setDefaultTimeout(30000);
  const erros = [], dialogos = [];
  await ctx.addInitScript(INSTRUMENTO);
  const preparar = (p) => {
    p.on("pageerror", (e) => erros.push(String(e?.message || e)));
    p.on("dialog", (d) => { dialogos.push(`${d.type()}: ${d.message()}`); void d.accept().catch(() => {}); });
    return p;
  };
  ctx.on("page", preparar);
  const p1 = await ctx.newPage();
  if (scriptSessao) await p1.addInitScript(scriptSessao);
  return { nome: nav.nome, ctx, p1, erros, dialogos, aba: () => ctx.newPage() };
}

export const lido = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x) || "null"), k);
export const filaVazia = (p, ms = 60000) => p.waitForFunction(() => !(JSON.parse(localStorage.getItem("terra-nuvem-fila-v1") || "{}").pending || []).length, null, { timeout: ms });

export async function capturar(p, nome) {
  await mkdir(CAPTURAS, { recursive: true });
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}

/** Registro do ensaio: cada fluxo roda até o fim ou guarda o erro e uma captura; um fluxo que falha não para os outros. */
export function registro(arquivo) {
  const linhas = [];
  const salvar = async () => { await mkdir(SAIDA, { recursive: true }); await writeFile(join(SAIDA, arquivo), JSON.stringify(linhas, null, 1)); };
  async function fluxo(letra, nav, pagina, fn) {
    const inicio = Date.now(), linha = { fluxo: letra, navegador: nav, hora: new Date().toTimeString().slice(0, 8) };
    try { linha.dados = (await fn()) ?? null; linha.ok = true; }
    catch (e) { linha.ok = false; linha.erro = String(e?.stack || e).slice(0, 1800); if (pagina) await capturar(pagina, `falha-${letra}-${nav}`).catch(() => {}); }
    linha.segundos = Math.round((Date.now() - inicio) / 1000);
    linhas.push(linha); await salvar();
    console.log(`[${linha.hora}] ${letra} ${nav}: ${linha.ok ? "ok" : "FALHOU"} (${linha.segundos}s) ${js(linha.ok ? linha.dados : linha.erro).slice(0, 900)}`);
    return linha.ok;
  }
  return { linhas, fluxo, salvar };
}

// ---------- passos de tela ----------
export async function pin(p, digitos) {
  await p.locator(".keypad").waitFor({ timeout: 90000 });
  for (const d of digitos) await p.locator(".keypad").getByRole("button", { name: d, exact: true }).click();
}
export async function entrarAdmin(p, base, { primeiraVez }) {
  await p.goto(`${base}entrar/administrador`, { timeout: 120000 });
  await p.locator(".keypad, .admin-tabs").first().waitFor({ timeout: 120000 });
  if (await p.locator(".admin-tabs").count()) return; // a aba já estava no painel
  await pin(p, primeiraVez ? "0000" : PIN_ADMIN);
  if (primeiraVez) {
    await p.locator("#troca-pin-admin-novo").fill(PIN_ADMIN);
    await p.locator("#troca-pin-admin-confirmacao").fill(PIN_ADMIN);
    await p.getByRole("button", { name: "Salvar PIN" }).click();
  }
  await p.locator(".admin-tabs").waitFor({ timeout: 120000 });
}
export const abaAdmin = (p, nome) => p.locator(".admin-tabs").getByRole("button", { name: new RegExp(`^${nome}`) }).click();

/**
 * Abre a lista com UM clique do mouse e diz se abriu (:open). Depois escolhe outra opção pelo teclado, com a lista aberta
 * (a janelinha da lista é desenhada pelo navegador, fora da página) e confere que o valor mudou; no fim devolve o valor de antes.
 */
export async function provarLista(p, sel) {
  await sel.scrollIntoViewIfNeeded();
  const info = await sel.evaluate((e) => ({ rotulo: e.getAttribute("aria-label") || (e.closest("label")?.childNodes[0]?.textContent || "").trim() || e.name || "?", opcoes: e.options.length, valor: e.value, desativada: e.disabled }));
  if (info.desativada) return { ...info, abriu: null };
  // no Firefox o clique do Playwright não abre NENHUMA lista (nem numa página vazia): a prova é listas-firefox.ensaio.mjs
  if (p.context().browser().browserType().name() === "firefox") return { ...info, abriu: null, provaEm: "listas-firefox" };
  await sel.click();
  let abriu = false;
  for (let i = 0; i < 20 && !abriu; i += 1) { abriu = await sel.evaluate((e) => e.matches(":open")); if (!abriu) await p.waitForTimeout(50); }
  if (!abriu) return { ...info, abriu: false };
  let mudou = null;
  if (info.opcoes > 1) {
    const naUltima = await sel.evaluate((e) => e.selectedIndex === e.options.length - 1);
    await p.keyboard.press(naUltima ? "ArrowUp" : "ArrowDown");
    await p.keyboard.press("Enter");
    for (let i = 0; i < 20 && !mudou; i += 1) { mudou = (await sel.evaluate((e) => e.value).catch(() => info.valor)) !== info.valor; if (!mudou) await p.waitForTimeout(50); }
    // vizinha desativada (os meses que ainda não chegaram): a escolha não tem para onde ir
    if (!mudou) mudou = (await sel.evaluate((e) => [...e.options].filter((o) => !o.disabled).length < 2 || Boolean(e.options[e.selectedIndex + 1]?.disabled))) ? null : false;
    if (mudou) await sel.selectOption(info.valor).catch(() => {});
  } else await p.keyboard.press("Escape");
  return { ...info, abriu, mudou };
}
/** Todas as listas visíveis da tela (ou de dentro de `raiz`). */
export async function provarListas(p, tela, raiz = "body") {
  const todas = p.locator(`${raiz} select:visible`), n = await todas.count(), r = [];
  for (let i = 0; i < n; i += 1) r.push({ tela, ...(await provarLista(p, todas.nth(i))) });
  return r;
}

export async function cadastrarAluno(p, nome, { apelido = "" } = {}) {
  await abaAdmin(p, "Alunos");
  await p.getByRole("button", { name: "+ Novo aluno" }).click();
  const f = p.locator(".practitioner-form");
  await f.waitFor();
  // nome é obrigatório: salvar vazio não cadastra
  const antes = ((await lido(p, "terra-alunos")) || []).length;
  await f.getByLabel("Nome completo *").fill("");
  await p.getByRole("button", { name: "Salvar aluno" }).click();
  await f.locator(".field-error").first().waitFor();
  const recusa = await f.locator(".field-error").first().innerText();
  if (((await lido(p, "terra-alunos")) || []).length !== antes) throw Error("salvou aluno sem nome");
  await f.getByLabel("Nome completo *").fill(nome);
  if (apelido) await f.getByLabel("Apelido (opcional)").fill(apelido);
  await f.getByLabel(/^PIN/).fill(PIN_ALUNO);
  await p.getByRole("button", { name: "Salvar aluno" }).click();
  await p.waitForFunction((n) => (JSON.parse(localStorage.getItem("terra-alunos") || "[]")).some((x) => x.name === n), nome);
  await f.waitFor({ state: "detached" });
  return { id: (await lido(p, "terra-alunos")).find((x) => x.name === nome).id, recusa };
}
export async function cadastrarExercicio(p, nome) {
  await abaAdmin(p, "Exercícios");
  const f = p.locator("form.admin-form");
  await f.getByPlaceholder("Ex.: Goblet squat").fill(nome);
  await f.getByRole("button", { name: "Salvar", exact: true }).click();
  await p.waitForFunction((n) => (JSON.parse(localStorage.getItem("terra-exercicios-catalogo") || "[]")).some((x) => x.name === n), nome);
}
export async function criarTreino(p, nome, exercicio, { blocos = 2, aoAbrir } = {}) {
  await abaAdmin(p, "Treinos");
  const [alvo] = await Promise.all([
    Promise.race([p.context().waitForEvent("page", { timeout: 8000 }).catch(() => null), p.locator(".grimoire-form").waitFor({ timeout: 8000 }).then(() => null).catch(() => null)]),
    p.getByRole("button", { name: "+ Novo treino" }).click(),
  ]);
  const t = alvo || p;
  await t.locator(".grimoire-form").waitFor({ timeout: 60000 });
  await t.getByLabel("Nome do treino").fill(nome);
  while ((await t.locator(".block-builder-card").count()) < blocos) await t.getByRole("button", { name: "+ Adicionar novo bloco" }).click();
  for (let i = 0; i < blocos; i += 1) {
    const card = t.locator(".block-builder-card").nth(i);
    if (!(await card.locator(".builder-exercise-row").count())) await card.getByRole("button", { name: "+ Adicionar exercício ao bloco" }).click();
    const linha = card.locator(".builder-exercise-row").first();
    await linha.getByRole("combobox", { name: "Exercício" }).click();
    await linha.getByRole("combobox", { name: "Exercício" }).fill(exercicio);
    await linha.getByRole("option", { name: new RegExp(exercicio) }).first().click();
    await linha.getByLabel("Quantidade").fill("8");
  }
  const extra = aoAbrir ? await aoAbrir(t) : null;
  await t.getByRole("button", { name: "Adicionar à biblioteca" }).click();
  await p.waitForFunction((n) => (JSON.parse(localStorage.getItem("terra-biblioteca-treinos") || "[]")).some((x) => x.name === n), nome);
  if (t !== p) await t.close().catch(() => {});
  return extra;
}
export async function prescrever(p, alunoId, treino, ciclos) {
  await abaAdmin(p, "Treinos");
  await p.locator(".gr-subtabs").getByRole("button", { name: "Prescrever" }).click();
  await p.locator(".prescription-fields select").selectOption(alunoId);
  await p.locator(".workout-picker-grid button[aria-pressed=false]").filter({ hasText: treino }).first().click();
  await p.locator(".prescription-fields input[type=number]").fill(String(ciclos));
  await p.locator(".prescription-actions button[type=submit]").click();
  await p.locator(".prescription-confirmation-actions button.primary").click();
  await p.locator(".prescription-confirmation-modal").waitFor({ state: "detached" });
  await p.waitForFunction((id) => (JSON.parse(localStorage.getItem("terra-planos-ciclo") || "{}"))[id]?.workoutIds?.length > 0, alunoId);
}
export async function entrarAluno(p, base, id) {
  await p.goto(`${base}aluno/${id}`, { timeout: 60000 });
  await pin(p, PIN_ALUNO);
  await p.locator(".profile-tabs").waitFor({ timeout: 60000 });
  await fecharCelebracao(p);
}
/** Janela de conquistas (celebração), quando aparece ao abrir o perfil: confirma pelo botão da janela. */
export async function fecharCelebracao(p, ms = 1500) {
  const janela = p.locator(".achievement-notification-dialog");
  try { await janela.waitFor({ timeout: ms }); } catch { return null; }
  const texto = (await janela.innerText()).replace(/\s+/g, " ").slice(0, 200);
  await janela.locator("footer button.primary").click();
  await janela.waitFor({ state: "detached" }).catch((e) => { if (!p.isClosed()) throw e; });
  return texto;
}
/** Sai da tela «Treino concluído!» pelos botões dela. Devolve { fechou, rotulo, destino }. */
export async function sairDoConcluido(p) {
  const b = p.locator(".complete-screen button.primary"), rotulo = (await b.innerText()).trim();
  await b.click().catch((e) => { if (!p.isClosed()) throw e; }); // no Firefox a aba fecha no meio do clique
  if (rotulo === "Ver conquistas") { const d = p.locator(".achievement-notification-dialog footer button.primary"); await d.waitFor(); await d.click().catch((e) => { if (!p.isClosed()) throw e; }); }
  for (let i = 0; i < 100 && !p.isClosed(); i += 1) { if (!(await p.locator(".complete-screen").count().catch(() => 0))) break; await new Promise((r) => setTimeout(r, 100)); }
  await new Promise((r) => setTimeout(r, 600)); // o app tenta fechar a aba e, recusado, vai para a escolha de perfil em ~300 ms
  return { fechou: p.isClosed(), rotulo, destino: p.isClosed() ? null : new URL(p.url()).pathname };
}
export const abaAluno = (p, tab) => p.locator(`.profile-tabs button[data-tab=${tab}]`).click();
export async function concluir(p, id, { cafe = false } = {}) {
  const antes = ((await lido(p, "terra-historico-treinos"))?.[id] || []).length;
  await abaAluno(p, "training");
  const pend = p.locator(".block-complete-button[aria-pressed=false]");
  await p.locator(".block-complete-button").first().waitFor();
  while (await pend.count()) await pend.first().click();
  await p.getByRole("button", { name: /^Finalizar treino/ }).click();
  const c = p.locator(".workout-completion-confirmation");
  await c.waitFor();
  if (cafe) await c.getByLabel(/Tomei caf/).check();
  const t0 = Date.now();
  await c.getByRole("button", { name: "Confirmar conclusão" }).click();
  await p.locator(".complete-screen").waitFor();
  const ms = Date.now() - t0;
  await p.waitForFunction(([i, n]) => ((JSON.parse(localStorage.getItem("terra-historico-treinos") || "{}"))[i] || []).length === n, [id, antes + 1]);
  return { ms };
}
export async function numeros(p, id) {
  const inv = ((await lido(p, "terra-conquistas-inventario-v1"))?.inventories || []).find((x) => x.practitionerId === id);
  const perfil = ((await lido(p, "terra-alunos")) || []).find((x) => x.id === id);
  return {
    registros: ((await lido(p, "terra-historico-treinos"))?.[id] || []).length,
    frequencia: ((await lido(p, "terra-registro-frequencia"))?.[id] || []).length,
    ciclo: ((await lido(p, "terra-planos-ciclo"))?.[id]?.completed || []).length,
    xp: perfil?.xpTotal ?? null, conquistas: (inv?.items || []).length,
  };
}
export function numerosNuvem(nuvem, id) {
  const d = (k) => nuvem.documento(k)?.value;
  return {
    registros: nuvem.linhas().filter((r) => !r.deleted_at && r.practitioner_id === id).length,
    frequencia: (d("terra-registro-frequencia")?.[id] || []).length,
    ciclo: (d("terra-planos-ciclo")?.[id]?.completed || []).length,
    xp: (d("terra-alunos") || []).find((x) => x.id === id)?.xpTotal ?? null,
    conquistas: ((d("terra-conquistas-inventario-v1")?.inventories || []).find((x) => x.practitionerId === id)?.items || []).length,
  };
}
/** O que a TELA do aluno mostra: cartões do registro, frequência do ano e sessões feitas na sequência. */
export async function naTela(p) {
  await abaAluno(p, "profile");
  const freq = await p.locator("#annual-frequency-profile").innerText();
  const feitas = await p.locator(".gr-sq.done").count();
  await abaAluno(p, "history");
  await p.locator("#workout-history-title").waitFor();
  return { cartoes: await p.locator(".history-session-card").count(), frequencia: Number((freq.match(/(\d+) treino/) || [0, 0])[1]), sequenciaFeitas: feitas };
}
