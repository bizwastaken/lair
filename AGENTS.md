# Working on Lair

These instructions are for anyone changing this repo, human or AI (Claude, ChatGPT, Codex and others). Read them before you edit. New to the project? Start with [docs/HANDOVER.md](docs/HANDOVER.md).

## What Lair is

Lair is a desktop app for a DM running a D&D campaign. It does worldbuilding (wiki, types, relationships, graph, and later a timeline, maps and a canvas) and table tools (initiative, statblocks, roll tables, soundbar, and the VTT). The owner preps on Windows and runs sessions on a Mac. The world lives on a USB stick that moves between them.

Design goals, in order:
1. **Low upkeep.** Never add features that make the DM track something new every session. Derive what you can from what they already write.
2. **Fast and calm.** Instant navigation, no spinners, a quiet look: flat near-black surfaces (or the light page style), Inter for UI, Newsreader serif for titles and headings, one accent colour. No glows or gradients.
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
src/lib/markdown.ts        Markdown + [[wikilinks]] + callouts + secrets (read-only rendering)
src/lib/editor/            LiveEditor: CodeMirror 6 live preview used on pages (write straight on the page)
src/lib/palettes.ts        Colour palettes (setting `palette`) and corner radius (setting `corners`)
src/lib/calendar.ts        In-world calendar math (Calendarium-compatible); setting `calendar`, today in `today`
src/lib/calendar-ui/       Month grid, timeline screen, calendar editor, in-world date input
src/lib/props/             Page properties: type fields + per-page fields (props._fields) + extra frontmatter keys
src/lib/templates.ts       Guided templates; prompts are `%%? question %%` lines under headings
src/lib/dashboard.ts       Home board layout (setting `dashboard4`, pixels; view in `dashboardView`)
src/lib/widgets/           Home widgets (party, calendar, initiative, soundbar, rules, dice, map/VTT...)
src/lib/tools/             Table tools ported from the Wayfarer Obsidian plugins: initiative (setting `initiative`),
                           compendium (<world>/compendium.json.gz, copied from the vault on import; never commit it),
                           shared library music + Rules/*.md (read in place), audio, dice, stat blocks, reference drawer
src/lib/board/             Boards: infinite canvases (JSON Canvas data, table `boards`)
src/lib/maps/              Maps with pins (table `maps`); a pin links a page by title and/or opens another map
src/lib/webs/              Family trees, diplomacy web, hierarchy (derived from relations and parent_id)
src/lib/autolink.ts        Unlinked mentions
src/lib/components/        Screens and shared components
src/modules/vtt/           The VTT module (see docs/VTT.md)
```

## Rules

- **Add data features in three places:** the Rust function in `db.rs` (with a test), the command in `lib.rs`, and the matching method in `LairApi` plus both implementations (`tauri.ts`, `local.ts`). Keep `local.ts` behaviour in step with Rust.
- **Don't break saved worlds.** Schema changes must be additive (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN` guarded by a check). Never drop or rename columns that real worlds use.
- **Page links are by title.** `[[Title]]` links resolve case-insensitively against page titles. Both `extract_links` (Rust) and `extractLinks` (TS) must agree.
- **Secrets:** `> [!secret]` callouts are DM-only. Anything shown to players (the VTT player view, handouts) must render with `showSecrets: false`.
- **Styling:** use the CSS variables and primitives in `src/app.css` (`.chip`, `.btn`, `.input`, `.label`, `--bg-*`, `--ink-*`, `--accent`, `--radius`, `--font-display`). Never hard-code colours: palettes swap the variables. Headings use the serif. Keep motion subtle.
- **Icons:** add Lucide icons to the map in `src/lib/components/Icon.svelte`, then use `<Icon name="..." />`.
- **Content:** don't invent campaign lore in seeds or examples. Use structure only.
- **In-world dates** are `YYYY-MM-DD` strings with 1-based months (Calendarium `fc-date`). Periods add `fc-end`. Use `app.calendar` and the helpers in `calendar.ts`; never assume Gregorian months.
- **Before you push:** run `npm run check`, `cargo test` (in `src-tauri/`) and `npm run build`. All must pass.

## Roadmap (from the spec)

1. Foundation: done (shell, look, onboarding, home, world folders).
2. Wiki: done (types, guided templates + gallery, pages, add property, links, backlinks, relations, search, graph, split view, Obsidian import). Next: Markdown export.
3. Table tools: initiative tracker, statblocks (compendium), rules glossary, soundbar and dice done on the Home table. Next: DM Sidekick roll tables, encounters.
4. Sessions: party cards and calendar done (Lantern Calendar imported from Calendarium). Next: session desk, Session Zero and Wrap-up.
5. Visual: timeline done (line + Years/Months/Days). Boards, maps with pins and webs done.
6. VTT: see docs/VTT.md.
