# Working on Lair

These instructions are for anyone changing this repo, human or AI (Claude, ChatGPT, Codex and others). Read them before you edit.

## What Lair is

Lair is a desktop app for a DM running a D&D campaign. It does worldbuilding (wiki, types, relationships, graph, and later a timeline, maps and a canvas) and table tools (initiative, statblocks, roll tables, soundbar, and the VTT). The owner preps on Windows and runs sessions on a Mac. The world lives on a USB stick that moves between them.

Design goals, in order:
1. **Low upkeep.** Never add features that make the DM track something new every session. Derive what you can from what they already write.
2. **Fast and calm.** Instant navigation, no spinners, a dark fantasy look (blurred backdrop, serif headings, glass panels).
3. **Offline and portable.** No accounts or servers. Everything stays in the world folder.

## Stack

- **Tauri 2** shell, with the Rust core in `src-tauri/`.
- **SQLite** (rusqlite, bundled) holds one world per folder: `<world>/world.lair`. It uses journal mode DELETE so the world stays a single file, which is safer on a USB.
- **Svelte 5** (runes) + TypeScript + Vite for the interface, in `src/`.
- **sigma.js v3** + graphology for the graph.

## Map

```
src-tauri/src/db.rs        Storage: schema, pages, types, links, relations, FTS search, backups (+ tests)
src-tauri/src/lib.rs       Tauri commands, world folder open/close, device config, shared asset library
src/lib/api/index.ts       LairApi interface: the ONLY way the UI touches data
src/lib/api/tauri.ts       LairApi over Tauri invoke (desktop)
src/lib/api/local.ts       LairApi over localStorage (browser preview); mirrors db.rs
src/lib/store.svelte.ts    App state (app.pages, app.types, app.view...) and navigation (app.go)
src/lib/types.ts           Shared types; mirror the Rust structs
src/lib/seed.ts            Starter types/templates (match the owner's Obsidian templates)
src/lib/markdown.ts        Markdown + [[wikilinks]] + callouts + secrets
src/lib/components/        Screens and widgets
src/modules/vtt/           The VTT module (see docs/VTT.md)
```

## Rules

- **Add data features in three places:** the Rust function in `db.rs` (with a test), the command in `lib.rs`, and the matching method in `LairApi` plus both implementations (`tauri.ts`, `local.ts`). Keep `local.ts` behaviour in step with Rust.
- **Don't break saved worlds.** Schema changes must be additive (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN` guarded by a check). Never drop or rename columns that real worlds use.
- **Page links are by title.** `[[Title]]` links resolve case-insensitively against page titles. Both `extract_links` (Rust) and `extractLinks` (TS) must agree.
- **Secrets:** `> [!secret]` callouts are DM-only. Anything shown to players (the VTT player view, handouts) must render with `showSecrets: false`.
- **Styling:** use the CSS variables and primitives in `src/app.css` (`.glass`, `.chip`, `.btn`, `.input`, `.label`, `--ink-*`, `--accent`, `--font-display`). Headings use the serif. Keep motion subtle.
- **Icons:** add Lucide icons to the map in `src/lib/components/Icon.svelte`, then use `<Icon name="..." />`.
- **Content:** don't invent campaign lore in seeds or examples. Use structure only.
- **Before you push:** run `npm run check`, `cargo test` (in `src-tauri/`) and `npm run build`. All must pass.

## Roadmap (from the spec)

1. Foundation: done (shell, look, onboarding, home, world folders).
2. Wiki: done (types, templates, pages, links, backlinks, relations, search, graph). Next: Obsidian vault import, Markdown export.
3. Table tools: DM Sidekick roll tables, statblocks, creature pane, initiative tracker, rules glossary (5e SRD), soundbar.
4. Sessions: session desk, party cards, Session Zero and Wrap-up, Lantern Calendar (in-world dates like `1989-10-10`).
5. Visual: canvas board, timeline, maps with pins.
6. VTT: see docs/VTT.md.
