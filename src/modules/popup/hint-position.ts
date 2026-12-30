const HINT_SELECTOR = ".ebr-hint";
const GAP = 6;
const MARGIN = 6;

// Places a row's hint just below the row, or above it when there isn't room
// below, so the hint never covers the setting it describes.
export const positionHint = (row: Element, hint: HTMLElement) => {
	const rowRect = row.getBoundingClientRect();
	const { height } = hint.getBoundingClientRect();
	const below = rowRect.bottom + GAP;
	const top =
		below + height <= window.innerHeight - MARGIN
			? below
			: Math.max(MARGIN, rowRect.top - GAP - height);
	hint.style.top = `${top}px`;
};

export const followHints = (root: Document | HTMLElement = document) => {
	root.addEventListener("mouseover", (event) => {
		if (!(event.target instanceof Element)) return;
		const row = event.target.closest("label");
		const hint = row?.querySelector<HTMLElement>(HINT_SELECTOR);
		if (!row || !hint) return;
		positionHint(row, hint);
		// The hover style that shows the hint may only apply after this event.
		requestAnimationFrame(() => positionHint(row, hint));
	});
};
