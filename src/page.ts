import type { PageSnapshot } from './protocol.js';
import { pageUrl } from './token.js';

/** The agent keeps the same number of characters; more would only be cut there. */
export const MAX_PAGE_CONTENT_CHARS = 20_000;

/**
 * What the visitor can read on the page right now, for the agent's
 * `read_current_page` tool: title, address (origin and path only),
 * description, language and visible text.
 *
 * The text comes from `innerText`, which is what is rendered: hidden
 * elements, scripts and styles are left out, and so are form values (what a
 * visitor types into a field, passwords included, is never in it) and the
 * widget itself, which lives in a shadow root. The page is only read, never
 * changed. Visible h1–h3 become Markdown headings. When the page marks its
 * main content (`<main>`, `role="main"` or a single `<article>`), only that is
 * read, so menus and footers do not use up the budget.
 *
 * Undefined outside a browser.
 */
export function readPage(maxChars = MAX_PAGE_CONTENT_CHARS): PageSnapshot | undefined {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.body) return undefined;
  const meta = (name: string) =>
    doc.querySelector<HTMLMetaElement>(`meta[name="${name}"], meta[property="og:${name}"]`)?.content?.trim() || undefined;
  const articles = doc.querySelectorAll('article');
  const root = (doc.querySelector('main, [role="main"]') ?? (articles.length === 1 ? articles[0] : null) ?? doc.body) as HTMLElement;
  // innerText where it is rendered (a real browser); textContent elsewhere (jsdom).
  const content = markHeadings(tidy(root.innerText ?? root.textContent ?? ''), root).slice(0, maxChars);
  const snapshot: PageSnapshot = {
    ...(doc.title.trim() ? { title: doc.title.trim() } : {}),
    ...(pageUrl() ? { url: pageUrl() } : {}),
    ...(meta('description') ? { description: meta('description') } : {}),
    ...(doc.documentElement.lang ? { lang: doc.documentElement.lang } : {}),
    ...(content ? { content } : {}),
  };
  return Object.keys(snapshot).length > 0 ? snapshot : undefined;
}

/**
 * Writes the visible h1–h3 of the page as Markdown headings (`#`, `##`,
 * `###`), so the agent can split the page into sections and send the model
 * only the ones it asks for. innerText has no markup, so each heading's own
 * text is found in the lines, in document order; a heading that spans several
 * lines, or is not found, stays plain text.
 */
function markHeadings(text: string, root: HTMLElement): string {
  const headings = Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3'))
    .filter((heading) => typeof heading.getClientRects !== 'function' || heading.getClientRects().length > 0)
    .map((heading) => ({ level: Number(heading.tagName[1]), text: tidy(heading.innerText ?? heading.textContent ?? '') }))
    .filter((heading) => heading.text !== '' && !heading.text.includes('\n'));
  if (headings.length === 0) return text;
  const lines = text.split('\n');
  let next = 0;
  for (let index = 0; index < lines.length && next < headings.length; index += 1) {
    if (lines[index] !== headings[next]!.text) continue;
    lines[index] = `${'#'.repeat(headings[next]!.level)} ${lines[index]}`;
    next += 1;
  }
  return lines.join('\n');
}

/** Collapses the blank runs innerText leaves between blocks. */
function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
