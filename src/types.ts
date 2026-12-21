import type { QuickReply, SessionReadyEvent } from './protocol.js';
import type { WebchatError } from './errors.js';
import type { WebchatErrorMessages } from './error-messages.js';

/**
 * How a project's webchat presents itself — configured in the Chat Studio and
 * served by the agent at GET /widget/config. Mirrors the server's
 * `WebchatSettings`; every field can be overridden per embed.
 */
export interface WebchatSettings {
  agentName: string;
  /**
   * The language the project's greetings are in (ISO 639-1, detected by the
   * agent), or `other` for a language outside Europe's national ones. The
   * error messages below are written in it.
   */
  language: string;
  /**
   * What a visitor reads when something goes wrong: three tones of up to three
   * lines, and which tone is in use. Absent from agents older than it; the
   * widget then uses the lines it remembered, or English ones.
   */
  errorMessages?: WebchatErrorMessages;
  /** The agent's one picture — image URL or data URL; empty = an initials badge. */
  avatarUrl: string;
  /** Image on the floating launcher; empty = `launcherIcon`, `avatarUrl`, or the built-in bubble. */
  launcherIconUrl: string;
  /**
   * Built-in glyph on the floating launcher — one of `LAUNCHER_ICONS`
   * ('bubble', 'square', 'plane', 'spark'). Ignored when `launcherIconUrl` is
   * set; empty falls back to `launcherText`, then `avatarUrl`, then the bubble.
   */
  launcherIcon: string;
  /**
   * A word or two on the launcher instead of a glyph ("Ask AI"), which turns
   * the circle into a pill. Used only when neither `launcherIconUrl` nor
   * `launcherIcon` is set — so a label stays stored while a glyph is showing.
   */
  launcherText: string;
  /**
   * A glyph from `LAUNCHER_ICONS` on the left of `launcherText`, inside the
   * pill; empty = the text alone. Used only while the text is showing.
   */
  launcherTextIcon?: string;
  showAvatarInHeader: boolean;
  showAvatarOnMessages: boolean;
  /** Show tool activity ("knowledge_retrieval · completed") under replies. */
  showTools: boolean;
  bubbleStyle: 'round' | 'wide';
  /** Pop-up next to the launcher when the chat was not started after `delayMs`. */
  teaser: { enabled: boolean; text: string; delayMs: number };
  /**
   * The panel's colours. Text colours are not set here: each one is black or
   * white, whichever reads on the colour behind it. `launcher` is the accent:
   * the launcher, the send button, the "new chat" button and a chosen rating.
   */
  colors: {
    launcher: string;
    userBubble: string;
    assistantBubble: string;
    background: string;
    header: string;
    /** Circle behind the header avatar; empty = the same as `launcher`. */
    headerIcon: string;
    /** Outline of the agent's bubbles; empty = a faint line drawn from the bubble and text colours. Absent from older agents. */
    assistantBorder?: string;
    /** Quick reply buttons (text and outline; the fill is a tint of it); empty = a deeper shade of `launcher`. Absent from older agents. */
    quickReply?: string;
    /** The message box; empty = white on a light panel, a lighter shade of `background` on a dark one. Absent from older agents. */
    input?: string;
  };
  /**
   * The AI notice under the header. `text` takes the same limited HTML as
   * `watermark.html`: links (`<a href>`, http(s) or mailto — a bare domain gets
   * https://), `<br>` and `<b>`/`<strong>`/`<i>`/`<em>`; anything else is shown
   * as its text. Hidden when not enabled or when no visible text is left.
   */
  disclaimer: { enabled: boolean; text: string };
  /**
   * The line under the composer. `html` may hold links (`<a href>`, http(s) or
   * mailto — a bare domain gets https://), `<br>` and `<b>`/`<strong>`/`<i>`/`<em>`;
   * anything else is shown as its text.
   */
  watermark: {
    enabled: boolean;
    html: string;
    /**
     * Sent by the agent when the project's plan requires its watermark. The
     * agent's line then outranks this embed's `settings`: it cannot be hidden
     * or reworded from the snippet.
     */
    locked?: boolean;
  };
  inputPlaceholder: string;
  /** Label on the send button, or its tooltip/screen-reader name when it shows the icon. */
  sendButtonText: string;
  /** Render the send button as its text, or as an arrow icon. */
  sendButtonStyle: 'text' | 'icon';
  /** Rendered locally before the first message; never sent to the agent. */
  greetings: string[];
  /**
   * Buttons under the greetings, until the visitor sends a first message: a
   * `text` one sends its label, a `link` one opens its URL in a new tab.
   * Absent from agents older than it.
   */
  quickReplies?: QuickReply[];
  timestamps: 'hidden' | '12h' | '24h';
  /**
   * Gate the composer behind a notice until accepted (remembered in localStorage).
   * `content` takes the same limited HTML as `disclaimer.text`; its line breaks show as written.
   */
  privacy: { enabled: boolean; title: string; content: string; acceptLabel: string };
  /**
   * Keep the transcript in localStorage and resume the session across pages.
   * A floating panel left open mid-conversation also opens again on the next
   * page (not on phones, nor when the embed sets `open`).
   */
  persistConversation: boolean;
  showNewChatButton: boolean;
  /** The label of the menu's "new chat" button. Blank falls back to "Start a new chat". */
  newChatButtonText: string;
  /** Not drawn since 0.20.0, which moved the button into the menu; kept so older settings still type-check. */
  newChatIcon: string;
  feedbackEnabled: boolean;
  /**
   * How the thumbs look: `ghost` (outline, a tinted square when chosen),
   * `solid` (filled glyphs, the chosen one in the accent), `round` (outlined
   * circles, the chosen one filled with the accent) or `pill` (one segmented
   * pill). Absent from older agents; unknown = `ghost`.
   */
  feedbackStyle?: 'ghost' | 'solid' | 'round' | 'pill';
  /**
   * The open panel's width and height in CSS pixels, kept inside the window
   * (and inside the `container`). Absent from older agents: 420 × 720.
   * Phones always get the whole screen; `target` (inline) fills its element.
   */
  panelWidth?: number;
  panelHeight?: number;
  position: 'bottom-right' | 'bottom-left';
  /**
   * The project's own CSS. The widget puts its main selector (`[data-webchat]`) in
   * front of every selector, so it styles nothing outside the widget, and
   * leaves out @import and the at-rules a widget style does not need. The
   * agent does not send it in GET /widget/config: the widget loads it from
   * GET /widget/style.css. An embed may pass its own in `settings`.
   */
  customCss?: string;
}

export type WebchatSettingsOverrides = {
  [K in keyof WebchatSettings]?: WebchatSettings[K] extends object
    ? WebchatSettings[K] extends unknown[]
      ? WebchatSettings[K]
      : Partial<WebchatSettings[K]>
    : WebchatSettings[K];
};

/** What the agent's POST /sessions endpoint returns. */
export interface TokenGrant {
  token: string;
  sessionId?: string;
  expiresAt?: string;
  /** The project the server minted this token for. */
  agentId?: string;
  agentName?: string;
  /**
   * What a socket handshake would report — `POST /sessions` includes them so
   * the HTTP transport, which has no handshake, can say the same in `ready`.
   */
  provider?: string;
  model?: string;
  historyLength?: number;
  protocolVersion?: number;
  webchat?: WebchatSettings;
  /**
   * Whether this session answers with the project's unpublished prompt draft:
   * true only when `preview` was asked for and the agent allowed it. An agent
   * older than preview leaves it out.
   */
  preview?: boolean;
}

export type TokenProvider = (context: {
  /** Project token this session is for, as configured on the client. */
  projectToken?: string;
  /** Base URL of the agent. */
  url: string;
  /** Session to resume, when the caller asked for one. */
  sessionId?: string;
  /** Stable visitor id, so the agent can count returning users. */
  userId?: string;
  /** True when the client was created with `preview: true`; pass it on as `preview` in your POST /sessions. */
  preview?: boolean;
}) => TokenGrant | Promise<TokenGrant>;

export type WebchatStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

/** A tool the agent used: its `label` for visitors; the rest in Studio sessions only. */
export interface WebchatToolActivity {
  label: string;
  toolCallId?: string;
  name?: string;
  status?: 'started' | 'completed' | 'failed';
  input?: unknown;
  output?: unknown;
  error?: string;
}

export interface WebchatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  status: 'pending' | 'streaming' | 'complete' | 'error';
  /** Tool activity the agent reported while producing this message. */
  tools: WebchatToolActivity[];
  error?: string;
  /** Why it failed, when the agent said (`quota_exceeded`, `agent_error`, …). */
  errorCode?: string;
  /** Token usage: Studio sessions only. */
  usage?: { inputTokens?: number; outputTokens?: number };
  /** The visitor's rating of an assistant message, when feedback is enabled. */
  feedback?: 'up' | 'down' | null;
  /** Follow-up buttons the agent suggested under this reply; shown while it is the latest message. */
  quickReplies?: QuickReply[];
}

/** The values `transport` accepts; see WebchatClientOptions.transport. */
export type WebchatTransportName = 'websocket' | 'polling' | 'http';

export interface WebchatClientOptions {
  /** Base URL of the ai-agent instance, e.g. https://support-agent.internal. */
  url: string;
  /**
   * The project's public embed token, copied from the Chat Studio. It selects
   * which project on the server answers, and is required unless `token` or a
   * `tokenProvider` of your own names the project. Safe to put in a page — it
   * identifies a project, it does not authorise anything on its own.
   */
  projectToken?: string;
  /** A session token you already have (minted by your backend). */
  token?: string;
  /**
   * Ask for the project's unpublished system prompt draft instead of the live
   * one, to try a change before publishing it. Off unless exactly `true`. The
   * agent grants it only to pages on its preview origins (brainigy.eu and its
   * subdomains); anywhere else the session quietly answers with the live
   * prompt. `TokenGrant.preview` says which one you got.
   */
  preview?: boolean;
  /**
   * How to obtain a token. Defaults to POSTing to `${url}/sessions`, which is
   * what a public widget wants; pass your own to mint tokens on your backend.
   */
  tokenProvider?: TokenProvider;
  /** Resume a specific conversation instead of starting a new one. */
  sessionId?: string;
  /** Stable visitor id (the widget keeps one in localStorage). */
  userId?: string;
  /**
   * How to carry the conversation:
   *   - `websocket` — one connection held open; the fastest.
   *   - `polling` — the same conversation over repeated HTTP requests (socket.io
   *     long-polling), for networks and proxies that block websockets.
   *   - `http` — one `POST /chat/stream` per message, the reply read as
   *     Server-Sent Events: no connection held open and no sticky sessions, so
   *     it passes anything that passes ordinary requests (Vercel, for one).
   * Leave it out and the widget takes the agent's choice from
   * `GET /widget/config`, else tries a websocket and falls back to polling.
   */
  transport?: WebchatTransportName;
  /** socket.io path the agent serves. Defaults to `/webchat`. */
  socketPath?: string;
  /** Connect as soon as the client is created. Defaults to false. */
  autoConnect?: boolean;
  /** socket.io reconnection. Defaults to true. */
  reconnection?: boolean;
  reconnectionAttempts?: number;
  /** How long `connect()` and `send()` wait before giving up. Defaults to 30s / 120s. */
  connectTimeoutMs?: number;
  replyTimeoutMs?: number;
  /** Extra headers for the default token endpoint (e.g. `x-webchat-key`). */
  headers?: Record<string, string>;
  /** Injectable fetch, for Node runtimes or tests. */
  fetch?: typeof globalThis.fetch;
  /**
   * Put the session and project ids in the socket.io handshake URL as
   * `sessionId` and `agentId`, so a connection can be found again in proxy/CDN
   * access logs and in a visitor's HAR file. Correlation only — the agent reads
   * identity from the signed token and never from the query. Defaults to true;
   * set false to keep the handshake URL free of ids.
   */
  correlationIds?: boolean;
  /**
   * Send what the visitor sees on the page (title, address, description,
   * language, visible text) with each message, for the agent's
   * `read_current_page` tool. Off by default; the widget turns it on when the
   * project uses the tool. Form values are never sent.
   */
  pageContent?: boolean;
}

export interface WebchatEvents {
  /** Handshake completed; the agent identified itself. */
  ready: SessionReadyEvent;
  /** Connection lifecycle. */
  status: WebchatStatus;
  /** A message was added or changed — convenient for re-rendering a transcript. */
  message: WebchatMessage;
  /** Incremental assistant text. */
  delta: { messageId: string; text: string };
  /** Tool call started / completed / failed. */
  tool: WebchatToolActivity & { messageId: string };
  /** An assistant turn finished. */
  complete: WebchatMessage;
  /** Anything that went wrong, connection-level or turn-level. */
  error: WebchatError;
}
