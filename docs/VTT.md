# VTT handover

The virtual tabletop is built as a self-contained module. Read [AGENTS.md](../AGENTS.md) first.

## Where it lives

| Part | Location |
| --- | --- |
| Interface | `src/modules/vtt/`. The entry is `TableScreen.svelte`, shown when the rail's swords button (`app.view.name === 'table'`) is active. |
| Rust | Create `src-tauri/src/vtt.rs` and register its commands in `lib.rs`. Prefix every command with `vtt_`. |
| Data | Add your own tables in the world's SQLite file, prefixed `vtt_` (for example `vtt_scenes`, `vtt_tokens`). Create them with `CREATE TABLE IF NOT EXISTS` when a world opens. Keep everything in the world folder so it travels on the USB. |
| Images | Battle maps and token art can come from the shared library (`api.listLibrary()`, which returns webview-loadable `url`s) or be copied into `<world>/assets/vtt/`. |

## What you can use from the core

- `app` (`src/lib/store.svelte.ts`): `app.pages`, `app.types`, `app.typeById`, `app.pageByTitle`, `app.go({ name: 'page', id })`, `app.notify(text)`.
- `api` (`src/lib/api/index.ts`): `getPage`, `listPages`, `search`, `listRelations`, `listLibrary`, and the other methods there. Add VTT methods to `LairApi` and to both implementations. `local.ts` can keep VTT data in its store for browser previews.
- `render(md, { resolve, showSecrets })` from `src/lib/markdown.ts` renders page text. Use `showSecrets: false` for anything players see.
- Styles: `.glass`, `.chip`, `.btn`, `.input` and the CSS variables in `src/app.css`.

## Expected features

1. Scenes: a battle map image with a grid (square or hex, adjustable size and offset).
2. Tokens: optional, made from the folded list under Notes, with HP, conditions and a link to a combatant by its `id`.
3. Fog of war: manual reveal and hide brushes. Dynamic lighting is optional.
4. Measurement and AoE templates.
5. **Player view:** a second Tauri window (label `player`) for a TV or second screen, showing the map without the DM's secrets. Sync the windows with Tauri events.
6. Initiative: use the existing tracker in `src/lib/tools/initiative.svelte.ts` (`initiative.combat` holds the list, turn and round; `addCreature`, `update`, `hurt`, `next` change it and save to the world). Creature stat blocks come from `compendium` in `src/lib/tools/compendium.svelte.ts`.

## Player screen and party sight

- `tv.svelte.ts` owns the player window. It lives outside the VTT screen, so the TV stays up while the DM reads notes. `Battlefield` shares its live scene only when that map is the one on the TV.
- `TvScreen.svelte` is everything players see. Never render tokens, names, the party marker or walls over map art there.
- `tv.push(card)` puts a picture or handout over the map (`TvCard.svelte`); `tv.take()` brings the map back as it was, black included. Never put file names, page titles, links or secrets on a card: `title` on a picture is only for the DM's bar (`TvCardBar.svelte`). `src/lib/handout.ts` reads a `[!handout]` callout.
- `AreaMark.svelte` draws one spell area for both screens. Kept areas are in `scene.areas`; the maths is in `scene.ts` and tested in `tests/areas.test.mjs`. On the player screen they sit under the fog.
- `scene.notes` are the DM's numbered room notes. They never go to the player screen. Dropping any note from the sidebar on the map makes one.
- `sight.ts` works out what the party sees and is tested in `tests/tv.test.mjs`. Explored areas are saved as filled strokes in `scene.strokes`.
- `wallEdit.ts` is the Edit tool: it follows touching walls as one line, picks a part between grid corners and changes, moves or removes it. Tested in `tests/wall-edit.test.mjs`. `WallPart.svelte` is the small bar beside the picked part.
- `tvView.ts` turns the TV's size into true-size squares.
- `grounds.ts` names the built-in grounds. `ground:grass-tv` is 48 × 27 squares at 3840 × 2160, one inch a square on a 55-inch TV; `ground:grass` is the older 24 × 16 picture. Keep both: maps are saved by these names. Draw them again with `make(kind)` in `scripts/make-grounds.html`.
- `tv_fullscreen` in `lib.rs` moves the window to a display the DM isn't using. In the browser preview the page uses its own full screen.
- A map can be a video or an animated GIF, WebP, PNG or AVIF (`src/lib/moving.ts`, `mapFile.ts`, `src-tauri/src/moving.rs`). Its image is then a path in `<world>/moving-maps/`, with a still at the same path plus `.webp`. `mapPicture` and `mapStill` return the still; `MovingMap.svelte` plays the file as HTML under the SVG, because WebKit misplaces video inside one. The fog stays in the SVG above it. MP4 (H.264) plays on both Windows and Mac.
- The owner plays with real minis on a flat TV and mostly won't use creature tokens, but wants the functionality kept (22 December 2026). Keep them folded away and off the player screen.
- `TvScreen` with `peek` is the small live picture in `TvControls`. It must draw what the TV draws, so change both through the one component.
- `slideView` moves the TV by whole squares, so minis on the glass keep standing on squares. Use it for anything that moves the TV's view.
- On the DM's map B only ever blacks the TV out. Showing the map takes a click.
- Settings have one home each: `VttSettings` is the battlemap, `TvControls` is the TV, `options.ts` is every battlemap. Don't repeat one in another.

## Constraints

- It must run on Windows and macOS (Tauri webview: WebView2 and WKWebView). Test with `npm run tauri dev` on both if you can.
- Use Canvas2D or WebGL (PixiJS is a good fit). Keep 60 fps with a 4k map.
- No network services are required. A player view over LAN can come later as an option.
- Don't change files outside `src/modules/vtt/`, `src-tauri/src/vtt.rs`, the API files and `lib.rs` registration without a clear reason in the PR.
