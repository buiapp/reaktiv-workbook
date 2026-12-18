export const transitions = ['none', 'fade', 'slide', 'zoom', 'push', 'wipe'] as const;
export const effects = [
  'appear',
  'fade-in',
  'slide-up',
  'scale-in',
  'highlight',
  'fade-out',
] as const;
export const triggers = ['click', 'with', 'after'] as const;
export const easings = ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out'] as const;
export interface Cue {
  block: number;
  effect: (typeof effects)[number];
  trigger: (typeof triggers)[number];
}
export const reactiveModes = ['off', 'auto', 'count', 'highlight', 'direction', 'fade'] as const;
export interface Motion {
  reactive?: (typeof reactiveModes)[number];
  transition?: (typeof transitions)[number];
  duration?: number;
  easing?: (typeof easings)[number];
  animations?: Cue[];
}

export function readMotion(line: string, slide: Motion): boolean {
  const [key, value, effect, trigger, ...rest] = line.trim().split(/\s+/);
  if (key === 'animate:') {
    const block = Number(value);
    const kind = effects.find((x) => x === effect);
    const when = triggers.find((x) => x === trigger);
    if (
      !Number.isSafeInteger(block) ||
      block < 1 ||
      !kind ||
      !when ||
      rest.length ||
      slide.animations?.some((c) => c.block === block)
    )
      return false;
    (slide.animations ??= []).push({ block, effect: kind, trigger: when });
    return true;
  }
  if (effect) return false;
  const reactive = reactiveModes.find((x) => x === value);
  const transition = transitions.find((x) => x === value);
  const easing = easings.find((x) => x === value);
  if (key === 'reactive:' && reactive) slide.reactive = reactive;
  else if (key === 'transition:' && transition) slide.transition = transition;
  else if (key === 'easing:' && easing) slide.easing = easing;
  else if (key === 'duration:' && /^\d{1,4}$/.test(value) && Number(value) <= 5000)
    slide.duration = Number(value);
  else return false;
  return true;
}

export function timeline(slide: Motion, count: number) {
  let step = 0,
    delay = 0;
  const duration = slide.duration ?? 350;
  let end = slide.transition && slide.transition !== 'none' ? duration : 0;
  return (slide.animations ?? [])
    .filter((c) => c.block <= count)
    .map((cue) => {
      if (cue.trigger === 'click') {
        step++;
        delay = 0;
      } else if (cue.trigger === 'after') delay = end;
      end = delay + (cue.effect === 'appear' ? 0 : duration);
      return { ...cue, step, delay };
    });
}

export function motionAllowed() {
  return (
    typeof Element.prototype.animate === 'function' &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

const frames: Record<Cue['effect'], Keyframe[]> = {
  appear: [{ opacity: 0 }, { opacity: 1 }],
  'fade-in': [{ opacity: 0 }, { opacity: 1 }],
  'slide-up': [
    { opacity: 0, transform: 'translateY(1em)' },
    { opacity: 1, transform: 'none' },
  ],
  'scale-in': [
    { opacity: 0, transform: 'scale(.8)' },
    { opacity: 1, transform: 'none' },
  ],
  highlight: [
    { backgroundColor: 'transparent' },
    { backgroundColor: 'color-mix(in srgb, var(--accent) 35%, transparent)' },
    { backgroundColor: 'transparent' },
  ],
  'fade-out': [{ opacity: 1 }, { opacity: 0 }],
};

// Each step has a deterministic resting state. Rewind, remount and skipped
// animations use that state without waiting for animation callbacks.
export function renderStep(root: HTMLElement, slide: Motion, step: number, play: boolean) {
  const animations: Animation[] = [];
  for (const cue of timeline(slide, root.children.length)) {
    const node = root.children[cue.block - 1] as HTMLElement;
    const exit = cue.effect === 'fade-out';
    const hidden = exit ? step >= cue.step : cue.effect !== 'highlight' && step < cue.step;
    node.style.visibility = hidden ? 'hidden' : '';
    node.inert = hidden;
    if (play && step === cue.step && motionAllowed() && slide.duration !== 0) {
      const animation = node.animate(
        frames[cue.effect].map((f) => ({ ...f, visibility: 'visible' })),
        {
          duration: cue.effect === 'appear' ? 1 : (slide.duration ?? 350),
          delay: cue.delay,
          easing: slide.easing ?? 'ease-out',
          fill: 'backwards',
        },
      );
      if (cue.delay && !exit && cue.effect !== 'highlight') {
        node.inert = true;
        animation.finished.then(
          () => (node.inert = false),
          () => {},
        );
      }
      animations.push(animation);
    }
  }
  return () => animations.forEach((a) => a.cancel());
}

export function enterSlide(article: HTMLElement, slide: Motion, direction: number) {
  if (!motionAllowed() || slide.duration === 0 || !slide.transition || slide.transition === 'none')
    return;
  const start = {
    fade: { opacity: 0 },
    slide: { transform: 'translateX(' + direction * 12 + '%)', opacity: 0 },
    zoom: { transform: 'scale(.85)', opacity: 0 },
    push: { transform: 'translateX(' + direction * 100 + '%)' },
    wipe: { clipPath: direction > 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' },
  }[slide.transition];
  article.animate([start, { opacity: 1, transform: 'none', clipPath: 'inset(0)' }], {
    duration: slide.duration ?? 350,
    easing: slide.easing ?? 'ease-out',
  });
}
