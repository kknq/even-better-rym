// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import {
	getImdbConnectionsUrl,
	getImdbSearchUrl,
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
			<a href="https://www.imdb.com/title/tt0245429/">IMDb</a>
		</main>`;
});

describe("IMDb film connections", () => {
	test("derives the connections page from RYM's existing IMDb link", () => {
		expect(getImdbConnectionsUrl()).toBe(
			"https://www.imdb.com/title/tt0245429/movieconnections/",
		);
	});

	test("adds a single connections button beside the film title", () => {
		expect(renderFilmConnections(document, "#123456")).toBe(true);
		expect(renderFilmConnections(document, "#123456")).toBe(true);

		const title = document.querySelector(".film_title h1");
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(title?.nextElementSibling).toBe(link);
		expect(link?.href).toBe(
			"https://www.imdb.com/title/tt0245429/movieconnections/",
		);
		expect(link?.textContent).toBe("IMDb Connections");
		expect(link?.target).toBe("_blank");
		expect(link?.rel).toBe("noopener noreferrer");
		expect(link?.style.getPropertyValue("--ebr-reference-button-color")).toBe(
			"#123456",
		);
		expect(
			document.querySelectorAll(".ebr-film-connections-link"),
		).toHaveLength(1);
	});

	test("uses the translated title to provide an IMDb search when RYM has no title ID", () => {
		document
			.querySelector("a")
			?.setAttribute("href", "https://www.imdb.com/name/nm0594503/");

		expect(getImdbSearchUrl()).toBe(
			"https://www.imdb.com/find/?q=Spirited+Away&s=tt",
		);
		expect(renderFilmConnections()).toBe(true);
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(link?.textContent).toBe("Find on IMDb");
		expect(link?.href).toBe("https://www.imdb.com/find/?q=Spirited+Away&s=tt");
	});

	test("uses a non-Latin primary title when no translation is available", () => {
		document.querySelector(".sub_text")?.remove();
		document.querySelector("a")?.remove();

		const searchUrl = getImdbSearchUrl();
		expect(searchUrl).toBeDefined();
		const url = new URL(searchUrl ?? "");
		expect(url.searchParams.get("q")).toBe("千と千尋の神隠し");
		expect(url.searchParams.get("s")).toBe("tt");
	});

	test("rejects lookalike IMDb hostnames", () => {
		document
			.querySelector("a")
			?.setAttribute("href", "https://imdb.com.example.com/title/tt0245429/");

		expect(getImdbConnectionsUrl()).toBeUndefined();
	});
});
