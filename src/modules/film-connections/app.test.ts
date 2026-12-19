// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import {
	getFilmBuyButton,
	getImdbConnectionsUrl,
	getImdbSearchUrl,
	observeFilmConnections,
	renderFilmConnections,
} from "./app";

vi.mock("~/shared/reference-links/settings", () => ({
	getReferenceLinkSettings: vi.fn(),
}));
vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
	document.body.innerHTML = `
		<main id="page_film">
			<div class="film_title">
				<h1>千と千尋の神隠し <span class="sub_text">Spirited Away</span></h1>
				<input class="film_shortcut" value="[Film639]">
			</div>
			<a class="buy_button" href="/film/spirited-away/buy/">Buy this film</a>
			<a href="https://www.imdb.com/title/tt0245429/">IMDb</a>
		</main>`;
});

describe("IMDb film connections", () => {
	test("derives the connections page from RYM's existing IMDb link", () => {
		expect(getImdbConnectionsUrl()).toBe(
			"https://www.imdb.com/title/tt0245429/movieconnections/",
		);
	});

	test("adds a single connections button beneath the purchase button", () => {
		expect(renderFilmConnections(document, "#123456")).toBe(true);
		expect(renderFilmConnections(document, "#123456")).toBe(true);

		const buyButton = document.querySelector(
			".buy_button:not(.ebr-film-connections-link)",
		);
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(buyButton?.nextElementSibling).toBe(link);
		expect(link?.href).toBe(
			"https://www.imdb.com/title/tt0245429/movieconnections/",
		);
		expect(link?.textContent).toBe(" Connections");
		expect(link?.target).toBe("_blank");
		expect(link?.rel).toBe("noopener noreferrer");
		expect(link?.style.getPropertyValue("--ebr-reference-button-color")).toBe(
			"#123456",
		);
		expect(
			document.querySelectorAll(".ebr-film-connections-link"),
		).toHaveLength(1);
	});

	test("recognizes a labeled purchase button on alternate film layouts", () => {
		const buyButton = document.querySelector<HTMLElement>(".buy_button");
		buyButton?.classList.remove("buy_button");

		expect(getFilmBuyButton()).toBe(buyButton);
		expect(renderFilmConnections()).toBe(true);
		expect(
			buyButton?.nextElementSibling?.classList.contains(
				"ebr-film-connections-link",
			),
		).toBe(true);
	});

	test("does not render in the title area when the page has no purchase button", () => {
		document.querySelector(".buy_button")?.remove();

		expect(renderFilmConnections()).toBe(false);
		expect(
			document.querySelector(".film_title .ebr-film-connections-link"),
		).toBeNull();
	});

	test("waits for a purchase button added after the initial document", async () => {
		document.querySelector(".buy_button")?.remove();

		const stopObserving = observeFilmConnections();
		const buyButton = document.createElement("a");
		buyButton.className = "buy_button";
		buyButton.textContent = "Buy this film";
		document.querySelector("#page_film")?.append(buyButton);

		await new Promise((resolve) => setTimeout(resolve));
		expect(
			buyButton.nextElementSibling?.classList.contains(
				"ebr-film-connections-link",
			),
		).toBe(true);
		stopObserving();
	});

	test("uses the translated title to search for IMDb Connections when RYM has no title ID", () => {
		document
			.querySelector('a[href*="imdb.com/title/"]')
			?.setAttribute("href", "https://www.imdb.com/name/nm0594503/");

		expect(getImdbSearchUrl()).toBe(
			"https://www.google.com/search?q=site%3Aimdb.com%2Ftitle%2F*%2Fmovieconnections%2F+Spirited+Away",
		);
		expect(renderFilmConnections()).toBe(true);
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(link?.textContent).toBe(" Connections");
		expect(link?.href).toBe(
			"https://www.google.com/search?q=site%3Aimdb.com%2Ftitle%2F*%2Fmovieconnections%2F+Spirited+Away",
		);
		expect(link?.classList.contains("buy_button")).toBe(true);
		expect(
			link?.querySelector(".ebr-film-connections-logo")?.getAttribute("alt"),
		).toBe("IMDb");
	});

	test("uses a non-Latin primary title when no translation is available", () => {
		document.querySelector(".sub_text")?.remove();
		document.querySelector("a")?.remove();

		const searchUrl = getImdbSearchUrl();
		expect(searchUrl).toBeDefined();
		const url = new URL(searchUrl ?? "");
		expect(url.searchParams.get("q")).toBe(
			"site:imdb.com/title/*/movieconnections/ 千と千尋の神隠し",
		);
	});

	test("rejects lookalike IMDb hostnames", () => {
		document
			.querySelector('a[href*="imdb.com/title/"]')
			?.setAttribute("href", "https://imdb.com.example.com/title/tt0245429/");

		expect(getImdbConnectionsUrl()).toBeUndefined();
	});
});
