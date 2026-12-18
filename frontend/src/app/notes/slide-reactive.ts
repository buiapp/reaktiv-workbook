import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import type { Motion } from './slide-motion';

// Only interpolate unambiguous displays. Preserve the final string exactly, including rounding.
function numberDisplay(text: string) {
  const normalized = text.replace(/^([−-])([$€£])/, '$2-').replace(/^−/, '-');
  const match = /^([$€£]?)(-?(?:\d{1,3}(?:,\d{3})+|\d+))(\.\d{1,10})?(%?)$/.exec(normalized);
  if (!match) return null;
  const [, prefix, integer, fraction = '', suffix] = match;
  const value = Number(integer.replaceAll(',', '') + fraction);
  if (Math.abs(value) > Number.MAX_SAFE_INTEGER) return null;
  return {
    value,
    prefix,
    suffix,
    decimals: fraction.slice(1).length,
    grouped: integer.includes(','),
  };
}

function count(
  value: HTMLElement,
  from: number,
  to: NonNullable<ReturnType<typeof numberDisplay>>,
  duration: number,
) {
  const text = value.firstChild;
  if (!(text instanceof Text) || text.nextSibling) return;
  const final = text.data;
  const label = value.getAttribute('aria-label');
  const format = new Intl.NumberFormat('en-US', {
    useGrouping: to.grouped,
    minimumFractionDigits: to.decimals,
    maximumFractionDigits: to.decimals,
  });
  const start = performance.now();
  let frame = 0;
  const restore = () => {
    cancelAnimationFrame(frame);
    text.data = final;
    if (label === null) value.removeAttribute('aria-label');
    else value.setAttribute('aria-label', label);
  };
  const tick = (now: number) => {
    const progress = Math.max(0, (now - start) / duration);
    if (progress >= 1 || !value.isConnected) return restore();
    text.data = to.prefix + format.format(from + (to.value - from) * progress) + to.suffix;
    frame = requestAnimationFrame(tick);
  };
  value.setAttribute('aria-label', final);
  tick(start);
  return restore;
}

/** Only the live audience article opts in. CellValueView replaces scalar HTML in place. */
@Directive({ selector: '[slideReactive]' })
export class SlideReactive {
  readonly slideReactive = input<NonNullable<Motion['reactive']>>('off');
  readonly reactiveDuration = input(350);

  constructor() {
    const article = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect((cleanup) => {
      const mode = this.slideReactive();
      const duration = this.reactiveDuration();
      if (mode === 'off' || !Number.isFinite(duration) || duration <= 0) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      const running = new Map<Element, () => void>();
      const observer = new MutationObserver((changes) => {
        for (const { target, removedNodes, addedNodes } of changes) {
          if (!(target instanceof Element) || !target.classList.contains('cell-value-node'))
            continue;
          const previous = removedNodes[0],
            next = addedNodes[0];
          // Resume a count at its visible number, but compare direction against the
          // previous settled result, even if it never reached the screen.
          const visible = running.has(target) ? previous?.textContent : null;
          running.get(target)?.();
          if (
            !(previous instanceof HTMLElement) ||
            !(next instanceof HTMLElement) ||
            !previous.matches('.live-value') ||
            !next.matches('.live-value') ||
            previous.title !== next.title ||
            !previous.textContent ||
            previous.textContent === next.textContent ||
            !article.contains(next)
          )
            continue;
          const from = numberDisplay(previous.textContent),
            to = numberDisplay(next.textContent ?? '');
          const numeric =
            from &&
            to &&
            from.prefix === to.prefix &&
            from.suffix === to.suffix &&
            from.value !== to.value;
          const restore =
            numeric && (mode === 'auto' || mode === 'count')
              ? count(
                  next,
                  (visible ? numberDisplay(visible)?.value : undefined) ?? from.value,
                  to,
                  duration,
                )
              : undefined;
          let flash: Keyframe | undefined;
          if (mode === 'highlight') flash = { backgroundColor: 'rgba(245, 180, 30, .5)' };
          else if (numeric && (mode === 'auto' || mode === 'direction')) {
            flash = {
              backgroundColor:
                to.value > from.value ? 'rgba(34, 197, 94, .45)' : 'rgba(244, 63, 94, .45)',
            };
          } else if (mode === 'fade' || mode === 'auto') flash = { opacity: 0.15 };
          const animation = flash && next.animate?.([flash, {}], { duration, easing: 'ease-out' });
          if (!animation && !restore) continue;
          const stop = () => {
            clearTimeout(timer);
            animation?.cancel();
            restore?.();
            running.delete(target);
          };
          const timer = window.setTimeout(stop, duration);
          running.set(target, stop);
        }
      });
      const stopAll = () => {
        observer.disconnect();
        for (const stop of running.values()) stop();
        delete article.dataset['slidePlotDuration'];
      };
      const sync = () => {
        stopAll();
        if (reduced?.matches) return;
        if (mode === 'auto') article.dataset['slidePlotDuration'] = String(duration);
        observer.observe(article, { childList: true, subtree: true });
      };
      sync();
      reduced?.addEventListener?.('change', sync);
      cleanup(() => {
        reduced?.removeEventListener?.('change', sync);
        stopAll();
      });
    });
  }
}
