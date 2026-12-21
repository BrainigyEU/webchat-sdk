/**
 * Styles for the widget. Injected into a shadow root, so nothing leaks either way.
 *
 * Every colour is a custom property that applySettings() in widget.ts fills
 * from the project's settings; the derived ones (text, muted text, tints,
 * the see-through header and composer) are worked out there too, as plain
 * colours, so no browser has to understand color-mix(). The values below are
 * only what shows before that first runs.
 */
export const WIDGET_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: var(--wc-font); }
[hidden] { display: none !important; }

:host {
  --wc-font: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --wc-accent: #6b5ce0;
  --wc-on-accent: #ffffff;
  --wc-bg: #fbfaff;
  --wc-fg: #14161a;
  --wc-muted: #6b6880;
  --wc-line: rgba(20, 22, 26, .08);
  --wc-surface: #ffffff;
  --wc-header-glass: rgba(251, 250, 255, .66);
  --wc-header-fg: #14161a;
  --wc-header-icon-bg: #6b5ce0;
  --wc-header-icon-fg: #ffffff;
  --wc-dock-glass: rgba(251, 250, 255, .8);
  --wc-drawer-bg: rgba(255, 255, 255, .97);
  --wc-user-bg: #6b5ce0;
  --wc-user-fg: #ffffff;
  --wc-assistant-bg: #ffffff;
  --wc-assistant-fg: #14161a;
  --wc-assistant-line: #ecebf0;
  --wc-chip: #4b3fc0;
  --wc-chip-bg: #f4f2fe;
  --wc-chip-line: #d6d0f7;
  --wc-vote-bg: #edeafd;
  --wc-vote-fg: #4b3fc0;
  --wc-input-bg: #ffffff;
  --wc-input-fg: #14161a;
  --wc-input-line: #e3dff5;
  --wc-row-active: #f1effd;
  --wc-hover: rgba(107, 92, 224, .14);
  --wc-dot: #a9a3c9;
  --wc-danger: #c42b36;
  --wc-scrim: rgba(20, 18, 40, .3);
  --wc-gate: rgba(251, 250, 255, .58);
  --wc-radius: 28px;
  --wc-shadow: 0 1px 2px rgba(30, 20, 80, .06), 0 24px 60px rgba(30, 20, 80, .18);
  /* The heights of the header and the composer, measured by widget.ts. */
  --wc-head-h: 76px;
  --wc-dock-h: 104px;
}

.root { position: fixed; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
/* Hidden until the agent's colours and icon have arrived, so the launcher is
   never painted in the built-in colour before flipping to the real brand. A
   plain toggle, deliberately: a fade would be driven by frames the page does
   not get while it sits in a background tab, and could leave the widget
   invisible on the tab the visitor finally looks at. */
.root[data-ready="false"] { opacity: 0; pointer-events: none; }
.root[data-position="bottom-right"] { right: 20px; bottom: 20px; }
.root[data-position="bottom-left"] { left: 20px; bottom: 20px; align-items: flex-start; }
.root[data-inline="true"] { position: static; width: 100%; height: 100%; }
/* Floating inside an element (the container option): its corner, its size. */
.root[data-contained="true"] { position: absolute; z-index: 1; top: 16px; bottom: 16px; left: 16px; right: 16px; justify-content: flex-end; pointer-events: none; }
.root[data-contained="true"][data-ready="true"] > * { pointer-events: auto; }
.root[data-contained="true"] .panel { width: min(var(--wc-panel-w, 420px), 100%); height: auto; flex: 0 1 var(--wc-panel-h, 720px); min-height: 0; }
.root[data-contained="true"] .launcher { flex: none; }

.launcher {
  width: 58px; height: 58px; border-radius: 50%; border: 0; cursor: pointer;
  background: var(--wc-accent); color: var(--wc-on-accent);
  box-shadow: 0 12px 28px rgba(30, 20, 80, .28); display: grid; place-items: center;
  transition: transform .15s ease;
}
/* A word or two instead of a glyph: the circle becomes a pill that grows with it. */
.launcher[data-text="true"] { width: auto; height: 48px; min-width: 58px; border-radius: 999px; padding: 0 20px; font-size: 15px; font-weight: 600; letter-spacing: .01em; white-space: nowrap; }
.launcher[data-text="true"][data-icon="true"] { display: inline-flex; align-items: center; gap: 8px; padding: 0 20px 0 16px; }
.launcher[data-text="true"] svg { width: 20px; height: 20px; flex: none; }
.launcher:hover { transform: scale(1.05); }
.launcher svg { width: 26px; height: 26px; }
.launcher img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.launcher[data-character="true"] svg { width: 100%; height: 100%; }

.teaser {
  position: relative; max-width: 260px; padding: 12px 34px 12px 14px; border-radius: 20px 20px 6px 20px;
  background: var(--wc-surface); color: var(--wc-fg); font-size: 14px; line-height: 1.45;
  box-shadow: var(--wc-shadow); cursor: pointer; animation: wc-rise .25s ease;
}
.root[data-position="bottom-left"] .teaser { border-radius: 20px 20px 20px 6px; }
.teaser .teaser-close { position: absolute; top: 6px; right: 6px; border: 0; background: transparent; color: var(--wc-muted); cursor: pointer; font-size: 16px; line-height: 1; padding: 2px 6px; border-radius: 6px; }
.teaser .teaser-close:hover { background: var(--wc-hover); }
@keyframes wc-rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

/* The panel is one layer: the conversation scrolls under a see-through header and composer. */
.panel {
  width: min(var(--wc-panel-w, 420px), calc(100vw - 32px)); height: min(var(--wc-panel-h, 720px), calc(100vh - 120px));
  background: var(--wc-bg); color: var(--wc-fg);
  border-radius: var(--wc-radius);
  box-shadow: var(--wc-shadow); position: relative;
  /* clip, not just hidden: a hidden box can still be scrolled by focus(), and
     focusing a button in the closed (off to the right) menu would slide the
     whole panel sideways. hidden stays for browsers without clip. */
  overflow: hidden; overflow: clip;
}
.root[data-inline="true"] .panel { width: 100%; height: 100%; box-shadow: none; border-radius: 0; }

.glass { -webkit-backdrop-filter: blur(5px) saturate(180%); backdrop-filter: blur(5px) saturate(180%); }

.header {
  position: absolute; top: 0; left: 0; right: 0; z-index: 2; min-height: 76px; padding: 0 14px;
  display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: center; gap: 4px;
  background: var(--wc-header-glass); color: var(--wc-header-fg); border-bottom: 1px solid var(--wc-line);
}
.identity { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; padding: 8px 0; text-align: center; }
.title { font-size: 13px; font-weight: 600; letter-spacing: -.01em; margin: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.subtitle { font-size: 11.5px; opacity: .7; margin: 0; }
.avatar { width: 36px; height: 36px; border-radius: 50%; flex: none; display: grid; place-items: center; background: var(--wc-accent); color: var(--wc-on-accent); font-size: 14px; font-weight: 600; overflow: hidden; }
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.avatar.character svg { width: 100%; height: 100%; display: block; }
.header .avatar { background: var(--wc-header-icon-bg); color: var(--wc-header-icon-fg); }
/* A picture brings its own background: a transparent one shows the panel behind it,
   unless a header icon colour was chosen for the header's circle. */
.avatar.image { background: transparent; }
.root[data-header-icon="set"] .header .avatar.image { background: var(--wc-header-icon-bg); }
.icon-button { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; border-radius: 14px; }
.icon-button:hover { background: var(--wc-hover); }
.icon-button:focus-visible, .quick-reply:focus-visible, .feedback button:focus-visible, .hist-row:focus-visible, .hist-delete:focus-visible, .new-session:focus-visible, .delete-all:focus-visible, .launcher:focus-visible { outline: 2px solid var(--wc-accent); outline-offset: 2px; }
.icon-button svg { width: 21px; height: 21px; display: block; }
.header .slot { width: 44px; height: 44px; }

.log, .history { scrollbar-width: thin; scrollbar-color: var(--wc-line) transparent; }
.log { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; padding: calc(var(--wc-head-h) + 12px) 18px calc(var(--wc-dock-h) + 12px); }
/* Short conversations sit at the bottom, next to the composer. */
.stack { margin-top: auto; display: flex; flex-direction: column; gap: 14px; }
.thread { display: flex; flex-direction: column; gap: 14px; }
/* The AI notice: the first line of the chat window, under the header; the stack's auto margin keeps short conversations at the bottom. */
.disclaimer { flex: none; margin: -2px 0 12px; padding: 0 8px; text-align: center; font-size: 11.5px; line-height: 1.4; color: var(--wc-muted); }
.disclaimer a { color: inherit; text-decoration: underline; }
.disclaimer a:focus-visible { outline: 2px solid var(--wc-accent); outline-offset: 2px; border-radius: 2px; }

/* A block of consecutive messages. Agent: avatar beside, time above the bubbles. Visitor: time above. */
.group { display: flex; gap: 8px; align-items: flex-start; max-width: 100%; }
.group[data-role="user"] { justify-content: flex-end; }
.side-avatar { width: 28px; height: 28px; font-size: 11px; margin-top: 19px; }
.root[data-avatars="false"] .side-avatar { display: none; }
.root[data-timestamps="hidden"] .side-avatar { margin-top: 0; }
.group-main { display: flex; flex-direction: column; gap: 4px; min-width: 0; max-width: 88%; }
.root[data-avatars="true"] .group[data-role="assistant"] .group-main { max-width: calc(100% - 36px); }
.group[data-role="user"] .group-main { max-width: 82%; align-items: flex-end; }
.root[data-bubbles="wide"] .group-main { max-width: 94%; }
.group-head { font-size: 11px; color: var(--wc-muted); padding: 0 4px; }
.root[data-timestamps="hidden"] .group-head { display: none; }
.group-body { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; max-width: 100%; }
.group[data-role="user"] .group-body { align-items: flex-end; }

.msg { display: flex; flex-direction: column; gap: 4px; max-width: 100%; }
.msg[data-role="assistant"] { align-items: flex-start; }
.bubble {
  max-width: 100%; padding: 12px 14px; border-radius: 20px; font-size: 14.5px; line-height: 1.45;
  white-space: pre-wrap; word-wrap: break-word;
  background: var(--wc-assistant-bg); color: var(--wc-assistant-fg); border: 1px solid var(--wc-assistant-line);
}
/* Only the last bubble of a block gets the tail. */
.msg[data-role="assistant"]:last-child .bubble { border-bottom-left-radius: 6px; }
.msg[data-role="user"] .bubble { background: var(--wc-user-bg); color: var(--wc-user-fg); border-color: transparent; }
.msg[data-role="user"]:last-child .bubble { border-bottom-right-radius: 6px; }
.root[data-bubbles="wide"] .bubble { border-radius: 12px; padding: 12px 16px; }
.bubble.is-typing { padding: 15px 16px; }

/* Rendered Markdown brings its own blocks, so the pre-wrap fallback steps aside. */
.bubble.md { white-space: normal; }
.bubble.md > :first-child { margin-top: 0; }
.bubble.md > :last-child { margin-bottom: 0; }
.bubble.md p { margin: 0 0 8px; }
.bubble.md h3, .bubble.md h4, .bubble.md h5 { margin: 12px 0 6px; font-size: 14.5px; font-weight: 600; }
.bubble.md ul, .bubble.md ol { margin: 0 0 8px; padding-left: 20px; }
.bubble.md li { margin: 2px 0; }
.bubble.md a { color: inherit; text-decoration: underline; }
.bubble.md code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; background: rgba(127, 127, 127, .14); border-radius: 4px; padding: 1px 4px; }
.bubble.md pre { margin: 0 0 8px; padding: 10px 12px; border-radius: 8px; background: rgba(127, 127, 127, .14); overflow-x: auto; }
.bubble.md pre code { background: none; padding: 0; white-space: pre; }
.bubble.md blockquote { margin: 0 0 8px; padding-left: 10px; border-left: 3px solid rgba(127, 127, 127, .35); }
.bubble.md hr { border: 0; border-top: 1px solid rgba(127, 127, 127, .3); margin: 8px 0; }
.bubble.md img { display: block; max-width: 100%; height: auto; border-radius: 8px; margin: 0 0 8px; }
.bubble.md table { border-collapse: collapse; margin: 0 0 8px; font-size: 13px; display: block; max-width: 100%; overflow-x: auto; }
.bubble.md th, .bubble.md td { border: 1px solid rgba(127, 127, 127, .3); padding: 4px 8px; text-align: left; vertical-align: top; }
.meta { display: flex; align-items: center; margin-left: -6px; }

.tools { display: flex; flex-wrap: wrap; gap: 6px; }
.tool { font-size: 11px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--wc-line); color: var(--wc-muted); }

/* Thumbs, in four styles (root data-feedback). ghost: outline, a tinted square when chosen. */
.feedback { display: inline-flex; align-items: center; gap: 2px; }
.feedback button { width: 44px; height: 36px; border: 0; border-radius: 12px; background: transparent; color: var(--wc-muted); cursor: pointer; display: grid; place-items: center; padding: 0; }
.feedback button svg { width: 17px; height: 17px; }
.feedback button:hover { background: var(--wc-hover); }
.feedback button[aria-pressed="true"] { background: var(--wc-vote-bg); color: var(--wc-vote-fg); }
.feedback button[aria-pressed="true"] svg { fill: currentColor; }
.feedback-sep { display: none; }
/* solid: filled glyphs, no background; the chosen one in the accent, the other fades. */
.root[data-feedback="solid"] .feedback button { color: var(--wc-thumb-idle); }
.root[data-feedback="solid"] .feedback button svg { width: 18px; height: 18px; fill: currentColor; stroke-width: 1.2; }
.root[data-feedback="solid"] .feedback button:hover { background: transparent; color: var(--wc-muted); }
.root[data-feedback="solid"] .feedback[data-voted="true"] button { color: var(--wc-thumb-off); }
.root[data-feedback="solid"] .feedback button[aria-pressed="true"] { background: transparent; color: var(--wc-accent); }
/* round: outlined circles; the chosen one filled with the accent. */
.root[data-feedback="round"] .meta { margin-left: 0; margin-top: 2px; }
.root[data-feedback="round"] .feedback { gap: 8px; }
.root[data-feedback="round"] .feedback button { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--wc-input-line); background: var(--wc-surface); }
.root[data-feedback="round"] .feedback button svg { width: 16px; height: 16px; stroke-width: 2; }
.root[data-feedback="round"] .feedback button:hover { border-color: var(--wc-accent); }
.root[data-feedback="round"] .feedback button[aria-pressed="true"] { background: var(--wc-accent); border-color: var(--wc-accent); color: var(--wc-on-accent); }
/* pill: both thumbs in one outlined pill, split by a line. */
.root[data-feedback="pill"] .meta { margin-left: 0; margin-top: 2px; }
.root[data-feedback="pill"] .feedback { gap: 0; border: 1px solid var(--wc-input-line); border-radius: 999px; background: var(--wc-surface); overflow: hidden; align-items: stretch; }
.root[data-feedback="pill"] .feedback[data-voted="true"] { border-color: var(--wc-chip-line); }
.root[data-feedback="pill"] .feedback button { width: 48px; height: 34px; border-radius: 0; }
.root[data-feedback="pill"] .feedback button svg { width: 16px; height: 16px; stroke-width: 2; }
.root[data-feedback="pill"] .feedback-sep { display: block; width: 1px; background: var(--wc-input-line); }
.root[data-feedback="pill"] .feedback[data-voted="true"] .feedback-sep { background: var(--wc-chip-line); }

.typing { display: inline-flex; gap: 5px; vertical-align: middle; }
.typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--wc-dot); animation: wc-bounce 1.2s infinite ease-in-out; }
.typing span:nth-child(2) { animation-delay: .15s; }
.typing span:nth-child(3) { animation-delay: .3s; }
@keyframes wc-bounce { 0%, 80%, 100% { opacity: .35; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }

/* Side by side, onto the next line when the row is full: a chip never shrinks below its words, and only one longer than the row wraps its text. */
.quick-replies { display: flex; flex-direction: row; flex-wrap: wrap; align-items: flex-start; gap: 8px; margin-top: 4px; max-width: 100%; }
.quick-reply {
  display: inline-flex; align-items: center; gap: 6px; font: inherit; font-size: 13.5px; font-weight: 500; line-height: 1.3;
  min-height: 40px; padding: 10px 14px; border-radius: 999px; border: 1px solid var(--wc-chip-line);
  background: var(--wc-chip-bg); color: var(--wc-chip); cursor: pointer; text-decoration: none;
  flex: 0 1 auto; min-width: 0; max-width: 100%; text-align: left; overflow-wrap: anywhere;
}
.quick-reply:hover { border-color: var(--wc-chip); }
.quick-reply svg { width: 13px; height: 13px; flex: none; }

.scroll-down {
  position: absolute; left: 50%; bottom: calc(var(--wc-dock-h) + 12px); z-index: 2;
  width: 38px; height: 38px; padding: 0; border-radius: 50%; display: grid; place-items: center;
  border: 1px solid var(--wc-assistant-line); background: var(--wc-surface); color: var(--wc-fg);
  box-shadow: 0 4px 14px rgba(30, 20, 80, .14); cursor: pointer;
  opacity: 0; visibility: hidden; transform: translate(-50%, 8px);
  transition: opacity .15s, transform .15s, visibility 0s .15s;
}
.scroll-down[data-shown="true"] { opacity: 1; visibility: visible; transform: translate(-50%, 0); transition: opacity .15s, transform .15s; }
.scroll-down:hover { background: var(--wc-row-active); }
.scroll-down:focus-visible { outline: 2px solid var(--wc-accent); outline-offset: 2px; }
.scroll-down svg { width: 18px; height: 18px; }
.dock {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; padding: 12px 16px 10px;
  background: var(--wc-dock-glass); display: flex; flex-direction: column; gap: 8px;
}
.composer { display: flex; align-items: center; gap: 8px; background: var(--wc-input-bg); border: 1px solid var(--wc-input-line); border-radius: 26px; padding: 4px 4px 4px 18px; }
.composer:focus-within { border-color: var(--wc-accent); }
.composer input { flex: 1; min-width: 0; height: 44px; padding: 0; border: 0; outline: none; background: transparent; color: var(--wc-input-fg); font-size: 15px; }
.composer input::placeholder { color: currentColor; opacity: .6; }
.composer button {
  flex: none; height: 44px; min-width: 44px; border: 0; border-radius: 999px; padding: 0 18px; cursor: pointer;
  background: var(--wc-accent); color: var(--wc-on-accent); font-size: 14px; font-weight: 600;
}
.composer button.icon-send { width: 44px; padding: 0; display: grid; place-items: center; }
.composer button.icon-send svg { width: 20px; height: 20px; }
.watermark { font-size: 11px; color: var(--wc-muted); text-align: center; }
.watermark a { color: var(--wc-fg); font-weight: 600; text-decoration: none; }
.watermark a:hover { text-decoration: underline; }

/* The menu: a scrim and a drawer that slides in from the right. */
.scrim { position: absolute; inset: 0; z-index: 3; background: var(--wc-scrim); opacity: 0; pointer-events: none; transition: opacity .3s ease; }
.drawer {
  position: absolute; top: 0; right: 0; bottom: 0; z-index: 4; width: min(360px, calc(100% - 40px));
  padding: 18px 16px 14px; display: flex; flex-direction: column; gap: 14px;
  background: var(--wc-drawer-bg); color: var(--wc-fg); border-radius: 28px 0 0 28px;
  box-shadow: -16px 0 48px rgba(10, 8, 30, .22);
  /* No backdrop blur: re-blurring what is behind it on every frame of the
     slide makes it stutter, and the drawer is nearly opaque anyway. */
  transform: translateX(110%); visibility: hidden; will-change: transform;
  transition: transform .42s cubic-bezier(.32, .72, 0, 1), visibility 0s linear .42s;
}
.root[data-menu="open"] .scrim { opacity: 1; pointer-events: auto; }
.root[data-menu="open"] .drawer { transform: none; visibility: visible; transition: transform .42s cubic-bezier(.32, .72, 0, 1); }
.drawer-head { display: flex; align-items: center; justify-content: space-between; }
.drawer-head h2 { margin: 0 0 0 6px; font-size: 19px; font-weight: 700; letter-spacing: -.02em; }
.new-session {
  flex: none; height: 52px; border: 0; border-radius: 16px; background: var(--wc-accent); color: var(--wc-on-accent);
  font-size: 15px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; padding: 0 16px;
}
.new-session svg { width: 18px; height: 18px; flex: none; }
.history-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 0 6px; }
.history-head b { font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--wc-muted); }
.history-head span { font-size: 11.5px; color: var(--wc-muted); }
.history { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; margin: -4px -4px 0; padding: 4px; }
.history-empty { margin: 24px 0 0; text-align: center; font-size: 13.5px; color: var(--wc-muted); }
.hist-item { position: relative; overflow: hidden; border-radius: 14px; flex: none; }
.hist-delete {
  position: absolute; top: 0; right: 0; bottom: 0; width: 88px; border: 0; background: #c9303a; color: #ffffff;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 12px; font-weight: 600; cursor: pointer;
}
.hist-delete svg, .delete-all svg { width: 18px; height: 18px; }
.hist-row {
  position: relative; width: 100%; text-align: left; border: 0; border-radius: 14px; padding: 11px 12px;
  display: flex; flex-direction: column; gap: 3px; cursor: pointer; font: inherit;
  background: var(--wc-surface); color: var(--wc-fg); touch-action: pan-y; user-select: none; -webkit-user-select: none;
  transition: transform .32s cubic-bezier(.32, .72, 0, 1), box-shadow .32s ease;
}
.hist-row:hover { background: var(--wc-row-active); }
.hist-row[data-active="true"] { background: var(--wc-row-active); }
.hist-row[data-swiped="true"], .hist-delete:focus-visible + .hist-row { transform: translateX(-88px); box-shadow: 6px 0 16px rgba(10, 8, 30, .1); }
.hist-row[data-dragging="true"] { transition: none; }
.hist-top { display: flex; justify-content: space-between; gap: 10px; width: 100%; }
.hist-title { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hist-when { font-size: 11.5px; color: var(--wc-muted); flex: none; }
.hist-preview { font-size: 13px; color: var(--wc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; }
.delete-all {
  flex: none; height: 46px; border: 0; border-top: 1px solid var(--wc-line); border-radius: 12px; background: transparent;
  color: var(--wc-danger); font-size: 14px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
}
.delete-all:hover:not(:disabled) { background: var(--wc-hover); }
.delete-all:disabled { opacity: .45; cursor: default; }

/* The privacy notice: a blurred, see-through layer over the whole chat, so the
   header, the greetings and their buttons show faintly behind the card. */
.gate {
  position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; justify-content: flex-end; padding: 20px; gap: 12px;
  background: var(--wc-gate);
  -webkit-backdrop-filter: blur(7px) saturate(120%); backdrop-filter: blur(7px) saturate(120%);
}
.gate .gate-card { background: var(--wc-surface); color: var(--wc-fg); border: 1px solid var(--wc-line); border-radius: 20px; padding: 16px; font-size: 13.5px; line-height: 1.55; max-height: 60%; overflow: auto; box-shadow: 0 12px 40px rgba(30, 20, 80, .14); }
.gate h3 { margin: 0 0 8px; font-size: 15px; }
.gate p { margin: 0; white-space: pre-wrap; }
.gate p a { color: inherit; text-decoration: underline; }
.gate p a:focus-visible { outline: 2px solid var(--wc-accent); outline-offset: 2px; border-radius: 2px; }
.gate button { border: 0; border-radius: 16px; height: 52px; cursor: pointer; background: var(--wc-accent); color: var(--wc-on-accent); font-size: 15px; font-weight: 600; }

/* Phones: an open floating chat takes the whole screen. The launcher hides
   (the header's close button closes it), and the input is 16px so iOS does
   not zoom the page in when it is focused. 100dvh keeps the composer above
   the browser's own toolbars; 100vh is the fallback for older browsers. */
@media (max-width: 600px) {
  .root[data-inline="false"][data-contained="false"][data-open="true"] { inset: 0; gap: 0; }
  .root[data-inline="false"][data-contained="false"][data-open="true"] .panel { width: 100vw; height: 100vh; height: 100dvh; border-radius: 0; box-shadow: none; }
  .root[data-inline="false"][data-contained="false"][data-open="true"] .header { padding-top: env(safe-area-inset-top); }
  .root[data-inline="false"][data-contained="false"][data-open="true"] .dock { padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
  .root[data-inline="false"][data-contained="false"][data-open="true"] .drawer { padding-top: calc(18px + env(safe-area-inset-top)); padding-bottom: calc(14px + env(safe-area-inset-bottom)); }
  .root[data-inline="false"][data-contained="false"][data-open="true"] .launcher,
  .root[data-inline="false"][data-contained="false"][data-open="true"] .teaser { display: none; }
  .root[data-inline="false"][data-contained="false"][data-open="true"] .composer input { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .typing span { animation: none; }
  .launcher, .scrim, .drawer, .root[data-menu="open"] .drawer, .hist-row, .scroll-down, .scroll-down[data-shown="true"] { transition: none; }
  .teaser { animation: none; }
}
`;
