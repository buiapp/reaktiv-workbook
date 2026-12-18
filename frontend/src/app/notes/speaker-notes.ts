import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { PythonEditorComponent } from '../python-editor.component';
import { speakerContent } from './speaker-markdown';
import type { mountSpeakerEditor } from './speaker-editor';

@Component({
  selector: 'app-speaker-cues',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  styleUrl: './speaker-notes.scss',
  host: { class: 'cue-body' },
})
export class SpeakerCues {
  readonly notes = input.required<string>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  constructor() {
    effect(() => this.host.nativeElement.replaceChildren(speakerContent(this.notes())));
  }
}

@Component({
  selector: 'app-speaker-notes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PythonEditorComponent, SpeakerCues],
  styleUrl: './speaker-notes.scss',
  template: `
    <details open>
      <summary>Speaker notes <span>Private</span></summary>
      @for (key of [documentKey()]; track key) {
        <div class="tools" role="group" aria-label="Speaker note formatting">
          @if (!source() && !readOnly()) {
            @for (tool of tools; track tool.command) {
              <button
                type="button"
                [disabled]="!editor()"
                [title]="tool.label"
                [attr.aria-label]="tool.label"
                [class]="tool.command"
                (mousedown)="$event.preventDefault()"
                (click)="editor()?.format(tool.command)"
              >
                {{ tool.icon }}
              </button>
            }
          }
          <button
            type="button"
            class="mode"
            [attr.aria-pressed]="source()"
            (click)="source.set(!source())"
          >
            Markdown
          </button>
        </div>
        @if (source()) {
          <app-python-editor
            language="markdown"
            ariaLabel="Slide speaker notes"
            [resizable]="false"
            [readOnly]="readOnly()"
            [value]="notes()"
            (valueChange)="write($event)"
          />
        } @else if (readOnly()) {
          <app-speaker-cues [notes]="notes() || 'No speaker notes for this slide.'" />
        } @else {
          <div class="cue-body editor" #mount></div>
        }
      }
    </details>
  `,
})
export class SpeakerNotes {
  readonly notes = input.required<string>();
  readonly readOnly = input(false);
  readonly documentKey = input.required<string>();
  readonly notesChange = output<string>();
  protected readonly source = signal(false);
  protected readonly tools = [
    { command: 'bold', label: 'Bold', icon: 'B' },
    { command: 'italic', label: 'Italic', icon: 'I' },
    { command: 'heading', label: 'Heading', icon: 'H2' },
    { command: 'bullets', label: 'Bulleted list', icon: '• ≡' },
    { command: 'numbers', label: 'Numbered list', icon: '1 ≡' },
    { command: 'code', label: 'Inline code', icon: '<>' },
  ] as const;
  private readonly mount = viewChild<ElementRef<HTMLElement>>('mount');
  protected readonly editor = signal<ReturnType<typeof mountSpeakerEditor> | null>(null);
  private lastValue = '';

  constructor() {
    effect((cleanup) => {
      const host = this.mount();
      if (!host) return;
      let active = true;
      import('./speaker-editor')
        .then(({ mountSpeakerEditor }) => {
          if (!active) return;
          this.lastValue = this.notes();
          this.editor.set(
            mountSpeakerEditor(host.nativeElement, this.lastValue, (value) => this.write(value)),
          );
        })
        .catch(() => {
          if (active) this.source.set(true);
        });
      cleanup(() => {
        active = false;
        untracked(this.editor)?.destroy();
        this.editor.set(null);
      });
    });
    effect(() => {
      const editor = this.editor();
      const value = this.notes();
      if (editor && value !== this.lastValue) {
        this.lastValue = value;
        editor.load(value);
      }
    });
  }

  protected write(value: string) {
    if (this.readOnly()) return;
    this.lastValue = value;
    this.notesChange.emit(value);
  }
}
