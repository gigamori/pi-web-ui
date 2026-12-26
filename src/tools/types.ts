import type { JsonValue, ToolResultMessage } from "@earendil-works/pi-ai";
import type { TemplateResult } from "lit";

export interface ToolRenderResult {
	content: TemplateResult;
	isCustom: boolean; // true = no card wrapper, false = wrap in card
}

export interface ToolRenderer<TParams = any, TDetails = JsonValue> {
	/**
	 * `toolCallId`: the id of the tool call being rendered, also while it has no result yet. Omitted
	 * by callers that render without a tool call (the JSON mode passes it through unchanged).
	 */
	render(
		toolName: string,
		params: TParams | undefined,
		result: ToolResultMessage<TDetails> | undefined,
		isStreaming?: boolean,
		toolCallId?: string,
	): ToolRenderResult;
}

/**
 * Type-erased renderer slot used by the registry.
 *
 * A `ToolRenderer<TParams, TDetails>` for a concrete `TDetails` interface is not
 * assignable to `ToolRenderer<any, JsonValue>`, because an `interface` without an
 * index signature does not satisfy pi-ai's `JsonValue`. The registry therefore
 * stores this separate slot type, whose `render()` takes the default
 * `ToolResultMessage` (details typed as `JsonValue | undefined`); method
 * bivariance makes concrete renderers assignable to it without casts.
 */
export interface AnyToolRenderer {
	render(
		toolName: string,
		params: any | undefined,
		result: ToolResultMessage | undefined,
		isStreaming?: boolean,
		toolCallId?: string,
	): ToolRenderResult;
}
