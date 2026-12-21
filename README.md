# Brainigy webchat

This SDK adds the Brainigy chat widget to your website. The widget shows a chat button and a chat panel. Your visitors use the panel to ask questions. Your Brainigy agent gives the answers.

You do not install a package. You do not build files. You add one snippet to your pages.

## Add the widget to your website

1. Sign in to the Brainigy Studio.
2. Open your project.
3. Find the **Embed** card.
4. Copy the snippet.
5. Paste the snippet into the HTML of each page, immediately before `</body>`.
6. Publish the pages.

The snippet looks like this:

```html
<script src="https://github.com/BrainigyEU/webchat-sdk/releases/latest/download/webchatsdk.js"></script>
<script>
  initWebchat({
    url: "https://app.brainigy.eu",
    projectToken: "wc_7Qk2mZp9Ld4Xr8Ts1Vb6",
  });
</script>
```

| Value | What it is |
|---|---|
| `src` | The address of the widget file. This address always gives the latest version. |
| `url` | The address of your Brainigy agent. Use the value from the Embed card. |
| `projectToken` | The token of your project (`wc_` and 21 more characters). It tells the agent which project answers. |

The project token is not a secret. It is safe to put it in a public page. It identifies the project, but it does not give access to the project.

If the snippet has an incorrect `url` or `projectToken`, the chat panel cannot start a conversation.

## Change the widget

Make most changes in the Brainigy Studio, not in the snippet. When you save a change in the Studio, all your pages get the change at their next load. You do not change the snippet.

In the Studio, you can set these items:

- The agent name and picture.
- The colors of the button, the messages, the panel and the header.
- The icon or the text on the chat button.
- The greetings, the teaser message and the AI disclaimer.
- The placeholder text and the send button.
- The time stamps on the messages.
- The privacy notice that the visitor must accept before the first message.
- The "New chat" button and the thumbs up and thumbs down buttons.
- The position of the button: bottom right or bottom left.

The widget gets these settings from the agent before it shows on the page. Thus, the widget does not show the default colors before your colors.

### Options in the snippet

You can also add options to the `initWebchat({ … })` call. An option in the snippet has priority over the Studio setting, but only on the pages that have that snippet.

| Option | Default | Purpose |
|---|---|---|
| `url` | — | The address of your Brainigy agent. Necessary. |
| `projectToken` | — | The token of your project. Necessary. |
| `title` | the agent name | The text in the header of the panel. |
| `subtitle` | none | A line of text below the title. |
| `greeting` | none | The first message in the panel. The widget shows it, but does not send it to the agent. |
| `placeholder` | `Type a message…` | The text in the empty message field. |
| `position` | `bottom-right` | The corner of the button: `bottom-right` or `bottom-left`. |
| `accent` | the Studio color | One color for the button and for the visitor's messages, for example `"#3b5bdb"`. |
| `target` | none | A CSS selector or an element. The panel shows inside this element, not in a corner. Refer to [Show the chat inside your page](#show-the-chat-inside-your-page). |
| `container` | none | A CSS selector or an element. The chat button and the panel float in the corner of this element, not of the page. For previews. Give the element `position: relative` and a height. Not used with `target`. |
| `launcher` | `true` (`false` with `target`) | Show the chat button. |
| `open` | `false` (`true` with `target`) | Open the panel when the page loads. |
| `connectOn` | `open` | `open`: connect to the agent when the visitor opens the panel. `load`: connect when the page loads. |
| `settings` | none | Changes to Studio settings for this snippet only. Refer to [Change Studio settings in the snippet](#change-studio-settings-in-the-snippet). |
| `fetchConfig` | `true` | `false`: do not get the Studio settings. The widget then uses only the snippet options and the defaults. |
| `storageKey` | the project token | The name the widget uses for its data in the browser. Use a different name to keep two widgets of one project apart. |
| `userId` | a random id | Your own id for the visitor, for example the id of a signed-in customer. |

Example:

```html
<script>
  initWebchat({
    url: "https://app.brainigy.eu",
    projectToken: "wc_7Qk2mZp9Ld4Xr8Ts1Vb6",
    title: "Support",
    greeting: "Hello! How can I help you?",
    position: "bottom-left",
  });
</script>
```

### Change Studio settings in the snippet

Use `settings` to change one Studio setting on some pages only:

```js
initWebchat({
  url: "https://app.brainigy.eu",
  projectToken: "wc_7Qk2mZp9Ld4Xr8Ts1Vb6",
  settings: {
    agentName: "Nova",
    colors: { launcher: "#ff6b3d" },
    launcherText: "Ask AI",
    launcherTextIcon: "spark",
    greetings: ["Hello!", "Ask me about your order."],
    timestamps: "24h",
    messageFormat: "markdown",
    teaser: { enabled: true, text: "Do you need help?", delayMs: 5000 },
  },
});
```

| Setting | Values |
|---|---|
| `agentName` | Text. |
| `avatarUrl` | The address of an image. Empty: the widget shows the initials of the agent name. |
| `avatarCharacter` | A built-in drawn avatar: `sprout`, `drop` or `sunny`. Its body has the colour of `colors.launcher`. It replaces `avatarUrl`. Empty (the default): the widget uses `avatarUrl`. |
| `launcherIconUrl` | The address of an image for the chat button. |
| `launcherIcon` | `bubble`, `square`, `plane` or `spark`. |
| `launcherText` | One or two words on the chat button, for example `"Ask AI"`. The widget uses this text only if `launcherIconUrl` and `launcherIcon` are empty. |
| `launcherTextIcon` | An icon on the left of `launcherText`: `bubble`, `square`, `plane` or `spark`. Empty (the default) shows the text without an icon. |
| `showAvatarInHeader`, `showAvatarOnMessages` | `true` or `false`. |
| `bubbleStyle` | `round` or `wide`. |
| `colors` | `launcher` (the accent), `userBubble`, `assistantBubble`, `background`, `header`, `headerIcon`, `assistantBorder`, `quickReply`, `input`. Each value is a CSS color; use hex (`#rrggbb`) to get the tints that the widget makes from them. An empty `headerIcon`, `assistantBorder`, `quickReply` or `input` tells the widget to make that color from the others. |
| `greetings` | A list of messages that show before the first question. |
| `quickReplies` | Buttons that show under the greetings until the first question. `{ type: "text", label }` sends the label as a message. `{ type: "link", label, url }` opens the URL in a new tab. |
| `teaser` | `{ enabled, text, delayMs }`. A message next to the button. It shows after `delayMs` milliseconds if the visitor did not open the chat. |
| `disclaimer` | `{ enabled, text }`. A notice that the answers come from AI. `text` can have links and some HTML, the same as the watermark (see below). |
| `inputPlaceholder` | Text. |
| `sendButtonText` | Text. |
| `sendButtonStyle` | `text` or `icon`. |
| `timestamps` | `hidden`, `12h` or `24h`. |
| `messageFormat` | How the widget shows the agent's messages: `markdown` (the default), `html` or `raw`. `html` keeps only safe tags (paragraphs, lists, headings, emphasis, code, tables, quotes, `https` images and `https`/`mailto`/`tel` links) and removes scripts, styles and event attributes. `raw` shows the text as written, with no formatting. The visitor's messages are always raw. |
| `privacy` | `{ enabled, title, content, acceptLabel }`. The visitor must accept this notice before the first message. `content` can have links and some HTML, the same as the watermark (see below). |
| `persistConversation` | `true`: keep the conversation when the visitor goes to a different page of your website. |
| `showNewChatButton` | `true` or `false`. |
| `newChatButtonText` | The tooltip of the "New chat" button. |
| `newChatIcon` | `bubble-plus`, `square-plus`, `compose` or `restart`. |
| `feedbackEnabled` | `true`: show the thumbs up and thumbs down buttons. |
| `position` | `bottom-right` or `bottom-left`. |

The "Powered by brainigy.eu" line under the message field is the `watermark` setting. Some plans must show this line. On these plans, the widget always shows the line from the agent, and `settings` cannot change it.

`watermark.html`, `disclaimer.text` and `privacy.content` accept limited HTML:

- `<a href="…">`: the link opens in a new tab. The `href` must start with `https://`, `http://` or `mailto:`. A bare domain (`example.com`) gets `https://`. The widget removes a link with a different `href` (for example `javascript:`) and keeps its text.
- `<br>`, `<b>`, `<strong>`, `<i>` and `<em>`.

The widget removes all other tags and keeps their text. It removes all attributes, except the `href` of a link. It never puts the text into the page as raw HTML. Plain text shows as before. Thus, if your plain text has `<` or `&`, write `&lt;` or `&amp;`.

## Show the chat inside your page

The panel usually shows in a corner of the page. To show the panel inside an element of your page, use `target`:

```html
<div id="chat" style="height: 600px"></div>

<script src="https://github.com/BrainigyEU/webchat-sdk/releases/latest/download/webchatsdk.js"></script>
<script>
  initWebchat({
    url: "https://app.brainigy.eu",
    projectToken: "wc_7Qk2mZp9Ld4Xr8Ts1Vb6",
    target: "#chat",
  });
</script>
```

With `target`, the panel is open when the page loads, and the widget does not show the chat button.

## Control the widget with JavaScript

`initWebchat` returns an object. Use this object to control the widget from your own buttons or scripts:

```js
const widget = initWebchat({ url: "https://app.brainigy.eu", projectToken: "wc_7Qk2mZp9Ld4Xr8Ts1Vb6" });

document.querySelector("#help-button").addEventListener("click", () => widget.open());
```

| Method | What it does |
|---|---|
| `widget.open()` | Opens the panel. |
| `widget.close()` | Closes the panel. |
| `widget.toggle()` | Opens the panel if it is closed. Closes the panel if it is open. |
| `widget.newChat()` | Deletes the conversation and starts a new one. |
| `widget.destroy()` | Removes the widget from the page and disconnects it. |

To know when the agent answers, use `widget.client.on(event, handler)`. This call returns a function that stops the handler.

```js
widget.client.on("complete", (message) => {
  console.log("The agent answered:", message.text);
});
```

| Event | When it occurs |
|---|---|
| `ready` | The widget is connected to the agent. |
| `message` | A message is added or changed. |
| `complete` | The agent completed an answer. |
| `error` | A problem occurred. The handler gets an error with a `code`. |

## Use a fixed version

The address `releases/latest/download/webchatsdk.js` always gives the latest version. When we release a new version, your pages get it at their next load.

To use one version only, put the version number in the address:

```html
<script src="https://github.com/BrainigyEU/webchat-sdk/releases/download/v0.17.0/webchatsdk.js"></script>
```

With a fixed version, your pages do not get new versions. To get a new version, you must change the number. The [releases page](https://github.com/BrainigyEU/webchat-sdk/releases) shows all versions.

## Put the widget file on your own server

You can keep the widget file on your own server. Then your pages do not load a file from github.com.

1. Download the file:

   ```bash
   curl -fsSL -o webchatsdk.js https://github.com/BrainigyEU/webchat-sdk/releases/latest/download/webchatsdk.js
   ```

2. Put `webchatsdk.js` on your server.
3. In the snippet, change `src` to the address of your copy.

Your copy does not get new versions. To get a new version, do these steps again.

## Content Security Policy

If your website has a Content Security Policy (CSP), the policy must let the widget operate. Add these sources:

| Directive | Sources |
|---|---|
| `script-src` | `https://github.com` and `https://release-assets.githubusercontent.com`. Not necessary if you put the file on your own server. |
| `connect-src` | Your agent address, for example `https://app.brainigy.eu` and `wss://app.brainigy.eu`. |
| `style-src` | `'unsafe-inline'`. The widget adds its styles in a `<style>` element. |
| `img-src` | The addresses of the agent picture and the button image, if you use images. Also `data:`. |

## Data in the visitor's browser

The widget does not set cookies. It keeps its data in the `localStorage` of the browser. It writes no data before the visitor sends the first message.

After the first message, the widget keeps these items:

| Key | Content |
|---|---|
| `webchat:userId` | A random id for the visitor. Brainigy uses it to count returning visitors. |
| `webchat:<project token>:conversation` | The conversation, so that it continues on the next page. |
| `webchat:<project token>:privacy` | The visitor accepted the privacy notice. |
| `webchat:<project token>:teaser` | The visitor closed the teaser message. |
| `webchat:<project token>:open` | The panel was open, so that it opens again on the next page. |
| `webchat:<project token>:error-messages` | The error messages of your project, for a time when the agent is not available. |

A conversation that is older than 7 days does not continue. The widget deletes it and starts a new conversation.

If the browser blocks `localStorage`, the chat continues to operate, but the conversation does not continue on the next page.

To keep no conversation in the browser, set **persist conversation** to off in the Studio.

## When your plan limit is reached

Each plan has a monthly limit of conversations and questions. When your project reaches a limit:

- At the conversation limit, the agent does not start new conversations. A conversation that started before the limit continues.
- At the question limit, the agent does not answer new questions.
- The widget tells the visitor about the limit, in the language of your project.

The widget has these messages in English, German, Romanian, French, Spanish and Italian. For other languages, it uses English.

## Problems

| Problem | What to do |
|---|---|
| The chat button does not show. | Make sure that the snippet is before `</body>`. Make sure that the page loads `webchatsdk.js`. Look for errors in the browser console. |
| The panel shows an error message when the visitor sends a message. | Make sure that `url` and `projectToken` are the same as on the Embed card. Make sure that your CSP lets the widget connect to the agent. |
| The colors or texts are not the same as in the Studio. | Look for `settings`, `accent`, `title` or `greeting` in the snippet. These options have priority over the Studio. |
| A change in the Studio does not show. | Load the page again. |

## For developers of this SDK

Build steps, the release process, the headless client and the wire protocol are in [DEVELOPMENT.md](DEVELOPMENT.md).
