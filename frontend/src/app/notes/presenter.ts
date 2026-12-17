import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  Injector,
  OnDestroy,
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
import { WorkbookFileService } from '../workbook-file.service';
import { openSpeakerWindow } from './speaker-window';
import type { ExportPage, SlideFormat } from './slide-export';
import { layouts, presentation, themes } from './slides';

@Component({
  selector: 'app-presenter',
  imports: [ProseKitBlockEditorComponent],
  host: { '(window:pagehide)': 'closeSpeaker()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './presenter.html',
  styleUrl: './presenter.scss',
})
export class Presenter implements OnDestroy {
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

  readonly capture = input.required<() => NoteNodeRenderer>();
  private readonly files = inject(WorkbookFileService);
  private readonly injector = inject(Injector);
  private readonly outputPage = viewChild<ElementRef<HTMLElement>>('outputPage');
  protected readonly exporting = signal<ExportPage | null>(null);
  protected readonly progress = signal('');
  protected readonly error = signal('');
  protected readonly speaker = signal<ReturnType<typeof openSpeakerWindow>>(null);
  protected readonly frozen = linkedSignal<string, NoteNodeRenderer | null>({
    source: () => this.cellId(),
    computation: () => null,
  });
  protected readonly activeRenderer = computed(() => this.frozen() ?? this.renderer());
  private job?: AbortController;

  private readonly syncSpeaker = effect(() => {
    const speaker = this.speaker();
    if (!speaker) return;
    const position = this.current();
    const title = (index: number) => {
      const slide = this.slides()[index];
      if (!slide) return '';
      const line = slide.source.split('\n')[0].replace(/^#+\s*/, '');
      // Refresh dynamic headings when a workbook update arrives.
      if (!this.frozen()) {
        this.values();
        this.evaluatedSource();
      }
      return this.activeRenderer().interpolate(line).slice(0, 180) || 'Slide ' + (index + 1);
    };
    speaker.update({
      position,
      count: this.slides().length,
      heading: title(position),
      next: title(position + 1),
      notes: this.slide().notes,
      frozen: !!this.frozen(),
    });
  });

  protected openSpeaker() {
    if (this.speaker()) {
      this.speaker()?.focus();
      return;
    }
    this.error.set('');
    const speaker = openSpeakerWindow(
      (delta) => this.go(this.current() + delta),
      () => this.toggleFreeze(),
      () => this.speaker.set(null),
    );
    if (!speaker) {
      this.error.set('Allow pop-ups to open presenter view.');
      return;
    }
    this.showNotes.set(false);
    this.speaker.set(speaker);
  }

  protected toggleFreeze() {
    this.frozen.set(this.frozen() ? null : this.capture()());
  }

  protected cancelExport() {
    this.job?.abort();
  }

  protected async download(format: SlideFormat) {
    if (this.job) return;
    const job = (this.job = new AbortController());
    const slides = this.slides();
    const theme = this.theme();
    const overrides = this.overrides();
    const renderer = this.frozen() ?? this.capture()();
    const filename = this.cellId().replace(/[^a-zA-Z0-9_-]/g, '-');
    this.progress.set('Preparing slides…');
    this.error.set('');
    let index = 0;
    try {
      const { exportDeck, exportRenderer } = await import('./slide-export');
      const staticRenderer = exportRenderer(renderer);
      const file = await exportDeck(
        format,
        slides.length,
        async (i) => {
          index = i;
          const slide = slides[i];
          this.progress.set('Exporting ' + (i + 1) + ' / ' + slides.length);
          this.exporting.set({
            index: i,
            source: slide.source,
            layout: overrides.get(i) ?? slide.layout,
            theme: slide.background ?? theme,
            columns: slide.columns,
            renderer: staticRenderer,
          });
          await new Promise<void>((resolve, reject) => {
            const abort = () => reject(job.signal.reason);
            job.signal.addEventListener('abort', abort, { once: true });
            afterNextRender(
              () => {
                job.signal.removeEventListener('abort', abort);
                resolve();
              },
              { injector: this.injector },
            );
          });
          job.signal.throwIfAborted();
          return this.outputPage()!.nativeElement;
        },
        job.signal,
      );
      if (!job.signal.aborted)
        this.files.downloadBrowser(file, 'slides-' + filename + '.' + format);
    } catch (error) {
      if (!job.signal.aborted)
        this.error.set(
          'Slide ' +
            (index + 1) +
            ' · ' +
            (error instanceof Error ? error.message : 'Export failed.'),
        );
    } finally {
      this.exporting.set(null);
      this.progress.set('');
      this.job = undefined;
    }
  }

  protected closeSpeaker() {
    this.speaker()?.close();
  }

  ngOnDestroy() {
    this.cancelExport();
    this.closeSpeaker();
  }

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
