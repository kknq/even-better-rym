import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { readSpotifySearchPage } from "./read-results";

const artist = "Молодёжьвыбираеткосмос";
const title = "компиляция, Ч. 2";
const albumUrl = "https://open.spotify.com/album/3SRxE9NuyRHYLcmCTaCEL3";
let notifyMutation: () => void;

const resultLink = (
	linkTitle: string,
	href: string,
	cardText = `${linkTitle}2021 • ${artist}`,
	artists: string[] = [],
) => {
	const link = {
		textContent: linkTitle,
		href,
		querySelectorAll: () => [] as HTMLAnchorElement[],
		parentElement: null as Element | null,
	};
	const card = {
		textContent: cardText,
		querySelectorAll: (selector: string) =>
			selector.includes("/artist/")
				? artists.map((name) => ({ textContent: name }) as HTMLAnchorElement)
				: [link as unknown as HTMLAnchorElement],
		parentElement: null,
	} as unknown as Element;
	link.parentElement = card;
	return link as unknown as HTMLAnchorElement;
};

const setSearchPage = (
	links: HTMLAnchorElement[],
	textContent = links.map((link) => link.textContent).join(" "),
) => {
	vi.stubGlobal("document", {
		querySelector: (selector: string) =>
			selector === "main"
				? { textContent, querySelectorAll: () => links }
				: null,
	});
};

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("location", {
		hostname: "open.spotify.com",
		pathname: "/search/artist-title/albums",
	});
	vi.stubGlobal(
		"MutationObserver",
		class {
			constructor(callback: () => void) {
				notifyMutation = callback;
			}
			observe = vi.fn();
			disconnect = vi.fn();
		},
	);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("readSpotifySearchPage", () => {
	test("matches Wead's self-titled album instead of another artist's album", async () => {
		const url = "https://open.spotify.com/album/4feyM8oz9e6BWcR3Mo6qAA";
		setSearchPage([
			resultLink("WEAD", albumUrl, "WEAD2024 • SBS4002"),
			resultLink("Wead", url, "Wead2001 • Wead"),
		]);
		await expect(readSpotifySearchPage("Wead", "Wead")).resolves.toBe(url);
	});

	test("does not mistake a self-titled album's title for its artist", async () => {
		setSearchPage([resultLink("WEAD", albumUrl, "WEAD2024 • SBS4002")]);
		const result = readSpotifySearchPage("Wead", "Wead");
		await vi.advanceTimersByTimeAsync(7_000);
		await expect(result).resolves.toBeUndefined();
	});

	test("checks linked artist credits rather than matching an artist-name substring", async () => {
		const url = "https://open.spotify.com/album/4feyM8oz9e6BWcR3Mo6qAA";
		setSearchPage([
			resultLink("Wead", albumUrl, "Wead2024 • Weadon", ["Weadon"]),
			resultLink("Wead", url, "Wead2001 • Wead", ["Wead"]),
		]);
		await expect(readSpotifySearchPage("Wead", "Wead")).resolves.toBe(url);
	});

	test("accepts a leading article in a linked artist credit", async () => {
		setSearchPage([
			resultLink("Album", albumUrl, "Album2024 • The Cleaners From Venus", [
				"The Cleaners From Venus",
			]),
		]);
		await expect(
			readSpotifySearchPage("Cleaners From Venus", "Album"),
		).resolves.toBe(albumUrl);
	});

	test("matches a combined credit against separate linked artists", async () => {
		setSearchPage([
			resultLink("Album", albumUrl, "Album2024 • First & Second", [
				"First",
				"Second",
			]),
		]);
		await expect(
			readSpotifySearchPage("First & Second", "Album"),
		).resolves.toBe(albumUrl);
	});

	test("finds the Scream 3 soundtrack without substituting a score or sequel", async () => {
		const url = "https://open.spotify.com/album/4422oCJAixI2FXa9ur3qdn";
		setSearchPage([
			resultLink(
				"Scream 3 (Music From The Dimension Motion Picture)",
				albumUrl,
				"2000 • Marco Beltrami",
			),
			resultLink(
				"Scream 4 (Original Motion Picture Soundtrack)",
				albumUrl,
				"2011 • Various Artists",
			),
			resultLink(
				"Scream 3 (Original Motion Picture Soundtrack)",
				url,
				"2000 • Various Artists",
			),
		]);
		const result = readSpotifySearchPage("Various Artists", "Scream 3");
		await vi.advanceTimersByTimeAsync(1_500);
		await expect(result).resolves.toBe(url);
	});

	test("does not substitute a different artist's Scream 3 soundtrack", async () => {
		setSearchPage([
			resultLink(
				"Scream 3 (Original Motion Picture Soundtrack)",
				albumUrl,
				"2000 • Another Artist",
			),
		]);
		const result = readSpotifySearchPage("Various Artists", "Scream 3");
		await vi.advanceTimersByTimeAsync(7_000);
		await expect(result).resolves.toBeUndefined();
	});

	test("finds Whiteweek's instrumental release instead of the vocal release", async () => {
		const title = "The Diminishing Shine (Instrumental)";
		const url = "https://open.spotify.com/album/0fbtpsg4ERGxbaqDmO5oBY";
		setSearchPage([
			resultLink("The Diminishing Shine", albumUrl, "2025 • Whiteweek"),
			resultLink(title, albumUrl, "2025 • Another Artist"),
			resultLink(title, url, "2025 • Whiteweek"),
		]);
		await expect(readSpotifySearchPage("Whiteweek", title)).resolves.toBe(url);
	});

	test("does not substitute the vocal release for the instrumental", async () => {
		setSearchPage([
			resultLink("The Diminishing Shine", albumUrl, "2025 • Whiteweek"),
		]);
		const pending = readSpotifySearchPage(
			"Whiteweek",
			"The Diminishing Shine (Instrumental)",
		);
		await vi.advanceTimersByTimeAsync(7_000);
		await expect(pending).resolves.toBeUndefined();
	});

	test.each([
		[1, "55dZo9ylIawSesKlbKCFce"],
		[2, "4jAxjH6dQRTWggW8T0mrwG"],
	])("matches Modern Vocal Groups volume %i with a localized artist credit", async (volume, id) => {
		const url = `https://open.spotify.com/album/${id}`;
		const title = `Modern Vocal Groups Vol. ${volume}`;
		setSearchPage([
			resultLink(
				`Modern Vocal Groups Vol. ${volume + 1}`,
				albumUrl,
				"1999 • Różni wykonawcy",
			),
			resultLink(title, albumUrl, "1999 • Another Artist"),
			resultLink(title, url, `${title}1999 • Różni wykonawcy`),
		]);
		await expect(
			readSpotifySearchPage(
				"Various Artists",
				`Modern Vocal Groups Volume ${volume}`,
			),
		).resolves.toBe(url);
	});

	test("matches alternate EP labels after settling", async () => {
		setSearchPage([
			resultLink("Pass Down - EP", albumUrl, "Pass Down - EP • Krtm"),
		]);
		const pending = readSpotifySearchPage(
			"Krtm",
			"Pass Down EP",
			"albums",
			"ep",
		);
		await vi.advanceTimersByTimeAsync(1_500);
		await expect(pending).resolves.toBe(albumUrl);
	});

	test("accepts Saturday Night's expanded edition after settling", async () => {
		setSearchPage([
			resultLink(
				"Saturday Night (Expanded Edition)",
				albumUrl,
				"2026 • Oliver Cheatham",
			),
		]);
		const pending = readSpotifySearchPage("Oliver Cheatham", "Saturday Night");
		await vi.advanceTimersByTimeAsync(1_500);
		await expect(pending).resolves.toBe(albumUrl);
	});

	test("matches volume spellings and separators without confusing volumes", async () => {
		setSearchPage([
			resultLink("Album, Vol. 2: Music", albumUrl, "2026 • Artist"),
			resultLink("Album, Vol. 1: Music", albumUrl, "2026 • Artist"),
		]);
		await expect(
			readSpotifySearchPage("Artist", "Album: Volume 1 - Music"),
		).resolves.toBe(albumUrl);
	});

	test("finds the matching tribute compilation rather than another volume or artist", async () => {
		const title =
			"Heart of Gold: The Songs of Neil Young, Vol. 3 - Into the Black";
		const url = "https://open.spotify.com/album/3O2u3NEZGQYcN7MeZ9YWdk";
		setSearchPage([
			resultLink(
				"Heart of Gold: The Songs of Neil Young, Vol. 2 - Out of the Blue",
				albumUrl,
				"2026 • Various Artists",
			),
			resultLink(title, albumUrl, `${title}2026 • Neil Young`),
			resultLink(title, url, `${title}2026 • Various Artists`),
		]);
		await expect(readSpotifySearchPage("Various Artists", title)).resolves.toBe(
			url,
		);
	});

	test("does not accept a different tribute volume for Various Artists", async () => {
		setSearchPage([
			resultLink(
				"Heart of Gold: The Songs of Neil Young, Vol. 2 - Out of the Blue",
				albumUrl,
				"2026 • Various Artists",
			),
		]);
		const pending = readSpotifySearchPage(
			"Various Artists",
			"Heart of Gold: The Songs of Neil Young, Vol. 3 - Into the Black",
		);
		await vi.advanceTimersByTimeAsync(7_000);
		await expect(pending).resolves.toBeUndefined();
	});

	test.each([
		["Svartidauði", "Svartidaudi"],
		["Misthyrming", "Misþyrming"],
	])("matches Latin artist spelling variants: %s / %s", async (artist, candidate) => {
		setSearchPage([resultLink("Album", albumUrl, `Album2020 • ${candidate}`)]);
		await expect(readSpotifySearchPage(artist, "Album")).resolves.toBe(
			albumUrl,
		);
	});

	test("matches 7Б's explicitly supplied Latin alias", async () => {
		setSearchPage([resultLink("Рок жив!", albumUrl, "Рок жив!2018 • 7B")]);
		await expect(
			readSpotifySearchPage("7Б", "Рок Жив!", "albums", null, "7B"),
		).resolves.toBe(albumUrl);
	});

	test("recognizes 7Б's reissue title with its Latin alias", async () => {
		setSearchPage([
			resultLink(
				"Рок жив! (Переиздание)",
				albumUrl,
				"Рок жив! (Переиздание)2018 • 7B",
			),
		]);
		const result = readSpotifySearchPage(
			"7Б",
			"Рок Жив!",
			"albums",
			null,
			"7B",
		);
		await vi.advanceTimersByTimeAsync(1_500);
		await expect(result).resolves.toBe(albumUrl);
	});

	test("does not treat an unprovided transliteration as the requested artist", async () => {
		setSearchPage([resultLink("Рок жив!", albumUrl, "Рок жив!2018 • 7B")]);
		const result = readSpotifySearchPage("7Б", "Рок Жив!");
		await vi.advanceTimersByTimeAsync(7_000);
		await expect(result).resolves.toBeUndefined();
	});

	test("returns an exact album link with the requested artist", async () => {
		setSearchPage([resultLink(title, albumUrl)]);

		await expect(readSpotifySearchPage(artist, title)).resolves.toBe(albumUrl);
	});

	test("matches literal percent signs in artist and title without URL-escaping them", async () => {
		const percentTitle = "How Is This Going to Make It Any Better";
		setSearchPage([
			resultLink(percentTitle, albumUrl, `${percentTitle}2025 • 72%`),
		]);
		await expect(readSpotifySearchPage("72%", percentTitle)).resolves.toBe(
			albumUrl,
		);
		setSearchPage([resultLink("100%", albumUrl, "100%2025 • Artist")]);
		await expect(readSpotifySearchPage("Artist", "100%")).resolves.toBe(
			albumUrl,
		);
	});

	test("reads matching results after Spotify rewrites an escaped percent to its bare-percent route", async () => {
		const percentTitle = "How Is This Going to Make It Any Better";
		vi.stubGlobal("location", {
			hostname: "open.spotify.com",
			pathname:
				"/search/72%%20How%20Is%20This%20Going%20to%20Make%20It%20Any%20Better/albums",
		});
		setSearchPage([
			resultLink(percentTitle, albumUrl, `${percentTitle}2025 • 72%`),
		]);
		await expect(readSpotifySearchPage("72%", percentTitle)).resolves.toBe(
			albumUrl,
		);
	});

	test("waits for Musora when unrelated results render first", async () => {
		setSearchPage([resultLink("Another album", albumUrl)]);
		const settled = vi.fn();
		const result = readSpotifySearchPage("Глад Валакас", "Мусора").then(
			(url) => {
				settled(url);
				return url;
			},
		);

		await vi.advanceTimersByTimeAsync(2_000);
		expect(settled).not.toHaveBeenCalled();

		const musoraUrl = "https://open.spotify.com/album/4weQ0de3lNVjrAidDUFWcn";
		setSearchPage([
			resultLink("Мусора", musoraUrl, "Мусора2023 • Глад Валакас"),
		]);
		notifyMutation();

		await expect(result).resolves.toBe(musoraUrl);
	});

	test("waits for artist metadata after the matching title renders", async () => {
		setSearchPage([resultLink(title, albumUrl, title)]);
		const settled = vi.fn();
		const result = readSpotifySearchPage(artist, title).then((url) => {
			settled(url);
			return url;
		});

		await vi.advanceTimersByTimeAsync(2_000);
		expect(settled).not.toHaveBeenCalled();

		setSearchPage([resultLink(title, albumUrl)]);
		notifyMutation();

		await expect(result).resolves.toBe(albumUrl);
	});

	test("waits until the deadline when results never match", async () => {
		setSearchPage([resultLink("Another album", albumUrl)]);
		const settled = vi.fn();
		const result = readSpotifySearchPage(artist, title).then((url) => {
			settled(url);
			return url;
		});

		await vi.advanceTimersByTimeAsync(6_999);
		expect(settled).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);

		await expect(result).resolves.toBeUndefined();
	});

	test("still accepts a matching edition after a short settling period", async () => {
		setSearchPage([resultLink(`${title} (Deluxe Edition)`, albumUrl)]);
		const result = readSpotifySearchPage(artist, title);

		await vi.advanceTimersByTimeAsync(1_500);

		await expect(result).resolves.toBe(albumUrl);
	});

	test("prefers an exact title arriving while a matching edition settles", async () => {
		const edition = resultLink(`${title} (Deluxe Edition)`, albumUrl);
		setSearchPage([edition]);
		const result = readSpotifySearchPage(artist, title);
		await vi.advanceTimersByTimeAsync(1_000);

		const exactUrl = "https://open.spotify.com/album/4weQ0de3lNVjrAidDUFWcn";
		setSearchPage([edition, resultLink(title, exactUrl)]);
		notifyMutation();

		await expect(result).resolves.toBe(exactUrl);
	});

	test("finds Indus Bonze's 土着:Dotyaku (Native) without its translation after settling", async () => {
		setSearchPage([
			resultLink(
				"土着 (Dotyaku)",
				albumUrl,
				"土着 (Dotyaku)2022 • Indus Bonze",
			),
		]);
		const result = readSpotifySearchPage(
			"Indus Bonze",
			"土着:Dotyaku (Native)",
		);

		await vi.advanceTimersByTimeAsync(1_500);

		await expect(result).resolves.toBe(albumUrl);
	});

	test("prefers an edition to a title without its translation", async () => {
		const editionUrl = "https://open.spotify.com/album/4weQ0de3lNVjrAidDUFWcn";
		setSearchPage([
			resultLink(
				"土着 (Dotyaku)",
				albumUrl,
				"土着 (Dotyaku)2022 • Indus Bonze",
			),
			resultLink(
				"土着:Dotyaku (Native) (Deluxe Edition)",
				editionUrl,
				"2022 • Indus Bonze",
			),
		]);
		const result = readSpotifySearchPage(
			"Indus Bonze",
			"土着:Dotyaku (Native)",
		);

		await vi.advanceTimersByTimeAsync(1_500);

		await expect(result).resolves.toBe(editionUrl);
	});

	test("does not match a title without its translation by another artist", async () => {
		setSearchPage([
			resultLink(
				"土着 (Dotyaku)",
				albumUrl,
				"土着 (Dotyaku)2022 • Someone Else",
			),
		]);
		const result = readSpotifySearchPage(
			"Indus Bonze",
			"土着:Dotyaku (Native)",
		);

		await vi.advanceTimersByTimeAsync(7_000);

		await expect(result).resolves.toBeUndefined();
	});

	test("treats Spotify's explicit no-results page as a normal no-match", async () => {
		setSearchPage([], "No results found");

		await expect(readSpotifySearchPage(artist, title)).resolves.toBeUndefined();
	});

	test("treats a completed search with no matching results as a normal no-match", async () => {
		setSearchPage([]);

		const result = readSpotifySearchPage(artist, title);
		await vi.advanceTimersByTimeAsync(7_000);

		await expect(result).resolves.toBeUndefined();
	});

	test("does not match the album when its artist does not match", async () => {
		setSearchPage([
			resultLink(title, albumUrl, `${title}2021 • Another Artist`),
		]);

		const result = readSpotifySearchPage(artist, title);
		await vi.advanceTimersByTimeAsync(7_000);

		await expect(result).resolves.toBeUndefined();
	});

	test("rejects a search that was redirected away from Spotify search", async () => {
		vi.stubGlobal("location", {
			hostname: "open.spotify.com",
			pathname: "/album/3SRxE9NuyRHYLcmCTaCEL3",
		});
		setSearchPage([]);

		await expect(readSpotifySearchPage(artist, title)).rejects.toThrow(
			"Spotify search page was redirected",
		);
	});

	test("allows a Spotify startup error page to recover before the deadline", async () => {
		vi.stubGlobal("document", {
			querySelector: () => null,
			body: { textContent: "Something went wrong. Reload page" },
		});
		const settled = vi.fn();
		const result = readSpotifySearchPage(artist, title).then((url) => {
			settled(url);
			return url;
		});
		await vi.advanceTimersByTimeAsync(6_999);
		expect(settled).not.toHaveBeenCalled();
		setSearchPage([resultLink(title, albumUrl)]);
		notifyMutation();
		await expect(result).resolves.toBe(albumUrl);
		expect(vi.getTimerCount()).toBe(0);
	});

	test("rejects a persistent Spotify error page only at the deadline", async () => {
		vi.stubGlobal("document", {
			querySelector: () => null,
			body: { textContent: "Something went wrong. Reload page" },
		});

		const result = readSpotifySearchPage(artist, title);
		const rejection = expect(result).rejects.toThrow(
			"Spotify search page failed to render",
		);
		await vi.advanceTimersByTimeAsync(7_000);
		await rejection;
		expect(vi.getTimerCount()).toBe(0);
	});

	test("does not report no match if an edition is replaced by a render error", async () => {
		setSearchPage([resultLink(`${title} (Deluxe Edition)`, albumUrl)]);
		const result = readSpotifySearchPage(artist, title);
		const rejection = expect(result).rejects.toThrow(
			"Spotify search page failed to render",
		);
		await vi.advanceTimersByTimeAsync(1_000);
		vi.stubGlobal("document", {
			querySelector: () => null,
			body: { textContent: "Something went wrong. Reload page" },
		});
		notifyMutation();
		await vi.advanceTimersByTimeAsync(6_000);
		await rejection;
	});

	test("continues observing if the error page disappears without results", async () => {
		vi.stubGlobal("document", {
			querySelector: () => null,
			body: { textContent: "Something went wrong. Reload page" },
		});
		const result = readSpotifySearchPage(artist, title);
		await vi.advanceTimersByTimeAsync(5_000);
		setSearchPage([], "No results found");
		notifyMutation();
		await expect(result).resolves.toBeUndefined();
		expect(vi.getTimerCount()).toBe(0);
	});

	test("rejects when Spotify search results never load", async () => {
		vi.stubGlobal("document", { querySelector: () => null, body: null });

		const result = readSpotifySearchPage(artist, title);
		const rejection = expect(result).rejects.toThrow(
			"Spotify search results did not load",
		);
		await vi.advanceTimersByTimeAsync(7_000);

		await rejection;
	});
});
