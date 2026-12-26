import { i18n } from "@mariozechner/mini-lit";
import { Button } from "@mariozechner/mini-lit/dist/Button.js";
import { html, LitElement, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { CustomProvider } from "../storage/stores/custom-providers-store.ts";

@customElement("custom-provider-card")
export class CustomProviderCard extends LitElement {
	@property({ type: Object }) provider!: CustomProvider;
	@property({ type: Boolean }) isAutoDiscovery = false;
	// `error` is shown under a disconnected status (why the last check or refresh failed).
	@property({ type: Object }) status?: {
		modelCount: number;
		status: "connected" | "disconnected" | "checking";
		error?: string;
	};
	// When true, Delete asks inside the card first and calls `onDelete` only on confirmation; when false
	// (default), Delete calls `onDelete` at once and the host asks.
	@property({ type: Boolean }) confirmDelete = false;
	@state() private confirmingDelete = false;
	@property() onRefresh?: (provider: CustomProvider) => void;
	@property() onEdit?: (provider: CustomProvider) => void;
	@property() onDelete?: (provider: CustomProvider) => void;

	protected createRenderRoot() {
		return this;
	}

	// A host that renders its cards by position can hand this element another provider; the question
	// asked for the previous one must not stay and delete the new one.
	protected override willUpdate(changed: PropertyValues<this>) {
		if (changed.has("provider") && changed.get("provider")?.id !== this.provider?.id) this.confirmingDelete = false;
	}

	// The clicked button is replaced by the question, so the focus moves into it (Enter there confirms
	// nothing); Cancel gives it back to the Delete button.
	private async askDelete() {
		this.confirmingDelete = true;
		await this.updateComplete;
		this.querySelector<HTMLElement>("[data-delete-question]")?.focus();
	}

	private async cancelDelete() {
		this.confirmingDelete = false;
		await this.updateComplete;
		const label = i18n("Delete");
		Array.from(this.querySelectorAll("button"))
			.find((button) => button.textContent?.trim() === label)
			?.focus();
	}

	private renderStatus(): TemplateResult {
		if (!this.isAutoDiscovery) {
			return html`
				<div class="text-xs text-muted-foreground mt-1">
					${i18n("Models")}: ${this.provider.models?.length || 0}
				</div>
			`;
		}

		if (!this.status) return html``;

		const statusIcon =
			this.status.status === "connected"
				? html`<span class="text-green-500">●</span>`
				: this.status.status === "checking"
					? html`<span class="text-yellow-500">●</span>`
					: html`<span class="text-red-500">●</span>`;

		const statusText =
			this.status.status === "connected"
				? `${this.status.modelCount} ${i18n("models")}`
				: this.status.status === "checking"
					? i18n("Checking...")
					: i18n("Disconnected");

		return html`
			<div class="text-xs text-muted-foreground mt-1 flex items-center gap-1">
				${statusIcon} ${statusText}
			</div>
			${
				this.status.status === "disconnected" && this.status.error
					? html`<div role="alert" class="text-xs text-destructive mt-1 break-words">${this.status.error}</div>`
					: ""
			}
		`;
	}

	render(): TemplateResult {
		return html`
			<div class="border border-border rounded-lg p-4 space-y-2">
				<div class="flex items-center justify-between">
					<div class="flex-1">
						<div class="font-medium text-sm text-foreground">${this.provider.name}</div>
						<div class="text-xs text-muted-foreground mt-1">
							<span class="capitalize">${this.provider.type}</span>
							${this.provider.baseUrl ? html` • ${this.provider.baseUrl}` : ""}
						</div>
						${this.renderStatus()}
					</div>
					${
						this.confirmingDelete
							? html`
								<div
									class="flex items-center gap-2 outline-none"
									role="alertdialog"
									aria-label=${i18n("Delete this provider?")}
									tabindex="-1"
									data-delete-question
								>
									<span class="text-sm text-destructive">${i18n("Delete this provider?")}</span>
									${Button({
										onClick: () => {
											this.confirmingDelete = false;
											this.onDelete?.(this.provider);
										},
										variant: "destructive",
										size: "sm",
										children: i18n("Delete"),
									})}
									${Button({
										onClick: () => this.cancelDelete(),
										variant: "ghost",
										size: "sm",
										children: i18n("Cancel"),
									})}
								</div>
							`
							: html`
					<div class="flex gap-2">
						${
							this.isAutoDiscovery && this.onRefresh
								? Button({
										onClick: () => this.onRefresh?.(this.provider),
										variant: "ghost",
										size: "sm",
										children: i18n("Refresh"),
									})
								: ""
						}
						${
							this.onEdit
								? Button({
										onClick: () => this.onEdit?.(this.provider),
										variant: "ghost",
										size: "sm",
										children: i18n("Edit"),
									})
								: ""
						}
						${
							this.onDelete
								? Button({
										onClick: () => {
											if (this.confirmDelete) this.askDelete();
											else this.onDelete?.(this.provider);
										},
										variant: "ghost",
										size: "sm",
										children: i18n("Delete"),
									})
								: ""
						}
					</div>
							`
					}
				</div>
			</div>
		`;
	}
}
