import { getReferenceLinkSettings } from "~/shared/reference-links/settings";
import { waitForDocumentReady } from "~/shared/utils/dom";

import imdbLogoUrl from "./assets/imdb-logo.png";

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

export const getImdbSearchUrl = (
	doc: Document = document,
): string | undefined => {
	const title = doc.querySelector<HTMLElement>(
		"#page_film .film_title h1, .film_title h1, main h1, h1",
	);
	if (!title) return undefined;

	const translatedTitle = title.querySelector(".sub_text")?.textContent?.trim();
	const primaryTitle = title.cloneNode(true) as HTMLElement;
	primaryTitle.querySelector(".sub_text")?.remove();
	const titleQuery = translatedTitle ?? primaryTitle.textContent?.trim();
	if (!titleQuery) return undefined;

	const url = new URL("https://www.google.com/search");
	url.searchParams.set(
		"q",
		`site:imdb.com/title/*/movieconnections/ ${titleQuery}`,
	);
	return url.href;
};

export const renderFilmConnections = (
	doc: Document = document,
	buttonColor?: string,
): boolean => {
	if (doc.querySelector(".ebr-film-connections-link")) return true;
	const titleContainer = doc.querySelector<HTMLElement>(
		"#page_film .film_title, .film_title",
	);
	const title =
		titleContainer?.querySelector<HTMLElement>("h1") ??
		doc.querySelector<HTMLElement>("main h1, h1");
	const buyButton = doc.querySelector<HTMLElement>(
		"#page_film .buy_button, .film_title .buy_button, .buy_button",
	);
	const connectionsUrl = getImdbConnectionsUrl(doc);
	const url = connectionsUrl ?? getImdbSearchUrl(doc);
	if (!url || !title) return false;

	const link = doc.createElement("a");
	link.className = "buy_button ebr-film-connections-link";
	if (buttonColor)
		link.style.setProperty("--ebr-reference-button-color", buttonColor);
	link.href = url;
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	const logo = doc.createElement("img");
	logo.className = "ebr-film-connections-logo";
	logo.src = imdbLogoUrl;
	logo.alt = "IMDb";
	link.append(logo, doc.createTextNode(" Connections"));
	link.setAttribute(
		"aria-label",
		connectionsUrl
			? "Open this film's IMDb Connections (opens in a new tab)"
			: "Search for this film's IMDb Connections (opens in a new tab)",
	);
	// Place this beneath RYM's existing purchase control when one is available.
	// Older/alternate film layouts may not have a buy button, so retain a title fallback.
	(buyButton ?? title).after(link);
	return true;
};

export const main = async (): Promise<void> => {
	await waitForDocumentReady();
	const settings = await getReferenceLinkSettings();
	renderFilmConnections(document, settings.buttonColor);
};
