/**
 * A project's own CSS for its webchat (webchat.customCss), made safe to load
 * into the widget.
 *
 * `scopeCustomCss` puts the widget's main selector (`[data-webchat]`, the
 * element that holds the panel, the teaser and the launcher inside the
 * widget's shadow root) in front of every selector, so a rule can only ever
 * reach the widget. `:root`, `html`, `body`, `:host` and `.root` (the same
 * element's class) at the start of a selector become that selector. Rules nested in a rule stay as they are (they are relative to
 * their parent already), and so do keyframe steps. Only the at-rules a widget
 * style needs are kept: @media, @supports, @container, @layer, @keyframes and
 * @font-face. @import and every other at-rule are dropped: an @import would
 * load CSS that nobody scoped.
 *
 * `minifyCustomCss` writes the same CSS in its shortest form and drops
 * nothing; webchat themes keep their CSS that way.
 *
 * Both throw a CustomCssError (with the line) for CSS they cannot read.
 *
 * This file is copied as is to webchat-sdk/src/custom-css.ts, which scopes CSS
 * an embed passes in its own settings. Change both.
 */

/** The widget's main element, inside its shadow root. */
export const CUSTOM_CSS_SCOPE = '[data-webchat]';

/** The longest CSS a project may keep, in characters. */
export const MAX_CUSTOM_CSS = 50_000;

/** At-rules whose rules get the scope; their own rules are read like top-level ones. */
const GROUPING_AT_RULES = new Set(['media', 'supports', 'container', 'layer']);
/** At-rules kept without scoping what is inside them. */
const VERBATIM_AT_RULES = new Set(['keyframes', 'font-face']);
/** At-rules that are kept as one statement (`@layer a, b;`). */
const STATEMENT_AT_RULES = new Set(['layer']);

export class CustomCssError extends Error {
  constructor(message: string, readonly line: number) {
    super(`Line ${line}: ${message}`);
    this.name = 'CustomCssError';
  }
}

type CssNode =
  | { type: 'decl'; text: string; line: number }
  | { type: 'rule'; prelude: string; children: CssNode[]; line: number }
  | { type: 'at'; name: string; prelude: string; children?: CssNode[]; line: number };

/** Reads CSS into rules, at-rules and declarations; comments are dropped. */
function parse(source: string): CssNode[] {
  let i = 0;
  let line = 1;

  const readList = (nested: boolean, openedOn: number): CssNode[] => {
    const nodes: CssNode[] = [];
    let buffer = '';
    let startLine = line;
    let parens = 0;
    const flushDecl = () => {
      const text = buffer.trim();
      buffer = '';
      if (!text) return;
      if (text.startsWith('@')) {
        const { name, prelude } = atRule(text);
        nodes.push({ type: 'at', name, prelude, line: startLine });
      } else {
        nodes.push({ type: 'decl', text, line: startLine });
      }
    };
    while (i < source.length) {
      const ch = source[i]!;
      if (ch === '/' && source[i + 1] === '*') {
        const end = source.indexOf('*/', i + 2);
        if (end < 0) throw new CustomCssError('A comment is not closed with */.', line);
        line += countLines(source.slice(i, end + 2));
        i = end + 2;
        buffer += ' ';
        continue;
      }
      if (ch === '"' || ch === "'") {
        const start = i;
        i++;
        while (i < source.length && source[i] !== ch) {
          if (source[i] === '\\') i++;
          else if (source[i] === '\n') throw new CustomCssError('A string is not closed.', line);
          i++;
        }
        if (i >= source.length) throw new CustomCssError('A string is not closed.', line);
        i++;
        buffer += source.slice(start, i);
        continue;
      }
      if (ch === '\n') line++;
      if (!buffer.trim()) startLine = line;
      if (ch === '(' || ch === '[') parens++;
      else if ((ch === ')' || ch === ']') && parens > 0) parens--;
      if (parens > 0) {
        buffer += ch;
        i++;
        continue;
      }
      if (ch === ';') {
        i++;
        flushDecl();
        continue;
      }
      if (ch === '{') {
        i++;
        const prelude = buffer.trim();
        const ruleLine = startLine;
        buffer = '';
        if (!prelude) throw new CustomCssError('A { has no selector in front of it.', ruleLine);
        const children = readList(true, ruleLine);
        if (prelude.startsWith('@')) {
          const { name, prelude: rest } = atRule(prelude);
          nodes.push({ type: 'at', name, prelude: rest, children, line: ruleLine });
        } else {
          nodes.push({ type: 'rule', prelude, children, line: ruleLine });
        }
        startLine = line;
        continue;
      }
      if (ch === '}') {
        if (!nested) throw new CustomCssError('There is a } that closes nothing.', line);
        i++;
        flushDecl();
        return nodes;
      }
      buffer += ch;
      i++;
    }
    if (nested) throw new CustomCssError('A { is not closed with }.', openedOn);
    flushDecl();
    return nodes;
  };

  return readList(false, 1);
}

function countLines(text: string): number {
  let lines = 0;
  for (const ch of text) if (ch === '\n') lines++;
  return lines;
}

function atRule(text: string): { name: string; prelude: string } {
  const match = /^@([\w-]+)\s*([\s\S]*)$/.exec(text);
  return { name: (match?.[1] ?? '').toLowerCase(), prelude: (match?.[2] ?? '').trim() };
}

/** `-webkit-keyframes` → `keyframes`. */
function baseName(name: string): string {
  return name.replace(/^-[a-z]+-/, '');
}

/**
 * Calls `each` for every part of `text` outside quotes, and keeps the quoted
 * parts as they are.
 */
function outsideStrings(text: string, each: (part: string) => string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const quote = text.slice(i).search(/["']/);
    if (quote < 0) {
      out += each(text.slice(i));
      break;
    }
    out += each(text.slice(i, i + quote));
    const q = text[i + quote]!;
    let end = i + quote + 1;
    while (end < text.length && text[end] !== q) end += text[end] === '\\' ? 2 : 1;
    out += text.slice(i + quote, end + 1);
    i = end + 1;
  }
  return out;
}

/** Splits at the commas that are not inside brackets or quotes. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function compactSelector(selector: string): string {
  return outsideStrings(selector, (part) => part.replace(/\s+/g, ' ').replace(/\s*([>+~,])\s*/g, '$1').replace(/([[(])\s+/g, '$1').replace(/\s+([\])])/g, '$1')).trim();
}

function compactPrelude(prelude: string): string {
  return outsideStrings(prelude, (part) => part.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*:\s*/g, ':')).trim();
}

function compactDeclaration(text: string, line: number): string {
  const colon = outsideStrings(text, (part) => part.replace(/:/g, '\u0000')).indexOf('\u0000');
  if (colon <= 0) throw new CustomCssError(`"${text.slice(0, 40)}" is not a property: value pair.`, line);
  const property = text.slice(0, colon).trim();
  if (!/^(--[\w-]*|-?[a-zA-Z][\w-]*)$/.test(property)) throw new CustomCssError(`"${property.slice(0, 40)}" is not a CSS property name.`, line);
  const value = outsideStrings(text.slice(colon + 1), (part) => part.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').replace(/\s*!\s*important/gi, '!important')).trim();
  if (!value && !property.startsWith('--')) throw new CustomCssError(`The property "${property}" has no value.`, line);
  return `${property}:${value}`;
}

/** `:root`, `html`, `body`, `:host` and `.root` at the start of a selector mean the widget itself. */
const PAGE_ROOT = /^(?::root|:host|html|body|\.root)(?![\w(-])(\s*)/i;

/** One selector with the scope in front of it. */
export function scopeSelector(selector: string, scope = CUSTOM_CSS_SCOPE): string {
  let rest = selector.trim();
  let matchedRoot = false;
  let spaced = false;
  for (let match = PAGE_ROOT.exec(rest); match; match = PAGE_ROOT.exec(rest)) {
    matchedRoot = true;
    spaced = match[1] !== '';
    rest = rest.slice(match[0].length);
  }
  if (matchedRoot) {
    if (!rest) return scope;
    return /^[>+~]/.test(rest) || spaced ? `${scope} ${rest}` : `${scope}${rest}`;
  }
  if (rest.startsWith(scope) && !/[\w-]/.test(rest.charAt(scope.length))) return rest;
  return `${scope} ${rest}`;
}

function write(nodes: CssNode[], scope: string | undefined, where: 'top' | 'rule' | 'verbatim'): string {
  let out = '';
  const declarations: string[] = [];
  const flush = () => {
    if (declarations.length) out += declarations.join(';');
    declarations.length = 0;
  };
  for (const node of nodes) {
    if (node.type === 'decl') {
      if (where === 'top') throw new CustomCssError(`"${node.text.slice(0, 40)}" must be inside a rule, like .panel { … }.`, node.line);
      declarations.push(compactDeclaration(node.text, node.line));
      continue;
    }
    // A declaration list followed by a nested rule needs its own ; before it.
    if (declarations.length) {
      flush();
      out += ';';
    }
    if (node.type === 'rule') {
      const selectors = splitTopLevel(node.prelude).map((selector) => compactSelector(selector));
      if (selectors.some((selector) => !selector)) throw new CustomCssError(`The selector "${node.prelude.slice(0, 40)}" has an empty part.`, node.line);
      const scoped = scope && where === 'top' ? selectors.map((selector) => scopeSelector(selector, scope)) : selectors;
      out += `${scoped.join(',')}{${write(node.children, scope, where === 'verbatim' ? 'verbatim' : 'rule')}}`;
      continue;
    }
    const name = baseName(node.name);
    if (!node.children) {
      if (scope && !STATEMENT_AT_RULES.has(name)) continue;
      out += `@${node.name}${node.prelude ? ` ${compactPrelude(node.prelude)}` : ''};`;
      continue;
    }
    // Kept: a grouping rule at the top or nested in a rule (where its rules
    // are relative to that rule), and keyframes and fonts at the top.
    const keep = GROUPING_AT_RULES.has(name) ? where !== 'verbatim' : VERBATIM_AT_RULES.has(name) && where === 'top';
    if (scope && !keep) continue;
    const inner = VERBATIM_AT_RULES.has(name) ? (name === 'font-face' ? 'rule' : 'verbatim') : where;
    out += `@${node.name}${node.prelude ? ` ${compactPrelude(node.prelude)}` : ''}{${write(node.children, scope, inner)}}`;
  }
  flush();
  return out;
}

function checkLength(source: string): void {
  if (source.length > MAX_CUSTOM_CSS) throw new CustomCssError(`The CSS is longer than ${MAX_CUSTOM_CSS.toLocaleString('en')} characters.`, 1);
}

/** The CSS in its shortest form; nothing is dropped. Throws CustomCssError. */
export function minifyCustomCss(source: string): string {
  checkLength(source);
  return write(parse(source), undefined, 'top');
}

/** The CSS, minified, with the widget's main selector in front of every selector. Throws CustomCssError. */
export function scopeCustomCss(source: string, scope = CUSTOM_CSS_SCOPE): string {
  checkLength(source);
  return write(parse(source), scope, 'top');
}

/** Why the CSS cannot be used, or undefined when it can. */
export function customCssProblem(source: string): string | undefined {
  try {
    scopeCustomCss(source);
    return undefined;
  } catch (err) {
    if (err instanceof CustomCssError) return err.message;
    throw err;
  }
}
