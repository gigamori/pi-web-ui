// Single host-provided slot that rewrites assistant markdown right before it
// reaches <markdown-block>. Unset by default: rendering is unchanged.

/**
 * Context passed to the markdown transformer. Field names follow pi's
 * `MarkdownTransformContext`. There is no `availableWidth`: this package does
 * not know a character width at render time, so a transformer that needs one
 * measures it itself.
 */
export interface MarkdownTransformContext {
	messageType: "assistant" | "assistant-thinking";
	isStreaming: boolean;
}

export type MarkdownTransformer = (markdown: string, context: MarkdownTransformContext) => string;

let markdownTransformer: MarkdownTransformer | undefined;

/**
 * Set (or clear with `undefined`) the transformer. There is one slot; a host
 * that needs several transformers composes them into one function. Messages
 * already rendered are not re-rendered; the transformer applies from their
 * next render.
 */
export function setMarkdownTransformer(transformer: MarkdownTransformer | undefined): void {
	markdownTransformer = transformer;
}

/**
 * Apply the current transformer. With no transformer set, returns `markdown`
 * itself. If the transformer throws or returns a non-string, returns
 * `markdown` unchanged.
 */
export function applyMarkdownTransformer(markdown: string, context: MarkdownTransformContext): string {
	const transformer = markdownTransformer;
	if (!transformer) return markdown;
	try {
		const transformed = transformer(markdown, context);
		return typeof transformed === "string" ? transformed : markdown;
	} catch {
		return markdown;
	}
}
