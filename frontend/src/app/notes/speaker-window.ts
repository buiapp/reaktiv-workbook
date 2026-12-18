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

// Same-origin popup with no workbook runtime. Only plain text crosses into this window.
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
    body{margin:0 auto;padding:5%;max-width:60rem;font:18px/1.45 system-ui;color:#fafaf7;background:#191b1d;overflow-wrap:anywhere}
    header,footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    header{color:#c4ee76;font-weight:650;font-variant-numeric:tabular-nums}
    time{margin-left:auto;font-size:26px}
    h1{font-size:clamp(24px,4vw,36px);line-height:1.15}
    main{white-space:pre-wrap;font-size:1.25em;min-height:25vh}
    p{color:#bfc7cf}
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
  const notes = add('main');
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
      notes.textContent = state.notes || 'No speaker notes for this slide.';
      next.textContent = state.next ? 'Up next · ' + state.next : 'End of presentation';
      previous.disabled = state.position === 0 && !state.step;
      forward.disabled = state.position === state.count - 1 && state.step === state.steps;
      toggle.textContent = state.frozen ? 'Resume live' : 'Freeze results';
    },
  };
}
