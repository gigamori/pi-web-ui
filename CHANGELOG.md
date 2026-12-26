# Changelog

## [Unreleased]

### Changed (packaging)

- **Breaking (package name): renamed from `@earendil-works/pi-web-ui` to `@gigamori/pi-web-ui`.** Change the dependency key and every `import ... from "@earendil-works/pi-web-ui"` and `"@earendil-works/pi-web-ui/app.css"` to the new name. The package is not published to npm; a consumer references a sibling checkout (`file:../pi-web-ui`).
- The runtime dependencies on `@earendil-works/pi-agent-core`, `@earendil-works/pi-ai` and `@earendil-works/pi-tui` are registry versions (`1.10.0`) instead of `file:../pi/packages/*` paths, so the package installs without a sibling `pi` checkout.

### Added

- `LICENSE` (MIT). It keeps the upstream copyright notice (Mario Zechner, 2025) and adds one for the changes in this fork.
- Store-only attachments, opt-in. `loadAttachment(source, fileName?, options?)` takes a new `options: LoadAttachmentOptions` (`{ acceptUnsupported?: boolean }`, type exported). With `acceptUnsupported: true`, a format that used to throw `Unsupported file type` is returned as `{ type: "document", storeOnly: true, content }`: the original bytes in base64 `content`, no `extractedText`, no `preview`. A PDF, DOCX, PPTX or Excel file whose text cannot be read (encrypted, damaged, or another format under that name), which throws `Failed to process ...`, is returned the same way with that option. `Attachment` gains the optional field `storeOnly?: true`. `convertAttachments` and the other consumers behave as for any document without `extractedText` (no content block; the tile shows the document icon). The default is unchanged: such files are rejected.
- `MessageEditor.acceptUnsupportedFiles` (default `false`) applies that option to the attachment button, drag-and-drop and paste. `AgentInterface.acceptUnsupportedFiles` passes it through, and the new `AgentInterface.acceptedTypes` (optional `string`) sets the picker's `accept` value; unset keeps the previous list, now exported as `DEFAULT_ACCEPTED_TYPES` (`MessageEditor.acceptedTypes` keeps its existing default). The paperclip button was already controlled by `AgentInterface.enableAttachments` / `MessageEditor.showAttachmentButton`; drag-and-drop and paste are not.
- `ToolMessage` shows the images a tool result carries. Image blocks (`type: "image"`) in `result.content` are drawn by a new `<tool-result-images>` element (`ToolResultImages`, exported with `getToolResultImages`) inside the card, under the renderer's content, for every tool whose renderer does not set `isCustom` (and not for an aborted call): 240px high, in content order, at most the card's width, a click opens `AttachmentOverlay` at full size. Only `image/png`, `image/jpeg`, `image/gif` and `image/webp` blocks with a non-empty base64 `data` are drawn, as `data:` URLs (`image/svg+xml` and other types are skipped); an image that fails to decode becomes a one-line note (new i18n key `Image could not be shown`) and the other images stay. A tool result with no qualifying image renders exactly as before.
- Tool renderers receive the tool call's id: `ToolRenderer.render` and `AnyToolRenderer.render` take an optional fifth argument `toolCallId`, `renderTool` takes it as its fifth argument and passes it to a registered renderer, and `ToolMessage` passes `toolCall.id`. A renderer can tell two calls with the same arguments apart while they have no result yet. Existing renderers ignore the extra argument; rendering is unchanged.
- `MessageEditor.attachmentErrors` (new public `string[]` property, default `[]`): the reasons currently shown in the editor's error row (see Changed, "nothing in the package calls `window.alert()`"). A host that reuses one editor for several conversations (one `<agent-interface>` whose input is switched with `setInput`) sets `editor.attachmentErrors = []` when the conversation changes, so the reasons of one conversation are not shown in another. An assignment from outside also drops the reasons that attachment actions still running (a PDF still being read) would add later. `setInput` and sending leave it alone.
- `MessageEditor.discardRunningAttachmentActions(): boolean` (new public method): drops the results of the attachment actions (paste, file select, drop) that are still running. Each action still runs to its end, then adds neither its files nor the reasons it refused files, and does not call `onFilesChange`; `processingFiles` turns false at once, and the return value says whether any action was running. A host that reuses one editor for several conversations calls it when the conversation changes, so that a file still being read does not land in the next one. Assigning `attachments` or `attachmentErrors` still drops no file. A host that never calls the method sees the previous behaviour.
- `CustomProviderCard.confirmDelete` (new `boolean` property, default `false`): when `true`, the Delete button asks `Delete this provider?` in the card first (new i18n key, with `Dismiss`) and calls `onDelete` only on confirmation; when `false`, `onDelete` is called at once as before. The question takes the keyboard focus (Enter there confirms nothing), Cancel gives the focus back to the Delete button, and a card that is given another `provider` (a list rendered by position) drops a pending question. `ProvidersModelsTab` renders its cards keyed by provider id, so a pending question stays with its provider when another one is added or deleted. `CustomProviderCard.status` (and the status map of `ProvidersModelsTab`) takes an optional `error?: string`, shown under a `disconnected` status. `ProvidersModelsTab` passes `confirmDelete`.
- `MessageEditor.availableThinkingLevels` (new `ThinkingLevel[]` property): when set, the thinking selector renders exactly this list instead of the previous hardcoded 5 levels (`off`/`minimal`/`low`/`medium`/`high`). Lets a host offer `xhigh`/`max` for models that support them (via `getSupportedThinkingLevels`-style capability data). Unset or empty falls back to the previous 5-level list, so existing consumers are unaffected. If the current `thinkingLevel` isn't in the supplied (or fallback) list, it's appended so the selector never silently displays the wrong value. `AgentInterface` passes this through from `state.availableThinkingLevels` when the host `Agent` implementation provides it (optional, not part of pi's own `AgentState`).
- New `Xhigh` (`"Extra High"` / `"Sehr hoch"`) and `Max` (`"Max"` / `"Maximal"`) i18n keys for the two added levels.
- Markdown transformer slot: `setMarkdownTransformer(fn | undefined)`, `applyMarkdownTransformer(markdown, context)`, and the types `MarkdownTransformer` / `MarkdownTransformContext` (`{ messageType: "assistant" | "assistant-thinking"; isStreaming }`, field names as in pi's `MarkdownTransformContext`, without `availableWidth`). `AssistantMessage` passes each text part, and `ThinkingBlock` its expanded content, through the transformer before `<markdown-block>`. One slot; a throw or non-string return renders the original markdown. Unset by default, so rendering is unchanged for existing consumers.
- `AgentInterface.scrollContainer` (read-only getter, `HTMLElement | null`): the element that scrolls the message list, the same element `AgentInterface` attaches its scroll listener to (its `ResizeObserver` watches the content box inside it). It is looked up once, after the first render that follows connecting: `null` before that, and it stays `null` if that render had no `session`. `AgentInterface.autoScroll` (read-only getter, `boolean`): the current auto-scroll state, readable counterpart of `setAutoScroll(enabled)`. A host no longer needs to locate the scroller by CSS class (`.overflow-y-auto` also matches the editor textarea), and can save and restore the auto-scroll state. Additive only; no existing behavior changes.

### Changed

- **Breaking (types only): tool renderer types follow pi 1.0.2's JSON-typed tool results.** pi-ai 1.0.2 defines `ToolResultMessage<TDetails = JsonValue>` and resolves it to `never` when `TDetails` is not JSON-compatible (`any`, `undefined`). `ToolRenderer`'s default `TDetails` is now `JsonValue` (was `any`), and the built-in renderers without details (`BashRenderer`, `CalculateRenderer`, `GetCurrentTimeRenderer`, `ArtifactsToolRenderer`) use the default `ToolResultMessage` instead of `ToolResultMessage<undefined>`. The registry stores a new exported type-erased slot type, `AnyToolRenderer`; `registerToolRenderer` accepts and `getToolRenderer` returns it, so renderers with concrete `TDetails` interfaces register without casts. Runtime rendering is unchanged.
- **Breaking (types only): `MessageEditor.onThinkingChange` and `AgentInterface`'s corresponding callback prop now accept the full `ThinkingLevel` type** (adds `xhigh`/`max`) instead of a 5-value literal union. A caller with a differently-typed handler may need to widen its parameter type under `strictFunctionTypes`; runtime behavior for the 5 existing values is unchanged.
- **Breaking (display): sent user messages are no longer rendered as markdown.** `UserMessage` piped its text through `<markdown-block>`, so typing `1*2*3=` displayed as `1<em>2</em>3=` even though the sent value was plain text. It now renders through a new `<plain-text-block>` element that writes `content` with `textContent` (no markdown, no HTML), preserves line breaks (`whitespace-pre-wrap`) and keeps the previous line height (`leading-relaxed`, which used to come from mini-lit's `.markdown-content p`). Assistant messages are unaffected. There is no opt-in flag to restore markdown rendering for user messages.
- `PlainTextBlock` owns its light DOM imperatively (`render()` emits nothing, `updated()` creates-or-reuses the content div). Host apps that post-process the light DOM — replacing text nodes, or saving and restoring the bubble's `innerHTML` — do not corrupt it and do not cause duplicate content nodes.

- **Breaking (behavior): nothing in the package calls `window.alert()` or `window.confirm()` any more.** A sandboxed host without `allow-modals` (a VS Code webview) ignores both calls without showing anything, so a refused attachment, a failed save and a delete confirmation went unseen. The messages and questions are now drawn in the component:
  - `MessageEditor` shows why an attachment was refused (more than `maxFiles`, a file over `maxFileSize`, a file that could not be read) in a `role="alert"` row inside the editor frame, under the attachment tiles, with a dismiss button. The texts are the ones the `alert()` calls had (`Maximum 10 files allowed`, `<name> exceeds maximum size of 20MB`, `Failed to process <name>: ...`, `Image exceeds maximum size of 20MB`, `Failed to process pasted image: ...`). The row holds a list: each refusal is appended when it happens. A new attachment action (a drop or pick of at least one file, or a paste of at least one image) clears it first; so does the dismiss button. Sending a message does not.
  - `CustomProviderDialog` shows `Please fill in all required fields` and `Failed to save provider` beside the Save button (a failed save leaves the dialog open); each save attempt clears the previous text.
  - `ProvidersModelsTab` shows a failed refresh under the provider's status on its card (`Failed to refresh provider: ...`), until the next refresh. Deleting a provider asks in the card.
  - `SessionListDialog` asks `Delete this session?` in the row, with `Delete` and `Cancel` buttons. While a row asks, a click on the row does not select the session. The question takes the keyboard focus, and Cancel gives it back to the row's delete button (which is shown while it has the focus).
  A host that relied on the browser dialogs (for example by replacing `window.alert`) no longer gets those calls.

### Fixed

- **PDF attachments and the PDF artifact are read again in a bundled host.** `attachment-utils.ts` and `PdfArtifact.ts` set `GlobalWorkerOptions.workerSrc` to `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)`, a URL that no bundled host serves (a bundle that defines `import.meta.url` makes it point at a file that does not exist), so PDF.js failed with `Setting up fake worker failed` and `loadAttachment` threw `Failed to process PDF` (or kept the file store-only with `acceptUnsupported`). Both modules now import `pdfjs-dist/build/pdf.worker.min.mjs` for its side effect instead: it sets `globalThis.pdfjsWorker`, and PDF.js then runs on the main thread without starting a Worker. The host's bundler inlines the worker module (about 1 MB), no worker file has to be served, and the host's Content-Security-Policy needs no `worker-src`. `loadAttachment` reads the text, and `AttachmentOverlay` draws the pages, one page at a time, giving the event loop a turn between pages (a `MessageChannel` message, new internal helper `utils/yield-to-event-loop.ts`), so a long PDF does not hold the page for its whole length; only opening the document and a single page are not split. `AttachmentOverlay` stops drawing once it is closed.
- **`MessageEditor`'s "Drop files here" overlay no longer stays after an abandoned file drag.** The overlay was cleared only by a `drop` or by a `dragleave` whose point lay outside the editor. Inside a VS Code webview, the host blocks the webview iframe (`pointer-events: none`) once a file drag enters it, so after the user gave up the drag neither event arrived and the overlay stayed until the next drag. `isDragging` is now also cleared 1 s after the last `dragover`; a drag still over the editor keeps firing `dragover`, so the overlay stays while it lasts.
- **`MessageList` no longer hides pending tool calls while the agent is streaming.** It passed `hidePendingToolCalls = isStreaming` to every `AssistantMessage`, which suppressed a tool card for the entire window between `tool_execution_start` and `tool_execution_end` — so a long-running tool (e.g. a subagent) rendered nothing at all until its turn ended, and any text the tool result prepends (warnings, failure notices) stayed invisible until then. The flag exists to avoid double-rendering against `StreamingMessageContainer`, but that window cannot overlap: the container is populated only while a message is streaming and is cleared on `message_end`, whereas tool execution starts *after* `message_end`. The guard therefore never prevented a duplicate — it only hid in-flight tool cards. Consumers driving `AgentInterface` with a standard pi-agent-core `Agent` will now see a pending (spinner) tool card during tool execution where previously they saw nothing; there is no flag to restore the old behavior. `AssistantMessage.hidePendingToolCalls` itself is unchanged and still honored when set directly.
- Regenerate the mini-lit-derived Tailwind utility classes used by the Select dropdown (`bg-popover` / `text-popover-foreground` background, `shadow-md`). They were not being generated because the Tailwind `@source` directive in `src/app.css` pointed at a broken monorepo-relative path (a pre-fork leftover); corrected so `@mariozechner/mini-lit`'s `dist` is scanned again and these classes generate, restoring the dropdown panel's opaque background and shadow.
- Move `MessageEditor`'s thinking-depth selector from the left toolbar group into the right group (now ordered model → thinking → send/abort). The previous split across a `justify-between` layout let the right group wrap onto its own line at narrow widths, breaking the row between the thinking selector and the model chip.
- Add a `model-select-btn` marker class to the `MessageEditor` model chip button so host stylesheets can target it precisely (mini-lit `Button` forwards `className` only, not `id`/`data-*`). No visual change on its own.
- The HTML-validation-error fallback in `SandboxIframe.loadContent()` now builds its iframe with `sandbox="allow-scripts allow-modals"` (the attributes the normal load path already uses) and HTML-escapes the validation message before it goes into `srcdoc`. Before, that iframe had no `sandbox` attribute and the message was embedded unescaped. The path is not reachable today (`DOMParser` with `text/html` does not return a `parsererror`, and the `catch` only yields engine-generated messages), so this hardens the attribute shape and changes no rendering a user can see.
- The artifacts tool type-checks against pi-ai 1.5.x again. pi-ai 1.5.0's `StringEnum()` returns a pi-schema `Schema`, which TypeBox's `Static` reads as `unknown`, so `ArtifactsParams["command"]` became `unknown` and `ArtifactsToolRenderer` failed to compile. `command` is now built with `Type.Unsafe` and typed as the union of its six values; the JSON Schema sent to the model is unchanged.
- **Saving an xai or zai API key in `ProviderKeyInput` no longer always fails.** The key check looks up a fixed test model per provider with `getModel`, and the two ids it used for xai (`grok-4-fast-non-reasoning`) and zai (`glm-4.5-air`) are not in the pi-ai model catalog, so the lookup returned `undefined` and the check returned `false` before any request was sent. It now uses `grok-4.3` and `glm-5.3-flash`, which are in the pi-ai 1.8.0 catalog.

## [0.75.3] - 2026-05-18

## [0.75.2] - 2026-05-18

## [0.75.1] - 2026-05-18

## [0.74.1] - 2026-05-16

## [0.74.0] - 2026-05-07

## [0.73.1] - 2026-05-07

## [0.73.0] - 2026-05-04

## [0.72.1] - 2026-05-02

## [0.72.0] - 2026-05-01

## [0.71.1] - 2026-05-01

## [0.71.0] - 2026-04-30

## [0.70.6] - 2026-04-28

## [0.70.5] - 2026-04-27

## [0.70.4] - 2026-04-27

## [0.70.3] - 2026-04-27

## [0.70.2] - 2026-04-24

## [0.70.1] - 2026-04-24

## [0.70.0] - 2026-04-23

## [0.69.0] - 2026-04-22

### Breaking Changes

- Migrated the web UI's TypeBox-based tool definitions and runtime dependency from `@sinclair/typebox` 0.34.x to `typebox` 1.x. Install and import from `typebox` instead of `@sinclair/typebox` when embedding or extending `@mariozechner/pi-web-ui` with shared TypeBox schemas ([#3112](https://github.com/badlogic/pi-mono/issues/3112))

### Fixed

- Render SVG artifact previews through a blob-backed image instead of injecting untrusted SVG markup into the page DOM ([#3552](https://github.com/badlogic/pi-mono/issues/3552))

## [0.68.1] - 2026-04-22

## [0.68.0] - 2026-04-20

## [0.67.68] - 2026-04-17

## [0.67.67] - 2026-04-17

## [0.67.6] - 2026-04-16

## [0.67.5] - 2026-04-16

## [0.67.4] - 2026-04-16

## [0.67.3] - 2026-04-15

## [0.67.2] - 2026-04-14

## [0.67.1] - 2026-04-13

## [0.67.0] - 2026-04-13

## [0.66.1] - 2026-04-08

## [0.66.0] - 2026-04-08

## [0.65.2] - 2026-04-06

## [0.65.1] - 2026-04-05

## [0.65.0] - 2026-04-03

## [0.64.0] - 2026-03-29

## [0.63.2] - 2026-03-29

## [0.63.1] - 2026-03-27

## [0.63.0] - 2026-03-27

## [0.62.0] - 2026-03-23

## [0.61.1] - 2026-03-20

## [0.61.0] - 2026-03-20

## [0.60.0] - 2026-03-18

## [0.59.0] - 2026-03-17

### Added

- Exported `CustomProviderDialog` from `@mariozechner/pi-web-ui` ([#2267](https://github.com/badlogic/pi-mono/issues/2267))

## [0.58.4] - 2026-03-16

### Added

- `onModelSelect` callback on `AgentInterface` and `ChatPanel.setAgent` config
- `allowedProviders` filter on `ModelSelector.open()` to restrict visible models
- `onClose` callback on `SettingsDialog.open()`
- `state_change` event emitted by Agent on `setModel()` and `setThinkingLevel()`
- Subsequence-based fuzzy search in model selector (replaces substring matching)
- `openai-codex` and `github-copilot` to `shouldUseProxyForProvider`

### Changed

- Anthropic test model updated from `claude-3-5-haiku-20241022` to `claude-haiku-4-5`

### Fixed

- `AgentInterface` clears streaming container on `message_end` to prevent duplicate tool rendering

## [0.58.3] - 2026-03-15

### Fixed

- Build `@mariozechner/pi-web-ui` with `tsc` instead of `tsgo` so Lit decorator-based state updates rerender correctly.

## [0.58.2] - 2026-03-15

## [0.58.1] - 2026-03-14

## [0.58.0] - 2026-03-14

## [0.57.1] - 2026-03-07

## [0.57.0] - 2026-03-07

## [0.56.3] - 2026-03-06

## [0.56.2] - 2026-03-05

## [0.56.1] - 2026-03-05

## [0.56.0] - 2026-03-04

## [0.55.4] - 2026-03-02

## [0.55.3] - 2026-02-27

## [0.55.2] - 2026-02-27

## [0.55.1] - 2026-02-26

## [0.55.0] - 2026-02-24

## [0.54.2] - 2026-02-23

## [0.54.1] - 2026-02-22

## [0.54.0] - 2026-02-19

## [0.53.1] - 2026-02-19

## [0.53.0] - 2026-02-17

## [0.52.12] - 2026-02-13

## [0.52.11] - 2026-02-13

## [0.52.10] - 2026-02-12

### Fixed

- Made model selector search case-insensitive by normalizing query tokens, fixing auto-capitalized mobile input filtering ([#1443](https://github.com/badlogic/pi-mono/issues/1443))

## [0.52.9] - 2026-02-08

## [0.52.8] - 2026-02-07

## [0.52.7] - 2026-02-06

## [0.52.6] - 2026-02-05

## [0.52.5] - 2026-02-05

## [0.52.4] - 2026-02-05

## [0.52.3] - 2026-02-05

## [0.52.2] - 2026-02-05

## [0.52.1] - 2026-02-05

## [0.52.0] - 2026-02-05

## [0.51.6] - 2026-02-04

## [0.51.5] - 2026-02-04

## [0.51.4] - 2026-02-03

## [0.51.3] - 2026-02-03

## [0.51.2] - 2026-02-03

## [0.51.1] - 2026-02-02

## [0.51.0] - 2026-02-01

## [0.50.9] - 2026-02-01

## [0.50.8] - 2026-02-01

## [0.50.7] - 2026-01-31

## [0.50.6] - 2026-01-30

## [0.50.5] - 2026-01-30

## [0.50.3] - 2026-01-29

## [0.50.2] - 2026-01-29

### Added

- Exported `CustomProviderCard`, `ProviderKeyInput`, `AbortedMessage`, and `ToolMessageDebugView` components for custom UIs ([#1015](https://github.com/badlogic/pi-mono/issues/1015))

## [0.50.1] - 2026-01-26

## [0.50.0] - 2026-01-26

## [0.49.3] - 2026-01-22

### Changed

- Updated tsgo to 7.0.0-dev.20260120.1 for decorator support ([#873](https://github.com/badlogic/pi-mono/issues/873))

## [0.49.2] - 2026-01-19

## [0.49.1] - 2026-01-18

## [0.49.0] - 2026-01-17

## [0.48.0] - 2026-01-16

## [0.47.0] - 2026-01-16

## [0.46.0] - 2026-01-15

## [0.45.7] - 2026-01-13

## [0.45.6] - 2026-01-13

## [0.45.5] - 2026-01-13

## [0.45.4] - 2026-01-13

## [0.45.3] - 2026-01-13

## [0.45.2] - 2026-01-13

## [0.45.1] - 2026-01-13

## [0.45.0] - 2026-01-13

## [0.44.0] - 2026-01-12

## [0.43.0] - 2026-01-11

## [0.42.5] - 2026-01-11

## [0.42.4] - 2026-01-10

## [0.42.3] - 2026-01-10

## [0.42.2] - 2026-01-10

## [0.42.1] - 2026-01-09

## [0.42.0] - 2026-01-09

## [0.41.0] - 2026-01-09

## [0.40.1] - 2026-01-09

## [0.40.0] - 2026-01-08

## [0.39.1] - 2026-01-08

## [0.39.0] - 2026-01-08

## [0.38.0] - 2026-01-08

## [0.37.8] - 2026-01-07

## [0.37.7] - 2026-01-07

## [0.37.6] - 2026-01-06

## [0.37.5] - 2026-01-06

## [0.37.4] - 2026-01-06

## [0.37.3] - 2026-01-06

## [0.37.2] - 2026-01-05

## [0.37.1] - 2026-01-05

## [0.37.0] - 2026-01-05

## [0.36.0] - 2026-01-05

## [0.35.0] - 2026-01-05

## [0.34.2] - 2026-01-04

## [0.34.1] - 2026-01-04

## [0.34.0] - 2026-01-04

## [0.33.0] - 2026-01-04

## [0.32.3] - 2026-01-03

## [0.32.2] - 2026-01-03

## [0.32.1] - 2026-01-03

## [0.32.0] - 2026-01-03

## [0.31.1] - 2026-01-02

## [0.31.0] - 2026-01-02

### Breaking Changes

- **Agent class moved to `@mariozechner/pi-agent-core`**: The `Agent` class, `AgentState`, and related types are no longer exported from this package. Import them from `@mariozechner/pi-agent-core` instead.

- **Transport abstraction removed**: `ProviderTransport`, `AppTransport`, `AgentTransport` interface, and related types have been removed. The `Agent` class now uses `streamFn` for custom streaming.

- **`AppMessage` renamed to `AgentMessage`**: Now imported from `@mariozechner/pi-agent-core`. Custom message types use declaration merging on `CustomAgentMessages` interface.

- **`UserMessageWithAttachments` is now a custom message type**: Has `role: "user-with-attachments"` instead of `role: "user"`. Use `isUserMessageWithAttachments()` type guard.

- **`CustomMessages` interface removed**: Use declaration merging on `CustomAgentMessages` from `@mariozechner/pi-agent-core` instead.

- **`agent.appendMessage()` removed**: Use `agent.queueMessage()` instead.

- **Agent event types changed**: `AgentInterface` now handles new event types from `@mariozechner/pi-agent-core`: `message_start`, `message_end`, `message_update`, `turn_start`, `turn_end`, `agent_start`, `agent_end`.

### Added

- **`defaultConvertToLlm`**: Default message transformer that handles `UserMessageWithAttachments` and `ArtifactMessage`. Apps can extend this for custom message types.

- **`convertAttachments`**: Utility to convert `Attachment[]` to LLM content blocks (images and extracted document text).

- **`isUserMessageWithAttachments` / `isArtifactMessage`**: Type guard functions for custom message types.

- **`createStreamFn`**: Creates a stream function with CORS proxy support. Reads proxy settings on each call for dynamic configuration.

- **Default `streamFn` and `getApiKey`**: `AgentInterface` now sets sensible defaults if not provided:
  - `streamFn`: Uses `createStreamFn` with proxy settings from storage
  - `getApiKey`: Reads from `providerKeys` storage

- **Proxy utilities exported**: `applyProxyIfNeeded`, `shouldUseProxyForProvider`, `isCorsError`, `createStreamFn`

### Removed

- `Agent` class (moved to `@mariozechner/pi-agent-core`)
- `ProviderTransport` class
- `AppTransport` class
- `AgentTransport` interface
- `AgentRunConfig` type
- `ProxyAssistantMessageEvent` type
- `test-sessions.ts` example file

### Migration Guide

**Before (0.30.x):**
```typescript
import { Agent, ProviderTransport, type AppMessage } from '@mariozechner/pi-web-ui';

const agent = new Agent({
  transport: new ProviderTransport(),
  messageTransformer: (messages: AppMessage[]) => messages.filter(...)
});
```

**After:**
```typescript
import { Agent, type AgentMessage } from '@mariozechner/pi-agent-core';
import { defaultConvertToLlm } from '@mariozechner/pi-web-ui';

const agent = new Agent({
  convertToLlm: (messages: AgentMessage[]) => {
    // Extend defaultConvertToLlm for custom types
    return defaultConvertToLlm(messages);
  }
});
// AgentInterface will set streamFn and getApiKey defaults automatically
```

**Custom message types:**
```typescript
// Before: declaration merging on CustomMessages
declare module "@mariozechner/pi-web-ui" {
  interface CustomMessages {
    "my-message": MyMessage;
  }
}

// After: declaration merging on CustomAgentMessages
declare module "@mariozechner/pi-agent-core" {
  interface CustomAgentMessages {
    "my-message": MyMessage;
  }
}
```
