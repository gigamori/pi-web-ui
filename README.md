# @gigamori/pi-web-ui

Reusable web UI components for building AI chat interfaces powered by [@earendil-works/pi-ai](../ai) and [@earendil-works/pi-agent-core](../agent).

Built with [mini-lit](https://github.com/badlogic/mini-lit) web components and Tailwind CSS v4.

## Features

- **Chat UI**: Complete interface with message history, streaming, and tool execution
- **Tools**: JavaScript REPL, document extraction, and artifacts (HTML, SVG, Markdown, etc.)
- **Attachments**: PDF, DOCX, XLSX, PPTX, images with preview and text extraction
- **Artifacts**: Interactive HTML, SVG, Markdown with sandboxed execution
- **Storage**: IndexedDB-backed storage for sessions, API keys, and settings
- **CORS Proxy**: Automatic proxy handling for browser environments
- **Custom Providers**: Support for Ollama, LM Studio, vLLM, and OpenAI-compatible APIs

## Installation

This package is not published to npm. It is consumed from a sibling checkout of this repository (for example `"@gigamori/pi-web-ui": "file:../pi-web-ui"` in the consumer's `package.json`). Build it first with `npm run build`; the consumer also needs its peer and runtime dependencies:

```bash
npm install @earendil-works/pi-agent-core @earendil-works/pi-ai
```

## Quick Start

See the [example](./example) directory for a complete working application.

```typescript
import { Agent } from '@earendil-works/pi-agent-core';
import { getModel, streamSimple } from '@earendil-works/pi-ai/compat';
import {
  ChatPanel,
  AppStorage,
  IndexedDBStorageBackend,
  ProviderKeysStore,
  SessionsStore,
  SettingsStore,
  setAppStorage,
  defaultConvertToLlm,
  ApiKeyPromptDialog,
} from '@gigamori/pi-web-ui';
import '@gigamori/pi-web-ui/app.css';

// Set up storage
const settings = new SettingsStore();
const providerKeys = new ProviderKeysStore();
const sessions = new SessionsStore();

const backend = new IndexedDBStorageBackend({
  dbName: 'my-app',
  version: 1,
  stores: [
    settings.getConfig(),
    providerKeys.getConfig(),
    sessions.getConfig(),
    SessionsStore.getMetadataConfig(),
  ],
});

settings.setBackend(backend);
providerKeys.setBackend(backend);
sessions.setBackend(backend);

const storage = new AppStorage(settings, providerKeys, sessions, undefined, backend);
setAppStorage(storage);

// Create agent
const agent = new Agent({
  initialState: {
    systemPrompt: 'You are a helpful assistant.',
    model: getModel('anthropic', 'claude-sonnet-4-5-20250929'),
    thinkingLevel: 'off',
    messages: [],
    tools: [],
  },
  streamFn: streamSimple,
  convertToLlm: defaultConvertToLlm,
});

// Create chat panel
const chatPanel = new ChatPanel();
await chatPanel.setAgent(agent, {
  onApiKeyRequired: (provider) => ApiKeyPromptDialog.prompt(provider),
});

document.body.appendChild(chatPanel);
```

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    ChatPanel                        │
│  ┌─────────────────────┐  ┌─────────────────────┐   │
│  │   AgentInterface    │  │   ArtifactsPanel    │   │
│  │  (messages, input)  │  │  (HTML, SVG, MD)    │   │
│  └─────────────────────┘  └─────────────────────┘   │
└─────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────┐
│              Agent (from pi-agent-core)             │
│  - State management (messages, model, tools)        │
│  - Event emission (agent_start, message_update, ...)│
│  - Tool execution                                   │
└─────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────┐
│                   AppStorage                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐             │
│  │ Settings │ │ Provider │ │ Sessions │             │
│  │  Store   │ │Keys Store│ │  Store   │             │
│  └──────────┘ └──────────┘ └──────────┘             │
│                     │                               │
│              IndexedDBStorageBackend                │
└─────────────────────────────────────────────────────┘
```

## Components

### ChatPanel

High-level chat interface with built-in artifacts panel.

```typescript
const chatPanel = new ChatPanel();
await chatPanel.setAgent(agent, {
  // Prompt for API key when needed
  onApiKeyRequired: async (provider) => ApiKeyPromptDialog.prompt(provider),

  // Hook before sending messages
  onBeforeSend: async () => { /* save draft, etc. */ },

  // Handle cost display click
  onCostClick: () => { /* show cost breakdown */ },

  // Custom sandbox URL for browser extensions
  sandboxUrlProvider: () => chrome.runtime.getURL('sandbox.html'),

  // Add custom tools
  toolsFactory: (agent, agentInterface, artifactsPanel, runtimeProvidersFactory) => {
    const replTool = createJavaScriptReplTool();
    replTool.runtimeProvidersFactory = runtimeProvidersFactory;
    return [replTool];
  },
});
```

### AgentInterface

Lower-level chat interface for custom layouts.

```typescript
const chat = document.createElement('agent-interface') as AgentInterface;
chat.session = agent;
chat.enableAttachments = true;
chat.enableModelSelector = true;
chat.enableThinkingSelector = true;
chat.onApiKeyRequired = async (provider) => { /* ... */ };
chat.onBeforeSend = async () => { /* ... */ };
```

For hosts that own message dispatch and editor state, set `chat.onSendMessage = (input, attachments) => { /* dispatch and clear here */ }`. The callback is invoked synchronously before the first await, after the basic empty-input/model/streaming checks. When set, it replaces the provider-key lookup, `onApiKeyRequired`, `onBeforeSend`, editor clearing and `session.prompt` for that send. A thrown or rejected callback does not fall back to the default path. Leaving it unset preserves the existing send behavior; `onBeforeSend` is not implicitly composed with it. The host must capture the destination and input before awaiting, and must not clear a newer draft or another session's input.

Properties:
- `onSendMessage`: Optional host-owned sender; also owns editor clearing
- `session`: Agent instance
- `enableAttachments`: Show attachment button (default: true). Only the button is controlled; dropping or pasting files into the editor still attaches them
- `acceptedTypes`: `accept` value of the attachment picker (`string`; default: `DEFAULT_ACCEPTED_TYPES`, the formats `loadAttachment` can read). It limits what the picker offers, not drag-and-drop
- `acceptUnsupportedFiles`: Attach formats the browser cannot read, and PDF or Office files whose text cannot be read, as store-only attachments instead of rejecting them (default: false). Applies to the button, drag-and-drop and paste. See [Attachments](#attachments)
- `enableModelSelector`: Show model selector (default: true)
- `enableThinkingSelector`: Show thinking level selector (default: true)
- `showThemeToggle`: Show theme toggle (default: false)
- `scrollContainer`: Read-only getter. The element that scrolls the message list, looked up once after the first render that follows connecting; `null` before that, or if that render had no session
- `autoScroll`: Read-only getter. Whether new content keeps the view pinned to the bottom (set with `setAutoScroll(enabled)`)

### Agent (from pi-agent-core)

```typescript
import { Agent } from '@earendil-works/pi-agent-core';
import { getModel, streamSimple } from '@earendil-works/pi-ai/compat';

const agent = new Agent({
  initialState: {
    model: getModel('anthropic', 'claude-sonnet-4-5-20250929'),
    systemPrompt: 'You are helpful.',
    thinkingLevel: 'off',
    messages: [],
    tools: [],
  },
  streamFn: streamSimple,
  convertToLlm: defaultConvertToLlm,
});

// Events
agent.subscribe((event) => {
  switch (event.type) {
    case 'agent_start': // Agent loop started
    case 'agent_end':   // Agent loop finished
    case 'turn_start':  // LLM call started
    case 'turn_end':    // LLM call finished
    case 'message_start':
    case 'message_update': // Streaming update
    case 'message_end':
      break;
  }
});

// Send message
await agent.prompt('Hello!');
await agent.prompt({ role: 'user-with-attachments', content: 'Check this', attachments, timestamp: Date.now() });

// Control
agent.abort();
agent.state.model = newModel;
agent.state.thinkingLevel = 'medium';
agent.state.tools = [...];
agent.followUp(customMessage);
```

## Message Types

### UserMessageWithAttachments

User message with file attachments:

```typescript
const message: UserMessageWithAttachments = {
  role: 'user-with-attachments',
  content: 'Analyze this document',
  attachments: [pdfAttachment],
  timestamp: Date.now(),
};

// Type guard
if (isUserMessageWithAttachments(msg)) {
  console.log(msg.attachments);
}
```

### ArtifactMessage

For session persistence of artifacts:

```typescript
const artifact: ArtifactMessage = {
  role: 'artifact',
  action: 'create', // or 'update', 'delete'
  filename: 'chart.html',
  content: '<div>...</div>',
  timestamp: new Date().toISOString(),
};

// Type guard
if (isArtifactMessage(msg)) {
  console.log(msg.filename);
}
```

### Custom Message Types

Extend via declaration merging:

```typescript
interface SystemNotification {
  role: 'system-notification';
  message: string;
  level: 'info' | 'warning' | 'error';
  timestamp: string;
}

declare module '@earendil-works/pi-agent-core' {
  interface CustomAgentMessages {
    'system-notification': SystemNotification;
  }
}

// Register renderer
registerMessageRenderer('system-notification', {
  render: (msg) => html`<div class="alert">${msg.message}</div>`,
});

// Extend convertToLlm
function myConvertToLlm(messages: AgentMessage[]): Message[] {
  const processed = messages.map((m) => {
    if (m.role === 'system-notification') {
      return { role: 'user', content: `<system>${m.message}</system>`, timestamp: Date.now() };
    }
    return m;
  });
  return defaultConvertToLlm(processed);
}
```

## Message Transformer

`convertToLlm` transforms app messages to LLM-compatible format:

```typescript
import { defaultConvertToLlm, convertAttachments } from '@gigamori/pi-web-ui';

// defaultConvertToLlm handles:
// - UserMessageWithAttachments → user message with image/text content blocks
// - ArtifactMessage → filtered out (UI-only)
// - Standard messages (user, assistant, toolResult) → passed through
```

## Tools

### JavaScript REPL

Execute JavaScript in a sandboxed browser environment:

```typescript
import { createJavaScriptReplTool } from '@gigamori/pi-web-ui';

const replTool = createJavaScriptReplTool();

// Configure runtime providers for artifact/attachment access
replTool.runtimeProvidersFactory = () => [
  new AttachmentsRuntimeProvider(attachments),
  new ArtifactsRuntimeProvider(artifactsPanel, agent, true), // read-write
];

agent.state.tools = [replTool];
```

### Extract Document

Extract text from documents at URLs:

```typescript
import { createExtractDocumentTool } from '@gigamori/pi-web-ui';

const extractTool = createExtractDocumentTool();
extractTool.corsProxyUrl = 'https://corsproxy.io/?';

agent.state.tools = [extractTool];
```

### Artifacts Tool

Built into ArtifactsPanel, supports: HTML, SVG, Markdown, text, JSON, images, PDF, DOCX, XLSX.

```typescript
const artifactsPanel = new ArtifactsPanel();
artifactsPanel.agent = agent;

// The tool is available as artifactsPanel.tool
agent.state.tools = [artifactsPanel.tool];
```

### Custom Tool Renderers

```typescript
import { registerToolRenderer, type ToolRenderer } from '@gigamori/pi-web-ui';

const myRenderer: ToolRenderer = {
  // toolCallId: the id of the call, also while it has no result yet
  render(toolName, params, result, isStreaming, toolCallId) {
    return {
      content: html`<div>...</div>`,
      isCustom: false, // true = no card wrapper
    };
  },
};

registerToolRenderer('my_tool', myRenderer);
```

Images in a tool result are drawn by `ToolMessage` itself, whichever tool returned them and whichever renderer drew the card: inside the card, under the renderer's `content` (a renderer that returns `isCustom: true` draws its own frame, and `ToolMessage` adds nothing to it). See [Tool result images](#tool-result-images).

### Tool result images

Image blocks (`type: "image"`) in a tool result's `content` are shown by the `<tool-result-images>` element (`ToolResultImages`), in `content` order: 240px high, at most the card's width, clicking one opens `AttachmentOverlay` at full size. Only `image/png`, `image/jpeg`, `image/gif` and `image/webp` with non-empty base64 `data` are drawn, as `data:` URLs; any other block is skipped. An image the browser cannot decode is replaced by a one-line note and the other images stay. `getToolResultImages(result)` returns the blocks that qualify.

### Markdown Transformer

One host-provided function can rewrite assistant markdown just before it reaches `<markdown-block>`: assistant text parts (`messageType: "assistant"`) and expanded thinking blocks (`messageType: "assistant-thinking"`). User messages and artifacts are not passed through it. With nothing set, rendering is unchanged.

```typescript
import { setMarkdownTransformer, type MarkdownTransformer } from '@gigamori/pi-web-ui';

const transformer: MarkdownTransformer = (markdown, { messageType, isStreaming }) =>
  messageType === 'assistant' && !isStreaming ? rewriteFences(markdown) : markdown;

setMarkdownTransformer(transformer); // setMarkdownTransformer(undefined) clears it
```

- There is one slot. To run several transformers, compose them into one function.
- If the transformer throws or returns a non-string, the original markdown is rendered.
- Messages already on screen are not re-rendered when the transformer changes; set it before mounting `AgentInterface`.
- `<markdown-block>.content` holds the transformed text. Read the original from `assistant-message.message.content`.
- `applyMarkdownTransformer(markdown, context)` applies the current transformer, for hosts that create their own `<markdown-block>`.

## Storage

### Setup

```typescript
import {
  AppStorage,
  IndexedDBStorageBackend,
  SettingsStore,
  ProviderKeysStore,
  SessionsStore,
  CustomProvidersStore,
  setAppStorage,
  getAppStorage,
} from '@gigamori/pi-web-ui';

// Create stores
const settings = new SettingsStore();
const providerKeys = new ProviderKeysStore();
const sessions = new SessionsStore();
const customProviders = new CustomProvidersStore();

// Create backend with all store configs
const backend = new IndexedDBStorageBackend({
  dbName: 'my-app',
  version: 1,
  stores: [
    settings.getConfig(),
    providerKeys.getConfig(),
    sessions.getConfig(),
    SessionsStore.getMetadataConfig(),
    customProviders.getConfig(),
  ],
});

// Wire stores to backend
settings.setBackend(backend);
providerKeys.setBackend(backend);
sessions.setBackend(backend);
customProviders.setBackend(backend);

// Create and set global storage
const storage = new AppStorage(settings, providerKeys, sessions, customProviders, backend);
setAppStorage(storage);
```

### SettingsStore

Key-value settings:

```typescript
await storage.settings.set('proxy.enabled', true);
await storage.settings.set('proxy.url', 'https://proxy.example.com');
const enabled = await storage.settings.get<boolean>('proxy.enabled');
```

### ProviderKeysStore

API keys by provider:

```typescript
await storage.providerKeys.set('anthropic', 'sk-ant-...');
const key = await storage.providerKeys.get('anthropic');
const providers = await storage.providerKeys.list();
```

### SessionsStore

Chat sessions with metadata:

```typescript
// Save session
await storage.sessions.save(sessionData, metadata);

// Load session
const data = await storage.sessions.get(sessionId);
const metadata = await storage.sessions.getMetadata(sessionId);

// List sessions (sorted by lastModified)
const allMetadata = await storage.sessions.getAllMetadata();

// Update title
await storage.sessions.updateTitle(sessionId, 'New Title');

// Delete
await storage.sessions.delete(sessionId);
```

### CustomProvidersStore

Custom LLM providers:

```typescript
const provider: CustomProvider = {
  id: crypto.randomUUID(),
  name: 'My Ollama',
  type: 'ollama',
  baseUrl: 'http://localhost:11434',
};

await storage.customProviders.set(provider);
const all = await storage.customProviders.getAll();
```

## Attachments

Load and process files:

```typescript
import { loadAttachment, type Attachment } from '@gigamori/pi-web-ui';

// From File input
const file = inputElement.files[0];
const attachment = await loadAttachment(file);

// From URL
const attachment = await loadAttachment('https://example.com/doc.pdf');

// From ArrayBuffer
const attachment = await loadAttachment(arrayBuffer, 'document.pdf');

// Keep a format the browser cannot read (zip, parquet, ...) as a store-only attachment
const stored = await loadAttachment(file, undefined, { acceptUnsupported: true });

// Attachment structure
interface Attachment {
  id: string;
  type: 'image' | 'document';
  fileName: string;
  mimeType: string;
  size: number;
  content: string;        // base64 encoded original bytes
  extractedText?: string; // For documents
  preview?: string;       // base64 preview image
  storeOnly?: true;       // Only the original bytes are kept (see below)
}

interface LoadAttachmentOptions {
  acceptUnsupported?: boolean; // default false
}
```

Supported formats: PDF, DOCX, XLSX, PPTX, images, text files.

PDF.js runs on the page's main thread: the package imports PDF.js's worker module (`pdfjs-dist/build/pdf.worker.min.mjs`), which sets `globalThis.pdfjsWorker`, so your bundler inlines it (about 1 MB), no worker file has to be served, and the page's Content-Security-Policy needs no `worker-src`. Reading and drawing go one page at a time, with the event loop getting a turn between pages, so a long PDF does not hold the page for its whole length; opening the document and a single heavy page still do.

Other formats are rejected with `Unsupported file type: <mime>`, and a PDF, DOCX, PPTX or Excel file whose text cannot be read (encrypted, damaged, or another format under that name) with `Failed to process ...`, unless `loadAttachment` gets `{ acceptUnsupported: true }`. It then returns `{ type: 'document', storeOnly: true, content }` with the original bytes in `content` and no `extractedText` or `preview`. `convertAttachments` skips such an attachment (no content block for the model), so the host decides how the bytes are used. Hosts using the editor set `acceptUnsupportedFiles` on `AgentInterface` (or `MessageEditor`), and usually `acceptedTypes` too (for example `*/*`) so the picker offers every file. `MessageEditor` and `AgentInterface` also expose `showAttachmentButton`/`enableAttachments` to show or hide the paperclip button.

A file the editor refuses (more than `maxFiles`, a file over `maxFileSize`, or one `loadAttachment` throws for) is reported in a `role="alert"` row inside the editor frame, not with `window.alert()` (a sandboxed host such as a VS Code webview ignores it). The reasons are in `MessageEditor.attachmentErrors` (`string[]`, public): a new attachment action and the row's dismiss button clear them, sending does not. A host that switches one editor between conversations (`setInput`) sets `attachmentErrors = []` when the conversation changes; the assignment also drops the reasons that actions still running would add later.

`MessageEditor.discardRunningAttachmentActions(): boolean` drops the results of the attachment actions (paste, file select, drop) that are still running. A read cannot be stopped, so each action still runs to its end; it then adds neither its files nor the reasons it refused files, and does not call `onFilesChange`. `processingFiles` turns false at once (an action that starts after the call sets it again), and the method returns whether any action was running. Assigning `attachments` or `attachmentErrors` drops no file. A host that switches one editor between conversations calls it when the conversation changes, so that a file still being read does not land in the next conversation; it leaves the reasons already shown (`attachmentErrors = []` clears those). A host that never calls it sees no change.

## CORS Proxy

For browser environments with CORS restrictions:

```typescript
import { createStreamFn, shouldUseProxyForProvider, isCorsError } from '@gigamori/pi-web-ui';

// AgentInterface auto-configures proxy from settings
// For manual setup:
agent.streamFn = createStreamFn(async () => {
  const enabled = await storage.settings.get<boolean>('proxy.enabled');
  return enabled ? await storage.settings.get<string>('proxy.url') : undefined;
});

// Providers requiring proxy:
// - zai: always
// - anthropic: only OAuth tokens (sk-ant-oat-*)
```

## Dialogs

### SettingsDialog

```typescript
import { SettingsDialog, ProvidersModelsTab, ProxyTab, ApiKeysTab } from '@gigamori/pi-web-ui';

SettingsDialog.open([
  new ProvidersModelsTab(), // Custom providers + model list
  new ProxyTab(),           // CORS proxy settings
  new ApiKeysTab(),         // API keys per provider
]);
```

None of the dialogs calls `window.alert()` or `window.confirm()` (a sandboxed host ignores both). `SessionListDialog` asks `Delete this session?` in the session's row, `ProvidersModelsTab` asks `Delete this provider?` in the provider's card (`CustomProviderCard.confirmDelete`) and shows a failed refresh on the card, and `CustomProviderDialog` shows a failed save beside its Save button.

### SessionListDialog

```typescript
import { SessionListDialog } from '@gigamori/pi-web-ui';

SessionListDialog.open(
  async (sessionId) => { /* load session */ },
  (deletedId) => { /* handle deletion */ },
);
```

### ApiKeyPromptDialog

```typescript
import { ApiKeyPromptDialog } from '@gigamori/pi-web-ui';

const success = await ApiKeyPromptDialog.prompt('anthropic');
```

### ModelSelector

```typescript
import { ModelSelector } from '@gigamori/pi-web-ui';

ModelSelector.open(currentModel, (selectedModel) => {
  agent.state.model = selectedModel;
});
```

## Styling

Import the pre-built CSS:

```typescript
import '@gigamori/pi-web-ui/app.css';
```

Or use Tailwind with custom config:

```css
@import '@mariozechner/mini-lit/themes/claude.css';
@tailwind base;
@tailwind components;
@tailwind utilities;
```

## Internationalization

```typescript
import { i18n, setLanguage, translations } from '@gigamori/pi-web-ui';

// Add translations
translations.de = {
  'Loading...': 'Laden...',
  'No sessions yet': 'Noch keine Sitzungen',
};

setLanguage('de');
console.log(i18n('Loading...')); // "Laden..."
```

## Examples

- [example/](./example) - Complete web app with sessions, artifacts, custom messages
- [sitegeist](https://sitegeist.ai) - Browser extension using pi-web-ui

## Known Issues

- **PersistentStorageDialog**: Currently broken

## License

MIT. See [LICENSE](LICENSE): it keeps the upstream copyright notice and adds one for the changes in this fork (see [PROVENANCE.md](PROVENANCE.md)).
