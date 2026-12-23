import { WebchatClient } from './client.js';
import { isTransportName } from './transport-choice.js';
import { pickLine, toneLines } from './error-messages.js';
import { WebchatError } from './errors.js';
import { isLimitCode, limitMessage } from './limit-messages.js';
import { renderMarkdown } from './markdown.js';
import { renderHtml } from './html.js';
import { avatarSvg, isAvatarCharacter } from './avatars.js';
import { renderLimitedHtml } from './watermark.js';
import type {
  MessageFormat,
  WebchatClientOptions,
  WebchatMessage,
  WebchatSettings,
  WebchatSettingsOverrides,
} from './types.js';
import { MAX_MESSAGE_CHARS, type QuickReply } from './protocol.js';
import { WIDGET_CSS } from './widget-styles.js';
import { scopeCustomCss } from './custom-css.js';
import { uiStrings, type UiStrings } from './ui-strings.js';

export interface WebchatWidgetOptions extends Omit<WebchatClientOptions, 'autoConnect'> {
  /**
   * Presentation overrides on top of what the agent serves from
   * GET /widget/config (the settings made in the Chat Studio).
   */
  settings?: WebchatSettingsOverrides;
  /** Skip fetching the Studio's settings; use only `settings` and the defaults. */
  fetchConfig?: boolean;
  /** Header title. Shortcut for `settings.agentName`. */
  title?: string;
  /** Line under the title. None by default — the connection status is not shown. */
  subtitle?: string;
  /** First message shown in the panel. Shortcut for `settings.greetings`. */
  greeting?: string;
  /** Shortcut for `settings.inputPlaceholder`. */
  placeholder?: string;
  /** Shortcut for `settings.position`. Ignored when `target` is given. */
  position?: 'bottom-right' | 'bottom-left';
  /** Mount inside this element (selector or node) instead of floating. */
  target?: string | HTMLElement;
  /**
   * Float inside this element (selector or node) instead of over the page:
   * launcher, teaser and panel sit in its corner, sized to it. For previews
   * such as the Chat Studio's; give the element `position: relative` and a
   * height. Ignored when `target` is given.
   */
  container?: string | HTMLElement;
  /** Show the floating launcher button. Defaults to true unless `target` is set. */
  launcher?: boolean;
  /** Start with the panel open. Defaults to false unless `target` is set. */
  open?: boolean;
  /** Connect immediately, or wait until the panel is first opened (default). */
  connectOn?: 'load' | 'open';
  /** Shortcut for `settings.colors.launcher` + `settings.colors.userBubble`. */
  accent?: string;
  /** localStorage namespace; change it to keep two embeds of one agent apart. */
  storageKey?: string;
  /**
   * For the Chat Studio's preview, not real embeds: simulate the agent being
   * down. The widget never connects, and every message sent fails the way a
   * reply fails for real — typing dots, then one of the project's error
   * messages in the tone it chose — so the operator sees what a visitor would.
   * Nothing reaches the agent.
   */
  previewError?: boolean;
}

export interface WebchatWidget {
  /** The underlying client, for anything the widget does not expose. */
  readonly client: WebchatClient;
  /** The settings in effect (server config + overrides). */
  readonly settings: WebchatSettings;
  open(): void;
  close(): void;
  toggle(): void;
  /** Forgets the conversation and starts a new session. */
  newChat(): void;
  /** Removes the widget from the page and disconnects. */
  destroy(): void;
}

/** Wraps glyph paths in the stroked 24x24 frame every icon here uses. */
const strokeIcon = (paths: string): string =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/**
 * Glyphs the launcher can wear, drawn in the colour that contrasts with the
 * launcher itself (`settings.colors.launcher`). `settings.launcherIcon` names
 * one of these; the Chat Studio offers the same four, and an id this build
 * does not know falls back to the bubble rather than showing nothing.
 */
export const LAUNCHER_ICONS: Record<string, string> = {
  bubble: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-4.2-.9L3 20.5l1.6-4.4A8.3 8.3 0 0 1 3.5 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/>',
  square: '<path d="M6 4h12a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 16h-7.5L6 20v-4a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 6 4z"/>',
  plane: '<path d="M21.5 2.5 11 13"/><path d="M21.5 2.5 15.5 21.5 11 13 2.5 8.5z"/>',
  spark: '<path d="M12 3.2 13.9 9 19.7 11 13.9 13 12 18.8 10.1 13 4.3 11 10.1 9z"/><path d="M18.5 3v3"/><path d="M20 4.5h-3"/>',
};

const CHAT_ICON = strokeIcon(LAUNCHER_ICONS.bubble!);

/** The header's close button. An SVG, not a × character, so it sits centred and matches the new chat icon's weight. */
const CLOSE_ICON = strokeIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');

/** On a link quick reply: it opens a page rather than sending a message. */
const EXTERNAL_ICON = strokeIcon('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>');

/** How long the widget waits for GET /widget/config before showing itself anyway. */
const REVEAL_TIMEOUT_MS = 1200;
/** An arrow pointing up: the send button. */
const SEND_ICON = strokeIcon('<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>');
/** The header's menu button: three lines, the last one shorter. */
const MENU_ICON = strokeIcon('<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h10"/>');
const ARROW_DOWN_ICON = strokeIcon('<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>');
const PLUS_ICON = strokeIcon('<path d="M12 5v14"/><path d="M5 12h14"/>');
const TRASH_ICON = strokeIcon('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/>');
const TRASH_ALL_ICON = strokeIcon('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v6"/><path d="M14 11v6"/>');
/** Outline thumbs; CSS fills them (fill: currentColor) where the thumbs style says so. */
const THUMB_PATH = '<path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>';
const THUMB_UP = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${THUMB_PATH}</svg>`;
const THUMB_DOWN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="rotate(180 12 12)">${THUMB_PATH}</g></svg>`;
/** The four looks of the thumbs; see `feedbackStyle`. */
const FEEDBACK_STYLES = ['ghost', 'solid', 'round', 'pill'];
/** How far a history row slides to show its delete button. */
const SWIPE_PX = 88;

/** The open panel's size when the settings give none, and the sizes it may take. */
export const PANEL_SIZE = { width: 420, height: 720, minWidth: 320, maxWidth: 640, minHeight: 480, maxHeight: 960 } as const;

function panelSize(value: number | undefined, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value))) : fallback;
}

export const DEFAULT_SETTINGS: WebchatSettings = {
  language: '',
  agentName: 'Chat',
  avatarUrl: '',
  avatarCharacter: '',
  launcherIconUrl: '',
  launcherIcon: '',
  launcherText: '',
  launcherTextIcon: '',
  messageFormat: 'markdown',
  showAvatarInHeader: true,
  showAvatarOnMessages: true,
  showTools: false,
  bubbleStyle: 'round',
  teaser: { enabled: false, text: '👋 Have a question? I can help.', delayMs: 8000 },
  colors: {
    launcher: '#6b5ce0', userBubble: '#6b5ce0', assistantBubble: '#ffffff', background: '#fbfaff', header: '#fbfaff', headerIcon: '',
    assistantBorder: '', quickReply: '', input: '',
  },
  disclaimer: { enabled: false, text: 'Answers are generated by AI and may contain mistakes.' },
  watermark: { enabled: true, html: 'Powered by <a href="https://brainigy.eu">brainigy.eu</a>' },
  inputPlaceholder: 'Type a message…',
  sendButtonText: 'Send',
  sendButtonStyle: 'text',
  greetings: [],
  timestamps: 'hidden',
  privacy: { enabled: false, title: 'Before we start', content: '', acceptLabel: 'I understand' },
  persistConversation: true,
  showNewChatButton: true,
  newChatButtonText: 'Start a new chat',
  newChatIcon: 'bubble-plus',
  feedbackEnabled: true,
  feedbackStyle: 'ghost',
  panelWidth: PANEL_SIZE.width,
  panelHeight: PANEL_SIZE.height,
  position: 'bottom-right',
};

export function mergeSettings(base: WebchatSettings, ...patches: (WebchatSettingsOverrides | undefined)[]): WebchatSettings {
  let result = base;
  for (const patch of patches) {
    if (!patch) continue;
    result = {
      ...result,
      ...patch,
      teaser: { ...result.teaser, ...(patch.teaser ?? {}) },
      colors: { ...result.colors, ...(patch.colors ?? {}) },
      disclaimer: { ...result.disclaimer, ...(patch.disclaimer ?? {}) },
      watermark: { ...result.watermark, ...(patch.watermark ?? {}) },
      privacy: { ...result.privacy, ...(patch.privacy ?? {}) },
      greetings: patch.greetings ?? result.greetings,
      quickReplies: patch.quickReplies ?? result.quickReplies,
    };
  }
  return result;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** `#rgb` or `#rrggbb` as numbers; undefined for any other CSS colour (an embed may pass one). */
function parseHex(color: string): [number, number, number] | undefined {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return undefined;
  const hex = match[1]!.length === 3 ? [...match[1]!].map((digit) => digit + digit).join('') : match[1]!;
  const value = Number.parseInt(hex, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Black or white, whichever reads better on the given hex colour. */
function contrastColor(color: string): string {
  const rgb = parseHex(color);
  if (!rgb) return '#14161a';
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return luminance > 0.6 ? '#14161a' : '#ffffff';
}

/**
 * `weight` of `a` with the rest `b`, as hex. The tints and shades of the panel
 * are worked out here rather than with CSS color-mix(), which older browsers
 * drop. Not hex: `a` as it is.
 */
function mix(a: string, b: string, weight: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  if (!x || !y) return a;
  return `#${x.map((value, index) => Math.round(value * weight + y[index]! * (1 - weight)).toString(16).padStart(2, '0')).join('')}`;
}

/** A hex colour made see-through; any other colour as it is. */
function alpha(color: string, opacity: number): string {
  const rgb = parseHex(color);
  return rgb ? `rgba(${rgb.join(', ')}, ${opacity})` : color;
}

/**
 * Every colour of the panel, from the few a project chooses. Text is black or
 * white by what is behind it; the rest are tints of the accent (`launcher`)
 * and the background, so one colour change restyles the whole panel.
 */
function panelColors(colors: WebchatSettings['colors']): Record<string, string> {
  const bg = colors.background;
  const fg = contrastColor(bg);
  const dark = fg === '#ffffff';
  const muted = mix(fg, bg, 0.62);
  const surface = dark ? mix('#ffffff', bg, 0.07) : '#ffffff';
  const accent = colors.launcher;
  const headerIcon = colors.headerIcon || accent;
  const assistant = colors.assistantBubble;
  const assistantFg = contrastColor(assistant);
  const chip = colors.quickReply || mix(accent, fg, 0.78);
  const input = colors.input || surface;
  return {
    '--wc-accent': accent,
    '--wc-on-accent': contrastColor(accent),
    '--wc-bg': bg,
    '--wc-fg': fg,
    '--wc-muted': muted,
    '--wc-line': alpha(fg, dark ? 0.1 : 0.08),
    '--wc-surface': surface,
    '--wc-header-glass': alpha(colors.header, 0.66),
    '--wc-header-fg': contrastColor(colors.header),
    '--wc-header-icon-bg': headerIcon,
    '--wc-header-icon-fg': contrastColor(headerIcon),
    '--wc-dock-glass': alpha(bg, 0.8),
    '--wc-drawer-bg': alpha(surface, 0.97),
    '--wc-user-bg': colors.userBubble,
    '--wc-user-fg': contrastColor(colors.userBubble),
    '--wc-assistant-bg': assistant,
    '--wc-assistant-fg': assistantFg,
    '--wc-assistant-line': colors.assistantBorder || mix(assistantFg, assistant, 0.08),
    '--wc-chip': chip,
    '--wc-chip-bg': mix(chip, bg, 0.07),
    '--wc-chip-line': mix(chip, bg, 0.26),
    '--wc-vote-bg': mix(accent, bg, 0.14),
    '--wc-vote-fg': mix(accent, fg, 0.78),
    '--wc-input-bg': input,
    '--wc-input-fg': contrastColor(input),
    '--wc-input-line': mix(accent, input, 0.16),
    '--wc-row-active': mix(accent, surface, 0.09),
    '--wc-hover': alpha(accent, 0.14),
    '--wc-dot': mix(muted, bg, 0.6),
    // The solid thumbs: before a vote, and the one not chosen after it.
    '--wc-thumb-idle': mix(muted, bg, 0.5),
    '--wc-thumb-off': mix(muted, bg, 0.22),
    '--wc-danger': dark ? '#ff8a93' : '#c42b36',
    '--wc-scrim': dark ? 'rgba(0, 0, 0, .45)' : 'rgba(20, 18, 40, .3)',
    '--wc-gate': alpha(bg, 0.58),
  };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('') || '?';
}

/** A locale for Intl, or undefined (the browser's) for `other` and anything Intl refuses. */
function localeOf(language: string): string | undefined {
  if (!language || language === 'other') return undefined;
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([language])[0];
  } catch {
    return undefined;
  }
}

/** When a past conversation last changed, the way the menu lists it: a time today, "Yesterday", then a date. */
function whenLabel(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const locale = localeOf(language);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString() && typeof Intl.RelativeTimeFormat === 'function') {
    const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-1, 'day');
    return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1);
  }
  return date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

/** One line of a message for the menu: Markdown marks dropped, whitespace folded, cut short. */
function oneLine(text: string, max = 90): string {
  const line = text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

function formatTime(iso: string, mode: WebchatSettings['timestamps']): string {
  if (mode === 'hidden') return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: mode === '12h' });
}

/**
 * What a visitor reads when something failed: one of the project's error
 * messages, never the error — that is for the site's developers, so it goes
 * to the console. `seed` keeps one failed message on one line across
 * re-renders; see error-messages.ts for where the lines come from.
 */
function visitorMessage(error: unknown, lines: readonly string[], seed?: string, code?: unknown, language?: string, limitKind?: 'demo' | 'preview'): string {
  // A failed reply re-renders with every update; its error was already
  // reported by the client's `error` event when it happened.
  if (seed === undefined) console.warn('[webchat]', error);
  // The owner's plan ran out: not a hiccup, so not "try again in a moment".
  const limit = code ?? (error instanceof WebchatError ? error.code : undefined);
  if (isLimitCode(limit)) return limitMessage(limit, language, limitKind);
  if (limit === 'invalid_message') return uiStrings(language).messageTooLong;
  return pickLine(lines, seed);
}

/* ── localStorage, all guarded: private mode and disabled storage must not break the chat ── */
interface StoredConversation {
  sessionId: string;
  messages: StoredMessage[];
  updatedAt: string;
}
type StoredMessage = Omit<WebchatMessage, 'tools' | 'usage'>;
/**
 * What of a message goes into the visitor's browser: what they saw, nothing
 * more. Tool activity and token usage are the agent's business, not the
 * visitor's, so they are never written.
 */
function storableMessage(message: WebchatMessage): StoredMessage {
  const { tools: _tools, usage: _usage, ...rest } = message;
  return rest;
}
const CONVERSATION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Earlier conversations the menu lists: at most this many, none older than this. */
const HISTORY_MAX = 20;
const HISTORY_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function storageRead<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}
function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable or full */
  }
}
function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** One id per browser, shared by every agent on the site; lets the Studio count returning visitors. */
const VISITOR_ID_KEY = 'webchat:userId';
/** A new visitor id. Not stored here — nothing is, until the first message (see commitStorage). */
function freshVisitorId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Drop-in chat widget: one script tag, one call, a working chat panel.
 *
 *   <script src="webchatsdk.js"></script>
 *   <script>
 *     initWebchat({ url: 'https://support-agent.example.com', projectToken: 'wc_…' });
 *   </script>
 *
 * `projectToken` is the project's public embed token, copied from the Chat
 * Studio. It is required: the agent has no default project to fall back on.
 *
 * Presentation (name, avatar, colours, greetings, privacy notice, ...) comes
 * from the agent's Chat Studio via GET /widget/config; anything passed in
 * `settings` overrides it. Everything lives in a shadow root, so the host
 * page's CSS cannot reach into the widget and the widget cannot leak styles
 * onto the page.
 */
export function initWebchat(
  urlOrOptions: string | WebchatWidgetOptions,
  maybeOptions: Omit<WebchatWidgetOptions, 'url'> = {},
): WebchatWidget {
  const options: WebchatWidgetOptions =
    typeof urlOrOptions === 'string'
      ? { ...maybeOptions, url: urlOrOptions }
      : urlOrOptions;

  if (typeof document === 'undefined') {
    throw new Error('initWebchat() needs a browser DOM. Use createWebchatClient() in Node.');
  }
  if (!options.url) {
    throw new Error('initWebchat() needs the agent URL, e.g. initWebchat({ url: "http://localhost:3210", projectToken: "wc_…" }).');
  }

  const target =
    typeof options.target === 'string'
      ? document.querySelector<HTMLElement>(options.target)
      : options.target;
  if (options.target && !target) {
    throw new Error(`initWebchat(): no element matches target ${String(options.target)}.`);
  }

  const container =
    target || !options.container
      ? undefined
      : typeof options.container === 'string'
        ? document.querySelector<HTMLElement>(options.container)
        : options.container;
  if (!target && options.container && !container) {
    throw new Error(`initWebchat(): no element matches container ${String(options.container)}.`);
  }

  const inline = Boolean(target);
  const showLauncher = options.launcher ?? !inline;
  let isOpen = options.open ?? inline;
  let destroyed = false;

  // Legacy shortcuts (title, greeting, accent, ...) become settings overrides.
  const shortcutOverrides: WebchatSettingsOverrides = {
    ...(options.title ? { agentName: options.title } : {}),
    ...(options.greeting ? { greetings: [options.greeting] } : {}),
    ...(options.placeholder ? { inputPlaceholder: options.placeholder } : {}),
    ...(options.position ? { position: options.position } : {}),
    ...(options.accent ? { colors: { launcher: options.accent, userBubble: options.accent } } : {}),
  };
  let settings = mergeSettings(DEFAULT_SETTINGS, options.settings, shortcutOverrides);

  // ── DOM ────────────────────────────────────────────────────────────────────
  const host = element('div');
  host.setAttribute('data-webchat', options.projectToken ?? 'agent');
  (target ?? container ?? document.body).append(host);
  const shadow = host.attachShadow({ mode: 'open' });

  const style = element('style');
  style.textContent = WIDGET_CSS;
  // The project's own CSS comes after the widget's, so it wins at the same specificity.
  const customStyle = element('style');
  customStyle.dataset.custom = '';
  shadow.append(style, customStyle);
  let customCssSource = '';

  const root = element('div', 'root');
  // The selector a project's custom CSS is scoped to (CUSTOM_CSS_SCOPE).
  root.dataset.webchat = '';
  root.dataset.inline = String(inline);
  root.dataset.contained = String(Boolean(container));
  root.dataset.open = String(isOpen);
  // Kept invisible until the settings are final; see `markReady` below.
  root.dataset.ready = 'false';

  const panel = element('div', 'panel');
  panel.setAttribute('role', 'dialog');

  /** Builds an icon button; its name is set in applySettings, in the widget's language. */
  const iconButton = (icon: string): HTMLButtonElement => {
    const button = element('button', 'icon-button');
    button.type = 'button';
    button.innerHTML = icon;
    return button;
  };

  // Header: menu | avatar and name, centred | close. Each side keeps its
  // place when its button is hidden, so the name stays in the middle.
  const header = element('div', 'header glass');
  const menuButton = iconButton(MENU_ICON);
  menuButton.setAttribute('aria-haspopup', 'dialog');
  menuButton.setAttribute('aria-expanded', 'false');
  const menuSlot = element('div', 'slot');
  menuSlot.append(menuButton);
  const identity = element('div', 'identity');
  const headerAvatar = element('div', 'avatar');
  const title = element('p', 'title');
  // Only a page's own subtitle is shown. The connection status ("online",
  // "disconnected", …) is not: visitors read it as noise, and a connection that
  // actually fails still says so, as a message from the agent.
  const subtitle = element('p', 'subtitle');
  subtitle.textContent = options.subtitle ?? '';
  subtitle.hidden = !options.subtitle;
  identity.append(headerAvatar, title, subtitle);
  const closeButton = iconButton(CLOSE_ICON);
  const closeSlot = element('div', 'slot');
  closeSlot.append(closeButton);
  header.append(menuSlot, identity, closeSlot);
  if (inline) closeButton.hidden = true;

  // The conversation scrolls under the header and the composer; the message blocks live in `thread`.
  const log = element('div', 'log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  const stack = element('div', 'stack');
  const thread = element('div', 'thread');
  stack.append(thread);
  // The AI notice: in the chat window, right under the header, above the messages (it scrolls with them).
  const disclaimer = element('p', 'disclaimer');
  log.append(disclaimer, stack);

  const dock = element('div', 'dock glass');
  const composer = element('form', 'composer');
  const input = element('input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.maxLength = MAX_MESSAGE_CHARS;
  const sendButton = element('button');
  sendButton.type = 'submit';
  composer.append(input, sendButton);
  const watermark = element('div', 'watermark');
  dock.append(composer, watermark);

  // The menu: a new conversation, and the earlier ones kept in this browser.
  const scrim = element('div', 'scrim');
  const drawer = element('div', 'drawer');
  drawer.setAttribute('role', 'dialog');
  const drawerHead = element('div', 'drawer-head');
  const drawerTitle = element('h2');
  const drawerClose = iconButton(CLOSE_ICON);
  drawerHead.append(drawerTitle, drawerClose);
  const newSessionButton = element('button', 'new-session');
  newSessionButton.type = 'button';
  const newSessionLabel = element('span');
  newSessionButton.innerHTML = PLUS_ICON;
  newSessionButton.append(newSessionLabel);
  const historyHead = element('div', 'history-head');
  const historyLabel = element('b');
  const historyHint = element('span');
  historyHead.append(historyLabel, historyHint);
  const historyList = element('div', 'history');
  historyList.setAttribute('role', 'list');
  const deleteAllButton = element('button', 'delete-all');
  deleteAllButton.type = 'button';
  const deleteAllLabel = element('span');
  deleteAllButton.innerHTML = TRASH_ALL_ICON;
  deleteAllButton.append(deleteAllLabel);
  drawer.append(drawerHead, newSessionButton, historyHead, historyList, deleteAllButton);

  const gate = element('div', 'gate');
  const gateCard = element('div', 'gate-card');
  const gateTitle = element('h3');
  const gateText = element('p');
  gateCard.append(gateTitle, gateText);
  const gateAccept = element('button');
  gateAccept.type = 'button';
  gate.append(gateCard, gateAccept);
  gate.hidden = true;

  const scrollDown = element('button', 'scroll-down');
  scrollDown.type = 'button';
  scrollDown.innerHTML = ARROW_DOWN_ICON;
  scrollDown.dataset.shown = 'false';

  panel.append(log, scrollDown, header, dock, scrim, drawer, gate);
  panel.hidden = !isOpen;

  const teaser = element('div', 'teaser');
  teaser.setAttribute('role', 'button');
  const teaserText = element('span');
  const teaserClose = element('button', 'teaser-close', '×');
  teaserClose.type = 'button';
  teaserClose.setAttribute('aria-label', 'Dismiss');
  teaser.append(teaserText, teaserClose);
  teaser.hidden = true;

  const launcher = element('button', 'launcher');
  launcher.type = 'button';
  launcher.innerHTML = CHAT_ICON;
  launcher.hidden = !showLauncher;

  root.dataset.menu = 'closed';
  root.append(panel, teaser, launcher);
  shadow.append(root);

  /** The widget's own words, in the project's language; set again with the settings. */
  let strings: UiStrings = uiStrings(settings.language);
  launcher.setAttribute('aria-label', isOpen ? strings.closeChat : strings.openChat);

  /**
   * The log is padded by the header's and the composer's heights, so the first
   * and last messages are never hidden under them. Both change with the
   * settings (subtitle, watermark) and the phone's safe areas, so they are
   * measured rather than assumed. A closed panel measures 0: kept as it was.
   */
  const measure = (): void => {
    if (header.offsetHeight > 0) root.style.setProperty('--wc-head-h', `${header.offsetHeight}px`);
    if (dock.offsetHeight > 0) root.style.setProperty('--wc-dock-h', `${dock.offsetHeight}px`);
    if (pinned) scrollToEnd();
    else syncPinned();
  };
  let pinned = true;
  let gliding = false;
  function setPinned(value: boolean): void {
    pinned = value;
    scrollDown.dataset.shown = String(!value);
  }
  function syncPinned(): void {
    if (log.clientHeight === 0) return;
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
    if (atEnd) gliding = false;
    if (atEnd || !gliding) setPinned(atEnd);
  }
  log.addEventListener('scroll', syncPinned, { passive: true });
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    log.addEventListener(type, () => { gliding = false; }, { passive: true });
  }
  scrollDown.addEventListener('click', () => {
    gliding = true;
    setPinned(true);
    if (typeof log.scrollTo === 'function') log.scrollTo({ top: log.scrollHeight, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    else scrollToEnd();
  });
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined;
  sizes?.observe(header);
  sizes?.observe(dock);
  sizes?.observe(stack);
  sizes?.observe(log);

  // ── client ─────────────────────────────────────────────────────────────────
  const {
    settings: _settings, fetchConfig: _fetch, title: _t, subtitle: _s, greeting: _g, placeholder: _p,
    position: _pos, target: _target, container: _container, launcher: _l, open: _o, connectOn, accent: _a, storageKey: _k, previewError: _pe,
    ...clientOptions
  } = options;
  // Nothing is written to the visitor's browser until they send their first
  // message (see commitStorage). A returning visitor who has engaged before is
  // recognised by the id that first message left behind, so they still resume
  // their conversation and count as returning. Reads stay open throughout;
  // only writes wait, through these two wrappers that shadow the module helpers.
  const rememberedUserId = clientOptions.userId ? undefined : storageRead<string>(VISITOR_ID_KEY);
  const userId = clientOptions.userId ?? rememberedUserId ?? freshVisitorId();
  let canStore = Boolean(rememberedUserId);
  const storageWrite = (key: string, value: unknown): void => {
    if (canStore) writeStorage(key, value);
  };
  const storageRemove = (key: string): void => {
    if (canStore) removeStorage(key);
  };

  // The storage namespace is per agent; until the config tells us the agent id
  // we use whatever the embed said.
  let storageBase = `webchat:${options.storageKey ?? options.projectToken ?? 'default'}`;
  const conversationKey = () => `${storageBase}:conversation`;
  const privacyKey = () => `${storageBase}:privacy`;
  const teaserKey = () => `${storageBase}:teaser`;
  /** Set while a floating panel is open, so the next page opens it again; see restoreOpenPanel. */
  const openKey = () => `${storageBase}:open`;
  /** Floating panels only (an inline one is always open), and only alongside a kept conversation. */
  const remembersOpen = () => !inline && settings.persistConversation;
  // Fixed at start, unlike the keys above: it is read on the day the agent is
  // down, when no config arrives to say which agent this is.
  const errorMessagesKey = `${storageBase}:error-messages`;
  /** The project's lines in its chosen tone, else the ones this browser last received, else English. */
  const errorLines = (): string[] => {
    const current = toneLines(settings.errorMessages);
    if (current.length > 0) return current;
    const remembered = storageRead<string[]>(errorMessagesKey);
    return Array.isArray(remembered) ? remembered.filter((line) => typeof line === 'string' && line.trim() !== '') : [];
  };

  let restoredSessionId: string | undefined = clientOptions.sessionId;
  const client = new WebchatClient({ ...clientOptions, userId, sessionId: restoredSessionId });

  /** Agent messages also carry tool labels and a meta row (rating); visitor messages are only a bubble. */
  interface AgentParts { tools: HTMLElement; meta: HTMLElement; feedback: HTMLElement; replies: HTMLElement }
  const rendered = new Map<string, { wrapper: HTMLElement; bubble: HTMLElement; time: HTMLElement; agent?: AgentParts }>();
  /** Consecutive messages from one side share a block: one avatar and time, many bubbles. */
  interface MessageGroup { role: 'user' | 'assistant'; node: HTMLElement; body: HTMLElement; time: HTMLElement }
  let openGroup: MessageGroup | undefined;
  let greetingGroup: MessageGroup | undefined;
  let greetingCount = 0;
  let privacyAccepted = false;
  let teaserTimer: ReturnType<typeof setTimeout> | undefined;

  // ── settings → DOM ─────────────────────────────────────────────────────────
  /** Scopes the project's CSS to the widget and puts it in; CSS it cannot read is left out. */
  function applyCustomCss(source: string): void {
    if (source === customCssSource) return;
    customCssSource = source;
    try {
      customStyle.textContent = source.trim() ? scopeCustomCss(source) : '';
    } catch (err) {
      customStyle.textContent = '';
      console.warn(`[webchat] The custom CSS was left out. ${(err as Error).message}`);
    }
  }

  function applySettings(): void {
    const { colors } = settings;
    root.dataset.position = inline ? 'bottom-right' : settings.position;
    root.dataset.bubbles = settings.bubbleStyle;
    root.dataset.avatars = String(settings.showAvatarOnMessages);
    root.dataset.timestamps = settings.timestamps;
    root.dataset.feedback = FEEDBACK_STYLES.includes(settings.feedbackStyle ?? '') ? settings.feedbackStyle! : 'ghost';
    // An image avatar sits on no circle unless a header icon colour was chosen.
    root.dataset.headerIcon = colors.headerIcon ? 'set' : 'auto';
    for (const [name, value] of Object.entries(panelColors(colors))) root.style.setProperty(name, value);
    root.style.setProperty('--wc-panel-w', `${panelSize(settings.panelWidth, PANEL_SIZE.width, PANEL_SIZE.minWidth, PANEL_SIZE.maxWidth)}px`);
    root.style.setProperty('--wc-panel-h', `${panelSize(settings.panelHeight, PANEL_SIZE.height, PANEL_SIZE.minHeight, PANEL_SIZE.maxHeight)}px`);
    applyCustomCss(settings.customCss ?? '');

    strings = uiStrings(settings.language);
    panel.setAttribute('aria-label', settings.agentName);
    title.textContent = settings.agentName;
    renderAvatar(headerAvatar);
    for (const node of root.querySelectorAll<HTMLElement>('.side-avatar')) renderAvatar(node);
    headerAvatar.hidden = !settings.showAvatarInHeader;
    closeButton.setAttribute('aria-label', strings.closeChat);
    launcher.setAttribute('aria-label', isOpen ? strings.closeChat : strings.openChat);
    input.setAttribute('aria-label', strings.message);
    scrollDown.setAttribute('aria-label', strings.scrollDown);
    scrollDown.title = strings.scrollDown;

    // The menu holds a new conversation and the earlier ones; with neither, there is no menu.
    menuButton.setAttribute('aria-label', strings.openMenu);
    menuButton.hidden = !settings.showNewChatButton && !settings.persistConversation;
    drawer.setAttribute('aria-label', strings.menuTitle);
    drawerTitle.textContent = strings.menuTitle;
    drawerClose.setAttribute('aria-label', strings.closeMenu);
    newSessionLabel.textContent = settings.newChatButtonText.trim() || 'Start a new chat';
    newSessionButton.hidden = !settings.showNewChatButton;
    historyLabel.textContent = strings.history;
    historyHint.textContent = strings.swipeHint;
    deleteAllLabel.textContent = strings.deleteAll;
    historyHead.hidden = !settings.persistConversation;
    historyList.hidden = !settings.persistConversation;
    deleteAllButton.hidden = !settings.persistConversation;
    if (menuButton.hidden) closeMenu();
    else if (root.dataset.menu === 'open') renderHistory();

    disclaimer.replaceChildren(renderLimitedHtml(settings.disclaimer.text));
    disclaimer.hidden = !settings.disclaimer.enabled || !disclaimer.textContent?.trim();

    watermark.replaceChildren(renderLimitedHtml(settings.watermark.html));
    watermark.hidden = !settings.watermark.enabled || !watermark.textContent?.trim();

    input.placeholder = settings.inputPlaceholder;
    renderSendButton();

    gateTitle.textContent = settings.privacy.title;
    gateText.replaceChildren(renderLimitedHtml(settings.privacy.content));
    gateAccept.textContent = settings.privacy.acceptLabel;
    privacyAccepted = !settings.privacy.enabled || Boolean(storageRead<string>(privacyKey()));
    gate.hidden = privacyAccepted;
    root.dataset.gated = String(!privacyAccepted);
    syncGate();

    teaserText.textContent = settings.teaser.text;
    renderLauncher();

    renderGreetings();
    for (const message of client.messages) renderMessage(message);
    scheduleTeaser();
  }

  /**
   * What the launcher wears, most specific first: an image of your own, then a
   * built-in glyph, then a word or two instead of one ("Ask AI"), then the
   * agent's avatar — and the bubble when nothing was chosen. A text launcher
   * grows into a pill instead of staying a circle.
   *
   * Text sits *below* the glyph on purpose: the Studio keeps whatever label
   * was typed, so choosing a glyph must not mean losing it.
   */
  function renderLauncher(): void {
    const chose = Boolean(settings.launcherIcon || settings.launcherText.trim());
    const character = !settings.launcherIconUrl && !chose && isAvatarCharacter(settings.avatarCharacter) ? settings.avatarCharacter : undefined;
    const url = settings.launcherIconUrl || (chose ? '' : settings.avatarUrl);
    const label = url || character || settings.launcherIcon ? '' : settings.launcherText.trim();
    launcher.dataset.text = String(Boolean(label));
    launcher.dataset.icon = 'false';
    launcher.dataset.character = String(Boolean(character));
    launcher.replaceChildren();
    if (character) {
      launcher.innerHTML = avatarSvg(character, settings.colors.launcher);
    } else if (url) {
      const img = element('img');
      img.src = url;
      img.alt = '';
      launcher.append(img);
    } else if (label) {
      const glyph = settings.launcherTextIcon ? LAUNCHER_ICONS[settings.launcherTextIcon] ?? LAUNCHER_ICONS.bubble! : '';
      launcher.dataset.icon = String(Boolean(glyph));
      if (glyph) launcher.innerHTML = strokeIcon(glyph);
      const span = element('span');
      span.textContent = label;
      launcher.append(span);
    } else {
      launcher.innerHTML = strokeIcon(LAUNCHER_ICONS[settings.launcherIcon] ?? LAUNCHER_ICONS.bubble!);
    }
  }

  /** Text label, or the arrow icon with the label as its accessible name. */
  function renderSendButton(): void {
    const label = settings.sendButtonText.trim() || 'Send';
    const asIcon = settings.sendButtonStyle === 'icon';
    sendButton.classList.toggle('icon-send', asIcon);
    sendButton.setAttribute('aria-label', label);
    sendButton.title = asIcon ? label : '';
    if (asIcon) sendButton.innerHTML = SEND_ICON;
    else sendButton.textContent = label;
  }

  function renderAvatar(node: HTMLElement): void {
    const character = isAvatarCharacter(settings.avatarCharacter) ? settings.avatarCharacter : undefined;
    const url = settings.avatarUrl;
    node.replaceChildren();
    node.classList.toggle('image', Boolean(character || url));
    node.classList.toggle('character', Boolean(character));
    if (character) {
      node.innerHTML = avatarSvg(character, settings.colors.launcher);
    } else if (url) {
      const img = element('img');
      img.src = url;
      img.alt = '';
      node.append(img);
    } else {
      node.textContent = initials(settings.agentName);
    }
  }

  function renderGreetings(): void {
    for (let index = 0; index < greetingCount; index += 1) rendered.delete(`greeting-${index}`);
    greetingGroup?.node.remove();
    greetingGroup = undefined;
    greetingCount = 0;
    for (const [index, greeting] of settings.greetings.entries()) {
      if (!greeting.trim()) continue;
      greetingGroup ??= createGroup('assistant', new Date().toISOString(), 'prepend', true);
      appendBubble('assistant', greeting, `greeting-${index}`, new Date().toISOString(), greetingGroup);
      greetingCount += 1;
    }
    greetingGroup?.body.append(quickReplyRow(settings.quickReplies ?? []));
  }

  /**
   * Quick-reply buttons stay where they were drawn — under the greetings, or
   * under the reply that suggested them — and stay clickable: a click while
   * the agent is answering is queued like a typed message. A text button
   * sends its label; a link opens in a new tab. Hidden behind the privacy
   * notice by CSS (data-gated).
   */
  function quickReplyRow(replies: QuickReply[]): HTMLElement {
    const row = element('div', 'quick-replies');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', strings.suggested);
    fillQuickReplies(row, replies);
    return row;
  }

  function fillQuickReplies(row: HTMLElement, replies: QuickReply[]): void {
    row.replaceChildren();
    for (const reply of replies) {
      if (!reply.label.trim()) continue;
      if (reply.type === 'link') {
        if (!/^https?:\/\//i.test(reply.url)) continue;
        const link = element('a', 'quick-reply link', reply.label);
        link.href = reply.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.insertAdjacentHTML('beforeend', EXTERNAL_ICON);
        row.append(link);
      } else {
        const button = element('button', 'quick-reply', reply.label);
        button.type = 'button';
        button.addEventListener('click', () => sendText(reply.label));
        row.append(button);
      }
    }
    row.hidden = row.childElementCount === 0;
  }

  let outageTurn = 0;
  /**
   * One visitor message under `previewError`: shown like any other, answered by
   * the typing dots, then failed with an error message — never sent. The
   * bubbles are not messages of the conversation, so nothing persists them.
   */
  function simulateOutage(text: string): void {
    const at = new Date().toISOString();
    const id = `outage-${(outageTurn += 1)}`;
    appendBubble('user', text, `${id}-visitor`, at);
    const reply = appendBubble('assistant', '', `${id}-reply`, at);
    const entry = rendered.get(`${id}-reply`)!;
    rendered.delete(`${id}-visitor`);
    rendered.delete(`${id}-reply`);
    reply.dataset.status = 'streaming';
    showTyping(entry.bubble);
    setTimeout(() => {
      reply.dataset.status = 'error';
      setAgentText(entry.bubble, pickLine(errorLines()));
      scrollToEnd();
    }, 900);
  }

  /**
   * A block of messages: the agent's avatar beside it, the time above the
   * bubbles — "Name · time" on the greetings, which open the conversation.
   */
  function createGroup(role: 'user' | 'assistant', createdAt: string, where: 'append' | 'prepend' = 'append', named = false): MessageGroup {
    const node = element('div', 'group');
    node.dataset.role = role;
    if (role === 'assistant') {
      const avatar = element('div', 'avatar side-avatar');
      avatar.setAttribute('aria-hidden', 'true');
      renderAvatar(avatar);
      node.append(avatar);
    }
    const main = element('div', 'group-main');
    const head = element('div', 'group-head');
    const time = element('span', 'time', formatTime(createdAt, settings.timestamps));
    if (named) head.append(element('span', 'who', `${settings.agentName} · `));
    head.append(time);
    const body = element('div', 'group-body');
    main.append(head, body);
    node.append(main);
    if (where === 'prepend') thread.prepend(node);
    else thread.append(node);
    return { role, node, body, time };
  }

  /** The three dots, in the bubble the reply will fill. */
  function showTyping(bubble: HTMLElement): void {
    bubble.classList.remove('md');
    bubble.classList.add('is-typing');
    bubble.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
    bubble.firstElementChild?.setAttribute('aria-label', strings.typing);
  }

  function appendBubble(role: 'user' | 'assistant', text: string, id: string, createdAt: string, into?: MessageGroup): HTMLElement {
    let group = into;
    if (!group) {
      if (openGroup?.role !== role) openGroup = createGroup(role, createdAt);
      group = openGroup;
    }
    const lead = group.body.childElementCount === 0;
    const wrapper = element('div', 'msg');
    wrapper.dataset.role = role;
    const bubble = element('div', 'bubble');
    if (role === 'assistant' && text !== '') setAgentText(bubble, text);
    else bubble.textContent = text;
    wrapper.append(bubble);
    // The time belongs to the block; only its first message writes it.
    const time = lead ? group.time : element('span', 'time');
    let agent: AgentParts | undefined;
    if (role === 'assistant') {
      agent = { tools: element('div', 'tools'), meta: element('div', 'meta'), feedback: element('span', 'feedback'), replies: quickReplyRow([]) };
      agent.meta.append(agent.feedback);
      agent.meta.hidden = true;
      wrapper.append(agent.tools, agent.meta, agent.replies);
    }
    group.body.append(wrapper);
    rendered.set(id, { wrapper, bubble, time, agent });
    scrollToEnd();
    return wrapper;
  }

  /**
   * Everything the agent side says — replies, greetings, error notices — is
   * Markdown. Only the visitor's own text stays literal.
   */
  function setAgentText(bubble: HTMLElement, text: string, format: MessageFormat = settings.messageFormat ?? 'markdown'): void {
    bubble.classList.remove('is-typing');
    bubble.dataset.format = format;
    if (format === 'raw') {
      bubble.classList.remove('md');
      bubble.textContent = text;
      return;
    }
    bubble.classList.add('md');
    bubble.replaceChildren(format === 'html' ? renderHtml(text) : renderMarkdown(text));
  }

  function scrollToEnd(): void {
    setPinned(true);
    log.scrollTop = log.scrollHeight;
  }

  function renderMessage(message: WebchatMessage): void {
    let entry = rendered.get(message.id);
    if (!entry) {
      appendBubble(message.role, '', message.id, message.createdAt);
      entry = rendered.get(message.id)!;
    }

    entry.wrapper.dataset.status = message.status;
    entry.time.textContent = formatTime(message.createdAt, settings.timestamps);

    // A failed reply never shows why it failed — see visitorMessage().
    const failure = message.error !== undefined ? visitorMessage(message.error, errorLines(), message.id, message.errorCode, settings.language, message.errorLimit) : undefined;
    if (message.status === 'streaming' && message.text === '') {
      // Nothing to show yet — the agent is thinking or running a tool.
      showTyping(entry.bubble);
    } else if (message.role === 'assistant') {
      // What arrived before a failure stays; the error reads as the agent's next line.
      if (message.text !== '') setAgentText(entry.bubble, message.text);
      else setAgentText(entry.bubble, failure ?? '', 'markdown');
      if (failure !== undefined && message.text !== '') entry.bubble.append(renderMarkdown(failure));
    } else {
      entry.bubble.classList.remove('md', 'is-typing');
      entry.bubble.textContent = failure ?? message.text;
    }

    const agent = entry.agent;
    if (agent) renderAgentParts(agent, message);
    if (pinned) scrollToEnd();
    persist();
  }

  /** Tool labels and rating buttons under an agent message; an empty row is hidden so it adds no gap. */
  function renderAgentParts(agent: AgentParts, message: WebchatMessage): void {
    const labels = settings.showTools ? [...new Set(message.tools.map((tool) => tool.label))] : [];
    agent.tools.replaceChildren(...labels.map((label) => element('span', 'tool', label)));
    agent.tools.hidden = labels.length === 0;

    const canRate = settings.feedbackEnabled && message.status === 'complete';
    agent.feedback.replaceChildren();
    // Set once a rating was given: the solid style dims the other thumb, the pill tints its outline.
    agent.feedback.dataset.voted = String(Boolean(message.feedback));
    if (canRate) {
      for (const rating of ['up', 'down'] as const) {
        // The pill's divider; CSS shows it only in that style.
        if (rating === 'down') agent.feedback.append(element('span', 'feedback-sep'));
        // `.thumb-up` / `.thumb-down`: documented selectors for custom CSS.
        const button = element('button', `thumb thumb-${rating}`);
        button.type = 'button';
        button.innerHTML = rating === 'up' ? THUMB_UP : THUMB_DOWN;
        button.setAttribute('aria-label', rating === 'up' ? strings.helpful : strings.notHelpful);
        button.setAttribute('aria-pressed', String(message.feedback === rating));
        button.addEventListener('click', () => {
          client.feedback(message.id, message.feedback === rating ? null : rating);
        });
        agent.feedback.append(button);
      }
    }
    agent.meta.hidden = !canRate;
    // Follow-ups stay under the reply that suggested them, once it is complete.
    fillQuickReplies(agent.replies, message.status === 'complete' ? message.quickReplies ?? [] : []);
  }

  function persist(): void {
    if (!settings.persistConversation) return;
    const sessionId = client.sessionId;
    const messages = client.messages
      .filter((message) => message.status === 'complete' || message.status === 'error')
      .map(storableMessage);
    if (!sessionId || messages.length === 0) return;
    storageWrite(conversationKey(), { sessionId, messages, updatedAt: new Date().toISOString() } satisfies StoredConversation);
  }

  /**
   * The first message is the moment the visitor engages — and the first moment
   * anything is written to their browser. It opens storage, then lays down the
   * visitor id (so the next visit resumes and counts as returning), remembers an
   * accepted privacy notice, caches the agent's error lines for a future outage,
   * and persists the conversation. Every later write flows through on its own.
   */
  function commitStorage(): void {
    if (canStore) return;
    canStore = true;
    if (!clientOptions.userId) storageWrite(VISITOR_ID_KEY, userId);
    if (settings.privacy.enabled && privacyAccepted) storageWrite(privacyKey(), new Date().toISOString());
    const lines = toneLines(settings.errorMessages);
    if (lines.length > 0) storageWrite(errorMessagesKey, lines);
    if (isOpen && remembersOpen()) storageWrite(openKey(), true);
    persist();
  }

  function restoreConversation(): void {
    if (!settings.persistConversation || clientOptions.sessionId) return;
    const stored = storageRead<StoredConversation>(conversationKey());
    if (!stored?.sessionId || !Array.isArray(stored.messages)) return;
    if (Date.now() - new Date(stored.updatedAt).getTime() > CONVERSATION_MAX_AGE_MS) {
      storageRemove(conversationKey());
      return;
    }
    restoredSessionId = stored.sessionId;
    (client as unknown as { options: WebchatClientOptions }).options.sessionId = stored.sessionId;
    client.restore(stored.messages);
    for (const message of client.messages) renderMessage(message);
  }

  // ── history: earlier conversations, kept in this browser for the menu ──────
  // The conversation in progress lives under conversationKey(); starting a new
  // one moves it here, and opening one from here moves it back. Kept only when
  // the project persists conversations, and written (like everything else)
  // only once the visitor has sent a first message.
  const historyKey = () => `${storageBase}:history`;

  function readHistory(): StoredConversation[] {
    const stored = storageRead<StoredConversation[]>(historyKey());
    if (!Array.isArray(stored)) return [];
    const cutoff = Date.now() - HISTORY_MAX_AGE_MS;
    return stored
      .filter((entry) => entry && typeof entry.sessionId === 'string' && Array.isArray(entry.messages) && new Date(entry.updatedAt).getTime() > cutoff)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  function writeHistory(entries: StoredConversation[]): void {
    if (entries.length === 0) storageRemove(historyKey());
    else storageWrite(historyKey(), entries.slice(0, HISTORY_MAX));
  }

  /** The conversation on screen, as it would be stored; undefined until the visitor has said something. */
  function currentConversation(): StoredConversation | undefined {
    const sessionId = client.sessionId;
    const messages = client.messages.filter((message) => message.status === 'complete' || message.status === 'error').map(storableMessage);
    if (!sessionId || !messages.some((message) => message.role === 'user')) return undefined;
    return { sessionId, messages, updatedAt: messages[messages.length - 1]!.createdAt };
  }

  /** Puts the conversation on screen into the history, newest first. */
  function archiveCurrent(): void {
    if (!settings.persistConversation) return;
    const current = currentConversation();
    if (!current) return;
    writeHistory([current, ...readHistory().filter((entry) => entry.sessionId !== current.sessionId)]);
  }

  /** Empties the log down to the greetings, for a new or a reopened conversation. */
  function clearConversationView(): void {
    for (const [id, entry] of rendered) {
      if (!id.startsWith('greeting-')) {
        entry.wrapper.remove();
        rendered.delete(id);
      }
    }
    // The outage preview's bubbles are not tracked in `rendered`; clear them too.
    const greetings = new Set([...rendered.values()].map((entry) => entry.wrapper));
    for (const node of thread.querySelectorAll<HTMLElement>('.msg')) if (!greetings.has(node)) node.remove();
    for (const group of [...thread.children]) if (!group.querySelector('.msg')) group.remove();
    openGroup = undefined;
    if (greetingGroup && !greetingGroup.node.isConnected) greetingGroup = undefined;
    notice = undefined;
  }

  /** Opens an earlier conversation: the one on screen goes into the history in its place. */
  function resumeConversation(sessionId: string): void {
    const target = readHistory().find((entry) => entry.sessionId === sessionId);
    if (!target) return;
    archiveCurrent();
    writeHistory(readHistory().filter((entry) => entry.sessionId !== sessionId));
    client.resume(target.sessionId, target.messages);
    clearConversationView();
    // Each render also stores it again as the conversation in progress.
    for (const message of client.messages) renderMessage(message);
    closeMenu();
    if (isOpen) connect();
  }

  /** Forgets one conversation in this browser; the one on screen is replaced by a new one. */
  function deleteConversation(sessionId: string): void {
    if (sessionId === client.sessionId) startOver();
    else writeHistory(readHistory().filter((entry) => entry.sessionId !== sessionId));
    renderHistory();
  }

  function deleteAllConversations(): void {
    writeHistory([]);
    if (currentConversation()) startOver();
    renderHistory();
  }

  /** The rows of the menu: the conversation on screen first, then the history. */
  function renderHistory(): void {
    swiped = undefined;
    historyList.replaceChildren();
    if (!settings.persistConversation) return;
    const current = currentConversation();
    const entries = [...(current ? [current] : []), ...readHistory().filter((entry) => entry.sessionId !== current?.sessionId)];
    for (const entry of entries) historyList.append(historyRow(entry, entry === current));
    if (entries.length === 0) historyList.append(element('p', 'history-empty', strings.noHistory));
    deleteAllButton.disabled = entries.length === 0;
  }

  let swiped: HTMLElement | undefined;
  function setSwiped(row: HTMLElement | undefined): void {
    if (swiped && swiped !== row) swiped.dataset.swiped = 'false';
    swiped = row;
    if (row) row.dataset.swiped = 'true';
  }

  /**
   * One conversation in the menu: its first question, when it last changed,
   * and how it ended. Tap opens it; swiped left (finger or mouse) it shows its
   * delete button; the Delete key deletes it straight away.
   */
  function historyRow(entry: StoredConversation, active: boolean): HTMLElement {
    const item = element('div', 'hist-item');
    item.setAttribute('role', 'listitem');
    const firstQuestion = entry.messages.find((message) => message.role === 'user')?.text ?? '';
    const last = entry.messages[entry.messages.length - 1]?.text ?? '';
    const remove = element('button', 'hist-delete');
    remove.type = 'button';
    remove.innerHTML = TRASH_ICON;
    remove.append(strings.delete);
    remove.setAttribute('aria-label', `${strings.delete}: ${oneLine(firstQuestion, 60)}`);
    remove.addEventListener('click', () => deleteConversation(entry.sessionId));

    const row = element('button', 'hist-row');
    row.type = 'button';
    row.dataset.active = String(active);
    if (active) row.setAttribute('aria-current', 'true');
    const top = element('span', 'hist-top');
    top.append(element('span', 'hist-title', oneLine(firstQuestion, 80)), element('span', 'hist-when', whenLabel(entry.updatedAt, settings.language)));
    row.append(top, element('span', 'hist-preview', oneLine(last)));

    let pointer: number | undefined;
    let startX = 0;
    let startY = 0;
    let base = 0;
    let offset = 0;
    let dragging = false;
    let dragged = false;
    row.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      pointer = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      base = row.dataset.swiped === 'true' ? -SWIPE_PX : 0;
      offset = base;
      dragging = false;
    });
    row.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      const dx = event.clientX - startX;
      if (!dragging) {
        // A vertical move is the list scrolling, not a swipe.
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - startY)) return;
        dragging = true;
        row.dataset.dragging = 'true';
        row.setPointerCapture?.(event.pointerId);
      }
      offset = Math.min(0, Math.max(-SWIPE_PX - 24, base + dx));
      row.style.transform = `translateX(${offset}px)`;
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = undefined;
      if (!dragging) return;
      dragging = false;
      dragged = true;
      row.dataset.dragging = 'false';
      row.style.transform = '';
      setSwiped(offset < -SWIPE_PX / 2 ? row : undefined);
      if (row !== swiped) row.dataset.swiped = 'false';
    };
    row.addEventListener('pointerup', release);
    row.addEventListener('pointercancel', release);
    row.addEventListener('click', () => {
      // The click that ends a swipe is not a tap.
      if (dragged) {
        dragged = false;
        return;
      }
      if (row.dataset.swiped === 'true') return setSwiped(undefined);
      if (active) closeMenu();
      else resumeConversation(entry.sessionId);
    });
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Delete') deleteConversation(entry.sessionId);
    });
    item.append(remove, row);
    return item;
  }

  function openMenu(): void {
    renderHistory();
    root.dataset.menu = 'open';
    menuButton.setAttribute('aria-expanded', 'true');
    // preventScroll: the drawer is still sliding in, and a focus that scrolls would jump it into place.
    (newSessionButton.hidden ? drawerClose : newSessionButton).focus({ preventScroll: true });
  }

  function closeMenu(): void {
    if (root.dataset.menu !== 'open') return;
    root.dataset.menu = 'closed';
    menuButton.setAttribute('aria-expanded', 'false');
    setSwiped(undefined);
    if (shadow.activeElement && drawer.contains(shadow.activeElement)) menuButton.focus({ preventScroll: true });
  }

  client.on('message', renderMessage);
  client.on('ready', persist);
  client.on('error', (error) => {
    // `busy` and per-turn failures already show up on the message itself; a
    // cancelled turn is one the visitor or the widget chose to end.
    if (error.code === 'busy' || error.code === 'cancelled' || error.details?.messageId) return;
    showError(error);
  });

  // ── teaser ─────────────────────────────────────────────────────────────────
  function scheduleTeaser(): void {
    clearTimeout(teaserTimer);
    teaser.hidden = true;
    if (inline || !showLauncher || !settings.teaser.enabled || !settings.teaser.text.trim()) return;
    if (isOpen || client.messages.length > 0 || storageRead<string>(teaserKey())) return;
    teaserTimer = setTimeout(() => {
      if (!isOpen && client.messages.length === 0 && !destroyed) teaser.hidden = false;
    }, Math.max(0, settings.teaser.delayMs));
  }
  teaser.addEventListener('click', (event) => {
    if (event.target === teaserClose) return;
    teaser.hidden = true;
    open();
  });
  teaserClose.addEventListener('click', () => {
    teaser.hidden = true;
    storageWrite(teaserKey(), new Date().toISOString());
  });

  // ── privacy gate ───────────────────────────────────────────────────────────
  /** While the notice shows, the chat behind it is only a picture: no focus, no clicks, nothing read aloud. */
  function syncGate(): void {
    for (const part of [log, header, dock]) {
      part.toggleAttribute('inert', !privacyAccepted);
      if (privacyAccepted) part.removeAttribute('aria-hidden');
      else part.setAttribute('aria-hidden', 'true');
    }
  }

  gateAccept.addEventListener('click', () => {
    privacyAccepted = true;
    storageWrite(privacyKey(), new Date().toISOString());
    gate.hidden = true;
    root.dataset.gated = 'false';
    syncGate();
    input.focus();
  });

  // ── behaviour ──────────────────────────────────────────────────────────────
  let notice: HTMLElement | undefined;
  let noticeTurn = 0;
  /**
   * A failure that is not a reply (the connection, a send that never became a
   * message) reads like one anyway: a message from the agent, in its own
   * words. It is not part of the conversation, so nothing persists it; and
   * while nothing else has been said since, a new failure rewrites it rather
   * than stacking another under it.
   */
  function showError(error: unknown): void {
    if (error instanceof WebchatError && error.code === 'cancelled') return;
    const text = visitorMessage(error, errorLines(), undefined, undefined, settings.language);
    const bubble = notice?.querySelector('.bubble');
    if (notice?.isConnected && bubble && thread.lastElementChild?.contains(notice) && notice.nextElementSibling === null) {
      setAgentText(bubble as HTMLElement, text);
      scrollToEnd();
      return;
    }
    notice = appendBubble('assistant', text, `notice-${(noticeTurn += 1)}`, new Date().toISOString());
  }

  // Never before the Studio's settings have arrived: they say which transport
  // the agent wants, and a socket opened to a host that cannot hold one would
  // connect and then die.
  function connect(): void {
    // A simulated outage never reaches the agent.
    if (options.previewError) return;
    void configured.then(() => client.connect()).catch(showError);
  }

  /**
   * Full screen on a phone (see the max-width rule in widget-styles.ts) means
   * the page behind must not scroll under the visitor's finger, so its
   * overflow is held while the chat is open there and handed back after.
   */
  const phone = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 600px)') : undefined;
  let heldOverflow: string | undefined;
  function syncPageScroll(): void {
    const hold = isOpen && !inline && !container && !destroyed && Boolean(phone?.matches);
    const page = document.documentElement;
    if (hold && heldOverflow === undefined) {
      heldOverflow = page.style.overflow;
      page.style.overflow = 'hidden';
    } else if (!hold && heldOverflow !== undefined) {
      page.style.overflow = heldOverflow;
      heldOverflow = undefined;
    }
  }
  phone?.addEventListener?.('change', syncPageScroll);
  syncPageScroll();

  function open(): void {
    isOpen = true;
    root.dataset.open = 'true';
    syncPageScroll();
    panel.hidden = false;
    teaser.hidden = true;
    launcher.setAttribute('aria-label', strings.closeChat);
    measure();
    scrollToEnd();
    // Written only once the visitor has engaged (storageWrite waits for that).
    if (remembersOpen()) storageWrite(openKey(), true);
    connect();
    if (privacyAccepted) input.focus();
  }

  function close(): void {
    closeMenu();
    isOpen = false;
    root.dataset.open = 'false';
    syncPageScroll();
    panel.hidden = true;
    launcher.setAttribute('aria-label', strings.openChat);
    storageRemove(openKey());
  }

  function toggle(): void {
    if (isOpen) close();
    else open();
  }

  /** A fresh session and an empty log, without keeping the one on screen. */
  function startOver(): void {
    client.newSession();
    storageRemove(conversationKey());
    clearConversationView();
    if (isOpen) connect();
  }

  /** A new conversation; the one on screen, if the visitor said anything, goes into the history. */
  function newChat(): void {
    archiveCurrent();
    startOver();
  }

  launcher.addEventListener('click', toggle);
  closeButton.addEventListener('click', close);
  menuButton.addEventListener('click', openMenu);
  drawerClose.addEventListener('click', closeMenu);
  scrim.addEventListener('click', closeMenu);
  newSessionButton.addEventListener('click', () => {
    newChat();
    closeMenu();
    if (privacyAccepted) input.focus();
  });
  deleteAllButton.addEventListener('click', deleteAllConversations);
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (root.dataset.menu === 'open') closeMenu();
    else if (!inline) close();
  });

  // Enter sends, rather than relying on implicit form submission.
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  });

  composer.addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });

  function submit(): void {
    const text = input.value.trim();
    if (text === '' || !privacyAccepted) return;
    input.value = '';
    sendText(text);
  }

  /** A typed message, or the label of a quick reply. */
  function sendText(text: string): void {
    if (!privacyAccepted) return;
    if (options.previewError) {
      simulateOutage(text);
      return;
    }
    // First real send: this is when the visitor's browser is first written to.
    commitStorage();
    // The client queues it if the agent is still answering, so the composer stays open.
    void client
      .send(text)
      // A failure tied to a message is already shown on it, as for `error` events.
      .catch((error: unknown) => {
        if (error instanceof WebchatError && (error.details?.messageId || error.code === 'cancelled')) return;
        showError(error);
      });
  }

  // ── boot: server settings, then restore, then connect ──────────────────────
  applySettings();

  /**
   * The defaults paint a blue launcher with the built-in bubble; the agent's
   * own colour and icon only arrive with GET /widget/config a few frames
   * later. Rather than let visitors watch that swap, the widget stays
   * invisible until the settings are final — and shows itself anyway after
   * `REVEAL_TIMEOUT_MS` so a slow or unreachable config never costs the site
   * its launcher.
   */
  let revealTimer: ReturnType<typeof setTimeout> | undefined;
  function markReady(): void {
    clearTimeout(revealTimer);
    revealTimer = undefined;
    root.dataset.ready = 'true';
  }
  if (options.fetchConfig === false) markReady();
  else revealTimer = setTimeout(markReady, REVEAL_TIMEOUT_MS);

  /** GET /widget/style.css; '' when it cannot be had, and the widget shows without it. */
  async function loadCustomCss(version: string): Promise<string> {
    try {
      const query = `?projectToken=${encodeURIComponent(options.projectToken ?? '')}&v=${encodeURIComponent(version)}`;
      const response = await (clientOptions.fetch ?? globalThis.fetch)(`${options.url.replace(/\/$/, '')}/widget/style.css${query}`, {
        headers: clientOptions.headers,
      });
      return response.ok ? await response.text() : '';
    } catch {
      return '';
    }
  }

  const configured = (async () => {
    if (options.fetchConfig !== false) {
      try {
        const query = options.projectToken ? `?projectToken=${encodeURIComponent(options.projectToken)}` : '';
        const response = await (clientOptions.fetch ?? globalThis.fetch)(`${options.url.replace(/\/$/, '')}/widget/config${query}`, {
          headers: clientOptions.headers,
        });
        if (response.ok) {
          const config = (await response.json()) as { agentId?: string; webchat?: WebchatSettings; transport?: string; pageContent?: boolean; customCss?: string | null };
          // The project's own CSS is a file of its own, named by its version.
          if (config.webchat && typeof config.customCss === 'string' && config.customCss) {
            config.webchat.customCss = await loadCustomCss(config.customCss);
          }
          if (config.webchat) settings = mergeSettings(DEFAULT_SETTINGS, config.webchat, options.settings, shortcutOverrides);
          // A plan that requires the agent's watermark marks it locked, and then
          // it is the one shown — the embed's own settings do not get the last word.
          if (config.webchat?.watermark?.locked) settings = { ...settings, watermark: { ...config.webchat.watermark } };
          const lines = toneLines(settings.errorMessages);
          if (lines.length > 0) storageWrite(errorMessagesKey, lines);
          if (config.agentId && !options.storageKey && !options.projectToken) storageBase = `webchat:${config.agentId}`;
          // The embed may pin a transport; otherwise the agent's choice
          // (webchat.transport) applies, so a deployment can switch without
          // every site editing its snippet. Judged on the client's validated
          // options, where a legacy `transports` pin has already become one.
          // An older agent answers `socket`, which means auto: nothing to set.
          const current = (client as unknown as { options: WebchatClientOptions }).options;
          if (!current.transport && isTransportName(config.transport)) {
            current.transport = config.transport;
          }
          // The project uses read_current_page: send the page with each message,
          // unless the embed decided itself (`pageContent` in the options).
          if (current.pageContent === undefined && config.pageContent === true) current.pageContent = true;
        }
      } catch {
        // Offline or older agent: keep the defaults and overrides.
      }
    }
    if (destroyed) return;
    applySettings();
    markReady();
    restoreConversation();
  })();

  /**
   * A visitor who left the chat open on one page finds it open on the next,
   * mid-conversation. Not on a phone, where the open panel covers the page they
   * just navigated to; not when the embed decided with `open`; and only when
   * there is a conversation to come back to.
   */
  function restoreOpenPanel(): void {
    if (!remembersOpen() || isOpen || options.open !== undefined || phone?.matches) return;
    if (client.messages.length === 0 || storageRead<boolean>(openKey()) !== true) return;
    open();
  }
  void configured.then(() => {
    if (destroyed) return;
    // After `configured` exists: open() connects through it, and with
    // fetchConfig: false the block above runs before it is assigned.
    restoreOpenPanel();
    if (options.previewError) return;
    if ((connectOn ?? 'open') === 'load' || isOpen) client.connect().catch(showError);
  });

  return {
    client,
    get settings() {
      return settings;
    },
    open,
    close,
    toggle,
    newChat,
    destroy() {
      destroyed = true;
      clearTimeout(teaserTimer);
      clearTimeout(revealTimer);
      sizes?.disconnect();
      syncPageScroll();
      phone?.removeEventListener?.('change', syncPageScroll);
      client.destroy();
      host.remove();
    },
  };
}
