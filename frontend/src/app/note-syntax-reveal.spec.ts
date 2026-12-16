import { createEditor, defineNodeSpec, union } from 'prosekit/core';
import { defineBasicExtension } from 'prosekit/basic';
import { TextSelection } from 'prosekit/pm/state';
import { defineNoteSyntaxReveal, refreshNoteSyntaxReveal } from './note-syntax-reveal';

/**
 * The reveal plugin against a bare ProseKit editor with the same basic schema the
 * note editor uses, plus a minimal `cellValue` node (the real one lives in
 * note-nodes.ts with live node views the plugin does not need).
 */
function setup(html: string, options: { editable?: boolean; focus?: boolean } = {}): {
  host: HTMLElement;
  placeCaretIn: (needle: string) => void;
  setEditable: (value: boolean) => void;
  setFocused: (value: boolean) => void;
  type: (text: string) => void;
  text: () => string;
  reveals: () => string[];
  revealElements: () => HTMLElement[];
  destroy: () => void;
} {
  const editable = options.editable ?? true;
  let isEditable = editable;
  const editor = createEditor({
    extension: union(
      defineBasicExtension(),
      defineNodeSpec({
        name: 'cellValue',
        inline: true,
        group: 'inline',
        atom: true,
        selectable: true,
        attrs: { expression: { default: '' } },
        parseDOM: [
          {
            tag: 'span[data-cell-value]',
            getAttrs: (element) => ({
              expression: (element as HTMLElement).getAttribute('data-cell-value') ?? '',
            }),
          },
        ],
        toDOM: (node) => ['span', { 'data-cell-value': node.attrs['expression'] as string }],
      }),
      defineNoteSyntaxReveal({ isEditable: () => isEditable }),
    ),
  });
  const host = document.createElement('div');
  document.body.appendChild(host);
  editor.mount(host);
  editor.setContent(html);
  const content = editor.view.dom;
  const setFocused = (value: boolean): void => {
    content.dispatchEvent(new FocusEvent(value ? 'focus' : 'blur'));
  };
  if (options.focus ?? true) setFocused(true);
  const place = (pos: number): void => {
    const { state } = editor;
    editor.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)));
  };
  return {
    host,
    placeCaretIn(needle) {
      let pos = -1;
      editor.state.doc.descendants((node, position) => {
        if (pos >= 0 || !node.isText) return;
        const index = (node.text ?? '').indexOf(needle);
        if (index >= 0) pos = position + index + 1;
      });
      if (pos < 0) throw new Error(`no ${JSON.stringify(needle)} in the document`);
      place(pos);
    },
    setEditable(value) {
      isEditable = value;
      editor.view.setProps({ editable: () => isEditable });
      refreshNoteSyntaxReveal(editor.view);
    },
    setFocused,
    type(text) {
      editor.commands.insertText({ text });
    },
    text: () => editor.state.doc.textContent,
    revealElements: () => [...host.querySelectorAll<HTMLElement>('.note-syntax-reveal')],
    reveals: () =>
      [...host.querySelectorAll<HTMLElement>('.note-syntax-reveal')].map((element) => element.textContent ?? ''),
    destroy() {
      editor.unmount();
      host.remove();
    },
  };
}

describe('note syntax reveal', () => {
  it('shows the # marks of a heading under the caret and hides them when the caret leaves', () => {
    const note = setup('<h2>Hello world</h2><p>Body text</p>');
    try {
      note.placeCaretIn('Hello world');
      expect(note.reveals()).toContain('## ');

      note.placeCaretIn('Body text');
      expect(note.reveals()).toEqual([]);
    } finally {
      note.destroy();
    }
  });

  it('shows ** at both ends of a bold run the selection touches, and nothing outside it', () => {
    const note = setup('<p>This is <strong>bold text</strong> here</p>');
    try {
      note.placeCaretIn('bold text');
      expect(note.reveals()).toEqual(['**', '**']);

      note.placeCaretIn('This is ');
      expect(note.reveals()).toEqual([]);
    } finally {
      note.destroy();
    }
  });

  it('reveals other marks with their own delimiters', () => {
    const note = setup('<p>a <em>i</em> <code>c</code> <s>s</s> b</p>');
    try {
      note.placeCaretIn('i');
      expect(note.reveals()).toEqual(['*', '*']);
      note.placeCaretIn('c');
      expect(note.reveals()).toEqual(['`', '`']);
      note.placeCaretIn('s');
      expect(note.reveals()).toEqual(['~~', '~~']);
    } finally {
      note.destroy();
    }
  });

  it('shows the raw {{ expression }} of a cell value in the selected textblock only', () => {
    const note = setup('<p>Value <span data-cell-value="total * 2"></span> end</p><p>Other</p>');
    try {
      note.placeCaretIn('Value');
      expect(note.reveals()).toContain('{{ total * 2 }}');

      note.placeCaretIn('Other');
      expect(note.reveals()).toEqual([]);
    } finally {
      note.destroy();
    }
  });

  it('renders every reveal as a non-editable, non-selectable span that swallows clicks', () => {
    const note = setup('<h2>Hello world</h2>');
    try {
      note.placeCaretIn('Hello world');
      const elements = note.revealElements();
      expect(elements.length).toBeGreaterThan(0);
      for (const element of elements) {
        expect(element.getAttribute('contenteditable')).toBe('false');
        expect(element.getAttribute('aria-hidden')).toBe('true');
        element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }
      // A click on the reveal never becomes editor input.
      expect(note.text()).toBe('Hello world');
    } finally {
      note.destroy();
    }
  });

  it('stays completely off while the editor is not editable', () => {
    const note = setup('<h2>Hello world</h2>', { editable: false });
    try {
      note.placeCaretIn('Hello world');
      expect(note.reveals()).toEqual([]);

      note.setEditable(true);
      expect(note.reveals()).toContain('## ');
      note.setEditable(false);
      expect(note.reveals()).toEqual([]);
    } finally {
      note.destroy();
    }
  });

  it('shows nothing while the editor is not focused (an opened note stays clean)', () => {
    const note = setup('<h2>Hello world</h2>', { focus: false });
    try {
      note.placeCaretIn('Hello world');
      expect(note.reveals()).toEqual([]);

      note.setFocused(true);
      expect(note.reveals()).toContain('## ');
      note.setFocused(false);
      expect(note.reveals()).toEqual([]);
    } finally {
      note.destroy();
    }
  });

  it('keeps typing and the document unaffected by the reveal', () => {
    const note = setup('<h2>Hello world</h2><p>This is <strong>bold text</strong> here</p>');
    try {
      note.placeCaretIn('Hello world');
      expect(note.reveals()).toContain('## ');
      note.type('!');
      expect(note.text()).toContain('!');
      // Still revealed while typing inside the heading.
      expect(note.reveals()).toContain('## ');

      note.placeCaretIn('bold text');
      expect(note.reveals()).toEqual(['**', '**']);
      expect(note.text()).toContain('This is bold text here');
    } finally {
      note.destroy();
    }
  });
});
