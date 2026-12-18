import { deckMarkdown, editableDeck, presentation } from './slides';
import { markdownToHtml, htmlToMarkdown } from '../markdown-conversion';

describe('Markdown presentations', () => {
  it('uses top-level headings and leaves nested content and code alone', () => {
    const source = '# Intro\n\n## Data\n\n### Detail\n\n> ## Quote\n\n```md\n---\n# example\n```';
    const { slides } = presentation(source);
    expect(slides.map((s) => s.source)).toEqual(['# Intro', source.slice(9)]);
    expect(slides[0].layout).toBe('title');
  });

  it('uses explicit rules in preference to headings and keeps references', () => {
    const { slides } = presentation(
      '# Intro\n\n## Data\n\n[doc][ref]\n\n---\n\n***\n\n{{ total }}\n\n[ref]: https://example.com',
    );
    expect(slides).toHaveLength(2);
    expect(slides[0].source).toContain('## Data');
    expect(slides[0].source).toContain('[ref]: https://example.com');
    expect(slides[1].source).toContain('{{ total }}');
  });

  it('preserves slide settings through Markdown editing without projecting them', () => {
    const source =
      '# Intro\n\n```slide\ntheme: graphite\nlayout: split\nAsk for feedback.\n```\n\n---\n\nDone';
    const deck = presentation(htmlToMarkdown(markdownToHtml(source)));
    expect(deck.theme).toBe('graphite');
    expect(deck.slides).toEqual([
      { layout: 'split', source: '# Intro', notes: 'Ask for feedback.' },
      { layout: 'default', source: 'Done', notes: '' },
    ]);
  });

  it('keeps an empty note navigable', () => {
    expect(presentation('').slides).toHaveLength(1);
  });
});

describe('Slide designer Markdown', () => {
  it('pins boundaries and keeps references, widgets and literal speaker notes when reordered', () => {
    const source =
      '# Intro\n\n[doc][ref]\n\n## Sales\n\n[Rate: {{ rate }}](#sheet-input:rate)\n\n[ref]: https://example.com';
    const deck = editableDeck(source);
    deck.theme = 'graphite';
    deck.slides.reverse();
    Object.assign(deck.slides[0], {
      layout: 'split',
      background: 'ocean',
      columns: 'right',
      notes: 'theme: paper\n```\n\nLast line\n',
    });
    const saved = deckMarkdown(deck);
    expect(editableDeck(saved)).toEqual(deck);
    expect(saved.match(/\[ref\]:/g)).toHaveLength(1);
    expect(presentation(saved).slides[0].source).toContain('[Rate: {{ rate }}](#sheet-input:rate)');
    expect(presentation(saved).slides[1].source).toContain('[ref]: https://example.com');
  });

  it('retains a slide while clearing all its content', () => {
    const deck = editableDeck('# First\n\n---\n\n## Second');
    deck.slides[0].source = '';
    expect(editableDeck(deckMarkdown(deck))).toEqual(deck);
  });

  it('keeps new headings inside the final remaining slide', () => {
    const deck = editableDeck('# One\n\n---\n\n## Two');
    deck.slides.pop();
    deck.slides[0].source += '\n\n## More';
    expect(editableDeck(deckMarkdown(deck))).toEqual(deck);
  });
});

describe('Theme and motion metadata', () => {
  it('keeps a custom theme and timed cues through Source and visual editing', () => {
    const deck = editableDeck('## Sales\n\nOne\n\nTwo\n\n---\n\nNext');
    deck.custom = {
      name: 'Day',
      footer: '{{ literal }} ``` ![x](image)',
      aspect: '4:3',
      palette: ['#ffeecc'],
    };
    deck.theme = 'custom';
    Object.assign(deck.slides[0], {
      transition: 'wipe',
      duration: 0,
      easing: 'ease-in',
      animations: [
        { block: 3, effect: 'slide-up', trigger: 'click' },
        { block: 2, effect: 'highlight', trigger: 'after' },
      ],
      notes: 'animate: 2 appear with',
    });
    const text = deckMarkdown(deck);
    expect(text).not.toContain('{{');
    expect(editableDeck(text)).toEqual(deck);
    expect(editableDeck(htmlToMarkdown(markdownToHtml(text)))).toEqual(deck);
  });

  it('keeps unsupported directives as private notes', () => {
    const deck = presentation(
      '# Test\n\n```slide\ntheme: custom\ncustom: {}\nduration: 9999\nanimate: 0 slide-up click\n```',
    );
    expect(deck.theme).toBe('paper');
    expect(deck.slides[0].notes).toContain('duration: 9999');
    expect(deck.slides[0].animations).toBeUndefined();
  });
});

it('preserves reactive settings and formatted private cues without adding them to the audience', () => {
  const text =
    '## Offer\n\n```slide\nreactive: auto\nduration: 650\nnotes:\n**Try this**\n\n- reactive: fade\n- Change price\n```';
  const deck = editableDeck(text);
  expect(deck.slides[0].reactive).toBe('auto');
  const rendered = presentation(deckMarkdown(deck));
  expect(rendered.slides[0]).toMatchObject({
    source: '## Offer',
    duration: 650,
    reactive: 'auto',
    notes: '**Try this**\n\n- reactive: fade\n- Change price',
  });
  const unknown = presentation(text.replace('reactive: auto', 'reactive: invalid'));
  expect(unknown.slides[0].reactive).toBeUndefined();
  expect(unknown.slides[0].notes).toContain('reactive: invalid');
});
