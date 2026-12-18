import { SlideThemeEditor, SlideThemeStyle, type SlideTheme } from './slide-theme';
import { reactiveModes, effects, triggers, transitions, easings, type Cue } from './slide-motion';
import {
  afterRenderEffect,
  ElementRef,
  viewChild,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import type { MarkdownInterpolationValue } from '../markdown-cell-editor.component';
import type { NoteNodeRenderer } from '../note-live-views';
import type { NoteLinkTarget } from '../note-links';
import { ProseKitBlockEditorComponent } from '../prosekit-block-editor.component';
import { SpeakerNotes } from './speaker-notes';
import { UiIconComponent } from '../ui-icon.component';
import { KeepInViewDirective } from '../keep-in-view';
import {
  columns,
  slideBlocks,
  deckMarkdown,
  editableDeck,
  layouts,
  themes,
  type Slide,
  type Deck,
} from './slides';

@Component({
  selector: 'app-slide-designer',
  imports: [
    SlideThemeEditor,
    SlideThemeStyle,
    ProseKitBlockEditorComponent,
    SpeakerNotes,
    UiIconComponent,
    KeepInViewDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './slide-designer.html',
  styleUrl: './slide-designer.scss',
})
export class SlideDesigner {
  readonly source = input.required<string>();
  readonly cellId = input.required<string>();
  readonly renderer = input.required<NoteNodeRenderer>();
  readonly values = input.required<MarkdownInterpolationValue[]>();
  readonly evaluatedSource = input.required<string>();
  readonly noteLinks = input.required<NoteLinkTarget[]>();
  readonly widgetActivity = input.required<string>();
  readonly readOnly = input.required<boolean>();
  readonly sourceChange = output<string>();
  readonly present = output<number>();
  protected readonly layouts = layouts;
  protected readonly themes = themes;
  protected readonly ratios = columns;
  protected readonly deck = computed(() => editableDeck(this.source()));
  protected readonly slides = computed(() => this.deck().slides);
  private readonly selected = signal(0);
  protected readonly index = computed(() => Math.min(this.selected(), this.slides().length - 1));
  protected readonly current = computed(() => this.slides()[this.index()]);
  protected readonly deleting = signal(false);
  protected readonly dragging = signal<number | null>(null);
  protected readonly target = signal<number | null>(null);
  // A replaced slide at the same position needs a fresh editor and undo history.
  protected readonly revision = signal(0);
  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail');

  constructor() {
    afterRenderEffect(() => this.menuBox()?.nativeElement.focus({ preventScroll: true }));
    afterRenderEffect(() => {
      const rail = this.rail().nativeElement;
      const item = rail.children.item(this.index());
      if (!item) return;
      const parent = rail.getBoundingClientRect();
      const child = item.getBoundingClientRect();
      if (child.bottom > parent.bottom) rail.scrollTop += child.bottom - parent.bottom + 3;
      else if (child.top < parent.top) rail.scrollTop += child.top - parent.top - 3;
      if (child.right > parent.right) rail.scrollLeft += child.right - parent.right + 3;
      else if (child.left < parent.left) rail.scrollLeft += child.left - parent.left - 3;
    });
  }

  // Text previews avoid mounting duplicate live widgets, charts and editors.
  protected readonly thumbnails = computed(() => {
    const values = new Map(this.values().map((value) => [value.reference, value]));
    const preview = (text: string) =>
      text
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/^(?:#+\s*)|\*\*/g, '')
        .replace(/\{\{(.*?)\}\}/g, (_, expr: string) => {
          const name = expr.trim();
          const value = values.get(name);
          return (value?.richOutput ? '▧ ' + name : (value?.display ?? name)).slice(0, 60);
        })
        .slice(0, 90);
    return this.slides().map((slide) => {
      const lines = slide.source.split(/\n\s*\n/).filter(Boolean);
      return {
        title: preview(lines[0] ?? 'Empty slide'),
        blocks: lines.slice(1, 5).map(preview),
        layout: slide.layout,
        theme: slide.background ?? this.deck().theme,
      };
    });
  });

  protected select(index: number) {
    this.deleting.set(false);
    this.applied.set(false);
    this.menu.set(null);
    this.selected.set(index);
  }
  protected change(patch: Partial<Slide>) {
    this.applied.set(false);
    const slides = this.slides().slice();
    slides[this.index()] = { ...this.current(), ...patch };
    this.write({ ...this.deck(), slides });
  }
  protected readonly panel = signal<'theme' | 'layout' | 'motion' | null>(null);
  protected readonly applied = signal(false);
  protected readonly menu = signal<{ x: number; y: number } | null>(null);
  private readonly menuBox = viewChild<ElementRef<HTMLElement>>('menuBox');
  private menuOrigin?: HTMLElement;
  protected readonly reactiveModes = reactiveModes;
  protected readonly modeLabels = {
    off: 'Off',
    auto: 'Automatic',
    count: 'Count up',
    highlight: 'Highlight',
    direction: 'Rise / fall',
    fade: 'Fade',
  };
  protected readonly modeHints = {
    off: 'Show new results immediately.',
    auto: 'Count numbers, show rises and falls, fade text and animate compatible charts.',
    count: 'Roll from the previous number to the new result.',
    highlight: 'Briefly emphasize changed values.',
    direction: 'Show increases and decreases in different colors.',
    fade: 'Fade in updated text and numbers.',
  };
  protected openMenu(event: MouseEvent, index: number) {
    event.preventDefault();
    this.select(index);
    this.menuOrigin = event.currentTarget as HTMLElement;
    const rect = this.menuOrigin.getBoundingClientRect();
    this.menu.set(
      event.type === 'contextmenu' && (event.clientX || event.clientY)
        ? { x: event.clientX, y: event.clientY }
        : { x: rect.left, y: rect.bottom + 4 },
    );
  }
  protected leaveMenu(event: FocusEvent) {
    if (
      event.relatedTarget instanceof Node &&
      !(event.currentTarget as HTMLElement).contains(event.relatedTarget)
    )
      this.menu.set(null);
  }
  protected closeMenu() {
    this.menu.set(null);
    this.deleting.set(false);
    this.menuOrigin?.focus({ preventScroll: true });
  }
  protected applyMotion() {
    this.applied.set(true);
    const { transition, duration, easing, reactive } = this.current();
    this.write({
      ...this.deck(),
      slides: this.slides().map((slide) => ({ ...slide, transition, duration, easing, reactive })),
    });
  }
  protected readonly transitions = transitions;
  protected readonly effects = effects;
  protected readonly triggers = triggers;
  protected readonly easings = easings;
  protected readonly blocks = computed(() => slideBlocks(this.current().source));
  protected readonly custom = computed(() =>
    this.deck().theme === 'custom' ? this.deck().custom : undefined,
  );
  protected readonly cues = computed(() => this.current().animations ?? []);
  protected readonly available = computed(() =>
    this.blocks()
      .map((_, i) => i + 1)
      .filter((n) => !this.cues().some((c) => c.block === n)),
  );

  protected editTheme(custom: SlideTheme | undefined) {
    this.write({ ...this.deck(), custom, theme: custom ? 'custom' : 'paper' });
  }
  protected addCue(block: number) {
    if (!this.available().includes(block)) return;
    this.change({ animations: [...this.cues(), { block, effect: 'fade-in', trigger: 'click' }] });
  }
  protected updateCue(i: number, patch?: Partial<Cue>, delta = 0) {
    const animations = this.cues().slice();
    const [cue] = animations.splice(i, 1);
    if (patch) animations.splice(i + delta, 0, { ...cue, ...patch });
    this.change({ animations });
  }
  protected setTheme(theme: Deck['theme']) {
    this.write({ ...this.deck(), theme });
  }
  private write(deck: Deck) {
    if (!this.readOnly()) this.sourceChange.emit(deckMarkdown(deck));
  }
  private replace(slides: Slide[], index: number) {
    this.revision.update((n) => n + 1);
    this.select(index);
    this.write({ ...this.deck(), slides });
  }
  protected add(duplicate = false) {
    const slides = this.slides().slice();
    const index = this.index() + 1;
    slides.splice(
      index,
      0,
      duplicate ? { ...this.current() } : { source: '## New slide', layout: 'default', notes: '' },
    );
    this.replace(slides, index);
  }
  protected remove() {
    if (this.slides().length === 1) return;
    const slides = this.slides().slice();
    slides.splice(this.index(), 1);
    this.replace(slides, Math.min(this.index(), slides.length - 1));
  }
  protected move(from: number, to: number) {
    if (from === to || to < 0 || to >= this.slides().length) return;
    const slides = this.slides().slice();
    slides.splice(to, 0, slides.splice(from, 1)[0]);
    this.replace(slides, to);
  }
  protected drag(event: DragEvent, index: number) {
    if (!event.dataTransfer) return;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-workbook-slide', String(index));
    this.dragging.set(index);
  }
  protected over(event: DragEvent, index: number) {
    if (this.dragging() === null) return;
    event.preventDefault();
    this.target.set(index);
  }
  protected drop(event: DragEvent, index: number) {
    const from = this.dragging();
    if (from === null) return;
    event.preventDefault();
    event.stopPropagation();
    this.endDrag();
    this.move(from, index);
  }
  protected endDrag() {
    this.dragging.set(null);
    this.target.set(null);
  }
}
