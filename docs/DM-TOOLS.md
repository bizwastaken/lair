# Gamemaster

Open the **Campaign library** with the books button at the bottom of the sidebar, or search for it with Ctrl + K. Select a campaign to see its cover and folder. Choose **Open campaign** or double-click the entry. **Open folder** adds an existing folder containing `world.lair`.

**New campaign** offers **Campaign** and **One-shot**. Choose a cover to select the length, then choose **Continue** and enter a name. The length is fixed once you create the campaign. Existing mini adventures still open with their original settings.

- **Rename** updates the name and folder together. You can also change the name in **Settings → Campaign**. Characters that cannot appear in a folder name are replaced. If another folder already has that name, choose a different one.
- **Edit cover** opens the cover settings. A custom title on the cover is independent of the campaign name.
- **Delete** moves the whole folder to **Deleted campaigns** beside your other campaigns. To undo this, open **Deleted**, select the campaign and choose **Restore campaign**. If you only want to hide an entry on this computer, right-click it and choose **Remove from library**.

Gamemaster stores notes, links and Idea pad drafts in `world.lair`. Close the app before copying a campaign and keep the entire folder together, including its media.

The desktop app also saves Markdown copies under **Notes**, grouped by note type. Renaming a character or another note updates its filename. Edit notes in Gamemaster. Changes made to these copies outside the app do not sync back. If a filename is taken or a copy was edited elsewhere, Gamemaster keeps that file and uses a numbered filename for the new copy. Copies include private notes and GM secrets. Check them before sharing.

The cover picture fills the whole front of the book. Without its own picture, the cover uses the campaign banner, then a painting. In **Settings → Campaign → Book cover**, type a title, pick a style, and choose the picture and the book’s colour. Drag the title or the picture on the cover to move it, or select the title and use the arrow keys. The slider changes the size of the title. A cover you made before these settings were simplified keeps its look, shown as **Yours** beside the styles.

Use **+** beside Atlas, Factions or another collection to choose the kind of note. Each choice shows its destination folder. Search for a kind or filter by folder. For example, City goes into Settlements and Guild goes into Guilds. The **+** beside a specific folder offers only its own kinds and goes straight to the name if there is just one. Gamemaster then asks for the name, and creates the note once you give it. Press Escape or **Cancel** to go back without creating anything. Boards and maps ask for their name first too. Sessions suggest the next number, which you can type over.

The sidebar starts with VTT and Cartography, followed by Dashboard, Notepad and the note index. Use the upper toolbar for search and tools while reading or writing. VTT, Timeline, Boards and Webs sit on the Dashboard.

## Make a tool work your way

Tools with something worth changing have an options button (the sliders) in their top bar, or right-click the tool and choose **Options**. The options open beside the tool, so you can see each change as you make it. **Reset** puts that tool back to how it came. Select an enabled tool under **Settings → Tool settings** to open its full page. You can also search for a tool or option by name. There are only a few on purpose. The rest remember what you last chose in the tool itself, such as how creatures are sorted and the view the Timeline and Webs open on. Sidekick has its own page instead.

## The free rules

Creatures, Compendium, Encounter Builder, Shops and Rules work straight away, using the free D&D rules (System Reference Document 5.2.1): 330 creatures, their spells and items, and the conditions. If you have a compendium of your own, press **Choose folder** in any of those tools, or in **Settings → Campaign → Shared assets folder**, and pick the folder that holds compendium.json.gz. Yours then replaces the free rules, and encounters you already saved find the same creature in it by name. **Keep these** hides the note.

## Create

Click + Create beside Notes or press Alt + N. Pick a kind of note on the left, then what it is. **Board** starts an empty board, and **From a template** opens the template gallery, including templates you saved.

Webs, Boards and the Line view of the Timeline have the VTT's blurred scenery and dots behind them, and move the same way: scroll to zoom where the pointer is, and drag to move around. On a board, select a long note first to scroll its text. The blur, dots and zoom speed follow the VTT's settings.

Choose a category on the left to browse its templates, or search across all categories. Every template and kind of note says what it is and when to use it, and search reads those lines too, so typing “rumours” finds Tavern. Use Blank to start with the usual properties for that category. Event → Milestone records a dated milestone. A Thread note tracks the job itself. Ecology groups Flora and Fauna. Existing plant and animal notes keep their original types.

In **Templates**, select **New template** to choose a note type, a kind and starting content. You can also select **Make a copy** on a built-in template. Use **Yours** to edit your templates. **Remove template** leaves existing notes intact. **Restore defaults** brings back individual built-in templates or all of them together. Deleting a custom template is permanent.

The Bestiary includes the 14 standard D&D creature types and Spirit. Choose **New template** in the creature picker to save a layout for a specific kind.

The **Party member** template follows the full player note from your TheBadDM vault. Fill in only the parts you need, or use Customise to leave sections out. Its hooks are in a secret callout. A birthday places the character on the Timeline.

## Browsing a note

Click text to edit it in place. A callout shows a short prompt until you write in it. Click its body to edit it again, or its title bar to fold it. Each kind has its own colour and icon, and headings inside it are ruled off. Read aloud is always parchment, whichever theme you use. **Settings → Appearance → Callouts** has three looks: Soft tint, Banner and Ruled. Use **Contents** to jump to a heading.

Choose **Lock** or press **Ctrl + E** (**Cmd + E** on Mac) to prevent accidental edits in this tab. **Unlock** or the same shortcut restores editing. The lock lasts until you close the tab or leave the campaign. Links still open other notes. DM secrets stay visible. Choose **More → Split view** to open another note alongside this one. Choose **More → Close split view** to return to a single pane.

## Writing and recovery

In a note, open the three-dot menu and select **Hide properties** to expand the writing area. Select **View properties** to restore the panel. Gamemaster remembers your choice for each note, including locked notes.

Select text in an unlocked note to open the formatting bar. Bold and italic toggle on and off. Use **Page link** to choose an existing note or name a future one. The selected words stay visible even when they differ from the destination title. **Checklist** and **Callout** apply to whole lines. Search the callout list for Read aloud, Secret, Clue or another type. Use Ctrl / Cmd + Z to undo a change in one step.

Click an italic template prompt once and type to replace it. A click alone leaves the prompt intact. Click away from a callout to see its finished appearance.

Use **Ctrl / Cmd + F** in either pane to browse headings. Type to search the note body, then use ↑ or ↓ and Enter to jump to a matching line. This opens folded sections and works while the note is locked. Use Escape to return to the note.

Hover over a Markdown heading and drag the dotted handle onto another heading at the same level under the same parent. Nested headings and their contents move with it. Use Alt + Shift + ↑ or ↓ to move the current section, and Ctrl / Cmd + Z to undo. The chevron folds the section while this editor is open. Ctrl / Cmd + Shift + . does the same from the keyboard. Contents opens folded sections as needed.

Type / at the start of a line. Try /scene, /todo, /secret, /link or /roll table. Choose a suggestion with Enter or Tab. In the infobox, click the pencil beside a property label to edit its value in place. The linked name still opens the note.

Type [[ and part of a name to link a note. If there is no such note, choose **Create** at the end of the list, or click the link later. Pick what it is, such as a character or a location, and its kind. **Create** makes the note and leaves you where you are. **Create and open** goes to it.

When you rename a note, links to it change with it as soon as you leave the title: in other notes, on boards and maps, and in the notes on battlemaps. The words shown for a link stay as you wrote them. Links are left alone if another note already has the new name.

Paste a picture into the text with Ctrl + V, or right-click and choose **Paste**. It gets a line of its own and is kept in the campaign’s `pictures` folder. Dropping a picture on a note still changes the infobox picture.

### Session layouts

Choose **Layout** above a session note. **One long page** lets you jump to headings. **Side list** lets you collapse Scenes and drag a scene by its handle while editing. Use the panel button beside **Layout** to hide or show the section list without leaving the current scene. **Scene by scene** keeps numbered shortcuts, clues and people nearby. **Folded sections** lets you open several sections together, such as the countdown and the current scene. Use **Add section** to insert a section or a scene.

Choose the default for new sessions in **Settings → Writing**. Changing a completed session asks for confirmation.

For a fork, insert **Route columns** in a session and keep the Route A and Route B headers. In each column write **Next:** followed by the exact scene title. Once both destinations resolve, use the links below the table or lock the note to see route cards.

The toolbar clock opens **Note history**. Browse recent edits, revisit notes from this session or search **Recovery** by title. Use Alt + ← and Alt + → outside the editor to go back and forward.

For a single note, open **More → Version history**. Preview the saved Markdown and properties, then choose **Recover a copy**. The new note has its own ID. Existing notes, incoming links and relationship records are left alone. Recovered copies do not recreate map pins or relationships. Earlier edits omit embedded portraits and banners to save space.

Right-click almost anything for what you can do with it: notes, links, tabs, folders, tools, cards and arrows on a board, cards on a web, calendar days, songs and creatures in a fight. An empty spot offers Back, Search and New note. Point at an item with an arrow to open more beside it. The arrow keys, Enter, Esc and the first letter of an item work too. In the VTT and Cartography, right-click for actions at that spot or press Q for all map tools.

From this update onwards, each campaign database keeps up to 24 snapshots per note, including a snapshot before deletion. Within each five-minute interval, the first and most recent pre-edit states are kept. Deleted content can therefore remain in the local campaign file. The desktop app also keeps the last 14 daily database backups on this device, taken shortly after opening the campaign. Keep a separate copy of the full campaign folder for media and protection against drive failure.

## Find a note

World Encyclopedia holds the Atlas, Bestiary and other reference collections. Adventure Log groups Threads, Session Notes and Party. Notepad sits below Dashboard. Open **Party** under Adventure Log to add or browse party members. Characters holds NPCs, merchants and patrons. Older Hero, Villain and Mage notes keep their original labels under NPCs. To move a character into Party, change Kind to Party member on the note.

Open **Atlas** and choose **Folders** for a list of folders. Select one to browse it. The number at its end counts the notes inside. Use **Cards** or **Table** to browse all locations. Your maps and pins stay in **Cartography**.

### Party overview

Open **Adventure Log → Party → Overview**. Choose a name to open the character, or use the split icon to keep the roster in view. Choose **Objectives** or **Background** to open a character’s journal. Switch between goals and relationships without moving the roster. Press Escape to return.

- **Set party location** records the group's current position separately from each character’s Where field. A linked location opens its note. Map names and the precise pin position stay in Cartography.
- **Add objective** creates a personal goal. Choose **Track** beside a linked personal thread to add it to your list. Check off the first open goal directly on the roster, or reopen a completed goal in the journal. The original thread and character notes stay intact.
- **Shared inventory** tracks quantities of supplies, treasure and property. Adding the same entry again increases its quantity.

Type a name or select a matching note for a location, objective or asset. A unique exact match links to that note. Other entries stay as text. Use **Undo** immediately after removing an entry.

### Living locations

Open a settlement in Atlas to see its **Local directory** in the **Connections** tab. Choose a category to open or collapse it. Larger groups have search and **Show more**. The full list is underneath, including past threads and mentions.

- **People** follows the Where property, local buildings and residents. Characters recorded as dead or missing are excluded.
- **Factions** shows control, headquarters, territory or local presence, plus any recorded influence and attitude.
- **Shops** includes linked shops, inns and taverns. Choose **Open shop** for a linked inventory.
- **Threads** shows open work. **Events** lists current and past events by campaign date, newest first.
- **Rumours** includes linked rumour notes and lines under a Rumours heading. Select a line to jump to it. Check it off or strike it through to remove it from the directory.
- **Maps** opens the connected Cartography maps and pins. Other local landmarks and buildings appear under **Places**.

### Characters

Choose an archetype when you create a character: NPC, Ally, Companion, Hireling, Villain, Henchman, Rival, Ruler, Noble, Official, Patron, Merchant, Innkeeper, Artisan, Guard, Soldier, Priest, Scholar, Mage, Criminal, Spy, Guide, Sailor, Performer or Deity. The sidebar files them in twelve folders. Add your own kinds and they get folders too.

Open **Characters** for everyone on one page. Group the list by place, faction, kind or name. Search by whatever you remember, such as a role and a town: every word can match the name, role, place, faction, ancestry, aliases or summary. A place includes everywhere inside it, so a region finds the people in its towns. The filter above the sidebar and Ctrl/Cmd+K search the same way.

This comes from what the notes already say. A character's place is the **Where** field, then the location their note sits inside, then a location that lists them as a resident, leader or owner. With more than 150 characters the list starts as headings with counts. A sidebar folder with more than 30 shows the ten edited last, with **Find among all** above them. The sidebar files **NPCs** by place: region, then town, then shop or landmark, following what each place is inside. Change **Where** on the note and the NPC moves by itself. Someone in a town whose faction is a shop there is filed in the shop. NPCs without a place, or with one that has no note, are under **No place yet**. Click + on a place to add an NPC there.

### Note tables

Choose **Table** in any collection. Filter by name, summary or visible property, and select a heading to sort. Click a linked place or faction to open it beside the table. Click a row to open its note, or Shift-click to keep the table open.

Automatic columns prioritise populated worldbuilding fields and adapt to the pane width. Use **Columns** to choose specific fields, including combat stats if needed. **Restore automatic** brings back the default selection. Each collection remembers its view and columns. Party and Characters have independent settings.

Expand a collection to browse its starter folders. Open Atlas → Settlements and click + to add a town, village or city. Atlas uses the same groups when you create a place from a map pin. Look under **Routes** for passes and portals, **Dungeons** for crypts and lairs, and **Planes** for demiplanes. **Worlds** holds the worlds themselves. The sidebar groups notes by kind. In the Atlas, **Settlements** are grouped by region, and **Points of Interest** by region and town. **Geographic** holds regions, and rivers or forests that belong to no region. A place moves by itself when you change its kind or what it is inside. These folders are views of your campaign database. Changing a subtype can move a note between groups without moving files on disk.

### Your own sidebar

Click the sliders button beside the first heading in the sidebar to open **Customise sidebar**, or right-click any category. Rename a category, change its icon, drag it to another place, hide it, or add your own. Groups such as World Encyclopedia can be renamed, moved, added and removed too. **Hide group** hides everything in a group, and **Show group** brings it back. **Start from** applies a ready-made set: Everything, Essentials, One-shot or Science fiction.

Hidden categories stay in search, links and tools, and the sidebar filter still finds their notes. Built-in categories can be hidden but not removed, because tools save notes to them. When you remove a category of your own, its notes move to the category you choose first. **Undo** takes back each change until you close the world.

Ctrl-click a page or press Shift + Enter in search to open it alongside another note. Drag the divider to resize the panes. Double-click it to restore equal widths. In narrow panes, select Show infobox to reveal the picture and facts.

Notes and map previews share a heading and a short list of worldbuilding facts. Edit the values directly in the note or open All properties for the full worldbuilding fields. Character references lead with role, ancestry, whereabouts and faction. Existing combat values stay in the campaign and are available to initiative.

## Note tabs and connections

Open a note to keep it in the tab strip. Right-click a tab to pin it, move it to the other pane or close the other unpinned tabs. Middle-click closes an unpinned tab. Hold the left button on any tab to pick it up. Let go on a tab bar to reorder it or move it between panes, near the right edge of a note to open it beside, or anywhere else to give it a window of its own. A label beside the pointer says what will happen, and Escape puts the tab back. Close a note’s window, or press its dock button, to turn it back into a tab. Closing the split reunites the tabs. Pinned tabs and sidebar pins are independent. Open note IDs and the pane layout are remembered on this device for each campaign folder.

Use **Add linked note** in the **Connections** tab of a location, faction or character to create a related page in the other pane. Give the original note a unique title first. A character’s Where link, a guild’s Base link and a tavern’s Inside field put them in Residents, Local factions and Establishments on a settlement. Ordinary text mentions with wiki links appear in Connections. Property links use titles, so check them after renaming the target.

### Link existing notes

In the **Connections** tab, choose **Add linked note → Link existing note** on a character, location or faction. Find the other note and select the relationship. For example, select **Has resident** on a town and the character will show **Lives in**. For a tavern, choose **Contains** on the town or **Located in** on the tavern. Use **Based in** on a guild to add it to a settlement’s local factions.

For notes other than sessions, the **Connections** tab lets you add or remove relationships. Choose **Custom** for your own label. A relationship uses note IDs and survives a rename. It does not change either note’s text or infobox. Removing a relationship leaves independent links in properties or text intact.

Link a character in a session note with [[Character name]] to include that session in the character’s appearances. Dated sessions appear newest first using the campaign calendar. Scenes appear separately. Hover over a linked note for its summary or an extract and up to three worldbuilding facts.

### Atlas folders

**Atlas** opens on a list of folders by kind, from Settlements to Worlds, including the empty ones. Each has an icon and a line on what belongs there; hover over one to see the kinds inside. Choose one to see its places, narrow it to one kind, or add a new place there. Every place is listed under the folders.

### Large locations

Connected notes are listed in the **Connections** tab, never on the page itself. A location with many connections shows them as a **Local directory**, with a count for each section. **Places** includes establishments, settlements and landmarks.

Search by name or summary and filter by kind, such as Tavern. Use the split button to open a result beside the directory without losing your search. There are eight results per page. **Reset** clears both the filters and the search. Open **Connections** for the full directory.

## Shortcuts

Press Ctrl or Cmd with / for the shortcut list. Alt is Option on Mac. Navigation shortcuts leave text fields alone.

| Keys | Action |
|---|---|
| Ctrl or Cmd + P or K | Search, with recently viewed pages first |
| Shift + Enter | Open a page result beside the main page |
| Ctrl or Cmd + E | Lock or unlock the current note |
| Ctrl + Tab | Next note tab. Hold Shift for the previous tab. On a Mac use Control, since Cmd + Tab switches apps |
| Ctrl or Cmd + W | Close the current unpinned tab |
| Ctrl or Cmd + Shift + T | Reopen a recently closed note tab |
| Ctrl or Cmd + S | Save the note in the focused pane |
| Alt + 1 through 7 | Dashboard, Boards, Cartography, Timeline, Webs, Roll Tables, VTT |
| Alt + Left | Back |
| Alt + N | Open Create |
| Alt + F | Hide or show the sidebar |
| Alt + S | Toggle Sidekick |
| Alt + O | Toggle Threads |
| Alt + D | Dice |
| Alt + I | Initiative |
| Alt + T | Travel tools and calendar |
| Alt + A | Soundbar |
| Alt + G | Rules glossary |
| Esc | Dismiss the active panel |
| Alt + M | Stop music and ambience |
| Alt + R | Reroll a Sidekick result or run the selected generator or single table in the library |

Hover over a sidebar page or wiki link to preview it. Pin a page from its header. Click the 204 × 204 infobox square or drop a picture onto it. Pictures crop to fit. Right-click to replace or remove the picture. The More menu exports the current page as Markdown with properties. Artwork and related pages are separate.

### Soundbar

- **Choose a music folder** to play files in place. Use **Add audio** or drop files onto Soundbar to copy individual tracks into your campaign. You can add MP3, OGG, WAV, FLAC, M4A, Opus and WebM files.
- **Manage audio folders** beside Add audio lets you add folders, rename groups, hide them or classify them as Calm, Combat or Ambience. Groups with the same name appear together. Your original files stay in place.
- **Background** and **Ambience** each remember a folder. Select a channel to browse it or use the arrows between them to switch views. Playback continues when you switch. Open the folder selector to search by name or expand a group. Each folder shows its track count. Star a favourite or use the swords to switch between calm and combat tracks where both are available.
- **Search** filters the current view by track, playlist or folder. Use the page controls to browse 48 entries at a time. Choose tiles or a list above the volume controls.
- **Play** a track by selecting its title. Select it again to pause or resume. Each track has controls to copy its name, repeat, stop, adjust volume and open settings. A playlist plays its tracks in order.
- **Now playing** shows tracks on both channels. Use the playback controls to skip, seek, pause or stop. **Stop background** and **Stop ambience** affect one channel. **Stop all** or Alt + M stops both.
- **Volume.** Background and Ambience each have a slider. **Level** plays every song in that list at the same loudness, whatever its source. It starts on for background music and off for ambience.
- **Measuring.** A song is measured the first time it plays, so it may settle in the first second or two. **Settings → Built-in modules → Soundbar → Measure all** does the whole library ahead of time. Measurements are saved in the campaign and travel with it.
- **Set lists** remember the current background song or queue, the ambience and both volumes.

## Dashboard

Choose **New Session** under **Session Notes** to start with **Campaign session** or **Standalone session**. Both are available in every book. Each opens as a full-width note. Fold sections or move them by dragging the handle on a heading.

The campaign Dashboard shows the party, calendar and table tools, with Threads across the bottom. Use the sidebar for **Cartography** and **VTT**. Scroll inside Threads to browse longer lists or expand the panel for a full page.

Use **Add a party member** to create a player note. Choose cards or a list with the buttons beside it. Select a character to open their note. Weather, long rests, travel and the timer are available when **Travel** and **Timer** are enabled under **Settings → Built-in modules**.

The Dashboard, collections, Notepad, Boards, Cartography and Timeline have a full-width banner with the page's cards on its lower edge. Hover over the far right of a banner on one of these pages or on a note to show its buttons. Choose **Adjust banner** to change its height and the position of the artwork, then **Done**. Choose **Change banner** to use your own artwork. The height is shared, so these pages always match. Timeline is lower in a short window, to leave room for the timeline. Each page keeps its own artwork position, and each note keeps its own height.

Choose **Week**, **Month** or **Year** on the calendar. The arrows browse dates without changing the campaign date. **Today** returns to the current in-world date. Select a day to see its notes.

The banner shortcuts open Timeline, Boards and Webs. Use **Modules** in the notes sidebar for Encounters, Shops, Statblocks, Templates and Roll Tables. **Tools** opens Initiative, Creatures, Rules, Compendium, Dice and Soundbar in the right sidebar.

An existing mini adventure shows the party, sessions and a list of its people, places, creatures, items and threads. A one-shot’s Dashboard shows the party, weather, long rest, the timer and the VTT, with buttons for the one-shot and the Notepad. Both have a shorter sidebar, where other kinds of note appear once you write one. A one-shot leaves out the World Encyclopedia (Atlas, Characters, Items and Bestiary) even then: search and links still open those notes, and **Show group** in Customise sidebar brings it back. Both start without Timeline, Webs and Boards. One-shots open with the left sidebar visible. VTT is available and Cartography is disabled. Threads and Shops start switched off. You can enable them in **Settings → Built-in modules**.

### Session notes

**Campaign session** starts with **Quest Board**, which lists open threads with their status and goal. Under **Party Review**, choose **Add party** for a linked line per character. This skips characters already listed. Write a read-aloud opening in **Strong Start**. Use **Major Scenes** for the main events and **Minor Scenes** for optional encounters. Keep a checklist of secrets and clues, link people, places and monsters, and note possible rewards. Write down decisions in **Log** and where to resume in **Next Time**. Use **⋯ → Session details** for the summary, dates, status and linked threads.

**Standalone session** prepares a complete adventure. In a one-shot book, **Prepare session** opens the same template picker. Start with the premise, private background and opening scene. Under **Scenes**, describe how events escalate. Duplicate the first scene as needed. Finish with the climax, key NPCs, clues, an optional puzzle and a session log.

In an encounter, select **Add creature** and start typing a creature’s name. Choose a match and change the number before the name for multiple foes. Move outside the block to see the creature’s stats and combat controls. Use the pencil to edit it again, or type **/encounter** on a new line to insert another encounter.

Add or remove headings directly in the note. Changes to a template only affect new notes.

Open **Tools** and select **Initiative**, **Soundbar** or **Travel** without leaving the current note or map. Travel includes pace, weather, long rests and the campaign calendar. Use the VTT for encounters on a grid. Search for “Free board” with Ctrl or Cmd + P to use the original canvas, then choose Dashboard to return.

### Threads

Threads work like a chat with yourself. The list on the left gathers unresolved work from your notes. Select a thread to open it, then type in the box at the bottom and press Enter to add a reply. Shift + Enter starts a new line and [[ links a note. Replies are grouped by in-world day. Right-click a reply, or use its dots, to edit or delete it. Threads with their own note and events also list the sessions that link to them.

Use **+** to start a thread of your own that isn't in any note, or open **Threads** under **Adventure Log**. The corner button opens Threads on its own page. **Note** opens its source beside the Dashboard. Right-click a thread to archive it. The box button lists archived threads, where you can restore them. Replies are optional and never change your notes.

**Done** finishes a thread where it came from: it ticks the line in its note, marks a thread’s note as Done or ticks off the party objective. Choose **Undo** above the list to take it back. Threads you started yourself move to Archived. Events clear on their own date. Right-click a thread to pin it to the top.

Open **Tools → Threads** or press Alt + O to use threads in the right sidebar beside any page. While a note is open, its own threads and the ones that link to it are listed first under **On this note**, and a new thread is attached to that note unless you untick the box.

- **Add details** on a thread holds who gave it, the reward, steps to tick off and whether the party knows about it. All of it is optional. An eye in the list marks the ones the party knows about.
- **Give it its own note** in the ⋯ menu turns a thread into a note for longer writing, with its details and replies. Such notes are listed under **Threads** in the sidebar. The steps are the checklist under **Steps** or **Objectives** in the note, and the reward is its **Reward** section, so you can change them in either place.
- **Show on player screen** in the ⋯ menu shows the name, the current step and the ones already done. Later steps stay with you.
- Threads with a note stay listed until their status is Done or Failed.
- Open objectives come from the Party journal. A linked personal thread is listed once.
- A checklist item such as `- [ ] Prepare the handout` appears as a task. Choose **Done**, or check the box in the source note, to clear it.
- Use bullets under **Promises** or **Loose ends**, or mark a line anywhere with `#promise` or `#thread`. Use one item per line. Check it off or strike through the bullet text when resolved. Plain narrative is left alone.
- Current and upcoming events follow in-world dates, including festivals and ongoing date ranges. Advance the calendar under Travel to update them.

The list uses your campaign notes. Archived threads and replies remember the source and its exact line. If you finish or reword that line, a thread you replied to moves to Archived with its replies, and the new wording starts a fresh thread.

Open **Settings → Appearance** or search for **Appearance** with Ctrl + K. Changes apply to the current campaign and its detached windows. New campaigns start with Parchment. Choose an ink, or switch to Dark or Light for the other palettes. Choosing an ink or palette clears a custom accent. Gamemaster adjusts accents for contrast.

**Text** has the note font, size, spacing and heading styles. **Notes** has the text and infobox widths, template hints, Calm mode and an option to match reference cards to your theme. Narrow panes adapt the infobox width to fit.

**Export** downloads a style JSON file without notes or images. **Import** accepts these files or the Obsidian Style Settings file at `.obsidian/plugins/obsidian-style-settings/data.json`. It reads supported Campaign look and ITS options and leaves other settings alone. It does not install themes or run CSS. Undo an import or reset before making another change.

**Artwork** controls the page banners, the campaign banner and the backdrop. Banners show in Parchment, Light and Dark unless you choose **Hide**. Each note keeps its own banner and infobox picture. Use More to change or hide a note banner, or restore the painting. Dropping a picture on a note changes the infobox picture. Reset keeps your custom images.

Open **Notepad** below Dashboard. Three quick rolls stay at the top, with a page to write on below. Choose **Customise** to add To-Do, Timeframes, Players’ Personal Goals, Random Events or more writing, and to move, rename or resize them. Removing a section keeps its contents.

Press Ctrl + Enter in the writing, or click **Turn into a note**. Choose a new notepad and folder or append the text to an existing notepad. Saving clears the draft after the note is saved. Saved notes are listed under the page. Each of the three quick rolls has a table selector, and **Add to my writing** puts a result on the page.

### Session Notes

Both session templates start with the status Planned, today’s date and the current in-world date. Change its status to Played afterwards. Both dates can be edited. Open **Session Notes** for a chronological table of session titles, summaries and dates. Expand it in the sidebar for a single list.

### Scenes

In a session note, open **⋯ → Scenes and encounters** and choose **Add scene**. Give the scene a name and choose any combination of a VTT battlemap, weather, a saved encounter, a Soundbar set list and player artwork. Select **Save scene**. The menu beside a saved scene lets you edit, reorder or remove it.

**Start scene** applies the selected options. Weather affects the chosen battlemap, or the current VTT map if you leave the map unchanged. Initiative loads the creatures and waits for you to start combat. If an encounter is already in progress, you can leave it in place and start the other parts of the scene. Artwork is previewed before you choose to display it on the player screen.

Use **Modules → Switch on or off → Scenes** to hide or restore the scene controls. Turning off the module keeps your prepared scenes.

## Note tabs

**Page** holds the note and its infobox. **Connections** brings together related notes, mentions and local directories.

## Sidekick

Click the Sidekick icon in the upper-right corner or press Alt + S. Sidekick opens below it and stays in place when you switch pages, resize the sidebar or move combat to another display. Click the icon again or press Esc to close Sidekick. It reopens where you left it.

Sidekick never writes a story. Every result is drawn from roll tables you can read and change.

- **Roll** has a button for each thing you can roll, in plain words. Click one for a name and a short line. Click it again, or **Roll again**, for another. Results do not repeat until a table runs out.
- Pick a type, such as an ancestry or a kind of shop, from the list beside **Roll again**. **Back** returns to earlier rolls.
- Click the name or the line to change only that part. Right-click it to copy it or to edit any table it came from. Right-click a button to edit its table or take it off Sidekick. Right-click the Sidekick icon to roll the last button again.
- **Copy** takes the whole result. **Insert** puts it at the cursor in the note you are writing. **Create note** makes a note of the right type with the details in a secret callout. **Save** keeps a result in History.
- **Explore** rolls three places at once, each with something going on. **Wild magic** has the standard d100 table and a longer list of strange effects. Pick **Standard** to roll only the usual one.
- **DM Screen** has quick rules for checks, environment, combat, tavern games and prices, with one search across them all. **Rules** is the full glossary.

Choose **Customise** at the bottom to make Sidekick yours. It opens as a page, laid out like Roll Tables, with a preview of your buttons beside it.

- Pick a button to rename it, choose its icon, change which table it rolls on, try a roll or take it off. Drag buttons in the preview to reorder them.
- **Edit table** opens the button's results as rows, right there. See Editing a roll table below.
- **Not added** lists the extra prompts, such as Fight, Puzzle and Villain, and every other roll table. Any of them can be a button.
- **+** makes a new button from a name, an icon and one result on each line. It also makes a roll table you can edit later.
- **Appearance** sets how many buttons sit in a row, where their icons go, the panel's width, what it opens on and Sidekick's own icon. **DM Screen** chooses its topics.

These choices are saved with the campaign.

In **Roll Tables**, **Add to Sidekick** gives the open table a button, and **Delete** removes a table you made.

To change Sidekick's icon, choose one under **Customise → Appearance**. The crystal ball is the default. Every icon takes its colours from your palette and accent.

For dice, open **Tools → Dice** or press Alt + D. Use **History** for recent or saved results. Open **Roll Tables** or press Alt + 6 for campaign tables, standalone prompts and the tables that power Sidekick. Choose a folder to narrow the list. Follow a linked table to adjust a name, detail or outcome. You can add your own tables, pin favourites and restore a bundled table to its default. Your edits apply to this campaign. Stock updates leave edited tables intact.

### Editing a roll table

Choose **Edit** in Roll Tables, double-click a result, or right-click a Sidekick button and choose **Edit its table**.

- Type in any result. **Enter** adds one below, **×** removes one, and the handle moves it. Alt + Up or Down moves the result you are typing in.
- Paste a list to add every line as its own result.
- **Make some results more likely** adds a chance beside each result. The dice and ranges are worked out for you.
- **Insert a roll on another table** puts another table's name in { }. That table is rolled whenever the result comes up. The tables it uses are listed below, so you can edit those next. Opening one saves your changes first.
- **Undo** brings back what you last removed or replaced. **Save** or Ctrl + Enter keeps your changes, and **Cancel** drops them.

**Edit as text** shows the same table as Markdown: a bulleted list for equal chances, or a table with a die and inclusive roll ranges. There, `table: Tavern Names` between backticks rolls another table. A campaign note named “Roll Table: Tavern” can also supply a roll table. Save generated results to keep them in History.

## Table tools

Open **Tools** at the top right. Everything in it opens beside your page, including the tools you add yourself. Every tool is a module, so **Modules** at the bottom of the notes sidebar has all of them: the ones in **Tools**, the builders, Shops, Templates, Roll Tables and any you add. A small sidebar mark on a card means it opens beside your page. Its panel slides out with a search box; pin the ones you use most to keep them at the top. **Switch on or off** turns the panel over to a list of every module, and **Add a module** opens Settings. Use the arrow keys to browse, Enter to open and Escape to dismiss. Keyboard shortcuts also work outside text fields. New compact tools start in the upper group of the right sidebar. Shops, Templates, Roll Tables and both builders open in workspace tabs. Click a note or sidebar destination to switch away, then click the tool tab to resume. Save drafts before closing tabs or exiting. Open Templates with Alt + Y, select a layout to preview its infobox and sections, then choose Customise or Create page. Right-click a collection card or table row for page actions. Click Delete page twice to confirm.

In the sidebar, **Assets** lists your saved encounters and shops, and appears once you have one. **Library** opens the Compendium and Rules Glossary. On the Page tab of an unlocked Bestiary note, select **Add stat block**. In item notes, use **Add item card** or **Add spell card**. Search the compendium and select an entry to display it in the note. **Change card** replaces the link. **Remove card** keeps the compendium entry intact.

### Right sidebar

Tool tabs can be picked up the same way as note tabs. Drop one in the top or bottom half of the right sidebar, move it along its bar to reorder it, or release it outside the window to detach it. Releasing it over an unsupported area cancels the move. Builders can also go up to the note tabs. You can still right-click a tool's tab and choose **Open in its own window**, or use the arrow in the corner of a builder, the VTT or the notes sidebar. Drag its title bar to another display. Use **Dock** or close the window to bring it back. The X inside a tool dismisses it. Choosing a detached tool from **Tools** brings its window forward. Keep Gamemaster open while using these windows.

**Initiative** and **Creature Pane** open independently. Press Alt + I for the tracker and Alt + B for a creature card. Drag the creature tab to the lower half of the sidebar to keep both visible. Either tool can move to its own window.

Use the sidebar icon beside **Tools** or **Alt + J** to show or hide the right sidebar. Right-click a tab to move it to the other half, open it in its own window, add another tool or close it. Choose **Pin** at the end of the bar to reopen a tool in that position next time. Closing a tab removes its pin. You can also put a builder in the sidebar and use **Open as a page** in the same menu to continue in a wider tab. Sidekick stays with its icon.

Drag either sidebar’s inner edge or the divider between the top and bottom panes. Double-click to restore the default size. You can also focus a divider and use the arrow keys or Enter. Gamemaster remembers all three sizes on this device. On smaller screens the notes index makes room for combat. Use **Alt + F** to return to the index.

Click an underlined spell in a creature’s stat block to open its Spell Search card. Close the card to return to the same creature. Spell links use your available compendium.

Creature Pane follows the current turn and shows the next creature during a party member’s turn. Select a monster in the tracker or search results to pin its card. Choose **Follow turns** to resume. Switch between traits and actions, or click an underlined roll. During combat, use **+ Creature** in Initiative to add several copies or a custom combatant.

| Tool | Shortcut | At the table |
| --- | --- | --- |
| Initiative | Alt + I | Add the party, enter player rolls and start combat. Click a foe’s name to inspect its stat block. |
| Dice | Alt + D | Click a die, or right-click it to roll several. Type a roll and press Enter; the up arrow brings back earlier ones. Click a result to roll it again, or right-click to save it as a button. Stat block rolls land in the same log. |
| Creature Pane | Alt + B | Find a creature, select a trait or action tab and click a roll. Add it to initiative or edit a copy. |
| Currency | Alt + C | Enter the coins and party size. Each share uses whole coins. The remainder stays separate. |
| Encounter Builder | Alt + E | Search for creatures on the left and build the encounter on the right. Choose who is in it, check the 2024 XP budget, then start it, add it to the fight under way or save it. |
| Shops | Alt + H | Roll a shop, or name an empty one and restock it. The merchant's mood, haggling and base percentage sit in one row and set the asking price. Selling a unit updates stock and sales. Create a shop note for live inventory and a link back to the shop. |
| Statblock Builder | Alt + K | Start blank or use Randomise to pick a creature by type and CR. Edit the copy with a live preview. Save to Bestiary creates a linked note. |
| Compendium | Alt + L | Search creatures, spells, equipment and conditions. Click an entry to read its details. |
| Spell Search | Alt + P | Type a spell’s name or what it does, such as `level 3 fire`. Pick a level or class, or open Filters for school, casting time, damage, saving throw, concentration and ritual. Click a card to read the spell. Each spell is listed once, in its newest version. |
| Item Search | Alt + X | Type an item’s name or what it does, such as `rare ring`. Pick a kind or rarity, or show only items that need attunement. Click a card to read the item. Select **Every version** to see each source and weapon variant separately. Otherwise, select an enchantment to choose the weapon or armour it applies to. |

Compendium and Creature Pane search by what a thing is as well as its name: try `cr 3 undead`, `level 3 fire` or `rare ring`. The lists below the box narrow by challenge, type, place, level, class, school, kind or rarity. **Pick one** opens a random match. Each name is listed once in its newest version; choose **Every version** or a book to see the others. Right-click a creature to add up to eight to initiative.

In a stat block, right-click an attack for advantage or disadvantage, or damage for a critical hit. Click **Recharge** to roll for it.

### Preparing encounters

**Encounter Builder** opens on the creature search. Click a creature to add it, again for another, or press Enter for the first match. **Filters** narrows by challenge rating, type, size and source. The panel beside it holds the encounter: its creatures, its players and the difficulty. The cross takes a player out, **Add player** puts someone in, and you can change their level. Only the players in the encounter are listed. A player linked to Wayfarer uses the level on their sheet, which updates by itself. In Initiative their HP, AC and level follow the sheet too, whenever the player changes one. Anyone else keeps the numbers you enter. The party cards on the Dashboard show the sheet's HP, AC, initiative and passive Perception too, without changing the player's note. **Use levels instead** plans for a group that isn't in your campaign. **Start Combat** brings in the players you chose with those levels, and leaves anyone already in Initiative. When an encounter has only a list of levels, it compares them with the campaign party and asks who joins if they differ. Saved encounters can be duplicated or deleted from the menu beside their name.

**Compare with the old Encounter Builder** switches to the earlier layout and back. Both use the same saved encounters, and whatever you are building comes along.

### Several fights at once

At the top of Initiative, select **+** beside the fight dropdown to start a new fight. Use the dropdown to switch between open fights. You can also choose **Start a second fight** in the Encounter Builder. Each keeps its own turn, round, hit points and conditions when you switch or reopen the campaign.

In the three-dot **Combat options** menu, **Save fight** creates a named copy you can return to after combat ends. **Save all fights** captures all open fights together when the party splits. Open **Saved fights** in the same menu, select the saved copy and choose **Restore**. If the tracker already has combatants, confirm **Replace open fights**. Running fights reopen paused. Select **Resume Combat** when ready. **Undo** reverses a restore. **Delete saved copy** removes only that copy.

**Saved Encounters** at the bottom of Initiative holds prepared groups of opponents for a new encounter.

- A player is in one fight at a time. **Players** under the tracker shows who is in another fight. Click one to bring them over, as hurt as they are, with their summons. **Send to another fight** in someone's menu does the opposite.
- Use the trash button and confirm removal. The last combat clears to an empty tracker. Automatic names renumber from Combat 1, and custom names stay as written. **Undo** brings the fight back. Use **Combat options** to rename or merge fights.
- On Wayfarer, players see the order of the fight on your screen. If that one hasn't started, they see one that has.

Open **⋯ → Scenes and encounters** in a session note and use **Link encounter** to attach a saved encounter. **Start Combat** adds the party and foes to the current roster. **Add to combat** adds only the foes, keeping the current turn during a fight. The tracker and VTT share the same combat. Characters without a recorded level default to level 1. Use **Edit combat stats** in the row menu to correct them without changing the character note.

### Shops

Expand **Roll a new shop**, choose a trade and stock count, then roll. Use **Stock table** to edit the available goods and maximum quantities. Each generated line keeps its own market adjustment of up to 10% in either direction. Changes to attitude, haggling and base percentage update the asking price. For custom goods, type the name into the stock search and enter a price like `1 gp 5 sp`. A bare number means gold. **Undo sale** reverses the sale you just made. Open **Sales history** to reverse any earlier sale, including after reopening the shop. Each shop keeps its last 500 sales. **Copy player list** includes only available stock, quantities and asking prices.

### Statblock Builder

Turn on **Calculate HP** to use size and Constitution. Select damage types under **Resistances** to move them between rows. Under **Actions**, use **+ Attack** for an editable attack with clickable rolls. The challenge estimate reads **Multiattack** to count a round of attacks, or uses the strongest single attack without it. Open the defence and offence breakdown to use a saving throw effect such as a breath weapon, or to set damage per round and attack bonus yourself. The estimate leaves the chosen CR unchanged.

### Running combat

Use the players button to select participants, or **Start Combat** to include the whole party if no players were selected. **Set encounter initiative** opens before each new combat. Review totals and choose what to reveal to players. Type totals, use the dice beside each name, or choose **Roll missing totals**. With **Matching creatures share initiative** selected, copies of the same creature share a die roll. Each uses its own modifier. Different totals appear on separate rows. Creatures you leave empty roll when the fight starts. **Saved Encounters** adds foes directly. The button at the bottom right adds basic people such as a Commoner, Guard or Bandit, with their stat blocks. Commoners join as allies, so they don't count towards difficulty. Drag a name to reorder, or hold Alt and press an arrow key in the initiative field. **Pause** keeps the current round and turn for **Resume Combat**. In the options menu, **End combat** keeps the roster and HP. **New encounter** keeps only the party.

Double-click anyone in the list to open a small panel under their name. Type an amount and choose **Damage**, **Heal** or **Temp HP**; Enter applies damage. The same panel adds and removes conditions, with an optional number of turns. Double-click again or press Esc to close it. A single click on a name still opens its stat block or page.

To add a condition of your own, choose **New condition…** at the end of the list in that panel and write its name and what it does. It is saved with the campaign and appears everywhere conditions do, including the VTT. **Edit** beside its description changes or deletes it, and creatures that have it follow. **Settings → Built-in modules → Initiative** lists every condition with what it does. Use the eye there to hide ones you never use, and **Add condition** to write your own.

You can also click an HP value, type damage and press Enter. Sums work too, such as `8+5` or `27/2`. Use `+5` to heal or `t5` for temporary HP. HP turns red at half or below.

When someone who is Concentrating takes damage, their condition shows the save DC until the next turn. Dropping to 0 HP ends concentration. Creatures at 0 HP are skipped, while players at 0 HP still get their turn. Turn skipping off in **Settings → Built-in modules → Initiative**. Click a condition for a one-line reminder of what it does.

Undo steps back through up to 30 changes in the current session. To fix one mistake without rewinding turns, open **HP and conditions** below the roster and choose **Undo** beside that change. The list is saved with the fight and clears when it ends. Set **Turns** in the panel to end a condition after a number of that combatant’s turns, at the start or end of the turn. Zero keeps it until you remove it. Click the condition to adjust it or right-click to remove it. Type `/` in a note for callouts including Read aloud, Clue, Skill check, Hazard, NPC, Combat and Loot.

**Currency** starts with standard D&D coins and splits the purse between party members. Change the number for a different group. Expand **Coin values** for conversions and electrum. Open **Currencies** to add a system, set a campaign default or assign Atlas locations. Each system has its own purse. Select **Pay out in** to convert the total and shares without moving coins between purses. A linked location opens its currency from the infobox. Rates use copper as a common unit. Any fraction smaller than the smallest payout coin stays in the remainder as CP. Shops quote the currency of their location. Gamemaster looks at the shop note, then the places it sits inside, then the campaign default. Use the currency list beside **Stock** to choose another. Base prices are still entered in standard coins, and any part too small for the local coins is shown as CP.

Choose the shared assets folder in **Settings → Campaign**. Keep one `compendium.json.gz` alongside the shared music and rules. Older campaign packs remain available as a fallback. Encounters and shop stock refer to catalogue entries by ID. Keep those IDs stable if you replace the pack. Custom creatures, shop records, encounter lists and purses belong to individual campaigns.

## Cartography

Press **Alt + 3** to open Cartography. Use **Pop out Cartography** beside **Library** to move the map to a second monitor. Choose **Dock Cartography** or close the window to bring it back. It opens on your world map: the only map that isn't inside another, or the one you picked. Choose **Library → All maps** for the whole atlas, and right-click a map there to choose **Open Cartography here**.

**Map tools.** Right-click a point to add a place, move the party, start a route, add text or roll there. Press **Q** for the full menu. **Draw** starts a route, outlines a territory or adds text. **Party and travel** includes the party’s location, trail and current journey. **Roll here** offers an encounter or discovery at that point. Right-click a place to open its note or map, start a route, change what players see or remove the place. Press Q for the tools at the centre of the view.

**Link note** on the map toolbar connects the whole map to an existing note. Search by title and select the note. Click the title on the map to open it, or click the map name in the note’s infobox to return. Use the link icon to change or remove this connection. It is independent of pins.

Choose **Place** on the left to add a pin. **Draw** lets you add a route, territory or text, or move existing places. **Measure** reads a distance. **Player screen** puts the map on the player screen. **Contents** lists places, routes, territories and text. Choose **Add** to create one. Change place names, lighting, scale and grid in **Settings**. The controls at the bottom let you zoom, fit the map, undo and redo.

In the atlas, search for a map, its parent region, a place or a pin layer. Select a place in the results to centre its pin. Choose **Settings** on an open map to give it a category such as Realm or Settlement, or enter your own. A caption appears on its atlas card.

In **Settings → Built-in modules → Cartography**, or the options button on a world map, set the marker shape, lettering, sizes, route lines and territory shading. The campaign style export includes these choices. **Map style** overrides individual choices on one map. **Use campaign style** clears those overrides while keeping the artwork, caption and pins.

Double-click to mark a place, right-click for map tools, or drag a note onto the map. Drop a picture from your computer on a place to make it the map inside, or on open ground for a new place with its own map. Places stay put until you choose **Draw → Move places**. Use the pencil on a place to give it a custom colour, shape or name visibility. Turn on **Larger marker** for a capital, under **Marker**, to give its name priority as you zoom out. **Avoid overlaps** puts each name below, beside or above its marker, wherever there is room, and hides the few that don’t fit until you zoom in or hover. Zoomed out, lesser places on a busy map shrink to dots, and places too close to tell apart share one marker with a count. Click the count to zoom in on them.

**Undo** and **Redo** beside the zoom controls (Ctrl + Z, Ctrl + Shift + Z, or Cmd on a Mac) step through the last 40 changes to pins, routes, territories, scale and style while the map is open. While you draw, Ctrl + Z removes the last point.

The party's pin marks where they are, and the plate at the bottom of the map says it in words. Drag the pin to move them. Let go near a place and Gamemaster asks if the party travelled there, with the distance and walking time if the map has a scale. **Yes** moves them, **No** puts the pin back, and **Day by day** starts a journey with weather and encounters. Let go on open ground to leave them there. Hold Alt while dragging to ignore nearby places. If the party isn't on this map yet, drag the pin up from the plate. **Undo** on the plate puts them back.

When the party travels to a place with its own map, that map opens and asks where they are now. Click the spot, or choose **Skip**. The settlement stays as their location while you track them from the inn to the gate, and the plate reads, for example, Mill Village › The Millstone. On the wider map the pin stays on the settlement, and clicking the party's place on the plate opens the inner map. Party → Overview shows the linked location. Changing the location there clears the exact spot. Maps in the World, Continent, Realm, Region or Plane category count as country rather than a settlement, so each stop on them is a location of its own.

The dotted line shows the way they go. Between two places joined by routes on the map it follows the road. Anywhere else it follows the path you drag the pin along, so take it round the mountains or up the river. Drag back over the line to take a bend out. The distance, footprints, mist and **Day by day** all use that way.

With **Place previews** enabled, hover over a linked pin to see its note picture and summary. The preview uses whichever is available.

**Overlays** switches between the standard map, political borders, faction influence, trade routes, dangerous regions and historical territories. By default, territories appear in the political view. Territories with an owner also appear under faction influence, and risky or deadly ones appear under dangerous regions. Choose a specific overlay when editing a territory or mark a route as a trade route. The standard map includes all visible routes and current territories. Historical territories only appear in their own view and do not affect travel. Player screens respect hidden and private entries.

With a scale set, selecting another place shows the time and distance from the party, as the crow flies and along your saved routes. Routes join up where they share a pin. Times are on foot at 8 hours a day, and difficult terrain counts double.

Type a layer name such as Trade or Ruins on a pin. Reuse that name on other pins and open **Contents** to show or hide the whole layer. Moving places reveals all layers. Finding a hidden place in Contents shows its pin while it is selected.

**Player screen** puts a picture of the map on the TV with its places, routes, territories and the party. It leaves out hidden layers and anything marked **Keep from players**, which you can set on a place, route or territory. The map stays up to date while it is on the TV, so moving the party moves their pin there too. Names already painted on the artwork are always visible.

In Cartography, open **Settings → Grid**. Choose **None**, **Square** or **Hex**. Cell width and opacity apply to this map and its player view. Set the map scale to enable **Travel rings** by right-clicking the party pin or using **Party and travel** in the map menu. The rings show how far the party can walk in one, two and three days.

To keep a place’s battlemaps with it, use the pencil on the place and open **Battlemaps**. Open a linked battlemap in the VTT from the place card or its right-click menu.

Use **Measure → Set scale** to calibrate the map. The distance bar updates as you zoom. You can hide the compass rose on artwork that already has one. Pins, names and routes get smaller as you zoom out. **Map artwork** can show the picture as aged paper or sepia ink. The original image is never changed.

## VTT and maps

Open the VTT from the sidebar or press Alt + 7. It starts on a plain mat, where players also see the walls you draw. Open **Library** at the top right and use **Add map** to choose a picture, or click **Grass** or **Snow** under **Stock maps** to start a new battlemap on it. These two are 48 × 27 squares in 4K, so on a 55-inch TV they fill the screen with one-inch squares. Battlemaps already on a ground keep it. You can also drop pictures from your computer onto the VTT, several at once if you like. Any size and shape works, and very large pictures are made smaller to keep the app quick. Squares in the file name, as in “Crypt 30x20”, set the grid when they fit the picture. **Clear** takes everything, or only the tokens, notes, walls or spell areas, off the current map; Ctrl + Z brings it back. If players can see a map with fog, clearing everything turns their screen black first. **Settings** renames it or changes its picture. Cartography has a separate collection for world, regional and settlement maps. Each battlemap keeps its own tokens, walls, square grid and fog in the campaign. Initiative is shared across maps. The VTT itself is the DM’s view. Players see the separate **Player screen**.

**The battlemap library** opens down the right side with the **Library** button, and stays open while you work. Click a battlemap to open it. **New folder** makes a folder such as Forest or Dungeons. Drag battlemaps into it, and drag folders into other folders. You can also drop pictures from your computer straight onto a folder. Click a folder to open or close it. Use the **…** button or right-click to rename, move, pin, duplicate or delete a battlemap, or to rename, colour, move or delete a folder. Deleting a folder keeps the battlemaps in it.

**The tool bar.** The icons down the left side hold every tool. Point at one for its name and key. A small notch in the corner means it opens more choices beside it, which stay open while you work. Click the icon again to fold them away. **Notes → Notes and tokens** opens the list for this map.

**Map tools.** Right-click the battlemap to place or move the party, add a note at that spot or fit the map. At miniature scale you can also centre the player screen there. Right-click an object for its own actions. Press **Q** for the full tools menu. The bottom bar shows the active tool and its options. Choose **Done** or press Escape to return to Move.

**Removing things.** Right-click a note, token, door, area or the party marker for a short menu with **Remove** in it. To clear several, take the **Remove** tool (X) and click them, walls and windows included. Undo or Ctrl + Z brings anything back.

When opening an older campaign, unlinked maps with the original Battle map number and no annotations move to the VTT. Other maps stay in Cartography. Existing fights on those maps appear as recovered encounters on blank mats. Use **Settings** to supply battle artwork.

### VTT settings

**Settings** in the VTT header opens this battlemap's name, picture and settings beside the map, in three parts: **Grid**, **Party** and **Scenery**. You see each change as you make it. Undo works on them.

- **Name and map:** rename it, or change its picture.
- **Grid** lets you choose **Square** or **Hex**, adjust alignment and line visibility, and set snapping and distance units. Hexes count one step for each neighbouring cell. Diagonal rules apply only to squares.
- **Party:** whether fog clears as the party moves, sight distance, and whether walls stop tokens and the party.
- **Light and weather:** players see both, and weather stays under the fog. **Background** is the blurred painting around the map, which only you see.
- **Use for new battlemaps** starts new ones with this map's style. **VTT options** opens the VTT page in the main Settings: the left toolbar, zoom speed, turn order, fog darkness, and weather and moving maps on your screen.

The TV has its own card: see **Player screen for a TV**.

### Set up the battle map

Choose **Grid** from the toolbar or press **Q** and select **Grid**. Adjust the horizontal and vertical offsets with the sliders or enter percentages of a cell. **Reset** centres both offsets without changing grid size or type. For a hex grid, set **Hexes across** and use the two position sliders to align the grid. For a square grid, choose **Match the map** and set how many squares you will trace. Start on a printed grid corner and drag straight along one row or column for that many squares. A longer span improves accuracy. Use **Left, right** and **Up, down** for fine adjustments. **More** opens the rest: feet per square, line opacity, and whether the lines show, which you can turn off for a map that already has some. Calibration assumes an upright square grid. It leaves existing walls where you put them.

Scroll or pinch to zoom. You can zoom out well past the edges of the map. Drag the background in Move, hold Space and drag with any tool, or use the middle mouse button to pan. F fits the map. Measure highlights the squares along your path, excluding your starting square. Set how many feet a square is, and how diagonal steps count, in **Settings**. By default each diagonal costs one square. Alternating counts successive diagonals as one, two, one, two. Escape stops a wall you are tracing, cancels a drag or returns to Move.

**Walls.** Choose **Build → Wall**. Click corner to corner to trace a wall, and right-click, press Escape or return to the first corner to stop. You can still drag a single wall. **Build → Room** drags out all four walls at once. Rooms side by side share a wall, and existing doors stay open. Hold Alt (Option on a Mac) to ignore the grid, for caves. **Build → Door** draws a closed door and makes its own gap along a wall. In Move, click a door to open or close it.

**Curves and windows.** With **Curve**, drag from one end of the wall to the other, move to bend it and click. **Round room** drags out from the middle. **Door** and **Window** work on straight and curved walls alike: click a wall for an opening one square wide, or drag along it for another width. The party sees through a window but cannot walk through it.

**Editing walls.** Choose **Edit** under **Walls**, or press E. Click a wall to pick one square of it, or drag along it to pick from one grid corner to another. Double-click picks the whole wall, and Shift-click picks further. Then choose **Wall**, **Door** or **Window** for that part, curve it, open its settings or remove it. The rest of the wall stays as it was. Drag a square handle to move an end, a corner or the side of a door, and drag a picked door or window to slide it along its wall. Hold Alt to ignore the grid. You can also right-click a wall and choose **Edit this part**.

**Wall, door and window settings.** Right-click one for quick actions, or choose its settings:

- **Walls** can be **Solid**, **Low** (seen over, not crossed), **Curtain** (walked through, not seen through) or **Cover** (seen, but nothing past it). The bar at the bottom also sets the kind before you draw.
- **Doors** can be closed, open or locked. A locked door does not open when you click it. **Secret** keeps it looking like plain wall for players until it opens, and **See through when closed** suits gates and bars.
- **Windows** can be clear from any distance, seen through only **Up close**, or **By distance**, where the party sees further the closer they get. Set the distance, close the shutters, or let the party climb through.

**Same for all** gives the others of that kind on the map the same settings. Distances count from the edge of the party’s square.

**Fog.** **Hide → Hide all** covers the map in fog, which you see as a striped shade so it stands out from dark artwork. Reveal and Hide work in six ways, and holding Alt (Option on a Mac) does the opposite:

- **Brush** paints freely. Set its radius.
- **Squares** or **Hexes** paints whole cells as you drag.
- **Box** takes a drag from corner to corner.
- **Circle** drags out from the middle, for a torch or a round room.
- **Outline** follows any shape. Draw round it in one go, or click its corners and press Enter, right-click or return to the first corner.
- **Room** takes one click and does everything in view from that spot, up to the walls and shut doors.

**Party** clears fog as the group moves, and **Reveal → Reveal all** lifts everything. Players see a change when you let go. Undo takes back the last one.

**Weather.** The weather button on the tool bar starts rain, a storm, snow, a blizzard, autumn leaves, harsh wind, drifting mist or embers, and **Clear** stops them. It moves slowly over your map and the TV, a little fainter on yours. Rain and snow come down onto the map, as seen from above. A storm glows softly with lightning now and then, without flickering. **Weather strength** thins it out or thickens it. **Light and strength** opens the settings. To turn it off for you only, use **Show weather on your map** under **All battlemaps**.

**Areas.** Choose Circle, Cone, Line or Square, pick a colour and drag. The squares it covers light up here and on the TV: a square counts when its centre is inside. **Keep** (or Enter) leaves it there for a lasting spell or hazard. In Move, drag a kept area to shift it by whole squares, and right-click it to remove it. A cone is as wide at its far end as it is long.

**Notes.** Take the Note tool, or right-click a spot and choose **Note**. A note sits on the nearest middle, corner or side of a square; hold Alt to put it anywhere, and drag it in Move to shift it. Choose its kind from **Journal, Trap, Loot, Fight, Person, Secret, Clue, Puzzle** and **Lock**. Each has its own marker, and some start with headings to fill in, such as Trigger and Disarm for a trap. The note holds as much as you like, with lists, tables, callouts, tick boxes and links to your other notes. The corner button makes it bigger. Tick **Triggered**, **Taken** or **Solved** to fade its marker. You can also drag any note from the sidebar onto the map. **Notes → Notes and tokens** opens a list that jumps to each one. Only you see these.

| Key | Tool | Key | Tool |
| --- | --- | --- | --- |
| V | Move | D | Door |
| P | Party | R | Reveal |
| M | Measure | H | Hide |
| A | Area | N | Note |
| W | Wall | G | Grid |
| X | Remove | E | Edit walls |
| Q | Map tools | F | Fit the map |
| B | Hide the map from players | | |

### Player screen for a TV

Choose **Player screen** in the VTT header, then **Open player screen**, or right-click the map and choose **Player screen → Open player screen**. Drag the new window onto the TV and double-click it, or choose **Full screen**. The screen starts black. Press **Show map** when you are ready, and **Hide map** to hide it again. The VTT header has the same button while the TV is on, and B on the map turns the TV black at any time. It never shows the map again by itself. On the player screen itself, F toggles full screen and B shows or hides the map.

The small picture in the player screen card is exactly what the players see. While the TV is black it shows what **Show map** will bring up, so you can check the fog first. Weather and moving maps hold still in it.

Players see the map, solid fog, the grid, your Measure line and spell areas. Kept areas stay under the fog. They never see the party marker, your notes, creature tokens, names, or walls drawn over map art. The TV keeps its map while you read notes or prepare another battlemap. Use **Show … to players** to switch. The same button in the header holds the TV controls, and the right-click menu includes common controls.

**Whole map** fits everything on the screen. **Miniature scale** makes one square match a miniature’s base. Choose **Screen size** in the TV settings and pick your TV, or type its size from corner to corner. It starts at 55 inches. A soft grey area on the map shows what will fit. For an exact match, open the player screen and choose **Show test bar**. If the bar doesn’t measure 152 mm, type what you measured and choose **Correct**. In Mini scale, the grey area on your map shows what fits on the TV. Drag its edge to move it, right-click a spot and choose **TV → Centre here**, or use **Centre on the party**. It moves by whole squares, so minis on the glass stay lined up with the grid. **Grid lines** turns the grid off for players only. **Rotate** turns the picture and **Dim** cuts glare. These settings stay on this computer.

### Pictures and handouts on the TV

Show players a picture or a letter without leaving your notes. It covers the map, and **Stop showing** brings the map back as it was. If the screen was black, it goes back to black.

- **A picture in a note:** point at it and choose **Show on player screen**, or right-click it.
- **A note's own picture:** right-click the note in the sidebar, a link to it or its infobox picture, then choose **Show on player screen**.
- **A handout:** type `/handout` in a note, write the text and choose **Show on player screen** on the block. It appears as a page of parchment, sized to fit. Text after `[!handout]` becomes its title. Secrets inside it stay hidden.
- **Any picture file:** choose **Show picture** in the VTT's player screen settings.

If the player screen isn't open, this opens it. A small bar stays in the corner of your own screen while something is up. **Turn** there makes it face the players without turning the map. B on the player screen blacks out everything.

### Party marker

Choose **Party** and click where the party stands. The first time, this covers the map except for what they can see from there. Drag the marker, or use the arrow keys, to clear more fog. Walls and closed doors block both sight and the marker. Opening a door reveals what is behind it from where the party stands. To take it through a wall, hold Shift while you drag, or choose **Party** and click the new spot. They see 60 feet to begin with. **Sees** changes that, and 0 has no limit. **Hide → Hide all** forgets explored areas and keeps only what the party sees now. Undo restores the marker and the fog together.

### Run an encounter

Tokens are optional and only you see them. Open **Notes → Notes and tokens → Creature tokens** to place a named token, search for a character or creature, or use + beside an existing combatant. Linked tokens use the note banner when available. Select a size from 1 × 1 to 4 × 4. Duplicate creates an independent token. Turn names and health bars on or off there too.

Drag a token and it follows the pointer, then settles into the marked square when you let go. Hold Alt to leave it off the grid. Walls, closed doors and windows hold it back, and it slides along them to the next opening. To take it through on purpose, hold Shift while you drag. **Settings → Walls stop tokens and the party** turns this off for a map.

Select a token and choose **Add to initiative**. Set current HP, maximum HP and AC. Enter the damage or healing amount between the two HP buttons, then click minus or plus. During a fight, a small bar on the map shows whose turn it is and **Next turn**. A gold dot marks a condition. Hover for details. Click the active combatant’s name to find its token. Alt + I opens the full tracker.

Delete removes the selected token in Move. Use Ctrl + Z and Ctrl + Shift + Z to undo and redo up to 30 map edits while this battle map is open. On Mac use Command. Live combat, HP and conditions are separate from map history. Removing a token leaves its initiative entry intact.

### Exploring linked maps

Select a place and use the pencil. Pick an existing map under **Map inside**, or choose **Add a new map inside** and select an image. Keep the location note attached so you can read it and go into its map from the same card. Zooming right in on such a place offers the way in, and zooming right out offers the way back up. Follow pins from the world to a region, town and building. The names across the top trace the path you took. Click one to go back.

Choose **Auto** for a symbol based on the linked location, or pick a symbol and colour yourself. Toggle **Contents → Names** to clear labels from a crowded map. Gamemaster remembers the centre, zoom and label visibility for each map.

Select a linked location to see its details. The **Residents**, **Factions** and **Places** tabs show counts and keep the visible list short. Search a busy district by name and open a result beside the map. **Open beside** opens the place's own note beside the map.

### Territories

Choose **Draw → Territory**. Click at least three corners around the boundary. Drag a corner to move it or click it to remove it. Name the territory, choose a colour and optionally select a faction under **Controlled by**. Tick **Disputed border** to draw a dashed line. Choose **Save territory**. In **Contents**, use the menu on a territory to hide or delete it, or **Hide** to hide all borders.

### Text and zoom

**Draw → Text** puts writing straight on the map, for a sea, a range of hills or a kingdom. It grows and shrinks with the picture. Choose a size, tilt and colour, and drag it to move it. Click it again to change it.

**Show it** on text, places, routes and territories sets when they appear: at every zoom, only zoomed out, zoomed in, or zoomed in close. Kingdoms can show from afar and villages up close. For a place, it is under **Marker, colour and layer**. The TV shows the whole map at once, so things set to show zoomed in stay off it.

### Travel in the atlas

Double-click the map, or right-click it and choose **Add place here**. Search for an existing note and select it, or enter a new name, choose a location kind and use **Create here**. Settlement is the default. You can also drag a sidebar note onto the map. Use the pencil to change a symbol, unlink a note or attach a map. A pin can have both a note and a map.

Open a settlement note and use **Place on map**. Choose a map and click the spot. Click the map name in the infobox to return to the pin. Newly linked pins follow a renamed note. Search **Contents** for a kind such as village to narrow the list.

Choose **Measure** and drag a line or click two points. A new map shows image pixels. With the line in place, select **Set scale** or **Adjust scale**, enter the known distance and unit, and save. Drag an endpoint to refine the line. Done clears the temporary ruler and keeps the scale.

For a journey with several stops, use **Draw → Route**, or right-click where it starts and choose **Draw → Route**. If you still need to calibrate, open **Settings → Set scale** and click two places a known distance apart. Enter the distance in miles, kilometres, feet or metres. Save the scale, then start the route. Click the map or existing pins for each stop. Drag a point to refine its position, click it to remove it or use Backspace for the last point. Name the route and choose **Save route**. Escape discards the draft. Click a saved route in **Contents** to edit it, or use its menu to hide or delete it. Numbered marks along a route show where each day's travel ends. A stop placed on a pin moves with it. Drag the stop to take it off the pin. If the pin is removed, the stop stays where it was. Changing the atlas scale recalculates all journeys on that map and leaves the combat grid alone.

Set the map scale to see a travel time. Adjust speed in miles or kilometres per hour and enter the number of hours the party travels each day. **Difficult terrain** halves speed. Set it for the whole route, or tick single stretches on a route with several stops. Rough stretches are highlighted on the map. A day in the estimate means a full day of travel at those settings. For example, 30 miles at 3 mph with eight hours of travel per day takes one day and two hours.

### Journeys

Set the map scale, then right-click a route in **Contents** and choose **Travel this route**, or drag the party's pin to a place and choose **Day by day**. The party sets out from where they stand. If they are nearer the far end, the route turns round.

**Travel for a day** moves the party along the way, turns the calendar when they make camp, and rolls the weather plus one encounter check on the road and one at night. Pick **Slow**, **Normal** or **Fast** for each day. Each hexagon is the d20 roll: on 18 or higher something happens, rolled from your Encounter tables. Use **Roll again**, or **Roll one** when you want trouble anyway. Click the weather to roll it again. A campfire marks each camp, red when something happened. **Take back a day** undoes the day, the calendar included. **Copy log** copies the journey for a session note.

When you drag the party onto a place, the pin snaps above the marker before you confirm travel. **Find party** pans to the party without changing zoom if it is out of view. Drag or zoom to interrupt the movement.

Right-click the dotted party trail and choose **Hide trail** or **Clear trail**. Clearing removes all footprints on this map and the line for a completed journey. The log, party position, calendar and saved routes stay intact.

An active journey shows as a wide see-through line. Click it to open the journey, or right-click it and choose **Remove this journey**. Moving the party by its pin ends the journey too. **Put journey back** at the foot of the map brings it back until you leave the map.

Tick **Track food and getting lost** for harder travel. It works like this:

- **Rations:** everyone eats one a day. The day's entry says when someone goes hungry. Food carries over to the next journey.
- **Guide:** rolls when there is no road or the ground is difficult, needing 10, or 15 on difficult ground. Failing loses 1d6 hours. Slow travel adds 5 and fast travel takes 5 away.
- **Lookout:** rolls when an encounter happens, needing 12. Fast travel takes 5 away. The log says whether they saw it coming.
- **Forager:** rolls each day unless the party travels fast. Success adds 1d6 rations plus their bonus. A territory's **Food to forage** sets how hard it is.

Type who has each job and their bonus. Point at a result to see the roll. **Take back a day** gives the food back too.

Give a territory a **Danger**, its own encounter table and its own weather when you draw or edit it. The smallest territory under the party counts, so a haunted wood can sit inside a safe kingdom. Tables you made yourself are in the list too.

Right-click a point on the map and choose **Roll → Encounter** or **Roll → Discovery**. **Mark on the map** keeps the result as a place only you can see.

### Exploration

**Fog → Enable fog** covers the map. The party clears it as they move. You see through it, but on the TV it is solid and hides the places under it. Use **Reveal** or **Hide** to adjust it by hand. Diagonal lines show you which areas players cannot see.

A place can show players a question mark instead of its name, for rumours. Edit the place and choose **Only a “?”** under **Players see**, where small pictures show each choice. Moves made by dragging the pin leave no footprints unless you enable **Track moves**. Use **Trail** at the bottom of the map to hide or clear existing footprints. **Light** turns the map to dusk or night, with a lantern around the party. The TV shows both.

## Calendar

The calendar widget is laid out like Calendarium in Obsidian. Choose **Week**, **Month** or **Year** at the top, and use the arrows or **Today** to move. Dots under a day are the notes dated to it, in the colour of their kind; **+** means there are more. Ages and long periods that cover the whole month are named under it instead of marking every day. In a wide panel, days show the notes’ names.

Click a day to open it: its moon, its notes, and buttons to add an event or make it today. On today, **End the day** moves the world on one day. Hover over a note for a preview. Right-click a day for the same choices. The cog has **Go to a day**, **Week numbers** and **Moons**.

## Calendar of Harptos

Worlds without a saved calendar use Faerûn’s Calendar of Harptos. If no date is set, today starts on 1 Hammer 1492 DR. Imported or customised calendars take precedence. Use Settings → Calendar to switch presets. Changing the calendar changes how dates are read across the world.

Each month has three tendays. Festivals appear below the month grid. For a date field, use day 31 after Hammer, Tarsakh, Flamerule, Eleint or Uktar. Shieldmeet follows Midsummer every fourth year, for example 1492-07-32.

## Timeline and rules

Chronicle reads from top to bottom, with your ages as chapters and a list on the left to jump between them. Click a date to see the calendar or a title to read the note. Search the title and summary, filter page types or use Today.

Line shows everything on one long scale, with a row for each kind of note. Scroll to zoom and drag to move. Four or more notes crowded into one spot become a single label such as “8 sessions”: click it to zoom in. The strip along the bottom is all of history, and dragging on it moves you through it. Right-click an empty spot to add an event or a period there, or to make that day today.

An **age** is an event of the kind **Era**, or any dated note named like “First Age” or “Age of Humanity”. Without an end date it runs until the next age, or until today.

Tick **Every year** under an in-world date for birthdays and holidays. They show in the month and day views, on the Dashboard calendar, on the Line once a year is wide enough, and under Today in the Chronicle. Dates written the Calendarium way work too: `*-10-16`, `*-03-[21-23]` for several days, or `[1990-*]-10-08` to start from a set year.

## Webs

**Everything** maps your notes and their links. Point at a note to see only what it touches, click to open it, or drag it out of the way. Coloured lines are relationships. The chips along the bottom hide a kind of note, and notes that nothing links to stay out until you choose **Show unlinked**.

Type a name in **Focus on a note**, or right-click any note in Gamemaster and choose **Show connections**, to put it in the middle with its links in a ring around it. **Links away** reaches one, two or three links out. **Relation tree** starts from the same note.

Alt + G opens Rules. Browse the local rulebooks or type what you need, such as `falling damage`. Search reads the full text of every rule, condition and spell. Matches by name come first with the line that answers your search, then everything that only mentions it. Each rule, condition and spell is listed once. Your own note comes before the Compendium, then the 2024 text, then the fuller one. Notes with a house ruling are always listed, and nothing is removed from your files. Results open as a small card. Press Enter to open the first result. Choose Spells to filter by level. Results open beside the search panel on wider screens.

## Updates

Settings → General checks the public bizwastaken/lair GitHub releases. On desktop the startup check runs once a day unless disabled here. Version tags are compared numerically. Rolling previews use publication time and the build commit when available. The check sends no world data. GitHub releases opens the downloads page. Installation is manual. Keep a backup of your campaign and current executable before switching builds.

## Wayfarer

Wayfarer is an extra module, so it is off until you want it. Choose **Modules → Switch on or off** and switch on **Wayfarer**. Each campaign has its own switch. While it is off, nothing about the website shows and Gamemaster never contacts it. Switching it off stops all contact. It keeps the notes you matched to players and this computer’s approval, so switching it on again reconnects.

The light at the far right of the Dashboard’s row is green while Wayfarer is connected, and red when it isn’t or when syncing fails. Click it, or choose **Wayfarer sync** from Initiative’s options menu, to open the Wayfarer pop-up, and select **Connect Wayfarer**. Initiative only mentions Wayfarer when there is a problem. Your browser opens on the approval page. Press **Connect** there and Gamemaster carries on by itself. After that, Gamemaster reconnects each time it opens. Approve each computer once, for all your campaigns. It stays connected until it has gone 90 days without being used, and connecting one never disconnects another. The campaign is saved with the world, so it follows the USB drive. **Disconnect** forgets this computer. **Website** opens Wayfarer at any time. Choose a campaign where you are an owner or DM. Selecting a campaign while combat is active publishes that order immediately.

Once a campaign is connected, **Player notes** lists its players. For each one, choose **Create new note** or one of your party notes, then **Save**. A note with a matching name is already chosen. **No note** is remembered too. If someone new comes across later, Gamemaster asks about them by itself, or after the fight if one is running. **Not now** asks again the next time you press **Connect Wayfarer**. You can also choose in the Wayfarer pop-up at any time. New notes start with the player's name, class, level, AC, HP and other numbers from their sheet. Linked notes use the character’s portrait on the note, in the Party roster and on the Dashboard. Gamemaster keeps the picture when you disconnect and updates it when the player changes it. A picture you choose on the note takes priority. Existing text and other fields stay as you left them. Gamemaster remembers your choices. To change one, open the Wayfarer pop-up again.

Connected players appear in Initiative and the Encounter Builder by themselves. Someone without a note uses the numbers from their sheet. A fight already under way is left alone, and anyone new joins when it ends.

To leave players out:

- **This fight:** use the cross beside a player in **Set encounter initiative**, right-click them in the tracker and choose **Leave out of this fight**, or untick them in the players menu at the bottom of the tracker. That menu can also remove everyone. **Add player** in **Set encounter initiative** brings someone back.
- **This encounter:** use the cross beside them in the Encounter Builder. **Add player** brings them back.
- **Every fight:** choose **Exclude from all fights** from either tracker menu. Adding them to an encounter in the Encounter Builder brings them back. The world remembers it. This works for any party member, with or without Wayfarer.

**Party Inventory** (Alt + W, or **Tools**) lists every player's items and coins from their Wayfarer sheets, with the whole party's coins at the top. Search to see who has something, and click an item to read it. It updates when a player's sheet is saved. When adding equipment, check the source beside the name to select the right version.

In a campaign you run, click a quantity to change it or remove the item, click a player's coins to change them, and use **+** to add an item from the compendium or by name. Changes save to the player's Wayfarer sheet, also while they are online, and the player is told about an added item. These controls show once the Wayfarer website allows them.

**Start Combat** opens **Set encounter initiative** and asks everyone in the party who has no number to roll on Wayfarer. Their totals fill in as they arrive, even if Wayfarer connects after the window opens. **Roll missing totals** skips players who are still rolling on Wayfarer. Press **Start encounter** there when you're ready. Late totals still slot in, and you can always type a number yourself. If a website name doesn't match a party page, choose **Match them** and pick their note.

**Players see** sets what the website shows about creatures: no names, names, or names with HP and AC. The eye beside a creature changes only that one. During a fight, use its right-click menu. Creatures added later start with no name.

Creatures that players summon join by themselves. Those that share a turn follow their owner. The rest use the total their player sends. Health and conditions follow the player's sheet when it changes, and a dismissed summon leaves the fight. **Remove from fight** keeps one out until the next fight.

To roll yourself, right-click anyone and choose **Roll initiative**. The options menu can reroll every creature, use one roll per type, or roll for missing players.

Players see the round, active turn, party names, their summons and initiative. Other rows are anonymous and hidden combatants are omitted. End the fight before disconnecting to clear the published order. Gamemaster retries interrupted connections and sends the latest turn order when the connection returns.

Windows Credential Manager or macOS Keychain holds the login, never the campaign folder. If you approved a campaign in an earlier version, that approval carries over. If Wayfarer drops this computer, Gamemaster asks you to connect again.

## Settings and modules

### Laptops and large screens

Gamemaster draws everything a little smaller on a laptop, so about as much fits as on a large monitor. It checks again when you move the window to another display. Press **Ctrl** and **+** or **−** to change the size yourself and **Ctrl + 0** to go back to automatic, or use **Settings → General → Size on this computer**. Each computer remembers its own size, even when the campaign is on a USB stick. The player screen always keeps its true size, so minis still match the squares on the TV.

### Settings

Open Settings with the gear or **Ctrl/Cmd + ,**. It is a window you can work beside: drag its bar to move it, drag an edge or corner to resize it, and carry on using Gamemaster behind it. Double-click the bar to put it back in the middle. Drag it off the edge of Gamemaster, or press the pop-out button, to give it a window of its own that you can put on another screen. Note history works the same way. Create, the character journal, Set encounter initiative and Wayfarer sync can be dragged by their headers, but stay inside Gamemaster. The box at the top searches every page.

**Built-in modules** are the tools that come with Gamemaster. Switch one off to clear it from the sidebar, Modules panel, Tools menu, search and shortcuts for this campaign. Its data stays, and comes back when you switch it on. Templates, Roll Tables and the Statblock Builder are core: other tools rely on them, so they are always on. Wayfarer is marked **Extra**: it is off in every campaign until you switch it on. You can also do this from **Modules → Switch on or off**, which lists everything and can show only what is on or off.

**Keyboard shortcuts** changes most shortcuts. A shortcut that is already taken is refused, and the arrow puts the original back.

**Community modules (beta)** are tools written by other people, or by you. They are off until you allow them on each computer. Before one is switched on, Gamemaster lists what it can see. Modules can't open files or go online, and can add to notes but never change or delete what you wrote. Two examples can be added from the same page. To write one, see [MODULES.md](MODULES.md).

**Campaign → Show DM secrets on pages** hides secret callouts on notes.
