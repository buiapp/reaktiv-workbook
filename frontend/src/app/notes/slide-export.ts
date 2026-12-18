import type { SlideTheme } from './slide-theme';
import { toCanvas } from 'html-to-image';
import { plotlySpecsToPng, PLOTLY_MIME_TYPE } from '../plotly-figure';
import type { NoteNodeRenderer } from '../note-live-views';

export type SlideFormat = 'pdf' | 'pptx';
export interface ExportPage {
  index: number;
  source: string;
  layout: string;
  theme: string;
  columns?: string;
  custom?: SlideTheme;
  compact?: boolean;
  renderer: NoteNodeRenderer;
}

// Plotly normally waits for viewport intersection. Render its stored spec directly
// so charts below the fold and exports in small windows are included too.
export function exportRenderer(renderer: NoteNodeRenderer): NoteNodeRenderer {
  return {
    ...renderer,
    valueHtml: (...args) =>
      renderer
        .valueHtml(...args)
        .replace(
          /<reaktiv-plotly data-spec="([A-Za-z0-9+/=]+)"><\/reaktiv-plotly>/g,
          '<span data-export-plot="$1"></span>',
        ),
  };
}

async function capture(element: HTMLElement, signal: AbortSignal, frameWidth: number) {
  const deadline = Date.now() + 20000;
  while (
    !element.querySelector('.ProseMirror') ||
    element.querySelector('.math-pending,.mermaid-pending')
  ) {
    signal.throwIfAborted();
    if (Date.now() > deadline) throw new Error('Slide content took too long to render.');
    await new Promise((resolve) => setTimeout(resolve, 35));
  }
  if (element.querySelector('.pending-value'))
    throw new Error('Wait for pending results and try again.');
  for (const plot of element.querySelectorAll<HTMLElement>('[data-export-plot]')) {
    signal.throwIfAborted();
    const src = await plotlySpecsToPng(
      'data:' + PLOTLY_MIME_TYPE + ';base64,' + plot.dataset['exportPlot'],
      element.dataset['slidePalette'],
    );
    if (!src.startsWith('data:image/png')) throw new Error('Could not render a chart.');
    const image = new Image();
    image.src = src;
    image.style.cssText = 'display:block;width:100%;object-fit:contain';
    plot.replaceWith(image);
  }
  await Promise.all(
    [...element.querySelectorAll<HTMLImageElement>('img[src]')].map((img) => img.decode()),
  );
  await document.fonts.ready;
  signal.throwIfAborted();
  const width = element.scrollWidth,
    height = element.scrollHeight;
  if (width * height > 12_000_000)
    throw new Error('This slide is too large. Split it before exporting.');
  const canvas = await toCanvas(element, {
    width,
    height,
    pixelRatio: 1,
    skipFonts: true,
    style: { overflow: 'visible', transform: 'none', animation: 'none' },
    filter: (node) =>
      !(
        node instanceof HTMLElement &&
        node.matches(
          'iframe,.ProseMirror-separator,.code-language,.layout-toolbar,.ProseMirror-gapcursor',
        )
      ),
  });
  // Fit long notes on one page without silently cropping the lower blocks.
  const frame = document.createElement('canvas');
  frame.width = frameWidth;
  frame.height = 720;
  const ctx = frame.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable.');
  ctx.fillStyle = getComputedStyle(element).backgroundColor;
  ctx.fillRect(0, 0, frameWidth, 720);
  const scale = Math.min(frameWidth / width, 720 / height);
  ctx.drawImage(
    canvas,
    (frameWidth - width * scale) / 2,
    (720 - height * scale) / 2,
    width * scale,
    height * scale,
  );
  return frame.toDataURL('image/png');
}

export async function exportDeck(
  format: SlideFormat,
  count: number,
  render: (index: number) => Promise<HTMLElement>,
  signal: AbortSignal,
  aspect?: SlideTheme['aspect'],
) {
  const pdf = format === 'pdf' ? await (await import('pdf-lib')).PDFDocument.create() : null;
  const pptx = format === 'pptx' ? new (await import('pptxgenjs')).default() : null;
  const compact = aspect === '4:3';
  const pageWidth = compact ? 720 : 960;
  if (pptx) pptx.layout = compact ? 'LAYOUT_4x3' : 'LAYOUT_WIDE';
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted();
    const png = await capture(await render(i), signal, compact ? 960 : 1280);
    signal.throwIfAborted();
    if (pdf) {
      const image = await pdf.embedPng(png);
      pdf.addPage([pageWidth, 540]).drawImage(image, { x: 0, y: 0, width: pageWidth, height: 540 });
    } else if (pptx) {
      pptx.addSlide().addImage({ data: png, x: 0, y: 0, w: '100%', h: '100%' });
    }
  }
  if (pdf) return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
  const blob = await pptx!.write({ outputType: 'blob' });
  if (!(blob instanceof Blob)) throw new Error('Could not create PowerPoint file.');
  return blob;
}
