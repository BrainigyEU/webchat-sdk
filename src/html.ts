const KEPT = new Set([
  'P', 'DIV', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'SMALL', 'SUB', 'SUP', 'MARK',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'CODE', 'PRE', 'HR',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'CAPTION',
]);

const DROPPED = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'SVG', 'MATH', 'HEAD', 'TITLE', 'META', 'LINK']);

const HEADINGS: Record<string, string> = { H1: 'h3', H2: 'h3', H3: 'h3', H4: 'h4', H5: 'h5', H6: 'h5' };

function linkHref(raw: string): string | null {
  const value = raw.trim();
  return /^(https?:\/\/|mailto:|tel:)/i.test(value) ? value : null;
}

function imageSrc(raw: string): string | null {
  const value = raw.trim();
  return /^https?:\/\//i.test(value) ? value : null;
}

function rebuild(source: Node, into: Node): void {
  for (const child of Array.from(source.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      into.appendChild(document.createTextNode(child.textContent ?? ''));
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as Element;
    const tag = el.tagName.toUpperCase();
    if (DROPPED.has(tag)) continue;
    if (tag === 'BR') {
      into.appendChild(document.createElement('br'));
    } else if (tag === 'A') {
      const href = linkHref(el.getAttribute('href') ?? '');
      if (!href) {
        rebuild(el, into);
        continue;
      }
      const link = document.createElement('a');
      link.href = href;
      if (/^https?:/i.test(href)) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      rebuild(el, link);
      into.appendChild(link);
    } else if (tag === 'IMG') {
      const src = imageSrc(el.getAttribute('src') ?? '');
      if (!src) continue;
      const img = document.createElement('img');
      img.src = src;
      img.alt = el.getAttribute('alt') ?? '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      into.appendChild(img);
    } else if (KEPT.has(tag)) {
      const kept = document.createElement(HEADINGS[tag] ?? tag.toLowerCase());
      if (tag === 'OL') {
        const start = Number.parseInt(el.getAttribute('start') ?? '', 10);
        if (Number.isFinite(start)) (kept as HTMLOListElement).start = start;
      }
      if (tag === 'TD' || tag === 'TH') {
        for (const name of ['colspan', 'rowspan']) {
          const span = Number.parseInt(el.getAttribute(name) ?? '', 10);
          if (Number.isFinite(span) && span > 1 && span <= 20) kept.setAttribute(name, String(span));
        }
      }
      rebuild(el, kept);
      into.appendChild(kept);
    } else {
      rebuild(el, into);
    }
  }
}

export function renderHtml(html: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  rebuild(parsed.body, fragment);
  return fragment;
}
