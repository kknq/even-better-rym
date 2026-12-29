// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";
import { sendBackgroundMessage } from "~/shared/utils/messaging";
import {
	getFilmBuyButton,
	getImdbConnectionsUrl,
	getImdbSearchUrl,
	observeFilmConnections,
	renderFilmConnections,
} from "./app";
import { findWikidataFilmId } from "./wikidata";

vi.mock("~/shared/reference-links/settings", () => ({
	getReferenceLinkSettings: vi.fn(),
}));
vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("~/shared/utils/messaging", () => ({
	sendBackgroundMessage: vi.fn(),
}));
vi.mock("./wikidata", () => ({ findWikidataFilmId: vi.fn() }));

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

	test("adds a single connections button beside the film shortcut", () => {
		expect(renderFilmConnections(document, "#123456")).toBe(true);
		expect(renderFilmConnections(document, "#123456")).toBe(true);

		const shortcut = document.querySelector(".film_shortcut");
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(shortcut?.previousElementSibling).toBe(link);
		expect(
			(shortcut as HTMLInputElement).style.getPropertyValue(
				"--ebr-film-shortcut-width",
			),
		).toBe("10ch");
		expect(link?.href).toBe(
			"https://www.imdb.com/title/tt0245429/movieconnections/",
		);
		expect(link?.textContent).toBe("|IMDb Connections");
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
			document.querySelector(".film_title .ebr-film-connections-link"),
		).not.toBeNull();
	});

	test("renders beside the title when the page has no purchase button", () => {
		document.querySelector(".buy_button")?.remove();

		expect(renderFilmConnections()).toBe(true);
		expect(
			document.querySelector(".film_title .ebr-film-connections-link"),
		).not.toBeNull();
	});

	test("keeps the button out of the poster column", () => {
		document.querySelector(".buy_button")?.remove();
		const column = document.createElement("div");
		column.className = "film_left_column";
		column.innerHTML =
			'<div><a><div><img class="coverart_img"></div></a></div><table></table>';
		document.querySelector("#page_film")?.append(column);

		expect(renderFilmConnections()).toBe(true);
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		);
		expect(column.contains(link)).toBe(false);
		expect(link?.classList.contains("ebr-reference-link")).toBe(true);
	});

	test("waits for the film title added after the initial document", async () => {
		const title = document.querySelector(".film_title");
		title?.remove();

		const stopObserving = observeFilmConnections();
		if (title) document.querySelector("#page_film")?.append(title);

		await new Promise((resolve) => setTimeout(resolve));
		expect(!!title?.querySelector(".ebr-film-connections-link")).toBe(true);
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
		expect(link?.textContent).toBe("|IMDb Connections");
		expect(link?.hasAttribute("href")).toBe(false);
		expect(link?.classList.contains("ebr-reference-link")).toBe(true);
		expect(
			link?.querySelector(".ebr-film-connections-logo")?.getAttribute("alt"),
		).toBe("");
	});

	test("shows loading before opening a resolved IMDb page", async () => {
		document.querySelector('a[href*="imdb.com/title/"]')?.remove();
		const info = document.createElement("div");
		info.className = "film_info";
		info.innerHTML = '<meta itemprop="dateCreated" content="2001-07-27">';
		document.body.append(info);
		let resolveId!: (id: string) => void;
		vi.mocked(findWikidataFilmId).mockReturnValue(
			new Promise((resolve) => {
				resolveId = resolve;
			}),
		);
		vi.mocked(sendBackgroundMessage).mockResolvedValue({
			id: "1",
			type: "filmConnectionOpen",
			data: {},
		});
		renderFilmConnections();
		const link = document.querySelector<HTMLAnchorElement>(
			".ebr-film-connections-link",
		)!;
		link.click();
		expect(link.textContent).toContain("Finding IMDb");
		expect(sendBackgroundMessage).not.toHaveBeenCalled();
		resolveId("tt0245429");
		await vi.waitFor(() =>
			expect(sendBackgroundMessage).toHaveBeenCalledWith({
				type: "filmConnectionOpen",
				data: { url: "https://www.imdb.com/title/tt0245429/movieconnections/" },
			}),
		);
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
