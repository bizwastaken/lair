import { api } from '../api';
import { app } from '../store.svelte';
import { catalogFor, checkTable, tableKey, type Edits } from './tableLibrary';
import type { Source } from './rollTables';

/** Save a roll table in this campaign, or restore a bundled one when `body` is null. Returns what is wrong, or the saved table. */
export async function saveTable(path: string, body: string | null): Promise<{ error: string } | { source: Source }> {
  const world = app.sidekick;
  const next: Edits = { ...(app.settings[tableKey] as Edits) };
  if (body === null) delete next[path]; else next[path] = body;
  const catalog = catalogFor(app.pages, next);
  const source = catalog.find(s => s.key === 'pack:' + path);
  if (!source) return { error: 'The source is unavailable.' };
  const error = checkTable(source.body ?? '', source, catalog);
  if (error) return { error };
  try { await api.setSetting(tableKey, next); }
  catch { return { error: 'Could not save this table. Your text is still here.' }; }
  if (world === app.sidekick) app.settings = { ...app.settings, [tableKey]: next };
  return { source };
}
/** Remove a table the DM made. Refuses while another table still rolls on it. */
export async function deleteTable(source: Source): Promise<string> {
  const world = app.sidekick;
  const next: Edits = { ...(app.settings[tableKey] as Edits) };
  delete next[source.key.slice(5)];
  const catalog = catalogFor(app.pages, next);
  const other = catalog.find(s => s.body);
  const error = other ? checkTable(other.body!, other, catalog) : '';
  if (error) return 'Another table still uses this one. ' + error;
  try { await api.setSetting(tableKey, next); }
  catch { return 'Could not delete this table.'; }
  if (world === app.sidekick) app.settings = { ...app.settings, [tableKey]: next };
  return '';
}
/** Why a new table can't have this name, or nothing. */
export function nameProblem(name: string, catalog: Source[]) {
  return !name || /[#\x60/|\n]/.test(name) || catalog.some(s => s.name.toLowerCase() === name.toLowerCase())
    ? 'Choose a unique table name without slashes, pipes, backticks or #.' : '';
}
