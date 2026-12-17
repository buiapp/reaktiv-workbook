import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { MarkdownInterpolationValue } from '../markdown-cell-editor.component';
import type { NoteNodeRenderer } from '../note-live-views';
import { ProseKitBlockEditorComponent } from '../prosekit-block-editor.component';
import { layouts, presentation, themes } from './slides';

@Component({
  selector: 'app-presenter',
  imports: [ProseKitBlockEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './presenter.html',
  styleUrl: './presenter.scss',
})
export class Presenter {
  readonly startIndex = input(0);
  readonly source = input.required<string>();
  readonly cellId = input.required<string>();
  readonly values = input.required<MarkdownInterpolationValue[]>();
  readonly evaluatedSource = input.required<string>();
  readonly renderer = input.required<NoteNodeRenderer>();
  readonly interactive = input.required<boolean>();
  readonly widgetActivity = input.required<string>();
  readonly exited = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly deck = computed(() => presentation(this.source()));
  protected readonly slides = computed(() => this.deck().slides);
  protected readonly index = linkedSignal({
    source: () => this.cellId(),
    computation: () => this.startIndex(),
  });
  protected readonly current = computed(() => Math.min(this.index(), this.slides().length - 1));
  protected readonly slide = computed(() => this.slides()[this.current()]);
  protected readonly themes = themes;
  protected readonly layouts = layouts;
  protected readonly theme = linkedSignal(() => this.deck().theme);
  protected readonly overrides = linkedSignal({
    source: this.deck,
    computation: () => new Map<number, string>(),
  });
  protected readonly layout = computed(
    () => this.overrides().get(this.current()) ?? this.slide().layout,
  );
  protected readonly showNotes = linkedSignal({ source: this.slide, computation: () => false });
  protected readonly fullscreen = signal(false);
  protected readonly canFullscreen = document.fullscreenEnabled;

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal();
      this.stage().nativeElement.focus();
    });
  }

  protected chooseLayout(value: string) {
    this.overrides.update((old) => new Map(old).set(this.current(), value));
  }

  protected go(index: number) {
    if (index < 0 || index >= this.slides().length || index === this.current()) return;
    this.index.set(index);
    this.stage().nativeElement.focus();
  }

  protected key(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (
      target.closest(
        'input,textarea,select,button,a,[role=slider],[contenteditable=true],.cell-value-node,.sheet-widget-node',
      )
    )
      return;
    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown':
      case ' ':
        this.go(this.current() + 1);
        break;
      case 'ArrowLeft':
      case 'PageUp':
        this.go(this.current() - 1);
        break;
      case 'Home':
        this.go(0);
        break;
      case 'End':
        this.go(this.slides().length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected async toggleFullscreen() {
    const stage = this.stage().nativeElement;
    try {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch {
      // Browser policy can disallow fullscreen. The modal still fills the viewport.
      stage.focus();
    }
  }

  protected updateFullscreen() {
    this.fullscreen.set(document.fullscreenElement === this.stage().nativeElement);
    this.stage().nativeElement.focus();
  }

  protected async close() {
    if (this.fullscreen()) await this.toggleFullscreen();
    this.dialog().nativeElement.close();
  }
}
