import type { CellDefinition } from './sheet.types';
export type NoteParents = Record<string, string>;
/** Drop missing/non-page parents and cyclic chains so every note stays reachable. */
export function normalizeNoteParents(notes: readonly Pick<CellDefinition, 'id' | 'kind' | 'view'>[], parents: NoteParents = {}): NoteParents {
  if (parents === null || typeof parents !== 'object' || Array.isArray(parents) || Object.values(parents).some(parent => typeof parent !== 'string')) throw new Error('Note parents must map child cell ids to parent cell ids.');
  const ids = new Set(notes.filter(note => note.kind === 'markdown' && note.view?.page !== false).map(note => note.id));
  const valid: NoteParents = Object.fromEntries(Object.entries(parents).filter(([id, parent]) => ids.has(id) && ids.has(parent) && id !== parent));
  return Object.fromEntries(Object.entries(valid).filter(([id]) => {
    const seen = new Set<string>([id]);
    let parent = valid[id];
    while (parent) { if (seen.has(parent)) return false; seen.add(parent); parent = valid[parent]; }
    return true;
  }));
}
export function canNestNote(id: string, parent: string, parents: NoteParents): boolean {
  const seen = new Set<string>([id]);
  while (parent) { if (seen.has(parent)) return false; seen.add(parent); parent = parents[parent]; }
  return true;
}
/** `icon`: the emoji a note's title starts with, shown in the list's leading column. */
export interface NoteTreeItem { id: string; title: string; excerpt: string; source: string; icon?: string; }
// Characters drawn as emoji: not text symbols such as © or ™ unless they ask for emoji (U+FE0F).
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\ufe0f|\p{Regional_Indicator}|\u20e3/u;
/** A title's leading emoji (one grapheme: flags, keycaps, skin tones and joined sequences
 * included) as the note's icon, and the title without it. */
export function splitNoteIcon(title: string): {icon: string; title: string} {
  const first = new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(title).containing(0)?.segment ?? '';
  if (!first || !EMOJI.test(first)) return {icon: '', title};
  const rest = title.slice(first.length).trim();
  return rest ? {icon: first, title: rest} : {icon: '', title};
}
export interface NoteTreeRow { note: NoteTreeItem; depth: number; hasChildren: boolean; expanded: boolean; }
export function noteTreeRows(notes: readonly NoteTreeItem[], parents: NoteParents, collapsed: ReadonlySet<string>, query = ''): NoteTreeRow[] {
  const children = new Map<string, NoteTreeItem[]>();
  for (const note of notes) { const parent = parents[note.id] ?? ''; const siblings = children.get(parent) ?? []; siblings.push(note); children.set(parent, siblings); }
  const search = query.trim().toLocaleLowerCase();
  const included = new Set<string>();
  if (search) for (const note of notes) {
    if (!`${note.title}\n${note.source}`.toLocaleLowerCase().includes(search)) continue;
    included.add(note.id);
    let parent = parents[note.id];
    while (parent && !included.has(parent)) { included.add(parent); parent = parents[parent]; }
  }
  const rows: NoteTreeRow[] = [];
  const pending = [...children.get('') ?? []].reverse().map(note => ({note, depth: 0}));
  while (pending.length) {
    const item = pending.pop()!;
    if (search && !included.has(item.note.id)) continue;
    const nested = children.get(item.note.id) ?? [];
    const expanded = !!search || !collapsed.has(item.note.id);
    rows.push({...item, hasChildren: nested.length > 0, expanded});
    if (expanded) for (const note of [...nested].reverse()) pending.push({note, depth: item.depth + 1});
  }
  return rows;
}
/** The note's source with `icon` (or none, for '') leading its title heading — the same
 * heading `markdownTitle` reads: the first `#` heading, else the first heading of any
 * level. A note without a heading gets one, titled `fallback`. */
export function withNoteIcon(source: string, icon: string, fallback: string): string {
  const lines = source.split('\n');
  let index = lines.findIndex(line => /^#\s+\S/.test(line));
  if (index < 0) index = lines.findIndex(line => /^#{2,6}\s+\S/.test(line));
  if (index < 0) return icon ? `# ${icon} ${fallback}\n\n${source}` : source;
  const [, hashes, text] = /^(#{1,6})\s+(.*?)\s*$/.exec(lines[index])!;
  const title = splitNoteIcon(text).title;
  lines[index] = `${hashes} ${icon ? `${icon} ` : ''}${title}`;
  return lines.join('\n');
}
