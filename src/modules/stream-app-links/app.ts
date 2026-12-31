import type { ServiceId } from "~/shared/services/types";
import { toAppUrl } from "~/shared/stream-links/app-links";

const MEDIA_LINK_SELECTOR = "a.ui_media_link_btn[href]";

const rewriteMediaLink = (
	link: HTMLAnchorElement,
	services: ReadonlySet<ServiceId>,
) => {
	const appUrl = toAppUrl(link.href, services);
	if (!appUrl) return;
	link.href = appUrl;
	// A new tab would stay blank after handing the link to the app.
	link.removeAttribute("target");
};

// Points RYM's own media link buttons at the services' apps.
export const rewriteMediaLinks = (
	root: Element | Document,
	services: ReadonlySet<ServiceId>,
) => {
	for (const link of root.querySelectorAll<HTMLAnchorElement>(
		MEDIA_LINK_SELECTOR,
	)) {
		rewriteMediaLink(link, services);
	}
	if (root instanceof HTMLAnchorElement && root.matches(MEDIA_LINK_SELECTOR))
		rewriteMediaLink(root, services);
};

export const observeMediaLinks = (services: ReadonlySet<ServiceId>) => {
	if (services.size === 0) return;

	rewriteMediaLinks(document, services);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type === "attributes") {
				const { target } = mutation;
				if (
					target instanceof HTMLAnchorElement &&
					target.matches(MEDIA_LINK_SELECTOR)
				) {
					rewriteMediaLink(target, services);
				}
				continue;
			}
			for (const node of mutation.addedNodes) {
				if (node instanceof Element) rewriteMediaLinks(node, services);
			}
		}
	}).observe(document.documentElement, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ["href"],
	});
};
