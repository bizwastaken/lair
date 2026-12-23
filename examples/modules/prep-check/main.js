// Looks again whenever you open another note.
let open = await gamemaster.notes.current();
gamemaster.on('note-opened', (note) => { open = note; gamemaster.refresh(); });

gamemaster.command({ id: 'check', name: 'Check this note' }, async () => {
  open = await gamemaster.notes.current();
  gamemaster.notify(open ? `Checked ${open.title}.` : 'Open a note first.');
});

gamemaster.panel(async () => {
  const note = open && await gamemaster.notes.get(open.id);
  if (!note) return [{ type: 'hint', text: 'Open a note to check it.' }];
  const titles = new Set((await gamemaster.notes.list()).map((n) => n.title.toLowerCase()));
  const tasks = [...note.body.matchAll(/^\s*[-*] \[ \] (.+)$/gm)].map((m) => m[1]);
  const links = [...note.body.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());
  const missing = [...new Set(links)].filter((title) => title && !titles.has(title.toLowerCase()));
  return [
    { type: 'heading', text: note.title },
    { type: 'row', blocks: [
      { type: 'stat', label: 'Tasks left', value: tasks.length },
      { type: 'stat', label: 'Links to write', value: missing.length },
    ] },
    tasks.length && { type: 'heading', text: 'Tasks left' },
    tasks.length && { type: 'list', items: tasks },
    missing.length && { type: 'heading', text: 'Links to write' },
    missing.length && { type: 'list', items: missing },
    { type: 'button', label: 'Check again', run: () => {} },
  ];
});
