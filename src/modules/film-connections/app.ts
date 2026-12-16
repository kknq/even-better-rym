import { getReferenceLinkSettings } from "~/shared/reference-links/settings";
import { waitForDocumentReady } from "~/shared/utils/dom";

export const getImdbConnectionsUrl = (
	doc: Document = document,
): string | undefined => {
	for (const link of doc.querySelectorAll<HTMLAnchorElement>(
		'a[href*="imdb.com/title/"]',
	)) {
		try {
			const url = new URL(link.href);
			if (!/(^|\.)imdb\.com$/i.test(url.hostname)) continue;
			const id = /^\/title\/(tt\d+)(?:\/|$)/i.exec(url.pathname)?.[1];
			if (id) return `https://www.imdb.com/title/${id}/movieconnections/`;
		} catch {
			// Ignore malformed third-party links.
		}
	}
	return undefined;
};

export const renderFilmConnections = (
	doc: Document = document,
	buttonColor?: string,
): boolean => {
	if (doc.querySelector(".ebr-film-connections-link")) return true;
	const url = getImdbConnectionsUrl(doc);
	const title = doc.querySelector<HTMLElement>(
		"#page_film .film_title, .film_title, main h1, h1",
	);
	if (!url || !title) return false;

	const link = doc.createElement("a");
	link.className =
		"btn blue_btn btn_small ebr-film-connections-link ebr-reference-link";
	if (buttonColor)
		link.style.setProperty("--ebr-reference-button-color", buttonColor);
	link.href = url;
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	link.textContent = "IMDb Connections";
	link.setAttribute(
		"aria-label",
		"Open this film's IMDb Connections (opens in a new tab)",
	);
	title.after(link);
	return true;
};

export const main = async (): Promise<void> => {
	await waitForDocumentReady();
	const settings = await getReferenceLinkSettings();
	renderFilmConnections(document, settings.buttonColor);
};
