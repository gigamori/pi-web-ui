import type { ToolResultMessage } from "@earendil-works/pi-ai";
import "./javascript-repl.ts"; // Auto-registers the renderer
import "./extract-document.ts"; // Auto-registers the renderer
import { getToolRenderer, registerToolRenderer } from "./renderer-registry.ts";
import { BashRenderer } from "./renderers/BashRenderer.ts";
import { DefaultRenderer } from "./renderers/DefaultRenderer.ts";
import type { ToolRenderResult } from "./types.ts";

// Register all built-in tool renderers
registerToolRenderer("bash", new BashRenderer());

const defaultRenderer = new DefaultRenderer();

// Global flag to force default JSON rendering for all tools
let showJsonMode = false;

/**
 * Enable or disable show JSON mode
 * When enabled, all tool renderers will use the default JSON renderer
 */
export function setShowJsonMode(enabled: boolean): void {
	showJsonMode = enabled;
}

/**
 * Render tool - unified function that handles params, result, and streaming state.
 * `toolCallId` is handed to a registered renderer as its fifth argument (the default renderer does not use it).
 */
export function renderTool(
	toolName: string,
	params: any | undefined,
	result: ToolResultMessage | undefined,
	isStreaming?: boolean,
	toolCallId?: string,
): ToolRenderResult {
	// If showJsonMode is enabled, always use the default renderer
	if (showJsonMode) {
		return defaultRenderer.render(toolName, params, result, isStreaming);
	}

	const renderer = getToolRenderer(toolName);
	if (renderer) {
		return renderer.render(toolName, params, result, isStreaming, toolCallId);
	}
	return defaultRenderer.render(toolName, params, result, isStreaming);
}

export { getToolRenderer, registerToolRenderer };
