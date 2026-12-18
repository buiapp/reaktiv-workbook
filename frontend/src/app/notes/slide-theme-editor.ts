import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AssetStore } from '../asset-store';
import { dataUrlToBlob, imageSources, isEmbeddedImage } from '../image-assets';
import { fonts, parseTheme, type SlideTheme, themeDefaults } from './slide-theme-model';

const libraryKey = 'reaktiv-workbook.slide-themes.v1';
const maxBytes = 16 * 1024 * 1024;

function savedThemes(): SlideTheme[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(libraryKey) ?? '[]');
    return Array.isArray(data) ? data.map(parseTheme).filter((theme) => theme !== undefined) : [];
  } catch {
    return [];
  }
}

function references(theme: SlideTheme) {
  return new Set([theme.logo, theme.backgroundImage].filter((ref) => ref !== undefined));
}

@Component({
  selector: 'app-slide-theme-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './slide-theme-editor.html',
  styleUrl: './slide-theme-editor.scss',
})
export class SlideThemeEditor {
  readonly theme = input<SlideTheme>();
  readonly changed = output<SlideTheme | undefined>();
  private readonly assets = inject(AssetStore);
  private readonly destroy = inject(DestroyRef);
  protected readonly current = computed(() => ({ ...themeDefaults, ...this.theme() }));
  protected readonly saved = signal(savedThemes());
  protected readonly stored = computed(() =>
    this.saved().some((item) => item.name === this.current().name),
  );
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  protected readonly fonts = fonts;
  protected readonly colors = ['background', 'text', 'accent'] as const;
  protected readonly images = [
    { key: 'logo', label: 'Logo' },
    { key: 'backgroundImage', label: 'Backdrop' },
  ] as const;

  protected update(fields: Partial<SlideTheme>) {
    const theme = parseTheme({ ...this.current(), ...fields });
    if (theme) this.apply(theme);
    else this.message.set('Enter a theme name and check the settings.');
  }

  protected apply(theme?: SlideTheme) {
    this.message.set('');
    this.changed.emit(theme);
  }

  protected setColor(key: 'background' | 'text' | 'accent', value: string) {
    this.update({ [key]: value });
  }

  protected clearImage(key: 'backgroundImage' | 'logo') {
    this.update({ [key]: undefined });
  }

  protected recolor(index: number, color: string) {
    const palette = [...this.current().palette];
    palette[index] = color;
    this.update({ palette });
  }

  protected store(remove = false) {
    const theme = this.current();
    const library = this.saved().filter((item) => item.name !== theme.name);
    if (!remove) library.unshift(theme);
    try {
      localStorage.setItem(libraryKey, JSON.stringify(library));
      this.saved.set(library);
      this.message.set(remove ? 'Removed from this browser.' : 'Saved in this browser.');
    } catch {
      this.message.set('Browser storage unavailable. Export the theme instead.');
    }
  }

  protected async read(input: HTMLInputElement, key?: 'logo' | 'backgroundImage') {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.busy.set(true);
    const original = this.theme();
    try {
      if (key) {
        const ref = await this.assets.add(file);
        if (!this.destroy.destroyed && original === this.theme()) this.update({ [key]: ref });
        return;
      }
      if (file.size > maxBytes) throw new Error('Theme files are limited to 16 MB.');
      const data = JSON.parse(await file.text());
      const theme = parseTheme(data);
      if (!theme) throw new Error('Invalid theme settings.');
      const images = new Map<string, Blob>();
      for (const ref of references(theme)) {
        const url = data.images?.[ref];
        if (typeof url !== 'string' || !isEmbeddedImage(url))
          throw new Error('Missing theme image.');
        images.set(ref, dataUrlToBlob(url));
      }
      if (images.size) await this.assets.importFiles(images);
      if (!this.destroy.destroyed && original === this.theme()) this.apply(theme);
    } catch (error) {
      this.message.set(error instanceof Error ? error.message : 'Could not load file.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async download() {
    this.busy.set(true);
    try {
      const theme = this.current();
      const images: Record<string, string> = {};
      for (const ref of references(theme)) {
        const [url] = imageSources(await this.assets.inline(`![](${ref})`));
        if (!isEmbeddedImage(url))
          throw new Error('Restore missing theme images before exporting.');
        images[ref] = url;
      }
      const file = new Blob([JSON.stringify({ ...theme, images }, null, 2)], {
        type: 'application/json',
      });
      if (file.size > maxBytes)
        throw new Error('Choose smaller images to export a theme under 16 MB.');
      const link = document.createElement('a');
      link.download = theme.name + '.theme.json';
      link.href = URL.createObjectURL(file);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      this.message.set('');
    } catch (error) {
      this.message.set(error instanceof Error ? error.message : 'Could not export theme.');
    } finally {
      this.busy.set(false);
    }
  }
}
