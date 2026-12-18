import { timeline, renderStep, type Motion } from './slide-motion';

const slide: Motion = {
  duration: 400,
  animations: [
    { block: 1, effect: 'highlight', trigger: 'with' },
    { block: 3, effect: 'fade-in', trigger: 'click' },
    { block: 4, effect: 'slide-up', trigger: 'with' },
    { block: 2, effect: 'fade-out', trigger: 'after' },
    { block: 9, effect: 'appear', trigger: 'click' },
  ],
};

describe('Slide animation cues', () => {
  it('groups parallel reveals, delays followers and skips missing blocks', () => {
    expect(timeline(slide, 4).map((c) => [c.step, c.delay])).toEqual([
      [0, 0],
      [1, 0],
      [1, 0],
      [1, 400],
    ]);
  });

  it('preserves layout and disables hidden controls when stepping either direction without motion', () => {
    const root = document.createElement('div');
    root.innerHTML = '<h1>Title</h1><p>First</p><p>Second</p><p>Third</p>';
    for (const step of [0, 1, 0]) {
      renderStep(root, slide, step, false);
      expect([...root.children].map((c) => (c as HTMLElement).inert)).toEqual(
        step ? [false, true, false, false] : [false, false, true, true],
      );
    }
  });
});
