# Working on Gamemaster

These instructions are for anyone changing this repo, human or AI (Claude, ChatGPT, Codex and others). Read them before you edit. New to the project? Start with [docs/HANDOVER.md](docs/HANDOVER.md).

## What Gamemaster is

Gamemaster (originally named Lair, which remains the internal name in code, the repo and the `world.lair` file) is a desktop app for a DM running a D&D campaign. It does worldbuilding (wiki, types, relationships, graph, and later a timeline, maps and a canvas) and table tools (initiative, statblocks, roll tables, soundbar, and the VTT). The owner preps on Windows and runs sessions on a Mac. The world lives on a USB stick that moves between them.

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
src-tauri/src/worker.rs    The queue plain commands run in, in order, so a slow USB stick never freezes the window. Commands that change windows go in ON_WINDOW (lib.rs)
src/lib/unsaved.ts         A screen that saves after a pause must register with beforeClosing, or closing the app in that pause loses the change
src/lib/api/index.ts       LairApi interface: the ONLY way the UI touches data
src/lib/api/tauri.ts       LairApi over Tauri invoke (desktop)
src/lib/api/local.ts       LairApi over localStorage (browser preview); mirrors db.rs
src/lib/store.svelte.ts    App state (app.pages, app.types, app.view...) and navigation (app.go)
src/lib/pageList.ts        Puts one saved note in app.pages without re-reading the rest; summaryOf mirrors list_pages in db.rs
src/lib/types.ts           Shared types; mirror the Rust structs
src/lib/seed.ts            Starter types/templates (match the owner's Obsidian templates)
src/lib/categories.ts, categoryEdits.svelte.ts, components/SidebarScreen.svelte   Sidebar categories: names, groups, order, hiding, ready-made sets (setting sidebarV1). Show a category's name with app.categoryName
src/lib/markdown.ts        Markdown + [[wikilinks]] + callouts + secrets (read-only rendering)
src/lib/editor/            LiveEditor: CodeMirror 6 live preview used on pages (write straight on the page)
src/lib/palettes.ts        Colour palettes (setting `palette`) and corner radius (setting `corners`)
src/lib/calendar.ts        In-world calendar math (Calendarium-compatible); setting `calendar`, today in `today`
src/lib/calendar-ui/       Month grid, timeline screen, calendar editor, in-world date input
src/lib/props/             Page properties: type fields + per-page fields (props._fields) + extra frontmatter keys
src/lib/templates.ts       Guided templates; prompts are `%%? question %%` lines under headings
src/lib/dashboard.ts       Home board layout (setting `dashboard4`, pixels; view in `dashboardView`)
src/lib/notepad.ts         Notepad layout (setting `notepadLayoutV1`); components/NotepadGrid.svelte arranges it, NotepadWriting.svelte is the note editor in a section
src/lib/widgets/           Home widgets (party, calendar, initiative, soundbar, rules, dice, map/VTT...)
src/lib/tools/             Table tools ported from the Wayfarer Obsidian plugins: initiative (setting `initiative`),
                           (fights.ts: several fights at once; `initiative.combat` is the one on screen, the rest are in setting `otherFights`),
                           compendium (<world>/compendium.json.gz, copied from the vault on import; never commit it),
                           shared library music + Rules/*.md (read in place), audio, dice, stat blocks, reference drawer
src/lib/tools/soundbar.svelte.ts, moods.ts, src/lib/widgets/sound/   Soundbar: folders become moods (sorting in `soundFoldersV1`, choices in
                           `soundPanelV1`); chosen folders are per device, added songs live in `<world>/music`
src/lib/tools/tableRows.ts, TableEditor.svelte   Roll tables edited as rows, written back as the same Markdown
src/lib/tools/loudness.ts, leveller.svelte.ts   Soundbar volume levelling (ported from the vault's soundboard); measured LUFS in setting `soundLoudness`,
                           per-track volume and loop in `soundPrefsV1`
src/lib/board/             Boards: infinite canvases (JSON Canvas data, table `boards`)
src/lib/maps/              Maps with pins (table `maps`); a pin links a page by title and/or opens another map.
                           MapContents = the one list of what is on a map, playerMap.ts = the TV picture (skips `secret`)
src/lib/moving.ts, mapFile.ts, components/MovingMap.svelte   Maps that are videos or GIFs, kept as files in <world>/moving-maps (src-tauri/src/moving.rs)
src/lib/webs/              Family trees, diplomacy web, hierarchy (derived from relations and parent_id)
src/lib/settings/          Settings window: pages, and options.ts, the list of simple options
public/starter/            Free rules (SRD 5.2.1, CC-BY-4.0) used when no compendium is found. Built by scripts/build-starter.mjs; keep CREDITS.md
src/lib/components/FloatWindow.svelte  A window to work beside: moves, resizes, pops out. Use it for a pop-up people keep open; give a short dialog use:movable
src/lib/prefs.ts           Behaviour options (setting `prefsV1`), read as app.prefs
src/lib/hotkeys.ts, shortcuts.svelte.ts   Changeable shortcuts and their labels
src/lib/modules/           core.ts = built-in tools that can be switched off (setting `modulesOff`), and extras such as Wayfarer that start off (`extra`, setting `modulesOn`);
                           the rest runs community modules in a sandbox (see docs/MODULES.md)
src-tauri/src/modules.rs   Stores community modules in <world>/modules
src/lib/naming.svelte.ts, components/NameDialog.svelte   askName asks what something new is called before it is saved. app.newPage calls it when it gets no title; null means cancelled
src/lib/linking.svelte.ts, components/LinkedNote.svelte   askLinked asks what a link to a missing note should become. Use app.offerNote, which saves it without leaving the page
src/lib/editor/pastePicture.ts   Pictures pasted into the text, kept as files in <world>/pictures (src-tauri/src/pictures.rs)
src/lib/contextmenu.svelte.ts, menu.ts, components/ContextMenu.svelte   Right-click menus: showMenu(e, items), pageMenu, pointMenu (whatever is under the pointer)
src/lib/noteFile.ts, src-tauri/src/note_files.rs   A note as a Markdown file, and the read-only copies in <world>/Note copies that “Show in File Explorer” selects
src/lib/autolink.ts        Unlinked mentions
src/lib/components/        Screens and shared components
src/modules/vtt/           VTT battle maps: Battlefield.svelte (grid, walls, fog, party marker), scene.ts (see docs/VTT.md)
src/lib/components/CampaignDesk.svelte, PartyStrip.svelte, ThreadsPanel.svelte   Dashboard (one page; view.desk opens full-width threads).
src/lib/timer.ts, deskTimers.svelte.ts, widgets/DeskTimer.svelte   Dashboard timer (length in `deskTimerSeconds`). Kept simple on purpose: the owner wants only a typed time, no options
src/lib/threads.ts, threadLog.ts, sessions.ts, party.ts, partyGoals.ts            Threads read from notes, replies (setting `threadLogV1`), next and last session, party
src/lib/steps.ts, components/ThreadDetails.svelte   What a thread can hold: giver, reward, steps, known. A quick thread keeps them in `threadLogV1`; one with a note keeps them in the note. Quests became threads: the type id is still `quest`, only the names changed (`questsToThreads` in seed.ts)
src/lib/noteTabs.ts, panes.svelte.ts, components/NoteTabs.svelte, WindowPane.svelte   Note tabs, split panes, pop-out windows
src/lib/toolkit.svelte.ts, components/ToolsMenu.svelte, CombatSidebar.svelte          Tools menu, right sidebar, shortcuts
src/lib/maps/atlas.ts, routes.ts                                                      Atlas kinds, routes and travel time
src/lib/tools/Encounters, Shops, Currency, StatBuilder, TableLibrary, Sidekick       More table tools; stockTables.json = bundled roll tables
src-tauri/src/import.rs, updates.rs, wayfarer.rs                                      Obsidian import, update check, Wayfarer initiative
```

## Rules

- Write settings, labels, status and empty messages in plain, professional language (“Screen hidden”, not “TV is black”) for first-time users. Name the action or outcome, explain unfamiliar terms and use a short hint when the effect is unclear.

- **Add data features in three places:** the Rust function in `db.rs` (with a test), the command in `lib.rs`, and the matching method in `LairApi` plus both implementations (`tauri.ts`, `local.ts`). Keep `local.ts` behaviour in step with Rust.
- **Don't break saved worlds.** Schema changes must be additive (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN` guarded by a check). Never drop or rename columns that real worlds use.
- **Page links are by title.** `[[Title]]` links resolve case-insensitively against page titles. Both `extract_links` (Rust) and `extractLinks` (TS) must agree. Renaming a note goes through `app.renameNote` (asks for the name) or `app.followRename`, which changes notes, boards, maps and settings; `relink` in db.rs and links.ts must agree too. A screen that holds its own copy of linked text listens to `app.renamed`.
- **Secrets:** `> [!secret]` callouts are DM-only. Anything shown to players (the VTT player view, handouts) must render with `showSecrets: false`.
- **Styling:** use the CSS variables and primitives in `src/app.css` (`.chip`, `.btn`, `.input`, `.label`, `--bg-*`, `--ink-*`, `--accent`, `--radius`, `--font-display`). Never hard-code colours: palettes swap the variables. Headings use the serif. Keep motion subtle, and never make anyone wait for it: hover and selected colours change at once, and what opens is readable and clickable from the first frame.
- **Trim colours:** use `--brass`, `--binding` and `--art-accent` for trim, leather and lettering on pictures. They follow the chosen look (`trim` in palettes.ts), so never hard-code gold or blue.
- **New tools and screens** need an entry in `src/lib/modules/core.ts`, so they can be switched off. Give it `core` only if other tools stop working without it. Think twice before adding an option: the owner asked for fewer. A new option needs a field in `prefs.ts` and a row in `settings/options.ts`, and must do something. Give its page as `tab` (`core:<module id>`), and `store` when it already lives in another setting. The row then shows in Settings and behind the options button on the tool. A tool has to be useful the first time it is opened, or say what to do next with a button that does it.
- **Right-click:** use `showMenu` with a `head`, words and icons, and put long lists in a `sub`. Never draw another menu. Glass that opens over the page uses the `--frost` variables. The VTT and Cartography keep their wheel.
- **Maps stay quick:** a map moves by sliding its finished picture (`.glide`), so nothing in it may change on every step of a pan. A map's picture is megabytes inside the campaign file: save pins and views with `saveMapData`, and use `saveMap` only for a new picture.
- **Names come first:** never save a note, board or map under a made-up name such as “New Tavern”. Without a name, use `askName`, and save nothing when it returns null.
- **Icons:** add Lucide icons to the map in `src/lib/components/Icon.svelte`, then use `<Icon name="..." />`.
- **Content:** don't invent campaign lore in seeds or examples. Use structure only.
- **In-world dates** are `YYYY-MM-DD` strings with 1-based months (Calendarium `fc-date`). Periods add `fc-end`. Use `app.calendar` and the helpers in `calendar.ts`; never assume Gregorian months.
- **Before you push:** run `npm run check`, `cargo test` (in `src-tauri/`) and `npm run build`. All must pass.

## Roadmap (from the spec)

Foundation, wiki, table tools, dashboard, maps, VTT battle maps and the Sidekick are done (see docs/HANDOVER.md §2). What's next is in docs/HANDOVER.md §5.
