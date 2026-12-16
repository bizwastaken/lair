// Shared data shapes. These mirror the Rust structs in src-tauri/src/db.rs.

export type FieldKind = 'text' | 'longtext' | 'number' | 'checkbox' | 'select' | 'link' | 'links' | 'list' | 'date' | 'gamedate';

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  options?: string[];
  /** For link/links: only suggest pages of this type. */
  ref?: string;
  /** Only shown on pages with one of these subtypes (or when it has a value). */
  subtypes?: string[];
}

export interface PageType {
  id: string;
  name: string;
  plural: string;
  icon: string;
  color: string;
  subtypes: string[];
  fields: Field[];
  body_template: string;
  sort: number;
}

export interface PageSummary {
  id: string;
  type_id: string;
  title: string;
  subtype: string;
  parent_id: string | null;
  icon: string;
  banner: string;
  summary: string;
  pinned: boolean;
  updated: number;
  /** In-world date (fc-date) and end date (fc-end) as YYYY-MM-DD, '' when unset. */
  date?: string;
  end?: string;
}

export interface Page extends PageSummary {
  props: Record<string, unknown>;
  body: string;
  created: number;
}

export type Attitude = 'ally' | 'friendly' | 'neutral' | 'rival' | 'hostile' | 'family';

export interface Relation {
  id: string;
  a: string;
  b: string;
  label: string;
  attitude: Attitude | string;
  note: string;
}

export interface SearchHit {
  id: string;
  title: string;
  type_id: string;
  snippet: string;
}

export interface Graph {
  nodes: PageSummary[];
  edges: [string, string][];
}

export interface Settings {
  onboarded?: boolean;
  name?: string;
  genre?: string;
  purpose?: string;
  backdrop?: string; // data URL or empty for the built-in backdrop
  showSecrets?: boolean;
  [key: string]: unknown;
}
