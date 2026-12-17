import { presentation } from './slides';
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
