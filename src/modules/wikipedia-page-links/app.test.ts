// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import { getWikipediaSearchUrl, renderWikipediaPageLink } from "./app";

vi.mock("~/shared/reference-links/settings", () => ({
	getReferenceLinkSettings: vi.fn(),
}));
vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
	document.body.innerHTML = "";
});

describe("Wikipedia page links", () => {
	test.each([
		[
			"/artist/nine-inch-nails/",
			'<div class="artist_page"><h1 class="artist_name_hdr">Nine Inch Nails</h1></div>',
			"musician",
		],
		[
			"/label/nothing-records/",
			'<main><h1 class="label_name_hdr">Nothing Records</h1></main>',
			"record label",
		],
		[
			"/film/spirited-away/",
			'<main id="page_film"><h1 class="film_title">Spirited Away</h1></main>',
			"film",
		],
		[
			"/films/director/hayao-miyazaki/",
			'<main><h1 class="film_person_name">Hayao Miyazaki</h1></main>',
			"film director",
		],
	] as const)("adds a focused search link on %s", (path, markup, qualifier) => {
		document.body.innerHTML = markup;

		expect(renderWikipediaPageLink(document, path, "#123456")).toBe(true);

		const title = document.querySelector("h1");
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-page-wikipedia-link",
		);
		expect(title?.nextElementSibling).toBe(link);
		expect(link?.href).toBe(
			getWikipediaSearchUrl(title?.textContent ?? "", qualifier),
		);
		expect(link?.target).toBe("_blank");
		expect(link?.rel).toBe("noopener noreferrer");
		expect(link?.style.getPropertyValue("--ebr-reference-button-color")).toBe(
			"#123456",
		);
	});

	test("does not add duplicate buttons", () => {
		document.body.innerHTML =
			'<div class="artist_page"><h1 class="artist_name_hdr">Artist</h1></div>';

		renderWikipediaPageLink(document, "/artist/example/");
		renderWikipediaPageLink(document, "/artist/example/");

		expect(document.querySelectorAll(".ebr-page-wikipedia-link")).toHaveLength(
			1,
		);
	});

	test("does not run on unrelated pages", () => {
		document.body.innerHTML = "<main><h1>Charts</h1></main>";

		expect(renderWikipediaPageLink(document, "/charts/top/album/")).toBe(false);
		expect(document.querySelector(".ebr-page-wikipedia-link")).toBeNull();
	});
});
