# Lair handover

This is for an AI (ChatGPT, Codex or similar) picking up work on Lair with no earlier context. Read this first, then [AGENTS.md](../AGENTS.md) (architecture and hard rules), then [VTT.md](VTT.md) if you're working on the virtual tabletop.

State as of 2026-12-19, commit `ea1891a`. Two assistants have worked on Lair so far: Claude built most of it, and an earlier ChatGPT session added the field guides, the At the table tab and the DM Sidekick (see the [field guide](FIELD-GUIDE.md)). That ChatGPT session's memory doesn't carry over, so everything you need is written here.

---

## 1. The owner and what they want

The owner is Brodie, a DM running a D&D 5e campaign set on **Obojima**. They have run the campaign for months in an Obsidian vault that leans on a custom plugin suite (Wayfarer). Lair is their own desktop app to **replace that vault**. Their words: *"Lair should feel similar to Obsidian but dedicated for TTRPGs."*

How they work:
- They prep on a **Windows PC** and run sessions on a **Mac**. Mac support is a must.
- The campaign lives on a **USB stick** that moves between the two machines. Its drive letter changes (E: or F: on Windows).
- They review builds by running the portable app from the USB, then send short feedback ("player cards are too big", "you can't right-click anything").

Lasting preferences. These are as important as the code rules.
- **Low upkeep.** Never add features that make them track something new every session (faction clocks, spotlight trackers, session logs). Derive from what they already write.
- **Never invent lore.** For campaign content, do only what's asked (for example a name plus one trait). Seeds and examples use structure only.
- **In-world dates** are `YYYY-MM-DD` (Lantern Calendar, imported from Calendarium).
- **Look.** They dislike anything that feels "AI-made": glows, gradients, glassy panels, corner light. They want a calm look with character: flat near-black surfaces, Inter for the UI, Newsreader serif for titles, one accent colour. A light "Codex" page style also exists.
- **Pages** should read somewhat like a Wikipedia article: summary, infobox, contents.
- **Home** is a pannable board, a GM "table" in the spirit of **Mithos** (a GM-screen app with a free canvas). It has spots for initiative, music, the map/VTT and other tools, with roomy spacing. Don't force a banner onto it.
- **Right-click should work everywhere.**
- They liked these as references: vvd.world (fantasy worldbuilding look), LegendKeeper, World Anvil, Chronicler (wiki infobox app), and their own Obsidian Campaign Dashboard (party portrait cards with ornate corner frames, Lantern Calendar, weather, long rest, travel and timer widgets).

---

## 2. What exists today

The stack is Tauri 2 (Rust core, SQLite) with a Svelte 5 + TypeScript interface. AGENTS.md has the full file map.

| Area | State |
| --- | --- |
| World folders | One world per folder (`<world>/world.lair`, SQLite). Recent worlds are kept per device. Daily backups go to the local disk. |
| Wiki | Types and subtypes, guided templates and a gallery, properties, `[[links]]` by title, backlinks, relations, search (Ctrl K), split view, unlinked mentions. |
| Pages | Wikipedia-style layout: serif title, Page and Connections tabs, italic summary, right-hand infobox (picture plus facts), Contents outline. Writing happens in a CodeMirror 6 live-preview editor (`src/lib/editor/`). |
| Obsidian import | Settings › World › Import from Obsidian. It brings in notes, frontmatter, images, `.canvas` boards and the Calendarium calendar. Running it again updates pages rather than duplicating them. It also copies the Wayfarer compendium into the world and points the device's shared library at the vault's sibling `Vault Assets` folder. |
| Visual | Boards (infinite canvas, JSON Canvas), maps with pins and nested maps, Webs (family tree, diplomacy, hierarchy), graph, timeline with the in-world calendar. |
| Home / table | A free board (`src/lib/components/Home.svelte`, layout in setting `dashboard4`). Widgets: Map and VTT spot, Initiative, Party cards, Soundbar, Rules glossary, Dice, Timer, Calendar, Weather, Long rest, Travel pace, Recent, Pinned. Drag a widget by its header, resize from its corner, pan by dragging the background or with the middle button anywhere, Ctrl + scroll to zoom. |
| Table tools (`src/lib/tools/`) | Ported from the Wayfarer plugins: **initiative** (party pulled from their pages, creatures from the compendium, damage, heal, temporary HP, conditions, saved per world), **stat blocks** in a reference drawer (attack and damage numbers roll), **soundbar** (music groups shuffled and crossfaded, ambience layers), **rules glossary** (the library's `Rules/**/*.md` plus compendium spells and conditions), **dice**. |
| Templates and field guides | Templates (command palette) offer built-in guides such as Flora, Fauna, Region & biome, Point of interest, Plane, Festival, Language, Ancestry, Affliction, Recipe & brewing, Playable scene, Mystery and Roll table. **Customise before creating** lets you pick sections, page-specific fields and callouts. Saving a page as a template keeps its field definitions but not their values. The code is in `src/lib/templates.ts` and `components/TemplateGallery.svelte`. |
| At the table tab | A GM-only page tab (`components/PlayReference.svelte`). It pulls out filled callouts and groups related pages from links, backlinks, relations and the hierarchy, and each one can open in split view. Typing `/` at the start of a line in the editor inserts a callout (`src/lib/callouts.ts`). |
| DM Sidekick | Roll tables and generators (`src/lib/tools/Sidekick.svelte`, `rollTables.ts`). It has a rail button, a command palette entry and a Home widget. Tables come from Roll Table pages, imported notes under a Roll Tables folder, or Markdown in the library's Roll Tables folder. It handles lists, Markdown tables, dice headers, ranges and nested `table: Name#Section` references. Rolling never edits a note. Imported pages keep their vault path in `props.obsidian_path` so folder-based tools can find them. |
| Player view | The eye button shows a full-screen page with secrets hidden. |
| Right-click | Shared menu (`src/lib/contextmenu.svelte.ts`, `components/ContextMenu.svelte`) on sidebar rows, links, the editor, the Home board and widgets. |
| VTT | **Not built.** `src/modules/vtt/TableScreen.svelte` is a placeholder. The contract is in docs/VTT.md. |

### Where things live on the owner's machines

```
<USB>:\Lair\Windows\Lair.exe          portable Windows build
<USB>:\Lair\Mac\Lair-mac.app.zip      Mac build (unzipped on the Mac)
<USB>:\Lair\Worlds\<World>\world.lair a world (+ assets/, compendium.json.gz)
<USB>:\Obsidian\Obojima Campaign\     the original vault (read-only for us)
<USB>:\Obsidian\Vault Assets\         shared library: Music Player/, Rules/, art
```

- Music folder layout: `Music Player/<Background|Ambience>/<Group>/tracks`. Deeper folders inside a group are playlists.
- Rules folder layout: `Rules/<Category>/<Rule>.md`.

---

## 3. Building, testing, shipping

```bash
npm install
npm run dev            # browser preview on :5173, data in localStorage (src/lib/api/local.ts)
npm run tauri dev      # the real desktop app
npm run check          # svelte-check + tsc: must be 0 errors, 0 warnings
cd src-tauri && cargo test
npm run build
node --experimental-strip-types --test tests/worldbuilding.test.mjs   # Node 22; Node 24+ needs no flag
```

- **CI** (`.github/workflows/release.yml`) builds Windows (.exe, .msi and a portable exe) and a universal Mac build on every push to `main`. The `latest` job refreshes a pre-release called **"Latest build"** (tag `latest`), which holds `Lair-windows-portable.exe` and `Lair-mac.app.zip`. The owner copies those to the USB. Builds are unsigned.
- **Browser previews of real data:** drop these into `public/`. They are gitignored and must never be committed: `compendium.json.gz` (the vault's `.obsidian/plugins/wayfarer-compendium/library.json.gz`) and `library-dev.json` (a list of `{path, rel, kind, url}`).

---

## 4. Gotchas we hit

1. **Case-insensitive file systems.** Windows and macOS treat `Drawer.svelte` and `drawer.svelte.ts` as the same import path, which broke CI. Never give two files in one folder names that differ only by case or by `.svelte` against `.svelte.ts`.
2. **Never commit the compendium.** It contains copyrighted sourcebook text. It is copied into each world folder at import time, never into the repo.
3. **No `window.prompt`, `alert` or `confirm`.** WKWebView on Mac doesn't show them. Use inline inputs or the context menu's built-in "Click again to confirm".
4. **The USB drive letter changes.** `relocate_library` in `lib.rs` re-points the library folder to the world's drive. Store paths relative to the world where you can.
5. **Saved layouts outlive defaults.** Changing `defaultBoard()` doesn't affect worlds that already saved a layout. Either bump the setting key (as `dashboard3` became `dashboard4`) or migrate once with a flag setting (see `withoutDefaultBanner` in Home.svelte).
6. **Focus can scroll the Home board.** Focusing an input inside the transformed board scrolls the `overflow: hidden` container. Home resets the scroll; keep that handler.
7. **The data layer is two-sided.** Every data change needs Rust (`db.rs` with a test, plus a `lib.rs` command), `LairApi`, `tauri.ts` and `local.ts`. Schema changes must be additive.
8. **Party notes use Obsidian field names** (`max_hp`, `init_bonus`, `art`). Read through the alias lists in `PartyWidget.svelte` and `tools/initiative.svelte.ts`.

---

## 5. What to do next

Ordered roughly by what the owner has asked for.

1. **Finish the DM Sidekick.** It's the plugin they love most. Lair's version rolls any table, but the original plugin's own generators aren't ported yet: NPCs by ancestry (hard-coded `ANCESTRIES` that read `Assets/Roll Tables/Names/<Ancestry> First|Family Names.md` and `Details/...`), plus encounter and weather. The source is the vault's `.obsidian/plugins/dnd-sidekick/` (`main.js`, `data.json`, `obojima.json`). The owner added Nakudama, Dara, Tortle, Penguinfolk and Axolotl ancestries, and Spirit, Corruption and Lantern Row encounter types. Keep it a generator: nothing is written to a page unless the owner clicks to save.
   - Before shipping, run the five manual checks at the end of [FIELD-GUIDE.md](FIELD-GUIDE.md) on a disposable world. Nobody has run them in the desktop app yet.
2. **Encounters.** An encounter on a page (creatures and counts) gets a **Run** button that loads `initiative`. Source: `wayfarer-encounters`.
3. **Session flow.** A Session page type becomes first-class. Opening a location could offer to play its `music:` property, which the vault already uses. This must stay low upkeep.
4. **VTT.** See docs/VTT.md. Reuse `tools/initiative.svelte.ts` and the compendium. Add a second "player" window for a TV.
5. **Other Wayfarer plugins still in Obsidian:** scenes, shops, handouts, currency, roll tables (`wayfarer-tables`), battlemaps, online (player website), spell-read. Rethink each rather than copy it: for example, Lair already knows the party, the calendar and pages, so tools should pull from those.
6. **Smaller polish the owner noticed or will notice:**
   - The sidebar is a flat list of about 40 characters. Group it by region and place, as the vault's folders were.
   - Obsidian Bases blocks import as empty sections (for example Quest Board). Replace them with live lists such as open quests or who's here.
   - Markdown export.

---

## 6. Working with the owner

- **Shipping.** Push your work to a branch (for example `chatgpt-<topic>`) and tell the owner it's there. CI only builds `main`. Once it's merged, the "Latest build" release refreshes and the owner copies it to the USB. Lair must be closed on the PC before `Lair.exe` can be replaced.

- Make the change, build it, and show a screenshot. They react to what they see.
- Keep replies short and plain. Lead with what changed and what they need to do (usually: restart Lair from the USB).
- When a request can be read more than one way, pick the likely reading, say which one you picked, and carry on.
- Ask before anything you can't undo, and before touching their Obsidian vault. The vault is read-only unless they say otherwise.
