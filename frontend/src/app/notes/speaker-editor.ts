import {
  createEditor,
  defineBaseCommands,
  defineBaseKeymap,
  defineDocChangeHandler,
  defineHistory,
  defineNodeSpec,
  union,
} from 'prosekit/core';
import { defineDoc } from 'prosekit/extensions/doc';
import { defineParagraph } from 'prosekit/extensions/paragraph';
import { defineText } from 'prosekit/extensions/text';
import { defineHeading } from 'prosekit/extensions/heading';
import { defineBold } from 'prosekit/extensions/bold';
import { defineItalic } from 'prosekit/extensions/italic';
import { defineStrike } from 'prosekit/extensions/strike';
import { defineHardBreak } from 'prosekit/extensions/hard-break';
import { defineHorizontalRule } from 'prosekit/extensions/horizontal-rule';
import { defineList } from 'prosekit/extensions/list';
import { defineBlockquote } from 'prosekit/extensions/blockquote';
import { defineCode } from 'prosekit/extensions/code';
import { defineCodeBlock } from 'prosekit/extensions/code-block';
import { defineTable } from 'prosekit/extensions/table';
import { definePlaceholder } from 'prosekit/extensions/placeholder';
import rehypeParse from 'rehype-parse';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';
import { speakerContent } from './speaker-markdown';

const writer = unified()
  .use(rehypeParse, { fragment: true })
  .use(rehypeRemark, {
    handlers: {
      span: (state, node) =>
        typeof node.properties['dataCue'] === 'string'
          ? { type: 'html', value: node.properties['dataCue'] }
          : state.all(node),
    },
  })
  .use(remarkGfm)
  .use(remarkStringify, { bullet: '-', fences: true, listItemIndent: 'one' });

function content(notes: string) {
  const root = document.createElement('div');
  root.append(speakerContent(notes));
  return root;
}

export function mountSpeakerEditor(
  host: HTMLElement,
  notes: string,
  change: (value: string) => void,
) {
  let loading = false;
  const extension = union(
    defineDoc(),
    defineText(),
    defineParagraph(),
    defineHeading(),
    defineList(),
    defineBlockquote(),
    defineCodeBlock(),
    defineHardBreak(),
    defineHorizontalRule(),
    defineTable(),
    defineBold(),
    defineItalic(),
    defineStrike(),
    defineCode(),
    defineNodeSpec({
      name: 'cueReference',
      group: 'inline',
      inline: true,
      atom: true,
      attrs: { raw: {}, label: {} },
      parseDOM: [
        {
          tag: 'span[data-cue]',
          getAttrs: (el) => ({ raw: el.dataset['cue'], label: el.textContent }),
        },
      ],
      toDOM: (node) => ['span', { 'data-cue': node.attrs['raw'] }, node.attrs['label']],
    }),
    defineBaseCommands(),
    defineBaseKeymap(),
    defineHistory(),
    definePlaceholder({ placeholder: 'Add a talking point or a reminder…' }),
    defineDocChangeHandler(() => {
      if (!loading) change(String(writer.processSync(editor.getDocHTML())).trimEnd());
    }),
  );
  const editor = createEditor({ extension, defaultContent: content(notes) });
  editor.mount(host);
  editor.view.setProps({
    attributes: { role: 'textbox', 'aria-label': 'Slide speaker notes', 'aria-multiline': 'true' },
    handleDOMEvents: {
      paste: (view, event) => {
        event.preventDefault();
        const text = event.clipboardData?.getData('text/plain');
        if (text) view.pasteText(text);
        return true;
      },
      drop: (_, event) => {
        event.preventDefault();
        return true;
      },
    },
  });
  const commands = {
    bold: () => editor.commands.toggleBold(),
    italic: () => editor.commands.toggleItalic(),
    heading: () => editor.commands.toggleHeading({ level: 2 }),
    bullets: () => editor.commands.toggleList({ kind: 'bullet' }),
    numbers: () => editor.commands.toggleList({ kind: 'ordered' }),
    code: () => editor.commands.toggleCode(),
  };
  return {
    load(value: string) {
      loading = true;
      try {
        editor.setContent(content(value));
      } finally {
        loading = false;
      }
    },
    format(command: keyof typeof commands) {
      commands[command]();
      editor.focus();
    },
    destroy: () => editor.unmount(),
  };
}
