import { cellPosition } from '../cell-selection';
import { qualifyCellId, splitCellId } from '../sheet-file';
import type { CellDefinition } from '../sheet.types';
import { isNotePage } from '../workbook/cell-model';

/** Reserve a separate tab without taking over a user's data sheet or label. */
export function noteWorksheet(names: string[], cells: readonly CellDefinition[]): string {
  const labels = new Set(cells.map((cell) => cell.name));
  const occupied = new Set<string>(),
    pages = new Set<string>();
  for (const cell of cells) {
    const [sheet] = splitCellId(cell.id);
    occupied.add(sheet);
    if (isNotePage(cell)) pages.add(sheet);
  }
  for (let index = 1; ; index++) {
    const sheet = index === 1 ? 'Notes' : 'Notes' + index;
    if (sheet === names[0] || labels.has(sheet)) continue;
    if (!names.includes(sheet) || !occupied.has(sheet) || pages.has(sheet)) return sheet;
  }
}

/** Stack pages below existing tiles, even if a span extends past the visible grid. */
export function pageAllocator(
  sheet: string,
  cells: readonly CellDefinition[],
  drafts: Iterable<string>,
) {
  let row = 1;
  function reserve(id: string, height = 1) {
    if (splitCellId(id)[0] === sheet) row = Math.max(row, cellPosition(id)[1] + height);
  }
  for (const cell of cells) reserve(cell.id, cell.view?.span?.[1]);
  for (const id of drafts) reserve(id);
  return (page?: CellDefinition) => {
    const target = qualifyCellId(sheet, 'A' + row);
    row += page?.view?.span?.[1] ?? 1;
    return target;
  };
}
