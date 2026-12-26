import type { ImageContent, ToolResultMessage } from "@earendil-works/pi-ai";
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { AttachmentOverlay } from "../dialogs/AttachmentOverlay.ts";
import type { Attachment } from "../utils/attachment-utils.ts";
import { i18n } from "../utils/i18n.ts";

const IMAGE_EXTENSIONS: Record<string, string> = {
	"image/png": "png",
	"image/jpeg": "jpg",
	"image/gif": "gif",
	"image/webp": "webp",
};

const dataUrlCache = new WeakMap<object, string>();

/**
 * The image blocks of a tool result that the card shows: `type === "image"`, a raster `mimeType`
 * (png, jpeg, gif, webp; svg is excluded) and a non-empty base64 `data`, in content order.
 */
export function getToolResultImages(result: Pick<ToolResultMessage, "content"> | undefined): ImageContent[] {
	const content = result?.content;
	if (!Array.isArray(content)) return [];
	const images: ImageContent[] = [];
	for (const block of content) {
		if (!block || typeof block !== "object" || block.type !== "image") continue;
		const { mimeType, data } = block as Partial<ImageContent>;
		if (typeof mimeType !== "string" || !Object.hasOwn(IMAGE_EXTENSIONS, mimeType)) continue;
		if (typeof data !== "string" || data.length === 0) continue;
		images.push(block as ImageContent);
	}
	return images;
}

function dataUrlOf(image: ImageContent): string {
	let url = dataUrlCache.get(image);
	if (url === undefined) {
		url = `data:${image.mimeType};base64,${image.data}`;
		dataUrlCache.set(image, url);
	}
	return url;
}

function base64ByteLength(data: string): number {
	const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
	return Math.max(0, Math.floor((data.length * 3) / 4) - padding);
}

/** Images a tool result carries, shown under the tool card: 240px high, click for the full size. */
@customElement("tool-result-images")
export class ToolResultImages extends LitElement {
	@property({ type: Array }) images: ImageContent[] = [];
	@state() private failed = new Set<ImageContent>();

	protected override createRenderRoot(): HTMLElement | DocumentFragment {
		return this;
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.style.display = "block";
	}

	private open(image: ImageContent, index: number): void {
		const extension = IMAGE_EXTENSIONS[image.mimeType];
		const attachment: Attachment = {
			id: `tool-result-image-${index + 1}`,
			type: "image",
			fileName: `image-${index + 1}.${extension}`,
			mimeType: image.mimeType,
			size: base64ByteLength(image.data),
			content: image.data,
			preview: image.data,
		};
		AttachmentOverlay.open(attachment);
	}

	private markFailed(image: ImageContent): void {
		const next = new Set(this.failed);
		next.add(image);
		this.failed = next;
	}

	override render() {
		const images = this.images ?? [];
		if (images.length === 0) return nothing;
		return html`
			<div data-pi-tool-images class="mt-2 flex flex-wrap gap-2">
				${images.map((image, index) =>
					this.failed.has(image)
						? html`<div class="text-xs text-muted-foreground italic">
								${i18n("Image could not be shown")} (${image.mimeType})
							</div>`
						: html`<img
								class="pi-tool-image rounded-md border border-input cursor-pointer hover:opacity-80 transition-opacity"
								style="height:240px;width:auto;max-width:100%;object-fit:scale-down"
								src=${dataUrlOf(image)}
								alt=${`Image ${index + 1} of ${images.length} (${image.mimeType})`}
								decoding="async"
								loading="lazy"
								@click=${() => this.open(image, index)}
								@error=${() => this.markFailed(image)}
							/>`,
				)}
			</div>
		`;
	}
}
