import { vi } from 'vitest';
import { openSpeakerWindow } from './speaker-window';

describe('Presenter window', () => {
  afterEach(() => vi.restoreAllMocks());

  it('handles a browser blocking the popup', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    expect(openSpeakerWindow(vi.fn(), vi.fn(), vi.fn())).toBeNull();
  });

  it('keeps formatted cues, reading position and text size across reveal steps', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    try {
      const popup = frame.contentWindow!;
      vi.spyOn(window, 'open').mockReturnValue(popup);
      const speaker = openSpeakerWindow(vi.fn(), vi.fn(), vi.fn())!;
      const state = {
        position: 0,
        count: 2,
        heading: 'Intro',
        next: 'Data',
        frozen: false,
        notes: '- **Pause**',
        step: 0,
        steps: 2,
      };
      speaker.update(state);
      const doc = popup.document;
      const main = doc.querySelector('main')!;
      expect(main.querySelector('li strong')?.textContent).toBe('Pause');
      const size = parseInt(main.style.fontSize);
      doc.querySelector<HTMLButtonElement>('[aria-label="Increase notes text size"]')!.click();
      main.scrollTop = 42;
      speaker.update({ ...state, step: 1 });
      expect(main.scrollTop).toBe(42);
      expect(parseInt(main.style.fontSize)).toBeGreaterThan(size);
      speaker.update({ ...state, position: 1 });
      expect(main.scrollTop).toBe(0);
      popup.dispatchEvent(new Event('pagehide'));
    } finally {
      frame.remove();
    }
  });

  it('renders raw HTML as text and routes navigation to the audience deck', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    try {
      const popup = frame.contentWindow!;
      vi.spyOn(window, 'open').mockReturnValue(popup);
      const move = vi.fn(),
        freeze = vi.fn(),
        closed = vi.fn();
      const speaker = openSpeakerWindow(move, freeze, closed)!;
      speaker.update({
        position: 0,
        count: 2,
        heading: 'Opening',
        next: 'Results',
        notes: '<img src=x>',
        frozen: false,
      });
      const doc = popup.document;
      expect(doc.querySelector('main')?.textContent).toBe('<img src=x>');
      expect(doc.querySelector('img')).toBeNull();
      const buttons = doc.querySelectorAll('footer button');
      expect(buttons[0].hasAttribute('disabled')).toBe(true);
      (buttons[1] as HTMLButtonElement).click();
      expect(move).toHaveBeenCalledWith(1);
      (buttons[2] as HTMLButtonElement).click();
      expect(freeze).toHaveBeenCalledOnce();
      speaker.update({
        position: 1,
        count: 2,
        heading: 'Results',
        next: '',
        notes: '',
        frozen: true,
      });
      expect(doc.body.textContent).toContain('Resume live');
      expect(doc.body.textContent).not.toContain('src=x');
      expect(buttons[1].hasAttribute('disabled')).toBe(true);
      popup.dispatchEvent(new Event('pagehide'));
      expect(closed).toHaveBeenCalledOnce();
    } finally {
      frame.remove();
    }
  });
});
