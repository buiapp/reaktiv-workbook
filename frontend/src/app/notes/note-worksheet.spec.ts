import { describe, expect, it } from 'vitest';
import { noteWorksheet, pageAllocator } from './note-worksheet';
import type { CellDefinition } from '../sheet.types';

describe('Notes worksheet', () => {
  const input: CellDefinition = { id: 'Notes!A1', kind: 'input', source: '10', enabled: true };
  const page: CellDefinition = {
    id: 'Notes3!A1',
    kind: 'markdown',
    source: '# Page',
    enabled: true,
  };

  it('respects first sheet names, cell labels and data-only worksheets', () => {
    expect(noteWorksheet(['Notes'], [])).toBe('Notes2');
    const cells = [{ ...input, name: 'Notes2' }];
    expect(noteWorksheet(['Data', 'Notes'], cells)).toBe('Notes3');
    expect(noteWorksheet(['Data', 'Notes', 'Notes3'], [...cells, page])).toBe('Notes3');
  });

  it('reserves drafts and multi-row pages without counting other sheets', () => {
    const allocate = pageAllocator('Notes3', [input, page], ['Notes3!A5', 'A20']);
    expect(allocate({ ...page, view: { span: [2, 4] } })).toBe('Notes3!A6');
    expect(allocate()).toBe('Notes3!A10');
  });
});
