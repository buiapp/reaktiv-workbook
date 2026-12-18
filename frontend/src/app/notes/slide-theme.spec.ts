import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AssetStore } from '../asset-store';
import { parseTheme, type SlideTheme, SlideThemeEditor, SlideThemeStyle } from './slide-theme';

const example: SlideTheme = {
  name: 'Conference',
  aspect: '4:3',
  accent: '#aabbcc',
  headingFont: 'Georgia',
  bodyFont: 'Verdana',
  text: '#123456',
  scale: 110,
  padding: 8,
  background: '#ffffff',
  gradient: '#eeddcc',
  angle: 90,
  logo: 'assets/0011223344556677.webp',
  backgroundImage: 'assets/abcdef0123456789.png',
  footer: 'Research & development',
  palette: ['#ffcc11', '#002233'],
};

@Component({
  imports: [SlideThemeStyle, SlideThemeEditor],
  template: `
    <article data-theme="paper" [slideTheme]="theme()"></article>
    <app-slide-theme-editor [theme]="theme()" (changed)="theme.set($event)" />
  `,
})
class Host {
  readonly theme = signal<SlideTheme | undefined>(example);
}

describe('slide themes', () => {
  it('round trips supported fields and strips unrelated data', () => {
    const theme = parseTheme({ ...example, images: {}, css: 'display:none' });
    expect(theme).toEqual(example);
    expect(theme?.palette).not.toBe(example.palette);
    expect(parseTheme({ name: ' Simple ' })).toEqual({ name: 'Simple' });
  });

  it('rejects invalid colors, fonts, URLs and out-of-range values', () => {
    for (const fields of [
      { name: ' ' },
      { angle: NaN },
      { scale: 500 },
      { padding: -1 },
      { aspect: '16:10' },
      { accent: 'red' },
      { gradient: 'url(https://example.com)' },
      { palette: ['#ffffff', 1] },
      { palette: [] },
      { headingFont: 'url(file)' },
      { footer: 'line\nbreak' },
      { logo: 'assets/../../secret' },
      { backgroundImage: 'data:image/png;base64,abc' },
    ]) {
      expect(parseTheme({ ...example, ...fields })).toBeUndefined();
    }
  });

  it('resolves assets through the store and clears styles on reset', () => {
    const display = vi.spyOn(TestBed.inject(AssetStore), 'displayUrl').mockReturnValue('blob:logo');
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const article: HTMLElement = fixture.nativeElement.querySelector('article');
    expect(article.dataset['slidePalette']).toBe('#ffcc11,#002233');
    expect(article.querySelector('.slide-brand')?.textContent).toBe(example.footer);
    expect(article.style.getPropertyValue('--accent')).toBe(example.accent);
    expect(article.querySelector('img')?.src).toContain('blob:logo');
    expect(display).toHaveBeenCalledWith('abcdef0123456789.png');
    fixture.componentInstance.theme.set(undefined);
    fixture.detectChanges();
    expect(article.hasAttribute('data-slide-palette')).toBe(false);
    expect(article.querySelector('.slide-brand')).toBeNull();
    expect(article.style.getPropertyValue('--accent')).toBe('');
  });

  it('restores portable images before applying a JSON theme and drops embedded bytes', async () => {
    const store = TestBed.inject(AssetStore);
    const restore = vi.spyOn(store, 'importFiles').mockResolvedValue();
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.theme.set(undefined);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[accept*="json"]');
    const data = {
      name: 'Portable',
      logo: example.logo,
      images: { [example.logo!]: 'data:image/webp;base64,QQ==' },
    };
    Object.defineProperty(input, 'files', {
      value: [{ size: 100, text: async () => JSON.stringify(data) }],
    });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() =>
      expect(fixture.componentInstance.theme()).toEqual({
        name: 'Portable',
        logo: example.logo,
      }),
    );
    expect(restore.mock.calls[0][0].get(example.logo!)?.type).toBe('image/webp');
  });

  it('keeps saved themes available across editor instances', () => {
    const key = 'reaktiv-workbook.slide-themes.v1';
    const old = localStorage.getItem(key);
    try {
      localStorage.removeItem(key);
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const buttons = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('button'),
      );
      buttons.find((button) => button.textContent?.trim() === 'Save to browser')!.click();
      fixture.destroy();
      const next = TestBed.createComponent(Host);
      next.componentInstance.theme.set(undefined);
      next.detectChanges();
      const select: HTMLSelectElement = next.nativeElement.querySelector(
        '[aria-label="My themes"]',
      );
      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change'));
      expect(next.componentInstance.theme()).toEqual(example);
    } finally {
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  });
});
