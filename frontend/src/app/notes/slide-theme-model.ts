import {
  afterRenderEffect,
  computed,
  Directive,
  ElementRef,
  inject,
  input,
  Renderer2,
} from '@angular/core';
import { AssetStore } from '../asset-store';
import { assetName } from '../image-assets';

export const fonts = [
  'system-ui',
  'Georgia',
  'Arial',
  'Verdana',
  'Trebuchet MS',
  'monospace',
] as const;
type Font = (typeof fonts)[number];

export interface SlideTheme {
  name: string;
  aspect?: '16:9' | '4:3';
  headingFont?: Font;
  bodyFont?: Font;
  scale?: number;
  padding?: number;
  text?: string;
  accent?: string;
  background?: string;
  gradient?: string;
  angle?: number;
  palette?: string[];
  footer?: string;
  logo?: string;
  backgroundImage?: string;
}

export const themeDefaults = {
  name: 'My theme',
  aspect: '16:9',
  headingFont: 'Georgia',
  bodyFont: 'system-ui',
  scale: 100,
  padding: 6,
  text: '#202536',
  accent: '#5240aa',
  background: '#faf9f5',
  angle: 135,
  palette: ['#5240aa', '#00897b', '#e87945', '#d34075', '#3671c5'],
} satisfies SlideTheme;

function color(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
}

// Workbook metadata and imported JSON are untrusted. Only copy supported properties.
// In particular, CSS and URLs never come directly from the file.
export function parseTheme(value: unknown): SlideTheme | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const raw = value as Record<string, unknown>;
  const name = raw['name'];
  if (typeof name !== 'string' || !name.trim() || name.length > 64 || /[\r\n]/.test(name)) return;
  const theme: SlideTheme = { name: name.trim() };
  const aspect = raw['aspect'];
  if (aspect !== undefined) {
    if (aspect !== '16:9' && aspect !== '4:3') return;
    theme.aspect = aspect;
  }
  for (const key of ['headingFont', 'bodyFont'] as const) {
    if (raw[key] === undefined) continue;
    const font = fonts.find((option) => option === raw[key]);
    if (!font) return;
    theme[key] = font;
  }
  for (const key of ['text', 'accent', 'background', 'gradient'] as const) {
    const field = raw[key];
    if (field === undefined) continue;
    if (!color(field)) return;
    theme[key] = field;
  }
  for (const [key, min, max] of [
    ['scale', 70, 150],
    ['padding', 0, 15],
    ['angle', 0, 360],
  ] as const) {
    const field = raw[key];
    if (field === undefined) continue;
    if (typeof field !== 'number' || !Number.isInteger(field) || field < min || field > max) return;
    theme[key] = field;
  }
  for (const key of ['logo', 'backgroundImage'] as const) {
    const field = raw[key];
    if (field === undefined) continue;
    if (typeof field !== 'string' || !assetName(field)) return;
    theme[key] = field;
  }
  const palette = raw['palette'];
  if (palette !== undefined) {
    if (!Array.isArray(palette) || !palette.length || palette.length > 12 || !palette.every(color))
      return;
    theme.palette = [...palette];
  }
  const footer = raw['footer'];
  if (footer !== undefined) {
    if (typeof footer !== 'string' || footer.length > 120 || /[\r\n]/.test(footer)) return;
    theme.footer = footer;
  }
  return theme;
}

@Directive({
  selector: '[slideTheme]',
  host: {
    '[attr.data-slide-palette]': 'active()?.palette?.join(",")',
    '[style.aspect-ratio]': 'active()?.aspect?.replace(":", "/")',
    '[style.color]': 'active()?.text',
    '[style.color-scheme]': 'scheme()',
    '[style.font-family]': 'active()?.bodyFont',
    '[style.--heading-font]': 'active()?.headingFont',
    '[style.--accent]': 'active()?.accent',
    '[style.--slide-scale]': 'active() ? active()!.scale / 100 : null',
    '[style.--slide-padding]': 'active() ? active()!.padding + "cqw" : null',
    '[style.background-color]': 'active()?.background',
    '[style.background-image]': 'background()',
    '[style.background-size]': 'active() ? "cover" : null',
    '[style.background-position]': 'active() ? "center" : null',
  },
})
export class SlideThemeStyle {
  readonly slideTheme = input<SlideTheme>();
  private readonly assets = inject(AssetStore);
  protected readonly active = computed(() => {
    const theme = this.slideTheme();
    return theme ? { ...themeDefaults, ...theme } : undefined;
  });
  protected readonly scheme = computed(() => {
    const color = this.active()?.background;
    if (!color) return null;
    const rgb = parseInt(color.slice(1), 16);
    return 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255) < 128
      ? 'dark'
      : 'light';
  });
  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const renderer = inject(Renderer2);
    if (host.tagName !== 'ARTICLE') return;

    // Real text and an image let the export pass decode and embed the logo.
    // Keep this outside the editor so it cannot enter the Markdown.
    afterRenderEffect((cleanup) => {
      const theme = this.active();
      if (!theme?.footer && !theme?.logo) return;
      const brand = renderer.createElement('div');
      renderer.addClass(brand, 'slide-brand');
      const url = this.image(theme.logo);
      if (url) {
        const image = renderer.createElement('img');
        renderer.setAttribute(image, 'alt', '');
        renderer.setAttribute(image, 'src', url);
        renderer.appendChild(brand, image);
      }
      if (theme.footer) {
        const text = renderer.createElement('span');
        renderer.appendChild(text, renderer.createText(theme.footer));
        renderer.appendChild(brand, text);
      }
      renderer.appendChild(host, brand);
      cleanup(() => renderer.removeChild(host, brand));
    });
  }

  protected readonly background = computed(() => {
    const theme = this.active();
    if (!theme) return null;
    const url = this.image(theme.backgroundImage);
    const layers = url ? [`url("${url}")`] : [];
    if (theme.gradient)
      layers.push(`linear-gradient(${theme.angle}deg, ${theme.background}, ${theme.gradient})`);
    return layers.join(', ') || 'none';
  });

  private image(ref?: string) {
    const name = ref && assetName(ref);
    if (!name) return null;
    this.assets.revision();
    return this.assets.displayUrl(name);
  }
}
