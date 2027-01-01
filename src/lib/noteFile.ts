import type { Page } from './types';

/** A note as a Markdown file: its properties, then its title and text. */
export function noteFile(page: Page, type = ''): string {
  const { _gmBanner, ...properties } = page.props;
  const meta = JSON.stringify({ ...properties, title: page.title, type, subtype: page.subtype }, null, 2);
  return '---\n' + meta + '\n---\n\n# ' + page.title + '\n\n' + page.body + '\n';
}
