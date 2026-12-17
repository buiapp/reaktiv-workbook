import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';

export const layouts = ['default', 'title', 'split', 'statement', 'dashboard', 'full'] as const;
export const themes = ['paper', 'graphite', 'ocean'] as const;
export const columns = ['equal', 'left', 'right'] as const;
export interface Slide {
  source: string;
  layout: (typeof layouts)[number];
  notes: string;
  background?: (typeof themes)[number];
  columns?: (typeof columns)[number];
}
export interface Deck {
  slides: Slide[];
  theme: (typeof themes)[number];
  definitions: string[];
}

const parser = unified().use(remarkParse).use(remarkGfm);

// Slice original Markdown so live expressions, sized outputs and widget URLs survive.
// Only top-level blocks can divide slides (never code, lists or block quotes).
export function editableDeck(source: string): Deck {
  const blocks = parser.parse(source).children;
  const explicit = blocks.some((block) => block.type === 'thematicBreak');
  const deck: Deck = { slides: [], theme: 'paper', definitions: [] };
  let options: Partial<Slide> = {};
  let notes: string[] = [];
  let content = '';
  let lastEnd = 0;
  let configured = false;
  function finish() {
    if (!content && !configured) return;
    deck.slides.push({
      source: content,
      layout: /^#\s[^\n]*$/.test(content) ? 'title' : 'default',
      notes: notes.join('\n'),
      ...options,
    });
    content = '';
    configured = false;
    notes = [];
    options = {};
  }
  for (const block of blocks) {
    if (block.type === 'thematicBreak') {
      finish();
      continue;
    }
    if (!explicit && content && block.type === 'heading' && block.depth <= 2) finish();
    if (block.type === 'code' && block.lang === 'slide') {
      configured = true;
      let literal = false;
      for (const line of block.value.split('\n')) {
        if (literal) {
          notes.push(line);
          continue;
        }
        if (line === 'notes:') {
          literal = true;
          continue;
        }
        const layout = layouts.find((value) => line.trim() === 'layout: ' + value);
        const theme = themes.find((value) => line.trim() === 'theme: ' + value);
        const background = themes.find((value) => line.trim() === 'background: ' + value);
        const ratio = columns.find((value) => line.trim() === 'columns: ' + value);
        if (layout) options.layout = layout;
        else if (theme) deck.theme = theme;
        else if (background) options.background = background;
        else if (ratio) options.columns = ratio;
        else notes.push(line);
      }
      continue;
    }
    const start = block.position!.start.offset!;
    const end = block.position!.end.offset!;
    const raw = source.slice(start, end);
    if (block.type === 'definition') {
      deck.definitions.push(raw);
      continue;
    }
    // Preserve whitespace between adjacent blocks, skipping extracted metadata.
    const gap = source.slice(lastEnd, start);
    if (content) content += gap.trim() ? '\n\n' : gap;
    content += raw;
    lastEnd = end;
  }
  finish();
  if (!deck.slides.length) deck.slides.push({ source: '', layout: 'default', notes: '' });
  return deck;
}

export function presentation(source: string) {
  const { slides, theme, definitions } = editableDeck(source);
  if (definitions.length) {
    for (const slide of slides) slide.source += '\n\n' + definitions.join('\n');
  }
  return { slides, theme };
}

// Designer edits pin slide boundaries. Keep shared references once and theme on slide one.
export function deckMarkdown({ slides, theme, definitions }: Deck): string {
  const pages = slides.map((slide, index) => {
    const settings = ['layout: ' + slide.layout];
    if (!index) settings.unshift('theme: ' + theme);
    if (slide.background) settings.push('background: ' + slide.background);
    if (slide.columns && slide.columns !== 'equal') settings.push('columns: ' + slide.columns);
    if (slide.notes) settings.push('notes:', slide.notes);
    const fence = '`'.repeat(
      Math.max(3, ...Array.from(slide.notes.matchAll(/`+/g), (m) => m[0].length + 1)),
    );
    return [slide.source, fence + 'slide\n' + settings.join('\n') + '\n' + fence]
      .filter(Boolean)
      .join('\n\n');
  });
  // One slide still needs an explicit boundary to keep in-slide headings together.
  if (pages.length === 1) pages.push('');
  return [pages.join('\n\n---\n\n'), ...definitions].join('\n\n');
}
