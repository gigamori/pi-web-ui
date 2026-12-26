# Provenance

This repository is a source snapshot fork of `packages/web-ui` from
[earendil-works/pi](https://github.com/earendil-works/pi) (formerly badlogic/pi-mono),
taken because upstream removed the `web-ui` workspace (commit `b141e1fa`, 2026-05-20,
"chore: remove web-ui workspace") with no successor package or repository.

- Source commit: `559a71683d93ac5ff110e89ca0966bdd2a7eeccd` (2026-05-20, immediate parent of the removal commit)
- Source path: `packages/web-ui/`
- package.json identity at snapshot time: `@earendil-works/pi-web-ui@0.75.3`. This fork is named `@gigamori/pi-web-ui`
  and is not published to npm.
- npm equivalent: this matches the final published `@earendil-works/pi-web-ui@0.75.3` (2026-05-18) content
  (BASE v0.66.1 → this snapshot diff is +367/−305 across 63 files, essentially scope-rename only;
  the comparison is recorded in the maintainer's internal investigation notes, which are not part of this repository)
- History: snapshot only, no upstream git history carried over (a maintainer decision, recorded in the
  maintainer's internal task notes, which are not part of this repository)

Upstream pi has since moved to v0.80.6 and no longer publishes or maintains this package.
This fork exists to keep `pi-studio` buildable against a UI layer upstream will not update.

Not yet done as of this snapshot (tracked in the maintainer's internal task notes):

- Migrating this package's own use of pi-ai's now-`/compat`-only symbols
  (`complete`, `getModel`, `getModels`, `getProviders`, `streamSimple`)
- Reconciling pi-mono's uncommitted local patch that added a `toolName` argument to
  `ToolRenderer.render` (9 files, +15/−10 in the pi-mono working tree) — this patch predates
  this fork and was never part of any upstream commit
- Wiring `pi-studio`'s dependency to point at this repository (still points at
  `../pi-mono/packages/web-ui` as of this snapshot)

## Divergences from the upstream snapshot

Behavioral changes made in this fork that upstream `packages/web-ui` does not have:

- `src/components/MessageList.ts` (2026-08-04): removed the `.hidePendingToolCalls=${this.isStreaming}`
  binding on the `<assistant-message>` template. Upstream passes it unconditionally while streaming,
  which suppresses tool cards for the whole `tool_execution_start`→`tool_execution_end` window. The
  guard's stated purpose (avoid double-rendering against `StreamingMessageContainer`) cannot apply
  there, because the container is cleared on `message_end` and tool execution begins after it — so the
  binding only ever hid in-flight tool cards. This defect is present upstream too; the fix is not a
  fork-layout adjustment but a genuine behavioral divergence. See `CHANGELOG.md` (Unreleased → Fixed)
  and, for the pi-studio-side symptom that surfaced it, that repo's
  `docs/dev/design-notes.md` ("live timeline にツールカードが出ない").
- `src/components/markdown-transformer.ts`, `Messages.ts`, `ThinkingBlock.ts` (2026-10-19): added a
  host-set markdown transformer slot applied to assistant text parts and expanded thinking content
  before `<markdown-block>`. Upstream `packages/web-ui` has no such slot (pi's terminal UI has
  `registerMarkdownTransformer`, which this does not wire). It does nothing unless a host sets a
  transformer. Added for pi-studio's transcript mermaid rendering. See `CHANGELOG.md` (Unreleased → Added).
- `src/components/SandboxedIframe.ts` (2026-11-01): the HTML-validation-error fallback iframe in
  `loadContent()` now gets `sandbox="allow-scripts allow-modals"` (the attributes of the normal load path)
  and the validation message is HTML-escaped before it is embedded in `srcdoc` (new local `escapeHtml`).
  The upstream snapshot (fork commit `7e61be9`) sets no `sandbox` attribute on that iframe and embeds the
  message unescaped.
  Hardening only: the path is unreachable today. Found by the pi-studio system review (2026-10-31); see
  `CHANGELOG.md` (Unreleased → Fixed).
- `src/components/AgentInterface.ts`, `src/components/MessageEditor.ts` (2026-11-08, fork commit `c12385d`):
  `AgentInterface` has an optional `onSendMessage(input, attachments)` property. When set, the send path calls it
  after the existing no-session and no-model checks and returns; the provider-key lookup, `onApiKeyRequired`,
  `onBeforeSend`, editor clearing and `session.prompt` are skipped for that send, and a throw or rejection does not
  fall back to the default path. Unset keeps the existing send path. `MessageEditor` binds the textarea with
  `live(this.value)` (was `this.value`), so a value the host sets reaches the input when the `value` property did not
  change. Upstream `packages/web-ui` has neither. Added so a host can capture the owner of a message before the first
  `await` and clear only that message's editor. Documented in `README.md`.
- `src/components/AgentInterface.ts` (2026-11-10): added two read-only public getters, `scrollContainer`
  (the stored message-list scroll element, looked up once after the first render that follows connecting; `null`
  before that, or if that render had no session) and `autoScroll`
  (the value of `_autoScroll`). Upstream `packages/web-ui` exposes only the `setAutoScroll` setter and keeps the
  scroll element private. Behavior is unchanged; the getters only read existing private state. Added so
  pi-studio can find the scroller and save/restore the auto-scroll state when switching session tabs. See
  `CHANGELOG.md` (Unreleased → Added).
- `src/tools/types.ts`, `src/tools/index.ts`, `src/components/Messages.ts` (2026-11-12): `ToolRenderer.render`
  and `AnyToolRenderer.render` take an optional fifth argument `toolCallId`; `renderTool` takes it and passes it
  to a registered renderer (not to the default renderer); `ToolMessage` passes `this.toolCall.id`. Upstream
  `packages/web-ui` gives a renderer no tool call id, so two calls with the same arguments cannot be told apart
  while they have no result. Existing renderers ignore the argument; rendering is unchanged. Added for
  pi-studio's `ask_user` form, which is bound to its tool call. See `CHANGELOG.md` (Unreleased → Added).
- `src/tools/artifacts/artifacts.ts` (2026-11-19): the artifacts tool's `command` parameter is built with
  `Type.Unsafe<...>({ type: "string", enum, description })` instead of pi-ai's `StringEnum`. Since pi-ai 1.5.0
  `StringEnum` returns a pi-schema `Schema`, which TypeBox's `Static` reads as `unknown`, so
  `ArtifactsParams["command"]` was `unknown` and `artifacts-tool-renderer.ts` failed to type-check against pi v1.5.2
  (3 errors, TS2345). The JSON Schema the model receives is unchanged (compared with `JSON.stringify`);
  `ArtifactsParams["command"]` is now the union of the six commands. A type-only follow-up to pi 1.5.0, not a
  behavior change. See `CHANGELOG.md` (Unreleased → Fixed).
- `src/components/MessageEditor.ts` (2026-11-19): `isDragging` is also cleared 1 s after the last `dragover`
  (new private `setDragging` and `dragIdleTimer`, cleared in `disconnectedCallback`). Upstream clears it only on
  `drop` or on a `dragleave` whose point lies outside the editor, so the "Drop files here" overlay stays after an
  abandoned file drag in a VS Code webview, where the host sets `pointer-events: none` on the iframe once a file
  drag enters it and neither event arrives. This defect is present upstream too. See `CHANGELOG.md`
  (Unreleased → Fixed).
- `example/src/main.ts` (2026-12-06): the demo's initial model is `getModel("anthropic", "claude-sonnet-5-5")`
  instead of `claude-sonnet-4-5-20250929`. That id is in pi v1.7.0's `anthropic.json` catalog but not in v1.8.0's,
  so `getModel` returned `undefined` there. `claude-sonnet-5-5` is in both. Example only: `src`, the package's
  `exports` and its behavior are unchanged, so there is no `CHANGELOG.md` entry.
  The same id still appears in the `src/utils/test-sessions.ts` fixture, which does not query the catalog.
- `src/components/ProviderKeyInput.ts` (2026-12-06): `TEST_MODELS` uses `grok-4.3` for `xai` and `glm-5.3-flash`
  for `zai`, instead of `grok-4-fast-non-reasoning` and `glm-4.5-air`. Neither old id is in the pi-ai catalog
  of v1.7.0 or v1.8.0, so `getModel` returned `undefined` and `testApiKey` returned `false` at `if (!model)`:
  saving an xai or zai API key always failed. The new ids are what `getModel("xai", ...)` and `getModel("zai", ...)`
  return in pi-ai 1.8.0 (the lowest-priced entry of each provider's catalog there). The other seven
  `TEST_MODELS` ids were checked the same way and resolve; they are unchanged. This defect is present in the
  upstream snapshot too. Not run against the live xai/zai APIs, so that `complete` ends with `stopReason`
  `"stop"` within `maxTokens: 200` for these (reasoning) models is unverified. See `CHANGELOG.md`
  (Unreleased → Fixed).
- `src/components/MessageEditor.ts`, `src/components/CustomProviderCard.ts`, `src/dialogs/CustomProviderDialog.ts`,
  `src/dialogs/ProvidersModelsTab.ts`, `src/dialogs/SessionListDialog.ts`, `src/utils/i18n.ts` (2026-12-26): the
  `window.alert()` and `window.confirm()` calls (14 in the upstream snapshot) are replaced by messages and questions
  drawn in the component, because a sandboxed host without `allow-modals` (a VS Code webview) ignores both calls
  and shows nothing. `MessageEditor` has a public `attachmentErrors: string[]` and an error row in the editor frame;
  `CustomProviderCard` has `confirmDelete` and `status.error`; `SessionListDialog` and `CustomProviderDialog` keep
  the state for the inline question and message; i18n has the new keys `Delete this provider?` and `Dismiss`.
  Observed in a VS Code webview with the unmodified code: the calls ran and Chromium logged
  `Ignored call to 'alert()'`. `ProvidersModelsTab` renders its cards with `repeat` keyed by provider id (upstream
  uses `map`), so an inline question stays with its provider. See `CHANGELOG.md` (Unreleased → Changed).
- `src/components/MessageEditor.ts` (2026-12-26): a public `discardRunningAttachmentActions(): boolean`. Each
  paste, file select and drop takes an action generation when it starts (`beginAttachmentAction`) and checks it when it
  ends (`endAttachmentAction`), which covers its files. Its refusal reasons have a second check: it also takes the
  error generation when it starts, and `addAttachmentError` compares it. The method advances both generations, so an
  action still running adds neither files nor refusal reasons, and `processingFiles` is cleared at once. In the upstream snapshot every action appends to the
  editor's current `attachments` whenever it ends, so a file still being read when a host switched conversations
  landed in the next one. See `CHANGELOG.md` (Unreleased → Added).

## Fork-layout follow-ups

Fixes for spots where the snapshot fork changed the on-disk layout but a path
was not updated to match:

- `src/app.css` Tailwind `@source` (2026-07-23): the directive read
  `@source "../../../node_modules/@mariozechner/mini-lit/dist"`, which assumed the
  pre-fork pi-mono monorepo layout where `node_modules` was hoisted three levels up.
  After the standalone snapshot fork this path no longer resolved, so mini-lit's
  `dist` was never scanned and mini-lit-only utility classes (`bg-popover`,
  `text-popover-foreground`, `shadow-md`) were dropped from `dist/app.css`. Changed
  to `@source "../node_modules/@mariozechner/mini-lit/dist"` (this repo's own
  `node_modules`).
- `example/package.json` and `example/tsconfig.json` (2026-12-26): `package.json` listed
  `"@earendil-works/pi-ai": "file:../../ai"`, and the `paths` in `tsconfig.json` mapped
  `@earendil-works/pi-agent-core`, `@earendil-works/pi-ai` and `@earendil-works/pi-tui` to
  `../../agent/dist/index.d.ts`, `../../ai/dist/index.d.ts` and `../../tui/dist/index.d.ts`. These assumed the
  pre-fork pi-mono monorepo layout, where `packages/ai`, `packages/agent` and `packages/tui` sat next to
  `packages/web-ui`. After the fork there is no `<parent>/ai`: `npm install` in `example/` linked
  `node_modules/@earendil-works/pi-ai` to that missing directory and recorded `../../ai` in the lock, and the
  three `paths` entries named no file (the type check passed only because the compiler fell back to this repo's
  own `node_modules`). `example/package.json` now lists no `@earendil-works/pi-*` package, and `paths` keeps only
  `*` and `@gigamori/pi-web-ui`: the example's imports of pi-agent-core and pi-ai resolve to this repo's own
  `node_modules`, the same copies `dist/` uses, so the compiler and Vite load each from one directory and the
  example follows the root `package.json` when pi is bumped. A pi package the example needs and the root does
  not depend on goes in the root's `devDependencies` (`example/README.md`, Setup). Set up the example with
  `npm ci` and `npm run build` in the repo root, then `npm install` in `example/`. No `CHANGELOG.md` entry:
  `example/` is the private `pi-web-ui-example` package and not part of `@gigamori/pi-web-ui`'s `exports`, and
  this changes neither the package's API, dependencies nor behavior. The same layout left `example/README.md`
  linking pi-ai's documentation as `../../ai/README.md` (now its npm page) and the example's `check` script
  running `tsgo`, which no package here declares (now `tsc --noEmit`, from the example's own `typescript`).
