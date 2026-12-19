# Lair field guide

## During prep

Open Templates from the command palette. Search by topic, section or a property such as "habitat". Tick **Customise before creating** to choose sections, page-specific fields and additional callouts. The base page type still supplies its own properties. Existing world types and saved layouts are left in place.

- Flora is filed under Lore. Link its habitats, wildlife and recipes in the infobox.
- Fauna lives under Creatures, with the existing Habitat and CR fields. Link additional ranges, food sources and predators.
- Region & biome, Point of interest, Plane of existence, Festival, Language, Ancestry, Affliction and Recipe & brewing connect those entries to the rest of the world.
- Playable scene and Mystery include empty secret blocks. Use a secret callout for GM-only text. Ordinary headings, summaries, and ordinary callouts can be shown to players.
- Save as template keeps the page-specific property definitions. Property values are left out. The option to keep written text includes everything in the body, including secret blocks.

## During play

Open **At the table** on the current page. This GM-only tab pulls out populated callouts and groups references by kind from links, backlinks, relationships and the page hierarchy. Use the split icon to look up a related page alongside the scene. Type / at the start of a new line in the editor to insert a callout.

Open **DM Sidekick** from the rail, command palette or the page's At the table tab. On an existing Home board, right-click the background to add the widget. There is no need to reset the layout. Results are temporary and can be copied. Rolling never edits a note.

Use the **Roll table** template or a page named **Roll Table: Name**, an imported note under a Roll Tables folder, or a Markdown file under Roll Tables in the shared library. Sidekick understands bullet lists, Markdown tables, dice headers, ranges, and references such as `table: Name#Section` enclosed in backticks. A reference without a section uses the first table. Invalid ranges and unresolved or circular references produce a message instead of a partial roll. If two notes have the same name, include their subfolder after Roll Tables in the reference.

## Development and testing

Based on the GitHub main archive at 6c454c6. The source includes no vault content. The preview is a separate, offline HTML tool. It exports Markdown starter notes and uses the same template and dice modules. It does not connect to a live Lair database.

Run the following in a checkout with Node 24 or newer, Rust and Tauri build prerequisites.

```sh
npm ci
node --test tests/worldbuilding.test.mjs
npm run check
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

Before distributing a desktop build, check the following on a disposable world.

1. Create a Flora page with a linked habitat. Save a custom template and create another page from it. Confirm the fields exist without values.
2. Open the location's At the table tab and open the Flora page beside it. Confirm the original note remains in view.
3. Place a read-aloud callout immediately before a secret. Confirm both appear in GM reference and only the read-aloud appears in Player view, including when embedded.
4. Import two roll tables with identical filenames in different folders twice. Check both contents and roll a nested generator.
5. Switch worlds. Check that recent results are gone and existing board layouts remain unchanged.

The changes do not include a complete port of plugin-specific generators, a live Obsidian sync service, or a new VTT.
