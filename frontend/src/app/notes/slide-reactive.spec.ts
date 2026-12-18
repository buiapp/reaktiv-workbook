import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SlideReactive } from './slide-reactive';

@Component({
  imports: [SlideReactive],
  template: `<article [slideReactive]="mode()" [reactiveDuration]="1000">
    <span class="cell-value-node"></span><span class="sheet-widget-node"></span>
  </article>`,
})
class Audience {
  readonly mode = signal<'auto' | 'off' | 'fade' | 'direction' | 'count' | 'highlight'>('auto');
}

async function setup() {
  const fixture = TestBed.createComponent(Audience);
  await fixture.whenStable();
  const article: HTMLElement = fixture.nativeElement.querySelector('article');
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }));
  async function render(text: string, host = article.firstElementChild!) {
    const next = document.createElement('a');
    next.className = 'live-value';
    next.textContent = text;
    Object.defineProperty(next, 'animate', { value: animate });
    host.replaceChildren(next);
    await Promise.resolve();
    return next;
  }
  return { fixture, article, render, animate, cancel };
}

describe('live audience motion', () => {
  afterEach(() => vi.restoreAllMocks());

  it('counts formatted values, supersedes pending frames and restores the exact result on disable', async () => {
    const { fixture, article, render, animate, cancel } = await setup();
    expect(article.dataset['slidePlotDuration']).toBe('1000');
    await render('$1,234.50');
    expect(animate).not.toHaveBeenCalled();
    const value = await render('$2,200.20');
    expect(value.textContent).toBe('$1,234.50');
    expect(value.getAttribute('aria-label')).toBe('$2,200.20');
    expect(animate).toHaveBeenCalledWith(
      [{ backgroundColor: 'rgba(34, 197, 94, .45)' }, {}],
      expect.objectContaining({ duration: 1000 }),
    );
    const latest = await render('$1,800.10');
    expect(cancel).toHaveBeenCalledOnce();
    expect(animate).toHaveBeenLastCalledWith(
      [{ backgroundColor: 'rgba(244, 63, 94, .45)' }, {}],
      expect.anything(),
    );
    fixture.componentInstance.mode.set('off');
    await fixture.whenStable();
    expect(latest.textContent).toBe('$1,800.10');
    expect(latest.hasAttribute('aria-label')).toBe(false);
    expect(article.dataset['slidePlotDuration']).toBeUndefined();
    expect(cancel).toHaveBeenCalledTimes(2);
  });

  it('fades changed text only, leaving widget updates alone', async () => {
    const { article, render, animate } = await setup();
    await render('Ready');
    await render('Ready');
    await render('1', article.lastElementChild!);
    await render('2', article.lastElementChild!);
    expect(animate).not.toHaveBeenCalled();
    await render('Running');
    expect(animate).toHaveBeenCalledWith([{ opacity: 0.15 }, {}], expect.anything());
  });

  it('disables both counts and charts under reduced motion', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const { article, render, animate } = await setup();
    await render('10');
    expect((await render('11')).textContent).toBe('11');
    expect(animate).not.toHaveBeenCalled();
    expect(article.dataset['slidePlotDuration']).toBeUndefined();
  });
});
