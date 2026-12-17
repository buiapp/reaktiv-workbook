import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';

export const layouts = ['default', 'title', 'split', 'statement', 'dashboard', 'full'] as const;
export const themes = ['paper', 'graphite', 'ocean'] as const;
export interface Slide {
  source: string;
  layout: (typeof layouts)[number];
  notes: string;
}

const parser = unified().use(remarkParse).use(remarkGfm);

// Slice original Markdown so live expressions, sized outputs and widget URLs survive.
// Only top-level blocks can divide slides (never code, lists or block quotes).
export function presentation(source: string) {
  const blocks = parser.parse(source).children;
  const explicit = blocks.some((block) => block.type === 'thematicBreak');
  const slides: Slide[] = [];
  let theme: (typeof themes)[number] = 'paper';
  let layout: Slide['layout'] | undefined;
  let notes: string[] = [];
  let content: string[] = [];
  const definitions: string[] = [];
  function finish() {
    if (!content.length) return;
    slides.push({
      source: content.join('\n\n'),
      layout: layout ?? (content.length === 1 && /^#\s/.test(content[0]) ? 'title' : 'default'),
      notes: notes.join('\n').trim(),
    });
    content = [];
    notes = [];
    layout = undefined;
  }
  for (const block of blocks) {
    if (block.type === 'thematicBreak') {
      finish();
      continue;
    }
    if (!explicit && block.type === 'heading' && block.depth <= 2) finish();
    if (block.type === 'code' && block.lang === 'slide') {
      for (const line of block.value.split('\n')) {
        const chosenLayout = layouts.find((value) => line.trim() === 'layout: ' + value);
        const chosenTheme = themes.find((value) => line.trim() === 'theme: ' + value);
        if (chosenLayout) layout = chosenLayout;
        else if (chosenTheme) theme = chosenTheme;
        else notes.push(line);
      }
      continue;
    }
    const raw = source.slice(block.position!.start.offset, block.position!.end.offset);
    if (block.type === 'definition') definitions.push(raw);
    else content.push(raw);
  }
  finish();
  if (!slides.length) slides.push({ source: '', layout: 'default', notes: notes.join('\n') });
  if (definitions.length) {
    for (const slide of slides) slide.source += '\n\n' + definitions.join('\n');
  }
  return { slides, theme };
}
