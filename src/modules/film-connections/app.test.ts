// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import { getImdbConnectionsUrl, renderFilmConnections } from "./app";

vi.mock("~/shared/reference-links/settings", () => ({
	getReferenceLinkSettings: vi.fn(),
}));
vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
	document.body.innerHTML = `
		<main id="page_film">
			<h1 class="film_title">Spirited Away</h1>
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

		const title = document.querySelector("h1");
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(title?.nextElementSibling).toBe(link);
		expect(link?.href).toBe(
			"https://www.imdb.com/title/tt0245429/movieconnections/",
		);
		expect(link?.target).toBe("_blank");
		expect(link?.rel).toBe("noopener noreferrer");
		expect(link?.style.getPropertyValue("--ebr-reference-button-color")).toBe(
			"#123456",
		);
		expect(
			document.querySelectorAll(".ebr-film-connections-link"),
		).toHaveLength(1);
	});

	test("does not create a button without a valid IMDb title ID", () => {
		document
			.querySelector("a")
			?.setAttribute("href", "https://www.imdb.com/name/nm0594503/");

		expect(renderFilmConnections()).toBe(false);
		expect(document.querySelector(".ebr-film-connections-link")).toBeNull();
	});

	test("rejects lookalike IMDb hostnames", () => {
		document
			.querySelector("a")
			?.setAttribute("href", "https://imdb.com.example.com/title/tt0245429/");

		expect(getImdbConnectionsUrl()).toBeUndefined();
	});
});
