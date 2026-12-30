import { render } from "preact";

import { MEDIA_LINK_ICONS, MEDIA_LINK_ORDER } from "~/shared/services/icons";
import type { ServiceId } from "~/shared/services/types";

const BUTTON_CLASS = "ui_media_link_btn";
const REPLACED_CLASS = "ebr-media-link-icon";
const SERVICE_CLASS_PREFIX = `${BUTTON_CLASS}_`;

// Drops RYM's background images and draws the extension's icon, sized and spaced
// like the suggested streaming links. RYM's buttons are larger and spaced with
// margins, so a row can overflow narrow columns such as the home page features;
// replaced buttons shrink to fit on one line instead.
const css = `
.media_link_container > :has(.${REPLACED_CLASS}) {
	min-width: 0;
	max-width: 100%;
}
.ui_media_links:has(> .${REPLACED_CLASS}) {
	gap: 4px !important;
	flex-wrap: nowrap !important;
}
.${BUTTON_CLASS}.${REPLACED_CLASS} {
	display: inline-flex !important;
	flex: 0 1 32px;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	width: 32px !important;
	min-width: 20px;
	height: auto !important;
	aspect-ratio: 1;
	margin-left: 0 !important;
	margin-right: 0 !important;
	float: none !important;
	background: none !important;
	border: none !important;
	border-radius: 0 !important;
	padding: 0 !important;
	color: var(--mono-3);
}
.${BUTTON_CLASS}.${REPLACED_CLASS} > svg {
	width: 100%;
	height: 100%;
	opacity: 0.8;
	transition: opacity 0.2s;
}
.${BUTTON_CLASS}.${REPLACED_CLASS}:hover > svg {
	opacity: 1;
}
`;

const getServiceId = (element: Element): ServiceId | undefined => {
	for (const className of element.classList) {
		if (!className.startsWith(SERVICE_CLASS_PREFIX)) continue;
		const id = className.slice(SERVICE_CLASS_PREFIX.length) as ServiceId;
		if (MEDIA_LINK_ICONS[id]) return id;
	}
	return undefined;
};

const getRank = (button: Element): number => {
	const id = getServiceId(button);
	return id ? MEDIA_LINK_ORDER.indexOf(id) : MEDIA_LINK_ORDER.length;
};

// Sorts a row's replaced buttons into the release-page order. Other elements
// keep their places, and an already sorted row isn't touched, so moving buttons
// doesn't trigger another round of observer updates.
const sortReplacedButtons = (row: Element) => {
	const buttons = [...row.children].filter((child) =>
		child.classList.contains(REPLACED_CLASS),
	);
	const sorted = [...buttons].sort((a, b) => getRank(a) - getRank(b));
	if (sorted.every((button, index) => button === buttons[index])) return;

	const slots = buttons.map((button) => {
		const slot = document.createComment("");
		button.before(slot);
		return slot;
	});
	for (const [index, slot] of slots.entries()) {
		slot.replaceWith(sorted[index]);
	}
};

export const replaceMediaLinkIcons = (
	root: Element | Document,
	colors: Partial<Record<ServiceId, string>> = {},
) => {
	const buttons = [...root.querySelectorAll<HTMLElement>(`.${BUTTON_CLASS}`)];
	if (root instanceof HTMLElement && root.classList.contains(BUTTON_CLASS))
		buttons.push(root);

	const rows = new Set<Element>();
	for (const button of buttons) {
		if (button.parentElement) rows.add(button.parentElement);
		if (button.classList.contains(REPLACED_CLASS)) continue;
		const id = getServiceId(button);
		const Icon = id && MEDIA_LINK_ICONS[id];
		if (!id || !Icon) continue;
		button.classList.add(REPLACED_CLASS);
		const color = colors[id];
		if (color) button.style.color = color;
		render(<Icon aria-hidden="true" />, button);
	}
	for (const row of rows) sortReplacedButtons(row);
};

export const observeMediaLinkIcons = (
	colors: Partial<Record<ServiceId, string>> = {},
) => {
	const style = document.createElement("style");
	style.textContent = css;
	(document.head ?? document.documentElement).append(style);

	replaceMediaLinkIcons(document, colors);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			for (const node of mutation.addedNodes) {
				if (node instanceof Element) replaceMediaLinkIcons(node, colors);
			}
		}
	}).observe(document.documentElement, { childList: true, subtree: true });
};
