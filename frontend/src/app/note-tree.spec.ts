import { canNestNote, normalizeNoteParents, noteTreeRows, splitNoteIcon, withNoteIcon, type NoteTreeItem } from './note-tree';
const notes: NoteTreeItem[] = [
  {id:'A1', title:'Planning', excerpt:'', source:'# Planning'},
  {id:'A2', title:'Work', excerpt:'', source:'# Work'},
  {id:'A3', title:'Project', excerpt:'', source:'# Project\nneedle'},
  {id:'Budget!A1', title:'Budget', excerpt:'', source:'# Budget'},
];
describe('Nested notes', () => {
  it('projects sibling order, nested depths and collapsed branches', () => {
    const parents = {A2:'A1', A3:'A2'};
    expect(noteTreeRows(notes, parents, new Set()).map(row=>[row.note.id,row.depth])).toEqual([['A1',0],['A2',1],['A3',2],['Budget!A1',0]]);
    expect(noteTreeRows(notes, parents, new Set(['A1'])).map(row=>row.note.id)).toEqual(['A1','Budget!A1']);
    expect(noteTreeRows(notes, parents, new Set(['A2']), 'needle').map(row=>row.note.id)).toEqual(['A1','A2','A3']);
  });
  it('prevents cycles, retains cross-sheet grouping and promotes orphans', () => {
    expect(canNestNote('A1','A3',{A2:'A1',A3:'A2'})).toBe(false);
    const cells = notes.map(note=>({...note,kind:'markdown' as const}));
    expect(normalizeNoteParents(cells,{A2:'A1',A3:'missing','Budget!A1':'A1'})).toEqual({A2:'A1','Budget!A1':'A1'});
    expect(normalizeNoteParents(cells,{A1:'A2',A2:'A1',A3:'A2'})).toEqual({});
    expect(normalizeNoteParents(cells.filter(cell=>cell.id!=='A1'),{A2:'A1',A3:'A2'})).toEqual({A3:'A2'});
  });
});
describe('Note icons', () => {
  it('takes a leading emoji as the icon, whole graphemes included', () => {
    expect(splitNoteIcon('🧭 Life dashboard')).toEqual({icon: '🧭', title: 'Life dashboard'});
    expect(splitNoteIcon('🚛ONIS 20 kV Container')).toEqual({icon: '🚛', title: 'ONIS 20 kV Container'});
    expect(splitNoteIcon('👩🏽‍💻 Team')).toEqual({icon: '👩🏽‍💻', title: 'Team'});
    expect(splitNoteIcon('🇻🇳 Vietnam')).toEqual({icon: '🇻🇳', title: 'Vietnam'});
    expect(splitNoteIcon('❤️ Health')).toEqual({icon: '❤️', title: 'Health'});
  });
  it('leaves titles without a leading emoji, or only an emoji, as they are', () => {
    expect(splitNoteIcon('01 Hardware')).toEqual({icon: '', title: '01 Hardware'});
    expect(splitNoteIcon('Plan 🧭')).toEqual({icon: '', title: 'Plan 🧭'});
    expect(splitNoteIcon('# Heading')).toEqual({icon: '', title: '# Heading'});
    expect(splitNoteIcon('🧭')).toEqual({icon: '', title: '🧭'});
    expect(splitNoteIcon('© 2024 Report')).toEqual({icon: '', title: '© 2024 Report'});
    expect(splitNoteIcon('1️⃣ First')).toEqual({icon: '1️⃣', title: 'First'});
    expect(splitNoteIcon('')).toEqual({icon: '', title: ''});
  });
});
describe('Setting a note icon', () => {
  it('adds, replaces and removes the emoji leading the title heading', () => {
    expect(withNoteIcon('# Container\n\nText', '🚛', 'A1')).toBe('# 🚛 Container\n\nText');
    expect(withNoteIcon('# 🧭 Plan\n', '🚀', 'A1')).toBe('# 🚀 Plan\n');
    expect(withNoteIcon('# 🧭 Plan', '', 'A1')).toBe('# Plan');
    // Same heading markdownTitle reads: the first level-1 heading, else the first of any level.
    expect(withNoteIcon('Intro\n## Part\n# Main', '⭐', 'A1')).toBe('Intro\n## Part\n# ⭐ Main');
    expect(withNoteIcon('Intro\n### Part', '⭐', 'A1')).toBe('Intro\n### ⭐ Part');
  });
  it('gives a note without a heading one, and leaves it alone when removing', () => {
    expect(withNoteIcon('Just text', '📝', 'Budget notes')).toBe('# 📝 Budget notes\n\nJust text');
    expect(withNoteIcon('Just text', '', 'Budget notes')).toBe('Just text');
  });
});
