import { speakerContent } from './speaker-markdown';

interface SpeakerState {
  position: number;
  count: number;
  step?: number;
  steps?: number;
  heading: string;
  next: string;
  notes: string;
  frozen: boolean;
}

// Same-origin popup with no workbook runtime. Cues contain only inert, formatted text.
export function openSpeakerWindow(
  move: (delta: number) => void,
  freeze: () => void,
  closed: () => void,
) {
  const popup = window.open('', '_blank', 'popup,width=720,height=660');
  if (!popup) return null;
  const doc = popup.document;
  doc.title = 'Presenter view';
  doc.documentElement.lang = 'en';
  const style = doc.createElement('style');
  style.textContent = `
    body{margin:0 auto;padding:3% 4%;max-width:60rem;box-sizing:border-box;height:100dvh;display:flex;flex-direction:column;font:18px/1.45 system-ui;color:#fafaf7;background:#191b1d;overflow-wrap:anywhere}
    header,footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    header{color:#c4ee76;font-weight:650;font-variant-numeric:tabular-nums}
    time{margin-left:auto;font-size:26px}
    h1{font-size:clamp(24px,4vw,36px);line-height:1.15}
    main{flex:1;overflow:auto;line-height:1.55;padding:0 12px 0 0;scrollbar-color:#60666a transparent}
    main :is(h1,h2,h3,h4,h5,h6){font-size:1.2em;margin:.7em 0 .25em}
    main :is(p,ol,ul){margin:.45em 0}main :first-child{margin-top:0}
    main :is(ul,ol){padding-left:1.4em}main li::marker,main strong{color:#c4ee76}
    main pre{white-space:pre-wrap}main blockquote{margin:0;padding-left:.8em;border-left:3px solid #c4ee76}
    body>p{color:#bfc7cf;border-top:1px solid #41464e;margin:12px 0 0;padding-top:12px}
    section{display:flex;gap:6px;align-items:center;margin-bottom:12px}
    section span{margin-right:auto;font-size:13px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:#bfc7cf}
    section button{padding:3px 9px}
    @media(max-height:460px){body{font-size:14px;padding:1% 3%}body>h1{font-size:20px;margin:6px 0}}
    footer{position:sticky;bottom:0;padding:16px 0;background:#191b1d}
    button{border:1px solid #565b62;border-radius:8px;background:#282c30;color:#fff;cursor:pointer;padding:9px 14px;font:inherit}
    button:disabled{opacity:.45} button:hover{border-color:#c4ee76}
  `;
  doc.head.append(style);
  function add<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement = doc.body) {
    const node = doc.createElement(tag);
    parent.append(node);
    return node;
  }
  function button(parent: HTMLElement, label: string, click: () => void) {
    const node = add('button', parent);
    node.textContent = label;
    node.onclick = click;
    return node;
  }
  const header = add('header');
  const progress = add('span', header);
  const clock = add('time', header);
  clock.setAttribute('aria-label', 'Elapsed time');
  let start = Date.now();
  function tick() {
    const elapsed = Math.floor((Date.now() - start) / 1000);
    clock.textContent = [Math.floor(elapsed / 60), elapsed % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  }
  tick();
  const timer = popup.setInterval(tick, 1000);
  button(header, 'Reset timer', () => {
    start = Date.now();
    tick();
  });
  const heading = add('h1');
  heading.setAttribute('aria-live', 'polite');
  const controls = add('section');
  add('span', controls).textContent = 'Private speaker notes';
  const notes = add('main');
  notes.tabIndex = 0;
  notes.setAttribute('aria-label', 'Speaker notes');
  let size = 22;
  const smaller = button(controls, 'A−', () => resize(-2));
  const larger = button(controls, 'A+', () => resize(2));
  smaller.setAttribute('aria-label', 'Decrease notes text size');
  larger.setAttribute('aria-label', 'Increase notes text size');
  function resize(delta: number) {
    size += delta;
    notes.style.fontSize = size + 'px';
    smaller.disabled = size <= 14;
    larger.disabled = size >= 42;
  }
  resize(0);
  let current = -1;
  let source: string | undefined;
  const next = add('p');
  const footer = add('footer');
  const previous = button(footer, '← Previous', () => move(-1));
  const forward = button(footer, 'Next →', () => move(1));
  const toggle = button(footer, 'Freeze results', freeze);
  button(footer, 'Close', () => popup.close());
  popup.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') move(1);
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') move(-1);
    else return;
    event.preventDefault();
  });
  popup.addEventListener(
    'pagehide',
    () => {
      popup.clearInterval(timer);
      closed();
    },
    { once: true },
  );
  return {
    close: () => popup.close(),
    focus: () => popup.focus(),
    update(state: SpeakerState) {
      if (popup.closed) {
        closed();
        return;
      }
      progress.textContent =
        'Slide ' +
        (state.position + 1) +
        ' / ' +
        state.count +
        (state.steps ? ' · Step ' + state.step + '/' + state.steps : '') +
        (state.frozen ? ' · Frozen' : ' · Live');
      heading.textContent = state.heading;
      if (source !== state.notes || current !== state.position) {
        source = state.notes;
        current = state.position;
        notes.replaceChildren(speakerContent(source || 'No speaker notes for this slide.'));
        notes.scrollTop = 0;
      }
      next.textContent = state.next ? 'Up next · ' + state.next : 'End of presentation';
      previous.disabled = state.position === 0 && !state.step;
      forward.disabled = state.position === state.count - 1 && state.step === state.steps;
      toggle.textContent = state.frozen ? 'Resume live' : 'Freeze results';
    },
  };
}
