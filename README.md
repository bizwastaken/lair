# Gamemaster

(Formerly Lair. The repo, code and `world.lair` files keep that name.)

A fantasy worldbuilding and DM app for running tabletop campaigns. It runs on Windows and macOS.

Gamemaster combines a worldbuilding wiki (types, templates, linked pages, relationships, graph) with DM table tools. It stores each campaign as a folder you can keep on a USB stick and open on any computer.

## Features

See [docs/DM-TOOLS.md](docs/DM-TOOLS.md) for every feature, and [docs/HANDOVER.md](docs/HANDOVER.md) for the project's state and what's next.

## Develop

Requirements: Node 22+, Rust (stable). On Linux you also need the [Tauri system packages](https://tauri.app/start/prerequisites/).

```sh
npm install
npm run dev          # interface only, in a browser (data in localStorage)
npm run tauri dev    # full desktop app
npm run check && node --experimental-strip-types --test tests/*.test.mjs
cd src-tauri && cargo test
```

Every push to `main` builds Windows and macOS copies in GitHub Actions and refreshes the "Latest build" pre-release. See `.github/workflows/release.yml`.

## Layout

See [AGENTS.md](AGENTS.md) for the architecture and the rules for contributors (human or AI).
