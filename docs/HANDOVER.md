# Gamemaster handover

This is the one handover for the project. It is for an AI (Claude, ChatGPT, Codex or similar) picking up work with no earlier context. Read this first, then [AGENTS.md](../AGENTS.md) (architecture and hard rules), then [DM-TOOLS.md](DM-TOOLS.md) (what every screen does, written for the owner). [VTT.md](VTT.md) covers the battle map module.

**Names.** The app is called **Gamemaster**. It started as **Lair**, and that name stays inside the code: the repo (`bizwastaken/lair`), the Rust crate, the `world.lair` database file, the `world.lair.app` identifier, `LairApi` and old setting keys. Don't rename those, or existing worlds and settings won't be found.

State as of 2026-12-21. Claude built the foundation; ChatGPT built most of the Gamemaster redesign and table tools on the owner's PC between 19 and 21 December; Claude merged that into `main` (PR #2). Older handover files on the USB (`F:\Lair\Gamemaster-handover.md`, `C:\Users\brodi\Downloads\Lair-handover.md`) are superseded by this one.

---

## 1. The owner and what they want

The owner is Brodie, a DM running a D&D 5e campaign set on **Obojima**. They have run the campaign for months in an Obsidian vault that leans on a custom plugin suite (Wayfarer). Gamemaster is their own desktop app to **replace that vault**: an offline, DM-only notebook for running games. Their words: *"it should feel similar to Obsidian but dedicated for TTRPGs."*

How they work:
- They prep on a **Windows PC** and run sessions on a **Mac**. Mac support is a must.
- The campaign lives on a **USB stick** that moves between the two machines. Its drive letter changes (E: or F: on Windows).
- They review builds by running the portable app from the USB, then send short feedback ("player cards are too big", "you can't right-click anything").
- Obojima-specific work is deprioritised for now. Sidekick, quick rolls, shortcuts and real session use come first.
- Wayfarer (their online player site) handles player rolls, summons and the published turn order (asked for on 22 December 2026), and brings its players into Initiative and the Encounter Builder, asking which note is whose (23 December 2026). All of it is an extra module, off by default (25 December 2026), so anything new for Wayfarer must check `app.moduleOn('wayfarer')`. The connect pop-up doesn't talk about initiative. Ask before adding other player integrations.

Lasting preferences. These are as important as the code rules.
- **Low upkeep.** Never add features that make them track something new every session (faction clocks, spotlight trackers, session logs). Derive from what they already write.
- **Few settings.** On 25 December 2026 Brodie asked to "remove fluff and settings that are over the top", and cut the timer back to picking or typing a time. Prefer a good default, or remembering what was last chosen in the tool, over a new row in Settings.
- **Never invent lore.** For campaign content, do only what's asked (for example a name plus one trait). Seeds and examples use structure only.
- **In-world dates** are `YYYY-MM-DD` (Lantern Calendar, imported from Calendarium).
- **Look.** They dislike anything that feels "AI-made": glows, gradients, glassy panels, corner light. The current look is **Parchment**: warm parchment, brown leather sidebar, muted red, broad painted banners with an inset rule, infoboxes. Dark and Light remain in Settings › Appearance. They rejected an earlier green-and-ivory palette and a design too close to Wayfarer's. The paintings in `public/art` are public-domain and approved.
- **Pages** should read somewhat like a Wikipedia article: summary, infobox, contents.
- **Dashboard** (Home) is one fixed page, drawn by `CampaignDesk.svelte`: party cards, calendar, weather, long rest, travel and timer (`DeskTools.svelte`), campaign notes and threads. It replaced the arrangeable widgets. Its row holds the world screens (`src/lib/screens.ts`), which all open as pages; Brodie found a mix of pages and sidebars incoherent, and later suggested these over the sidebar tools. Builders, Shops, Templates, Roll Tables and added community modules sit behind one **Modules** button at the foot of the notes sidebar (`ModulesPanel.svelte`), because Brodie expects their number to grow; new page tools appear there by themselves. Brodie disliked the old Overview and Session Planning tabs, and wants threads to feel like Discord threads. The older free board (Mithos-style GM table) is still reachable by searching "Free board".
- **Right-click should work everywhere.**
- They liked these as references: vvd.world (fantasy worldbuilding look), LegendKeeper, World Anvil, Chronicler (wiki infobox app), and their own Obsidian Campaign Dashboard (party portrait cards with ornate corner frames, Lantern Calendar, weather, long rest, travel and timer widgets).

---

---

## 2. What exists today

Tauri 2 (Rust, SQLite) with a Svelte 5 + TypeScript interface. AGENTS.md has the file map; DM-TOOLS.md describes every feature from the user's side.

| Area | State |
| --- | --- |
| Campaigns | One per folder (`<folder>/world.lair`), shown as books on the shelf (`books.ts`, `BookCover.svelte`). The `kind` setting is campaign, adventure or oneshot; missing means campaign. **Open folder** and **New book** are separate, so a missing folder never silently becomes a blank world. Daily backups (14 kept) go to the app data folder on each computer. Each note keeps up to 24 snapshots (Note history, Version history, Recovery). |
| Notes | Wiki pages with painted banner, infobox, Contents, Page / At the table / Connections / Callouts tabs. Live-preview editor, `/` commands, foldable and draggable sections, lock mode (Ctrl/Cmd+E), note tabs in two panes, hover previews, Markdown export of one note. |
| Organising | Sidebar groups: World Encyclopedia (Characters, Atlas, Factions, Items, Bestiary, Events, Lore, Ecology, Species), Adventure Log (Quest Board, Session Notes, Notepad, Party), Assets, Library. The first two are only the default: Customise sidebar renames, reorders, hides, adds and groups categories (`categories.ts`). Collections have card and table views. Characters have 25 archetypes and a searchable list by place, faction, kind or name (`people.ts`, `peopleFeed.svelte.ts`, `api.noteFacts`); reuse these for anything that asks who is where. Relationships by note ID, local directories for big locations. |
| Dashboard | One page: tool bar, party, next and last session, today and coming events, recent and pinned notes, Idea pad, and Threads with replies. Plan a session (in search, Ctrl + K) opens the session note templates; threads saved with Plan go into the new note. Threads come from the notes (quests, objectives, `- [ ]` tasks, Promises / Loose ends, `#thread`, upcoming dated events). |
| Party | Roster, objectives, journal, party location, shared inventory. |
| Table tools | Initiative + Creatures combat sidebar (pops out to its own window), Encounter Builder (2024 XP budget), Statblock Builder, Compendium, Shops, Currency, Soundbar (Background and Ambience tracks, moods from any folder, volume levelling, set lists), Rules glossary, Dice, Travel (pace, weather, long rest, calendar), Sidekick (setting `sidekickIcon`) and Roll Tables library. |
| Maps | Cartography (atlas maps with pins, nested maps, territories, routes with travel time, day-by-day journeys, exploration mist, grids, a player map for the TV) and VTT battle maps (grid calibration, measure, walls, fog, notes, shared initiative), with a player screen for a TV and a hidden party marker that clears fog. |
| Calendar | Imported Calendarium calendars win. Worlds without one use the Calendar of Harptos. |
| Obsidian import | Not offered in the app: Brodie had it taken out of Settings on 22 Dec 2026. The import code (`import.rs`, `api.importObsidian`) is kept. Notes, frontmatter, images, canvases and the Calendarium calendar. Re-running updates instead of duplicating. Tested 21 Dec on a copy of the real world with ~100 vault notes: Lantern Calendar and today (1989-10-11) came through. |
| Updates | Settings › General checks GitHub releases once a day. Install is manual. |
| Settings and modules | A pop-out Settings window with search, behaviour options and changeable hotkeys. Built-in tools can be switched off per campaign. Community modules (beta) run in a sandbox: see [MODULES.md](MODULES.md). |
| Wayfarer | An extra module, off until switched on for a campaign: links players to notes, brings them into Initiative and the Encounter Builder, asks players to roll, brings in their totals and summons, and publishes the turn order to the owner's Wayfarer campaign. |

### Where things live on the owner's machines

```
<USB>:\Gamemaster\Windows\Gamemaster Preview\Gamemaster.exe   the Windows copy Brodie opens (built from claude/combined-build)
<USB>:\Gamemaster\Mac\Lair-mac.app.zip        Mac build (unzipped on the Mac)
<USB>:\Gamemaster\Worlds\<Campaign>\world.lair a campaign (+ assets/)
<USB>:\Obsidian\Obojima Campaign\       the original vault (read-only for us)
<USB>:\Obsidian\Vault Assets\           shared library: Music Player/, Rules/, Roll Tables/, art, compendium.json.gz
```

`<USB>:\Gamemaster\Source` (`F:\Lair` until the folder is renamed) is a clone on `claude/combined-build`. Don't run npm on the USB; build in a copy on C:. When work is finished, also replace the Gamemaster.exe above, because that is the copy Brodie uses.

---

## 3. Building, testing, shipping

```bash
npm install
npm run dev            # browser preview on :5173, data in localStorage (src/lib/api/local.ts)
npm run tauri dev      # the real desktop app
npm run check          # svelte-check + tsc: 0 errors, 0 warnings
node --experimental-strip-types --test tests/*.test.mjs   # Node 22; Node 24+ needs no flag
cd src-tauri && cargo test
npm run build
```

- **All work goes through GitHub.** Branch, push, open a PR, merge to `main`. Don't leave changes only on the USB or a PC: that's how three days of work nearly existed in one place only.
- **CI** (`.github/workflows/release.yml`) builds a Windows installer, a portable exe and a universal Mac build on every push to `main`, and refreshes the **Latest build** pre-release (tag `latest`) with `Lair-windows-portable.exe` and `Lair-mac.app.zip`. These are release builds (about 22 MB on Windows). The owner copies them to the USB. Builds are unsigned.
- **Updates:** the app looks at GitHub's releases every time it opens and asks (`updates.svelte.ts`, `releases.ts`, `UpdatePrompt.svelte`, `updates.rs`). It only offers a build whose commit contains the running copy's commit, so merge to `main` with a merge commit, never a squash, and push a branch before building a copy from it. On Windows, Update now backs up the open campaign (`before-update.db` in the backups folder), checks the download's checksum, keeps the old exe as `(previous version)`, and restarts. The Mac opens the download page. The names `latest` and `Lair-windows-portable.exe` in release.yml are part of this.
- **Browser previews of real data:** drop `compendium.json.gz` and `library-dev.json` into `public/`. They are gitignored; never commit them (copyrighted book text).
- On the owner's PC, Lair must be closed before `Lair.exe` can be replaced.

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
9. **Line endings.** Code edited on Windows can arrive with CRLF. The repo is LF; normalise before committing or every line shows as changed.
10. **macOS menu.** Tauri's stock macOS menu binds Cmd+W to Close Window. `mac_menu` in `lib.rs` replaces it without that item, so Cmd+W closes a note tab. Keep the Edit menu: copy and paste don't work in a macOS web view without it.
11. **Alt shortcuts.** On a Mac, Option + letter produces a symbol in `e.key` (Option+N gives ˜). Match Alt shortcuts on `e.code` (`KeyN`, `Digit1`), never `e.key`.

---

## 5. What to do next

The ideas doc "Gamemaster: what comes next" (21 Dec) has the reasoning. In order:

1. **Try the Mac build at the table.** Check Alt (Option) shortcuts, Cmd+W closing a tab, the pop-out combat window, dragging notes onto maps, and dropping pictures on an infobox.
2. **Run session mode.** One button on a session note: lock it, dock Initiative + Creatures, show Look back, keep the Soundbar handy; a short Wrap-up offers unfinished tasks to Open Threads. No new tracking.
3. **Scene sound.** Link a Soundbar preset to a scene heading or location (the vault already uses `music:`). Click to play; nothing autoplays.
4. ~~**Sidekick → note.**~~ Done. **Keep as note** on a card creates the note. Rolling alone never writes.
5. **Player screen.** The TV window, true-size squares and hidden party marker are built (see VTT.md), and so are pictures and handouts over the map. Still to add: the vault's paper styles for handouts (wanted poster, letter, scroll and so on) and its handout maker. Test full screen on the Mac with the TV connected. Offline only.
6. **Whole-campaign Markdown export**, optionally mirrored into the campaign folder on close.
7. ~~Split the large JS bundle.~~ Not worth it: start-up measured 0.3 to 0.4 s in a browser (25 December 2026).
8. Remove `tools/EncountersClassic.svelte` and `EncounterBuilder.svelte`'s switch once Brodie has compared the two Encounter Builders.

---

## 6. Working with the owner

- Make the change, build it, show a screenshot. They react to what they see.
- Keep replies short and plain. Lead with what changed and what they need to do (usually: replace the exe on the USB and restart).
- When a request can be read more than one way, pick the likely reading, say which, and carry on.
- Ask before anything you can't undo, and before touching their Obsidian vault or a real campaign file. Test on copies.
