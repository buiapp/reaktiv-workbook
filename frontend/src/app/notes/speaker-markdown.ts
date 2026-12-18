import DOMPurify from 'dompurify';
import { Marked } from 'marked';

function escape(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Keep references inert even in the editor. The original Markdown survives visual edits.
function reference({ raw, text }: { raw: string; text: string }) {
  return `<span data-cue="${escape(raw)}">${escape(text || raw)}</span>`;
}

// An independent parser avoids workbook extensions (widgets, Mermaid, live values).
const parser = new Marked({
  breaks: true,
  renderer: {
    html: ({ raw }) => escape(raw),
    link: reference,
    image: reference,
    checkbox: ({ checked }) => (checked ? '☑ ' : '☐ '),
  },
});

export function speakerContent(notes: string) {
  const html = parser.parse(notes, { async: false });
  return DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      'p',
      'br',
      'strong',
      'em',
      'del',
      'code',
      'pre',
      'span',
      'hr',
      'blockquote',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'li',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
    ],
    ALLOWED_ATTR: ['start', 'data-cue'],
    ALLOW_DATA_ATTR: false,
  });
}
