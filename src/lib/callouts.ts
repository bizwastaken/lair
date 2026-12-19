// Use the same spellings as the vault in both editors and the reader.
const definitions = [
  ['secret', 'Secret', 'Hidden in player view', '✦'],
  ['read-aloud', 'Read aloud', 'Boxed narration', '❝'],
  ['clue', 'Clue', 'Evidence the party can discover', '⌕'],
  ['location', 'Location', 'Link a place in a scene', '◇'],
  ['place-summary', 'Place summary', 'What matters on arrival', '⌂'],
  ['encounter', 'Encounter', 'Opposition and objectives', '⚔'],
  ['check', 'Skill check', 'DC, success and consequences', '◆'],
  ['hazard', 'Hazard', 'Trigger, effect and escape', '⚠'],
  ['harvest', 'Harvest', 'Yield and gathering method', '❧'],
  ['treasure', 'Treasure', 'Rewards and ownership', '✧'],
  ['rumour', 'Rumour', 'What people say', '❝'],
  ['note', 'Note', 'A reference or reminder', '✎'],
] as const;

export const calloutIcons: Record<string, string> = Object.fromEntries(definitions.map(([id, , , icon]) => [id, icon]));
export const calloutBlocks = definitions.map(([id, label, detail]) => ({
  label, detail, hint: detail, text: '> [!' + id + '] ' + label + '\n> ',
}));

// GM reference only. Player view always uses the full Markdown renderer with secrets off.
export function cues(markdown: string): string[] {
  const out: string[] = [];
  const lines = markdown.replace(/%%[\s\S]*?%%/g, '').split(/\r?\n/);
  let fence = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (fence) {
      if (line.trim().startsWith(fence) && !line.replaceAll(fence[0], '').trim()) fence = '';
      continue;
    }
    const block = /^\s*(\x60{3,}|~{3,})/.exec(line);
    if (block) { fence = block[1]; continue; }
    if (!/^> ?\[![\w-]+\]/.test(line)) continue;
    const first = i;
    while (lines[i + 1]?.startsWith('>') && !/^> ?\[!/.test(lines[i + 1])) i++;
    if (lines.slice(first + 1, i + 1).some((s) => s.slice(1).trim())) out.push(lines.slice(first, i + 1).join('\n'));
  }
  return out;
}
