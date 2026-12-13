# RPG TERRA

Plataforma de treinos com visual de RPG. O Mestre (Ricardo) monta exercícios e treinos, acompanha os praticantes e cuida dos backups. Cada praticante registra seus treinos e ganha XP, conquistas e avatares.

## Como funciona o armazenamento

- A maior parte dos dados fica no navegador (`localStorage`), com chaves que começam com `terra-` (antes `rpg-terra-`; cada navegador copia as antigas para as novas ao abrir, sem apagar; lista em `docs/NOMENCLATURA.md`).
- Só o histórico de treinos usa banco de dados (Cloudflare D1, via Drizzle).
- Há exportação e restauração de backup na aba "Segurança dos Dados" do Mestre.

## Requisitos (Windows)

- Node.js 22.13 ou mais novo (testado com a versão LTS atual).
- PowerShell ou Prompt de Comando. Use `npm.cmd` em vez de `npm` no PowerShell.

## Instalar

```powershell
npm.cmd run install:ci
```

## Iniciar

Dê dois cliques em `iniciar.bat`, ou rode:

```powershell
npm.cmd run dev
```

Abra http://localhost:5173/. Para encerrar, use Ctrl+C.

## Validar

Dê dois cliques em `validar.bat` (confere avatares, instalação, tipos, lint e build), ou rode os comandos separados:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run test:discover
```

`test:discover` roda todos os arquivos em `tests/`.

## Onde está cada coisa

Veja [CLAUDE.md](CLAUDE.md) (mapa de pastas) e [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
