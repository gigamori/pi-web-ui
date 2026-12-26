import type { Model } from "@earendil-works/pi-ai";
import { icon } from "@mariozechner/mini-lit";
import { Button } from "@mariozechner/mini-lit/dist/Button.js";
import { Select, type SelectOption } from "@mariozechner/mini-lit/dist/Select.js";
import { html, LitElement } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { createRef, ref } from "lit/directives/ref.js";
import { Brain, Loader2, Paperclip, Send, Sparkles, Square, X } from "lucide";
import { type Attachment, type LoadAttachmentOptions, loadAttachment } from "../utils/attachment-utils.ts";
import { i18n } from "../utils/i18n.ts";
import "./AttachmentTile.ts";
import type { ThinkingLevel } from "@earendil-works/pi-agent-core";

/** Default value of `MessageEditor.acceptedTypes` (the file picker's `accept`). */
export const DEFAULT_ACCEPTED_TYPES =
	"image/*,application/pdf,.docx,.pptx,.xlsx,.xls,.txt,.md,.json,.xml,.html,.css,.js,.ts,.jsx,.tsx,.yml,.yaml";

const DEFAULT_THINKING_LEVELS: ThinkingLevel[] = ["off", "minimal", "low", "medium", "high"];

const THINKING_LEVEL_LABEL_KEYS: Record<
	ThinkingLevel,
	"Off" | "Minimal" | "Low" | "Medium" | "High" | "Xhigh" | "Max"
> = {
	off: "Off",
	minimal: "Minimal",
	low: "Low",
	medium: "Medium",
	high: "High",
	xhigh: "Xhigh",
	max: "Max",
};

function thinkingLevelLabel(level: ThinkingLevel): string {
	const key = THINKING_LEVEL_LABEL_KEYS[level];
	return key ? i18n(key) : level;
}

/**
 * The host may not wire the model's supported levels (standalone usage), in which case the
 * legacy 5-level set is used. The current level is always kept visible even if it falls outside
 * the supplied set, so the picker never silently shows the wrong value (INV-1).
 */
function getDisplayedThinkingLevels(available: ThinkingLevel[], current: ThinkingLevel): ThinkingLevel[] {
	const levels = available.length > 0 ? available : DEFAULT_THINKING_LEVELS;
	return levels.includes(current) ? levels : [...levels, current];
}

@customElement("message-editor")
export class MessageEditor extends LitElement {
	private _value = "";
	private textareaRef = createRef<HTMLTextAreaElement>();

	@property()
	get value() {
		return this._value;
	}

	set value(val: string) {
		const oldValue = this._value;
		this._value = val;
		this.requestUpdate("value", oldValue);
	}

	@property() isStreaming = false;
	@property() currentModel?: Model<any>;
	@property() thinkingLevel: ThinkingLevel = "off";
	@property() availableThinkingLevels: ThinkingLevel[] = [];
	@property() showAttachmentButton = true;
	@property() showModelSelector = true;
	@property() showThinkingSelector = true;
	@property() onInput?: (value: string) => void;
	@property() onSend?: (input: string, attachments: Attachment[]) => void;
	@property() onAbort?: () => void;
	@property() onModelSelect?: () => void;
	@property() onThinkingChange?: (level: ThinkingLevel) => void;
	@property() onFilesChange?: (files: Attachment[]) => void;
	@property() attachments: Attachment[] = [];
	// Why attachments were refused or could not be read (limit exceeded, load failure), shown inside the
	// editor frame. Shown inline because a sandboxed host (e.g. a VS Code webview without allow-modals)
	// ignores window.alert. A new attachment action and the dismiss button clear it; sending does not.
	// A host that reuses one editor for several conversations clears it when the conversation changes.
	// An assignment from outside also drops the reasons that actions still running would add later, so
	// a file still being read when the conversation changes does not report into the next one.
	@property()
	get attachmentErrors(): string[] {
		return this._attachmentErrors;
	}

	set attachmentErrors(errors: string[]) {
		this.attachmentErrorGeneration++;
		this.writeAttachmentErrors(errors);
	}

	private _attachmentErrors: string[] = [];
	private attachmentErrorGeneration = 0;
	// Advanced only by discardRunningAttachmentActions(): an action that began before an advance adds nothing.
	private attachmentActionGeneration = 0;
	private runningAttachmentActions = 0;
	@property() maxFiles = 10;
	@property() maxFileSize = 20 * 1024 * 1024; // 20MB
	@property() acceptedTypes = DEFAULT_ACCEPTED_TYPES;
	// When true, a file whose format cannot be read in the browser is attached as a store-only
	// attachment (original bytes only) instead of being rejected. Applies to the button, drop and paste.
	@property() acceptUnsupportedFiles = false;

	@state() processingFiles = false;
	@state() isDragging = false;
	private fileInputRef = createRef<HTMLInputElement>();
	private dragIdleTimer: ReturnType<typeof setTimeout> | undefined;

	protected override createRenderRoot(): HTMLElement | DocumentFragment {
		return this;
	}

	override disconnectedCallback() {
		clearTimeout(this.dragIdleTimer);
		super.disconnectedCallback();
	}

	// dragover keeps firing while a drag is over the editor. When it stops without a dragleave or
	// drop (a host such as a VS Code webview blocks the iframe mid-drag, or the drag is cancelled),
	// nothing else would clear the overlay, so a quiet period clears it.
	private setDragging(on: boolean) {
		clearTimeout(this.dragIdleTimer);
		this.isDragging = on;
		if (on) this.dragIdleTimer = setTimeout(() => this.setDragging(false), 1000);
	}

	/**
	 * Drops the results of the attachment actions (paste, file select, drop) that are still running.
	 * A read cannot be stopped, so each action still runs to its end; it then adds neither its files
	 * nor the reasons it refused files, and does not call `onFilesChange`. `processingFiles` turns
	 * false at once; an action that starts after this call sets it again. Returns whether any action
	 * was running.
	 * Assigning `attachments` or `attachmentErrors` drops no file. A host that reuses one editor for
	 * several conversations calls this when the conversation changes, so that a file still being read
	 * does not land in the next one. It leaves the reasons already shown; `attachmentErrors = []`
	 * clears those.
	 */
	discardRunningAttachmentActions(): boolean {
		const running = this.runningAttachmentActions > 0;
		this.attachmentActionGeneration++;
		this.attachmentErrorGeneration++;
		this.runningAttachmentActions = 0;
		this.processingFiles = false;
		return running;
	}

	private beginAttachmentAction(): number {
		this.runningAttachmentActions++;
		this.processingFiles = true;
		return this.attachmentActionGeneration;
	}

	// An action that discarded results ends without a trace: it adds nothing and leaves processingFiles alone.
	private endAttachmentAction(action: number, newAttachments: Attachment[]) {
		if (action !== this.attachmentActionGeneration) return;
		this.runningAttachmentActions--;
		this.attachments = [...this.attachments, ...newAttachments];
		this.onFilesChange?.(this.attachments);
		this.processingFiles = false;
	}

	private handleTextareaInput = (e: Event) => {
		const textarea = e.target as HTMLTextAreaElement;
		this.value = textarea.value;
		this.onInput?.(this.value);
	};

	private handleKeyDown = (e: KeyboardEvent) => {
		// Ignore key events during IME composition (e.g. CJK input)
		if (e.isComposing || e.key === "Process") return;

		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			if (!this.isStreaming && !this.processingFiles && (this.value.trim() || this.attachments.length > 0)) {
				this.handleSend();
			}
		} else if (e.key === "Escape" && this.isStreaming) {
			e.preventDefault();
			this.onAbort?.();
		}
	};

	private handlePaste = async (e: ClipboardEvent) => {
		const items = e.clipboardData?.items;
		if (!items) return;

		const imageFiles: File[] = [];

		// Check for image items in clipboard
		for (let i = 0; i < items.length; i++) {
			const item = items[i];
			if (item.type.startsWith("image/")) {
				const file = item.getAsFile();
				if (file) {
					imageFiles.push(file);
				}
			}
		}

		// If we found images, process them
		if (imageFiles.length > 0) {
			e.preventDefault(); // Prevent default paste behavior
			this.clearAttachmentErrors();
			const generation = this.attachmentErrorGeneration;

			if (imageFiles.length + this.attachments.length > this.maxFiles) {
				this.addAttachmentError(generation, `Maximum ${this.maxFiles} files allowed`);
				return;
			}

			const action = this.beginAttachmentAction();
			const newAttachments: Attachment[] = [];

			for (const file of imageFiles) {
				try {
					if (file.size > this.maxFileSize) {
						this.addAttachmentError(
							generation,
							`Image exceeds maximum size of ${Math.round(this.maxFileSize / 1024 / 1024)}MB`,
						);
						continue;
					}

					const attachment = await loadAttachment(file, undefined, this.loadOptions());
					newAttachments.push(attachment);
				} catch (error) {
					console.error("Error processing pasted image:", error);
					this.addAttachmentError(generation, `Failed to process pasted image: ${String(error)}`);
				}
			}

			this.endAttachmentAction(action, newAttachments);
		}
	};

	private loadOptions(): LoadAttachmentOptions {
		return { acceptUnsupported: this.acceptUnsupportedFiles };
	}

	// Appended when a file is refused, not collected at the end of an action, so an error from an action
	// still running is not overwritten by the next one.
	private addAttachmentError(generation: number, message: string) {
		if (generation !== this.attachmentErrorGeneration) return;
		this.writeAttachmentErrors([...this._attachmentErrors, message]);
	}

	private clearAttachmentErrors = () => {
		if (this._attachmentErrors.length > 0) this.writeAttachmentErrors([]);
	};

	private writeAttachmentErrors(errors: string[]) {
		const old = this._attachmentErrors;
		this._attachmentErrors = errors;
		this.requestUpdate("attachmentErrors", old);
	}

	private handleSend = () => {
		this.onSend?.(this.value, this.attachments);
	};

	private handleAttachmentClick = () => {
		this.fileInputRef.value?.click();
	};

	private async handleFilesSelected(e: Event) {
		const input = e.target as HTMLInputElement;
		const files = Array.from(input.files || []);
		if (files.length === 0) return;
		this.clearAttachmentErrors();
		const generation = this.attachmentErrorGeneration;

		if (files.length + this.attachments.length > this.maxFiles) {
			this.addAttachmentError(generation, `Maximum ${this.maxFiles} files allowed`);
			input.value = "";
			return;
		}

		const action = this.beginAttachmentAction();
		const newAttachments: Attachment[] = [];

		for (const file of files) {
			try {
				if (file.size > this.maxFileSize) {
					this.addAttachmentError(
						generation,
						`${file.name} exceeds maximum size of ${Math.round(this.maxFileSize / 1024 / 1024)}MB`,
					);
					continue;
				}

				const attachment = await loadAttachment(file, undefined, this.loadOptions());
				newAttachments.push(attachment);
			} catch (error) {
				console.error(`Error processing ${file.name}:`, error);
				this.addAttachmentError(generation, `Failed to process ${file.name}: ${String(error)}`);
			}
		}

		this.endAttachmentAction(action, newAttachments);
		input.value = ""; // Reset input
	}

	private removeFile(fileId: string) {
		this.attachments = this.attachments.filter((f) => f.id !== fileId);
		this.onFilesChange?.(this.attachments);
	}

	private handleDragOver = (e: DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		this.setDragging(true);
	};

	private handleDragLeave = (e: DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		// Only set isDragging to false if we're leaving the entire component
		const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const x = e.clientX;
		const y = e.clientY;
		if (x <= rect.left || x >= rect.right || y <= rect.top || y >= rect.bottom) {
			this.setDragging(false);
		}
	};

	private handleDrop = async (e: DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		this.setDragging(false);

		const files = Array.from(e.dataTransfer?.files || []);
		if (files.length === 0) return;
		this.clearAttachmentErrors();
		const generation = this.attachmentErrorGeneration;

		if (files.length + this.attachments.length > this.maxFiles) {
			this.addAttachmentError(generation, `Maximum ${this.maxFiles} files allowed`);
			return;
		}

		const action = this.beginAttachmentAction();
		const newAttachments: Attachment[] = [];

		for (const file of files) {
			try {
				if (file.size > this.maxFileSize) {
					this.addAttachmentError(
						generation,
						`${file.name} exceeds maximum size of ${Math.round(this.maxFileSize / 1024 / 1024)}MB`,
					);
					continue;
				}

				const attachment = await loadAttachment(file, undefined, this.loadOptions());
				newAttachments.push(attachment);
			} catch (error) {
				console.error(`Error processing ${file.name}:`, error);
				this.addAttachmentError(generation, `Failed to process ${file.name}: ${String(error)}`);
			}
		}

		this.endAttachmentAction(action, newAttachments);
	};

	override firstUpdated() {
		const textarea = this.textareaRef.value;
		if (textarea) {
			textarea.focus();
		}
	}

	override render() {
		// Check if current model supports thinking/reasoning
		const model = this.currentModel;
		const supportsThinking = model?.reasoning === true; // Models with reasoning:true support thinking

		return html`
			<div
				class="bg-card rounded-xl border shadow-sm relative ${this.isDragging ? "border-primary border-2 bg-primary/5" : "border-border"}"
				@dragover=${this.handleDragOver}
				@dragleave=${this.handleDragLeave}
				@drop=${this.handleDrop}
			>
				<!-- Drag overlay -->
				${
					this.isDragging
						? html`
					<div class="absolute inset-0 bg-primary/10 rounded-xl pointer-events-none z-10 flex items-center justify-center">
						<div class="text-primary font-medium">${i18n("Drop files here")}</div>
					</div>
				`
						: ""
				}

				<!-- Attachments -->
				${
					this.attachments.length > 0
						? html`
							<div class="px-4 pt-3 pb-2 flex flex-wrap gap-2">
								${this.attachments.map(
									(attachment) => html`
										<attachment-tile
											.attachment=${attachment}
											.showDelete=${true}
											.onDelete=${() => this.removeFile(attachment.id)}
										></attachment-tile>
									`,
								)}
							</div>
						`
						: ""
				}

				<!-- Attachment errors -->
				${
					this.attachmentErrors.length > 0
						? html`
							<div
								role="alert"
								class="mx-3 mt-2 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
							>
								<ul class="min-w-0 flex-1 max-h-24 overflow-y-auto break-words">
									${this.attachmentErrors.map((message) => html`<li>${message}</li>`)}
								</ul>
								<button
									type="button"
									class="shrink-0 rounded p-0.5 hover:bg-destructive/10"
									title=${i18n("Dismiss")}
									aria-label=${i18n("Dismiss")}
									@click=${this.clearAttachmentErrors}
								>
									${icon(X, "xs")}
								</button>
							</div>
						`
						: ""
				}

				<textarea
					class="w-full bg-transparent p-4 text-foreground placeholder-muted-foreground outline-none resize-none overflow-y-auto"
					placeholder=${i18n("Type a message...")}
					rows="1"
					style="max-height: 200px; field-sizing: content; min-height: 1lh; height: auto;"
					.value=${live(this.value)}
					@input=${this.handleTextareaInput}
					@keydown=${this.handleKeyDown}
					@paste=${this.handlePaste}
					${ref(this.textareaRef)}
				></textarea>

				<!-- Hidden file input -->
				<input
					type="file"
					${ref(this.fileInputRef)}
					@change=${this.handleFilesSelected}
					accept=${this.acceptedTypes}
					multiple
					style="display: none;"
				/>

				<!-- Button Row -->
				<div class="px-2 pb-2 flex items-center justify-between">
					<!-- Left side - attachment and thinking selector -->
					<div class="flex gap-2 items-center">
						${
							this.showAttachmentButton
								? this.processingFiles
									? html`
										<div class="h-8 w-8 flex items-center justify-center">
											${icon(Loader2, "sm", "animate-spin text-muted-foreground")}
										</div>
									`
									: html`
										${Button({
											variant: "ghost",
											size: "icon",
											className: "h-8 w-8",
											onClick: this.handleAttachmentClick,
											children: icon(Paperclip, "sm"),
										})}
									`
								: ""
						}
					</div>

					<!-- Model selector, thinking selector, and send on the right -->
					<div class="flex gap-2 items-center">
						${
							this.showModelSelector && this.currentModel
								? html`
									${Button({
										variant: "ghost",
										size: "sm",
										onClick: () => {
											// Focus textarea before opening model selector so focus returns there
											this.textareaRef.value?.focus();
											// Wait for next frame to ensure focus takes effect before dialog captures it
											requestAnimationFrame(() => {
												this.onModelSelect?.();
											});
										},
										children: html`
											${icon(Sparkles, "sm")}
											<span class="ml-1">${this.currentModel.id}</span>
										`,
										className: "h-8 text-xs truncate model-select-btn",
									})}
								`
								: ""
						}
						${
							supportsThinking && this.showThinkingSelector
								? html`
									${Select({
										value: this.thinkingLevel,
										placeholder: i18n("Off"),
										options: getDisplayedThinkingLevels(this.availableThinkingLevels, this.thinkingLevel).map(
											(level) => ({
												value: level,
												label: thinkingLevelLabel(level),
												icon: icon(Brain, "sm"),
											}),
										) as SelectOption[],
										onChange: (value: string) => {
											const level = value as ThinkingLevel;
											this.thinkingLevel = level;
											this.onThinkingChange?.(level);
										},
										width: "80px",
										size: "sm",
										variant: "ghost",
										fitContent: true,
									})}
								`
								: ""
						}
						${
							this.isStreaming
								? html`
									${Button({
										variant: "ghost",
										size: "icon",
										onClick: this.onAbort,
										children: icon(Square, "sm"),
										className: "h-8 w-8",
									})}
								`
								: html`
									${Button({
										variant: "ghost",
										size: "icon",
										onClick: this.handleSend,
										disabled: (!this.value.trim() && this.attachments.length === 0) || this.processingFiles,
										children: html`<div style="transform: rotate(-45deg)">${icon(Send, "sm")}</div>`,
										className: "h-8 w-8",
									})}
								`
						}
					</div>
				</div>
			</div>
		`;
	}
}
