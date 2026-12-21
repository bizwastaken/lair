import { api } from '../api';
import { parseTables, type Source } from './rollTables';

export async function read(s: Source) {
  if (s.body!==undefined) return parseTables(s.body);
  if (s.pageId) {
    const page = await api.getPage(s.pageId);
    if (!page) throw new Error('Cannot find ' + s.name + ' in this world.');
    return parseTables(page.body);
  }
  const response = await fetch(s.url!);
  if (!response.ok) throw new Error('Cannot read ' + s.name + ' in the shared library.');
  return parseTables(await response.text());
}
