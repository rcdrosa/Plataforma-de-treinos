import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";

// Título da aba e descrição do site: vêm de src/app/layout.tsx (metadata). Antes era "Starter Project".
const TITLE = "<title>RPG TERRA</title>";
const DESCRIPTION = /<meta(?=[^>]*\bname=["']description["'])(?=[^>]*\bcontent=["']Plataforma de treinos da TERRA — Escola da Força\.["'])[^>]*>/i;

function checkHtml(html, where) {
  assert.ok(html.includes(TITLE), `${where}: título da aba deve ser "RPG TERRA"`);
  assert.equal((html.match(/<title>/g) ?? []).length, 1, `${where}: um único <title>`);
  assert.match(html, DESCRIPTION, `${where}: descrição em português`);
  assert.ok(!/Starter/i.test(html), `${where}: nada de "Starter"`);
  assert.ok(!/clean starting point/i.test(html), `${where}: nada da descrição antiga em inglês`);
}

test("layout.tsx define o título e a descrição do RPG TERRA", async () => {
  const layout = await readFile(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  assert.ok(layout.includes('title: "RPG TERRA",'));
  assert.ok(layout.includes('description: "Plataforma de treinos da TERRA — Escola da Força.",'));
  assert.ok(!/Starter/i.test(layout));
});

test("o index.html gerado pelo build tem o título e a descrição certos", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-title`);
  const { default: worker } = await import(workerUrl.href);
  const response = await worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  checkHtml(await response.text(), "build do Cloudflare");
});

test("o index.html do GitHub Pages (quando gerado) tem o título e a descrição certos", { skip: !existsSync(new URL("../dist/client/index.html", import.meta.url)) && "dist/client/index.html ausente (rode build:pages)" }, async () => {
  checkHtml(await readFile(new URL("../dist/client/index.html", import.meta.url), "utf8"), "build do Pages");
});
