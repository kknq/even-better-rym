// @vitest-environment jsdom

import { describe, expect, test } from "vitest";

import { rewriteFilmGenreLinks } from "./film-genre-links";

describe("film genre links", () => {
	test("rewrites genre-page genre links to film genre pages", () => {
		document.body.innerHTML = `
			<a class="genre" href="/genre/Mystery/">Mystery</a>
			<a class="genre" href="/genre/Comedy-1/">Comedy</a>
			<a class="not-genre" href="/genre/Drama/">Drama</a>`;

		rewriteFilmGenreLinks();

		const [mystery, comedy] =
			document.querySelectorAll<HTMLAnchorElement>("a.film_genre");
		expect(mystery?.getAttribute("href")).toBe("/film_genre/mystery");
		expect(comedy?.getAttribute("href")).toBe("/film_genre/comedy");
		expect(mystery?.className).toBe("film_genre");
		expect(comedy?.className).toBe("film_genre");
		expect(document.querySelector(".not-genre")?.getAttribute("href")).toBe(
			"/genre/Drama/",
		);
	});
});
