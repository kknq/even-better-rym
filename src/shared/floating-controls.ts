const stackId = "ebr-floating-controls";
const styleId = "ebr-floating-control-styles";

export type FloatingControlColumn = "module" | "page";

export const floatingControlOrder = {
	expansion: 0,
	ratings: 1,
	reviews: 2,
} as const;

const styles = `
	#${stackId} {
		position: fixed;
		right: 16px;
		bottom: max(16px, env(safe-area-inset-bottom));
		z-index: 2147483647;
		display: flex;
		align-items: flex-end;
		gap: 6px;
		pointer-events: none;
	}
	#${stackId} .ebr-floating-control-column {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	#${stackId} .ebr-floating-control-column:not(:has(> .ebr-floating-control:not([hidden]))) {
		display: none;
	}
	#${stackId} .ebr-floating-control {
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		width: 190px;
		height: 30px;
		margin: 0;
		padding: 6px 10px;
		border: 0;
		border-radius: 4px;
		background: rgba(48, 48, 48, 0.6);
		color: #fff;
		font-family: inherit;
		font-size: 12px;
		font-weight: normal;
		line-height: 1;
		white-space: nowrap;
		cursor: pointer;
		pointer-events: auto;
	}
	#${stackId} .ebr-floating-control[hidden] {
		display: none;
	}
	#${stackId} .ebr-floating-control:hover {
		background: rgba(48, 48, 48, 0.8);
	}
	#${stackId} .ebr-floating-control svg {
		flex: none;
		width: 16px;
		height: 16px;
		margin: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	html#page_release.ebr-release-theme #${stackId} .ebr-floating-control {
		background: color-mix(in srgb, var(--ebr-theme-button) 75%, transparent);
	}
	html#page_release.ebr-release-theme #${stackId} .ebr-floating-control:hover {
		background: color-mix(
			in srgb,
			color-mix(in srgb, var(--ebr-theme-button) 85%, black) 90%,
			transparent
		);
	}
`;

const injectStyles = (): void => {
	if (document.getElementById(styleId)) return;
	const style = document.createElement("style");
	style.id = styleId;
	style.textContent = styles;
	document.documentElement.append(style);
};

const getColumn = (column: FloatingControlColumn): HTMLElement => {
	let stack = document.getElementById(stackId);
	if (!stack) {
		stack = document.createElement("div");
		stack.id = stackId;
		document.body.append(stack);
	}
	let group = stack.querySelector<HTMLElement>(
		`:scope > [data-column="${column}"]`,
	);
	if (!group) {
		group = document.createElement("div");
		group.className = "ebr-floating-control-column";
		group.dataset.column = column;
		// Module toggles sit to the left of the current page's controls.
		if (column === "module") stack.prepend(group);
		else stack.append(group);
	}
	return group;
};

/** Adds a control to the shared bottom-right stack, ordered top to bottom. */
export const appendFloatingControl = (
	control: HTMLElement,
	column: FloatingControlColumn,
	order: number,
): void => {
	injectStyles();
	control.classList.add("ebr-floating-control");
	control.style.order = String(order);
	getColumn(column).append(control);
};
