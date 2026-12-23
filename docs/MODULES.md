# Modules

Gamemaster is made of **built-in modules** and can run **community modules** that anyone can write. Both are in Settings.

Community modules are a **beta**. The API below may still change; `"api": 1` in `module.json` says which version a module was written for.

## Files

A module is a folder inside the campaign:

```
<campaign>/modules/loot-splitter/
  module.json
  main.js
```

Install one in **Settings › Community modules › Choose files** (pick both files), or put the folder there yourself and press **Reload**. Then switch it on. Two complete examples are in [`examples/modules`](../examples/modules).

### module.json

```json
{
  "id": "loot-splitter",
  "name": "Loot Splitter",
  "version": "1.0.0",
  "api": 1,
  "description": "Split coins between the party.",
  "author": "You",
  "icon": "coins",
  "opens": "beside",
  "permissions": ["notes:read"],
  "settings": [
    { "key": "partyFund", "label": "Set aside a share", "type": "toggle", "default": false }
  ]
}
```

- `id`: 2 to 40 lowercase letters, numbers and dashes. The folder must have the same name.
- `icon`: a name from `src/lib/components/Icon.svelte`.
- `opens`: where the panel opens, the same two ways as the built-in modules.
  - `"beside"` (the default) makes it a **tool**. It opens in the right sidebar next to the page the DM is reading, and is also in the Tools menu. Use it for things needed during play, such as Dice. Design for about 300 pixels.
  - `"page"` makes it a **page**. It opens as a tab with the full width, like Shops. Use it for building and preparing.
- `settings`: each gets a control in Settings. `type` is `toggle`, `text`, `number` or `select` (with `options`). `description` is optional.
- `permissions`:

| Permission | Lets the module |
| --- | --- |
| `notes:read` | Read every note, including DM secrets |
| `notes:add` | Create notes, and add text to the end of existing ones |
| `initiative:read` | See the current fight |

No permission allows changing or deleting existing text.

### main.js

Plain JavaScript, with `await` allowed at the top level. Everything goes through `gamemaster`:

```js
gamemaster.panel((values) => [
  { type: 'number', key: 'gold', label: 'Gold', value: 0 },
  { type: 'text', text: `Each gets ${Math.floor(values.gold / 4)}` },
  { type: 'button', label: 'Clear', run: (values) => { values.gold = 0; } },
]);
```

## Hooks

| Call | What it does |
| --- | --- |
| `panel(draw)` | Adds the module to the Modules panel, at the bottom of the notes sidebar. A tool is in the Tools menu too. `draw(values)` returns blocks, and may be async. It runs again after every input, button or `refresh()`. The DM can also put the panel on the Dashboard as a widget; both show the same values, so keep it readable at 260 pixels wide. The DM can choose between three sizes there, and it scrolls when it is taller. |
| `refresh()` | Draw the panel again. |
| `command({id, name, icon}, run)` | Adds a command to search (Ctrl/Cmd + K) and to Settings › Hotkeys. |
| `on(event, fn)` | Listen for an event. Returns a function that stops listening. |
| `settings` | The current values from `module.json` settings. |
| `storage.get()`, `storage.set(value)` | One saved value per module and campaign, up to 250 KB. |
| `notes.list()`, `.search(text)`, `.get(id)`, `.current()` | Needs `notes:read`. `get` adds `body` and `properties`. |
| `notes.create({title, type, subtype, body})`, `.append(id, text)` | Needs `notes:add`. Titles must be new. |
| `notes.open(id)` | Go to a note. |
| `initiative.get()` | Needs `initiative:read`. |
| `calendar.today()` | `{date, label}` in the campaign's calendar. |
| `roll('2d6+3')` | Rolls and adds it to the dice log. Returns `{expr, total, dice}`. |
| `notify(text)` | Shows a short message. |

All of these except `panel`, `refresh`, `command`, `on` and `settings` return promises.

| Event | Sent when | Needs |
| --- | --- | --- |
| `note-opened` | A note opens: `{id, title}` | `notes:read` |
| `turn-changed` | The turn, round or start of a fight changes | `initiative:read` |
| `day-changed` | The campaign's date changes | |
| `dice-rolled` | Dice are rolled: `{expr, total}` | |

## Blocks

`heading`, `text`, `hint` (`text`) · `divider` · `stat` (`label`, `value`) · `button` (`label`, `run`, `primary`) · `input`, `number`, `area` (`key`, `label`, `value`, `placeholder`) · `toggle` (`key`, `label`, `value`) · `select` (`key`, `label`, `options`, `value`) · `list` (`items`: text, or `{text, detail, note}` where `note` is a note id to link) · `table` (`columns`, `rows`) · `row` (`blocks` side by side)

Inputs may also have `change(value)`. Gamemaster draws the blocks, so panels match the campaign's appearance. Modules can't add their own HTML or CSS.

## Safety

- Each module runs in a Web Worker, inside a hidden frame with its own opaque origin and a policy that blocks all network access (`src/lib/modules/sandbox.ts`). It has no page, no files and no Tauri.
- `src/lib/modules/community.svelte.ts` answers its requests and checks permissions there. **Any new method must check a permission before it reads campaign data**, and must not change or delete existing text.
- Approval is kept on the computer, not in the campaign, and covers the exact files. If either file changes, the module stays off until it is switched on again.
- A module that stops answering or sends too many messages is stopped. The app keeps running.
