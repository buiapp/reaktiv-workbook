import { vi } from 'vitest';
import { mountSpeakerEditor } from './speaker-editor';
import { speakerContent } from './speaker-markdown';

describe('Private speaker notes', () => {
  it('renders formatted text while keeping external content and workbook syntax inert', () => {
    const fragment = speakerContent(
      '## Intro\n\n- **Pause**\n- *Wait*\n\n[site](https://example.org) ![photo](https://example.org/photo) {{ total }}\n\n<img src=x>',
    );
    expect(fragment.querySelector('h2')?.textContent).toBe('Intro');
    expect(fragment.querySelector('li strong')?.textContent).toBe('Pause');
    expect(fragment.querySelector('li em')?.textContent).toBe('Wait');
    expect(fragment.querySelector('a,img,[href],[src]')).toBeNull();
    expect(fragment.textContent).toContain('{{ total }}');
    expect(fragment.textContent).toContain('<img src=x>');
  });

  it('writes Markdown from visual edits and silently replaces the document', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const change = vi.fn();
    const editor = mountSpeakerEditor(
      host,
      'Cue\n\n- **Wait**\n\n[site](https://example.org)',
      change,
    );
    try {
      expect(host.matches('[role=textbox]')).toBeTruthy();
      expect(host.querySelector('a')).toBeNull();
      editor.format('heading');
      const value = change.mock.lastCall?.[0];
      expect(value).toContain('## Cue');
      expect(value).toContain('- **Wait**');
      expect(value).toContain('[site](https://example.org)');
      editor.load('Next slide');
      expect(host.textContent).toBe('Next slide');
      expect(change).toHaveBeenCalledOnce();
    } finally {
      editor.destroy();
      host.remove();
    }
  });
});
