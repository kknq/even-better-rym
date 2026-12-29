import { getReferenceLinkSettings } from "~/shared/reference-links/settings";
import { waitForDocumentReady } from "~/shared/utils/dom";
import {
	type FilmConnectionOpenRequest,
	type FilmConnectionOpenResponse,
	sendBackgroundMessage,
} from "~/shared/utils/messaging";

import imdbLogoUrl from "./assets/imdb-logo.png?inline";
import { findWikidataFilmId } from "./wikidata";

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
	const title = doc.querySelector<HTMLElement>(".film_title");
	const connectionsUrl = getImdbConnectionsUrl(doc);
	const url = connectionsUrl ?? getImdbSearchUrl(doc);
	if (!url || !title) return false;

	const link = doc.createElement("a");
	link.className =
		"btn blue_btn btn_small ebr-reference-link ebr-film-connections-link";
	if (buttonColor)
		link.style.setProperty("--ebr-reference-button-color", buttonColor);
	if (connectionsUrl) link.href = url;
	else {
		link.setAttribute("role", "button");
		link.tabIndex = 0;
	}
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	const logo = doc.createElement("img");
	logo.className = "ebr-film-connections-logo";
	logo.src = imdbLogoUrl;
	logo.alt = "";
	const divider = doc.createElement("span");
	divider.setAttribute("aria-hidden", "true");
	divider.textContent = "|";
	const label = doc.createElement("span");
	label.textContent = "IMDb Connections";
	label.setAttribute("role", "status");
	link.append(logo, divider, label);
	link.setAttribute(
		"aria-label",
		connectionsUrl
			? "Open this film's IMDb Connections (opens in a new tab)"
			: "Search for this film's IMDb Connections (opens in a new tab)",
	);
	if (!connectionsUrl) {
		let loading = false;
		link.addEventListener("keydown", (event) => {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				link.click();
			}
		});
		link.addEventListener("click", (event) => {
			event.preventDefault();
			if (loading) return;
			const year = doc
				.querySelector<HTMLMetaElement>(
					'.film_info meta[itemprop="dateCreated"]',
				)
				?.content.slice(0, 4);
			const heading = title.querySelector<HTMLElement>("h1");
			const original = heading?.cloneNode(true) as HTMLElement | undefined;
			original?.querySelector(".sub_text")?.remove();
			const titles = [
				heading?.querySelector(".sub_text")?.textContent?.trim(),
				original?.textContent?.trim(),
			].filter((name): name is string => !!name);
			const directorRow = [...doc.querySelectorAll(".film_info tr")].find(
				(row) => row.querySelector("th")?.textContent?.trim() === "Directed by",
			);
			const directors = [
				...(directorRow?.querySelectorAll("a.film_artist") ?? []),
			]
				.map((anchor) => {
					const name = anchor.textContent?.trim() ?? "";
					return [
						name.replace(/\s*\[[^\]]+\]\s*/g, "").trim(),
						...[...name.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim()),
					].filter(Boolean);
				})
				.filter((variants) => variants.length > 0);
			loading = true;
			link.setAttribute("aria-busy", "true");
			label.textContent = "Finding IMDb…";
			void (async () => {
				let id: string | undefined;
				try {
					if (titles.length)
						id = await findWikidataFilmId(titles, year ?? "", directors);
				} catch {
					/* Use the search fallback. */
				}
				const destination = id
					? `https://www.imdb.com/title/${id}/movieconnections/`
					: url;
				const response = await sendBackgroundMessage<
					FilmConnectionOpenRequest,
					FilmConnectionOpenResponse
				>({ type: "filmConnectionOpen", data: { url: destination } });
				if (response.data.error) throw new Error(response.data.error);
				label.textContent = id ? "IMDb Connections" : "Search opened";
			})()
				.catch(() => {
					label.textContent = "Could not open IMDb";
				})
				.finally(() => {
					loading = false;
					link.removeAttribute("aria-busy");
				});
		});
	}
	title.classList.add("ebr-film-connections-title");
	const shortcut = title.querySelector<HTMLInputElement>(".film_shortcut");
	if (shortcut) {
		shortcut.style.setProperty(
			"--ebr-film-shortcut-width",
			`${shortcut.value.length + 1}ch`,
		);
		shortcut.before(link);
	} else title.append(link);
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
