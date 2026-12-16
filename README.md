# Lair

A fantasy worldbuilding and DM app for running tabletop campaigns. It runs on Windows and macOS.

Lair combines a worldbuilding wiki (types, templates, linked pages, relationships, graph) with DM table tools. It stores each world as a folder you can keep on a USB stick and open on any computer.

## Features (v0.1)

- **World folders:** a world is a folder holding `world.lair` (SQLite). Open the same folder from the PC or the Mac. Daily backups go to each computer's own drive, and the last 14 are kept.
- **Types and templates:** Characters, Locations, Factions, Quests, Sessions, Items, Creatures, Events and Lore, each with subtypes, properties and a page template. All of them are editable.
- **Wiki pages:** banner image, infobox properties, Markdown body with `[[wikilinks]]`, Obsidian-style callouts, and DM-only `> [!secret]` blocks that can be hidden when players can see the screen.
- **Editor:** type `[[` to link a page and `/` for blocks. Lists continue on Enter. Pages autosave.
- **Relationships:** named, coloured relationships between pages (ally, rival, family...).
- **Backlinks**, a **relationship graph** (WebGL), and **search** across every page with Ctrl/Cmd+K.
- **Card and table views** for each type.
- **Shared assets folder:** point Lair at an existing assets folder, and its files are used in place.

## Develop

Requirements: Node 20+, Rust (stable). On Linux you also need the [Tauri system packages](https://tauri.app/start/prerequisites/).

```sh
npm install
npm run dev          # interface only, in a browser (data in localStorage)
npm run tauri dev    # full desktop app
npm run tauri build  # installer for this OS
cd src-tauri && cargo test
```

Pushing a `v*` tag builds Windows and macOS installers in GitHub Actions. See `.github/workflows/release.yml`.

## Layout

See [AGENTS.md](AGENTS.md) for the architecture and the rules for contributors (human or AI). The VTT handover is in [docs/VTT.md](docs/VTT.md).
