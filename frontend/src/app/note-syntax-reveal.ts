/**
 * Obsidian/Typora-style live preview for the note editor: raw Markdown syntax is
 * revealed only where the caret or selection is, and hidden everywhere else.
 *
 * - A heading under the selection shows its `#` marks as a prefix widget.
 * - A bold/italic/strike/code mark the selection touches shows its delimiters
 *   (`**`, `*`, `~~`, `` ` ``) at both ends of the run.
 * - A `cellValue` (`{{ expression }}`) in the selected textblock shows its raw text
 *   beside the rendered value.
 *
 * All reveal widgets are `contenteditable="false"` and ignore events, so typing and
 * input rules never touch them. The plugin is lazy (loaded by
 * prosekit-block-editor.component.ts with the other editor extensions) and computes
 * decorations from state only when the doc or the selection changes, walking just the
 * textblocks around the selection — never the whole document.
 */
import { definePlugin, type Extension } from 'prosekit/core';
import type { Node as ProseMirrorNode, ResolvedPos } from 'prosekit/pm/model';
import { Plugin, PluginKey, type EditorState } from 'prosekit/pm/state';
import { Decoration, DecorationSet, type EditorView } from 'prosekit/pm/view';

/** Plugin key, also used to force a recompute when the editor's editability changes. */
export const NOTE_SYNTAX_REVEAL_KEY = new PluginKey<DecorationSet>('noteSyntaxReveal');

/** The ProseKit marks that have Markdown delimiters worth revealing. */
const MARK_DELIMITERS: ReadonlyArray<readonly [string, string]> = [
  ['bold', '**'],
  ['italic', '*'],
  ['strike', '~~'],
  ['code', '`'],
];

export interface NoteSyntaxRevealOptions {
  /** Checked on every recompute; the reveal is off entirely while it returns false. */
  isEditable: () => boolean;
}

/** The live-preview extension; add it to the editor's extension union. */
export function defineNoteSyntaxReveal(options: NoteSyntaxRevealOptions): Extension {
  // The caret reveal only shows while the user is editing: a freshly opened note keeps
  // its initial (unfocused) selection at the start without exposing any raw syntax.
  let focused = false;
  const setFocused = (view: EditorView, value: boolean): false => {
    if (focused !== value) {
      focused = value;
      view.dispatch(view.state.tr.setMeta(NOTE_SYNTAX_REVEAL_KEY, { focus: value }));
    }
    return false;
  };
  return definePlugin(
    new Plugin<DecorationSet>({
      key: NOTE_SYNTAX_REVEAL_KEY,
      state: {
        init: (_config, state) => revealDecorations(state, focused, options.isEditable),
        apply(transaction, previous, _old, state) {
          if (
            !transaction.docChanged &&
            !transaction.selectionSet &&
            !transaction.getMeta(NOTE_SYNTAX_REVEAL_KEY)
          ) {
            return previous;
          }
          return revealDecorations(state, focused, options.isEditable);
        },
      },
      props: {
        decorations: (state) => NOTE_SYNTAX_REVEAL_KEY.getState(state) ?? DecorationSet.empty,
        handleDOMEvents: {
          focus: (view) => setFocused(view, true),
          blur: (view) => setFocused(view, false),
        },
      },
    }),
  );
}

/**
 * Recompute the reveal after a change the plugin cannot see on its own (editability
 * toggling without a transaction). Cheap: the transaction has no steps.
 */
export function refreshNoteSyntaxReveal(view: EditorView): void {
  view.dispatch(view.state.tr.setMeta(NOTE_SYNTAX_REVEAL_KEY, { refresh: true }));
}

interface TextblockTarget {
  node: ProseMirrorNode;
  /** Position directly before the block node; its content starts one after. */
  start: number;
}

function revealDecorations(state: EditorState, focused: boolean, isEditable: () => boolean): DecorationSet {
  if (!focused || !isEditable()) return DecorationSet.empty;
  const { selection } = state;
  const widgets: Decoration[] = [];

  // Only the textblocks holding the selection's ends: a note can be long.
  const targets: TextblockTarget[] = [];
  const addTarget = ($pos: ResolvedPos): void => {
    if ($pos.depth === 0) return;
    const node = $pos.node($pos.depth);
    const start = $pos.before($pos.depth);
    if (node.isTextblock && !targets.some((target) => target.start === start)) {
      targets.push({ node, start });
    }
  };
  addTarget(selection.$from);
  addTarget(selection.$to);

  const cellValueType = state.schema.nodes['cellValue'];
  for (const { node, start } of targets) {
    const contentStart = start + 1;

    if (node.type.name === 'heading') {
      const level = Math.max(1, Number(node.attrs['level'] ?? 1));
      widgets.push(revealWidget(contentStart, '#'.repeat(level) + ' ', -1));
    }

    // Maximal runs of each revealable mark inside this textblock.
    const running = new Map<string, { from: number; to: number }>();
    const runs: Array<{ name: string; from: number; to: number }> = [];
    node.forEach((child, offset) => {
      const from = contentStart + offset;
      const to = from + child.nodeSize;
      for (const [name, delimiter] of MARK_DELIMITERS) {
        const marked = child.marks.some((mark) => mark.type.name === name);
        const active = running.get(name);
        if (marked) {
          if (active !== undefined && active.to === from) active.to = to;
          else running.set(name, { from, to });
        } else if (active !== undefined) {
          runs.push({ name, from: active.from, to: active.to });
          running.delete(name);
        }
      }
      // The live value shows its raw `{{ expression }}` text beside the chip.
      if (cellValueType !== undefined && child.type === cellValueType) {
        const expression = String(child.attrs['expression'] ?? '').trim();
        if (expression !== '') {
          widgets.push(revealWidget(to, `{{ ${expression} }}`, 1));
        }
      }
    });
    for (const [name, active] of running) {
      runs.push({ name, from: active.from, to: active.to });
    }

    const { from, to } = selection;
    for (const run of runs) {
      const intersects = from === to ? run.from <= from && to <= run.to : run.from < to && run.to > from;
      if (!intersects) continue;
      const delimiter = MARK_DELIMITERS.find(([name]) => name === run.name)?.[1] ?? '';
      widgets.push(revealWidget(run.from, delimiter, -1), revealWidget(run.to, delimiter, 1));
    }
  }
  return DecorationSet.create(state.doc, widgets);
}

/** One non-editable, click-through reveal span. */
function revealWidget(pos: number, text: string, side: number): Decoration {
  return Decoration.widget(
    pos,
    () => {
      const element = document.createElement('span');
      element.className = 'note-syntax-reveal';
      element.setAttribute('contenteditable', 'false');
      element.setAttribute('spellcheck', 'false');
      element.setAttribute('aria-hidden', 'true');
      element.textContent = text;
      return element;
    },
    // Events on the reveal never reach the editor: it is decoration, not content.
    { side, stopEvent: () => true },
  );
}
