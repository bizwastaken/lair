import type { EditorView } from '@codemirror/view';

/** The editor the DM typed in last, so a tool can put text at its cursor. */
let last: EditorView | undefined;
export const rememberEditor = (v: EditorView) => { last = v; };
export function insertAtCursor(text: string): boolean {
  if (!last?.dom.isConnected || last.state.readOnly) return false;
  last.dispatch(last.state.replaceSelection(text), { userEvent: 'input.paste', scrollIntoView: true });
  last.focus();
  return true;
}
