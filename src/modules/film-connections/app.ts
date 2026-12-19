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

export const getFilmBuyButton = (
	doc: Document = document,
): HTMLElement | undefined => {
	const classedButton = doc.querySelector<HTMLElement>(
		"#page_film .buy_button, #page_film .film_buy_button",
	);
	if (classedButton) return classedButton;

	return Array.from(
		doc.querySelectorAll<HTMLElement>("#page_film a, #page_film button"),
	).find((element) =>
		/^(?:buy (?:this )?film|buy film)$/i.test(
			element.textContent?.trim() ?? "",
		),
	);
};

export const renderFilmConnections = (
	doc: Document = document,
	buttonColor?: string,
): boolean => {
	if (doc.querySelector(".ebr-film-connections-link")) return true;
	const buyButton = getFilmBuyButton(doc);
	const connectionsUrl = getImdbConnectionsUrl(doc);
	const url = connectionsUrl ?? getImdbSearchUrl(doc);
	if (!url || !buyButton) return false;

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
	buyButton.after(link);
	return true;
};

export const observeFilmConnections = (
	doc: Document = document,
	buttonColor?: string,
): (() => void) => {
	if (renderFilmConnections(doc, buttonColor)) return () => {};

	const observer = new MutationObserver(() => {
		if (renderFilmConnections(doc, buttonColor)) observer.disconnect();
	});
	observer.observe(doc.documentElement, { childList: true, subtree: true });
	return () => observer.disconnect();
};

export const main = async (): Promise<void> => {
	await waitForDocumentReady();
	const settings = await getReferenceLinkSettings();
	observeFilmConnections(document, settings.buttonColor);
};
