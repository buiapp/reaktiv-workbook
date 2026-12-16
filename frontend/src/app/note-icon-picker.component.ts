import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, input, output, signal } from '@angular/core';
import { splitNoteIcon } from './note-tree';

/** A short, curated choice; any other emoji can be pasted or typed into the field. */
const GROUPS: readonly { name: string; icons: readonly string[] }[] = [
  { name: 'Work', icons: ['📄', '📝', '📌', '📎', '📁', '🗂️', '📊', '📈', '📉', '🧮', '🗓️', '⏰', '✅', '☑️', '🔖', '🏷️'] },
  { name: 'Things', icons: ['💡', '🔧', '⚙️', '🧪', '🔬', '💻', '🖥️', '📡', '🔌', '🔋', '🚚', '🚛', '🏭', '🏗️', '🏠', '🏡'] },
  { name: 'Money and people', icons: ['💰', '💶', '💳', '🧾', '👋', '👥', '🤝', '🎓', '📚', '🧭', '🗺️', '🌍', '✈️', '🛒', '🍽️', '☕'] },
  { name: 'Nature and symbols', icons: ['🌱', '🌳', '🌊', '☀️', '⚡', '🔥', '❄️', '⭐', '❤️', '🎯', '🚀', '🧩', '🔒', '⚠️', '❓', '🎉'] },
];

/** Picks the emoji shown for a note in the notes list (its title's leading emoji). */
@Component({
  selector: 'app-note-icon-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker" role="dialog" aria-label="Note icon" (keydown.escape)="$event.stopPropagation(); closed.emit()">
      @for (group of groups; track group.name) {
        <h3>{{ group.name }}</h3>
        <div class="grid" role="group" [attr.aria-label]="group.name">
          @for (icon of group.icons; track icon) {
            <button type="button" [class.current]="icon === current()" [attr.aria-label]="'Use ' + icon" (click)="picked.emit(icon)">{{ icon }}</button>
          }
        </div>
      }
      <form class="custom" (submit)="$event.preventDefault(); submitCustom(custom.value)">
        <input #custom type="text" aria-label="Any emoji" placeholder="Or paste any emoji" maxlength="16" (input)="invalid.set(false)" />
        <button type="submit">Use</button>
      </form>
      @if (invalid()) { <p class="hint" role="alert">Enter one emoji, like 🚛.</p> }
      <div class="footer">
        <button type="button" [disabled]="!current()" (click)="picked.emit('')">Remove icon</button>
        <button type="button" (click)="closed.emit()">Cancel</button>
      </div>
    </div>
  `,
  styles: `
    /* Placed by appKeepInView at the note menu's position. */
    :host { position: fixed; z-index: 60; display: block; }
    .picker { width: 264px; max-height: min(420px, calc(100vh - 24px)); overflow: auto; padding: 10px; box-sizing: border-box;
      border: 1px solid var(--line, light-dark(#e3e2dc, #33332f)); border-radius: 10px;
      background: var(--paper, light-dark(#fdfdfb, #161614)); color: var(--ink, light-dark(#1d1d1b, #e7e7e2));
      box-shadow: 0 12px 30px rgb(30 35 28 / 18%); font-size: 12px; }
    h3 { margin: 6px 2px 4px; color: var(--muted, light-dark(#7a7a73, #8f8f88)); font-size: 10px; font-weight: 650;
      text-transform: uppercase; letter-spacing: .04em; }
    .grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px; }
    .grid button { display: grid; place-items: center; height: 28px; padding: 0; border: 0; border-radius: 6px;
      background: transparent; font-size: 17px; cursor: pointer; }
    .grid button:hover, .grid button:focus-visible { background: var(--panel, light-dark(#f6f5f1, #22221f)); }
    .grid button.current { box-shadow: inset 0 0 0 1px var(--purple, light-dark(#7157d9, #8975f2)); }
    .custom { display: flex; gap: 6px; margin-top: 10px; }
    .custom input { flex: 1; min-width: 0; padding: 5px 7px; border: 1px solid var(--line, light-dark(#e3e2dc, #33332f));
      border-radius: 6px; background: transparent; color: inherit; font: inherit; }
    button { font: inherit; color: inherit; }
    .custom button, .footer button { padding: 5px 9px; border: 1px solid var(--line, light-dark(#e3e2dc, #33332f));
      border-radius: 6px; background: transparent; cursor: pointer; }
    .footer { display: flex; justify-content: space-between; margin-top: 10px; }
    .footer button:disabled { opacity: .45; cursor: default; }
    .hint { margin: 6px 2px 0; color: var(--danger, light-dark(#b3261e, #f2b8b5)); font-size: 11px; }
  `,
})
export class NoteIconPickerComponent implements AfterViewInit {
  readonly current = input('');
  /** The chosen emoji, or '' to remove the icon. */
  readonly picked = output<string>();
  readonly closed = output<void>();
  protected readonly groups = GROUPS;
  protected readonly invalid = signal(false);

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    const target = this.host.nativeElement.querySelector<HTMLElement>('.grid button.current') ?? this.host.nativeElement.querySelector<HTMLElement>('.grid button');
    target?.focus();
  }

  protected submitCustom(value: string): void {
    const text = value.trim();
    // Exactly one emoji: what the notes list would read back as the title's icon.
    const {icon, title} = splitNoteIcon(`${text} x`);
    if (!icon || title !== 'x') { this.invalid.set(true); return; }
    this.picked.emit(icon);
  }
}
